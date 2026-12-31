import type { CorsiTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import {
  blockOfKey,
  makeSequence,
  MAX_LENGTH,
  PRACTICE_LENGTH,
  PRACTICE_TRIALS,
  START_LENGTH,
  TRIALS_PER_LENGTH,
} from './config';
import type { CorsiTiming } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  위치 순서 기억 (Corsi) 측정 엔진 — 블록 하나(연습 또는 본측정)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  다른 테스트 엔진과 같은 원칙을 따른다.
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 블록 켜짐·꺼짐은 requestAnimationFrame 에서 시작 시각 기준 경과 시간으로 정한다
 *    (setTimeout 을 이어 붙이면 순서가 길어질수록 어긋난다)
 *  - 터치·펜은 세지 않는다. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 *
 *  한 회차: "잘 보세요" → 블록이 1초 간격으로 0.5초씩 켜짐 → "순서대로 누르세요" →
 *  길이만큼 누르면 끝. 블록이 켜지는 동안 누른 것은 답으로 세지 않고 횟수만 남긴다.
 *
 *  본측정 진행: 길이 2 부터 길이마다 2회. 둘 중 하나라도 맞히면 한 칸 늘리고,
 *  둘 다 틀리면 끝낸다. 길이 9 를 마치면 끝낸다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface CorsiElements {
  /** 마우스 반응을 받는 영역 */
  arena: HTMLElement;
  /** 칸 번호 순서의 블록 9개. data-state="off|show|tap" */
  blocks: HTMLElement[];
  progress: HTMLElement;
  /** 반응 영역 안의 큰 문구. role="status" */
  feedback: HTMLElement;
}

export interface CorsiMessages {
  progress: (trialNo: number, total: number | null) => string;
  opening: string;
  watch: string;
  go: string;
  /** 연습에서만 */
  correct: string;
  wrong: string;
  /** 칸과 짝지은 키가 아닌 키를 눌렀을 때 잠깐 띄운다 (keyHint.ts) */
  otherKey: string;
}

export type AbortCause = 'user' | 'focusLost';

export interface CorsiRunResult {
  trials: CorsiTrial[];
  endedBy: 'twoFailures' | 'maxLength';
  frameIntervalMs: number | null;
}

export interface CorsiRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'opening' | 'showing' | 'responding' | 'between' | 'done';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);

