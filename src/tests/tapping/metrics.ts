import type { TappingBlockResult, TappingSummary } from '../../types/tests';
import { mean, median, round1, roundOrNull, sampleSd } from '../stats';

/** 한 번 누름: 누른 시각과 뗀 시각 (performance.now 기준 ms) */
export interface Tap {
  down: number;
  up: number | null;
}

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * 블록 하나의 집계. taps 는 시간 안(첫 누름 ~ 첫 누름 + durationMs)에 누른 것만 들어온다.
 */
export function summarizeTapBlock(
  key: TappingBlockResult['key'],
  durationMs: number,
  taps: readonly Tap[],
  otherKeyCount: number,
): TappingBlockResult {
  const start = taps[0]?.down ?? 0;
  const intervals = taps.slice(1).map((t, i) => t.down - taps[i].down);
  const presses = taps.map((t) => (t.up === null ? null : t.up - t.down));
  const pressValues = presses.filter((v): v is number => v !== null);

  const m = mean(intervals);
  const sd = sampleSd(intervals);
  const third = durationMs / 3;
  const firstThirdCount = taps.filter((t) => t.down - start < third).length;
  const lastThirdCount = taps.filter((t) => t.down - start >= durationMs - third).length;

  return {
    key,
    durationMs,
    tapCount: taps.length,
    tapsPerSecond: round2(taps.length / (durationMs / 1000)),
    meanIntervalMs: roundOrNull(m),
    sdIntervalMs: roundOrNull(sd),
    cvInterval: m !== null && sd !== null && m > 0 ? round3(sd / m) : null,
    medianPressMs: roundOrNull(median(pressValues)),
    firstThirdCount,
    lastThirdCount,
    declineRatio: firstThirdCount > 0 ? round3(1 - lastThirdCount / firstThirdCount) : null,
    otherKeyCount,
    intervalsMs: intervals.map(round1),
    pressMs: presses.map((v) => (v === null ? null : round1(v))),
  };
}

export function summarizeTapping(blocks: readonly TappingBlockResult[]): TappingSummary {
  const burst = blocks.find((b) => b.key === 'burst');
  const sustained = blocks.find((b) => b.key === 'sustained');
  return {
    burstTapsPerSecond: burst?.tapsPerSecond ?? null,
    sustainedTapsPerSecond: sustained?.tapsPerSecond ?? null,
    sustainedDecline: sustained?.declineRatio ?? null,
    burstCvInterval: burst?.cvInterval ?? null,
  };
}
