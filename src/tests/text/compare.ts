import type { InputKind, StyleSizeTier, TextStyle, TextStyleResult, TextStyleTally, TextStyleTrial } from '../../types/tests';
import type { AbortCause } from '../hearing/input';
import { fontSpec } from './adjust';
import { BACKGROUND, FONT_WEIGHT, PHRASES, STYLE_LOOK, STYLE_PLAN, TEXT_PROTOCOL, TEXT_STYLES, TEXT_TIMING } from './config';
import { paintScene } from './scene';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  표시 방식 고르기 엔진 — 같은 크기의 글자를 두 방식으로 나란히, 더 잘 읽히는 쪽 고르기
 * ─────────────────────────────────────────────────────────────────────────────
 *  영역을 왼쪽·오른쪽 반으로 나눠 **똑같은 게임 장면**을 깔고, 같은 문장을 두 방식으로 그린다.
 *  글자 크기는 두 쪽이 같다 (반쪽 너비에 안 들어가면 함께 줄인다). 크기는 회차마다 두 가지 중 하나
 *  (겨우 읽히는 크기 그대로 · 그 1.5배, STYLE_PLAN).
 *
 *  입력: ← 왼쪽 / → 오른쪽 / ↓ 비슷해요, 또는 아래 세 버튼. Esc 는 그만두기, 창·탭을 벗어나도 그만둔다.
 *  제한 시간 없음. 맞고 틀림이 없으니 고른 뒤 알려 주는 것도 없다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface StyleElements {
  arena: HTMLElement;
  canvas: HTMLCanvasElement;
  left: HTMLButtonElement;
  same: HTMLButtonElement;
  right: HTMLButtonElement;
  /** 회차마다 포커스를 둘 곳 (측정 구역의 보이지 않는 제목). 버튼에 두면 Enter 가 엉뚱한 답이 된다 */
  focusTarget: HTMLElement;
  progress: HTMLElement;
}

export interface StyleRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

type State = 'idle' | 'between' | 'choosing' | 'done';
type Choice = TextStyleTrial['choice'];

const KEY_TO_CHOICE: Record<string, Choice> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowDown: 'same' };

/** 한 방식으로 문장을 (cx, cy) 가운데에 그린다. px 는 캔버스 픽셀 */
function drawStyled(ctx: CanvasRenderingContext2D, style: TextStyle, phrase: string, cx: number, cy: number, px: number, dpr: number) {
  ctx.font = fontSpec(px);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const m = ctx.measureText(phrase);
  const glyphH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  const baseline = cy - glyphH / 2 + m.actualBoundingBoxAscent;
  const white = `rgb(${STYLE_LOOK.textGray}, ${STYLE_LOOK.textGray}, ${STYLE_LOOK.textGray})`;

  if (style === 'plate') {
    const padX = STYLE_LOOK.platePadEm.x * px;
    const padY = STYLE_LOOK.platePadEm.y * px;
    ctx.fillStyle = `rgba(0, 0, 0, ${STYLE_LOOK.plateAlpha})`;
    ctx.fillRect(cx - m.width / 2 - padX, cy - glyphH / 2 - padY, m.width + 2 * padX, glyphH + 2 * padY);
  }
  if (style === 'outline') {
    const g = STYLE_LOOK.outlineGray;
    ctx.strokeStyle = `rgb(${g}, ${g}, ${g})`;
    ctx.lineJoin = 'round';
    // 선은 글자 윤곽 양쪽으로 걸치므로 바깥으로 보이는 두께는 이 값의 절반
    ctx.lineWidth = Math.max(STYLE_LOOK.outlineMinPx * dpr, STYLE_LOOK.outlineEm * px);
    ctx.strokeText(phrase, cx, baseline);
  }
  ctx.fillStyle = style === 'yellow' ? STYLE_LOOK.yellow : white;
  ctx.fillText(phrase, cx, baseline);
}

