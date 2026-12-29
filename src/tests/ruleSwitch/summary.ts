import type { RuleBlockSummary, RuleSwitchResult, RuleTrial } from '../../types/tests';
import { mean, median, roundOrNull, sampleSd } from '../stats';
import { POST_DIMENSION, PRE_DIMENSION, RULE_SWITCH_PROTOCOL, TIMING } from './config';
import type { RuleSwitchRunResult } from './runner';

const correctRts = (trials: readonly RuleTrial[]) =>
  trials.flatMap((t) => (t.outcome === 'correct' && t.rtMs !== null ? [t.rtMs] : []));

function blockSummary(trials: readonly RuleTrial[]): RuleBlockSummary {
  const rts = correctRts(trials);
  return {
    trialCount: trials.length,
    correctCount: trials.filter((t) => t.outcome === 'correct').length,
    medianMs: roundOrNull(median(rts)),
    meanMs: roundOrNull(mean(rts)),
  };
}

/**
 * 원문(Zelazo 외 2014)의 반응시간 재료: 섞기의 드문 기준 정답 반응시간 중앙값.
 * 100ms 미만과, 참여자 평균에서 3표준편차 넘게 벗어난 값을 뺀다.
 * ⚠️ 평균·표준편차를 어느 회차들로 구하는지 원문이 밝히지 않았다. 여기서는 본측정 정답
 * 회차 전체로 구한다 (우리 해석)
 */
function nonDominantMedian(main: readonly RuleTrial[]): number | null {
  const all = correctRts(main).filter((rt) => rt >= TIMING.anticipationMs);
  const m = mean(all);
  const sd = sampleSd(all);
  const nonDominant = correctRts(main.filter((t) => t.block === 'mixed' && t.dimension === PRE_DIMENSION)).filter(
    (rt) => rt >= TIMING.anticipationMs && (m === null || sd === null || Math.abs(rt - m) <= 3 * sd),
  );
  return roundOrNull(median(nonDominant));
}

/**
 * 연습 결과와 본측정 결과를 합친다. 연습에서 멈췄으면 main 은 null.
 * 다른 테스트와 달리 연습 회차도 남긴다 — 연습에서 멈춘 경우 그것이 유일한 근거다.
 */
export function buildRuleSwitchResult(practice: RuleSwitchRunResult, main: RuleSwitchRunResult | null): RuleSwitchResult {
  const trials = main?.trials ?? [];
  const byBlock = (kind: RuleTrial['block']) => trials.filter((t) => t.block === kind);
  const pre = byBlock('preSwitch');
  const post = byBlock('postSwitch');
  const mixed = byBlock('mixed');

  // 섞기에서 전환 비용: 바로 앞 회차를 맞힌 회차만 (앞에서 틀리면 규칙을 이미 놓친 상태다)
  const transitionTrials = (kind: 'switch' | 'repeat') =>
    mixed.filter((t, i) => t.transition === kind && i > 0 && mixed[i - 1].outcome === 'correct');
  const switchTrials = blockSummary(transitionTrials('switch'));
  const repeatTrials = blockSummary(transitionTrials('repeat'));

  const stoppedAt = main ? main.stoppedAt : practice.stoppedAt;
  const frameIntervalMs = main ? main.frameIntervalMs : practice.frameIntervalMs;

  return {
    protocol: RULE_SWITCH_PROTOCOL,
    practiceTrials: practice.trials,
    trials,
    summary: {
      stoppedAt,
      practiceSeries: practice.practiceSeries,
      preSwitch: pre.length > 0 ? blockSummary(pre) : null,
      postSwitch: post.length > 0 ? blockSummary(post) : null,
      postSwitchPerseverationCount: post.length > 0 ? post.filter((t) => t.outcome === 'error').length : null,
      mixed:
        mixed.length > 0
          ? {
              all: blockSummary(mixed),
              dominant: blockSummary(mixed.filter((t) => t.dimension === POST_DIMENSION)),
              nonDominant: blockSummary(mixed.filter((t) => t.dimension === PRE_DIMENSION)),
              switchTrials,
              repeatTrials,
              switchCostMedianMs:
                switchTrials.medianMs === null || repeatTrials.medianMs === null
                  ? null
                  : roundOrNull(switchTrials.medianMs - repeatTrials.medianMs),
            }
          : null,
      correctCount: trials.filter((t) => t.outcome === 'correct').length,
      nonDominantMedianMs: nonDominantMedian(trials),
      missCount: trials.filter((t) => t.outcome === 'miss').length,
      earlyCount: trials.filter((t) => t.outcome === 'early').length,
      strayPressCount: trials.reduce((sum, t) => sum + t.pressesBefore, 0),
      otherPressCount: trials.reduce((sum, t) => sum + t.otherPresses, 0),
    },
    environment: {
      frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
