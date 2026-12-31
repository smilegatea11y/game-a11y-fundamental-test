import type { FlankerDirection, FlankerOutcome, FlankerTrial, InputKind } from '../../types/tests';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { directionOfKey, directionOfMouseButton, flankerDirectionOf, makeSequence, trialCountOf } from './config';
import type { FlankerRunConfig } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  방해 속 판단 (플랭커) 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진(tests/reactionTime/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 자극 표시 시각 = 자극을 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 반응 시각 = 이벤트의 timeStamp
 *  - 터치·펜은 세지 않는다. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 *
 *  다른 테스트와 다른 점
 *  - 답이 둘이다: ← / → 키, 또는 마우스 왼쪽 / 오른쪽 버튼. 그 밖의 키·버튼은 답으로 세지 않고
 *    횟수만 남긴다
 *  - 한 회차: 빈 화면 → 가운데 + (0.4~1.6초) → 화살표 (답할 때까지, 최대 1.7초) → 다음
 *  - + 나 빈 화면에서 누른 것은 회차를 되풀이하지 않고 횟수만 센다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface FlankerElements {
  /** 마우스 반응을 받는 영역 */
  arena: HTMLElement;
  /**
   * 자극 자리. data-state="blank|fixation|on", data-target·data-flanker="left|right".
   * 화살표 다섯 개와 + 는 이 안에 미리 그려 두고 CSS 로 보이고 숨긴다
   */
  stimulus: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface FlankerMessages {
  progress: (done: number, total: number) => string;
  opening: string;
  /** 연습에서만: 반대 방향 · 놓침 · 너무 빠름 */
  error: string;
  miss: string;
  early: string;
  /** 답이 아닌 키를 눌렀을 때 잠깐 띄운다 (연습·본측정 모두. keyHint.ts) */
  otherKey: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface FlankerRunResult {
  trials: FlankerTrial[];
  frameIntervalMs: number | null;
}

export interface FlankerRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'opening' | 'blank' | 'fixation' | 'stimulus' | 'feedback' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다 */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createFlankerRunner(
  el: FlankerElements,
  config: FlankerRunConfig,
  messages: FlankerMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: FlankerRunResult) => void },
): FlankerRunner {
  const total = trialCountOf(config);
  const sequence = makeSequence(config);
  const trials: FlankerTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  const frames = createFrameSampler();

  // 이번 회차
  let fixationMs = 0;
  let pressesBefore = 0;
  let otherPresses = 0;
  /** 화살표 표시 시각. 켠 직후 다음 프레임까지는 null */
  let onsetAt: number | null = null;

  const spec = () => sequence[trials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStimulus = (s: 'blank' | 'fixation' | 'on') => {
    el.stimulus.dataset.state = s;
  };
  const setFeedback = (text: string) => {
    // 같은 문구를 연달아 넣으면 스크린리더가 다시 읽지 않는다. 비웠다가 넣는다
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length, total);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  /** 회차 시작: 빈 화면 → + */
  const beginTrial = (blankMs: number) => {
    clearTimer();
    state = 'blank';
    setFeedback('');
    setStimulus('blank');
    pressesBefore = 0;
    otherPresses = 0;
    // 방향은 꺼진 상태에서 미리 바꿔 둔다. 켜는 순간에는 상태 하나만 바꾼다
    const s = spec();
    el.stimulus.dataset.target = s.target;
    el.stimulus.dataset.flanker = flankerDirectionOf(s);
    fixationMs = Math.round(config.fixationMinMs + Math.random() * (config.fixationMaxMs - config.fixationMinMs));
    timer = window.setTimeout(() => {
      state = 'fixation';
      setStimulus('fixation');
      timer = window.setTimeout(showStimulus, fixationMs);
    }, blankMs);
  };

  const showStimulus = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'fixation') return; // 그사이 멈췄다
      setStimulus('on');
      state = 'stimulus';
      onsetAt = null;
      requestAnimationFrame((shownAt) => {
        if (state !== 'stimulus') return; // 그사이 답했거나 멈췄다
        onsetAt = shownAt;
        timer = window.setTimeout(() => record(null, null, null, null), config.responseWindowMs);
      });
    });
  };

  /** 회차를 기록하고 다음으로 */
  const record = (
    response: FlankerDirection | null,
    rtMs: number | null,
    inputKind: InputKind | null,
    inputDetail: string | null,
  ) => {
    clearTimer();
    setStimulus('blank');
    const s = spec();
    const early = response !== null && (rtMs === null || rtMs < config.anticipationMs);
    const outcome: FlankerOutcome =
      response === null ? 'miss' : early ? 'early' : response === s.target ? 'correct' : 'error';
    trials.push({
      index: trials.length + 1,
      congruency: s.congruency,
      target: s.target,
      outcome,
      response,
      rtMs: rtMs === null ? null : round1(rtMs),
      fixationMs,
      pressesBefore,
      otherPresses,
      inputKind,
      inputDetail,
    });
    onsetAt = null;
    setProgress();

    if (trials.length >= total) {
      finish();
      return;
    }
    const message = !config.feedback
      ? ''
      : outcome === 'error'
        ? messages.error
        : outcome === 'miss'
          ? messages.miss
          : outcome === 'early'
            ? messages.early
            : '';
    if (message) {
      state = 'feedback';
      setFeedback(message);
      timer = window.setTimeout(() => beginTrial(config.postResponseMs), config.feedbackMs);
      return;
    }
    beginTrial(config.postResponseMs);
  };

  const respond = (direction: FlankerDirection | null, inputKind: InputKind, detail: string, at: number) => {
    if (state === 'blank' || state === 'fixation') {
      pressesBefore += 1;
      return;
    }
    if (state !== 'stimulus') return; // 시작 문구·피드백 중 입력은 무시한다
    if (direction === null) {
      otherPresses += 1;
      return;
    }
    // 화살표를 켠 프레임이 화면에 나오기 전이면 화살표를 보고 누른 것이 아니다 (rt = null → early)
    const rt = onsetAt === null ? null : at - onsetAt;
    record(direction, rt, inputKind, detail);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    setStimulus('blank');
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
    // 측정 중에는 모든 키의 기본 동작을 막는다 (방향키 스크롤, Tab 포커스 이동 등).
    // Esc 는 항상 그만두기로 빠져나간다 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return; // 누르고 있는 키의 반복 입력은 반응이 아니다
    const code = event.code || event.key;
    const direction = directionOfKey(code);
    // 화살표가 떠 있는데 답이 아닌 키를 누르면 쓸 수 있는 키를 알려 준다. 답으로 세지 않는 것은 그대로
    if (direction === null && state === 'stimulus' && !isModifierKey(event)) keyHint.show(messages.otherKey);
    respond(direction, 'keyboard', code, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return; // 터치·펜은 세지 않는다
    event.preventDefault();
    respond(directionOfMouseButton(event.button), 'mouse', `button ${event.button}`, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  // 오른쪽 버튼이 답이므로 측정 중에는 메뉴가 뜨지 않게 한다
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
    el.arena.addEventListener('pointerdown', onPointerDown);
    el.arena.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    frames.start();
  };

  const detach = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('mousedown', onMouseButton, true);
    window.removeEventListener('mouseup', onMouseButton, true);
    el.arena.removeEventListener('pointerdown', onPointerDown);
    el.arena.removeEventListener('contextmenu', onContextMenu);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
    frames.stop();
    keyHint.dispose();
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
      setStimulus('blank');
      setProgress();
      setFeedback(messages.opening);
      attach();
      state = 'opening';
      timer = window.setTimeout(() => beginTrial(0), config.openingMs);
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
