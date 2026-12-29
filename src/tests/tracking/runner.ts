import { createFrameSampler, eventTime } from '../timing';
import { FIELD_W, LEAD_MS, TARGET_SIZE_PX, targetAt } from './config';
import type { TrackingBlock } from './config';
import type { TrackingRunData, TrackingSample } from './summary';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  표적 따라가기 측정 엔진 — 블록 하나(연습·느림·빠름 중 하나)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 표적 위치는 requestAnimationFrame 마다 식(config.targetAt)으로 정해 그린다.
 *    같은 갱신 시각의 커서 위치(마지막 pointermove)와 짝지어 표본으로 쌓는다
 *  - 커서는 pointermove(pointerType 'mouse')로 받는다. 프레임 사이 표본(getCoalescedEvents)으로
 *    커서가 움직인 길이를 잰다. 경로 원본은 남기지 않는다
 *  - 버튼은 누르지 않는 테스트다. 측정 중 클릭은 무시하되 기본 동작(글자 선택 등)은 막는다
 *  - 시작은 영역 가운데 "시작" 버튼 (Enter·Space 도 된다). Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface TrackingRunnerElements {
  arena: HTMLElement;
  /** 표적 영역 (FIELD_W × FIELD_H). 좌표의 기준 */
  field: HTMLElement;
  /** 움직이는 표적 */
  target: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 위쪽 문구. role="status" */
  feedback: HTMLElement;
  startButton: HTMLButtonElement;
}

export interface TrackingRunnerMessages {
  /** 남은 초 → 진행 표시 */
  progress: (secondsLeft: number) => string;
  opening: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface TrackingRunnerResult {
  run: TrackingRunData;
  frameIntervalMs: number | null;
}

export interface TrackingRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'ready' | 'running' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
const CONTROLS = 'button, a, input, select, textarea, label, summary';

export function createTrackingRunner(
  el: TrackingRunnerElements,
  block: TrackingBlock,
  messages: TrackingRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: TrackingRunnerResult) => void },
): TrackingRunner {
  let state: State = 'idle';
  const frames = createFrameSampler();
  const totalMs = LEAD_MS + block.scoredMs;
  let startedAt = 0;
  let raf: number | undefined;
  let lastSecondsLeft = -1;

  /** 마지막으로 본 커서 위치 (영역 좌표). 아직 움직이지 않았으면 null */
  let cursor: { x: number; y: number } | null = null;
  let lastPathPoint: { x: number; y: number } | null = null;
  let cursorPathPx = 0;
  const samples: TrackingSample[] = [];

  const toField = (clientX: number, clientY: number) => {
    const rect = el.field.getBoundingClientRect();
    const scale = rect.width > 0 ? FIELD_W / rect.width : 1;
    return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
  };

  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };

  const setProgress = (secondsLeft: number) => {
    if (secondsLeft === lastSecondsLeft) return;
    lastSecondsLeft = secondsLeft;
    el.progress.textContent = messages.progress(secondsLeft);
  };

  const drawTarget = (elapsed: number) => {
    const p = targetAt(elapsed, block.speed);
    el.target.style.transform = `translate(${p.x - TARGET_SIZE_PX / 2}px, ${p.y - TARGET_SIZE_PX / 2}px)`;
  };

  /* ── 진행 ──────────────────────────────────────────────────────────────── */

  const tick = (now: number) => {
    raf = undefined;
    if (state !== 'running') return;
    const elapsed = now - startedAt;
    if (elapsed >= totalMs) {
      finish();
      return;
    }
    drawTarget(elapsed);
    setProgress(Math.ceil((totalMs - elapsed) / 1000));
    if (elapsed >= LEAD_MS && cursor !== null) samples.push({ t: elapsed, cx: cursor.x, cy: cursor.y });
    raf = requestAnimationFrame(tick);
  };

  const begin = (at: number) => {
    if (state !== 'ready') return;
    el.arena.focus({ preventScroll: true });
    el.startButton.hidden = true;
    setFeedback('');
    startedAt = at;
    drawTarget(0);
    el.target.hidden = false;
    state = 'running';
    raf = requestAnimationFrame(tick);
  };

  const onStartClick = (event: MouseEvent) => {
    if (event instanceof PointerEvent && event.pointerType !== '' && event.pointerType !== 'mouse') return;
    begin(eventTime(event));
  };

  /* ── 그만두기·끝 ───────────────────────────────────────────────────────── */

  const stopLoop = () => {
    if (raf !== undefined) cancelAnimationFrame(raf);
    raf = undefined;
  };

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    stopLoop();
    el.target.hidden = true;
    detach();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    stopLoop();
    el.target.hidden = true;
    detach();
    callbacks.onFinish({
      run: { speed: block.speed, fromMs: LEAD_MS, toMs: totalMs, samples, cursorPathPx },
      frameIntervalMs: frames.result(),
    });
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const list = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
    const events = list.length > 0 ? list : [event];
    const scoring = state === 'running' && eventTime(event) - startedAt >= LEAD_MS;
    for (const e of events) {
      const p = toField(e.clientX, e.clientY);
      if (scoring && lastPathPoint !== null) cursorPathPx += Math.hypot(p.x - lastPathPoint.x, p.y - lastPathPoint.y);
      lastPathPoint = p;
      cursor = p;
    }
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state !== 'running') return;
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    // 버튼을 누르는 테스트가 아니다. 글자 선택·끌기가 끼어들지 않게 기본 동작만 막는다
    event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    if (state === 'ready' && !event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      begin(eventTime(event));
      return;
    }
    event.preventDefault();
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const onWheel = (event: WheelEvent) => event.preventDefault();
  const onContextMenu = (event: Event) => event.preventDefault();
  const onDragStart = (event: Event) => event.preventDefault();
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  const attach = () => {
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('contextmenu', onContextMenu, true);
    window.addEventListener('dragstart', onDragStart, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    el.startButton.addEventListener('click', onStartClick);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('contextmenu', onContextMenu, true);
    window.removeEventListener('dragstart', onDragStart, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    el.startButton.removeEventListener('click', onStartClick);
    frames.stop();
  };

  return {
    start() {
      if (state !== 'idle') return;
      el.target.hidden = true;
      setProgress(Math.ceil(totalMs / 1000));
      setFeedback(messages.opening);
      attach();
      state = 'ready';
      el.startButton.hidden = false;
      el.startButton.focus({ preventScroll: true });
    },
    abort() {
      abort('user');
    },
    destroy() {
      stopLoop();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
