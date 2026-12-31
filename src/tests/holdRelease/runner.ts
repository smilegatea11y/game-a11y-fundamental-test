import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { round1 } from '../stats';
import { BAR_MS, HOLD_KEY, NEXT_DELAY_MS, TOTAL_MS } from './config';
import type { HoldTrial } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  누르고 떼기 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 회차마다: 준비 → 스페이스바를 누른 순간부터 막대가 찬다 → BAR_MS 에 "떼기" 칸에 닿으면
 *    칸이 밝아지고 "떼세요!" → 계속 누르고 있으면 채움이 같은 속도로 칸 안까지 이어진다
 *    (TOTAL_MS 에 막대 끝에서 멈춤) → 떼면 끝
 *  - 참여자가 누를 때까지 기다린다 (신호에 반응하는 시간이 섞이지 않게)
 *  - 막대는 누른 시각 기준으로 매 프레임 그린다. 뗀 순간 바로 비운다
 *  - 누른 채 두면 생기는 자동 반복(event.repeat)은 무시한다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface HoldReleaseRunnerElements {
  arena: HTMLElement;
  /** 막대 안을 채우는 부분 */
  fill: HTMLElement;
  /** 막대 오른쪽 끝의 "떼기" 칸. 채움이 닿으면 data-state="on" 으로 밝아진다 */
  endZone: HTMLElement;
  /** "1 / 3" — 막대 위 진행 표시 */
  progress: HTMLElement;
  /** 반응 영역의 문구. role="status" */
  feedback: HTMLElement;
}

export interface HoldReleaseRunnerMessages {
  progress: (done: number, total: number) => string;
  /** 블록 첫 회차의 준비 문구 */
  opening: string;
  /** 둘째 회차부터의 준비 문구 */
  ready: string;
  /** 막대가 다 찼을 때 */
  full: string;
  /** Space 가 아닌 키를 눌렀을 때 잠깐 (keyHint.ts) */
  otherKey: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface HoldReleaseRunnerResult {
  trials: HoldTrial[];
  frameIntervalMs: number | null;
}

export interface HoldReleaseRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'ready' | 'holding' | 'full' | 'between' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createHoldReleaseRunner(
  el: HoldReleaseRunnerElements,
  trialCount: number,
  messages: HoldReleaseRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: HoldReleaseRunnerResult) => void },
): HoldReleaseRunner {
  const frames = createFrameSampler();
  const trials: HoldTrial[] = [];
  const total = trialCount;

  let state: State = 'idle';
  let index = 0;
  let downAt = 0;
  /** 막대가 다 찬 화면이 나온 시각 (그다음 프레임) */
  let fullShownAt: number | null = null;
  let otherKeyCount = 0;
  let rafId = 0;
  const timers = new Set<number>();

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
    cancelAnimationFrame(rafId);
  };

  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  const setFill = (ratio: number) => {
    el.fill.style.transform = `scaleX(${ratio})`;
  };
  const setEndZone = (on: boolean) => {
    el.endZone.dataset.state = on ? 'on' : 'off';
  };

  /* ── 진행 ──────────────────────────────────────────────────────────────── */

  const ready = () => {
    state = 'ready';
    otherKeyCount = 0;
    fullShownAt = null;
    setFill(0);
    setEndZone(false);
    el.progress.textContent = messages.progress(index + 1, total);
    setFeedback(index === 0 ? messages.opening : messages.ready);
  };

  /**
   * 채움은 같은 속도로 떼기 칸 안까지 이어진다 (BAR_MS 에 칸 입구, TOTAL_MS 에 막대 끝).
   * 칸 입구에 닿은 순간이 "떼라" 신호다. 막대 끝에 닿으면 채움만 멈추고 계속 기다린다.
   */
  const draw = (now: number) => {
    if (state !== 'holding' && state !== 'full') return;
    const elapsed = now - downAt;
    const ratio = Math.min(1, Math.max(0, elapsed / TOTAL_MS));
    setFill(ratio);
    if (state === 'holding' && elapsed >= BAR_MS) {
      state = 'full';
      setEndZone(true);
      setFeedback(messages.full);
      // 바꾼 화면이 실제로 나온 시각 ≈ 다음 프레임. 그 프레임에서 계속 그린다
      rafId = requestAnimationFrame((shown) => {
        if (fullShownAt === null) fullShownAt = shown;
        draw(shown);
      });
      return;
    }
    if (ratio < 1) rafId = requestAnimationFrame(draw);
  };

  const press = (at: number) => {
    state = 'holding';
    downAt = at;
    setFeedback('');
    rafId = requestAnimationFrame(draw);
  };

  const release = (at: number) => {
    cancelAnimationFrame(rafId);
    const heldMs = at - downAt;
    const reachedEnd = heldMs >= BAR_MS;
    // 기준은 다 찬 화면이 실제로 나온 시각. 그 프레임보다 먼저 뗐으면 다 찬 시각
    const reference = fullShownAt !== null && fullShownAt <= at ? fullShownAt : downAt + BAR_MS;
    trials.push({
      index: index + 1,
      heldMs: round1(heldMs),
      reachedEnd,
      releaseLatencyMs: reachedEnd ? round1(Math.max(0, at - reference)) : null,
      otherKeyCount,
    });

    state = 'between';
    setFill(0);
    setEndZone(false);
    setFeedback('');
    later(next, NEXT_DELAY_MS);
  };

  const next = () => {
    index += 1;
    if (index < total) {
      ready();
      return;
    }
    state = 'done';
    detach();
    callbacks.onFinish({ trials, frameIntervalMs: frames.result() });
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
    if (event.code !== HOLD_KEY) {
      if (state === 'holding' || state === 'full') otherKeyCount += 1;
      // 누르기 전에 다른 키를 누르면 조용히 무시하지 않고 Space 를 누르라고 알려 준다
      if (state === 'ready' && !isModifierKey(event)) keyHint.show(messages.otherKey);
      return;
    }
    if (state === 'ready') press(eventTime(event));
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    event.preventDefault();
    if (event.code !== HOLD_KEY) return;
    if (state === 'holding' || state === 'full') release(eventTime(event));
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
      ready();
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
