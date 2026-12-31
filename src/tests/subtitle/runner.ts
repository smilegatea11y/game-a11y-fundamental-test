import type { SubtitleSet } from '../../data/subtitleItems';
import type { InputKind, SubtitleChoice, SubtitlePart, SubtitleTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { charCountOf, makePart, PART_ORDER, positionOfKey, shuffle, TIMING } from './config';
import type { SubtitleList, SubtitleTrialSpec } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  자막 읽기 측정 엔진 — 연습 한 문항, 또는 본측정 전체(1부 낱말 → 2부 문장)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 글·질문 표시 시각 = 화면을 바꾼 프레임의 다음 requestAnimationFrame 시각, 입력 시각 = timeStamp
 *  - 한 회차: 글 → "다 읽었어요"(Space·Enter 또는 마우스) → 글이 사라지고 질문 → 1~4 로 답
 *  - 부분마다 안내 문구를 띄우고, Space·Enter 나 반응 영역 아무 곳을 누르면 시작한다
 *  - 제한 시간이 없다. 터치·펜은 세지 않는다. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface SubtitleElements {
  arena: HTMLElement;
  /** 글·질문을 담는 자리. data-state="blank|reading|question" */
  stage: HTMLElement;
  text: HTMLElement;
  question: HTMLElement;
  /** 선택지 네 개. data-position="1~4" 순서대로. 글자는 안의 [data-label] 에 넣는다 */
  options: HTMLElement[];
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface SubtitleMessages {
  progress: (part: SubtitlePart | 'practice', done: number, total: number) => string;
  intro: (part: SubtitlePart | 'practice') => string;
  unsure: string;
  /** 연습에서만 */
  correct: string;
  answer: (correct: string) => string;
  /** 지금 쓸 수 없는 키를 눌렀을 때 잠깐 (keyHint.ts). 글을 읽는 중 · 질문에 답하는 중 */
  otherKey: { reading: string; question: string };
}

export type AbortCause = 'user' | 'focusLost';

export interface SubtitleRunResult {
  trials: SubtitleTrial[];
  frameIntervalMs: number | null;
}

export interface SubtitleRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'intro' | 'gap' | 'reading' | 'question' | 'feedback' | 'done';
type Block = { part: SubtitlePart | 'practice'; specs: SubtitleTrialSpec[] };

const NAV_MOUSE_BUTTONS = new Set([3, 4]);

/** 연습도 정답 자리를 섞는다 — 늘 1번이면 "1번이 정답"으로 익힐 수 있다 */
const practiceSpec = (set: SubtitleSet): SubtitleTrialSpec => {
  const p = set.practice;
  const options = shuffle([p.correct, ...p.wrong], Math.random);
  return {
    item: {
      id: `${set.id}-practice`,
      part: 'words',
      plain: p.text,
      hard: p.text,
      question: p.question,
      correct: p.correct,
      wrong: p.wrong,
    },
    version: 'plain',
    text: p.text,
    options,
    correctPosition: 1 + options.indexOf(p.correct),
  };
};

export function createSubtitleRunner(
  el: SubtitleElements,
  plan: { kind: 'practice'; set: SubtitleSet } | { kind: 'main'; set: SubtitleSet; list: SubtitleList },
  messages: SubtitleMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: SubtitleRunResult) => void },
): SubtitleRunner {
  const isPractice = plan.kind === 'practice';
  const blocks: Block[] =
    plan.kind === 'practice'
      ? [{ part: 'practice', specs: [practiceSpec(plan.set)] }]
      : PART_ORDER.map((part) => ({ part, specs: makePart(plan.set, part, plan.list) }));
  const trials: SubtitleTrial[] = [];
  const frames = createFrameSampler();

  let state: State = 'idle';
  let blockIndex = 0;
  let trialIndex = 0;
  let timer: number | undefined;
  let introShownAt = 0;
  let textOnset: number | null = null;
  let questionOnset: number | null = null;
  let readMs: number | null = null;

  const block = () => blocks[blockIndex];
  const spec = () => block().specs[trialIndex];

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setStage = (s: 'blank' | 'reading' | 'question') => {
    el.stage.dataset.state = s;
  };
  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  /** 이번 회차에서 지금 쓸 수 없는 키를 누른 횟수 (보조 키 제외) */
  let otherKeys = 0;
  const setProgress = () => {
    el.progress.textContent = messages.progress(block().part, trialIndex, block().specs.length);
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 진행 ──────────────────────────────────────────────────────────────── */

  const showIntro = () => {
    clearTimer();
    state = 'intro';
    setStage('blank');
    trialIndex = 0;
    setProgress();
    setFeedback(messages.intro(block().part));
    introShownAt = performance.now();
  };

  /** 글과 질문은 숨긴 상태에서 미리 채워 둔다. 켜는 순간에는 상태 하나만 바꾼다 */
  const fill = (s: SubtitleTrialSpec) => {
    el.text.textContent = s.text;
    el.question.textContent = s.item.question;
    el.options.forEach((option, i) => {
      const label = option.querySelector<HTMLElement>('[data-label]') ?? option;
      label.textContent = i < 3 ? s.options[i] : messages.unsure;
    });
  };

  const showText = () => {
    clearTimer();
    state = 'gap';
    setFeedback('');
    setStage('blank');
    fill(spec());
    textOnset = null;
    questionOnset = null;
    readMs = null;
    otherKeys = 0;
    requestAnimationFrame(() => {
      if (state !== 'gap') return;
      setStage('reading');
      state = 'reading';
      requestAnimationFrame((shownAt) => {
        if (state === 'reading') textOnset = shownAt;
      });
    });
  };

  const showQuestion = (at: number) => {
    if (textOnset === null) return; // 글이 화면에 나오기 전 입력
    readMs = at - textOnset;
    state = 'question';
    setStage('question');
    requestAnimationFrame((shownAt) => {
      if (state === 'question') questionOnset = shownAt;
    });
  };

  const answer = (position: number, inputKind: InputKind, detail: string, at: number) => {
    if (questionOnset === null) return; // 질문이 화면에 나오기 전 입력
    const s = spec();
    const choice: SubtitleChoice = position === 4 ? 'unsure' : position === s.correctPosition ? 'correct' : 'wrong';
    const trial: SubtitleTrial = {
      index: trials.length + 1,
      part: s.item.part,
      itemId: s.item.id,
      version: s.version,
      charCount: charCountOf(s.text),
      readMs: readMs === null ? null : round1(readMs),
      answerMs: round1(at - questionOnset),
      choice,
      chosenPosition: position,
      correctPosition: s.correctPosition,
      inputKind,
      inputDetail: detail,
      otherKeys,
    };
    trials.push(trial);
    trialIndex += 1;
    setStage('blank');
    setProgress();

    if (isPractice) {
      state = 'feedback';
      setFeedback(choice === 'correct' ? messages.correct : messages.answer(s.item.correct));
      timer = window.setTimeout(next, TIMING.feedbackMs);
      return;
    }
    state = 'gap';
    timer = window.setTimeout(next, TIMING.interTrialMs);
  };

  const next = () => {
    timer = undefined;
    if (trialIndex < block().specs.length) {
      showText();
      return;
    }
    if (blockIndex + 1 < blocks.length) {
      blockIndex += 1;
      showIntro();
      return;
    }
    finish();
  };

  /** 입력 하나. position: 선택지 자리(1~4) · done: "다 읽었어요" · start: 안내 중 시작 입력 */
  const respond = (
    input: { position: number | null; done: boolean; start: boolean },
    inputKind: InputKind,
    detail: string,
    at: number,
  ) => {
    if (state === 'intro') {
      if (input.start && performance.now() - introShownAt >= TIMING.introMinMs) showText();
      return;
    }
    if (state === 'reading' && input.done) {
      showQuestion(at);
      return;
    }
    if (state === 'question' && input.position !== null) answer(input.position, inputKind, detail, at);
  };

  /* ── 그만두기·끝 ───────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    setStage('blank');
    detach();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    setStage('blank');
    detach();
    callbacks.onFinish({ trials: [...trials], frameIntervalMs: frames.result() });
  };

  /* ── 입력 수신 ─────────────────────────────────────────────────────────── */

  const onKeyDown = (event: KeyboardEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    event.preventDefault();
    if (event.repeat) return;
    const code = event.code || event.key;
    const confirm = code === 'Space' || code === 'Enter' || code === 'NumpadEnter';
    // 지금 쓸 수 없는 키 — 답으로 세지 않지만 조용히 무시하지 않고 쓸 수 있는 키를 알려 준다
    if (!isModifierKey(event)) {
      if (state === 'reading' && !confirm) {
        otherKeys += 1;
        keyHint.show(messages.otherKey.reading);
      } else if (state === 'question' && positionOfKey(code) === null) {
        otherKeys += 1;
        keyHint.show(messages.otherKey.question);
      }
    }
    respond({ position: positionOfKey(code), done: confirm, start: confirm }, 'keyboard', code, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return;
    event.preventDefault();
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    const option = target?.closest<HTMLElement>('[data-position]');
    const done = target?.closest<HTMLElement>('[data-action="done"]') != null;
    const position = option ? Number(option.dataset.position) : null;
    const detail = option ? `선택지 ${position}` : done ? '다 읽었어요' : '영역';
    respond({ position, done, start: true }, 'mouse', detail, eventTime(event));
  };

  const onMouseButton = (event: MouseEvent) => {
    if (NAV_MOUSE_BUTTONS.has(event.button)) event.preventDefault();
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
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
