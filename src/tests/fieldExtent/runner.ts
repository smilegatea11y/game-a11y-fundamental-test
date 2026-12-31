import type { FieldExtentTrial, InputKind } from '../../types/tests';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';
import { ANTICIPATION_MS, DOT_PX, edgeDistance, RT_START_RATIO, SPEED_PX_PER_S, unitVector } from './config';
import type { FieldExtentTrialSpec } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  보이는 범위 측정 엔진 — 연습 또는 본측정 한 묶음을 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  다른 엔진과 같은 원칙: React 바깥에서 DOM 을 직접 바꾸고, 측정 중 React state 를
 *  바꾸지 않는다. 입력 시각은 이벤트 timeStamp.
 *
 *  한 회차
 *  1. 대기 (가운데 십자만 보인다). 이때 누르거나 점이 나온 뒤 100ms 안에 누르면 pressesBefore 로
 *     세고 "점이 보일 때 누르세요"를 띄운 뒤 대기를 처음부터 다시 한다 (fe-v2)
 *  2. 점이 출발점에 나온다. 나온 시각 = 점을 켠 프레임의 다음 requestAnimationFrame 시각
 *  3. 점은 그 시각부터 일정한 속도로 가운데로 움직인다. 위치는 프레임마다 시각으로 계산한다
 *     (프레임이 밀려도 위치는 시각에 맞는다)
 *  4. 누르면: 누른 시각으로 그때 점의 위치를 계산해 남긴다 (화면에 그려진 위치가 아니라)
 *  5. 가운데에 닿을 때까지 안 누르면 notSeen
 *
 *  입력: 키보드의 아무 키나 마우스 버튼 (pointerType 'mouse'). 터치·펜은 세지 않는다.
 *  Esc 는 그만두기, 창·탭을 벗어나도 그만둔다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface FieldExtentElements {
  /** 반응 영역. 좌표의 기준 */
  arena: HTMLElement;
  dot: HTMLElement;
  progress: HTMLElement;
  /** 십자 아래 문구. role="status" */
  feedback: HTMLElement;
}

