import type { ComboEvent, ComboTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { inputLabel, normalizeInput, shuffleItems } from './config';
import type { ComboItem, ComboRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  키 조합 측정 엔진 — 블록 하나(1부·2부의 연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진들과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 신호 표시 시각 = 신호를 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 입력 시각 = 이벤트의 timeStamp
 *
 *  판정
 *  - 1부(hold): 조합의 입력이 한순간에 모두 눌려 있으면 성공. 순서는 상관없다.
 *    완성 전에 조합의 키를 떼도 실패가 아니다 — 다시 누르면 된다 (뗀 횟수는 기록).
 *    조합에 없는 키를 누르면 오답
 *  - 2부(sequence): 왼쪽부터 차례로. 순서가 틀리거나 다른 키면 오답.
 *    앞 키를 누른 채 다음 키를 눌러도 된다
 *  - Shift 는 고정 키(Sticky Keys) 상태도 인정한다: Shift 를 이미 뗐어도 다음 키 입력에
 *    Shift 가 걸려 있으면(event.shiftKey) 눌린 것으로 본다. 운동장애 사용자가 많이 쓰는
 *    운영체제 접근성 기능이고, 이것을 실패로 세면 기능을 쓰는 사람이 모두 실패한다
 *  - 마우스 왼쪽 버튼은 조합에 클릭이 있을 때만 센다
 *  - 신호를 켜기 전에 눌려 있는 키가 모두 떼어지기를 기다린다 (앞 회차에서 누른 채 둔 키)
 *
 *  시간
 *  - rtMs   = 신호 → 첫 입력 (읽고 준비)
 *  - execMs = 첫 입력 → 완성 (손이 해내는 시간)
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface ComboRunnerElements {
  arena: HTMLElement;
  /** 조합을 그리는 곳. data-state="on" 이면 보인다 */
  cue: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface ComboRunnerMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  wrong: string;
  falseStart: string;
  tooManyFalseStarts: string;
  miss: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface ComboRunnerResult {
  trials: ComboTrial[];
  frameIntervalMs: number | null;
}

export interface ComboRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'between' | 'waiting' | 'cue' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
const CONTROLS = 'button, a, input, select, textarea, label, summary';
const MAX_EVENTS = 40;
/** 눌린 채인 키가 떼어지기를 이 시간까지만 기다린다 (keyup 을 놓친 경우 대비) */
const RELEASE_WAIT_MAX_MS = 3000;
const MOUSE = 'Mouse0';

export function createComboRunner(
  el: ComboRunnerElements,
  config: ComboRunConfig,
  messages: ComboRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: ComboRunnerResult) => void },
): ComboRunner {
  const items = shuffleItems(config.items);
  const total = items.length;
  const frames = createFrameSampler();
  const trials: ComboTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  let releaseTimer: number | undefined;
  let waitingForRelease = false;

  /** 지금 눌려 있는 입력 (원래 코드 → 누른 시각) */
  const down = new Map<string, number>();

  // 회차 상태
  let foreperiodMs = 0;
  let falseStartsThisTrial = 0;
  let onsetAt: number | null = null;
  let firstAt: number | null = null;
  let events: ComboEvent[] = [];
  let earlyReleases = 0;
  let shiftReleases = 0;
  let shiftLatched = false;
  let seqPos = 0;
  let seqTimes: number[] = [];

  const item = (): ComboItem => items[trials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const renderCue = (it: ComboItem) => {
    el.cue.replaceChildren();
    const sep = config.part === 'hold' ? '+' : '→';
    it.target.forEach((input, i) => {
      if (i > 0) {
        const s = document.createElement('span');
        s.className = 'kc-sep';
        s.textContent = sep;
        el.cue.append(s);
      }
      const k = document.createElement('span');
      k.className = 'kc-key';
      k.textContent = inputLabel(input);
      el.cue.append(k);
    });
  };

  const setCue = (on: boolean) => {
    el.cue.dataset.state = on ? 'on' : 'off';
  };
  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, total);
  };
  const clearTimers = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    if (releaseTimer !== undefined) window.clearTimeout(releaseTimer);
    timer = undefined;
    releaseTimer = undefined;
    waitingForRelease = false;
  };
  const keysHeld = () => [...down.keys()].some((code) => code !== MOUSE);

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const resetTrial = () => {
    onsetAt = null;
    firstAt = null;
    events = [];
    earlyReleases = 0;
    shiftReleases = 0;
    shiftLatched = false;
    seqPos = 0;
    seqTimes = [];
  };

  const beginWaiting = (delayBeforeMs: number) => {
    state = 'between';
    clearTimers();
    timer = window.setTimeout(() => {
      setFeedback('');
      foreperiodMs = Math.round(
        config.foreperiodMinMs + Math.random() * (config.foreperiodMaxMs - config.foreperiodMinMs),
      );
      renderCue(item());
      resetTrial();
      state = 'waiting';
      timer = window.setTimeout(showWhenReleased, foreperiodMs);
    }, delayBeforeMs);
  };

  /** 눌린 키가 남아 있으면 뗄 때까지 기다렸다가 신호를 켠다 */
  const showWhenReleased = () => {
    timer = undefined;
    if (!keysHeld()) {
      showCue();
      return;
    }
    waitingForRelease = true;
    releaseTimer = window.setTimeout(() => {
      // keyup 을 놓쳤다고 보고 비운다
      down.clear();
      waitingForRelease = false;
      showCue();
    }, RELEASE_WAIT_MAX_MS);
  };

  const showCue = () => {
    waitingForRelease = false;
    if (releaseTimer !== undefined) window.clearTimeout(releaseTimer);
    releaseTimer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'waiting') return;
      setCue(true);
      state = 'cue';
      onsetAt = null;
      requestAnimationFrame((shownAt) => {
        if (state !== 'cue') return;
        onsetAt = shownAt;
        timer = window.setTimeout(() => finishTrial('miss', null, null), config.responseWindowMs);
      });
    });
  };

  const finishTrial = (outcome: ComboTrial['outcome'], at: number | null, wrongInput: string | null) => {
    clearTimers();
    setCue(false);
    const it = item();
    const latched = outcome === 'hit' && shiftLatched;
    trials.push({
      part: config.part,
      index: trials.length + 1,
      kind: it.kind,
      target: [...it.target],
      outcome,
      rtMs: firstAt !== null && onsetAt !== null ? round1(firstAt - onsetAt) : null,
      execMs: outcome === 'hit' && at !== null && firstAt !== null ? round1(at - firstAt) : null,
      interKeyMs:
        config.part === 'sequence' ? seqTimes.slice(1).map((t, i) => round1(t - seqTimes[i])) : null,
      // 고정 키로 완성했다면 Shift 를 뗀 것은 기능이 그렇게 동작한 것이지 놓친 것이 아니다
      earlyReleases: latched ? Math.max(earlyReleases - shiftReleases, 0) : earlyReleases,
      shiftLatched: latched,
      wrongInput,
      foreperiodMs,
      falseStarts: falseStartsThisTrial,
      events,
    });
    falseStartsThisTrial = 0;
    onsetAt = null;
    setProgress();

    if (outcome === 'error') setFeedback(messages.wrong);
    else if (outcome === 'miss') setFeedback(messages.miss);
    else if (outcome === 'invalid') setFeedback(messages.tooManyFalseStarts);

    if (trials.length >= total) {
      finish();
      return;
    }
    beginWaiting(outcome === 'hit' ? config.interTrialMs : config.recoverMs);
  };

  const falseStart = () => {
    clearTimers();
    setCue(false);
    onsetAt = null;
    falseStartsThisTrial += 1;
    if (falseStartsThisTrial > config.maxFalseStartsPerTrial) {
      finishTrial('invalid', null, null);
      return;
    }
    setFeedback(messages.falseStart);
    beginWaiting(config.recoverMs);
  };

  const isHeld = (req: string, shiftKey: boolean) => {
    if (req === 'Shift') {
      if (down.has('ShiftLeft') || down.has('ShiftRight')) return true;
      if (shiftKey) {
        shiftLatched = true;
        return true;
      }
      return false;
    }
    return [...down.keys()].some((code) => normalizeInput(code) === req);
  };

  const logEvent = (type: ComboEvent['type'], code: string, at: number) => {
    if (onsetAt === null || events.length >= MAX_EVENTS) return;
    events.push({ type, input: code, atMs: round1(at - onsetAt) });
  };

  const onInputDown = (code: string, at: number, shiftKey: boolean) => {
    const isMouse = code === MOUSE;
    if (state === 'waiting') {
      if (!isMouse) falseStart();
      return;
    }
    if (state !== 'cue') return;
    const it = item();
    const input = normalizeInput(code);
    if (isMouse && !it.target.includes(MOUSE)) return; // 클릭은 조합에 있을 때만 센다
    if (onsetAt === null || (firstAt === null && at - onsetAt < config.anticipationMs)) {
      falseStart();
      return;
    }
    logEvent('down', code, at);
    if (firstAt === null) firstAt = at;

    if (config.part === 'hold') {
      if (!it.target.includes(input)) {
        finishTrial('error', null, code);
        return;
      }
      const wasLatched = shiftLatched;
      if (it.target.every((req) => isHeld(req, shiftKey))) {
        finishTrial('hit', at, null);
        return;
      }
      shiftLatched = wasLatched; // 완성되지 않았으면 이번 확인으로 생긴 표시는 되돌린다
      return;
    }

    if (input !== it.target[seqPos]) {
      finishTrial('error', null, code);
      return;
    }
    seqTimes.push(at);
    seqPos += 1;
    if (seqPos === it.target.length) finishTrial('hit', at, null);
  };

  const onInputUp = (code: string, at: number) => {
    down.delete(code);
    if (state === 'cue' && onsetAt !== null && config.part === 'hold') {
      const input = normalizeInput(code);
      if (item().target.includes(input)) {
        logEvent('up', code, at);
        earlyReleases += 1;
        if (input === 'Shift') shiftReleases += 1;
      }
    }
    if (waitingForRelease && !keysHeld()) showCue();
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimers();
    setCue(false);
    detach();
    callbacks.onAbort(cause);
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    // Space 스크롤, Tab 포커스 이동 등 기본 동작을 막는다. Esc 는 항상 그만두기
    event.preventDefault();
    if (event.repeat) return;
    const at = eventTime(event);
    down.set(event.code, at);
    onInputDown(event.code, at, event.shiftKey);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    event.preventDefault();
    onInputUp(event.code, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    event.preventDefault();
    const at = eventTime(event);
    down.set(MOUSE, at);
    onInputDown(MOUSE, at, event.shiftKey);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (!down.has(MOUSE)) return;
    onInputUp(MOUSE, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const onContextMenu = (event: Event) => {
    event.preventDefault();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  /* ── 시작·정리 ─────────────────────────────────────────────────────────── */

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    window.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    window.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  const finish = () => {
    state = 'done';
    clearTimers();
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setCue(false);
      setProgress();
      setFeedback(messages.opening);
      attach();
      beginWaiting(config.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimers();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
