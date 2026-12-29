import type {
  PrecisionClickTrial,
  PrecisionPartId,
  PrecisionDoubleSizeSummary,
  PrecisionDoubleTrial,
  PrecisionDragSizeSummary,
  PrecisionDragTrial,
  PrecisionPartRecord,
  PrecisionResult,
  PrecisionSizeSummary,
} from '../../types/tests';
import { median, roundOrNull } from '../stats';
import { CLICK_SIZES, DOUBLE_SIZES, DRAG_TOLERANCES, PRECISION_PROTOCOL } from './config';

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const medianOf = (values: (number | null)[]) =>
  roundOrNull(median(values.filter((v): v is number => v !== null)));

interface BaseTrial {
  outcome: 'success' | 'timeout';
  timeMs: number | null;
  misses: number;
  slips: number;
}

/** 실패 없이 바로 성공했나. failures 는 부분마다 다른 실패 횟수의 합 */
function baseSummary<T extends BaseTrial>(sizePx: number, trials: T[], failures: (t: T) => number): PrecisionSizeSummary {
  const successes = trials.filter((t) => t.outcome === 'success');
  return {
    sizePx,
    trialCount: trials.length,
    successCount: successes.length,
    firstTryCount: successes.filter((t) => failures(t) === 0).length,
    medianTimeMs: medianOf(successes.map((t) => t.timeMs)),
    misses: sum(trials.map((t) => t.misses)),
    slips: sum(trials.map((t) => t.slips)),
  };
}

export function clickSummary(trials: PrecisionClickTrial[]): PrecisionSizeSummary[] {
  return CLICK_SIZES.map((size) =>
    baseSummary(
      size,
      trials.filter((t) => t.sizePx === size),
      (t) => t.misses + t.slips,
    ),
  );
}

export function doubleSummary(trials: PrecisionDoubleTrial[]): PrecisionDoubleSizeSummary[] {
  return DOUBLE_SIZES.map((size) => {
    const mine = trials.filter((t) => t.sizePx === size);
    const successes = mine.filter((t) => t.outcome === 'success');
    return {
      ...baseSummary(size, mine, (t) => t.misses + t.slips + t.slow + t.moved),
      slow: sum(mine.map((t) => t.slow)),
      moved: sum(mine.map((t) => t.moved)),
      medianIntervalMs: medianOf(successes.map((t) => t.intervalMs)),
      medianMovePx: medianOf(successes.map((t) => t.movePx)),
    };
  });
}

export function dragSummary(trials: PrecisionDragTrial[]): PrecisionDragSizeSummary[] {
  return DRAG_TOLERANCES.map((tol) => {
    const mine = trials.filter((t) => t.tolerancePx === tol);
    const successes = mine.filter((t) => t.outcome === 'success');
    return {
      ...baseSummary(tol, mine, (t) => t.misses + t.slips + t.drops),
      drops: sum(mine.map((t) => t.drops)),
      earlyDrops: sum(mine.map((t) => t.earlyDrops)),
      medianDragMs: medianOf(successes.map((t) => t.dragMs)),
    };
  });
}

export interface PrecisionCollected {
  click: PrecisionClickTrial[] | 'skipped';
  double: PrecisionDoubleTrial[] | 'skipped';
  drag: PrecisionDragTrial[] | 'skipped';
}

/** 부분 하나의 결과를 넣는다. 부분마다 회차 종류는 config.blocksOf 가 정하므로 여기서 맞춘다 */
export function setPart(c: PrecisionCollected, part: PrecisionPartId, value: readonly unknown[] | 'skipped') {
  (c as unknown as Record<PrecisionPartId, unknown>)[part] = value;
}

const partRecord = <T, S>(trials: T[] | 'skipped', summarize: (t: T[]) => S[]): PrecisionPartRecord<T, S> =>
  trials === 'skipped' ? { status: 'skipped' } : { status: 'completed', trials, bySize: summarize(trials) };

export function buildPrecisionResult(collected: PrecisionCollected, frameIntervals: (number | null)[]): PrecisionResult {
  return {
    protocol: PRECISION_PROTOCOL,
    parts: {
      click: partRecord(collected.click, clickSummary),
      double: partRecord(collected.double, doubleSummary),
      drag: partRecord(collected.drag, dragSummary),
    },
    environment: {
      frameIntervalMs: medianOf(frameIntervals),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
