import type { InputKind, VigilanceOutcome, VigilanceTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import type { VigilanceRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  지속 집중 (PVT-B) 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진(tests/reactionTime/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 신호 표시 시각 = 신호를 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 반응 시각 = 이벤트의 timeStamp
 *  - 입력: 키보드의 아무 키나 마우스 버튼 (반응 영역 안). 터치·펜은 세지 않는다
 *  - Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 *
 *  진행: 시작 문구 → [빈 화면 1~4초 → 신호 → 누름(또는 30초)] 되풀이 → 3분이 되면 끝
 *  빈 화면에서 누르면 빈 화면을 처음부터 다시 기다린다 (연타로 신호를 낚지 못하게, pvtb-v2)
 *  빈 화면 1~4초의 앞 1초는 원본의 "반응시간 표시" 자리다. 우리는 숫자를 보여 주지 않는다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface VigilanceElements {
  /** 마우스 반응을 받는 영역 */
  arena: HTMLElement;
  /** 신호 원. data-state="on|off" */
  stimulus: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface VigilanceMessages {
  opening: string;
  /** 연습에서만: 신호 없이 또는 너무 빨리 누름 */
  early: string;
  /** 30초 동안 누르지 않았을 때 (연습·본측정 모두) */
  timeout: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface VigilanceRunResult {
  trials: VigilanceTrial[];
  /** 마지막 신호 뒤 끝날 때까지 빈 화면에서 누른 횟수 (회차에 붙일 곳이 없다) */
  trailingPresses: number;
  /** 시작 문구가 끝난 때부터 끝날 때까지 (ms) */
  elapsedMs: number;
  frameIntervalMs: number | null;
}

export interface VigilanceRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

/** ending = 마지막 안내를 보여 주고 끝내는 중. 누름은 세기만 하고 다시 기다리지 않는다 */
type State = 'idle' | 'opening' | 'isi' | 'stimulus' | 'ending' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다 */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createVigilanceRunner(
  el: VigilanceElements,
  config: VigilanceRunConfig,
  messages: VigilanceMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: VigilanceRunResult) => void },
): VigilanceRunner {
  const trials: VigilanceTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  let messageTimer: number | undefined;
  const frames = createFrameSampler();

  /** 시작 문구가 끝난 시각. 3분은 여기서부터 잰다 */
  let startAt = 0;
  // 이번 회차
  let isiMs = 0;
  let pressesBefore = 0;
  /** 빈 화면을 새로 시작할 때마다 바뀐다. 이미 신호를 켜려던 프레임이 다시 시작 뒤에 켜지 않게 */
  let isiToken = 0;
  /** 신호 표시 시각. 켠 직후 다음 프레임까지는 null */
  let onsetAt: number | null = null;

  const endAt = () => (config.durationMs === null ? Infinity : startAt + config.durationMs);
  const countReached = () => config.stimulusCount !== null && trials.length >= config.stimulusCount;

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStimulus = (on: boolean) => {
    el.stimulus.dataset.state = on ? 'on' : 'off';
  };
  const clearMessageTimer = () => {
    if (messageTimer !== undefined) window.clearTimeout(messageTimer);
    messageTimer = undefined;
  };
  /** 문구를 잠깐 띄운다. 같은 문구를 연달아 넣으면 스크린리더가 다시 읽지 않으므로 비웠다가 넣는다 */
  const flash = (text: string, ms: number) => {
    clearMessageTimer();
    el.feedback.textContent = '';
    el.feedback.textContent = text;
    messageTimer = window.setTimeout(() => {
      el.feedback.textContent = '';
      messageTimer = undefined;
    }, ms);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  /** 빈 화면을 시작한다. 3분 안에 다음 신호를 낼 수 없으면 3분이 되는 때에 끝낸다 */
  const beginIsi = () => {
    pressesBefore = 0;
    armIsi();
  };

  /** 빈 화면 시간을 새로 뽑아 기다린다. 빈 화면에서 누르면 이것만 다시 부른다 */
  const armIsi = () => {
    clearTimer();
    state = 'isi';
    isiToken += 1;
    isiMs = Math.round(config.isiMinMs + Math.random() * (config.isiMaxMs - config.isiMinMs));
    const now = performance.now();
    if (now + isiMs >= endAt()) {
      timer = window.setTimeout(finish, Math.max(0, endAt() - now));
      return;
    }
    timer = window.setTimeout(showStimulus, isiMs);
  };

  const showStimulus = () => {
    timer = undefined;
    const token = isiToken;
    requestAnimationFrame(() => {
      if (state !== 'isi' || token !== isiToken) return; // 그사이 멈췄거나 빈 화면을 다시 시작했다
      setStimulus(true);
      state = 'stimulus';
      onsetAt = null;
      requestAnimationFrame((shownAt) => {
        if (state !== 'stimulus') return;
        onsetAt = shownAt;
        timer = window.setTimeout(onTimeout, config.timeoutMs);
      });
    });
  };

  const record = (outcome: VigilanceOutcome, rtMs: number | null, inputKind: InputKind | null, detail: string | null) => {
    trials.push({
      index: trials.length + 1,
      onsetElapsedMs: onsetAt === null ? null : round1(onsetAt - startAt),
      outcome,
      rtMs,
      isiMs,
      pressesBefore,
      inputKind,
      inputDetail: detail,
    });
    onsetAt = null;
  };

  /** 회차가 끝났다. 끝낼 때가 됐으면 끝내고, 아니면 다음 빈 화면으로 */
  const next = (message: string) => {
    if (countReached() || performance.now() >= endAt()) {
      if (message) {
        // 연습 마지막 회차의 안내는 보여 주고 끝낸다
        flash(message, config.feedbackMs);
        state = 'ending';
        timer = window.setTimeout(finish, config.feedbackMs);
        return;
      }
      finish();
      return;
    }
    if (message) flash(message, config.feedbackMs);
    beginIsi();
  };

  const onTimeout = () => {
    timer = undefined;
    if (state !== 'stimulus') return;
    setStimulus(false);
    record('timeout', null, null, null);
    next(messages.timeout);
  };

  const respond = (inputKind: InputKind, detail: string, at: number) => {
    if (state === 'isi') {
      // 신호 없이 누름 = 너무 빠름. 빈 화면을 처음부터 다시 기다린다 (연타로 신호를 낚지 못하게)
      pressesBefore += 1;
      if (config.feedback) flash(messages.early, config.feedbackMs);
      armIsi();
      return;
    }
    if (state === 'ending') {
      pressesBefore += 1;
      return;
    }
    if (state !== 'stimulus') return; // 시작 문구 중 입력은 무시한다
    clearTimer();
    // 신호를 켠 프레임이 화면에 나오기 전이거나 100ms 안이면 신호를 보고 누른 것이 아니다
    const rt = onsetAt === null ? null : at - onsetAt;
    const early = rt === null || rt < config.anticipationMs;
    setStimulus(false);
    record(early ? 'early' : 'response', rt === null ? null : round1(rt), inputKind, detail);
    next(early && config.feedback ? messages.early : '');
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    clearMessageTimer();
    setStimulus(false);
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
    // 측정 중에는 모든 키의 기본 동작을 막는다 (Space 스크롤, Tab 포커스 이동 등).
    // Esc 는 항상 그만두기로 빠져나간다 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return; // 누르고 있는 키의 반복 입력은 반응이 아니다
    respond('keyboard', event.code || event.key, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return; // 터치·펜은 세지 않는다
    event.preventDefault();
    respond('mouse', `button ${event.button}`, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const onContextMenu = (event: Event) => {
    if (state !== 'idle' && state !== 'done') event.preventDefault();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  /* ── 시작·정리 ─────────────────────────────────────────────────────────── */

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    el.arena.addEventListener('pointerdown', onPointerDown);
    el.arena.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    el.arena.removeEventListener('pointerdown', onPointerDown);
    el.arena.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  const finish = () => {
    if (state === 'done') return;
    // 마지막 신호 뒤 빈 화면에서 누른 것. 아직 다음 신호가 없어 회차에 붙일 수 없다
    const trailingPresses = state === 'isi' || state === 'ending' ? pressesBefore : 0;
    state = 'done';
    clearTimer();
    clearMessageTimer();
    setStimulus(false);
    detach();
    callbacks.onFinish({
      trials: [...trials],
      trailingPresses,
      elapsedMs: round1(performance.now() - startAt),
      frameIntervalMs: frames.result(),
    });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setStimulus(false);
      el.feedback.textContent = messages.opening;
      attach();
      state = 'opening';
      timer = window.setTimeout(() => {
        el.feedback.textContent = '';
        startAt = performance.now();
        beginIsi();
      }, config.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      clearMessageTimer();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
