import type {
  FieldDirection,
  VisualFieldEnvironment,
  VisualFieldGroupSummary,
  VisualFieldResult,
  VisualFieldSummary,
  VisualFieldTrial,
} from '../../types/tests';
import { median, roundOrNull } from '../stats';
import { DIRECTION_SIGN, FIELD_DIRECTIONS, VISUAL_FIELD_PROTOCOL } from './config';

/** 주변 시야 결과 계산. UI·DOM 을 모른다 (환경값만 window 에서 읽는다). */

const med = (values: (number | null)[]) =>
  roundOrNull(median(values.filter((v): v is number => v !== null)));

function group(key: string, trials: readonly VisualFieldTrial[]): VisualFieldGroupSummary {
  const hits = trials.filter((t) => t.outcome === 'hit');
  return {
    key,
    trialCount: trials.length,
    hitCount: hits.length,
    medianOnsetMs: med(hits.map((t) => t.onsetMs)),
    medianHitMs: med(hits.map((t) => t.hitMs)),
    medianMovementMs: med(hits.map((t) => t.movementMs)),
  };
}

const SIDES: { key: string; test: (d: FieldDirection) => boolean }[] = [
  { key: 'left', test: (d) => DIRECTION_SIGN[d].x < 0 },
  { key: 'right', test: (d) => DIRECTION_SIGN[d].x > 0 },
  { key: 'up', test: (d) => DIRECTION_SIGN[d].y < 0 },
  { key: 'down', test: (d) => DIRECTION_SIGN[d].y > 0 },
];

export function summarize(trials: readonly VisualFieldTrial[]): VisualFieldSummary {
  const all = group('all', trials);
  return {
    trialCount: trials.length,
    hitCount: all.hitCount,
    timeoutCount: trials.filter((t) => t.outcome === 'timeout').length,
    missClickCount: trials.reduce((sum, t) => sum + t.missClicks, 0),
    medianOnsetMs: all.medianOnsetMs,
    medianHitMs: all.medianHitMs,
    medianMovementMs: all.medianMovementMs,
    bySide: SIDES.map((s) => group(s.key, trials.filter((t) => s.test(t.direction)))),
    byDirection: FIELD_DIRECTIONS.map((d) => group(d, trials.filter((t) => t.direction === d))),
    byEccentricity: (['near', 'far'] as const).map((e) => group(e, trials.filter((t) => t.eccentricity === e))),
    bySize: (['large', 'small'] as const).map((s) => group(s, trials.filter((t) => t.size === s))),
  };
}

export function buildVisualFieldResult(
  trials: VisualFieldTrial[],
  frameIntervalMs: number | null,
  arena: { width: number; height: number },
): VisualFieldResult {
  const environment: VisualFieldEnvironment = {
    frameIntervalMs,
    devicePixelRatio: window.devicePixelRatio,
    viewportWidth: window.innerWidth,
    viewportHeight: window.innerHeight,
    arenaWidthPx: Math.round(arena.width),
    arenaHeightPx: Math.round(arena.height),
    screenWidthPx: window.screen.width,
    screenHeightPx: window.screen.height,
    screenAvailWidthPx: window.screen.availWidth,
    screenAvailHeightPx: window.screen.availHeight,
    windowOuterWidthPx: window.outerWidth,
    windowOuterHeightPx: window.outerHeight,
  };
  return { protocol: VISUAL_FIELD_PROTOCOL, trials, summary: summarize(trials), environment };
}
