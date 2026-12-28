import type { CorsiResult } from '../../types/tests';
import { median, roundOrNull } from '../stats';
import { BLOCK_GAP_PX, BLOCK_PX, CORSI_PROTOCOL } from './config';
import type { CorsiRunResult } from './runner';

/** 본측정 결과 요약. 연습은 남기지 않는다 (다른 테스트와 같다) */
export function buildCorsiResult(run: CorsiRunResult): CorsiResult {
  const correct = run.trials.filter((t) => t.correct);
  const span = correct.reduce((best, t) => Math.max(best, t.length), 0);
  const firstPresses = run.trials.flatMap((t) => (t.pressTimesMs.length > 0 ? [t.pressTimesMs[0]] : []));
  return {
    protocol: CORSI_PROTOCOL,
    layout: 'grid3x3',
    blockPx: BLOCK_PX,
    blockGapPx: BLOCK_GAP_PX,
    trials: run.trials,
    summary: {
      span,
      trialCount: run.trials.length,
      correctTrialCount: correct.length,
      totalScore: span * correct.length,
      lastLength: run.trials.length > 0 ? run.trials[run.trials.length - 1].length : 0,
      endedBy: run.endedBy,
      firstPressMedianMs: roundOrNull(median(firstPresses)),
      pressesDuringShowCount: run.trials.reduce((sum, t) => sum + t.pressesDuringShow, 0),
    },
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
