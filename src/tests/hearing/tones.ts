import type { InputKind, QuietToneResult, ToneThreshold, ToneThresholdStatus, ToneTrial } from '../../types/tests';
import { audioEnvironment, playPulsedTone, PULSED_TONE_TOTAL_MS } from '../audio';
import type { ScheduledSound } from '../audio';
import { mean, round1 } from '../stats';
import { createFrameSampler } from '../timing';
import { attachTrialInput, randomBetween } from './input';
import type { AbortCause } from './input';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  H4 높낮이별 작은 소리 (docs/test-candidates.md 4) — 측정 조건과 엔진
 * ─────────────────────────────────────────────────────────────────────────────
 *  끊어 울리는 순음(삐-삐-삐)이 들리면 아무 키나 마우스 버튼을 누른다. 주파수마다
 *  "기준 크기보다 몇 dB 작은 소리까지 들리나"를 찾는다. **dB HL 이 아니다** —
 *  기기 주파수 특성이 섞이므로 같은 사람 안에서 주파수끼리의 모양을 보는 값이다.
 *
 *  - 주파수 4개: 1k → 2k → 4k → 500 Hz (청력 평균에 표준으로 쓰는 넷, 1k 부터).
 *    250Hz·8kHz 는 노트북 스피커·보청기가 제대로 못 내서 뺐다 (2026-12-23)
 *  - 청력검사 방식(들리면 10 dB 내리고, 안 들리면 5 dB 올린다)을 줄인 것:
 *    -20 dB 에서 시작, 올라가다 들린 지점이 2번 모이면 그 평균이 역치
 *  - 기준 크기(0 dB)보다 크게 내지 않는다. 0 dB 에서도 안 들리면 "기준에서도 안 들림"
 *  - 소리 전 조용한 시간은 0.8~2초 무작위. 그 사이(그리고 소리 시작 0.1초 안)에 누르면
 *    "소리 없이 누름"으로 센다. 따로 빈 회차를 섞지 않고 이 시간이 그 역할을 한다
 *  - 소리 시작 0.1~1.5초 사이에 누르면 들은 것
 *  바꾸면 QUIET_TONE_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const QUIET_TONE_PROTOCOL = 'qtone-v1';

export const TONE_FREQUENCIES_HZ: readonly number[] = [1000, 2000, 4000, 500];

export const TONE_SEARCH = {
  startDb: -20,
  downDb: 10,
  upDb: 5,
  floorDb: -70,
  ceilingDb: 0,
  hitsNeeded: 2,
  maxPresentations: 12,
} as const;

export const TONE_PRACTICE = { hz: 1000, levelDb: -10, trials: 2 } as const;

export const TONE_TIMING = {
  openingMs: 1500,
  delayMinMs: 800,
  delayMaxMs: 2000,
  anticipationMs: 100,
  windowMs: 1500,
  /** 연습에서 놓쳤을 때 알림을 읽을 시간 */
  practiceMissMs: 1500,
} as const;

if (TONE_TIMING.windowMs < PULSED_TONE_TOTAL_MS) throw new Error('반응 시간이 소리보다 짧다');

/* ── 주파수 하나의 역치 찾기 (화면과 무관한 순수 로직) ─────────────────────── */

export interface ToneSearch {
  /** 다음에 낼 크기. 끝났으면 null */
  level: () => number | null;
  record: (heard: boolean) => void;
  result: () => Omit<ToneThreshold, 'falseAlarms'>;
}

export function createToneSearch(hz: number): ToneSearch {
  const S = TONE_SEARCH;
  let level: number = S.startDb;
  let phase: 'descend' | 'ascend' = 'descend';
  let status: ToneThresholdStatus | null = null;
  let presentations = 0;
  const hits: number[] = [];

  return {
    level: () => (status === null ? level : null),
    record(heard) {
      if (status !== null) return;
      presentations += 1;
      if (phase === 'descend') {
        if (heard) {
          if (level <= S.floorDb) status = 'belowFloor';
          else level = Math.max(S.floorDb, level - S.downDb);
        } else {
          phase = 'ascend';
          if (level >= S.ceilingDb) status = 'notHeardAtReference';
          else level = Math.min(S.ceilingDb, level + S.upDb);
        }
      } else if (heard) {
        hits.push(level);
        if (hits.length >= S.hitsNeeded) status = 'found';
        else {
          level = Math.max(S.floorDb, level - S.downDb);
          phase = 'descend';
        }
      } else if (level >= S.ceilingDb) {
        status = 'notHeardAtReference';
      } else {
        level = Math.min(S.ceilingDb, level + S.upDb);
      }
      if (status === null && presentations >= S.maxPresentations) status = 'maxTrials';
    },
    result() {
      const st = status ?? 'maxTrials';
      let thresholdDb: number | null = null;
      if (st === 'found') thresholdDb = round1(mean(hits) as number);
      else if (st === 'maxTrials' && hits.length > 0) thresholdDb = hits[0];
      return { hz, thresholdDb, status: st, ascendingHits: [...hits], presentations };
    },
  };
}

/* ── 측정 엔진 ─────────────────────────────────────────────────────────────── */

export interface ToneRunnerElements {
  arena: HTMLElement;
  progress: HTMLElement;
  feedback: HTMLElement;
}

export interface ToneRunnerMessages {
  opening: string;
  /** 연습에서 놓쳤을 때 */
  practiceMiss: string;
  progressPractice: (done: number, total: number) => string;
  progressMain: (freqIndex: number, total: number) => string;
}

export interface ToneRunnerResult {
  trials: (ToneTrial & { inputKind: InputKind | null })[];
  thresholds: ToneThreshold[];
  falseAlarmCount: number;
  frameIntervalMs: number | null;
}

