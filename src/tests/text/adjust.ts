import type {
  InputKind,
  TextAdjustment,
  TextBackground,
  TextAdjustPartId,
  TextCriterion,
  TextPartResult,
  TextSettingSummary,
} from '../../types/tests';
import type { AbortCause } from '../hearing/input';
import { contrastRange, fromDecilog, michelsonPct, ringGrayFor, toDecilog } from '../seeing/config';
import { round1 } from '../stats';
import {
  BACKGROUND,
  CONTRAST_LOW_EXTRA,
  contrastRatio,
  FONT_FAMILY,
  FONT_WEIGHT,
  NUDGE,
  PHRASES,
  ROUNDS,
  SIZE_RANGE,
  SIZE_TEXT_GRAY,
  SLIDER_STEPS,
  TEXT_PROTOCOL,
  TEXT_TIMING,
} from './config';
import type { RoundSpec } from './config';
import { paintScene } from './scene';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  글자 조절 엔진 — 슬라이더로 글자 크기·진하기를 조절해 "읽히는 지점"을 고른다
 * ─────────────────────────────────────────────────────────────────────────────
 *  빠르기를 재는 테스트가 아니라 시각 정밀도는 필요 없지만, 다른 테스트와 같이 React 바깥에서
 *  DOM 을 직접 다룬다 (슬라이더를 움직일 때마다 다시 그리므로 React 렌더를 거치지 않는다).
 *  슬라이더는 화면의 기본 입력 부품이라 방향키·마우스 모두 그대로 쓴다.
 *
 *  - Esc 는 그만두기. 창·탭을 벗어나도 그만둔다 (다른 테스트와 같은 규칙)
 *  - 슬라이더에서 Enter 를 누르면 "이 크기로 정하기"와 같다
 *  - 슬라이더 양옆 − / + 버튼: 한 번 누르면 한 칸, 꾹 누르면 계속 (NUDGE). 슬라이더를 끌기 어려운
 *    참여자용. 마우스로 누르면 포커스를 슬라이더에 그대로 둔다 (바로 Enter 로 정할 수 있게).
 *    Tab 으로 버튼에 가서 Enter·Space 로 누르는 것도 된다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface AdjustElements {
  arena: HTMLElement;
  canvas: HTMLCanvasElement;
  slider: HTMLInputElement;
  /** 한 칸 작게(흐리게) · 한 칸 크게(진하게) */
  minus: HTMLButtonElement;
  plus: HTMLButtonElement;
  confirm: HTMLButtonElement;
  limit: HTMLButtonElement;
  /** 지금 회차의 기준 ("겨우 읽을 수 있는 가장 작은 크기로 맞추세요") */
  instruction: HTMLElement;
  progress: HTMLElement;
  /** role="status". 회차 사이 문구만 */
  message: HTMLElement;
}

export interface AdjustMessages {
  instruction: (round: RoundSpec, part: TextAdjustPartId) => string;
  /** 기준이나 바탕이 바뀌는 회차 앞에 잠깐 띄우는 문구. 바뀌지 않으면 null */
  change: (round: RoundSpec, previous: RoundSpec | null, part: TextAdjustPartId) => string | null;
  progress: (done: number, total: number) => string;
  /** 슬라이더 값의 읽기 문구 (스크린리더). 숫자 크기는 알리지 않는다 */
  valueText: (step: number) => string;
}

export interface AdjustRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

export const fontSpec = (px: number) => `${FONT_WEIGHT} ${px}px ${FONT_FAMILY}`;

/** 측정용 글꼴을 미리 불러온다. 안내 화면이 뜰 때 부른다 */
export function preloadTextFont(): void {
  void document.fonts?.load(fontSpec(32), '아이템 획득').catch(() => undefined);
}

export function isTextFontLoaded(): boolean {
  try {
    return document.fonts?.check(fontSpec(32), '가') ?? false;
  } catch {
    return false;
  }
}

/* ── 값 계산 ───────────────────────────────────────────────────────────────── */

interface Look {
  fontSizePx: number;
  textGray: number;
}

interface RoundRange {
  /** 슬라이더 칸(0~SLIDER_STEPS) → 글자 모양 */
  look: (step: number) => Look;
  /** 0 = 어려운 끝(작게·흐리게), SLIDER_STEPS = 쉬운 끝 */
  start: number;
}

function measureAt100(phrase: string): number {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return phrase.length * 100;
  ctx.font = fontSpec(100);
  return ctx.measureText(phrase).width;
}

