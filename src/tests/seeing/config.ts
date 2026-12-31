import type { GapDirection, SeeingPartId } from '../../types/tests';
import type { StaircaseConfig } from '../hearing/staircase';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  보기 테스트 (V1 크기 · V2 대비, SYSTEM_SPEC 4-9) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  'C' 모양 고리(란돌트 고리, 국제 표준 시력 검사 모양 — 저작권 없음)의 트인 방향을
 *  위·아래·왼쪽·오른쪽 중에서 고른다. 글자가 아니라서 읽기 능력·언어가 섞이지 않는다.
 *
 *  - 고리 굵기 = 트인 폭 = 지름의 1/5 (표준 비율)
 *  - 크기·대비는 "같은 비율씩" 바꾼다: 값은 데시로그(10 × log10). 1 = 약 1.26배
 *  - 계단법 (청각 H2·H3-2 와 같은 엔진): 첫 반전 전 4 (×2.5), 그 뒤 2-down 1-up 2 (×1.58),
 *    반전 4번·마지막 2번 평균, 최대 14회. 4지선다 모의 실험에서 평균 약 12회, 역치 없음 6% 안팎
 *  - 제한 시간 없음 — 고리는 답할 때까지 남는다. 걸린 시간은 참고로만 남긴다
 *  - "안 보여요"(Space 키 또는 오른쪽 아래 칸)를 고를 수 있다 (see-v2, 2026-12-31). 계단법에서는
 *    틀림으로 치고 회차에 passed 로 따로 남긴다. 4지선다의 표준은 억지로 고르게 하는 것이지만,
 *    고리가 아예 안 보이는데 찍게 하는 것이 참여자에게 더 나쁘다고 판단했다 (우리가 정한 값).
 *    성향(신중한 사람이 더 자주 누름)이 섞이지 않게 안내에서 "트인 쪽이 확실하지 않으면 짐작해서
 *    고르고, 고리가 아예 안 보일 때만" 누르라고 한다. 짐작으로 맞힐 확률(25%)이 빠지므로
 *    see-v1 역치와는 조금 다를 수 있다 — 판 이름으로 구분한다
 *  - 색은 고정 회색값. 화면 밝기 선택·고대비 모드에 바뀌지 않는다 (stimulus.css 원칙)
 *  - 모니터 보정은 하지 않는다 (test-candidates 0-4). px 로 재고, 배율·화면 크기를 남겨
 *    시스템 B 에서 기기사양(화면 크기·해상도·거리)과 함께 환산한다
 *  바꾸면 SEEING_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const SEEING_PROTOCOL = 'see-v2';
export const SEEING_SERIES_PROTOCOL = 'seeing-v1';

export const SEEING_PARTS: readonly SeeingPartId[] = ['size', 'contrastDark', 'contrastLight'];

/** 부분별 대략 시간(초). 안내의 "약 N분" */
export const SEEING_PART_SECONDS: Record<SeeingPartId, number> = { size: 60, contrastDark: 60, contrastLight: 60 };

export const GAP_DIRECTIONS: readonly GapDirection[] = ['up', 'down', 'left', 'right'];

/* ── 회색값 · 대비 ────────────────────────────────────────────────────────── */

/** 바탕 회색값. 순수 검정·흰색은 번짐이 가장 심해서 피한다 (CLAUDE.md) */
export const BACKGROUND_GRAY = { dark: 28, light: 240 } as const;

/** 크기 부분의 고리 회색값 — 가장 뚜렷하게 (어두운 바탕 위 밝은 고리) */
export const SIZE_RING_GRAY = 242;

