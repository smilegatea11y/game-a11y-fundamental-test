import type { PointingBlockSummary, PointingPath, PointingSummary, PointingTrial } from '../../types/tests';
import { mean, round1, roundOrNull, sampleSd } from '../stats';

/**
 * 조준 클릭 테스트의 계산. UI·DOM 을 모른다.
 *
 * - 경로 지표: MacKenzie, Kauppinen & Silfverberg (2001) "Accuracy measures for
 *   evaluating computer pointing devices". 이전 표적 중심 → 이번 표적 중심을 잇는 선을
 *   "과제 축"으로 두고, 커서가 그 선에서 얼마나 벗어나고 몇 번 방향을 바꿨는지 센다
 * - 처리량: ISO 9241-411, Soukoreff & MacKenzie (2004). 클릭 지점이 흩어진 정도로
 *   "실제로 쓴 표적 크기(유효 폭)"를 구해 속도와 정확도를 한 값으로 합친다
 */

export interface Point {
  x: number;
  y: number;
}

export interface Sample extends Point {
  t: number;
}

const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** 과제 축 좌표계. along 은 이번 표적 쪽이 +, across 는 축에서 옆으로 벗어난 거리 */
export function axisFrame(from: Point, to: Point) {
  const length = dist(from, to);
  const u = { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
  const n = { x: -u.y, y: u.x };
  return {
    length,
    along: (p: Point, origin: Point = from) => dot(sub(p, origin), u),
    across: (p: Point, origin: Point = from) => dot(sub(p, origin), n),
  };
}

/** 부호가 바뀐 횟수. 0 은 건너뛴다 (멈춘 표본은 방향이 없다) */
function signChanges(values: readonly number[]): number {
  let changes = 0;
  let last = 0;
  for (const v of values) {
    if (v === 0) continue;
    const s = Math.sign(v);
    if (last !== 0 && s !== last) changes += 1;
    last = s;
  }
  return changes;
}

/**
 * 한 회차의 커서 경로 지표.
 * samples — 시작 지점부터 클릭(또는 시간 초과) 지점까지의 커서 위치 (시간순)
 */
export function pathMetrics(
  samples: readonly Sample[],
  from: Point,
  to: Point,
  targetRadius: number,
  startT: number,
): PointingPath {
  const frame = axisFrame(from, to);
  let lengthPx = 0;
  let targetEntries = 0;
  let firstEntryMs: number | null = null;
  let inside = false;
  const dAlong: number[] = [];
  const dAcross: number[] = [];
  const acrossValues: number[] = [];

  samples.forEach((p, i) => {
    acrossValues.push(frame.across(p));
    const nowInside = dist(p, to) <= targetRadius;
    if (nowInside && !inside) {
      targetEntries += 1;
      if (firstEntryMs === null) firstEntryMs = round1(p.t - startT);
    }
    inside = nowInside;
    if (i > 0) {
      const prev = samples[i - 1];
      lengthPx += dist(p, prev);
      dAlong.push(frame.along(p) - frame.along(prev));
      dAcross.push(frame.across(p) - frame.across(prev));
    }
  });

  const absAcross = acrossValues.map(Math.abs);
  return {
    lengthPx: round1(lengthPx),
    targetEntries,
    firstEntryMs,
    perpendicularChanges: signChanges(dAcross),
    axialChanges: signChanges(dAlong),
    variabilityPx: roundOrNull(sampleSd(acrossValues)),
    errorPx: roundOrNull(mean(absAcross)),
    offsetPx: roundOrNull(mean(acrossValues)),
    sampleCount: samples.length,
  };
}

/**
 * 처리량 계산에 넣는 회차: 시간 초과가 아니고, 시작점이 표적(앞 회차의 클릭)인 회차.
 * 빗나간 클릭은 넣는다 — 흩어진 정도에 빗나감까지 들어가야 유효 폭이 정확도를 반영한다.
 */
export const countsForThroughput = (t: PointingTrial) => t.outcome !== 'timeout' && !t.afterTimeout;

const round3 = (v: number) => Math.round(v * 1000) / 1000;
const round2 = (v: number) => Math.round(v * 100) / 100;

export function summarizeBlock(
  trials: readonly PointingTrial[],
  targetWidthPx: number,
  amplitudePx: number,
): PointingBlockSummary {
  const hitCount = trials.filter((t) => t.outcome === 'hit').length;
  const missCount = trials.filter((t) => t.outcome === 'miss').length;
  const used = trials.filter(countsForThroughput);
  const movement = used.map((t) => t.movementMs as number);
  const endpoints = used.map((t) => t.endAlongPx as number);
  const moved = used.map((t) => t.movedAlongPx as number);

  const sd = sampleSd(endpoints);
  const we = sd === null ? null : 4.133 * sd;
  const ae = mean(moved);
  const mt = mean(movement);
  const ide = we !== null && we > 0 && ae !== null ? Math.log2(ae / we + 1) : null;
  const tp = ide !== null && mt !== null && mt > 0 ? ide / (mt / 1000) : null;

  return {
    targetWidthPx,
    amplitudePx: round1(amplitudePx),
    nominalId: round3(Math.log2(amplitudePx / targetWidthPx + 1)),
    trialCount: trials.length,
    hitCount,
    missCount,
    timeoutCount: trials.filter((t) => t.outcome === 'timeout').length,
    errorRate: hitCount + missCount > 0 ? round3(missCount / (hitCount + missCount)) : null,
    meanMovementMs: roundOrNull(mt),
    effectiveWidthPx: roundOrNull(we),
    effectiveAmplitudePx: roundOrNull(ae),
    effectiveId: ide === null ? null : round3(ide),
    throughputBps: tp === null ? null : round2(tp),
  };
}

export function summarize(blocks: PointingBlockSummary[], trials: readonly PointingTrial[]): PointingSummary {
  const tps = blocks.flatMap((b) => (b.throughputBps === null ? [] : [b.throughputBps]));
  const hits = trials.filter((t) => t.outcome === 'hit').length;
  const misses = trials.filter((t) => t.outcome === 'miss').length;
  const used = trials.filter(countsForThroughput);
  const tp = mean(tps);
  return {
    blocks,
    // 블록별 처리량의 평균 (Soukoreff & MacKenzie 2004 의 "평균의 평균")
    throughputBps: tp === null ? null : round2(tp),
    errorRate: hits + misses > 0 ? round3(misses / (hits + misses)) : null,
    timeoutCount: trials.filter((t) => t.outcome === 'timeout').length,
    meanMovementMs: roundOrNull(mean(used.map((t) => t.movementMs as number))),
    meanTargetReEntries: roundOrNull(mean(used.map((t) => Math.max(t.path.targetEntries - 1, 0)))),
    meanVariabilityPx: roundOrNull(
      mean(used.flatMap((t) => (t.path.variabilityPx === null ? [] : [t.path.variabilityPx]))),
    ),
  };
}
