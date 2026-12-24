import type { InputKind, SoundReactionTrial, SoundType } from '../../types/tests';
import { playSound } from '../audio';
import type { ScheduledSound } from '../audio';
import type { ReactionRunConfig } from '../reactionTime/config';
import { round1 } from '../stats';
import { createFrameSampler, eventTime } from '../timing';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  소리 반응속도 측정 엔진 — 반응속도(rt-v1) 엔진과 같은 규칙, 신호만 소리
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 돌고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 신호 시각 = 소리가 출력 장치에서 나오는 시각 (tests/audio.ts). 소리는 약 50ms 앞서
 *    예약하므로, 그 사이에 들어온 입력은 신호 전 입력이다
 *  - 회차마다 소리 종류가 정해져 있다 (sounds[회차]). 너무 빠름으로 다시 하는 회차는
 *    같은 소리를 다시 낸다
 *  - 측정 중 화면은 바뀌지 않는다. 화면이 바뀌면 시각 반응이 섞인다.
 *    안내 문구("너무 빨랐어요" 등)는 회차 사이에만 나온다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface SoundRunnerElements {
  arena: HTMLElement;
  progress: HTMLElement;
  /** role="status". 소리를 기다리는 동안에는 비운다 */
  feedback: HTMLElement;
}

export interface SoundRunnerMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  falseStart: string;
  tooManyFalseStarts: string;
  miss: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface SoundRunnerResult {
  trials: SoundReactionTrial[];
  frameIntervalMs: number | null;
}

export interface SoundReactionRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'between' | 'waiting' | 'sound' | 'done';

export function createSoundReactionRunner(
  ctx: AudioContext,
  el: SoundRunnerElements,
  config: ReactionRunConfig,
  /** 회차별 소리 종류. 길이 = config.trials */
  sounds: readonly SoundType[],
  messages: SoundRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: SoundRunnerResult) => void },
): SoundReactionRunner {
  const frames = createFrameSampler();
  if (sounds.length !== config.trials) throw new Error('sounds length must equal config.trials');
  const trials: SoundReactionTrial[] = [];
  let state: State = 'idle';
  let falseStartsThisTrial = 0;
  let foreperiodMs = 0;
  let sound: ScheduledSound | null = null;
  let timer: number | undefined;

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };
  const stopSound = () => {
    sound?.cancel();
    sound = null;
  };
  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, config.trials);
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const beginWaiting = (delayBeforeMs: number) => {
    state = 'between';
    clearTimer();
    timer = window.setTimeout(() => {
      setFeedback('');
      foreperiodMs = Math.round(
        config.foreperiodMinMs + Math.random() * (config.foreperiodMaxMs - config.foreperiodMinMs),
      );
      state = 'waiting';
      timer = window.setTimeout(playSignal, foreperiodMs);
    }, delayBeforeMs);
  };

  const playSignal = () => {
    timer = undefined;
    if (state !== 'waiting') return;
    sound = playSound(ctx, sounds[trials.length], 0);
    state = 'sound';
    const missAfter = sound.onsetAt + config.responseWindowMs - performance.now();
    timer = window.setTimeout(() => finishTrial('miss', null, null, null), missAfter);
  };

  const finishTrial = (
    outcome: SoundReactionTrial['outcome'],
    rtMs: number | null,
    inputKind: InputKind | null,
    inputDetail: string | null,
  ) => {
    clearTimer();
    sound = null; // 반응한 뒤 남은 소리(최대 0.15초)는 끊지 않는다 — 딸깍 소리가 더 거슬린다
    trials.push({
      index: trials.length + 1,
      sound: sounds[trials.length],
      outcome,
      rtMs,
      foreperiodMs,
      falseStarts: falseStartsThisTrial,
      inputKind,
      inputDetail,
    });
    falseStartsThisTrial = 0;
    setProgress();
    if (outcome === 'miss') setFeedback(messages.miss);
    else if (outcome === 'invalid') setFeedback(messages.tooManyFalseStarts);

    if (trials.length >= config.trials) {
      finish();
      return;
    }
    beginWaiting(outcome === 'hit' ? config.interTrialMs : config.recoverMs);
  };

  const falseStart = () => {
    clearTimer();
    stopSound();
    falseStartsThisTrial += 1;
    if (falseStartsThisTrial > config.maxFalseStartsPerTrial) {
      finishTrial('invalid', null, null, null);
      return;
    }
    setFeedback(messages.falseStart);
    beginWaiting(config.recoverMs);
  };

  const respond = (kind: InputKind, detail: string, at: number) => {
    if (state === 'waiting') {
      falseStart();
      return;
    }
    if (state !== 'sound' || !sound) return; // 회차 사이 입력은 무시한다
    const rt = at - sound.onsetAt;
    // 소리가 나기 전(예약 ~ 출력 사이) 또는 직후 100ms 안의 입력은 소리를 듣고 누른 것이 아니다
    if (rt < config.anticipationMs) {
      falseStart();
      return;
    }
    finishTrial('hit', round1(rt), kind, detail);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    stopSound();
    detach();
    callbacks.onAbort(cause);
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    // 모든 키의 기본 동작을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return;
    respond('keyboard', event.code || event.key, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return;
    event.preventDefault();
    respond('mouse', `button ${event.button}`, eventTime(event));
  };
  const onContextMenu = (event: Event) => {
    if (state !== 'idle' && state !== 'done') event.preventDefault();
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    el.arena.addEventListener('pointerdown', onPointerDown);
    el.arena.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };
  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    el.arena.removeEventListener('pointerdown', onPointerDown);
    el.arena.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      setProgress();
      setFeedback(messages.opening);
      attach();
      beginWaiting(config.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      stopSound();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