export function createCorsiRunner(
  el: CorsiElements,
  timing: CorsiTiming,
  practice: boolean,
  messages: CorsiMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: CorsiRunResult) => void },
): CorsiRunner {
  const trials: CorsiTrial[] = [];
  let state: State = 'idle';
  let timer: number | undefined;
  let raf: number | undefined;
  const tapTimers = new Map<number, number>();
  const frames = createFrameSampler();

  // 이번 회차
  let length = practice ? PRACTICE_LENGTH : START_LENGTH;
  let trialInLength = 1;
  let sequence: number[] = [];
  let responses: number[] = [];
  let pressTimes: number[] = [];
  let inputs: string[] = [];
  let pressesDuringShow = 0;
  /** 칸과 짝지은 키가 아닌 키를 누른 횟수 (보조 키 제외) */
  let otherKeys = 0;
  /** "누르세요" 신호가 화면에 나온 시각 */
  let goAt: number | null = null;

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setBlock = (i: number, s: 'off' | 'show' | 'tap') => {
    el.blocks[i].dataset.state = s;
  };
  const clearBlocks = () => {
    tapTimers.forEach((t) => window.clearTimeout(t));
    tapTimers.clear();
    el.blocks.forEach((_, i) => setBlock(i, 'off'));
  };
  const setFeedback = (text: string) => {
    el.feedback.textContent = '';
    if (text) el.feedback.textContent = text;
  };
  const keyHint = createKeyHint(el.feedback);
  const setProgress = () => {
    el.progress.textContent = messages.progress(trials.length + 1, practice ? PRACTICE_TRIALS : null);
  };
  const clearTimers = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
    if (raf !== undefined) cancelAnimationFrame(raf);
    raf = undefined;
  };

  /* ── 회차 진행 ─────────────────────────────────────────────────────────── */

  const beginTrial = () => {
    clearTimers();
    clearBlocks();
    sequence = makeSequence(length);
    responses = [];
    pressTimes = [];
    inputs = [];
    pressesDuringShow = 0;
    otherKeys = 0;
    goAt = null;
    state = 'showing';
    setProgress();
    setFeedback(messages.watch);
    timer = window.setTimeout(present, timing.leadMs);
  };

  /** 블록을 차례로 켠다. 경과 시간으로 어느 블록이 켜져 있어야 하는지 정한다 */
  const present = () => {
    timer = undefined;
    let startAt: number | null = null;
    let lit = -1;
    const endAt = sequence.length * timing.onsetIntervalMs; // 마지막 블록 다음 켜짐 자리에서 신호
    const tick = (now: number) => {
      if (state !== 'showing') return;
      if (startAt === null) startAt = now;
      const elapsed = now - startAt;
      const k = Math.floor(elapsed / timing.onsetIntervalMs);
      const on = k < sequence.length && elapsed - k * timing.onsetIntervalMs < timing.flashMs ? sequence[k] : -1;
      if (on !== lit) {
        if (lit >= 0) setBlock(lit, 'off');
        if (on >= 0) setBlock(on, 'show');
        lit = on;
      }
      if (elapsed >= endAt) {
        raf = undefined;
        startResponding();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const startResponding = () => {
    clearBlocks();
    state = 'responding';
    setFeedback(messages.go);
    // 신호 문구가 화면에 나온 프레임의 다음 프레임을 기준 시각으로
    requestAnimationFrame(() =>
      requestAnimationFrame((shownAt) => {
        if (state === 'responding' && goAt === null) goAt = shownAt;
      }),
    );
  };

  const press = (block: number, detail: string, at: number) => {
    if (state === 'showing') {
      pressesDuringShow += 1;
      return;
    }
    if (state !== 'responding') return;
    responses.push(block);
    pressTimes.push(goAt === null ? 0 : round1(Math.max(0, at - goAt)));
    inputs.push(detail);
    // 누른 블록을 잠깐 밝힌다
    const prev = tapTimers.get(block);
    if (prev !== undefined) window.clearTimeout(prev);
    setBlock(block, 'tap');
    tapTimers.set(
      block,
      window.setTimeout(() => {
        setBlock(block, 'off');
        tapTimers.delete(block);
      }, timing.tapFlashMs),
    );
    if (responses.length >= sequence.length) {
      state = 'between';
      timer = window.setTimeout(endTrial, timing.afterLastTapMs);
    }
  };

  const endTrial = () => {
    timer = undefined;
    clearBlocks();
    let prefix = 0;
    while (prefix < sequence.length && responses[prefix] === sequence[prefix]) prefix += 1;
    const correct = prefix === sequence.length;
    trials.push({
      index: trials.length + 1,
      length,
      trialInLength,
      sequence: [...sequence],
      responses: [...responses],
      correct,
      correctPrefix: prefix,
      pressTimesMs: [...pressTimes],
      pressesDuringShow,
      otherKeys,
      inputs: [...inputs],
    });

    // 다음 회차 정하기
    let endedBy: CorsiRunResult['endedBy'] | null = null;
    if (practice) {
      if (trials.length >= PRACTICE_TRIALS) endedBy = 'maxLength';
    } else if (trialInLength < TRIALS_PER_LENGTH) {
      trialInLength += 1;
    } else {
      const anyCorrect = trials.some((t) => t.length === length && t.correct);
      if (!anyCorrect) endedBy = 'twoFailures';
      else if (length >= MAX_LENGTH) endedBy = 'maxLength';
      else {
        length += 1;
        trialInLength = 1;
      }
    }

    if (endedBy !== null) {
      finish(endedBy);
      return;
    }
    if (practice) {
      setFeedback(correct ? messages.correct : messages.wrong);
      timer = window.setTimeout(beginTrial, timing.feedbackMs);
      return;
    }
    setFeedback('');
    timer = window.setTimeout(beginTrial, timing.gapMs);
  };

  /* ── 그만두기 ──────────────────────────────────────────────────────────── */

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimers();
    clearBlocks();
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
    // 측정 중에는 모든 키의 기본 동작을 막는다. Esc 는 항상 그만두기 — 키보드 함정 방지
    event.preventDefault();
    if (event.repeat) return;
    const code = event.code || event.key;
    const block = blockOfKey(code);
    if (block === null) {
      // 격자와 짝지은 키가 아니면 답으로 세지 않는다. 다만 조용히 무시하지 않고 쓸 수 있는 키를 알려 준다
      if (isModifierKey(event) || (state !== 'showing' && state !== 'responding')) return;
      otherKeys += 1;
      if (state === 'responding') keyHint.show(messages.otherKey);
      return;
    }
    press(block, `keyboard (${code})`, eventTime(event));
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return; // 터치·펜은 세지 않는다
    event.preventDefault();
    const target = (event.target as Element | null)?.closest<HTMLElement>('[data-block]');
    if (!target) return; // 블록 밖 클릭은 무시
    press(Number(target.dataset.block), `mouse (button ${event.button})`, eventTime(event));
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

  const finish = (endedBy: CorsiRunResult['endedBy']) => {
    state = 'done';
    clearTimers();
    clearBlocks();
    detach();
    callbacks.onFinish({ trials: [...trials], endedBy, frameIntervalMs: frames.result() });
  };

  return {
    start() {
      if (state !== 'idle') return;
      clearBlocks();
      setProgress();
      setFeedback(messages.opening);
      attach();
      state = 'opening';
      timer = window.setTimeout(beginTrial, timing.openingMs);
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimers();
      clearBlocks();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}
