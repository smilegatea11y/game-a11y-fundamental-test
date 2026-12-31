import type { ChoiceTrialBase, InputKind } from '../../types/tests';
import type { ScheduledSound } from '../audio';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler } from '../timing';
import { attachTrialInput } from './input';
import type { AbortCause } from './input';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  "듣고(보고) 고르기" 측정 엔진 (H2 소리 방향, H3 효과음 구분, 보기 테스트 고리 방향)
 * ─────────────────────────────────────────────────────────────────────────────
 *  소리 → 참여자가 답을 고른다 → 잠깐 쉬고 → 다음 소리. 어떤 소리를 낼지와 다음
 *  회차를 어떻게 정할지(계단법 등)는 ChoiceSource 가 맡고, 이 엔진은 시간·입력만 다룬다.
 *
 *  - React 바깥에서 돌고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 빠르기가 아니라 정확도를 보는 테스트라 답을 넉넉히(소리 뒤 5초) 기다린다. 그동안 답이
 *    없으면 "응답 없음"으로 남기고 다음 소리로 넘어간다 — 계단법에서는 틀림으로 친다
 *    (구분이 안 되는 소리였다는 뜻). 청각 테스트에는 "모르겠음" 선택지를 두지 않는다: 같은
 *    청력이라도 신중한 사람이 더 자주 고르게 되어 성향이 측정값에 섞인다 (2026-12-23)
 *  - 보기 테스트만 "안 보여요"(options.pass)를 둔다 (2026-12-31, see-v2). 고리가 아예 안 보이는데
 *    네 방향 중 하나를 억지로 찍게 하는 것이 참여자에게 더 나쁘다는 판단이다. 틀림으로 치고
 *    (passed: true 로 따로 남긴다), 안내에서 "트인 쪽이 확실하지 않으면 짐작해서 고르고, 고리가
 *    아예 안 보일 때만" 누르라고 해서 성향이 섞이는 것을 줄인다
 *  - 소리가 나오기 전(예약 ~ 출력 사이 포함)의 입력은 답으로 치지 않고 센다
 *  - 연습에서만 답한 뒤 "왼쪽 소리였어요"처럼 무슨 소리였는지 알려준다. 맞고 틀림은
 *    말하지 않는다 — 답과 상관없이 같은 문장이다
 *  - 보기 테스트는 자극이 화면에 남아 있어 제한 시간을 두지 않고(responseTimeoutMs: null),
 *    답하면 자극을 지운다(stopOnAnswer). 소리는 끊으면 딸깍 소리가 나서 지우지 않는다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface ChoiceTrialSpec<A extends string, M> {
  target: A;
  /** endsAt 이 있으면 그 소리(배경 잡음 포함)가 다 끝난 뒤에 다음 회차로 간다 */
  play: () => ScheduledSound & { endsAt?: number };
  meta: M;
}

export interface ChoiceSource<A extends string, M> {
  /** 다음 회차. 끝났으면 null */
  next: () => ChoiceTrialSpec<A, M> | null;
  record: (correct: boolean) => void;
}

export type ChoiceTrialRecord<A extends string, M> = ChoiceTrialBase<A> & { meta: M };

export interface ChoiceRunnerElements {
  arena: HTMLElement;
  progress: HTMLElement;
  /** role="status". 회차 사이 문구만 */
  feedback: HTMLElement;
}

export interface ChoiceRunnerOptions<A extends string> {
  keyToAnswer: (event: KeyboardEvent) => A | null;
  mouseToAnswer: (event: PointerEvent) => A | null;
  /** 소리 전 조용한 시간 */
  delayMs: () => number;
  /** 답한 뒤 다음 회차까지 */
  afterAnswerMs: number;
  /** 고른 답을 화면에 표시(맞고 틀림이 아니라 "이걸 골랐다"). null 이면 지운다 */
  showChosen: (answer: A | null) => void;
  /** 연습에서만. 답한 뒤 무슨 소리였는지 */
  practiceFeedback: ((target: A) => string) | null;
  /** 처음 문구("연습!")를 보여주는 시간 */
  openingMs: number;
  /** 소리가 나온 뒤 이만큼 답이 없으면 응답 없음으로 넘어간다. null 이면 답할 때까지 기다린다 */
  responseTimeoutMs: number | null;
  /** 답하면 자극을 바로 지운다 (보기 테스트). 소리는 끊지 않는다 */
  stopOnAnswer?: boolean;
  /** 응답 없이 넘어갈 때 잠깐 띄우는 문구 (연습에서는 무슨 소리였는지를 대신 띄운다) */
  noResponseMessage: string;
  /** 답이 아닌 키를 눌렀을 때 잠깐 띄우는 문구 — 쓸 수 있는 키 (keyHint.ts) */
  otherKeyHint: string;
  /** "안 보여요" 선택지 (보기 테스트만). 고르면 틀림으로 치고 trial.passed 를 남긴다 */
  pass?: {
    isKey: (event: KeyboardEvent) => boolean;
    isMouse: (event: PointerEvent) => boolean;
    /** 고른 표시 ("안 보여요"를 골랐다) */
    showChosen: () => void;
  };
}

export interface ChoiceRunnerMessages {
  opening: string;
  progress: (done: number) => string;
}

export interface ChoiceRunnerResult<A extends string, M> {
  trials: ChoiceTrialRecord<A, M>[];
  frameIntervalMs: number | null;
}

