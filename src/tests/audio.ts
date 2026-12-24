import type { AudioEnvironment, EffectSound, SoundType } from '../types/tests';
import { round1 } from './stats';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  청각 테스트 공용 소리 엔진 (Web Audio). 외부 음원 파일 없이 브라우저에서 만든다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - 소리 크기는 "기준 크기"(참여자가 기기 음량으로 맞춘 편한 크기)를 0 dB 로 놓고
 *    그보다 작게만 낸다 (docs/test-candidates.md 4-2). 0 dB 보다 크게 내는 함수는 두지 않는다
 *  - AudioContext 는 클릭·키 입력 처리 안에서 만들거나 깨워야 소리가 난다 (자동재생 제한).
 *    화면의 버튼 처리에서 unlockAudio() 를 부른다
 *  - 소리가 실제로 나온 시각은 getOutputTimestamp() 로 performance.now() 시계에 맞춘다.
 *    지원하지 않는 브라우저는 출력 지연값으로 추정하고, 어느 쪽인지 결과에 남긴다
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * 소리 4종 (2026-12-23). 게임 소리는 높낮이·성질이 제각각이라 하나만 반복하지 않는다.
 * 크기는 모두 같게(디지털 RMS 기준) 맞춘다 — 크기는 H4 가 따로 잰다.
 * 사람 귀에 크게 들리는 정도는 높낮이마다 달라 완전히 같지는 않으므로,
 * 회차마다 어떤 소리였는지 결과에 남긴다.
 *
 *  low   "둥" 250·500Hz   — 폭발·충격음 쪽
 *  mid   "띵" 500·1000·2000Hz — 일반 효과음
 *  high  "삐" 3000·4000Hz — 알림·경고음 쪽
 *  noise "칙" 백색 잡음    — 발소리·총소리처럼 여러 높이가 섞인 소리
 */
export const SOUND_TYPES: readonly SoundType[] = ['low', 'mid', 'high', 'noise'];

const TONE_PARTIALS_HZ: Record<Exclude<SoundType, 'noise'>, readonly number[]> = {
  low: [250, 500],
  mid: [500, 1000, 2000],
  high: [3000, 4000],
};

export const SOUND_SHAPE = {
  durationMs: 150,
  /** 켜고 끌 때 딸깍 소리가 나지 않게 하는 오르내림 */
  rampMs: 10,
  /**
   * 0 dB 일 때의 RMS(실효값). 네 소리를 이 값에 맞춘다.
   * 사인파 n 개를 섞을 때 각 진폭 = RMS × √(2/n). 0.12 면 봉우리가 1 에 한참 못 미쳐 찢어지지 않는다
   */
  rms: 0.12,
} as const;

/** 예약한 시각보다 이만큼 앞서 예약한다. 너무 촉박하면 소리가 늦게 시작되거나 잘린다 */
const SCHEDULE_LEAD_S = 0.05;

let shared: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

/** 클릭·키 입력 처리 안에서 부른다. 처음이면 만들고, 잠들어 있으면 깨운다 */
export function unlockAudio(): AudioContext | null {
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!shared || shared.state === 'closed') {
    shared = new Ctor();
    noiseBuffer = null;
  }
  if (shared.state === 'suspended') void shared.resume();
  return shared;
}

/**
 * 잡음 버퍼 길이. 모든 잡음(H1 "칙", H2 방향, H3 배경)이 이 버퍼의 한 토막을 쓴다.
 * H3-2 배경 잡음(2.8초)을 회차마다 다른 곳에서 꺼낼 수 있게 넉넉히 둔다
 */
const NOISE_BUFFER_S = 4;

/** 잡음 버퍼. RMS 를 SOUND_SHAPE.rms 에 맞춘다. 고정 씨앗이라 참여자마다 같은 잡음이다 */
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  const length = Math.round(ctx.sampleRate * NOISE_BUFFER_S);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 0x2f6b4a1d;
  let sumSq = 0;
  for (let i = 0; i < length; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const v = seed / 0x100000000 - 0.5;
    data[i] = v;
    sumSq += v * v;
  }
  const scale = SOUND_SHAPE.rms / Math.sqrt(sumSq / length);
  for (let i = 0; i < length; i += 1) data[i] *= scale;
  noiseBuffer = buffer;
  return buffer;
}

