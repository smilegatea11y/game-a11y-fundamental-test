import type {
  EffectIdResult,
  EffectInNoiseResult,
  EffectSound,
  EffectSoundSummary,
  EffectTrial,
  StaircaseSummary,
} from '../../types/tests';
import { audioEnvironment, EFFECT_SOUNDS, EFFECT_SHAPE, playEffect } from '../audio';
import type { ChoiceRunnerResult, ChoiceSource } from './choiceRunner';
import { createStaircase } from './staircase';
import type { StaircaseConfig } from './staircase';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  H3 효과음 구분 (docs/test-candidates.md 4) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  효과음 3종(↗ 올라가는 · ↘ 내려가는 · •• 두 번 울리는, tests/audio.ts)을 듣고 고른다.
 *  두 부분으로 나눈다 (2026-12-23):
 *
 *  H3-1 소음 없이 (effectId) — 기준 크기 그대로. 소리끼리 구분 자체가 되는가.
 *    연습 3(소리마다 한 번, 무슨 소리였는지 알려줌) + 6회(소리마다 2번, 같은 소리 연달아 없음)
 *  H3-2 소음 속 (effectInNoise) — 배경 잡음(-15 dB, 2.8초)이 1.5초 흐른 뒤 효과음(0.3초),
 *    그 뒤 1초 더 흐르고 끝난다. 잡음에 귀가 익은 다음 신호가 오고, 신호가 잡음 끝과
 *    겹쳐 "잡음이 멎는 소리"로 들리지 않게 한다 (2026-12-23 시연 피드백). 답해도 잡음은
 *    끊지 않고, 다 끝난 뒤 다음 회차로 간다.
 *    효과음 크기를 계단법으로 바꿔 SNR 역치를 찾는다. 연습 2(SNR +10, 알려줌) +
 *    SNR +5 에서 시작, 첫 반전 전 6 dB 씩, 그 뒤 2-down 1-up 3 dB, 반전 4번·마지막 2번 평균,
 *    최대 16회 (평균 12~13회). 효과음은 기준 크기(0 dB)를 넘지 않으므로 SNR 상한은 +15
 *
 *    횟수 (2026-12-23 시연 피드백 "너무 길다"): 반전 6번·최대 26회에서 줄였다. 3지선다는
 *    짐작으로 ⅓ 을 맞히므로 2지선다(H2)보다 계단이 흔들린다 — H2 처럼 최대 14회로 자르면
 *    모의 실험에서 10~20% 가 역치 없이 끝났다. 걸음을 키우고(3 dB) 상한을 16회로 두면
 *    역치 없음 3~7%, 역치 흩어짐(표준편차) 2.7 → 3.4 dB
 *
 *  조용할 때도 틀리면 소리끼리 구분이 어려운 것(인공와우에서 흔하다), 조용할 때 맞히고
 *  소음 속에서 틀리면 소음 문제다. 잡음은 회차마다 끊는다 — 계속 깔면 이명·감각 과민에 부담.
 *  바꾸면 EFFECT_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const EFFECT_PROTOCOL = 'sfx-v1';

export const EFFECT_ID_PRACTICE = EFFECT_SOUNDS.length;
export const EFFECT_ID_PER_SOUND = 2;
export const EFFECT_ID_TRIALS = EFFECT_SOUNDS.length * EFFECT_ID_PER_SOUND;

export const NOISE = {
  noiseDb: -15,
  /** 앞 1.5초 + 효과음 0.3초 + 뒤 1초 */
  durationMs: 2800,
  /** 효과음이 나오는 지점 (잡음 시작 기준). 고정 — 언제 들릴지는 맞힐 대상이 아니다 */
  signalOffsetMs: 1500,
  practiceSnrDb: 10,
} as const;

export const EFFECT_NOISE_PRACTICE = 2;

export const EFFECT_STAIRCASE: StaircaseConfig = {
  start: 5,
  min: -30,
  max: -NOISE.noiseDb, // 효과음 0 dB = SNR +15
  initialStep: 6,
  step: 3,
  downAfter: 2,
  reversalsToStop: 4,
  reversalsForThreshold: 2,
  maxTrials: 16,
};

export const EFFECT_TIMING = {
  openingMs: 1500,
  /** 소음 없을 때 소리 전 조용한 시간 */
  quietDelayMinMs: 700,
  quietDelayMaxMs: 1200,
  /** 소음 속은 잡음이 곧 신호 대기라 짧게 */
  noiseDelayMinMs: 400,
  noiseDelayMaxMs: 700,
  afterAnswerMs: 600,
  practiceAfterAnswerMs: 1400,
  /** 효과음 뒤 이만큼 답이 없으면 응답 없음으로 넘어간다 */
  responseTimeoutMs: 5000,
} as const;

if (NOISE.signalOffsetMs + EFFECT_SHAPE.durationMs > NOISE.durationMs) {
  throw new Error('효과음이 잡음 밖으로 나간다');
}

function shuffle<T>(items: readonly T[]): T[] {
  const seq = [...items];
  for (let i = seq.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [seq[i], seq[j]] = [seq[j], seq[i]];
  }
  return seq;
}

