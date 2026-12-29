import type { TrackingResult, TrackingRunSummary, TrackingSpeed } from '../../types/tests';
import { round1 } from '../stats';
import { LAG_MAX_MS, LAG_STEP_MS, SEGMENT_MS, TARGET_SIZE_PX, targetAt, TRACKING_PROTOCOL } from './config';

/** 채점 구간의 화면 갱신 하나. t 는 시작 뒤 경과 시간(ms) */
export interface TrackingSample {
  t: number;
  /** 커서 (영역 좌표) */
  cx: number;
  cy: number;
}

export interface TrackingRunData {
  speed: TrackingSpeed;
  /** 채점 구간 시작·끝 (시작 뒤 경과 ms) */
  fromMs: number;
  toMs: number;
  samples: TrackingSample[];
  /** 채점 구간에서 커서가 움직인 길이 (px, 프레임 사이 표본까지) */
  cursorPathPx: number;
}

const r1 = (v: number | null) => (v === null || !Number.isFinite(v) ? null : round1(v));

const meanDistance = (samples: TrackingSample[], speed: TrackingSpeed, lagMs: number) => {
  if (samples.length === 0) return null;
  let total = 0;
  for (const s of samples) {
    const p = targetAt(s.t - lagMs, speed);
    total += Math.hypot(s.cx - p.x, s.cy - p.y);
  }
  return total / samples.length;
};

export function summarizeRun(run: TrackingRunData): TrackingRunSummary {
  const { samples, speed } = run;
  const n = samples.length;
  const radius = TARGET_SIZE_PX / 2;

  let sum = 0;
  let sumSq = 0;
  let on = 0;
  for (const s of samples) {
    const p = targetAt(s.t, speed);
    const d = Math.hypot(s.cx - p.x, s.cy - p.y);
    sum += d;
    sumSq += d * d;
    if (d <= radius) on += 1;
  }

  // 지연: 늦춘 표적과의 평균 거리가 가장 작은 늦춤 (0~1초)
  let bestLag: number | null = null;
  let bestError: number | null = null;
  if (n > 0) {
    for (let lag = 0; lag <= LAG_MAX_MS; lag += LAG_STEP_MS) {
      const e = meanDistance(samples, speed, lag);
      if (e !== null && (bestError === null || e < bestError)) {
        bestError = e;
        bestLag = lag;
      }
    }
  }

  // 10초 구간별
  const segments: (number | null)[] = [];
  for (let from = run.fromMs; from < run.toMs - 1; from += SEGMENT_MS) {
    segments.push(r1(meanDistance(samples.filter((s) => s.t >= from && s.t < from + SEGMENT_MS), speed, 0)));
  }

  // 표적이 움직인 길이 (같은 갱신 시각들에서)
  let targetPath = 0;
  for (let i = 1; i < n; i += 1) {
    const a = targetAt(samples[i - 1].t, speed);
    const b = targetAt(samples[i].t, speed);
    targetPath += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const spanMs = n > 1 ? samples[n - 1].t - samples[0].t : 0;

  return {
    speed,
    scoredMs: Math.round(run.toMs - run.fromMs),
    sampleCount: n,
    meanErrorPx: n > 0 ? r1(sum / n) : null,
    rmsErrorPx: n > 0 ? r1(Math.sqrt(sumSq / n)) : null,
    onTargetRatio: n > 0 ? Math.round((on / n) * 1000) / 1000 : null,
    lagMs: bestLag,
    laggedMeanErrorPx: r1(bestError),
    segmentMeanErrorPx: segments,
    pathRatio: targetPath > 0 ? Math.round((run.cursorPathPx / targetPath) * 100) / 100 : null,
    targetMeanSpeedPxPerS: spanMs > 0 ? r1(targetPath / (spanMs / 1000)) : null,
  };
}

export function buildTrackingResult(runs: TrackingRunSummary[], frameIntervals: (number | null)[]): TrackingResult {
  const frames = frameIntervals.filter((v): v is number => v !== null).sort((a, b) => a - b);
  return {
    protocol: TRACKING_PROTOCOL,
    targetSizePx: TARGET_SIZE_PX,
    runs,
    environment: {
      frameIntervalMs: frames.length > 0 ? round1(frames[Math.floor(frames.length / 2)]) : null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
