import type {
  ColorCellSummary,
  ColorChangeCell,
  ColorChangeResult,
  ColorChangeTrial,
  ColorLevel,
  ReactionTrial,
  ColorPairId,
  ColorPartId,
  ColorPartResult,
  ColorTrial,
  GapDirection,
} from '../../types/tests';
import type { ChoiceRunnerResult, ChoiceSource } from '../hearing/choiceRunner';
import { median, round1 } from '../stats';
import { BOARD, COLOR_PROTOCOL, DARK_SCALE, GAP_DIRECTIONS, MARKERS, PAIRS, PLANS, seededRandom } from './config';
import type { ColorTrialPlan } from './config';

/**
 * 모자이크 판 그리기와 회차 정하기. 측정 엔진은 보기 테스트처럼 "듣고(보고) 고르기"
 * 엔진(choiceRunner)을 같이 쓴다.
 */

/* ── 색 계산 ───────────────────────────────────────────────────────────────── */

type Vec3 = [number, number, number];

const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** OKLab → 선형 sRGB (Ottosson 2020). 범위 밖 값은 그대로 두고 그릴 때 자른다 */
function oklabToLinear(L: number, a: number, b: number): Vec3 {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** 녹색약 모의 행렬 (Machado 외 2009, 정도 1.0, 선형 RGB) */
const DEUTAN: readonly Vec3[] = [
  [0.367322, 0.860646, -0.227968],
  [0.280085, 0.672501, 0.047413],
  [-0.01182, 0.04294, 0.968881],
];

/**
 * 녹색약용 색 보정. 녹색약에게 안 보이는 차이(원래 색 − 모의 색)를 구해 초록·파랑 쪽에
 * 더한다 (공개된 보정 방식 — Fidaner 외 2005. 게임 색약 모드가 흔히 쓰는 계산)
 */
function correctForDeutan([r, g, b]: Vec3): Vec3 {
  const sim = DEUTAN.map((row) => row[0] * r + row[1] * g + row[2] * b);
  const er = r - sim[0];
  const eg = g - sim[1];
  const eb = b - sim[2];
  return [r, g + 0.7 * er + eg, b + 0.7 * er + eb];
}

const toByte = (linear: number) => Math.round(toGamma(clamp01(linear)) * 255);
const hex = ([r, g, b]: Vec3) => `#${[r, g, b].map((v) => toByte(v).toString(16).padStart(2, '0')).join('')}`;

interface Lab {
  L: number;
  a: number;
  b: number;
}

/** 쌍의 앞 색(a)·뒤 색(b) — 그 밝기 조건의 기준색 (OKLab) */
export function pairColors(pair: ColorPairId, level: ColorLevel): { a: Lab; b: Lab } {
  const spec = PAIRS[pair];
  const scale = level === 'dark' ? DARK_SCALE : 1;
  const L = spec.L * scale;
  const C = spec.C * scale;
  const lab = (hue: number | null, dL = 0): Lab =>
    hue === null
      ? { L: L + dL, a: 0, b: 0 }
      : { L: L + dL, a: C * Math.cos((hue * Math.PI) / 180), b: C * Math.sin((hue * Math.PI) / 180) };
  return { a: lab(spec.hueA), b: lab(spec.hueB, (spec.deltaL ?? 0) * scale) };
}

const labHex = (c: Lab) => hex(oklabToLinear(c.L, c.a, c.b));

/* ── 그리기 ────────────────────────────────────────────────────────────────── */

const OFFSET: Record<GapDirection, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

/**
 * 판을 그린다. 캔버스는 기기 픽셀 단위 (보기 테스트와 같은 이유 — 늘리면 경계가 번진다).
 * 조각 경계는 기기 픽셀에 맞춰 반올림해서 틈이 생기지 않게 한다.
 */
export function drawBoard(canvas: HTMLCanvasElement, plan: ColorTrialPlan, corrected: boolean): void {
  const dpr = window.devicePixelRatio || 1;
  const n = BOARD.tiles;
  const tile = BOARD.tilePx;
  const sizeCss = n * tile;
  const size = Math.round(sizeCss * dpr);
  canvas.width = size;
  canvas.height = size;
  canvas.style.width = `${size / dpr}px`;
  canvas.style.height = `${size / dpr}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { a, b } = pairColors(plan.pair, plan.level);
  const [field, region] = plan.odd === 'a' ? [b, a] : [a, b];
  const rand = seededRandom(plan.seed);
  const [ox, oy] = OFFSET[plan.target];
  const cx = sizeCss / 2 + ox * BOARD.regionOffset * sizeCss;
  const cy = sizeCss / 2 + oy * BOARD.regionOffset * sizeCss;
  const radius = BOARD.regionRadius * sizeCss;
  const blend = BOARD.blendTiles * tile;

  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const x = (col + 0.5) * tile;
      const y = (row + 0.5) * tile;
      const d = Math.hypot(x - cx, y - cy);
      // 경계 근처 조각은 두 색을 섞는다 (0 = 바탕 색, 1 = 다른 영역 색)
      const w = clamp01((radius + blend - d) / (2 * blend));
      const jitter = (rand() * 2 - 1) * BOARD.jitterL;
      let rgb = oklabToLinear(
        field.L + (region.L - field.L) * w + jitter,
        field.a + (region.a - field.a) * w,
        field.b + (region.b - field.b) * w,
      );
      if (corrected) rgb = correctForDeutan(rgb);
      ctx.fillStyle = `rgb(${toByte(rgb[0])}, ${toByte(rgb[1])}, ${toByte(rgb[2])})`;
      const x0 = Math.round(col * tile * dpr);
      const y0 = Math.round(row * tile * dpr);
      ctx.fillRect(x0, y0, Math.round((col + 1) * tile * dpr) - x0, Math.round((row + 1) * tile * dpr) - y0);
    }
  }
}

/**
 * 작은 표시 찾기. 판 크기는 영역 판과 같다. 바탕은 어두운 잔무늬(지도·장면),
 * 그 위 네 방향에 같은 모양의 둥근 표시 — 하나만 색이 다르고, 표시마다 밝기를 흔든다.
 */
export function drawMarkers(canvas: HTMLCanvasElement, plan: ColorTrialPlan): void {
  const dpr = window.devicePixelRatio || 1;
  const n = BOARD.tiles;
  const tile = BOARD.tilePx;
  const sizeCss = n * tile;
  const size = Math.round(sizeCss * dpr);
  canvas.width = size;
  canvas.height = size;
  canvas.style.width = `${size / dpr}px`;
  canvas.style.height = `${size / dpr}px`;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const rand = seededRandom(plan.seed);

  // 바탕 잔무늬 (회색, 밝기만 흔든다)
  for (let row = 0; row < n; row += 1) {
    for (let col = 0; col < n; col += 1) {
      const g = toByte(oklabToLinear(MARKERS.sceneL + (rand() * 2 - 1) * MARKERS.sceneJitterL, 0, 0)[0]);
      ctx.fillStyle = `rgb(${g}, ${g}, ${g})`;
      const x0 = Math.round(col * tile * dpr);
      const y0 = Math.round(row * tile * dpr);
      ctx.fillRect(x0, y0, Math.round((col + 1) * tile * dpr) - x0, Math.round((row + 1) * tile * dpr) - y0);
    }
  }

  const { a, b } = pairColors(plan.pair, plan.level);
  const [common, odd] = plan.odd === 'a' ? [b, a] : [a, b];
  const radius = (MARKERS.px[plan.markerSize ?? 'large'] / 2) * dpr;
  for (const dir of GAP_DIRECTIONS) {
    const c = dir === plan.target ? odd : common;
    const [ox, oy] = OFFSET[dir];
    const jitter = (rand() * 2 - 1) * MARKERS.jitterL;
    const rgb = oklabToLinear(c.L + jitter, c.a, c.b);
    ctx.fillStyle = `rgb(${toByte(rgb[0])}, ${toByte(rgb[1])}, ${toByte(rgb[2])})`;
    ctx.beginPath();
    ctx.arc(size / 2 + ox * MARKERS.offset * size, size / 2 + oy * MARKERS.offset * size, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function clearBoard(canvas: HTMLCanvasElement): void {
  canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
}

/* ── 회차 ────────────────────────────────────────────────────────────────── */

export interface ColorMeta {
  pair: ColorPairId;
  level: ColorLevel;
  odd: 'a' | 'b';
  fieldHex: string;
  regionHex: string;
  corrected: boolean;
  markerSize?: 'large' | 'small';
  markerPx?: number;
}

export function createColorSource(
  part: ColorPartId,
  practice: boolean,
  canvas: HTMLCanvasElement,
): ChoiceSource<GapDirection, ColorMeta> {
  const plan = practice ? PLANS[part].practice : PLANS[part].main;
  const corrected = part === 'corrected';
  const markers = part === 'markers';
  let given = 0;
  return {
    next() {
      if (given >= plan.length) return null;
      const trial = plan[given];
      given += 1;
      const { a, b } = pairColors(trial.pair, trial.level);
      const [field, region] = trial.odd === 'a' ? [b, a] : [a, b];
      return {
        target: trial.target,
        meta: {
          pair: trial.pair,
          level: trial.level,
          odd: trial.odd,
          fieldHex: labHex(field),
          regionHex: labHex(region),
          corrected,
          ...(markers ? { markerSize: trial.markerSize ?? 'large', markerPx: MARKERS.px[trial.markerSize ?? 'large'] } : {}),
        },
        play: () => {
          if (markers) drawMarkers(canvas, trial);
          else drawBoard(canvas, trial, corrected);
          return { onsetAt: performance.now(), cancel: () => clearBoard(canvas) };
        },
      };
    },
    // 고정 순서라 결과에 따라 바뀌는 것이 없다
    record() {},
  };
}

/* ── 키·마우스 → 답 ───────────────────────────────────────────────────────── */

const ARROWS: Record<string, GapDirection> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

export const keyToSide = (event: KeyboardEvent): GapDirection | null => ARROWS[event.key] ?? null;

/** 판 가운데 이만큼(px) 안쪽 클릭은 어느 쪽인지 알 수 없어 답으로 치지 않는다 */
const CENTER_DEAD_PX = 24;

/** 화살표 칸을 누르거나, 판에서 다른 영역이 있다고 본 쪽을 누른다 */
export function mouseToSide(event: PointerEvent): GapDirection | null {
  if (event.button !== 0) return null;
  const target = event.target as Element | null;
  const boxed = target?.closest<HTMLElement>('[data-answer]')?.dataset.answer;
  const fromBox = GAP_DIRECTIONS.find((d) => d === boxed);
  if (fromBox) return fromBox;
  const board = target?.closest<HTMLElement>('[data-board]');
  if (!board) return null;
  const rect = board.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  if (Math.hypot(dx, dy) < CENTER_DEAD_PX) return null;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
  return dy < 0 ? 'up' : 'down';
}

/* ── 결과 ──────────────────────────────────────────────────────────────────── */

type Run = ChoiceRunnerResult<GapDirection, ColorMeta>;

const toTrial = (t: Run['trials'][number]): ColorTrial => {
  const { meta, ...rest } = t;
  return { ...rest, ...meta };
};

function cell(trials: readonly ColorTrial[]): ColorCellSummary {
  const correct = trials.filter((t) => t.correct);
  const rt = median(correct.map((t) => t.rtMs).filter((v): v is number => v !== null));
  return { correct: correct.length, total: trials.length, medianRtMs: rt === null ? null : round1(rt) };
}

export function buildColorPartResult(part: Exclude<ColorPartId, 'change'>, practice: Run | null, main: Run): ColorPartResult {
  const trials = main.trials.map(toTrial);
  const byPair: ColorPartResult['byPair'] = {};
  for (const t of trials) {
    const entry = (byPair[t.pair] ??= {});
    entry[t.level] = cell(trials.filter((x) => x.pair === t.pair && x.level === t.level));
  }
  const byGroup: ColorPartResult['byGroup'] = {};
  for (const group of ['redGreen', 'blueYellow', 'control'] as const) {
    const inGroup = trials.filter((t) => PAIRS[t.pair].group === group);
    if (inGroup.length > 0) byGroup[group] = cell(inGroup);
  }
  let bySize: ColorPartResult['bySize'];
  if (part === 'markers') {
    bySize = {};
    for (const size of ['large', 'small'] as const) {
      const inSize = trials.filter((t) => t.markerSize === size);
      if (inSize.length > 0) bySize[size] = cell(inSize);
    }
  }
  return {
    protocol: COLOR_PROTOCOL,
    part,
    practice: practice?.trials.map(toTrial) ?? [],
    trials,
    byPair,
    byGroup,
    ...(bySize ? { bySize } : {}),
    correctCount: trials.filter((t) => t.correct).length,
    environment: {
      frameIntervalMs: main.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/* ── 색 변화 알아채기 ─────────────────────────────────────────────── */

/** 바뀌기 전·후 색. 바뀐 뒤 색이 쌍의 odd 쪽이다 */
export function changeColors(plan: ColorTrialPlan): { fromHex: string; toHex: string } {
  const { a, b } = pairColors(plan.pair, plan.level);
  const [from, to] = plan.odd === 'a' ? [b, a] : [a, b];
  return { fromHex: labHex(from), toHex: labHex(to) };
}

function changeCell(trials: readonly ColorChangeTrial[]): ColorChangeCell {
  const hits = trials.filter((t) => t.outcome === 'hit');
  const rt = median(hits.map((t) => t.rtMs).filter((v): v is number => v !== null));
  return {
    total: trials.length,
    hitCount: hits.length,
    missCount: trials.filter((t) => t.outcome === 'miss').length,
    medianRtMs: rt === null ? null : round1(rt),
  };
}

const withColors = (plan: readonly ColorTrialPlan[]) => (t: ReactionTrial, i: number): ColorChangeTrial => {
  const p = plan[i] ?? plan[plan.length - 1];
  return { ...t, pair: p.pair, ...changeColors(p) };
};

export function buildColorChangeResult(
  practice: readonly ReactionTrial[],
  main: readonly ReactionTrial[],
  frameIntervalMs: number | null,
): ColorChangeResult {
  const trials = main.map(withColors(PLANS.change.main));
  const byPair: ColorChangeResult['byPair'] = {};
  for (const t of trials) byPair[t.pair] = changeCell(trials.filter((x) => x.pair === t.pair));
  const byGroup: ColorChangeResult['byGroup'] = {};
  for (const group of ['redGreen', 'blueYellow', 'control'] as const) {
    const inGroup = trials.filter((t) => PAIRS[t.pair].group === group);
    if (inGroup.length > 0) byGroup[group] = changeCell(inGroup);
  }
  return {
    protocol: COLOR_PROTOCOL,
    part: 'change',
    practice: practice.map(withColors(PLANS.change.practice)),
    trials,
    byPair,
    byGroup,
    environment: {
      frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}