type State = 'idle' | 'waiting' | 'tone' | 'between' | 'done';

export function createToneRunner(
  ctx: AudioContext,
  el: ToneRunnerElements,
  practice: boolean,
  messages: ToneRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: ToneRunnerResult) => void },
) {
  const frames = createFrameSampler();
  const trials: ToneRunnerResult['trials'] = [];
  const thresholds: ToneThreshold[] = [];
  let state: State = 'idle';
  let freqIndex = 0;
  let search: ToneSearch | null = practice ? null : createToneSearch(TONE_FREQUENCIES_HZ[0]);
  let falseAlarmsThisFreq = 0;
  let falseAlarmTotal = 0;
  let sound: ScheduledSound | null = null;
  let currentLevel = 0;
  let currentHz = 0;
  let timer: number | undefined;
  let detach: (() => void) | null = null;

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };
  const setProgress = () => {
    el.progress.textContent = practice
      ? messages.progressPractice(trials.length, TONE_PRACTICE.trials)
      : messages.progressMain(Math.min(freqIndex + 1, TONE_FREQUENCIES_HZ.length), TONE_FREQUENCIES_HZ.length);
  };

  /** 다음에 낼 소리. 끝났으면 null */
  const nextStimulus = (): { hz: number; levelDb: number } | null => {
    if (practice) {
      return trials.length < TONE_PRACTICE.trials ? { hz: TONE_PRACTICE.hz, levelDb: TONE_PRACTICE.levelDb } : null;
    }
    while (search !== null) {
      const level = search.level();
      if (level !== null) return { hz: TONE_FREQUENCIES_HZ[freqIndex], levelDb: level };
      thresholds.push({ ...search.result(), falseAlarms: falseAlarmsThisFreq });
      falseAlarmsThisFreq = 0;
      freqIndex += 1;
      search = freqIndex < TONE_FREQUENCIES_HZ.length ? createToneSearch(TONE_FREQUENCIES_HZ[freqIndex]) : null;
      setProgress();
    }
    return null;
  };

  const schedule = (delay: number) => {
    clearTimer();
    state = 'waiting';
    timer = window.setTimeout(() => {
      timer = undefined;
      const stim = nextStimulus();
      if (stim === null) {
        finish();
        return;
      }
      el.feedback.textContent = '';
      currentHz = stim.hz;
      currentLevel = stim.levelDb;
      sound = playPulsedTone(ctx, stim.hz, stim.levelDb);
      state = 'tone';
      timer = window.setTimeout(
        () => conclude(false, null, null),
        sound.onsetAt + TONE_TIMING.windowMs - performance.now(),
      );
    }, delay);
  };

  const conclude = (heard: boolean, rtMs: number | null, kind: InputKind | null) => {
    clearTimer();
    sound = null; // 들었다고 눌러도 남은 소리는 끊지 않는다
    trials.push({ index: trials.length + 1, hz: currentHz, levelDb: currentLevel, heard, rtMs, inputKind: kind });
    search?.record(heard);
    setProgress();
    if (practice && !heard) {
      el.feedback.textContent = messages.practiceMiss;
      state = 'between';
      schedule(TONE_TIMING.practiceMissMs + randomBetween(TONE_TIMING.delayMinMs, TONE_TIMING.delayMaxMs));
      return;
    }
    schedule(randomBetween(TONE_TIMING.delayMinMs, TONE_TIMING.delayMaxMs));
  };

  const press = (kind: InputKind, at: number) => {
    if (state === 'tone' && sound !== null) {
      const rt = at - sound.onsetAt;
      if (rt >= TONE_TIMING.anticipationMs) {
        conclude(true, round1(rt), kind);
        return;
      }
    }
    if (state === 'idle' || state === 'done' || state === 'between') return;
    // 소리 없이 누름 (기다리는 동안, 또는 소리 시작 0.1초 안)
    falseAlarmsThisFreq += 1;
    falseAlarmTotal += 1;
  };

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    sound?.cancel();
    detach?.();
    frames.stop();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    detach?.();
    frames.stop();
    callbacks.onFinish({
      trials: [...trials],
      thresholds: [...thresholds],
      falseAlarmCount: falseAlarmTotal,
      frameIntervalMs: frames.result(),
    });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setProgress();
      el.feedback.textContent = messages.opening;
      detach = attachTrialInput(el.arena, {
        onKey: (_event, at) => press('keyboard', at),
        onMouse: (_event, at) => press('mouse', at),
        onAbort: abort,
      });
      frames.start();
      state = 'between'; // 처음 문구를 보여주는 동안 누른 것은 세지 않는다
      timer = window.setTimeout(
        () => schedule(randomBetween(TONE_TIMING.delayMinMs, TONE_TIMING.delayMaxMs)),
        TONE_TIMING.openingMs,
      );
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      sound?.cancel();
      if (state !== 'done') {
        detach?.();
        frames.stop();
      }
      state = 'done';
    },
  };
}

export function buildQuietToneResult(
  practice: ToneRunnerResult | null,
  main: ToneRunnerResult,
  ctx: AudioContext,
): QuietToneResult {
  const strip = (t: ToneRunnerResult['trials'][number]): ToneTrial => ({
    index: t.index,
    hz: t.hz,
    levelDb: t.levelDb,
    heard: t.heard,
    rtMs: t.rtMs,
  });
  return {
    protocol: QUIET_TONE_PROTOCOL,
    practice: practice?.trials.map(strip) ?? [],
    trials: main.trials.map(strip),
    thresholds: main.thresholds,
    falseAlarmCount: main.falseAlarmCount,
    audio: audioEnvironment(ctx),
    environment: {
      frameIntervalMs: main.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