function rangeFor(part: TextAdjustPartId, round: RoundSpec, phrase: string, arenaWidth: number, fixedFontPx: number): RoundRange {
  const start = round.direction === 'fromEasy' ? SLIDER_STEPS : 0;
  const lerp = (lo: number, hi: number, step: number) => lo + ((hi - lo) * step) / SLIDER_STEPS;
  if (part === 'size') {
    // 양 끝을 흔들어 손잡이 위치로 크기를 기억하지 못하게 한다
    const lo = SIZE_RANGE.lowMinPx + Math.random() * (SIZE_RANGE.lowMaxPx - SIZE_RANGE.lowMinPx);
    const fit = ((arenaWidth - 48) / measureAt100(phrase)) * 100;
    const hi = Math.min(SIZE_RANGE.highPx, fit) * (1 - Math.random() * SIZE_RANGE.highJitter);
    return {
      start,
      look: (step) => ({ fontSizePx: round1(Math.exp(lerp(Math.log(lo), Math.log(hi), step))), textGray: SIZE_TEXT_GRAY }),
    };
  }
  const bg = BACKGROUND[round.background];
  const { minPct, maxPct } = contrastRange(bg);
  const lo = toDecilog(minPct) - Math.random() * CONTRAST_LOW_EXTRA;
  const hi = toDecilog(maxPct);
  return {
    start,
    look: (step) => ({ fontSizePx: fixedFontPx, textGray: ringGrayFor(fromDecilog(lerp(lo, hi, step)), bg) }),
  };
}

/* ── 엔진 ─────────────────────────────────────────────────────────────────── */

type State = 'idle' | 'between' | 'adjusting' | 'done';

