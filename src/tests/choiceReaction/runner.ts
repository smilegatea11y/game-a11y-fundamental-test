import type { ChoiceTrial, KeyCode } from '../../types/tests';
import { round1 } from '../stats';
import { isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { keyLabel, makeSequence, normalizeKey, trialCountOf } from './config';
import type { ChoiceRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  선택 반응속도 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진(tests/reactionTime/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 자극 표시 시각 = 자극을 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 반응 시각 = 이벤트의 timeStamp
 *
 *  다른 점
 *  - 신호는 "원 안의 키 글자". 어떤 키가 나올지는 블록마다 정한 순서대로다 (config.ts)
 *  - 화면의 키가 아닌 키를 누르면 "틀림"이다. crt-v1 은 반응 키(영문 24 + 숫자 10)가 아닌
 *    키(I·O, Space, Enter, 기호, 방향키 등)를 조용히 무시해서, 참여자가 "입력이 안 된다"고
 *    느끼고 회차가 5초 동안 멈춘 것처럼 보였다 (2026-12-31 보고). crt-v2 부터는 보조 키
 *    (Shift·Ctrl·Alt·Windows·한/영 등 — keyHint.ts)만 무시하고 나머지는 모두 틀림으로 센다.
 *    신호 전에 누르면 "너무 빨랐어요"도 같은 기준이다
 *  - 키는 물리적 위치(event.code)로 판단한다. 한/영 입력 상태와 상관없다
 *  - 마우스 버튼은 반응으로 세지 않는다. 마우스 전용 프로그램에서 버튼에 키를
 *    지정하면 키보드 입력으로 들어와 그대로 인정된다
 *  - 틀린 키도 반응시간과 함께 기록한다 (error)
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface ChoiceRunnerElements {
  arena: HTMLElement;
  /** 원. data-state="on" 이면 안의 글자가 보인다 */
  stimulus: HTMLElement;
  /** 원 안의 키 글자 */
  symbol: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status". 신호를 기다리는 동안에는 비운다 */
  feedback: HTMLElement;
}

export interface ChoiceRunnerMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  wrong: string;
  falseStart: string;
  tooManyFalseStarts: string;
  miss: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface ChoiceRunnerResult {
  trials: ChoiceTrial[];
  frameIntervalMs: number | null;
}

export interface ChoiceRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'waiting' | 'stimulus' | 'between' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다. */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createChoiceRunner(
  el: ChoiceRunnerElements,
  config: ChoiceRunConfig,
  messages: ChoiceRunnerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: ChoiceRunnerResult) => void },
): ChoiceRunner {
  const total = trialCountOf(config);
  const choices = config.keys.length;
  const sequence = makeSequence(config);
  let state: State = 'idle';
  const trials: ChoiceTrial[] = [];
  let falseStartsThisTrial = 0;
  let foreperiodMs = 0;
  let onsetAt: number | null = null;
  let timer: number | undefined;
  const frames = createFrameSampler();

  const target = () => sequence[trials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStimulus = (on: boolean) => {
    el.stimulus.dataset.state = on ? 'on' : 'off';
  };
  const setFeedback = (text: string) => {
    // 같은 문구를 연달아 넣으면 스크린리더가 다시 읽지 않는다. 비웠다가 넣는다.
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, total);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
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
      // 글자는 꺼진(보이지 않는) 상태에서 미리 넣어 둔다. 켜는 순간에는 상태 하나만 바꾼다.
      el.symbol.textContent = keyLabel(target());
      state = 'waiting';
      timer = window.setTimeout(showStimulus, foreperiodMs);
    }, delayBeforeMs);
  };

  const showStimulus = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'waiting') return;
      setStimulus(true);
      state = 'stimulus';
      onsetAt = null;
      requestAnimationFrame((shownAt) => {
        if (state !== 'stimulus') return;
        onsetAt = shownAt;
        timer = window.setTimeout(() => finishTrial('miss', null, null, null), config.responseWindowMs);
      });
    });
  };

  const finishTrial = (
    outcome: ChoiceTrial['outcome'],
    response: KeyCode | null,
    rtMs: number | null,
    inputDetail: string | null,
  ) => {
    clearTimer();
    setStimulus(false);
    onsetAt = null;
    trials.push({
      index: trials.length + 1,
      choices,
      target: target(),
      outcome,
      response,
      rtMs,
      foreperiodMs,
      falseStarts: falseStartsThisTrial,
      inputDetail,
    });
    falseStartsThisTrial = 0;
    setProgress();

    if (outcome === 'error') setFeedback(messages.wrong);
    else if (outcome === 'miss') setFeedback(messages.miss);
    else if (outcome === 'invalid') setFeedback(messages.tooManyFalseStarts);

    if (trials.length >= total) {
      finish();
      return;
    }
    beginWaiting(outcome === 'hit' ? config.interTrialMs : config.recoverMs);
  };

  const falseStart = () => {
    clearTimer();
    setStimulus(false);
    onsetAt = null;
    falseStartsThisTrial += 1;
    if (falseStartsThisTrial > config.maxFalseStartsPerTrial) {
      finishTrial('invalid', null, null, null);
      return;
    }
    setFeedback(messages.falseStart);
    beginWaiting(config.recoverMs);
  };

  const respond = (key: KeyCode, code: string, at: number) => {
    if (state === 'waiting') {
      falseStart();
      return;
    }
    if (state !== 'stimulus') return; // 회차 사이 입력은 무시한다
    if (onsetAt === null) {
      falseStart();
      return;
    }
    const rt = at - onsetAt;
    if (rt < config.anticipationMs) {
      falseStart();
      return;
    }
    finishTrial(key === target() ? 'hit' : 'error', key, round1(rt), code);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    setStimulus(false);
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
    // 측정 중에는 모든 키의 기본 동작을 막는다 (Space 스크롤, Tab 포커스 이동, 빠른 찾기 등).
    // Esc 는 항상 그만두기로 빠져나간다 — 키보드 함정 방지.
    event.preventDefault();
    if (event.repeat) return;
    if (isModifierKey(event)) return; // 보조 키는 반응으로 보지 않는다
    // 반응 키가 아니어도 누른 키를 그대로 남긴다 (틀림). 숫자패드 숫자는 숫자 줄로 맞춘다
    const code = event.code || event.key;
    const key = normalizeKey(code) ?? code;
    respond(key, code, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    // 지정하지 않은 마우스 옆 버튼이 브라우저 "뒤로 가기"를 일으켜 테스트 밖으로 나가지 않게 한다.
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };

  const onContextMenu = (event: Event) => {
    if (state !== 'idle' && state !== 'done') event.preventDefault();
  };

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  /* ── 시작·정리 ─────────────────────────────────────────────────────────── */

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousedown', onMouseButton, true);
    window.addEventListener('mouseup', onMouseButton, true);
    el.arena.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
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
      setStimulus(false);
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
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
