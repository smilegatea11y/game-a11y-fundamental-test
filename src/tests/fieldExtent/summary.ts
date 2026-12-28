import type {
  FieldExtentEnvironment,
  FieldExtentMeridian,
  FieldExtentResult,
  FieldExtentTrial,
} from '../../types/tests';
import { mean, median, round1, roundOrNull } from '../stats';
import {
  DOT_PX,
  FIELD_EXTENT_PROTOCOL,
  MERIDIANS,
  RT_VALID_MAX_MS,
  RT_VALID_MIN_MS,
  SPEED_PX_PER_S,
  unitVector,
} from './config';
import type { FieldExtentRunResult } from './runner';

/*
 * 경계 = 누른 위치 + 속도 × 반응시간 중앙값 (점은 반응하는 동안에도 안쪽으로 움직였으므로
 * 실제로 처음 본 곳은 누른 곳보다 바깥이다 — Grobbel 2016, Bjerre 2014).
 * 출발점(가장자리)을 넘지 않는다. 가장자리에서 점 지름(16px) 안쪽까지 오면 "화면 끝까지 보임"(edge) —
 * 출발하자마자 누른 경우 반응시간이 1ms 만 흔들려도 판정이 뒤집히지 않게 여유를 둔다 (우리가 정한 값).
 * 반응시간은 reaction 회차의 걸린 시간 중 180~1500ms 만 쓴다 (Bjerre 2014).
 */

function boundaryOf(trial: FieldExtentTrial | undefined, correctionPx: number) {
  if (!trial || trial.outcome === 'notSeen' || trial.pressDistancePx === null) {
    return { status: 'notSeen' as const, raw: null, boundary: null };
  }
  const corrected = trial.pressDistancePx + correctionPx;
  if (corrected >= trial.startDistancePx - DOT_PX) {
    return { status: 'edge' as const, raw: trial.pressDistancePx, boundary: trial.startDistancePx };
  }
  return { status: 'seen' as const, raw: trial.pressDistancePx, boundary: round1(corrected) };
}

export function buildFieldExtentResult(
  run: FieldExtentRunResult,
  environment: FieldExtentEnvironment,
): FieldExtentResult {
  const { trials } = run;
  const rts = trials
    .filter((t) => t.kind === 'reaction' && t.elapsedMs !== null)
    .map((t) => t.elapsedMs as number)
    .filter((ms) => ms >= RT_VALID_MIN_MS && ms <= RT_VALID_MAX_MS);
  const rtMedian = median(rts);
  const correctionPx = rtMedian === null ? 0 : round1((SPEED_PX_PER_S * rtMedian) / 1000);

  const meridians: FieldExtentMeridian[] = MERIDIANS.map((angleDeg) => {
    const first = trials.find((t) => t.kind === 'boundary' && t.angleDeg === angleDeg);
    const again = trials.find((t) => t.kind === 'repeat' && t.angleDeg === angleDeg);
    const main = boundaryOf(first, correctionPx);
    const repeat = again ? boundaryOf(again, correctionPx) : null;
    const u = unitVector(angleDeg);
    const edgePx = first?.edgeDistancePx ?? 0;
    return {
      angleDeg,
      edgeDistancePx: edgePx,
      status: main.status,
      rawDistancePx: main.raw,
      boundaryPx: main.boundary,
      boundaryRatio: main.boundary === null || edgePx === 0 ? null : Math.round((main.boundary / edgePx) * 1000) / 1000,
      // 화면 좌표는 아래가 +y 라서 위가 + 가 되게 뒤집는다
      boundaryX: main.boundary === null ? null : round1(u.x * main.boundary),
      boundaryY: main.boundary === null ? null : round1(-u.y * main.boundary),
      repeatBoundaryPx: repeat?.boundary ?? null,
      repeatDiffPx:
        repeat && repeat.boundary !== null && main.boundary !== null ? round1(repeat.boundary - main.boundary) : null,
    };
  });

  // 보이는 화면 면적 비율: 경계 다각형 ÷ 가장자리 다각형 (같은 12방향으로 잰다)
  const polygonArea = (radii: number[]) => {
    const pts = MERIDIANS.map((a, i) => {
      const u = unitVector(a);
      return { x: u.x * radii[i], y: u.y * radii[i] };
    });
    let sum = 0;
    for (let i = 0; i < pts.length; i += 1) {
      const p = pts[i];
      const q = pts[(i + 1) % pts.length];
      sum += p.x * q.y - q.x * p.y;
    }
    return Math.abs(sum) / 2;
  };
  const edgeArea = polygonArea(meridians.map((m) => m.edgeDistancePx));
  const seenArea = polygonArea(meridians.map((m) => m.boundaryPx ?? 0));
  const ratio3 = (v: number) => Math.round(v * 1000) / 1000;
  const ratioOf = (m: FieldExtentMeridian) => m.boundaryRatio ?? 0;
  const sideMean = (test: (angle: number) => boolean) =>
    ratio3(mean(meridians.filter((m) => test(m.angleDeg)).map(ratioOf)) ?? 0);
  const cos = (a: number) => Math.cos((a * Math.PI) / 180);
  const sin = (a: number) => Math.sin((a * Math.PI) / 180);

  const diffs = meridians.flatMap((m) => (m.repeatDiffPx === null ? [] : [Math.abs(m.repeatDiffPx)]));

  return {
    protocol: FIELD_EXTENT_PROTOCOL,
    dotPx: DOT_PX,
    speedPxPerS: SPEED_PX_PER_S,
    trials,
    summary: {
      visibleAreaRatio: edgeArea > 0 ? ratio3(seenArea / edgeArea) : 0,
      sideRatios: {
        left: sideMean((a) => cos(a) < 0),
        right: sideMean((a) => cos(a) > 0),
        upper: sideMean((a) => sin(a) > 0),
        lower: sideMean((a) => sin(a) < 0),
      },
      rtMedianMs: roundOrNull(rtMedian),
      rtValidCount: rts.length,
      rtCorrectionPx: correctionPx,
      meridians,
      edgeCount: meridians.filter((m) => m.status === 'edge').length,
      notSeenCount: meridians.filter((m) => m.status === 'notSeen').length,
      repeatMeanAbsDiffPx: roundOrNull(mean(diffs)),
      earlyPressCount: trials.reduce((sum, t) => sum + t.pressesBefore, 0),
    },
    environment,
  };
}