/** sRGB 회색값(0~255) → 상대 휘도(0~1) */
export function grayToLuminance(gray: number): number {
  const c = gray / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminanceToGray(y: number): number {
  const c = y <= 0.0031308 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
}

/** 마이컬슨 대비 (%) = |고리 − 바탕| / (고리 + 바탕). 밝은 고리·어두운 고리 모두 0~100 */
export function michelsonPct(ringGray: number, backgroundGray: number): number {
  const a = grayToLuminance(ringGray);
  const b = grayToLuminance(backgroundGray);
  return a + b === 0 ? 0 : (Math.abs(a - b) / (a + b)) * 100;
}

/**
 * 원하는 대비(%)에 가장 가까운 고리 회색값. 어두운 바탕이면 바탕보다 밝게, 밝은 바탕이면
 * 어둡게. 바탕과 같은 값은 내지 않는다 (최소 한 단계 차이)
 */
export function ringGrayFor(contrastPct: number, backgroundGray: number): number {
  const c = Math.min(99.9, Math.max(0, contrastPct)) / 100;
  const yb = grayToLuminance(backgroundGray);
  const brighter = backgroundGray < 128;
  const target = brighter ? (yb * (1 + c)) / (1 - c) : (yb * (1 - c)) / (1 + c);
  let gray = luminanceToGray(target);
  if (gray === backgroundGray) gray += brighter ? 1 : -1;
  return Math.min(255, Math.max(0, gray));
}

/** 이 바탕에서 낼 수 있는 가장 낮은·높은 대비 (%) */
export function contrastRange(backgroundGray: number): { minPct: number; maxPct: number } {
  const brighter = backgroundGray < 128;
  return {
    minPct: michelsonPct(backgroundGray + (brighter ? 1 : -1), backgroundGray),
    maxPct: michelsonPct(brighter ? 255 : 0, backgroundGray),
  };
}

/* ── 계단법 ───────────────────────────────────────────────────────────────── */

export const toDecilog = (value: number) => 10 * Math.log10(value);
export const fromDecilog = (level: number) => 10 ** (level / 10);

/**
 * 2026-12-23 횟수 최적화 — 18회 중 뒤쪽이 "안 보이는 고리가 비슷한 흐림으로 계속"이라 줄였다.
 * 걸음을 1.5 → 2(약 1.6배)로 키워 역치 아래에 머무는 회차를 줄이고, 반전 4번 중 마지막 2개로
 * 역치를 낸다. 모의 실험(4지선다, 역치 8·16·32px): 평균 15회 → 12회, 최대 18 → 14회,
 * 역치 없음 2% → 6%, 오차 표준편차는 거의 같음(1.5~1.8 십분로그).
 * 하한(화면 한계)에서 4번 연달아 맞히면 "한계까지 보임"으로 끝낸다 — 우연히 4번 맞힐 확률 0.4%
 */
const STEPS = {
  initialStep: 4,
  step: 2,
  downAfter: 2,
  reversalsToStop: 4,
  reversalsForThreshold: 2,
  maxTrials: 14,
  stopAtMinAfter: 4,
};

/** 크기: 지름 px. 5px(트인 폭 1px)이 화면이 그릴 수 있는 가장 작은 고리 */
export const SIZE_LIMITS = { minPx: 5, maxPx: 200, startPx: 80, practicePx: 100 } as const;

export const SIZE_STAIRCASE: StaircaseConfig = {
  ...STEPS,
  start: toDecilog(SIZE_LIMITS.startPx),
  min: toDecilog(SIZE_LIMITS.minPx),
  max: toDecilog(SIZE_LIMITS.maxPx),
};

/** 대비 부분의 고리 크기 — 크기가 걸림돌이 되지 않게 큼직하게 고정 */
export const CONTRAST_RING_PX = 150;

/** 대비 계단법 시작값 (%). 연습은 그 바탕의 최대 대비 */
export const CONTRAST_START_PCT = 40;

export function contrastStaircase(backgroundGray: number): StaircaseConfig {
  const { minPct, maxPct } = contrastRange(backgroundGray);
  return { ...STEPS, start: toDecilog(CONTRAST_START_PCT), min: toDecilog(minPct), max: toDecilog(maxPct) };
}

export const PRACTICE_TRIALS = 2;

export const SEEING_TIMING = {
  openingMs: 1500,
  /** 고리 사이 빈 화면 */
  delayMs: 500,
  afterAnswerMs: 500,
  practiceAfterAnswerMs: 1400,
} as const;

/** 부분 → 바탕 회색값 */
export const PART_BACKGROUND: Record<SeeingPartId, number> = {
  size: BACKGROUND_GRAY.dark,
  contrastDark: BACKGROUND_GRAY.dark,
  contrastLight: BACKGROUND_GRAY.light,
};