/** dB → 배율. 0 dB 를 넘으면 0 dB 로 자른다 (기준보다 크게 내지 않는다) */
const dbToGain = (db: number) => (db === -Infinity ? 0 : 10 ** (Math.min(0, db) / 20));

/** 좌우 귀별 크기(dB, 0 이하). 없으면 양쪽에 같게 */
export interface EarLevels {
  leftDb: number;
  rightDb: number;
}

/**
 * 오르내림(엔벌로프)을 만들고 출력에 잇는다. 좌우를 나눌 때는 왼쪽·오른쪽 채널에
 * 따로 크기를 준다 (H2). 반환값에 소리 원천을 이으면 된다.
 */
function makeEnvelope(
  ctx: AudioContext,
  start: number,
  durS: number,
  rampS: number,
  level: number,
  ears?: EarLevels,
): GainNode {
  const env = ctx.createGain();
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(level, start + rampS);
  env.gain.setValueAtTime(level, start + durS - rampS);
  env.gain.linearRampToValueAtTime(0, start + durS);
  if (!ears) {
    env.connect(ctx.destination);
    return env;
  }
  const merger = ctx.createChannelMerger(2);
  const left = ctx.createGain();
  const right = ctx.createGain();
  left.gain.value = dbToGain(ears.leftDb);
  right.gain.value = dbToGain(ears.rightDb);
  env.connect(left).connect(merger, 0, 0);
  env.connect(right).connect(merger, 0, 1);
  merger.connect(ctx.destination);
  return env;
}

function noiseSource(ctx: AudioContext, dest: AudioNode, start: number, durS: number, offsetS = 0): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.connect(dest);
  src.start(start, offsetS, durS + 0.02);
  return src;
}

function stopAll(ctx: AudioContext, envs: GainNode[], sources: AudioScheduledSourceNode[]) {
  const now = ctx.currentTime;
  envs.forEach((env) => {
    env.gain.cancelScheduledValues(now);
    env.gain.setValueAtTime(0, now);
  });
  sources.forEach((src) => {
    try {
      src.stop(now);
    } catch {
      /* 이미 멈춘 소리 */
    }
  });
}

export interface ScheduledSound {
  /** 소리가 출력 장치에서 나오는 시각 (performance.now 시계) */
  onsetAt: number;
  /** 아직 안 났거나 나는 중이면 끊는다 */
  cancel: () => void;
}

/** AudioContext 시각을 performance.now 시계로 바꾼다 */
function toPerformanceTime(ctx: AudioContext, contextTime: number): { at: number; clock: AudioEnvironment['onsetClock'] } {
  if (typeof ctx.getOutputTimestamp === 'function') {
    const ts = ctx.getOutputTimestamp();
    if (ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.performanceTime > 0) {
      return { at: ts.performanceTime + (contextTime - ts.contextTime) * 1000, clock: 'outputTimestamp' };
    }
  }
  const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
  return { at: performance.now() + (contextTime - ctx.currentTime + latency) * 1000, clock: 'estimate' };
}

let lastClock: AudioEnvironment['onsetClock'] = 'estimate';

/**
 * 소리 하나를 곧(약 50ms 뒤) 낸다. gainDb 는 0 이하만 받는다 (기준보다 크게 내지 않는다).
 * ears 를 주면 좌우 크기를 따로 준다 (H2).
 */
