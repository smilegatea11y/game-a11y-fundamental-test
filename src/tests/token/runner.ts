import { TOKEN_ITEMS, TOKEN_PRACTICE, TOKENS } from '../../data/tokenItems';
import type { Token, TokenItem, TokenPartNo } from '../../data/tokenItems';
import type { InputKind, TokenAttempt, TokenTrial } from '../../types/tests';
import { round1 } from '../stats';
import { createKeyHint, isModifierKey } from '../keyHint';
import { createFrameSampler, eventTime } from '../timing';
import { DISCONTINUE_AFTER, isCorrect, moveCursor, retryAllowed, TIMING, visibleTokens } from './config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  지시 따르기 측정 엔진 — 연습(2문항) 또는 본측정 전체(1~6부분)를 진행한다
 * ─────────────────────────────────────────────────────────────────────────────
 *  - React 바깥에서 DOM 을 직접 바꾸고, 측정 중에는 React state 를 바꾸지 않는다
 *  - 지시 표시 시각 = 화면을 바꾼 프레임의 다음 requestAnimationFrame 시각, 입력 시각 = timeStamp
 *  - 화면에는 한 번에 문구 하나·할 일 하나만 둔다 (2026-12-29 다시 설계)
 *    card    — 영역 한가운데 안내 문구 + 버튼 하나 (시작 · 다시 보기 · 연습 결과 · 부분 바뀜).
 *              참여자가 넘길 때까지 그대로 둔다
 *    reading — 영역 한가운데 지시 + "다 읽었어요". 판은 숨긴다 (읽는 중에 조각부터 누르려 한다)
 *    acting  — 판 + 위 띠의 안내 + 아래 "다 했어요"
 *    blank   — 본측정 문항 사이의 빈 화면
 *    단계는 arena 의 data-step 하나로 바꾸고, 무엇을 보일지는 CSS 가 정한다
 *  - 넘기기: Space·Enter 또는 버튼 클릭. 조각: 마우스, 또는 화살표 + Space. 다 했어요: Enter 또는 클릭
 *  - 누른 조각을 한 번 더 누르면 취소된다
 *  - 제한 시간이 없다. 터치·펜은 세지 않는다. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface TokenElements {
  arena: HTMLElement;
  /** 안내 문구. role="status" — 카드 단계에서만 채운다 */
  message: HTMLElement;
  /** 지시 글 (측정 자극) */
  text: HTMLElement;
  /** 카드의 버튼 하나. 글자를 엔진이 바꾼다 */
  cardButton: HTMLElement;
  /** 조각 판. data-state="shown|hidden" */
  board: HTMLElement;
  /** 조각 20개. data-token="조각 id" */
  tokens: HTMLElement[];
  progress: HTMLElement;
  /** 누르는 단계 위 띠의 안내 ("지시대로 조각을 누르세요"). 쓸 수 없는 키 안내를 잠깐 여기에 띄운다 */
  hint: HTMLElement;
}

export interface TokenMessages {
  /** 지금 몇 번째 문항인지 (1부터) */
  progress: (practice: boolean, current: number, total: number) => string;
  /** 부분이 시작될 때의 안내 (연습은 처음 한 번) */
  intro: (part: TokenPartNo | 'practice', total: number) => string;
  retry: string;
  /** 연습에서만 */
  correct: string;
  practiceMoveOn: string;
  buttons: { start: string; continue: string; retry: string; read: string };
  /** 지금 쓸 수 없는 키를 눌렀을 때 잠깐 (keyHint.ts). 카드 단계 · 누르는 단계 */
  otherKey: { card: string; acting: string };
}

export type AbortCause = 'user' | 'focusLost';

export interface TokenRunResult {
  trials: TokenTrial[];
  discontinued: boolean;
  frameIntervalMs: number | null;
}

export interface TokenRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'card' | 'gap' | 'reading' | 'acting' | 'blank' | 'done';
type Step = 'blank' | 'card' | 'reading' | 'acting';

const NAV_MOUSE_BUTTONS = new Set([3, 4]);
const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const byId = new Map(TOKENS.map((t) => [t.id, t]));