export interface FieldExtentMessages {
  progress: (done: number) => string;
  opening: string;
  /** 점이 나오기 전(또는 나온 직후)에 누름. 연습·본측정 모두 (fe-v2) */
  early: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface FieldExtentRunResult {
  trials: FieldExtentTrial[];
  frameIntervalMs: number | null;
}

export interface FieldExtentRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'opening' | 'wait' | 'moving' | 'gap' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
/** 회차 사이 쉬는 시간 (ms) */
const GAP_MS = 600;
const OPENING_MS = 2000;
const EARLY_MESSAGE_MS = 1200;

export function createFieldExtentRunner(
  el: FieldExtentElements,
  specs: readonly FieldExtentTrialSpec[],
  messages: FieldExtentMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: FieldExtentRunResult) => void },
): FieldExtentRunner {
  let state: State = 'idle';
  const trials: FieldExtentTrial[] = [];
  const frames = createFrameSampler();
  let timer: number | undefined;
  let messageTimer: number | undefined;
  let raf: number | undefined;

  // 이번 회차
  let pressesBefore = 0;
  /** 대기를 새로 시작할 때마다 바뀐다. 이미 점을 켜려던 프레임이 다시 시작 뒤에 켜지 않게 */
  let waitToken = 0;
  let onsetAt: number | null = null;
  let start = 0;
  let edge = 0;
  let dir = { x: 1, y: 0 };
  let center = { x: 0, y: 0 };

  /* ── 화면 조작 ─────────────────────────────────────────────────────────── */

  const placeDot = (distance: number) => {
    const x = center.x + dir.x * distance - DOT_PX / 2;
    const y = center.y + dir.y * distance - DOT_PX / 2;
    el.dot.style.transform = `translate(${x}px, ${y}px)`;
  };
  const setDot = (on: boolean) => {
    el.dot.dataset.state = on ? 'on' : 'off';
  };
  const clearMessageTimer = () => {
    if (messageTimer !== undefined) window.clearTimeout(messageTimer);
    messageTimer = undefined;
  };
  const setMessage = (text: string, ms?: number) => {
    clearMessageTimer();
    el.feedback.textContent = '';
    if (!text) return;
    el.feedback.textContent = text;
    if (ms !== undefined) {
      messageTimer = window.setTimeout(() => {
        el.feedback.textContent = '';
        messageTimer = undefined;
      }, ms);
    }
  };
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length);
  };
  const clearTimers = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (raf !== undefined) cancelAnimationFrame(raf);
    raf = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const spec = () => specs[trials.length];

  /** 반응시간 회차의 출발점: 같은 방향 첫 측정에서 누른 위치의 80%. 없으면 가장자리의 80% */
  const reactionStart = (angleDeg: number, edgePx: number) => {
    const first = trials.find((t) => t.kind === 'boundary' && t.angleDeg === angleDeg);
    const base = first?.pressDistancePx ?? edgePx;
    return base * RT_START_RATIO;
  };

  const beginTrial = () => {
    clearTimers();
    state = 'wait';
    const s = spec();
    const rect = el.arena.getBoundingClientRect();
    center = { x: rect.width / 2, y: rect.height / 2 };
    dir = unitVector(s.angleDeg);
    edge = edgeDistance(s.angleDeg, rect.width, rect.height);
    start = s.kind === 'reaction' ? reactionStart(s.angleDeg, edge) : edge;
    armWait();
  };

  /** 점을 출발점에 두고(꺼진 채) 대기 시간만큼 기다린다. 너무 일찍 누르면 이것만 다시 부른다 */
  const armWait = () => {
    clearTimers();
    setDot(false);
    onsetAt = null;
    state = 'wait';
    waitToken += 1;
    placeDot(start);
    timer = window.setTimeout(showDot, spec().foreperiodMs);
  };

  const showDot = () => {
    timer = undefined;
    const token = waitToken;
    raf = requestAnimationFrame(() => {
      if (state !== 'wait' || token !== waitToken) return;
      setDot(true);
      state = 'moving';
      onsetAt = null;
      raf = requestAnimationFrame(function step(now) {
        if (state !== 'moving') return;
        if (onsetAt === null) onsetAt = now;
        const d = start - (SPEED_PX_PER_S * (now - onsetAt)) / 1000;
        if (d <= 0) {
          placeDot(0);
          record(null, null, null);
          return;
        }
        placeDot(d);
        raf = requestAnimationFrame(step);
      });
    });
  };

  const record = (at: number | null, inputKind: InputKind | null, detail: string | null) => {
    if (raf !== undefined) cancelAnimationFrame(raf);
    raf = undefined;
    setDot(false);
    const s = spec();
    const elapsed = at === null || onsetAt === null ? null : Math.max(0, at - onsetAt);
    const pressDistance = elapsed === null ? null : Math.max(0, start - (SPEED_PX_PER_S * elapsed) / 1000);
    trials.push({
      index: trials.length + 1,
      kind: s.kind,
      angleDeg: s.angleDeg,
      foreperiodMs: s.foreperiodMs,
      edgeDistancePx: round1(edge),
      startDistancePx: round1(start),
      outcome: at === null ? 'notSeen' : 'seen',
      elapsedMs: elapsed === null ? null : round1(elapsed),
      pressDistancePx: pressDistance === null ? null : round1(pressDistance),
      pressesBefore,
      inputKind,
      inputDetail: detail,
    });
    pressesBefore = 0;
    onsetAt = null;
    setProgress();
    if (trials.length >= specs.length) {
      finish();
      return;
    }
    state = 'gap';
    timer = window.setTimeout(beginTrial, GAP_MS);
  };

  const respond = (inputKind: InputKind, detail: string, at: number) => {
    if (state === 'gap') {
      // 앞 회차가 끝난 뒤 쉬는 동안. 다음 회차의 "점 전에 누름"으로 센다
      pressesBefore += 1;
      setMessage(messages.early, EARLY_MESSAGE_MS);
      return;
    }
    if (state === 'wait') {
      tooEarly();
      return;
    }
    if (state !== 'moving') return; // 시작 문구 중 입력은 무시한다
    // 점을 켠 프레임이 화면에 나오기 전이거나 100ms 안 — 점을 보고 누른 것이 아니다
    if (onsetAt === null || at - onsetAt < ANTICIPATION_MS) {
      tooEarly();
      return;
    }
    record(at, inputKind, detail);
  };

  /** 너무 일찍 누름. 세고 알린 뒤 대기를 처음부터 다시 한다 (연타로 점을 낚지 못하게) */
  const tooEarly = () => {
    pressesBefore += 1;
    setMessage(messages.early, EARLY_MESSAGE_MS);
    armWait();
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimers();
    clearMessageTimer();
    setDot(false);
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
    // 측정 중에는 모든 키의 기본 동작을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return;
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
  const onWheel = (event: Event) => {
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
    el.arena.addEventListener('wheel', onWheel, { passive: false });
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
    el.arena.removeEventListener('wheel', onWheel);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  const finish = () => {
    state = 'done';
    clearTimers();
    clearMessageTimer();
    setDot(false);
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setDot(false);
      setProgress();
      setMessage(messages.opening);
      attach();
      state = 'opening';
      timer = window.setTimeout(() => {
        setMessage('');
        beginTrial();
      }, OPENING_MS);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimers();
      clearMessageTimer();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