export function playSound(
  ctx: AudioContext,
  type: SoundType,
  gainDb = 0,
  options: { ears?: EarLevels; durationMs?: number } = {},
): ScheduledSound {
  const start = ctx.currentTime + SCHEDULE_LEAD_S;
  const dur = (options.durationMs ?? SOUND_SHAPE.durationMs) / 1000;
  const env = makeEnvelope(ctx, start, dur, SOUND_SHAPE.rampMs / 1000, dbToGain(gainDb), options.ears);

  const sources: AudioScheduledSourceNode[] = [];
  if (type === 'noise') {
    sources.push(noiseSource(ctx, env, start, dur));
  } else {
    const partials = TONE_PARTIALS_HZ[type];
    const amp = SOUND_SHAPE.rms * Math.sqrt(2 / partials.length);
    partials.forEach((hz) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = hz;
      const mix = ctx.createGain();
      mix.gain.value = amp;
      osc.connect(mix).connect(env);
      osc.start(start);
      osc.stop(start + dur + 0.02);
      sources.push(osc);
    });
  }

  const { at, clock } = toPerformanceTime(ctx, start);
  lastClock = clock;
  return { onsetAt: at, cancel: () => stopAll(ctx, [env], sources) };
}

/* ── H3 효과음 ─────────────────────────────────────────────────────────────── */

/**
 * 효과음 3종 (H3). 높이가 아니라 **모양**으로 구분되게 만들었다 — 특정 높이 청력에
 * 결과가 쏠리지 않게. 세모파(triangle, 홀수 배음)라 순음보다 게임 효과음에 가깝다.
 * 소리가 나는 동안의 RMS 를 SOUND_SHAPE.rms 에 맞춘다 (세모파 RMS = 진폭 / √3).
 *
 *  up     ↗ 400 → 1600Hz 로 0.3초 동안 올라간다
 *  down   ↘ 1600 → 400Hz 로 0.3초 동안 내려간다
 *  double •• 1000Hz 를 0.11초씩 두 번 (사이 0.08초)
 */
export const EFFECT_SOUNDS: readonly EffectSound[] = ['up', 'down', 'double'];

export const EFFECT_SHAPE = {
  durationMs: 300,
  sweepLowHz: 400,
  sweepHighHz: 1600,
  doubleHz: 1000,
  doubleBeepMs: 110,
  doubleGapMs: 80,
  rampMs: 10,
} as const;

const TRIANGLE_AMP = SOUND_SHAPE.rms * Math.sqrt(3);

/** 효과음 하나를 start 시각에 예약한다 */
function scheduleEffect(
  ctx: AudioContext,
  effect: EffectSound,
  start: number,
  level: number,
  envs: GainNode[],
  sources: AudioScheduledSourceNode[],
) {
  const ramp = EFFECT_SHAPE.rampMs / 1000;
  const tri = (from: number, s: number, d: number, to?: number) => {
    const env = makeEnvelope(ctx, s, d, ramp, level);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, s);
    if (to !== undefined) osc.frequency.exponentialRampToValueAtTime(to, s + d);
    const mix = ctx.createGain();
    mix.gain.value = TRIANGLE_AMP;
    osc.connect(mix).connect(env);
    osc.start(s);
    osc.stop(s + d + 0.02);
    envs.push(env);
    sources.push(osc);
  };
  const dur = EFFECT_SHAPE.durationMs / 1000;
  if (effect === 'up') tri(EFFECT_SHAPE.sweepLowHz, start, dur, EFFECT_SHAPE.sweepHighHz);
  else if (effect === 'down') tri(EFFECT_SHAPE.sweepHighHz, start, dur, EFFECT_SHAPE.sweepLowHz);
  else {
    const beep = EFFECT_SHAPE.doubleBeepMs / 1000;
    tri(EFFECT_SHAPE.doubleHz, start, beep);
    tri(EFFECT_SHAPE.doubleHz, start + beep + EFFECT_SHAPE.doubleGapMs / 1000, beep);
  }
}

export interface EffectTrialSound extends ScheduledSound {
  /** 효과음이 나오는 시각 (performance.now 시계). 잡음이 있으면 잡음 시작보다 늦다 */
  onsetAt: number;
  /** 잡음까지 모두 끝나는 시각 (performance.now 시계) */
  endsAt: number;
}