/** 같은 소리가 연달아 나오지 않는 순서 */
function shuffleNoRepeat(items: readonly EffectSound[]): EffectSound[] {
  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const seq = shuffle(items);
    if (seq.every((s, i) => i === 0 || s !== seq[i - 1])) return seq;
  }
  return [...items];
}

/** 소음 속은 계단법이라 횟수가 정해져 있지 않다 — 3개씩 섞은 묶음을 이어 붙여 고르게 낸다 */
function balancedStream(): () => EffectSound {
  let bag: EffectSound[] = [];
  let last: EffectSound | null = null;
  return () => {
    if (bag.length === 0) {
      bag = shuffle(EFFECT_SOUNDS);
      if (bag[0] === last) bag.push(bag.shift() as EffectSound);
    }
    last = bag.shift() as EffectSound;
    return last;
  };
}

export type EffectMeta = { snrDb: number | null };

/** H3-1 소음 없이 */
export function createEffectIdSource(ctx: AudioContext, practice: boolean): ChoiceSource<EffectSound, EffectMeta> {
  const order = practice
    ? shuffle(EFFECT_SOUNDS)
    : shuffleNoRepeat(EFFECT_SOUNDS.flatMap((s) => Array<EffectSound>(EFFECT_ID_PER_SOUND).fill(s)));
  let given = 0;
  return {
    next() {
      if (given >= order.length) return null;
      const sound = order[given];
      given += 1;
      return { target: sound, meta: { snrDb: null }, play: () => playEffect(ctx, sound, 0) };
    },
    record() {},
  };
}

/** H3-2 소음 속 */
export function createEffectInNoiseSource(
  ctx: AudioContext,
  practice: boolean,
): ChoiceSource<EffectSound, EffectMeta> & { summary: () => StaircaseSummary } {
  const staircase = createStaircase(EFFECT_STAIRCASE);
  const pick = balancedStream();
  let given = 0;
  return {
    next() {
      if (practice ? given >= EFFECT_NOISE_PRACTICE : staircase.done()) return null;
      const sound = pick();
      const snrDb = practice ? NOISE.practiceSnrDb : staircase.level();
      given += 1;
      return {
        target: sound,
        meta: { snrDb },
        play: () =>
          playEffect(ctx, sound, NOISE.noiseDb + snrDb, {
            noiseDb: NOISE.noiseDb,
            durationMs: NOISE.durationMs,
            signalOffsetMs: NOISE.signalOffsetMs,
          }),
      };
    },
    record(correct) {
      if (!practice) staircase.record(correct);
    },
    summary: () => staircase.summary(),
  };
}

/** 1·2·3 (위 숫자 줄, 숫자 패드) */
export function keyToEffect(event: KeyboardEvent): EffectSound | null {
  const n = /^(?:Digit|Numpad)([1-3])$/.exec(event.code)?.[1];
  return n === undefined ? null : EFFECT_SOUNDS[Number(n) - 1];
}

/** 선택지 상자(data-answer)를 눌렀을 때만 답이다 */
export function mouseToEffect(event: PointerEvent): EffectSound | null {
  if (event.button !== 0) return null;
  const box = (event.target as Element | null)?.closest<HTMLElement>('[data-answer]');
  const value = box?.dataset.answer;
  return EFFECT_SOUNDS.find((s) => s === value) ?? null;
}

type Run = ChoiceRunnerResult<EffectSound, EffectMeta>;

const toTrial = (t: Run['trials'][number]): EffectTrial => {
  const { meta, ...rest } = t;
  return { ...rest, snrDb: meta.snrDb };
};

function summarize(trials: readonly EffectTrial[]) {
  const bySound: EffectSoundSummary[] = EFFECT_SOUNDS.map((sound) => {
    const of = trials.filter((t) => t.target === sound);
    return { sound, trialCount: of.length, correctCount: of.filter((t) => t.correct).length };
  });
  return {
    trialCount: trials.length,
    correctCount: trials.filter((t) => t.correct).length,
    noResponseCount: trials.filter((t) => t.answer === null).length,
    bySound,
  };
}

const environmentOf = (run: Run) => ({
  frameIntervalMs: run.frameIntervalMs,
  devicePixelRatio: window.devicePixelRatio,
  viewportWidth: window.innerWidth,
  viewportHeight: window.innerHeight,
});

export function buildEffectIdResult(practice: Run | null, main: Run, ctx: AudioContext): EffectIdResult {
  const trials = main.trials.map(toTrial);
  return {
    protocol: EFFECT_PROTOCOL,
    practice: practice?.trials.map(toTrial) ?? [],
    trials,
    summary: summarize(trials),
    audio: audioEnvironment(ctx),
    environment: environmentOf(main),
  };
}

export function buildEffectInNoiseResult(
  practice: Run | null,
  main: Run,
  staircase: StaircaseSummary,
  ctx: AudioContext,
): EffectInNoiseResult {
  const trials = main.trials.map(toTrial);
  return {
    protocol: EFFECT_PROTOCOL,
    noiseDb: NOISE.noiseDb,
    practice: practice?.trials.map(toTrial) ?? [],
    trials,
    staircase,
    summary: summarize(trials),
    audio: audioEnvironment(ctx),
    environment: environmentOf(main),
  };
}
