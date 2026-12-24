import type { InputKind, ReactionTrial } from '../../types/tests';
import { median, round1 } from '../stats';
import type { ReactionRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 측정 엔진 — React 바깥에서 DOM 을 직접 다룬다
 * ─────────────────────────────────────────────────────────────────────────────
 *  React 렌더 사이클은 언제 화면에 반영될지 보장하지 않는다. 자극을 켜는
 *  순간과 반응 시각을 정확히 잡으려면 DOM 을 직접 바꾸고 시각을 직접 읽어야
 *  한다 (CLAUDE.md "타이밍 측정"). 그래서 측정 중에는 React state 를 바꾸지
 *  않는다. 화면 쪽은 회차가 끝났을 때·멈췄을 때·다 끝났을 때만 콜백으로 안다.
 *
 *  시각 기준
 *  - 모든 시각은 performance.now() 와 같은 시계(문서 시작 기준 ms)다.
 *    Event.timeStamp 도 같은 시계를 쓴다 (현대 브라우저 공통)
 *  - 자극 표시 시각: 자극을 켠 프레임의 **다음** requestAnimationFrame 시각.
 *    rAF 안에서 바꾼 스타일은 그다음 화면 갱신 때 나타나므로, 그 갱신이 시작된
 *    시각이 실제 표시 시각에 가장 가깝다. 정밀도는 화면 갱신 간격(60Hz 면 약
 *    16.7ms)에 묶이며, 그 간격을 결과에 함께 남긴다 (frameIntervalMs)
 *  - 반응 시각: 이벤트의 timeStamp (입력이 들어온 시각)
 *
 *  입력은 키보드·마우스만 받는다 (src/lib/deviceSupport.ts). 터치·펜·게임패드는
 *  반응으로 세지 않는다. 스위치·아이트래커 등 보조기기는 운영체제에서 키보드·
 *  마우스 입력으로 들어오므로 그대로 기록된다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface RunnerElements {
  /** 마우스 반응을 받는 영역 */
  arena: HTMLElement;
  /** 노랗게 바뀌는 원. data-state="on" 으로 켠다 */
  stimulus: HTMLElement;
  /** "본측정 3 / 10" 표시 */
  progress: HTMLElement;
  /**
   * 반응 영역 안에 크게 띄우는 안내 ("연습!", "너무 빨랐어요" 등). role="status".
   * 신호를 기다리는 동안에는 비운다 — 글자가 떠 있으면 자극과 함께 눈에 들어온다.
   */
  feedback: HTMLElement;
}

export interface RunnerMessages {
  progress: (done: number, total: number) => string;
  /** 블록 시작 때 반응 영역에 띄우는 문구 ("연습!", "이제 측정합니다") */
  opening: string;
  falseStart: string;
  tooManyFalseStarts: string;
  miss: string;
}

/**
 * 측정을 그만둔 이유.
 * 이어서 하기는 두지 않는다 — 테스트가 1분 안팎이라 처음부터 다시 하는 편이
 * 낫고, 중간에서 이어 붙인 측정값은 앞뒤 조건이 같다고 보장할 수 없다.
 */
export type AbortCause = 'user' | 'focusLost';

export interface RunnerCallbacks {
  onAbort: (cause: AbortCause) => void;
  onFinish: (result: RunnerResult) => void;
  /**
   * 회차 사이·대기 시작을 알린다. 회차마다 자극 모양을 바꾸는 테스트가 쓴다 (색 변화 알아채기).
   *   between — 반응·놓침·너무 빨리 누름 직후 (다음 대기 전 쉬는 동안)
   *   waiting — 신호까지 기다리기 시작 (이때부터 신호 전 입력은 너무 빨리 누름)
   * trialIndex 는 이번 회차 번호 (0부터). 너무 빨리 눌러 다시 기다릴 때도 같은 번호로 다시 불린다
   */
  onTrialPhase?: (phase: 'between' | 'waiting', trialIndex: number) => void;
}

export interface RunnerResult {
  trials: ReactionTrial[];
  frameIntervalMs: number | null;
}

export interface ReactionRunner {
  start: () => void;
  /** "그만두기" 버튼에서 부른다. Esc 와 같다. */
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'waiting' | 'stimulus' | 'between' | 'done';

/** 프레임 간격은 이 개수까지만 모은다. 중앙값을 내는 데 충분하다. */
const MAX_FRAME_SAMPLES = 600;

/**
 * Event.timeStamp 가 문서 시작 기준이 아닌 오래된 구현(에포크 ms)을 걸러낸다.
 * 그런 값이면 지금 시각으로 대신한다 — 정밀도는 떨어지지만 값이 틀리지는 않는다.
 */
function eventTime(event: Event): number {
  const now = performance.now();
  const ts = event.timeStamp;
  return ts > 0 && ts <= now + 1000 ? ts : now;
}

export function createReactionRunner(
  el: RunnerElements,
  config: ReactionRunConfig,
  messages: RunnerMessages,
  callbacks: RunnerCallbacks,
): ReactionRunner {
  let state: State = 'idle';
  const trials: ReactionTrial[] = [];
  let falseStartsThisTrial = 0;
  let foreperiodMs = 0;
  /** 자극 표시 시각. 켠 직후 다음 프레임까지는 null */
  let onsetAt: number | null = null;
  let timer: number | undefined;
  let rafId = 0;
  let lastFrameAt = 0;
  const frameDeltas: number[] = [];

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
    el.progress.textContent = messages.progress(trials.length, config.trials);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const beginWaiting = (delayBeforeMs: number) => {
    state = 'between';
    clearTimer();
    callbacks.onTrialPhase?.('between', trials.length);
    timer = window.setTimeout(() => {
      setFeedback('');
      callbacks.onTrialPhase?.('waiting', trials.length);
      foreperiodMs = Math.round(
        config.foreperiodMinMs + Math.random() * (config.foreperiodMaxMs - config.foreperiodMinMs),
      );
      state = 'waiting';
      timer = window.setTimeout(showStimulus, foreperiodMs);
    }, delayBeforeMs);
  };

  const showStimulus = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'waiting') return; // 그사이 멈췄거나 신호 전 입력이 있었다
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
    outcome: ReactionTrial['outcome'],
    rtMs: number | null,
    inputKind: InputKind | null,
    inputDetail: string | null,
  ) => {
    clearTimer();
    setStimulus(false);
    onsetAt = null;
    trials.push({
      index: trials.length + 1,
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

  const respond = (kind: InputKind, detail: string, at: number) => {
    if (state === 'waiting') {
      falseStart();
      return;
    }
    if (state !== 'stimulus') return; // 회차 사이 입력은 무시한다
    // 자극을 켠 프레임이 아직 화면에 나오기 전에 들어온 입력은 신호를 본 반응일 수 없다.
    if (onsetAt === null) {
      falseStart();
      return;
    }
    const rt = at - onsetAt;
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
    setStimulus(false);
    detach();
    // 지금까지의 회차는 모두 버린다. 화면은 안내 단계로 돌아간다.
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
    /*
     * 측정 중에는 모든 키의 기본 동작을 막는다 (Space 스크롤, Tab 포커스 이동 등).
     * 키보드 함정이 되지 않도록 Esc 는 항상 그만두기로 빠져나가게 두고,
     * 그 사실을 안내 화면과 반응 영역의 이름에서 알린다.
     */
    event.preventDefault();
    if (event.repeat) return; // 누르고 있는 키의 반복 입력은 반응이 아니다
    respond('keyboard', event.code || event.key, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    // 마우스만 반응으로 센다. 터치·펜은 무시한다 (키보드·마우스 조건 고정).
    if (event.pointerType !== 'mouse') return;
    event.preventDefault();
    respond('mouse', `button ${event.button}`, eventTime(event));
  };

  const onContextMenu = (event: Event) => {
    // 오른쪽 클릭으로 반응해도 메뉴가 뜨지 않게 한다.
    if (state !== 'idle' && state !== 'done') event.preventDefault();
  };

  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  // 다른 창으로 가면 이 창의 화면 갱신이 늦어지거나 멈춰 시각이 틀어진다.
  const onBlur = () => abort('focusLost');

  const frame = (now: number) => {
    if (lastFrameAt > 0 && frameDeltas.length < MAX_FRAME_SAMPLES) {
      frameDeltas.push(now - lastFrameAt);
    }
    lastFrameAt = now;
    rafId = requestAnimationFrame(frame);
  };

  /* ── 시작·정리 ─────────────────────────────────────────────────────────── */

  const attach = () => {
    window.addEventListener('keydown', onKeyDown, true);
    el.arena.addEventListener('pointerdown', onPointerDown);
    el.arena.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    rafId = requestAnimationFrame(frame);
  };

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    el.arena.removeEventListener('pointerdown', onPointerDown);
    el.arena.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    cancelAnimationFrame(rafId);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    detach();
    callbacks.onFinish({
      trials: [...trials],
      frameIntervalMs: frameDeltas.length > 0 ? round1(median(frameDeltas) as number) : null,
    });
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
