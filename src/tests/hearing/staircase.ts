import type { StaircaseSummary } from '../../types/tests';
import { mean, round1 } from '../stats';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  계단법 (H2 소리 방향, H3-2 소음 속 효과음)
 * ─────────────────────────────────────────────────────────────────────────────
 *  맞히면 어렵게, 틀리면 쉽게 하면서 오르내리다 모이는 값을 역치로 삼는다 (Levitt 1971).
 *  값이 클수록 쉬운 쪽이다 (좌우 차이 dB, 신호 대 소음 비율 dB).
 *
 *  - 첫 반전 전: 1번 맞히면 바로 큰 걸음(initialStep)으로 내려간다 — 쉬운 시작점에서
 *    역치 근처까지 빨리 가서 회차를 아낀다 (2026-12-23 횟수 최적화)
 *  - 첫 반전 뒤: downAfter 번 연달아 맞히면 작은 걸음(step)으로 내려가고, 1번 틀리면
 *    올라간다. 2-down 1-up 이면 약 70.7% 맞히는 지점에 모인다
 *  - 반전이 reversalsToStop 번이면 끝. 마지막 reversalsForThreshold 개의 평균이 역치
 *  - 횟수 상한(maxTrials)에 먼저 닿으면 거기서 끝. 첫 반전(큰 걸음 구간)을 뺀
 *    반전들의 평균을 쓰고, 2개가 안 되면 역치는 null
 *  - stopAtMinAfter 를 주면, 가장 어려운 값(하한)에서 그만큼 연달아 맞혔을 때 끝낸다.
 *    역치는 하한 값("이 화면이 낼 수 있는 한계까지 보임/들림")이다. 보기 테스트처럼 하한이
 *    화면 한계라 금방 닿을 수 있을 때, 남은 회차를 하한에서 헛되이 쓰지 않게 한다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface StaircaseConfig {
  start: number;
  min: number;
  max: number;
  initialStep: number;
  step: number;
  downAfter: number;
  reversalsToStop: number;
  reversalsForThreshold: number;
  maxTrials: number;
  /** 하한에서 이만큼 연달아 맞히면 끝낸다 (없으면 끝내지 않는다) */
  stopAtMinAfter?: number;
}

export interface Staircase {
  /** 이번 회차의 값 */
  level: () => number;
  record: (correct: boolean) => void;
  done: () => boolean;
  summary: () => StaircaseSummary;
}

export function createStaircase(cfg: StaircaseConfig): Staircase {
  let level = cfg.start;
  let streak = 0;
  let direction: -1 | 0 | 1 = 0;
  let trials = 0;
  let reachedMin = false;
  let missedAtMax = false;
  let correctAtMin = 0;
  const reversals: number[] = [];
  const atMin = () => level <= cfg.min + 1e-9;
  const floorStop = () => cfg.stopAtMinAfter !== undefined && correctAtMin >= cfg.stopAtMinAfter;

  const clamp = (v: number) => Math.min(cfg.max, Math.max(cfg.min, v));

  return {
    level: () => level,
    record(correct) {
      trials += 1;
      if (atMin()) {
        reachedMin = true;
        correctAtMin = correct ? correctAtMin + 1 : 0;
      }
      if (!correct && level >= cfg.max) missedAtMax = true;

      let move: -1 | 0 | 1 = 0;
      if (correct) {
        streak += 1;
        if (reversals.length === 0 || streak >= cfg.downAfter) {
          move = -1;
          streak = 0;
        }
      } else {
        streak = 0;
        move = 1;
      }
      if (move === 0) return;
      if (direction !== 0 && move !== direction) reversals.push(level);
      direction = move;
      const size = reversals.length === 0 ? cfg.initialStep : cfg.step;
      // 반올림한 뒤 자른다 — 거꾸로 하면 하한(예: 6.99)이 7.0 으로 올라가 하한에 닿은 것을 놓친다
      level = clamp(round1(level + move * size));
    },
    done: () => reversals.length >= cfg.reversalsToStop || trials >= cfg.maxTrials || floorStop(),
    summary() {
      if (floorStop()) {
        return {
          thresholdDb: round1(cfg.min),
          reversalLevels: [...reversals],
          reversalsUsed: 0,
          stoppedBy: 'floor',
          reachedMin,
          missedAtMax,
        };
      }
      const byReversals = reversals.length >= cfg.reversalsToStop;
      const usable = byReversals
        ? reversals.slice(-cfg.reversalsForThreshold)
        : reversals.slice(1).slice(-cfg.reversalsForThreshold);
      const threshold = usable.length >= 2 ? mean(usable) : null;
      return {
        thresholdDb: threshold === null ? null : round1(threshold),
        reversalLevels: [...reversals],
        reversalsUsed: threshold === null ? 0 : usable.length,
        stoppedBy: byReversals ? 'reversals' : 'maxTrials',
        reachedMin,
        missedAtMax,
      };
    },
  };
}