export function createTokenRunner(
  el: TokenElements,
  practice: boolean,
  messages: TokenMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (result: TokenRunResult) => void },
): TokenRunner {
  const items: readonly TokenItem[] = practice ? TOKEN_PRACTICE : TOKEN_ITEMS;
  const trials: TokenTrial[] = [];
  const frames = createFrameSampler();
  const tokenEl = new Map(el.tokens.map((node) => [node.dataset.token ?? '', node]));

  let state: State = 'idle';
  let itemIndex = 0;
  let timer: number | undefined;
  /** 카드를 띄운 시각과, 넘기면 할 일 */
  let cardShownAt = 0;
  let cardNext: (() => void) | null = null;
  /** 키보드를 한 번이라도 쓰면 커서를 보여 준다 */
  const cardHint = createKeyHint(el.message);
  const actHint = createKeyHint(el.hint);
  let keyboardUsed = false;
  let cursor: Token | null = null;

  // 이번 문항
  let attempts: TokenAttempt[] = [];
  let visible: Token[] = [];
  // 이번 시도
  let selected: Token[] = [];
  let textOnset: number | null = null;
  let actOnset: number | null = null;
  let readMs: number | null = null;
  let firstSelectMs: number | null = null;
  let cancels = 0;
  let inputKinds = new Set<InputKind>();

  const item = () => items[itemIndex];
  const partOf = (i: TokenItem): TokenPartNo | 'practice' => (practice ? 'practice' : i.part);

  /* ── 화면 조작 (DOM 직접) ───────────────────────────────────────────────── */

  const setProgress = () => {
    el.progress.textContent = messages.progress(practice, itemIndex + 1, items.length);
  };
  const setStep = (step: Step) => {
    el.arena.dataset.step = step;
    if (step !== 'card') el.message.textContent = '';
  };
  const setBoard = (shown: boolean) => {
    el.board.dataset.state = shown ? 'shown' : 'hidden';
  };
  const showBoard = (tokens: readonly Token[]) => {
    el.tokens.forEach((node) => {
      const t = byId.get(node.dataset.token ?? '');
      node.dataset.hidden = t && tokens.includes(t) ? 'false' : 'true';
      node.dataset.selected = 'false';
    });
  };
  const paintSelection = () => {
    el.tokens.forEach((node) => {
      const t = byId.get(node.dataset.token ?? '');
      node.dataset.selected = t && selected.includes(t) ? 'true' : 'false';
    });
  };
  const paintCursor = () => {
    const show = keyboardUsed && state === 'acting' && cursor !== null;
    el.tokens.forEach((node) => {
      node.dataset.cursor = show && node.dataset.token === cursor?.id ? 'true' : 'false';
    });
  };
  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /* ── 진행 ──────────────────────────────────────────────────────────────── */

  /** 안내 카드: 문구 하나 + 버튼 하나. 넘기면 then() */
  const showCard = (text: string, button: string, then: () => void) => {
    clearTimer();
    state = 'card';
    setBoard(false);
    setStep('card');
    paintCursor();
    el.cardButton.textContent = button;
    el.message.textContent = text; // 카드가 보인 뒤에 채워야 화면 낭독기가 읽는다
    cardShownAt = performance.now();
    cardNext = then;
  };

  const advanceCard = () => {
    if (state !== 'card' || cardNext === null) return;
    if (performance.now() - cardShownAt < TIMING.cardMinMs) return;
    const then = cardNext;
    cardNext = null;
    then();
  };

  /** 부분이 바뀌는 문항이면 안내 카드부터, 아니면 바로 지시 */
  const beginItem = () => {
    const current = item();
    const prev = itemIndex > 0 ? items[itemIndex - 1] : null;
    attempts = [];
    visible = visibleTokens(partOf(current));
    showBoard(visible);
    setProgress();
    if (prev === null || (!practice && prev.part !== current.part)) {
      const first = prev === null;
      showCard(messages.intro(partOf(current), items.length), first ? messages.buttons.start : messages.buttons.continue, showText);
      return;
    }
    showText();
  };

  const showText = () => {
    clearTimer();
    state = 'gap';
    setStep('blank');
    setBoard(false);
    selected = [];
    paintSelection();
    paintCursor();
    textOnset = null;
    actOnset = null;
    readMs = null;
    firstSelectMs = null;
    cancels = 0;
    inputKinds = new Set();
    el.text.textContent = item().text;
    requestAnimationFrame(() => {
      if (state !== 'gap') return;
      el.cardButton.textContent = messages.buttons.read;
      setStep('reading');
      state = 'reading';
      requestAnimationFrame((shownAt) => {
        if (state === 'reading') textOnset = shownAt;
      });
    });
  };

  const startActing = (at: number) => {
    if (textOnset === null) return; // 지시가 화면에 나오기 전 입력
    readMs = at - textOnset;
    state = 'acting';
    setStep('acting');
    setBoard(true);
    if (cursor !== null && !visible.includes(cursor)) cursor = null;
    paintCursor();
    requestAnimationFrame((shownAt) => {
      if (state === 'acting') actOnset = shownAt;
    });
  };

  const toggle = (token: Token, kind: InputKind, at: number) => {
    if (state !== 'acting' || !visible.includes(token)) return;
    inputKinds.add(kind);
    const i = selected.indexOf(token);
    if (i >= 0) {
      selected.splice(i, 1);
      cancels += 1;
    } else {
      selected.push(token);
      if (firstSelectMs === null && actOnset !== null) firstSelectMs = Math.max(0, at - actOnset);
    }
    paintSelection();
  };

  const finishAttempt = (kind: InputKind, at: number) => {
    if (actOnset === null) return; // 지시가 사라지기 전 입력
    inputKinds.add(kind);
    const current = item();
    const correct = isCorrect(current.answer, selected, visible);
    attempts.push({
      selected: selected.map((t) => t.id),
      correct,
      readMs: readMs === null ? null : round1(readMs),
      firstSelectMs: firstSelectMs === null ? null : round1(firstSelectMs),
      actMs: round1(at - actOnset),
      cancels,
      inputKinds: [...inputKinds],
    });
    selected = [];
    paintSelection();
    state = 'blank';
    setStep('blank');
    setBoard(false);
    paintCursor();

    const canRetry = practice || retryAllowed(current.part);
    if (!correct && attempts.length === 1 && canRetry) {
      showCard(messages.retry, messages.buttons.retry, showText);
      return;
    }

    const score = attempts[0].correct ? 1 : correct ? 0.5 : 0;
    trials.push({ index: trials.length + 1, part: current.part, itemNo: current.no, score, attempts });
    itemIndex += 1;

    if (practice) {
      showCard(correct ? messages.correct : messages.practiceMoveOn, messages.buttons.continue, next);
      return;
    }
    if (shouldDiscontinue()) {
      finish(true);
      return;
    }
    timer = window.setTimeout(next, TIMING.interTrialMs);
  };

  /** 1~5부분에서 마지막 다섯 문항이 모두 0점인가 */
  const shouldDiscontinue = () => {
    const early = trials.filter((t) => retryAllowed(t.part));
    if (early.length < DISCONTINUE_AFTER || trials[trials.length - 1].part === 6) return false;
    return early.slice(-DISCONTINUE_AFTER).every((t) => t.score === 0);
  };

  const next = () => {
    timer = undefined;
    if (itemIndex < items.length) {
      beginItem();
      return;
    }
    finish(false);
  };

  /* ── 그만두기·끝 ───────────────────────────────────────────────────────── */

  const reset = () => {
    clearTimer();
    cardNext = null;
    setStep('blank');
    setBoard(false);
    selected = [];
    paintSelection();
  };

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    reset();
    paintCursor();
    detach();
    callbacks.onAbort(cause);
  };

  const finish = (discontinued: boolean) => {
    state = 'done';
    reset();
    paintCursor();
    detach();
    callbacks.onFinish({ trials: [...trials], discontinued, frameIntervalMs: frames.result() });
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
    const code = event.code || event.key;
    const enter = code === 'Enter' || code === 'NumpadEnter';
    const space = code === 'Space';
    // 지금 쓸 수 없는 키 — 조용히 무시하지 않고 쓸 수 있는 키를 알려 준다 (지시 글을 읽는 동안은 띄우지 않는다)
    if (!event.repeat && !isModifierKey(event)) {
      if (state === 'card' && !enter && !space) cardHint.show(messages.otherKey.card);
      else if (state === 'acting' && !enter && !space && !ARROWS.has(event.key)) actHint.show(messages.otherKey.acting);
    }
    if (ARROWS.has(event.key)) {
      if (state !== 'acting') return;
      keyboardUsed = true;
      cursor = moveCursor(cursor, event.key, visible);
      paintCursor();
      return;
    }
    if (event.repeat) return;
    const at = eventTime(event);
    if (state === 'card') {
      if (enter || space) advanceCard();
      return;
    }
    if (state === 'reading') {
      if (enter || space) startActing(at);
      return;
    }
    if (state !== 'acting') return;
    if (space) {
      keyboardUsed = true;
      if (cursor === null) {
        cursor = visible[0] ?? null; // 커서가 아직 없으면 먼저 보여 주기만 한다
        paintCursor();
        return;
      }
      toggle(cursor, 'keyboard', at);
      return;
    }
    if (enter) finishAttempt('keyboard', at);
  };

  const onPointerDown = (event: PointerEvent) => {
    if (state === 'idle' || state === 'done') return;
    if (event.pointerType !== 'mouse') return; // 터치·펜은 세지 않는다
    event.preventDefault();
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    const at = eventTime(event);
    const tokenNode = target?.closest<HTMLElement>('[data-token]');
    const token = tokenNode && tokenNode.dataset.hidden !== 'true' ? byId.get(tokenNode.dataset.token ?? '') : undefined;
    if (token) {
      toggle(token, 'mouse', at);
      return;
    }
    const action = target?.closest<HTMLElement>('[data-action]')?.dataset.action;
    if (action === 'card') {
      if (state === 'card') advanceCard();
      else if (state === 'reading') startActing(at);
    } else if (action === 'finish' && state === 'acting') {
      finishAttempt('mouse', at);
    }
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
    cardHint.dispose();
    actHint.dispose();
  };

  return {
    start() {
      if (state !== 'idle') return;
      tokenEl.forEach((node) => (node.dataset.cursor = 'false'));
      attach();
      beginItem();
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
