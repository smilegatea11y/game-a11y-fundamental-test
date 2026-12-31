import type { InputKind, RuleOutcome, RuleSide, RuleStoppedAt, RuleTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { CARDS, TIMING, firstBlock, nextStep, sideOfKey } from './config';
import type { BlockSpec, CardSet, RulePlan } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  규칙 바꾸기 측정 엔진 — 연습 전체 또는 본측정 전체를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  반응속도 엔진(tests/reactionTime/runner.ts)과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 자극 표시 시각 = 그림을 켠 프레임의 다음 requestAnimationFrame 시각
 *  - 반응 시각 = 이벤트의 timeStamp
 *  - 터치·펜은 세지 않는다. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 *
 *  다른 테스트와 다른 점
 *  - 마우스는 아래 두 그림 중 하나를 누른다 (data-side). 그림 밖을 누르면 답이 아니다
 *  - 블록이 여러 개이고, 블록마다 안내 문구가 뜬다. 안내는 시간을 재지 않고 ← → 키를 누르거나
 *    반응 영역을 마우스로 누르면 시작한다
 *  - 블록이 끝나면 config.nextStep 이 다음 블록을 정한다. 기준에 못 미치면 멈춘다
 *    (연습만 한 번 더 기회가 있다)
 *  - 한 회차: 빈 화면(기준 그림만) → 규칙 낱말 → 0.5초 뒤 가운데 그림 → 답
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface RuleSwitchElements {
  /** 마우스 반응을 받는 영역. 기준 그림 두 개에는 data-side="left|right" */
  arena: HTMLElement;
  /** 규칙 낱말과 가운데 그림을 담는 자리. data-state="blank|cue|on" */
  stage: HTMLElement;
  /** 규칙 낱말 */
  cue: HTMLElement;
  /** 가운데 그림. data-shape · data-color */
  card: HTMLElement;
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface RuleSwitchMessages {
  progress: (kind: BlockSpec['kind'], done: number, total: number) => string;
  intro: (kind: BlockSpec['kind'], retry: boolean) => string;
  cue: { color: string; shape: string };
  /** 연습에서만 */
  correct: string;
  error: (dimension: RuleTrial['dimension'], answer: RuleSide) => string;
  miss: string;
  early: string;
  /** 멈춘 경우와 끝까지 한 경우 모두 같은 문구 */
  end: string;
  /** 답이 아닌 키를 눌렀을 때 잠깐 띄운다 (keyHint.ts) */
  otherKey: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface RuleSwitchRunResult {
  trials: RuleTrial[];
  /** 쓴 연습 묶음 수 (본측정이면 0) */
  practiceSeries: number;
  stoppedAt: RuleStoppedAt;
  frameIntervalMs: number | null;
}

export interface RuleSwitchRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'intro' | 'blank' | 'cue' | 'stimulus' | 'feedback' | 'ending' | 'done';

/** 마우스 옆 버튼(뒤로·앞으로). 누르면 브라우저가 이전 페이지로 가 버린다 */
const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createRuleSwitchRunner(
  el: RuleSwitchElements,
  plan: RulePlan,
  messages: RuleSwitchMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: RuleSwitchRunResult) => void },
): RuleSwitchRunner {
  const set: CardSet = plan === 'practice' ? 'practice' : 'main';
  const feedbackOn = plan === 'practice';
  const trials: RuleTrial[] = [];
  let practiceSeries = 0;
  let block: BlockSpec = firstBlock(plan);
  let blockTrials: RuleTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  /** 안내를 띄운 시각. TIMING.introMinMs 가 지나야 시작 입력을 받는다 */
  let introShownAt = 0;
  const frames = createFrameSampler();

  // 이번 회차
  let pressesBefore = 0;
  let otherPresses = 0;
  /** 그림 표시 시각. 켠 직후 다음 프레임까지는 null */
  let onsetAt: number | null = null;

  const spec = () => block.trials[blockTrials.length];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStage = (s: 'blank' | 'cue' | 'on') => {
    el.stage.dataset.state = s;
  };
  const setFeedback = (text: string) => {
    // 같은 문구를 연달아 넣으면 스크린리더가 다시 읽지 않는다. 비웠다가 넣는다
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  const setProgress = () => {
    el.progress.textContent = messages.progress(block.kind, blockTrials.length, block.trials.length);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 블록 진행 ─────────────────────────────────────────────────────────── */

  const showIntro = () => {
    clearTimer();
    state = 'intro';
    setStage('blank');
    blockTrials = [];
    if (block.kind === 'practice') practiceSeries = block.series;
    setProgress();
    setFeedback(messages.intro(block.kind, block.series > 1));
    introShownAt = performance.now();
  };

  /** 회차 시작: 빈 화면 → 규칙 낱말 → 그림 */
  const beginTrial = () => {
    clearTimer();
    state = 'blank';
    setFeedback('');
    setStage('blank');
    pressesBefore = 0;
    otherPresses = 0;
    // 그림과 낱말은 꺼진 상태에서 미리 바꿔 둔다. 켜는 순간에는 상태 하나만 바꾼다
    const s = spec();
    const card = CARDS[set][s.stimulus];
    el.card.dataset.shape = card.shape;
    el.card.dataset.color = card.color;
    el.cue.textContent = messages.cue[s.dimension];
    timer = window.setTimeout(() => {
      state = 'cue';
      setStage('cue');
      timer = window.setTimeout(showCard, TIMING.cueLeadMs);
    }, TIMING.interTrialMs);
  };

  const showCard = () => {
    timer = undefined;
    requestAnimationFrame(() => {
      if (state !== 'cue') return; // 그사이 멈췄다
      setStage('on');
      state = 'stimulus';
      onsetAt = null;
      requestAnimationFrame((shownAt) => {
        if (state !== 'stimulus') return; // 그사이 답했거나 멈췄다
        onsetAt = shownAt;
        timer = window.setTimeout(() => record(null, null, null, null), TIMING.responseWindowMs);
      });
    });
  };

  /** 회차를 기록하고 다음으로 */
  const record = (response: RuleSide | null, rtMs: number | null, inputKind: InputKind | null, inputDetail: string | null) => {
    clearTimer();
    setStage('blank');
    const s = spec();
    const early = response !== null && (rtMs === null || rtMs < TIMING.anticipationMs);
    const outcome: RuleOutcome =
      response === null ? 'miss' : early ? 'early' : response === s.answer ? 'correct' : 'error';
    const trial: RuleTrial = {
      index: trials.length + 1,
      block: block.kind,
      series: block.series,
      dimension: s.dimension,
      stimulus: s.stimulus,
      answer: s.answer,
      outcome,
      response,
      rtMs: rtMs === null ? null : round1(rtMs),
      transition: s.transition,
      pressesBefore,
      otherPresses,
      inputKind,
      inputDetail,
    };
    trials.push(trial);
    blockTrials.push(trial);
    onsetAt = null;
    setProgress();

    const afterTrial = () => (blockTrials.length >= block.trials.length ? endBlock() : beginTrial());
    if (feedbackOn) {
      state = 'feedback';
      setFeedback(
        outcome === 'correct'
          ? messages.correct
          : outcome === 'error'
            ? messages.error(s.dimension, s.answer)
            : outcome === 'miss'
              ? messages.miss
              : messages.early,
      );
      timer = window.setTimeout(afterTrial, TIMING.feedbackMs);
      return;
    }
    afterTrial();
  };

  const endBlock = () => {
    const step = nextStep(block, blockTrials);
    if ('block' in step) {
      block = step.block;
      showIntro();
      return;
    }
    finish(step.end);
  };

  /** start: 안내 중에 시작으로 받을 입력인가 (← → 키, 반응 영역 아무 곳이나 마우스 왼쪽 버튼) */
  const respond = (side: RuleSide | null, start: boolean, inputKind: InputKind, detail: string, at: number) => {
    if (state === 'intro') {
      if (start && performance.now() - introShownAt >= TIMING.introMinMs) beginTrial();
      return;
    }
    if (state === 'blank' || state === 'cue') {
      pressesBefore += 1;
      return;
    }
    if (state !== 'stimulus') return; // 피드백·마지막 문구 중 입력은 무시한다
    if (side === null) {
      otherPresses += 1;
      return;
    }
    // 그림을 켠 프레임이 화면에 나오기 전이면 그림을 보고 누른 것이 아니다 (rt = null → early)
    const rt = onsetAt === null ? null : at - onsetAt;
    record(side, rt, inputKind, detail);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    // 마지막 문구 중에는 이미 기록을 마쳤다. 그만두기로 버리지 않는다
    if (state === 'idle' || state === 'done' || state === 'ending') return;
    state = 'done';
    clearTimer();
    setStage('blank');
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
    const side = sideOfKey(code);
    // 그림이 떠 있는데 답이 아닌 키를 누르면 쓸 수 있는 키를 알려 준다. 답으로 세지 않는 것은 그대로
    if (side === null && state === 'stimulus' && !isModifierKey(event)) keyHint.show(messages.otherKey);
    respond(side, side !== null, 'keyboard', code, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return; // 터치·펜은 세지 않는다
    event.preventDefault();
    // 왼쪽 버튼으로 기준 그림을 누른 것만 답이다. 그림 밖이나 다른 버튼은 다른 입력으로 센다
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-side]') : null;
    const raw = target?.dataset.side;
    const side: RuleSide | null = event.button === 0 && (raw === 'left' || raw === 'right') ? raw : null;
    const detail = `button ${event.button}${raw ? ` · 그림 ${raw}` : ''}`;
    respond(side, event.button === 0, 'mouse', detail, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
  };
  // 측정 중 오른쪽 버튼 메뉴가 화면을 가리지 않게 한다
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

  const finish = (stoppedAt: RuleStoppedAt) => {
    clearTimer();
    setStage('blank');
    const result: RuleSwitchRunResult = {
      trials: [...trials],
      practiceSeries,
      stoppedAt,
      frameIntervalMs: frames.result(),
    };
    detach();
    // 연습을 통과했으면 바로 본측정으로 넘어간다. 그 밖에는 이 테스트가 끝난다
    if (plan === 'practice' && stoppedAt === null) {
      state = 'done';
      callbacks.onFinish(result);
      return;
    }
    state = 'ending';
    setFeedback(messages.end);
    timer = window.setTimeout(() => {
      state = 'done';
      callbacks.onFinish(result);
    }, TIMING.endMs);
  };

  return {
    start() {
      if (state !== 'idle') return;
      attach();
      showIntro();
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      if (state !== 'done' && state !== 'ending') detach();
      state = 'done';
    },
  };
}
