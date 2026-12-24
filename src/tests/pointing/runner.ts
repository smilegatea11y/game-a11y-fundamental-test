import type { PointingTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { FIELD_SIZE_PX, targetAt, targetCenter, TARGET_COUNT } from './config';
import type { PointingRunConfig } from './config';
import { axisFrame, pathMetrics } from './metrics';
import type { Point, Sample } from './metrics';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  조준 클릭 측정 엔진 — 블록 하나(연습 또는 표적 크기 하나)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 시각은 이벤트의 timeStamp. 이동 시간 = 이번 클릭 − 앞 클릭 (ISO 9241-411)
 *
 *  진행
 *  - 원 위에 표적 13개를 그리고, 처음 표적(맨 위)을 켠다. 이것을 누르면 시작이다
 *    (시간을 재지 않는다 — 시작 문구를 읽고 준비할 수 있다)
 *  - 누를 때마다 맞은편 표적이 켜진다. 빗나가도 넘어간다. 제한 시간이 지나면 넘어간다
 *  - 커서 위치는 pointermove 로 모은다 (getCoalescedEvents 로 프레임 사이 표본까지).
 *    경로 원본은 남기지 않고 회차가 끝날 때 지표로 줄인다 (metrics.ts)
 *
 *  입력
 *  - 마우스 왼쪽 버튼(pointerType 'mouse')만 센다. 트랙패드·트랙볼·헤드 마우스·
 *    아이트래커도 운영체제에서 마우스로 들어온다. 터치·펜은 세지 않는다 (CLAUDE.md)
 *  - 키는 쓰지 않는다. Esc 는 그만두기, 그 밖의 키는 기본 동작만 막는다
 *  - 측정 중 휠 스크롤을 막는다 — 표적이 커서 아래에서 움직이면 경로가 끊긴다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface PointingRunnerElements {
  arena: HTMLElement;
  /** 표적을 그리는 정사각형 영역 (FIELD_SIZE_PX). 좌표의 기준 */
  field: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 가운데의 문구. role="status". 시작 표적을 누르면 비운다 */
  feedback: HTMLElement;
}

export interface PointingRunnerMessages {
  /** 이 블록에서 끝낸 회차 수 → 진행 표시 */
  progress: (done: number) => string;
  opening: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface PointingRunnerResult {
  trials: PointingTrial[];
  frameIntervalMs: number | null;
}

export interface PointingRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'ready' | 'moving' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다. */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

/** 측정 중에도 눌러야 하는 화면 요소. 여기서 누른 것은 클릭으로 세지 않는다 */
const CONTROLS = 'button, a, input, select, textarea, label, summary';

export function createPointingRunner(
  el: PointingRunnerElements,
  config: PointingRunConfig,
  messages: PointingRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: PointingRunnerResult) => void },
): PointingRunner {
  const width = config.targetWidthPx;
  const radius = width / 2;
  let state: State = 'idle';
  const trials: PointingTrial[] = [];
  const targets: HTMLElement[] = [];
  const frames = createFrameSampler();
  let timer: number | undefined;

  /** j 번째 이동의 도착 표적. j = 0 은 시작 표적 */
  let j = 0;
  /** 이번 이동의 시작 지점·시각 (앞 클릭, 또는 시간 초과 때의 커서 위치) */
  let startPoint: Point = targetCenter(targetAt(0));
  let startT = 0;
  let afterTimeout = false;
  let samples: Sample[] = [];
  /** 마지막으로 본 커서 위치. 시간 초과 뒤 다음 이동의 시작점이 된다 */
  let cursor: Point | null = null;

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const build = () => {
    el.field.replaceChildren();
    for (let k = 0; k < TARGET_COUNT; k += 1) {
      const c = targetCenter(k);
      const t = document.createElement('div');
      t.className = 'pt-target';
      t.dataset.state = 'off';
      t.style.width = `${width}px`;
      t.style.height = `${width}px`;
      t.style.left = `${c.x - radius}px`;
      t.style.top = `${c.y - radius}px`;
      el.field.append(t);
      targets.push(t);
    }
  };

  const setActive = (k: number | null) => {
    targets.forEach((t, i) => {
      t.dataset.state = i === k ? 'on' : 'off';
    });
  };

  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };

  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length);
  };

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /** 화면 좌표 → 표적 영역 좌표. 스크롤돼도 맞도록 매번 영역 위치를 읽는다 */
  const toField = (clientX: number, clientY: number): Point => {
    const rect = el.field.getBoundingClientRect();
    // 영역은 CSS 로 FIELD_SIZE_PX 고정이지만, 혹시 다르게 그려졌으면 비율로 맞춘다
    const scale = rect.width > 0 ? FIELD_SIZE_PX / rect.width : 1;
    return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const beginMove = () => {
    setActive(targetAt(j));
    samples = [{ ...startPoint, t: startT }];
    clearTimer();
    timer = window.setTimeout(onTimeout, config.timeoutMs);
  };

  const record = (outcome: PointingTrial['outcome'], end: Point | null, endT: number) => {
    const from = targetCenter(targetAt(j - 1));
    const to = targetCenter(targetAt(j));
    const frame = axisFrame(from, to);
    const path = pathMetrics(samples, from, to, radius, startT);
    trials.push({
      index: trials.length + 1,
      targetWidthPx: width,
      amplitudePx: round1(frame.length),
      outcome,
      afterTimeout,
      movementMs: end === null ? null : round1(endT - startT),
      endAlongPx: end === null ? null : round1(frame.along(end, to)),
      endAcrossPx: end === null ? null : round1(frame.across(end, to)),
      movedAlongPx: end === null ? null : round1(frame.along(end, startPoint)),
      path,
    });
    setProgress();
  };

  const advance = () => {
    if (trials.length >= config.moves) {
      finish();
      return;
    }
    j += 1;
    beginMove();
  };

  const select = (p: Point, t: number) => {
    clearTimer();
    samples.push({ ...p, t });
    const hit = Math.hypot(p.x - targetCenter(targetAt(j)).x, p.y - targetCenter(targetAt(j)).y) <= radius;
    record(hit ? 'hit' : 'miss', p, t);
    startPoint = p;
    startT = t;
    afterTimeout = false;
    advance();
  };

  const onTimeout = () => {
    timer = undefined;
    if (state !== 'moving') return;
    const now = performance.now();
    record('timeout', null, now);
    // 다음 이동은 지금 커서가 있는 곳에서 시작한다. 표적이 아니므로 처리량에서 뺀다
    startPoint = cursor ?? startPoint;
    startT = now;
    afterTimeout = true;
    advance();
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    setActive(null);
    detach();
    callbacks.onAbort(cause);
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onPointerDown = (event: PointerEvent) => {
    if (state !== 'ready' && state !== 'moving') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    // 반응 영역 밖으로 지나쳐 누른 것도 빗나감으로 센다. 단 "그만두기" 같은 버튼은 그대로 둔다
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    // 텍스트 선택·끌기·포커스 이동이 끼어들지 않게 한다
    event.preventDefault();
    const p = toField(event.clientX, event.clientY);
    const t = eventTime(event);
    cursor = p;

    if (state === 'ready') {
      const start = targetCenter(targetAt(0));
      if (Math.hypot(p.x - start.x, p.y - start.y) > radius) return; // 시작 표적만 시작으로 친다
      setFeedback('');
      startPoint = p;
      startT = t;
      afterTimeout = false;
      state = 'moving';
      j = 1;
      beginMove();
      return;
    }
    select(p, t);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const rect = el.field.getBoundingClientRect();
    const scale = rect.width > 0 ? FIELD_SIZE_PX / rect.width : 1;
    const list = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
    const events = list.length > 0 ? list : [event];
    for (const e of events) {
      const p = { x: (e.clientX - rect.left) * scale, y: (e.clientY - rect.top) * scale };
      cursor = p;
      if (state === 'moving') samples.push({ ...p, t: eventTime(e) });
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    // Space 스크롤, Tab 포커스 이동 등을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };

  const onWheel = (event: WheelEvent) => {
    event.preventDefault();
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
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('contextmenu', onContextMenu, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    setActive(null);
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      build();
      j = 0;
      setActive(targetAt(0));
      setProgress();
      setFeedback(messages.opening);
      attach();
      state = 'ready';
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
