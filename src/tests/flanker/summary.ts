import type { FlankerConditionSummary, FlankerResult, FlankerTrial } from '../../types/tests';
import { mean, median, roundOrNull, sampleSd } from '../stats';
import { ARROW_GAP_PX, ARROW_WIDTH_PX, FLANKER_PROTOCOL } from './config';
import type { FlankerRunResult } from './runner';

const rate = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 10000) / 10000 : null);
const correctRts = (trials: FlankerTrial[]) =>
  trials.flatMap((t) => (t.outcome === 'correct' && t.rtMs !== null ? [t.rtMs] : []));
const diff = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);

function conditionSummary(trials: FlankerTrial[]): FlankerConditionSummary {
  const correct = trials.filter((t) => t.outcome === 'correct').length;
  const rts = correctRts(trials);
  return {
    trialCount: trials.length,
    correctCount: correct,
    errorCount: trials.filter((t) => t.outcome === 'error').length,
    missCount: trials.filter((t) => t.outcome === 'miss').length,
    errorRate: rate(trials.length - correct, trials.length),
    medianMs: roundOrNull(median(rts)),
    meanMs: roundOrNull(mean(rts)),
    sdMs: roundOrNull(sampleSd(rts)),
  };
}

/** 본측정 결과 요약. 연습은 남기지 않는다 (다른 테스트와 같다) */
export function buildFlankerResult(run: FlankerRunResult): FlankerResult {
  const congruent = conditionSummary(run.trials.filter((t) => t.congruency === 'congruent'));
  const incongruent = conditionSummary(run.trials.filter((t) => t.congruency === 'incongruent'));
  const allCorrect = run.trials.filter((t) => t.outcome === 'correct').length;
  const errorRateDiff = diff(incongruent.errorRate, congruent.errorRate);
  return {
    protocol: FLANKER_PROTOCOL,
    arrowWidthPx: ARROW_WIDTH_PX,
    arrowGapPx: ARROW_GAP_PX,
    trials: run.trials,
    summary: {
      congruent,
      incongruent,
      interferenceMedianMs: roundOrNull(diff(incongruent.medianMs, congruent.medianMs)),
      interferenceMeanMs: roundOrNull(diff(incongruent.meanMs, congruent.meanMs)),
      interferenceErrorRate: errorRateDiff === null ? null : Math.round(errorRateDiff * 10000) / 10000,
      overallMedianMs: roundOrNull(median(correctRts(run.trials))),
      overallErrorRate: rate(run.trials.length - allCorrect, run.trials.length),
      earlyCount: run.trials.filter((t) => t.outcome === 'early').length,
      strayPressCount: run.trials.reduce((sum, t) => sum + t.pressesBefore, 0),
      otherPressCount: run.trials.reduce((sum, t) => sum + t.otherPresses, 0),
    },
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
