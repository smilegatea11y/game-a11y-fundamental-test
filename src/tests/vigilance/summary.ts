import type { VigilanceMinute, VigilanceResult, VigilanceTrial } from '../../types/tests';
import { mean, median, roundOrNull } from '../stats';
import { LAPSE_MS, LAPSE_STANDARD_MS, MAIN_CONFIG, VIGILANCE_PROTOCOL } from './config';
import type { VigilanceRunResult } from './runner';

/*
 * 요약 값은 Basner 외 (2011) 2.3절의 정의를 따른다.
 * - 1/RT: 반응시간을 1000 으로 나눈 뒤(초) 역수. 그 평균
 * - 끊김: 355ms 이상 (3분형), 30초 무반응도 끊김
 * - 수행 점수: 100% − (끊김 + 너무 빠름) ÷ (유효 신호 + 너무 빠름)
 * 우리가 정한 것 (원문에 없다)
 * - 가장 느린·빠른 10% 는 유효 반응 수의 10% 를 반올림한 개수 (최소 1개)
 * - 1/RT 평균·중앙값은 유효 반응만으로 낸다 (30초 무반응은 끊김 횟수에만 들어간다)
 * - 유효 신호 = 100ms 이상에 누른 신호 + 30초 무반응 신호
 * - 시간대별은 1분 단위 (원문은 10분형을 10구간으로 나눠 분석했다)
 */

const round4 = (value: number | null) => (value === null ? null : Math.round(value * 10000) / 10000);
const speedOf = (rtMs: number) => 1 / (rtMs / 1000);

function validRts(trials: VigilanceTrial[]): number[] {
  return trials.flatMap((t) => (t.outcome === 'response' && t.rtMs !== null ? [t.rtMs] : []));
}

const lapses = (trials: VigilanceTrial[], threshold: number) =>
  trials.filter((t) => t.outcome === 'timeout' || (t.outcome === 'response' && t.rtMs !== null && t.rtMs >= threshold))
    .length;

function minuteSummary(trials: VigilanceTrial[], minute: number): VigilanceMinute {
  const rts = validRts(trials);
  return {
    minute,
    stimulusCount: trials.length,
    validCount: rts.length,
    medianMs: roundOrNull(median(rts)),
    meanSpeed: round4(mean(rts.map(speedOf))),
    lapseCount: lapses(trials, LAPSE_MS),
  };
}

/** 본측정 결과 요약. 연습은 남기지 않는다 (다른 테스트와 같다) */
export function buildVigilanceResult(run: VigilanceRunResult): VigilanceResult {
  const { trials } = run;
  const rts = validRts(trials);
  const sorted = [...rts].sort((a, b) => a - b);
  const tenth = sorted.length === 0 ? 0 : Math.max(1, Math.round(sorted.length * 0.1));

  const timeoutCount = trials.filter((t) => t.outcome === 'timeout').length;
  const earlyCount = trials.filter((t) => t.outcome === 'early').length;
  const noStimulusPressCount = trials.reduce((sum, t) => sum + t.pressesBefore, 0) + run.trailingPresses;
  const falseStartCount = earlyCount + noStimulusPressCount;
  const lapseCount = lapses(trials, LAPSE_MS);
  const validStimuli = rts.length + timeoutCount;
  const scoreBase = validStimuli + falseStartCount;

  const minutes = Math.ceil((MAIN_CONFIG.durationMs ?? 0) / 60_000);
  const byMinute = Array.from({ length: minutes }, (_, i) =>
    minuteSummary(
      trials.filter((t) => t.onsetElapsedMs !== null && Math.min(minutes - 1, Math.floor(t.onsetElapsedMs / 60_000)) === i),
      i + 1,
    ),
  );

  return {
    protocol: VIGILANCE_PROTOCOL,
    trials,
    trailingPresses: run.trailingPresses,
    summary: {
      elapsedMs: run.elapsedMs,
      stimulusCount: trials.length,
      validCount: rts.length,
      meanSpeed: round4(mean(rts.map(speedOf))),
      slowest10Speed: round4(mean(sorted.slice(sorted.length - tenth).map(speedOf))),
      fastest10Ms: roundOrNull(mean(sorted.slice(0, tenth))),
      medianMs: roundOrNull(median(rts)),
      meanMs: roundOrNull(mean(rts)),
      lapseCount,
      lapseStandardCount: lapses(trials, LAPSE_STANDARD_MS),
      timeoutCount,
      falseStartCount,
      noStimulusPressCount,
      performanceScore: scoreBase > 0 ? round4(Math.max(0, 1 - (lapseCount + falseStartCount) / scoreBase)) : null,
      byMinute,
    },
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