export function createAdjustRunner(
  part: TextAdjustPartId,
  el: AdjustElements,
  fixedFontPx: number,
  messages: AdjustMessages,
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (adjustments: TextAdjustment[]) => void },
): AdjustRunner {
  const rounds = ROUNDS[part];
  const phrases = PHRASES[part];
  const results: TextAdjustment[] = [];
  let state: State = 'idle';
  let index = 0;
  let range: RoundRange | null = null;
  let startedAt = 0;
  let adjustCount = 0;
  let buttonAdjustCount = 0;
  let lastKind: InputKind | null = null;
  let timer: number | undefined;
  /** − / + 를 꾹 누르고 있는 동안의 반복 타이머 */
  let holdTimer: number | undefined;

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };
  const stopHold = () => {
    if (holdTimer !== undefined) window.clearTimeout(holdTimer);
    holdTimer = undefined;
  };

  const step = () => Number(el.slider.value);

  /** 바탕을 칠하고, look 이 있으면 문장을 가운데에 그린다 */
  const draw = (look: Look | null) => {
    const round = rounds[Math.min(index, rounds.length - 1)];
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(el.arena.clientWidth * dpr));
    const h = Math.max(1, Math.round(el.arena.clientHeight * dpr));
    if (el.canvas.width !== w || el.canvas.height !== h) {
      el.canvas.width = w;
      el.canvas.height = h;
    }
    el.canvas.style.width = `${w / dpr}px`;
    el.canvas.style.height = `${h / dpr}px`;
    const ctx = el.canvas.getContext('2d');
    if (!ctx) return;
    if (round.background === 'scene') paintScene(ctx, w, h, dpr);
    else {
      const g = BACKGROUND[round.background];
      ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
      ctx.fillRect(0, 0, w, h);
    }
    if (look === null) return;
    ctx.font = fontSpec(look.fontSizePx * dpr);
    ctx.fillStyle = `rgb(${look.textGray}, ${look.textGray}, ${look.textGray})`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(phrases[index]);
    const glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    ctx.fillText(phrases[index], w / 2, (h - glyphH) / 2 + m.actualBoundingBoxAscent);
  };

  const update = () => {
    if (state !== 'adjusting' || range === null) return;
    el.slider.setAttribute('aria-valuetext', messages.valueText(step()));
    draw(range.look(step()));
  };

  const beginRound = () => {
    const round = rounds[index];
    range = rangeFor(part, round, phrases[index], el.arena.clientWidth, fixedFontPx);
    el.slider.value = String(range.start);
    el.instruction.textContent = messages.instruction(round, part);
    el.message.textContent = '';
    adjustCount = 0;
    buttonAdjustCount = 0;
    lastKind = null;
    startedAt = performance.now();
    state = 'adjusting';
    update();
    el.slider.focus({ preventScroll: true });
  };

  /** 다음 회차로. 기준·바탕이 바뀌면 그 문구를 잠깐 띄운다 */
  const between = () => {
    state = 'between';
    const round = rounds[index];
    const change = messages.change(round, index === 0 ? null : rounds[index - 1], part);
    // 영역 안 문구 색이 바탕을 따라가게 (밝은 바탕이면 어두운 글자)
    el.arena.dataset.bg = round.background === 'light' ? 'light' : 'dark';
    draw(null);
    el.message.textContent = change ?? '';
    el.progress.textContent = messages.progress(results.length, rounds.length);
    timer = window.setTimeout(beginRound, change ? 1800 : TEXT_TIMING.betweenMs);
  };

  const finishRound = (atLimit: boolean) => {
    if (state !== 'adjusting' || range === null) return;
    stopHold();
    if (atLimit) el.slider.value = String(SLIDER_STEPS);
    const round = rounds[index];
    const bg = BACKGROUND[round.background];
    const chosen = range.look(step());
    const begin = range.look(range.start);
    const gray = chosen.textGray;
    results.push({
      index: results.length + 1,
      criterion: round.criterion,
      direction: round.direction,
      background: round.background,
      phrase: phrases[index],
      startValue: part === 'size' ? begin.fontSizePx : begin.textGray,
      finalValue: part === 'size' ? chosen.fontSizePx : chosen.textGray,
      fontSizePx: chosen.fontSizePx,
      textGray: gray,
      contrastPct: Math.round(michelsonPct(gray, bg) * 100) / 100,
      contrastRatio: Math.round(contrastRatio(gray, bg) * 100) / 100,
      atLimit,
      adjustCount,
      buttonAdjustCount,
      durationMs: Math.round(performance.now() - startedAt),
      inputKind: lastKind,
    });
    index += 1;
    if (index >= rounds.length) {
      finish();
      return;
    }
    between();
  };

  /* ── 입력 ─────────────────────────────────────────────────────────────── */

  const onInput = () => {
    if (state !== 'adjusting') return;
    adjustCount += 1;
    update();
  };
  const onSliderKey = (event: KeyboardEvent) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      finishRound(false);
      return;
    }
    lastKind = 'keyboard';
  };
  const onSliderPointer = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') lastKind = 'mouse';
  };
  /** 한 칸 움직인다. 끝이면 아무 일도 없다 (반복도 멈춘다) */
  const nudge = (delta: 1 | -1, kind: InputKind): boolean => {
    if (state !== 'adjusting') return false;
    const next = Math.min(SLIDER_STEPS, Math.max(0, step() + delta));
    if (next === step()) return false;
    el.slider.value = String(next);
    adjustCount += 1;
    buttonAdjustCount += 1;
    lastKind = kind;
    update();
    return true;
  };
  const hold = (delta: 1 | -1) => {
    stopHold();
    if (!nudge(delta, 'mouse')) return;
    const repeat = () => {
      holdTimer = nudge(delta, 'mouse') ? window.setTimeout(repeat, NUDGE.repeatMs) : undefined;
    };
    holdTimer = window.setTimeout(repeat, NUDGE.holdDelayMs);
  };
  // 마우스: 누르는 순간 한 칸, 누르고 있으면 계속. 포커스는 슬라이더에 둔다 (preventDefault)
  // 터치·펜은 반응으로 세지 않는다 (모든 테스트 공통 규칙)
  const onNudgePointer = (delta: 1 | -1) => (event: PointerEvent) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault();
    hold(delta);
  };
  const onMinusPointer = onNudgePointer(-1);
  const onPlusPointer = onNudgePointer(1);
  // 키보드(Enter·Space)로 누른 클릭만 여기서 (detail 0). 마우스 클릭은 pointerdown 에서 이미 셌다
  const onNudgeClick = (delta: 1 | -1) => (event: MouseEvent) => {
    if (event.detail === 0) nudge(delta, 'keyboard');
  };
  const onMinusClick = onNudgeClick(-1);
  const onPlusClick = onNudgeClick(1);
  const onConfirm = () => finishRound(false);
  const onLimit = () => finishRound(true);
  const onWindowKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
    }
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  const attach = () => {
    el.minus.addEventListener('pointerdown', onMinusPointer);
    el.plus.addEventListener('pointerdown', onPlusPointer);
    el.minus.addEventListener('click', onMinusClick);
    el.plus.addEventListener('click', onPlusClick);
    // 손을 떼거나 버튼 밖으로 나가면 멈춘다 (버튼 밖에서 떼도 멈추게 창에서 듣는다)
    window.addEventListener('pointerup', stopHold);
    window.addEventListener('pointercancel', stopHold);
    el.minus.addEventListener('pointerleave', stopHold);
    el.plus.addEventListener('pointerleave', stopHold);
    el.slider.addEventListener('input', onInput);
    el.slider.addEventListener('keydown', onSliderKey);
    el.slider.addEventListener('pointerdown', onSliderPointer);
    el.confirm.addEventListener('click', onConfirm);
    el.limit.addEventListener('click', onLimit);
    window.addEventListener('keydown', onWindowKey, true);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
  };
  const detach = () => {
    stopHold();
    el.minus.removeEventListener('pointerdown', onMinusPointer);
    el.plus.removeEventListener('pointerdown', onPlusPointer);
    el.minus.removeEventListener('click', onMinusClick);
    el.plus.removeEventListener('click', onPlusClick);
    window.removeEventListener('pointerup', stopHold);
    window.removeEventListener('pointercancel', stopHold);
    el.minus.removeEventListener('pointerleave', stopHold);
    el.plus.removeEventListener('pointerleave', stopHold);
    el.slider.removeEventListener('input', onInput);
    el.slider.removeEventListener('keydown', onSliderKey);
    el.slider.removeEventListener('pointerdown', onSliderPointer);
    el.confirm.removeEventListener('click', onConfirm);
    el.limit.removeEventListener('click', onLimit);
    window.removeEventListener('keydown', onWindowKey, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('blur', onBlur);
  };

  const abort = (cause: AbortCause) => {
    if (state === 'idle' || state === 'done') return;
    state = 'done';
    clearTimer();
    detach();
    callbacks.onAbort(cause);
  };

  const finish = () => {
    state = 'done';
    clearTimer();
    detach();
    callbacks.onFinish([...results]);
  };

  return {
    start() {
      if (state !== 'idle') return;
      el.slider.min = '0';
      el.slider.max = String(SLIDER_STEPS);
      el.slider.step = '1';
      attach();
      between();
    },
    abort() {
      abort('user');
    },
    destroy() {
      clearTimer();
      stopHold();
      if (state !== 'done') detach();
      state = 'done';
    },
  };
}