/**
 * 효과음 한 회차. noise 를 주면 배경 잡음(길이 noise.durationMs)을 깔고 그 안의
 * noise.signalOffsetMs 지점에 효과음을 낸다. 잡음 토막은 회차마다 버퍼의 다른 곳에서 꺼낸다.
 */
export function playEffect(
  ctx: AudioContext,
  effect: EffectSound,
  effectDb: number,
  noise?: { noiseDb: number; durationMs: number; signalOffsetMs: number },
): EffectTrialSound {
  const start = ctx.currentTime + SCHEDULE_LEAD_S;
  const envs: GainNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  let signalStart = start;
  if (noise) {
    const durS = noise.durationMs / 1000;
    const env = makeEnvelope(ctx, start, durS, 0.02, dbToGain(noise.noiseDb));
    const maxOffset = Math.max(0, NOISE_BUFFER_S - durS - 0.05);
    sources.push(noiseSource(ctx, env, start, durS, Math.random() * maxOffset));
    envs.push(env);
    signalStart = start + noise.signalOffsetMs / 1000;
  }
  scheduleEffect(ctx, effect, signalStart, dbToGain(effectDb), envs, sources);
  const { at, clock } = toPerformanceTime(ctx, signalStart);
  lastClock = clock;
  const end = Math.max(signalStart + EFFECT_SHAPE.durationMs / 1000, noise ? start + noise.durationMs / 1000 : 0);
  return { onsetAt: at, endsAt: at + (end - signalStart) * 1000, cancel: () => stopAll(ctx, envs, sources) };
}

/* ── H4 끊어 울리는 순음 ───────────────────────────────────────────────────── */

/**
 * 순음을 짧게 세 번 (삐-삐-삐). 계속 울리는 소리는 이명과 헷갈리기 쉬워서
 * 끊어 울린다. 순음은 켜고 끌 때 다른 높이가 섞이지 않게 오르내림을 길게(20ms) 둔다.
 */
export const PULSED_TONE = {
  pulses: 3,
  pulseMs: 200,
  gapMs: 100,
  rampMs: 20,
} as const;

export const PULSED_TONE_TOTAL_MS =
  PULSED_TONE.pulses * PULSED_TONE.pulseMs + (PULSED_TONE.pulses - 1) * PULSED_TONE.gapMs;

export function playPulsedTone(ctx: AudioContext, hz: number, gainDb: number): ScheduledSound {
  const start = ctx.currentTime + SCHEDULE_LEAD_S;
  const envs: GainNode[] = [];
  const sources: AudioScheduledSourceNode[] = [];
  const level = dbToGain(gainDb);
  const pulse = PULSED_TONE.pulseMs / 1000;
  for (let i = 0; i < PULSED_TONE.pulses; i += 1) {
    const s = start + (i * (PULSED_TONE.pulseMs + PULSED_TONE.gapMs)) / 1000;
    const env = makeEnvelope(ctx, s, pulse, PULSED_TONE.rampMs / 1000, level);
    const osc = ctx.createOscillator();
    osc.frequency.value = hz;
    const mix = ctx.createGain();
    mix.gain.value = SOUND_SHAPE.rms * Math.SQRT2;
    osc.connect(mix).connect(env);
    osc.start(s);
    osc.stop(s + pulse + 0.02);
    envs.push(env);
    sources.push(osc);
  }
  const { at, clock } = toPerformanceTime(ctx, start);
  lastClock = clock;
  return { onsetAt: at, cancel: () => stopAll(ctx, envs, sources) };
}

/** 결과에 남길 소리 환경 */
export function audioEnvironment(ctx: AudioContext | null): AudioEnvironment {
  const ms = (s: number | undefined) => (typeof s === 'number' && s > 0 ? round1(s * 1000) : null);
  return {
    sampleRate: ctx?.sampleRate ?? null,
    baseLatencyMs: ms(ctx?.baseLatency),
    outputLatencyMs: ms(ctx?.outputLatency),
    onsetClock: lastClock,
  };
}
