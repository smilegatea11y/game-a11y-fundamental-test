import type { VisualFieldTrial } from '../../types/tests';
import { pathMetrics } from '../pointing/metrics';
import type { Point, Sample } from '../pointing/metrics';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { FIELD_TIMING, ONSET_THRESHOLD_PX, START_MARK_PX, TARGET_SIZE_PX, targetPosition } from './config';
import type { FieldTrialSpec } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  주변 시야 + 무작위 표적 클릭 측정 엔진 — 연습 또는 본측정 한 묶음을 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  다른 엔진과 같은 원칙: React 바깥에서 DOM 을 직접 바꾸고, 측정 중 React state 를
 *  바꾸지 않는다. 입력 시각은 이벤트 timeStamp.
 *
 *  한 회차
 *  1. 가운데 시작점(＋)이 나온다. 눌러야 시작 — 눈과 커서가 가운데에 온다
 *  2. 시작점이 작은 회색 점으로 바뀌고(누른 것이 보이게), 정해진 대기 시간 뒤 표적이 나온다.
 *     이 사이 누른 것은 earlyClicks 로만 센다
 *  3. 표적이 나온 시각 = 표적을 켠 프레임의 다음 requestAnimationFrame 시각 (반응속도와 같다)
 *  4. 표적을 맞힐 때까지 누를 수 있다. 빗나간 클릭은 missClicks. 제한 시간이 지나면 timeout
 *  5. 찾기·반응 시간(onset): 표적이 나온 순간의 커서 위치에서 표적 쪽으로
 *     ONSET_THRESHOLD_PX 이상 나아간 첫 커서 표본의 시각
 *
 *  입력: 마우스 왼쪽 버튼(pointerType 'mouse')만. 키는 Esc(그만두기) 말고 기본 동작만 막는다.
 *  휠·오른쪽 클릭 메뉴·옆 버튼(뒤로 가기)을 막는다. 창을 벗어나면 그만둔다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface VisualFieldRunnerElements {
  /** 반응 영역. 좌표의 기준이자 크기가 표적 위치를 정한다 */
  arena: HTMLElement;
  startMark: HTMLElement;
  target: HTMLElement;
  progress: HTMLElement;
  /** 시작점 아래 안내 문구. role="status". 첫 시작점을 누르면 비운다 */
  feedback: HTMLElement;
}

