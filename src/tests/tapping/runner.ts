import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { COLLECT_GRACE_MS, STOP_DISPLAY_MS, TAP_KEY } from './config';
import type { TappingRunConfig } from './config';
import type { Tap } from './metrics';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  연타 측정 엔진 — 블록 하나(연습, 10초, 30초 중 하나)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - (쉬는 시간) → 준비 → 스페이스바를 처음 누른 순간부터 durationMs → "그만!"
 *  - 세는 기준은 입력 이벤트의 시각(timeStamp). 끝 시각 이전에 누른 것만 센다
 *  - 누른 채 두면 생기는 자동 반복(event.repeat)은 세지 않는다 — 떼었다 누른 것만
 *  - 스페이스바가 아닌 키는 세지 않고 횟수만 남긴다. 마우스는 쓰지 않는다
 *    (마우스 버튼에 스페이스바를 지정하면 키보드 입력으로 들어온다)
 *  - 화면에는 남은 시간만 보여 준다. 누른 횟수는 결과 수치라 보여 주지 않는다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface TappingRunnerElements {
  arena: HTMLElement;
  /** 반응 영역의 큰 문구. role="status" — 상태가 바뀔 때만 바꾼다 */
  feedback: HTMLElement;
  /** 이번 블록의 시간·남은 시간. 매초 바뀌므로 라이브 리전이 아니다 */
  clock: HTMLElement;
}

export interface TappingRunnerMessages {
  opening: string;
  /** opening 앞에 붙는 스크린리더 전용 문구 (clock 숫자가 낭독되지 않으므로) */
  openingSr: string;
  rest: string;
  stop: string;
  countdown: (seconds: number) => string;
  /** Space 가 아닌 키를 눌렀을 때 잠깐 (keyHint.ts) */
  otherKey: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface TappingRunnerResult {
  taps: Tap[];
  otherKeyCount: number;
  frameIntervalMs: number | null;
}

export interface TappingRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'rest' | 'ready' | 'tapping' | 'stopping' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
/** 남은 시간 표시를 고치는 간격. 초 단위로만 보여 주므로 이 정도면 충분하다 */
const CLOCK_TICK_MS = 100;

export function createTappingRunner(
  el: TappingRunnerElements,
  config: TappingRunConfig,
  messages: TappingRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: TappingRunnerResult) => void },
): TappingRunner {
  const frames = createFrameSampler();
  const taps: Tap[] = [];
  let otherKeyCount = 0;
  let state: State = 'idle';
  let endAt = 0;
  const timers = new Set<number>();
  let clockTimer: number | undefined;

  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, Math.max(0, ms));
    timers.add(id);
  };
  const clearTimers = () => {
    timers.forEach((id) => window.clearTimeout(id));
    timers.clear();
    if (clockTimer !== undefined) window.clearInterval(clockTimer);
    clockTimer = undefined;
  };

  const setFeedback = (text: string, srPrefix = '') => {
    el.feedback.textContent = '';
    if (!text) return;
    if (srPrefix) {
      const hidden = document.createElement('span');
      hidden.className = 'visually-hidden';
      hidden.textContent = srPrefix;
      el.feedback.append(hidden);
    }
    el.feedback.append(text);
  };
  const keyHint = createKeyHint(el.feedback);

  /** until 시각까지 남은 초를 format 으로 보여 준다 */
  const runClock = (until: number, format: (s: number) => string) => {
    if (clockTimer !== undefined) window.clearInterval(clockTimer);
    let shown = -1;
    const tick = () => {
      const s = Math.max(0, Math.ceil((until - performance.now()) / 1000));
      if (s !== shown) {
        shown = s;
        el.clock.textContent = format(s);
      }
    };
    tick();
    clockTimer = window.setInterval(tick, CLOCK_TICK_MS);
  };
  const stopClock = () => {
    if (clockTimer !== undefined) window.clearInterval(clockTimer);
    clockTimer = undefined;
    el.clock.textContent = '';
  };

  /* ── 진행 ──────────────────────────────────────────────────────────────── */

  const ready = () => {
    stopClock();
    state = 'ready';
    setFeedback(messages.opening, messages.openingSr);
    // 시작 전에는 이번 블록의 전체 시간을 그대로 보여 준다 ("30초")
    el.clock.textContent = messages.countdown(Math.round(config.durationMs / 1000));
  };

  const begin = (at: number) => {
    state = 'tapping';
    endAt = at + config.durationMs;
    taps.push({ down: at, up: null });
    setFeedback('');
    runClock(endAt, messages.countdown);
    later(stop, endAt - performance.now());
  };

  const stop = () => {
    state = 'stopping';
    stopClock();
    setFeedback(messages.stop);
    later(collect, COLLECT_GRACE_MS);
  };

  const collect = () => {
    state = 'done';
    detach();
    const result = { taps: [...taps], otherKeyCount, frameIntervalMs: frames.result() };
    later(() => callbacks.onFinish(result), STOP_DISPLAY_MS - COLLECT_GRACE_MS);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimers();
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
    // Space 스크롤 등 기본 동작을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return;
    const at = eventTime(event);
    const counting = state === 'tapping' || (state === 'stopping' && at <= endAt);
    if (event.code !== TAP_KEY) {
      if (counting) otherKeyCount += 1;
      // 조용히 무시하지 않고 Space 를 누르라고 알려 준다 (시작 전 · 재는 중)
      if ((state === 'ready' || counting) && !isModifierKey(event)) keyHint.show(messages.otherKey);
      return;
    }
    if (state === 'ready') {
      begin(at);
      return;
    }
    if (counting && at <= endAt) taps.push({ down: at, up: null });
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    event.preventDefault();
    if (event.code !== TAP_KEY) return;
    const last = taps[taps.length - 1];
    if (last && last.up === null) last.up = eventTime(event);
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

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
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
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    window.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
    keyHint.dispose();
  };

  return {
    start() {
      if (state !== 'idle') return;
      attach();
      if (config.restBeforeMs > 0) {
        state = 'rest';
        // 쉬는 동안에는 숫자를 띄우지 않는다. 쉬는 초와 다음 블록 초가 함께 보이면 헷갈린다
        setFeedback(messages.rest);
        later(ready, config.restBeforeMs);
      } else {
        ready();
      }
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
