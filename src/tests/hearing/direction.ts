import type { DirectionResult, DirectionTrial, Ear, StaircaseSummary } from '../../types/tests';
import { audioEnvironment, playSound } from '../audio';
import type { ChoiceRunnerResult, ChoiceSource } from './choiceRunner';
import { createStaircase } from './staircase';
import type { StaircaseConfig } from './staircase';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  H2 소리 방향 (docs/test-candidates.md 4) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  잡음 "칙"(0.3초)을 한쪽 귀는 기준 크기(0 dB), 반대쪽은 그보다 Δ dB 작게 낸다.
 *  큰 쪽에서 소리가 나는 것처럼 들린다(두 귀 크기 차이, ILD). 참여자는 ← / → 로 답한다.
 *  Δ 를 계단법으로 줄여 구분할 수 있는 최소 좌우 차이를 찾는다. 두 귀 사이의
 *  차이라 전체 음량·기기 영향이 작다.
 *
 *  - 연습 2회는 한쪽 귀에만 (왼쪽·오른쪽 한 번씩). 좌우 확인 문항을 대신한다 —
 *    모노 스피커처럼 좌우가 나뉘지 않는 환경이면 여기서 드러난다
 *  - 본측정은 Δ 12 dB 에서 시작. 첫 반전 전에는 4 dB 씩, 그 뒤 2-down 1-up 2 dB.
 *    반전 4번이면 끝, 마지막 2번(한 번 오르고 한 번 내린 지점)의 평균. 최대 14회.
 *    처음엔 반전 6번·마지막 4번·최대 24회였으나 시연에서 너무 길다는 의견으로 줄였다
 *    (2026-12-23). 역치가 덜 촘촘해지는 대신 약 10~12회로 끝난다
 *  - 좌우 순서는 무작위, 같은 쪽이 3번 넘게 이어지지 않게
 *  바꾸면 DIRECTION_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const DIRECTION_PROTOCOL = 'sdir-v1';

export const DIRECTION_SOUND_MS = 300;

export const DIRECTION_STAIRCASE: StaircaseConfig = {
  start: 12,
  min: 1,
  max: 30,
  initialStep: 4,
  step: 2,
  downAfter: 2,
  reversalsToStop: 4,
  reversalsForThreshold: 2,
  maxTrials: 14,
};

export const DIRECTION_PRACTICE_TRIALS = 2;

export const DIRECTION_TIMING = {
  openingMs: 1500,
  delayMinMs: 600,
  delayMaxMs: 1200,
  afterAnswerMs: 600,
  /** 소리 뒤 이만큼 답이 없으면 응답 없음으로 넘어간다 (2026-12-23 사용자 결정) */
  responseTimeoutMs: 5000,
  /** 연습은 "왼쪽 소리였어요"를 읽을 시간을 준다 */
  practiceAfterAnswerMs: 1400,
} as const;

const MAX_SAME_SIDE_RUN = 3;

function nextSide(history: readonly Ear[]): Ear {
  const tail = history.slice(-MAX_SAME_SIDE_RUN);
  if (tail.length === MAX_SAME_SIDE_RUN && tail.every((s) => s === tail[0])) {
    return tail[0] === 'left' ? 'right' : 'left';
  }
  return Math.random() < 0.5 ? 'left' : 'right';
}

/** 회차 meta: 작은 쪽이 몇 dB 작았나 (null = 한쪽 귀에만) */
export type DirectionMeta = { deltaDb: number | null };

const ears = (side: Ear, deltaDb: number | null) => {
  const quiet = deltaDb === null ? -Infinity : -deltaDb;
  return side === 'left' ? { leftDb: 0, rightDb: quiet } : { leftDb: quiet, rightDb: 0 };
};

export function createDirectionSource(
  ctx: AudioContext,
  practice: boolean,
): ChoiceSource<Ear, DirectionMeta> & { summary: () => StaircaseSummary } {
  const staircase = createStaircase(DIRECTION_STAIRCASE);
  const sides: Ear[] = [];
  const practiceSides: Ear[] = Math.random() < 0.5 ? ['left', 'right'] : ['right', 'left'];
  let given = 0;
  return {
    next() {
      if (practice ? given >= DIRECTION_PRACTICE_TRIALS : staircase.done()) return null;
      const side = practice ? practiceSides[given] : nextSide(sides);
      const deltaDb = practice ? null : staircase.level();
      sides.push(side);
      given += 1;
      return {
        target: side,
        meta: { deltaDb },
        play: () => playSound(ctx, 'noise', 0, { ears: ears(side, deltaDb), durationMs: DIRECTION_SOUND_MS }),
      };
    },
    record(correct) {
      if (!practice) staircase.record(correct);
    },
    summary: () => staircase.summary(),
  };
}

export function keyToEar(event: KeyboardEvent): Ear | null {
  if (event.code === 'ArrowLeft') return 'left';
  if (event.code === 'ArrowRight') return 'right';
  return null;
}

/** 마우스 왼쪽 버튼 = 왼쪽, 오른쪽 버튼 = 오른쪽 */
export function mouseToEar(event: PointerEvent): Ear | null {
  if (event.button === 0) return 'left';
  if (event.button === 2) return 'right';
  return null;
}

const toTrial = (t: ChoiceRunnerResult<Ear, DirectionMeta>['trials'][number]): DirectionTrial => {
  const { meta, ...rest } = t;
  return { ...rest, deltaDb: meta.deltaDb };
};

export function buildDirectionResult(
  practice: ChoiceRunnerResult<Ear, DirectionMeta> | null,
  main: ChoiceRunnerResult<Ear, DirectionMeta>,
  staircase: StaircaseSummary,
  ctx: AudioContext,
): DirectionResult {
  const trials = main.trials.map(toTrial);
  const side = (s: Ear) => trials.filter((t) => t.target === s);
  return {
    protocol: DIRECTION_PROTOCOL,
    practice: practice?.trials.map(toTrial) ?? [],
    trials,
    staircase,
    summary: {
      leftCount: side('left').length,
      leftCorrect: side('left').filter((t) => t.correct).length,
      rightCount: side('right').length,
      rightCorrect: side('right').filter((t) => t.correct).length,
      noResponseCount: trials.filter((t) => t.answer === null).length,
    },
    audio: audioEnvironment(ctx),
    environment: {
      frameIntervalMs: main.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
