import type { GoNoGoResult, GoNoGoTrial } from '../../types/tests';
import { mean, median, roundOrNull, sampleSd } from '../stats';
import { GO_NO_GO_PROTOCOL } from './config';
import type { GoNoGoRunResult } from './runner';

const rate = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 10000) / 10000 : null);
const rts = (trials: GoNoGoTrial[]) => trials.flatMap((t) => (t.rtMs === null ? [] : [t.rtMs]));

/** 본측정 결과 요약. 연습은 남기지 않는다 (다른 테스트와 같다) */
export function buildGoNoGoResult(run: GoNoGoRunResult): GoNoGoResult {
  const go = run.trials.filter((t) => t.kind === 'go');
  const noGo = run.trials.filter((t) => t.kind === 'noGo');
  const hits = go.filter((t) => t.outcome === 'hit');
  const misses = go.filter((t) => t.outcome === 'miss');
  const commissions = noGo.filter((t) => t.outcome === 'commission');
  const hitRts = rts(hits);
  return {
    protocol: GO_NO_GO_PROTOCOL,
    trials: run.trials,
    summary: {
      goCount: go.length,
      hitCount: hits.length,
      missCount: misses.length,
      omissionRate: rate(misses.length, go.length),
      goMedianMs: roundOrNull(median(hitRts)),
      goMeanMs: roundOrNull(mean(hitRts)),
      goSdMs: roundOrNull(sampleSd(hitRts)),
      noGoCount: noGo.length,
      commissionCount: commissions.length,
      commissionRate: rate(commissions.length, noGo.length),
      commissionMedianMs: roundOrNull(median(rts(commissions))),
      earlyCount: run.trials.filter((t) => t.outcome === 'early').length,
      strayPressCount: run.trials.reduce((sum, t) => sum + t.pressesBefore, 0),
    },
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