export interface ChoiceRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'waiting' | 'listening' | 'answered' | 'done';

export function createChoiceRunner<A extends string, M>(
  el: ChoiceRunnerElements,
  source: ChoiceSource<A, M>,
  options: ChoiceRunnerOptions<A>,
  messages: ChoiceRunnerMessages,
  callbacks: {
    onAbort: (cause: AbortCause) => void;
    onFinish: (result: ChoiceRunnerResult<A, M>) => void;
  },
): ChoiceRunner {
  const frames = createFrameSampler();
  const trials: ChoiceTrialRecord<A, M>[] = [];
  let state: State = 'idle';
  let current: ChoiceTrialSpec<A, M> | null = null;
  let sound: (ScheduledSound & { endsAt?: number }) | null = null;
  let earlyInputs = 0;
  /** 답을 기다리는 동안 답이 아닌 키를 누른 횟수 (보조 키 제외) */
  let otherKeys = 0;
  let timer: number | undefined;
  let detach: (() => void) | null = null;

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };
  const setFeedback = (text: string) => {
    el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length);
  };

  const nextTrial = () => {
    clearTimer();
    setFeedback('');
    options.showChosen(null);
    const spec = source.next();
    if (spec === null) {
      finish();
      return;
    }
    current = spec;
    earlyInputs = 0;
    otherKeys = 0;
    state = 'waiting';
    timer = window.setTimeout(() => {
      timer = undefined;
      if (state !== 'waiting' || current === null) return;
      const played = current.play();
      sound = played;
      state = 'listening';
      if (options.responseTimeoutMs !== null) {
        timer = window.setTimeout(
          () => respond(null, null, null, null),
          played.onsetAt + options.responseTimeoutMs - performance.now(),
        );
      }
    }, options.delayMs());
  };

  /** 답을 기록한다. value 가 null 이면 응답 없음 (시간이 지남) 또는 "안 보여요"(passed) */
  const respond = (
    value: A | null,
    kind: InputKind | null,
    detail: string | null,
    at: number | null,
    passed = false,
  ) => {
    clearTimer();
    if (current === null || sound === null) return;
    const correct = value !== null && value === current.target;
    trials.push({
      index: trials.length + 1,
      target: current.target,
      answer: value,
      correct,
      rtMs: at === null ? null : round1(at - sound.onsetAt),
      inputKind: kind,
      inputDetail: detail,
      earlyInputs,
      otherKeys,
      ...(options.pass ? { passed } : {}),
      meta: current.meta,
    });
    source.record(correct);
    // 남은 소리는 끊지 않는다 — 딸깍 소리가 더 거슬린다. 대신 다 끝난 뒤에 다음 회차로 간다
    // (다음 회차 대기 시간 delayMs 가 잡음 사이 조용한 틈이 된다)
    const stillPlayingMs = Math.max(0, (sound.endsAt ?? 0) - performance.now());
    if (options.stopOnAnswer) sound.cancel();
    sound = null;
    state = 'answered';
    setProgress();
    options.showChosen(value);
    if (passed) options.pass?.showChosen();
    if (options.practiceFeedback) setFeedback(options.practiceFeedback(current.target));
    else if (value === null) setFeedback(options.noResponseMessage);
    timer = window.setTimeout(nextTrial, Math.max(stillPlayingMs, options.afterAnswerMs));
  };

  const input = (value: A | null, kind: InputKind, detail: string, at: number, passed = false) => {
    if (state === 'waiting') {
      earlyInputs += 1;
      return;
    }
    if (state !== 'listening' || sound === null) return; // 답한 뒤 쉬는 동안은 무시
    if (at < sound.onsetAt) {
      earlyInputs += 1;
      return;
    }
    if (passed) {
      respond(null, kind, detail, at, true);
      return;
    }
    if (value === null) return; // 답이 아닌 키·버튼
    respond(value, kind, detail, at);
  };

  /** 답이 아닌 키. 답으로 세지 않지만 조용히 무시하지 않고 쓸 수 있는 키를 알려 준다 */
  const otherKey = (event: KeyboardEvent) => {
    if (isModifierKey(event) || state !== 'listening') return;
    otherKeys += 1;
    keyHint.show(options.otherKeyHint);
  };

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    sound?.cancel();
    detach?.();
    frames.stop();
    keyHint.dispose();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    detach?.();
    frames.stop();
    keyHint.dispose();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      state = 'answered'; // 처음 문구를 보여주는 동안 입력은 무시한다
      setProgress();
      setFeedback(messages.opening);
      detach = attachTrialInput(el.arena, {
        onKey: (event, at) => {
          const passed = options.pass?.isKey(event) ?? false;
          const value = passed ? null : options.keyToAnswer(event);
          if (value === null && !passed) otherKey(event);
          input(value, 'keyboard', event.code || event.key, at, passed);
        },
        onMouse: (event, at) => {
          const passed = options.pass?.isMouse(event) ?? false;
          input(passed ? null : options.mouseToAnswer(event), 'mouse', `button ${event.button}`, at, passed);
        },
        onAbort: abort,
      });
      frames.start();
      timer = window.setTimeout(nextTrial, options.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      keyHint.dispose();
      sound?.cancel();
      if (state !== 'done') {
        detach?.();
        frames.stop();
      }
      state = 'done';
    },
  };
}
