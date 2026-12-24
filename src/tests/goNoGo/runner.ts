import type { GoNoGoKind, GoNoGoOutcome, GoNoGoTrial, InputKind } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { makeSequence, trialCountOf } from './config';
import type { GoNoGoRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  누를 때와 참을 때 (Go/No-Go) 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진(tests/reactionTime/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 자극 표시 시각 = 자극을 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 반응 시각 = 이벤트의 timeStamp
 *  - 입력: 키보드의 아무 키나 마우스 버튼 (반응 영역 안). 터치·펜은 세지 않는다
 *  - Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 *
 *  반응속도와 다른 점
 *  - 진행 속도가 반응과 상관없이 정해져 있다: 자극 → 반응 시간(1초) → 빈 화면 → 다음 자극.
 *    누르면 자극은 바로 사라지지만 다음 자극은 반응 시간이 끝난 뒤에 나온다
 *  - 빈 화면에서 누른 것은 "너무 빨리 누름"으로 회차를 되풀이하지 않고, 횟수만 센다
 *    (되풀이하면 진행 속도가 사람마다 달라진다)
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface GoNoGoElements {
  /** 마우스 반응을 받는 영역 */
  arena: HTMLElement;
  /** 자극 자리. data-state="on|off", data-kind="go|noGo" */
  stimulus: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface GoNoGoMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  /** 연습에서만: 아군에 누름 · 적을 놓침 · 너무 빨리 누름 */
  commission: string;
  miss: string;
  early: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface GoNoGoRunResult {
  trials: GoNoGoTrial[];
  frameIntervalMs: number | null;
}

export interface GoNoGoRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'opening' | 'iti' | 'stimulus' | 'responded' | 'feedback' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다 */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createGoNoGoRunner(
  el: GoNoGoElements,
  config: GoNoGoRunConfig,
  messages: GoNoGoMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: GoNoGoRunResult) => void },
): GoNoGoRunner {
  const total = trialCountOf(config);
  const sequence = makeSequence(config);
  const trials: GoNoGoTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  const frames = createFrameSampler();

  // 이번 회차
  let itiMs = 0;
  let pressesBefore = 0;
  /** 자극 표시 시각. 켠 직후 다음 프레임까지는 null */
  let onsetAt: number | null = null;
  let response: { rtMs: number | null; early: boolean; kind: InputKind; detail: string } | null = null;
  let extraPresses = 0;

  const kind = (): GoNoGoKind => sequence[trials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStimulus = (on: boolean) => {
    el.stimulus.dataset.state = on ? 'on' : 'off';
  };
  const setFeedback = (text: string) => {
    // 같은 문구를 연달아 넣으면 스크린리더가 다시 읽지 않는다. 비웠다가 넣는다
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, total);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const beginIti = () => {
    clearTimer();
    state = 'iti';
    setFeedback('');
    pressesBefore = 0;
    itiMs = Math.round(config.itiMinMs + Math.random() * (config.itiMaxMs - config.itiMinMs));
    // 모양은 꺼진 상태에서 미리 바꿔 둔다. 켜는 순간에는 상태 하나만 바꾼다
    el.stimulus.dataset.kind = kind();
    timer = window.setTimeout(showStimulus, itiMs);
  };

  const showStimulus = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'iti') return; // 그사이 멈췄다
      setStimulus(true);
      state = 'stimulus';
      onsetAt = null;
      response = null;
      extraPresses = 0;
      requestAnimationFrame((shownAt) => {
        if (state !== 'stimulus' && state !== 'responded') return;
        onsetAt = shownAt;
        timer = window.setTimeout(endWindow, config.responseWindowMs);
      });
    });
  };

  /** 반응 시간이 끝났다. 회차를 기록하고 다음으로 */
  const endWindow = () => {
    clearTimer();
    setStimulus(false);
    const k = kind();
    const pressed = response !== null;
    const outcome: GoNoGoOutcome =
      response?.early === true
        ? 'early'
        : k === 'go'
          ? pressed
            ? 'hit'
            : 'miss'
          : pressed
            ? 'commission'
            : 'correctReject';
    trials.push({
      index: trials.length + 1,
      kind: k,
      outcome,
      rtMs: response?.rtMs ?? null,
      itiMs,
      pressesBefore,
      extraPresses,
      inputKind: response?.kind ?? null,
      inputDetail: response?.detail ?? null,
    });
    onsetAt = null;
    response = null;
    setProgress();

    if (trials.length >= total) {
      finish();
      return;
    }
    const message = !config.feedback
      ? ''
      : outcome === 'commission'
        ? messages.commission
        : outcome === 'miss'
          ? messages.miss
          : outcome === 'early'
            ? messages.early
            : '';
    if (message) {
      state = 'feedback';
      setFeedback(message);
      timer = window.setTimeout(beginIti, config.feedbackMs);
      return;
    }
    beginIti();
  };

  const respond = (inputKind: InputKind, detail: string, at: number) => {
    if (state === 'iti') {
      pressesBefore += 1;
      return;
    }
    if (state === 'responded') {
      extraPresses += 1;
      return;
    }
    if (state !== 'stimulus') return; // 시작 문구·피드백 중 입력은 무시한다
    // 자극을 켠 프레임이 화면에 나오기 전이거나 100ms 안이면 자극을 보고 누른 것이 아니다
    const rt = onsetAt === null ? null : at - onsetAt;
    const early = rt === null || rt < config.anticipationMs;
    response = { rtMs: rt === null ? null : round1(rt), early, kind: inputKind, detail };
    state = 'responded';
    setStimulus(false); // 맞힌 적이 사라지듯. 다음 자극은 반응 시간이 끝난 뒤
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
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
    state = 'done';
    clearTimer();
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setStimulus(false);
      setProgress();
      setFeedback(messages.opening);
      attach();
      state = 'opening';
      timer = window.setTimeout(beginIti, config.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