/* ── 결과 ──────────────────────────────────────────────────────────────────── */

const geoMean = (values: number[]) => Math.exp(values.reduce((s, v) => s + Math.log(v), 0) / values.length);

function summarize(part: TextAdjustPartId, items: TextAdjustment[], background: TextBackground): TextSettingSummary {
  if (items.length === 0) return { value: null, contrastRatio: null, atLimit: false };
  const atLimit = items.some((a) => a.atLimit);
  if (part === 'size') return { value: round1(geoMean(items.map((a) => a.fontSizePx))), contrastRatio: null, atLimit };
  const pct = geoMean(items.map((a) => Math.max(a.contrastPct, 0.01)));
  const bg = BACKGROUND[background];
  return {
    value: Math.round(pct * 100) / 100,
    contrastRatio: Math.round(contrastRatio(ringGrayFor(pct, bg), bg) * 100) / 100,
    atLimit,
  };
}

export function buildTextPartResult(
  part: TextAdjustPartId,
  adjustments: TextAdjustment[],
  fixed: { px: number; source: 'default' | 'fromSize' },
  frameEnv: { fontLoaded: boolean },
): TextPartResult {
  const bySetting: TextPartResult['bySetting'] = {};
  if (part === 'size') {
    for (const c of ['minimum', 'comfortable'] as TextCriterion[]) {
      bySetting[c] = summarize(part, adjustments.filter((a) => a.criterion === c), 'dark');
    }
  } else {
    for (const b of ['dark', 'light', 'scene'] as TextBackground[]) {
      bySetting[b] = summarize(part, adjustments.filter((a) => a.background === b), b);
    }
  }
  return {
    protocol: TEXT_PROTOCOL,
    part,
    fontWeight: FONT_WEIGHT,
    fixedFontSizePx: part === 'contrast' ? fixed.px : null,
    fixedFontSizeSource: part === 'contrast' ? fixed.source : null,
    adjustments,
    bySetting,
    fontLoaded: frameEnv.fontLoaded,
    environment: {
      frameIntervalMs: null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
