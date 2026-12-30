import type { PrecisionClickTrial, PrecisionDoubleTrial, PrecisionDragTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { DOUBLE_CLICK_MS, DRAG_ITEM_PX, FIELD_W, TIMEOUT_MS } from './config';
import type { Point, PrecisionBlock, TrialSpec } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  정밀 조작 측정 엔진 — 블록 하나(한 부분의 연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  조준 클릭 엔진(tests/pointing/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 시각은 이벤트의 timeStamp
 *  - 마우스 왼쪽 버튼(pointerType 'mouse')만 센다. 터치·펜은 세지 않는다
 *  - Esc 는 그만두기, 창·탭을 벗어나도 그만둔다. 휠·오른쪽 클릭 메뉴·옆 버튼을 막는다
 *
 *  진행
 *  - 반응 영역 가운데 "시작" 버튼을 누르면(Enter·Space 도 된다) 첫 회차가 나온다. 시간을 재지
 *    않는다. 시작을 표적과 다른 동작으로 둔다 — 노란 원을 눌러 시작하면 그 클릭이 측정인지
 *    헷갈렸다 (2026-12-29)
 *  - 회차마다 성공할 때까지 다시 한다. 10초 안에 성공하지 못하면 넘어간다
 *  - 성공·실패의 판정 (Gajos 외 2007 의 클릭 성공 규칙: 누르고 떼는 것이 둘 다 표적 안)
 *    click  — 표적 안에서 누르고 표적 안에서 떼면 성공
 *    double — 표적 안에서 누르고 떼고, 0.5초 안에 다시 표적 안에서 누르고 떼면 성공
 *    drag   — 아이템을 눌러 끌고, 아이템이 칸 안에 다 들어간 채 떼면 성공.
 *             칸 밖에서 떼면 아이템이 처음 자리로 돌아간다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface PrecisionRunnerElements {
  arena: HTMLElement;
  /** 표적을 그리는 영역 (FIELD_W × FIELD_H). 좌표의 기준 */
  field: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 위쪽 문구. role="status" */
  feedback: HTMLElement;
  /** 블록 시작 버튼 (셸 버튼). 시작하면 숨긴다 */
  startButton: HTMLButtonElement;
}

export interface PrecisionRunnerMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  /** 연습에서만 — 실패 이유 */
  slow: string;
  moved: string;
  dropped: string;
}

export type AbortCause = 'user' | 'focusLost';

export type PrecisionTrial = PrecisionClickTrial | PrecisionDoubleTrial | PrecisionDragTrial;

export interface PrecisionRunnerResult {
  trials: PrecisionTrial[];
  frameIntervalMs: number | null;
}

export interface PrecisionRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'ready' | 'trial' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
/** 측정 중에도 눌러야 하는 화면 요소. 여기서 누른 것은 세지 않는다 */
const CONTROLS = 'button, a, input, select, textarea, label, summary';

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function createPrecisionRunner(
  el: PrecisionRunnerElements,
  block: PrecisionBlock,
  messages: PrecisionRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: PrecisionRunnerResult) => void },
): PrecisionRunner {
  let state: State = 'idle';
  const trials: PrecisionTrial[] = [];
  const frames = createFrameSampler();
  let timeoutTimer: number | undefined;
  let doubleTimer: number | undefined;

  // 이번 회차
  let shownAt = 0;
  let presses = 0;
  let misses = 0;
  let slips = 0;
  let slow = 0;
  let moved = 0;
  let drops = 0;
  let earlyDrops = 0;
  /** click·double: 표적 안에서 눌러 아직 떼지 않았다 */
  let pressInside = false;
  /** double: 첫 누름 (떼기까지 표적 안이었다). 0.5초가 지나면 비운다 */
  let first: { t: number; p: Point; released: boolean } | null = null;
  /** double: 두 번째 누름 */
  let second: { t: number; p: Point } | null = null;
  /** drag: 끄는 중이면 누른 지점과 아이템 중심의 차이 */
  let grab: { dx: number; dy: number; t: number } | null = null;
  let itemCenter: Point = { x: 0, y: 0 };

  let item: HTMLElement | null = null;

  const spec = (): TrialSpec => block.trials[trials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const place = (node: HTMLElement, center: Point, size: number) => {
    node.style.width = `${size}px`;
    node.style.height = `${size}px`;
    node.style.left = `${center.x - size / 2}px`;
    node.style.top = `${center.y - size / 2}px`;
  };

  const make = (className: string, center: Point, size: number) => {
    const node = document.createElement('div');
    node.className = className;
    place(node, center, size);
    el.field.append(node);
    return node;
  };

  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };

  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, block.trials.length);
  };

  const clearTimers = () => {
    if (timeoutTimer !== undefined) window.clearTimeout(timeoutTimer);
    if (doubleTimer !== undefined) window.clearTimeout(doubleTimer);
    timeoutTimer = undefined;
    doubleTimer = undefined;
  };

  /** 화면 좌표 → 영역 좌표. 스크롤돼도 맞도록 매번 영역 위치를 읽는다 */
  const toField = (clientX: number, clientY: number): Point => {
    const rect = el.field.getBoundingClientRect();
    const scale = rect.width > 0 ? FIELD_W / rect.width : 1;
    return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
  };

  const insideCircle = (p: Point, center: Point, size: number) => dist(p, center) <= size / 2;
  const insideSquare = (p: Point, center: Point, size: number) =>
    Math.abs(p.x - center.x) <= size / 2 && Math.abs(p.y - center.y) <= size / 2;

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const showTrial = (at: number) => {
    clearTimers();
    el.field.replaceChildren();
    item = null;
    shownAt = at;
    presses = 0;
    misses = 0;
    slips = 0;
    slow = 0;
    moved = 0;
    drops = 0;
    earlyDrops = 0;
    pressInside = false;
    first = null;
    second = null;
    grab = null;
    const s = spec();
    if (s.kind === 'drag') {
      // 칸을 먼저 그려 아이템이 그 위로 지나가게 한다
      make('pr-slot', s.to, DRAG_ITEM_PX + s.tolerancePx);
      itemCenter = { ...s.from };
      item = make('pr-item', itemCenter, DRAG_ITEM_PX);
    } else {
      make('pr-target', s.center, s.sizePx);
    }
    timeoutTimer = window.setTimeout(onTimeout, TIMEOUT_MS);
  };

  const record = (success: boolean, at: number, extra: { intervalMs?: number; movePx?: number; dragMs?: number }) => {
    clearTimers();
    const s = spec();
    const base = {
      index: trials.length + 1,
      outcome: success ? ('success' as const) : ('timeout' as const),
      timeMs: success ? round1(at - shownAt) : null,
      presses,
      misses,
      slips,
    };
    if (s.kind === 'click') {
      trials.push({ ...base, sizePx: s.sizePx, distancePx: s.distancePx });
    } else if (s.kind === 'double') {
      trials.push({
        ...base,
        sizePx: s.sizePx,
        distancePx: s.distancePx,
        slow,
        moved,
        intervalMs: extra.intervalMs === undefined ? null : round1(extra.intervalMs),
        movePx: extra.movePx === undefined ? null : round1(extra.movePx),
      });
    } else {
      trials.push({
        ...base,
        tolerancePx: s.tolerancePx,
        distancePx: s.distancePx,
        direction: s.direction,
        drops,
        earlyDrops,
        dragMs: extra.dragMs === undefined ? null : round1(extra.dragMs),
      });
    }
    setProgress();
    if (trials.length >= block.trials.length) {
      finish();
      return;
    }
    showTrial(at);
  };

  const onTimeout = () => {
    timeoutTimer = undefined;
    if (state !== 'trial') return;
    record(false, performance.now(), {});
  };

  /** 연습에서만 실패 이유를 알린다. 다음 누름이나 다음 회차에서 지운다 */
  const practiceNote = (text: string) => {
    if (block.practice) setFeedback(text);
  };

  /* ── 부분별 판정 ───────────────────────────────────────────────────────── */

  const clickDown = (p: Point) => {
    const s = spec();
    if (s.kind === 'drag') return;
    if (insideCircle(p, s.center, s.sizePx)) pressInside = true;
    else misses += 1;
  };

  const clickUp = (p: Point, t: number) => {
    const s = spec();
    if (s.kind !== 'click' || !pressInside) return;
    pressInside = false;
    if (insideCircle(p, s.center, s.sizePx)) record(true, t, {});
    else slips += 1;
  };

  const resetDouble = () => {
    first = null;
    second = null;
    pressInside = false;
    if (doubleTimer !== undefined) window.clearTimeout(doubleTimer);
    doubleTimer = undefined;
  };

  const doubleDown = (p: Point, t: number) => {
    const s = spec();
    if (s.kind !== 'double') return;
    const inside = insideCircle(p, s.center, s.sizePx);
    if (first !== null && first.released && t - first.t <= DOUBLE_CLICK_MS) {
      if (inside) {
        second = { t, p };
        pressInside = true;
        return;
      }
      // 두 번째 누름이 표적 밖이다
      moved += 1;
      resetDouble();
      practiceNote(messages.moved);
      return;
    }
    // 첫 누름. 앞 누름이 아직 떼지 않은 채였거나 0.5초를 넘겼으면 새로 시작한다
    resetDouble();
    if (!inside) {
      misses += 1;
      return;
    }
    first = { t, p, released: false };
    pressInside = true;
    doubleTimer = window.setTimeout(() => {
      doubleTimer = undefined;
      if (state !== 'trial' || first === null || second !== null) return;
      // 0.5초 안에 두 번째 누름이 오지 않았다
      slow += 1;
      first = null;
      pressInside = false;
      practiceNote(messages.slow);
    }, DOUBLE_CLICK_MS);
  };

  const doubleUp = (p: Point, t: number) => {
    const s = spec();
    if (s.kind !== 'double' || !pressInside) return;
    pressInside = false;
    const inside = insideCircle(p, s.center, s.sizePx);
    if (second !== null && first !== null) {
      if (inside) {
        record(true, t, { intervalMs: second.t - first.t, movePx: dist(first.p, second.p) });
        return;
      }
      slips += 1;
      resetDouble();
      practiceNote(messages.moved);
      return;
    }
    if (first !== null) {
      if (inside) {
        first.released = true;
        return;
      }
      slips += 1;
      resetDouble();
      practiceNote(messages.moved);
    }
  };

  const dragDown = (p: Point, t: number) => {
    if (insideSquare(p, itemCenter, DRAG_ITEM_PX)) grab = { dx: p.x - itemCenter.x, dy: p.y - itemCenter.y, t };
    else misses += 1;
  };

  const dragMove = (p: Point) => {
    if (grab === null || item === null) return;
    itemCenter = { x: p.x - grab.dx, y: p.y - grab.dy };
    place(item, itemCenter, DRAG_ITEM_PX);
  };

  const dragUp = (p: Point, t: number) => {
    const s = spec();
    if (s.kind !== 'drag' || grab === null) return;
    dragMove(p);
    const pressedAt = grab.t;
    grab = null;
    if (insideSquare(itemCenter, s.to, s.tolerancePx)) {
      record(true, t, { dragMs: t - pressedAt });
      return;
    }
    drops += 1;
    // 칸 쪽으로 간 거리 (처음 자리 → 칸 방향으로 잰 값). 절반도 안 되면 끄는 도중 놓친 것으로 본다
    const ux = (s.to.x - s.from.x) / s.distancePx;
    const uy = (s.to.y - s.from.y) / s.distancePx;
    const progressed = (itemCenter.x - s.from.x) * ux + (itemCenter.y - s.from.y) * uy;
    if (progressed < s.distancePx / 2) earlyDrops += 1;
    itemCenter = { ...s.from };
    if (item) place(item, itemCenter, DRAG_ITEM_PX);
    practiceNote(messages.dropped);
  };

  /** 블록 시작. 버튼을 숨기고 포커스를 반응 영역으로 옮긴 뒤 첫 회차를 보인다 */
  const begin = (at: number) => {
    if (state !== 'ready') return;
    el.arena.focus({ preventScroll: true });
    el.startButton.hidden = true;
    setFeedback('');
    state = 'trial';
    showTrial(at);
  };

  const onStartClick = (event: MouseEvent) => {
    // 터치·펜으로 누른 것은 세지 않는다 (키보드 Enter·Space 는 onKeyDown 이 받는다)
    if (event instanceof PointerEvent && event.pointerType !== '' && event.pointerType !== 'mouse') return;
    begin(eventTime(event));
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimers();
    el.field.replaceChildren();
    detach();
    callbacks.onAbort(cause);
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onPointerDown = (event: PointerEvent) => {
    if (state !== 'ready' && state !== 'trial') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    // "그만두기" 같은 버튼은 그대로 둔다. 그 밖의 곳은 반응 영역 밖이어도 누름으로 센다
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    event.preventDefault();
    // 버튼을 누른 채 창 밖으로 나가도 떼기를 받는다
    try {
      el.arena.setPointerCapture(event.pointerId);
    } catch {
      /* 잡을 수 없으면 창 안의 떼기만 받는다 */
    }
    const p = toField(event.clientX, event.clientY);
    const t = eventTime(event);

    if (state === 'ready') return; // 시작 전 누름은 세지 않는다 (시작은 버튼으로만)
    presses += 1;
    if (block.practice) setFeedback('');
    const s = spec();
    if (s.kind === 'click') clickDown(p);
    else if (s.kind === 'double') doubleDown(p, t);
    else dragDown(p, t);
  };

  const onPointerUp = (event: PointerEvent) => {
    if (state !== 'trial') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    const p = toField(event.clientX, event.clientY);
    const t = eventTime(event);
    const s = spec();
    if (s.kind === 'click') clickUp(p, t);
    else if (s.kind === 'double') doubleUp(p, t);
    else dragUp(p, t);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (state !== 'trial' || event.pointerType !== 'mouse' || grab === null) return;
    dragMove(toField(event.clientX, event.clientY));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    // 시작 버튼이 떠 있을 때 Enter·Space 는 시작이다 (버튼 기본 동작은 아래에서 막으므로 직접 부른다)
    if (state === 'ready' && !event.repeat && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      begin(eventTime(event));
      return;
    }
    // Space 스크롤, Tab 포커스 이동 등을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const onWheel = (event: WheelEvent) => event.preventDefault();
  const onContextMenu = (event: Event) => event.preventDefault();
  /** 브라우저 기본 끌기(그림·글자 끌기)가 끼어들지 않게 한다 */
  const onDragStart = (event: Event) => event.preventDefault();
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  /* ── 시작·정리 ─────────────────────────────────────────────────────────── */

  const attach = () => {
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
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
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    window.removeEventListener('pointermove', onPointerMove);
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

  const finish = () => {
    state = 'done';
    clearTimers();
    el.field.replaceChildren();
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      el.field.replaceChildren();
      setProgress();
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
      clearTimers();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
