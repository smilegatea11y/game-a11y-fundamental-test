import type { HoldReleaseSummary, HoldTrial } from '../../types/tests';
import { median, roundOrNull } from '../stats';

export function summarizeHoldRelease(trials: readonly HoldTrial[]): HoldReleaseSummary {
  const latencies = trials.flatMap((t) => (t.releaseLatencyMs === null ? [] : [t.releaseLatencyMs]));
  const held = trials.map((t) => t.heldMs);
  return {
    trialCount: trials.length,
    reachedCount: trials.filter((t) => t.reachedEnd).length,
    minHeldMs: held.length > 0 ? Math.min(...held) : null,
    medianReleaseLatencyMs: roundOrNull(median(latencies)),
    maxReleaseLatencyMs: latencies.length > 0 ? Math.max(...latencies) : null,
  };
}