export interface VisualFieldRunnerMessages {
  progress: (done: number) => string;
  opening: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface VisualFieldRunnerResult {
  trials: VisualFieldTrial[];
  frameIntervalMs: number | null;
}

export interface VisualFieldRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'ready' | 'waiting' | 'search' | 'between' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
const CONTROLS = 'button, a, input, select, textarea, label, summary';

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

export function createVisualFieldRunner(
  el: VisualFieldRunnerElements,
  specs: readonly FieldTrialSpec[],
  messages: VisualFieldRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: VisualFieldRunnerResult) => void },
): VisualFieldRunner {
  let state: State = 'idle';
  const trials: VisualFieldTrial[] = [];
  const frames = createFrameSampler();
  let timer: number | undefined;

  /** 지금 회차 */
  let k = 0;
  let cursor: Point | null = null;
  let earlyClicks = 0;
  let missClicks = 0;
  /** 표적이 화면에 나온 시각. 다음 프레임에서 정해지기 전에는 null */
  let appearAt: number | null = null;
  let onsetAt: number | null = null;
  let from: Point = { x: 0, y: 0 };
  let center: Point = { x: 0, y: 0 };
  let arenaSize = { width: 0, height: 0 };
  let samples: Sample[] = [];

  /* ── 화면 조작 ─────────────────────────────────────────────────────────── */

  const toArena = (clientX: number, clientY: number): Point => {
    const rect = el.arena.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const setStartMark = (mode: 'ready' | 'waiting' | 'off') => {
    el.startMark.dataset.state = mode;
  };

  const showTarget = (p: Point | null, sizePx = 0) => {
    if (p === null) {
      el.target.dataset.state = 'off';
      return;
    }
    el.target.style.width = `${sizePx}px`;
    el.target.style.height = `${sizePx}px`;
    el.target.style.left = `${p.x - sizePx / 2}px`;
    el.target.style.top = `${p.y - sizePx / 2}px`;
    el.target.dataset.state = 'on';
  };

  const setFeedback = (text: string) => {
    el.feedback.textContent = text;
  };

  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length);
  };

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const readyTrial = () => {
    state = 'ready';
    earlyClicks = 0;
    missClicks = 0;
    appearAt = null;
    onsetAt = null;
    samples = [];
    showTarget(null);
    setStartMark('ready');
  };

  const beginWait = () => {
    state = 'waiting';
    setStartMark('waiting');
    clearTimer();
    timer = window.setTimeout(appear, specs[k].foreperiodMs);
  };

  const appear = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'waiting') return;
      const spec = specs[k];
      const rect = el.arena.getBoundingClientRect();
      arenaSize = { width: rect.width, height: rect.height };
      center = targetPosition(spec, rect.width, rect.height);
      setStartMark('off');
      showTarget(center, TARGET_SIZE_PX[spec.size]);
      state = 'search';
      requestAnimationFrame((shownAt) => {
        if (state !== 'search') return;
        appearAt = shownAt;
        // 표적이 나온 순간의 커서 위치. 그 뒤로 움직이지 않았다면 시작점을 누른 곳이다
        from = cursor ?? { x: arenaSize.width / 2, y: arenaSize.height / 2 };
        samples = [{ ...from, t: shownAt }];
        timer = window.setTimeout(() => finishTrial(null, null), FIELD_TIMING.timeoutMs);
      });
    });
  };

  /** 커서 표본 하나. 표적 쪽으로 기준 거리만큼 나아간 첫 표본이 움직이기 시작한 시각이다 */
  const addSample = (p: Point, t: number) => {
    if (appearAt === null || t < appearAt) return;
    samples.push({ ...p, t });
    if (onsetAt !== null) return;
    const length = dist(from, center);
    if (length < 1) return;
    const along = ((p.x - from.x) * (center.x - from.x) + (p.y - from.y) * (center.y - from.y)) / length;
    if (along >= ONSET_THRESHOLD_PX) onsetAt = t;
  };

  const finishTrial = (hitPoint: Point | null, hitAt: number | null) => {
    clearTimer();
    const spec = specs[k];
    const sizePx = TARGET_SIZE_PX[spec.size];
    const shownAt = appearAt as number;
    if (hitPoint !== null && hitAt !== null) addSample(hitPoint, hitAt);
    const dx = center.x - arenaSize.width / 2;
    const dy = center.y - arenaSize.height / 2;
    const hitMs = hitAt === null ? null : round1(hitAt - shownAt);
    const onsetMs = onsetAt === null ? null : round1(onsetAt - shownAt);
    trials.push({
      index: trials.length + 1,
      direction: spec.direction,
      eccentricity: spec.eccentricity,
      size: spec.size,
      targetSizePx: sizePx,
      foreperiodMs: spec.foreperiodMs,
      targetXPx: round1(dx),
      targetYPx: round1(dy),
      targetXRatio: arenaSize.width > 0 ? Math.round((dx / (arenaSize.width / 2)) * 1000) / 1000 : 0,
      targetYRatio: arenaSize.height > 0 ? Math.round((dy / (arenaSize.height / 2)) * 1000) / 1000 : 0,
      eccentricityPx: round1(Math.hypot(dx, dy)),
      startDistancePx: round1(dist(from, center)),
      outcome: hitAt === null ? 'timeout' : 'hit',
      onsetMs,
      hitMs,
      movementMs: hitMs !== null && onsetMs !== null ? round1(hitMs - onsetMs) : null,
      missClicks,
      earlyClicks,
      path: pathMetrics(samples, from, center, sizePx / 2, shownAt),
    });
    setProgress();
    showTarget(null);
    state = 'between';
    timer = window.setTimeout(() => {
      timer = undefined;
      k += 1;
      if (k >= specs.length) finish();
      else readyTrial();
    }, FIELD_TIMING.afterTrialMs);
  };

  /* ── 그만두기·끝 ───────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    showTarget(null);
    setStartMark('off');
    detach();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    showTarget(null);
    setStartMark('off');
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest(CONTROLS)) return;
    event.preventDefault();
    const p = toArena(event.clientX, event.clientY);
    const t = eventTime(event);
    cursor = p;

    if (state === 'ready') {
      const rect = el.arena.getBoundingClientRect();
      const mid = { x: rect.width / 2, y: rect.height / 2 };
      if (dist(p, mid) > START_MARK_PX / 2) return; // 시작점만 시작으로 친다
      setFeedback('');
      beginWait();
      return;
    }
    if (state === 'waiting') {
      earlyClicks += 1;
      return;
    }
    if (state !== 'search' || appearAt === null) return;
    if (dist(p, center) <= TARGET_SIZE_PX[specs[k].size] / 2) {
      finishTrial(p, t);
      return;
    }
    missClicks += 1;
    addSample(p, t);
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType !== 'mouse') return;
    const rect = el.arena.getBoundingClientRect();
    const list = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [];
    for (const e of list.length > 0 ? list : [event]) {
      const p = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      cursor = p;
      if (state === 'search') addSample(p, eventTime(e));
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    event.preventDefault();
    if (event.key === 'Escape') abort('user');
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  const prevent = (event: Event) => event.preventDefault();
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  const attach = () => {
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    window.addEventListener('wheel', prevent, { passive: false });
    window.addEventListener('contextmenu', prevent, true);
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
    window.removeEventListener('wheel', prevent);
    window.removeEventListener('contextmenu', prevent, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  return {
    start() {
      if (state !== 'idle') return;
      k = 0;
      setProgress();
      setFeedback(messages.opening);
      attach();
      readyTrial();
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