export function createStyleRunner(
  el: StyleElements,
  targetFontPx: Record<StyleSizeTier, number>,
  messages: { progress: (done: number, total: number) => string },
  callbacks: { onAbort: (cause: AbortCause) => void; onFinish: (trials: TextStyleTrial[]) => void },
): StyleRunner {
  const phrases = PHRASES.style;
  const trials: TextStyleTrial[] = [];
  let state: State = 'idle';
  let index = 0;
  let startedAt = 0;
  let drawnFontPx = 0;
  let timer: number | undefined;
  let half: HTMLCanvasElement | null = null;

  const clearTimer = () => {
    if (timer !== undefined) window.clearTimeout(timer);
    timer = undefined;
  };

  /** 두 쪽에 같은 장면을 깔고, withText 면 이번 쌍을 그린다 */
  const draw = (withText: boolean) => {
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
    const gap = Math.round(STYLE_LOOK.gapPx * dpr);
    const halfW = Math.floor((w - gap) / 2);
    if (half === null || half.width !== halfW || half.height !== h) {
      half = document.createElement('canvas');
      half.width = halfW;
      half.height = h;
      const hctx = half.getContext('2d');
      if (hctx) paintScene(hctx, halfW, h, dpr);
    }
    const g = BACKGROUND.dark;
    ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(half, 0, 0);
    ctx.drawImage(half, w - halfW, 0);
    if (!withText) return;

    const { left: leftStyle, right: rightStyle, tier } = STYLE_PLAN[index];
    const phrase = phrases[index];
    // 두 쪽 같은 크기. 반쪽 너비(판 여백 포함)에 안 들어가면 함께 줄인다
    ctx.font = fontSpec(100);
    const widthPer100 = ctx.measureText(phrase).width / 100;
    const fitCss = (halfW / dpr - 24) / (widthPer100 + 2 * STYLE_LOOK.platePadEm.x);
    drawnFontPx = Math.round(Math.min(targetFontPx[tier], fitCss) * 10) / 10;
    const px = drawnFontPx * dpr;
    drawStyled(ctx, leftStyle, phrase, halfW / 2, h / 2, px, dpr);
    drawStyled(ctx, rightStyle, phrase, w - halfW / 2, h / 2, px, dpr);
  };

  const show = () => {
    state = 'choosing';
    draw(true);
    startedAt = performance.now();
    el.focusTarget.focus({ preventScroll: true });
  };

  const between = () => {
    state = 'between';
    draw(false);
    el.progress.textContent = messages.progress(trials.length, STYLE_PLAN.length);
    timer = window.setTimeout(show, TEXT_TIMING.betweenMs);
  };

  const choose = (choice: Choice, kind: InputKind) => {
    if (state !== 'choosing') return;
    const { left, right, tier } = STYLE_PLAN[index];
    trials.push({
      index: trials.length + 1,
      phrase: phrases[index],
      left,
      right,
      choice,
      chosen: choice === 'left' ? left : choice === 'right' ? right : null,
      sizeTier: tier,
      fontSizePx: drawnFontPx,
      durationMs: Math.round(performance.now() - startedAt),
      inputKind: kind,
    });
    index += 1;
    if (index >= STYLE_PLAN.length) {
      finish();
      return;
    }
    between();
  };

  /* ── 입력 ─────────────────────────────────────────────────────────────── */

  const onWindowKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      abort('user');
      return;
    }
    const choice = KEY_TO_CHOICE[event.key];
    if (choice === undefined) return;
    // 방향키는 화면을 굴리지 않게 막는다 (회차 사이에도)
    event.preventDefault();
    if (event.repeat) return;
    choose(choice, 'keyboard');
  };
  // 버튼: 마우스로 누르면 detail ≥ 1, 키보드(Enter·Space)로 누르면 0
  const onButton = (choice: Choice) => (event: MouseEvent) => choose(choice, event.detail === 0 ? 'keyboard' : 'mouse');
  const onLeft = onButton('left');
  const onSame = onButton('same');
  const onRight = onButton('right');
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') abort('focusLost');
  };
  const onBlur = () => abort('focusLost');

  const attach = () => {
    window.addEventListener('keydown', onWindowKey, true);
    el.left.addEventListener('click', onLeft);
    el.same.addEventListener('click', onSame);
    el.right.addEventListener('click', onRight);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
  };
  const detach = () => {
    window.removeEventListener('keydown', onWindowKey, true);
    el.left.removeEventListener('click', onLeft);
    el.same.removeEventListener('click', onSame);
    el.right.removeEventListener('click', onRight);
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
    callbacks.onFinish([...trials]);
  };

  return {
    start() {
      if (state !== 'idle') return;
      attach();
      between();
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

/* ── 결과 ──────────────────────────────────────────────────────────────────── */

export function buildStyleResult(
  trials: TextStyleTrial[],
  size: { basePx: number; source: TextStyleResult['fontSizeSource']; px: Record<StyleSizeTier, number> },
  env: { fontLoaded: boolean },
): TextStyleResult {
  const tally = (tier: StyleSizeTier) =>
    Object.fromEntries(
      TEXT_STYLES.map((style): [TextStyle, TextStyleTally] => {
        const shownIn = trials.filter((t) => t.sizeTier === tier && (t.left === style || t.right === style));
        return [
          style,
          {
            shown: shownIn.length,
            chosen: shownIn.filter((t) => t.chosen === style).length,
            same: shownIn.filter((t) => t.choice === 'same').length,
          },
        ];
      }),
    ) as Record<TextStyle, TextStyleTally>;
  const byStyle: Record<StyleSizeTier, Record<TextStyle, TextStyleTally>> = { small: tally('small'), large: tally('large') };
  return {
    protocol: TEXT_PROTOCOL,
    part: 'style',
    fontWeight: FONT_WEIGHT,
    baseFontSizePx: size.basePx,
    fontSizeSource: size.source,
    targetFontSizesPx: size.px,
    trials,
    byStyle,
    fontLoaded: env.fontLoaded,
    environment: {
      frameIntervalMs: null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
