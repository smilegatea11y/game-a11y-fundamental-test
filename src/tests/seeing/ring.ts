import type { GapDirection, RingTrial, SeeingPartId, SeeingPartResult, StaircaseSummary } from '../../types/tests';
import type { ChoiceRunnerResult, ChoiceSource } from '../hearing/choiceRunner';
import { createStaircase } from '../hearing/staircase';
import { round1 } from '../stats';
import {
  CONTRAST_RING_PX,
  contrastRange,
  contrastStaircase,
  fromDecilog,
  GAP_DIRECTIONS,
  michelsonPct,
  PART_BACKGROUND,
  PRACTICE_TRIALS,
  ringGrayFor,
  SEEING_PROTOCOL,
  SIZE_LIMITS,
  SIZE_RING_GRAY,
  SIZE_STAIRCASE,
  toDecilog,
} from './config';

/**
 * 고리 그리기와 회차 정하기. 측정 엔진은 청각의 "듣고 고르기" 엔진(choiceRunner)을 같이 쓴다 —
 * 소리를 내는 대신 고리를 그린다.
 */

/* ── 그리기 ────────────────────────────────────────────────────────────────── */

const ROTATION: Record<GapDirection, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };

/**
 * 캔버스에 고리를 그린다. 캔버스는 기기 픽셀 단위로 만들어 브라우저가 늘리거나 줄이지 않게
 * 한다 (늘리면 가장자리가 번져 대비가 바뀐다). 바탕은 캔버스 밖 영역 색이 그대로 비친다.
 */
export function drawRing(canvas: HTMLCanvasElement, diameterPx: number, gray: number, gap: GapDirection): void {
  const dpr = window.devicePixelRatio || 1;
  const size = Math.max(1, Math.round(diameterPx * dpr));
  canvas.width = size;
  canvas.height = size;
  canvas.style.width = `${size / dpr}px`;
  canvas.style.height = `${size / dpr}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const r = size / 2;
  const stroke = size / 5;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = `rgb(${gray}, ${gray}, ${gray})`;
  ctx.beginPath();
  ctx.arc(r, r, r, 0, Math.PI * 2);
  ctx.arc(r, r, r - stroke, 0, Math.PI * 2, true);
  ctx.fill();
  // 트인 곳: 가운데에서 바깥으로 굵기만큼의 띠를 지운다
  ctx.save();
  ctx.translate(r, r);
  ctx.rotate(ROTATION[gap]);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillRect(0, -stroke / 2, r + 1, stroke);
  ctx.restore();
}

export function clearRing(canvas: HTMLCanvasElement): void {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
}

/* ── 회차 정하기 ──────────────────────────────────────────────────────────── */

export interface RingMeta {
  level: number;
  diameterPx: number;
  ringGray: number;
  contrastPct: number;
}

/** 무작위 방향. 같은 방향이 세 번 연달아 나오지 않게 */
function directionStream(): () => GapDirection {
  const history: GapDirection[] = [];
  return () => {
    let next: GapDirection;
    do {
      next = GAP_DIRECTIONS[Math.floor(Math.random() * GAP_DIRECTIONS.length)];
    } while (history.length >= 2 && history[history.length - 1] === next && history[history.length - 2] === next);
    history.push(next);
    return next;
  };
}

/** 계단법 값 → 이 회차의 고리 */
function ringFor(part: SeeingPartId, level: number): RingMeta {
  const bg = PART_BACKGROUND[part];
  if (part === 'size') {
    const diameterPx = round1(fromDecilog(level));
    return { level: round1(level), diameterPx, ringGray: SIZE_RING_GRAY, contrastPct: round1(michelsonPct(SIZE_RING_GRAY, bg)) };
  }
  const ringGray = ringGrayFor(fromDecilog(level), bg);
  return {
    level: round1(level),
    diameterPx: CONTRAST_RING_PX,
    ringGray,
    contrastPct: Math.round(michelsonPct(ringGray, bg) * 100) / 100,
  };
}

export function createRingSource(
  part: SeeingPartId,
  practice: boolean,
  canvas: HTMLCanvasElement,
): ChoiceSource<GapDirection, RingMeta> & { summary: () => StaircaseSummary } {
  const staircase = createStaircase(part === 'size' ? SIZE_STAIRCASE : contrastStaircase(PART_BACKGROUND[part]));
  const practiceLevel =
    part === 'size' ? toDecilog(SIZE_LIMITS.practicePx) : toDecilog(contrastRange(PART_BACKGROUND[part]).maxPct);
  const pick = directionStream();
  let given = 0;
  return {
    next() {
      if (practice ? given >= PRACTICE_TRIALS : staircase.done()) return null;
      given += 1;
      const target = pick();
      const meta = ringFor(part, practice ? practiceLevel : staircase.level());
      return {
        target,
        meta,
        play: () => {
          drawRing(canvas, meta.diameterPx, meta.ringGray, target);
          return { onsetAt: performance.now(), cancel: () => clearRing(canvas) };
        },
      };
    },
    record(correct) {
      if (!practice) staircase.record(correct);
    },
    summary: () => staircase.summary(),
  };
}

/* ── 키·마우스 → 답 ───────────────────────────────────────────────────────── */

const ARROWS: Record<string, GapDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export const keyToGap = (event: KeyboardEvent): GapDirection | null => ARROWS[event.key] ?? null;

/** "안 보여요" — Space 키 (2026-12-31, see-v2) */
export const isUnseenKey = (event: KeyboardEvent): boolean => event.code === 'Space' || event.key === ' ';

/** "안 보여요" 칸(data-pass)을 왼쪽 버튼으로 눌렀을 때 */
export const isUnseenClick = (event: PointerEvent): boolean =>
  event.button === 0 && (event.target as Element | null)?.closest('[data-pass]') != null;

/** 화살표 칸(data-answer)을 눌렀을 때만 답이다 */
export function mouseToGap(event: PointerEvent): GapDirection | null {
  if (event.button !== 0) return null;
  const value = (event.target as Element | null)?.closest<HTMLElement>('[data-answer]')?.dataset.answer;
  return GAP_DIRECTIONS.find((d) => d === value) ?? null;
}

/* ── 결과 ──────────────────────────────────────────────────────────────────── */

type Run = ChoiceRunnerResult<GapDirection, RingMeta>;

const toTrial = (t: Run['trials'][number]): RingTrial => {
  const { meta, ...rest } = t;
  return { ...rest, ...meta };
};

export function buildSeeingPartResult(
  part: SeeingPartId,
  practice: Run | null,
  main: Run,
  staircase: StaircaseSummary,
): SeeingPartResult {
  const trials = main.trials.map(toTrial);
  const bg = PART_BACKGROUND[part];
  const threshold = staircase.thresholdDb === null ? null : fromDecilog(staircase.thresholdDb);
  return {
    protocol: SEEING_PROTOCOL,
    part,
    backgroundGray: bg,
    practice: practice?.trials.map(toTrial) ?? [],
    trials,
    staircase,
    thresholdDiameterPx: part === 'size' && threshold !== null ? round1(threshold) : null,
    thresholdContrastPct: part !== 'size' && threshold !== null ? Math.round(threshold * 100) / 100 : null,
    floorValue: part === 'size' ? SIZE_LIMITS.minPx : Math.round(contrastRange(bg).minPct * 100) / 100,
    correctCount: trials.filter((t) => t.correct).length,
    noResponseCount: trials.filter((t) => t.answer === null && !t.passed).length,
    unseenCount: trials.filter((t) => t.passed === true).length,
    environment: {
      frameIntervalMs: main.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
