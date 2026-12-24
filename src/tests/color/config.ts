import type { ColorLevel, ColorMarkerSize, ColorPairId, ColorPartId, GapDirection } from '../../types/tests';
import type { ReactionRunConfig } from '../reactionTime/config';
import { MAIN_CONFIG as RT_MAIN, PRACTICE_CONFIG as RT_PRACTICE } from '../reactionTime/config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  색 구분 테스트 (V3-1 · V3-2, SYSTEM_SPEC 4-10) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  색각 검사가 아니다. "게임에서 자주 쓰는 색 쌍으로 칠한 두 영역을, 테두리 없이
 *  이 화면에서 갈라 보는가"만 잰다. 색 이름을 맞히는 과제가 아니라 영역 구분이다 —
 *  게임에서는 색 이름보다 "여기부터 다른 영역"을 알아채는 게 중요하다 (2026-12-23 결정).
 *
 *  - 판: 작은 정사각 조각으로 채운 모자이크. 위·아래·왼쪽·오른쪽 중 한 곳에 색이 다른
 *    둥근 영역이 있고, 어느 쪽인지 고른다 (4지선다, 제한 시간 없음)
 *  - 테두리 없음: 영역 가장자리 조각은 두 색을 섞어 경계를 흐린다
 *  - 밝기로는 못 고르게: 두 색은 같은 지각 밝기(OKLab L)로 맞추고, 조각마다 밝기를
 *    무작위로 흔든다 (색 구분 연구의 밝기 잡음 방식). 보정 안 된 모니터에서 생기는 작은
 *    밝기 어긋남도 이 얼룩에 묻힌다
 *  - 어두운 장면: 같은 색조를 어둡게 (밝기·채도 × 0.62). 어두울수록 색 구분이 어렵다
 *  - 순서·얼룩은 모든 참여자에게 같다 (고정 씨앗값) — 참여자끼리 비교
 *  - 모니터 보정은 하지 않는다 (test-candidates 0-4). 기준색과 실제 그린 값을 남긴다
 *
 *  V3-2 는 같은 과제에 녹색약용 색 보정(공개된 보정 계산 — 녹색약이 잃는 빨강·초록 차이를
 *  파랑·노랑과 밝기 쪽으로 옮긴다. 게임 색약 모드가 흔히 쓰는 방식)을 걸어서 적록 쌍만 낸다.
 *  주의: 이 테스트는 밝기로 못 고르게 만들었으므로, 보정이 밝기 차이로 돕는 몫은 실제보다
 *  작게 잡힐 수 있다. V3-2 는 늘 V3-1 뒤라 익숙해진 만큼 조금 유리할 수 있다.
 *
 *  게임에 맞춘 두 부분 (2026-12-23 추가, 2026-12-24 둘 다 남기기로 확정):
 *  - 작은 표시 찾기: 게임에서 색약이 가장 크게 문제 되는 건 작은 것(미니맵 점, 이름표, 테두리)이다.
 *    물체가 작을수록 색 구분이 어렵다. 영역 판은 큰 면이라 쉬운 경우만 잰다
 *  - 색 변화 알아채기: 공격 예고·준비 완료처럼 색이 바뀌는 순간에 반응. 반응속도라 운동 능력이
 *    섞이므로 비교 쌍(밝기 변화)의 반응시간과 견준다
 *
 *  바꾸면 COLOR_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const COLOR_PROTOCOL = 'col-v1';
export const COLOR_SERIES_PROTOCOL = 'color-v1';

export const COLOR_PARTS: readonly ColorPartId[] = ['plain', 'markers', 'change', 'corrected'];

/** 부분별 대략 시간(초). 안내의 "약 N분" */
export const COLOR_PART_SECONDS: Record<ColorPartId, number> = { plain: 65, markers: 50, change: 45, corrected: 30 };

export const GAP_DIRECTIONS: readonly GapDirection[] = ['up', 'down', 'left', 'right'];

/* ── 색 쌍 ────────────────────────────────────────────────────────────────── */

/**
 * OKLCH(지각 밝기 L, 채도 C, 색상각 h°). 한 쌍은 같은 L·C 라 밝기가 같다.
 * hue 가 null 이면 회색(채도 0). lightness 쌍은 같은 회색에서 밝기만 다르다.
 *
 * 모의 계산 (색각이상 모의 행렬, Machado 외 2009) — 보통 밝기 기준 두 색 거리(OKLab × 100):
 *   빨강↔초록  정상 21.7 · 녹색약 0.8 · 적색약 9.6
 *   초록↔주황  정상 17.1 · 녹색약 4.6 · 적색약 7.3
 *   파랑↔보라  정상 13.5 · 녹색약 5.8 · 적색약 5.3
 *   파랑↔초록  정상 약 13 · 청색약 약 2.5
 *   노랑↔회색  정상 14.0 · 청색약 6.0
 *   파랑↔노랑  정상 23.8 · 어느 유형도 16 이상 (비교 쌍)
 * 쌍끼리 난이도를 맞추지는 않았다 — 참여자끼리, 그리고 비교 쌍과 견준다. 시범 운영 뒤 조정
 */
export interface PairSpec {
  L: number;
  C: number;
  hueA: number | null;
  hueB: number | null;
  /** lightness 쌍만: b 쪽 밝기 차이 */
  deltaL?: number;
  /** 묶음 */
  group: 'redGreen' | 'blueYellow' | 'control';
}

export const PAIRS: Record<ColorPairId, PairSpec> = {
  redGreen: { L: 0.62, C: 0.13, hueA: 29, hueB: 142, group: 'redGreen' },
  greenOrange: { L: 0.68, C: 0.13, hueA: 142, hueB: 60, group: 'redGreen' },
  bluePurple: { L: 0.58, C: 0.16, hueA: 262, hueB: 312, group: 'redGreen' },
  blueGreen: { L: 0.62, C: 0.11, hueA: 245, hueB: 180, group: 'blueYellow' },
  yellowGray: { L: 0.82, C: 0.14, hueA: 100, hueB: null, group: 'blueYellow' },
  blueYellow: { L: 0.7, C: 0.12, hueA: 260, hueB: 95, group: 'control' },
  lightness: { L: 0.56, C: 0, hueA: null, hueB: null, deltaL: 0.13, group: 'control' },
};

export const TEST_PAIRS: readonly ColorPairId[] = ['redGreen', 'greenOrange', 'bluePurple', 'blueGreen', 'yellowGray'];
export const CONTROL_PAIRS: readonly ColorPairId[] = ['blueYellow', 'lightness'];
/** V3-2 에 내는 쌍 — 녹색약용 보정과 관계있는 적록 쌍 */
export const CORRECTED_PAIRS: readonly ColorPairId[] = ['redGreen', 'greenOrange', 'bluePurple'];

/** 어두운 장면: 밝기·채도에 곱한다 */
export const DARK_SCALE = 0.62;

/**
 * 쌍 × 밝기별 횟수. 2026-12-23 처음 보통 3·어두운 2(31회)로 만들었다가 "너무 많다"는
 * 피드백으로 보통 2·어두운 1 로 줄였다 (V3-1 19회, V3-2 9회).
 * 4지선다라 짐작으로 2번 다 맞힐 확률 6%. 쌍 하나만으로는 거칠고, 묶음(적록 쌍 9회 등)으로 읽는다
 */
export const REPEATS: Record<ColorLevel, number> = { normal: 2, dark: 1 };

/* ── 판 ────────────────────────────────────────────────────────────────────── */

export const BOARD = {
  /** 조각 한 변 (CSS px) */
  tilePx: 12,
  /** 한 변 조각 수 → 판 336px */
  tiles: 28,
  /** 다른 영역 반지름 · 가운데에서 떨어진 거리 (판 한 변 대비) */
  regionRadius: 0.22,
  regionOffset: 0.26,
  /** 경계를 섞는 폭 (조각 수). 이 폭 안의 조각은 두 색을 섞는다 */
  blendTiles: 1,
  /** 조각마다 밝기 흔들기: OKLab L ± 이 값 (고르게). lightness 쌍 차이(0.13)보다 작게 */
  jitterL: 0.05,
} as const;

/** 판 바깥 바탕 — 보기 테스트 어두운 바탕과 같다 (#1c1c1c) */
export const BACKGROUND_GRAY = 28;

/* ── 회차 ────────────────────────────────────────────────────────────────── */

export interface ColorTrialPlan {
  pair: ColorPairId;
  level: ColorLevel;
  /** 작은 표시 찾기만 */
  markerSize?: ColorMarkerSize;
  odd: 'a' | 'b';
  target: GapDirection;
  /** 이 회차 얼룩의 씨앗값 */
  seed: number;
}

/** 고정 씨앗값 난수 (모든 참여자에게 같은 순서·얼룩) */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 회차 목록을 만든다. 같은 쌍이 연달아 나오지 않고, 같은 방향이 연달아 나오지 않으며,
 * 방향은 고르게 나뉜다. 다른 영역의 색(a/b)도 쌍 안에서 번갈아 쓴다.
 */
function buildPlan(
  items: readonly { pair: ColorPairId; level: ColorLevel; repeats: number; markerSize?: ColorMarkerSize }[],
  seed: number,
): ColorTrialPlan[] {
  const rand = seededRandom(seed);
  const base: Omit<ColorTrialPlan, 'target' | 'seed'>[] = [];
  // 다른 영역의 색(a/b)을 번갈아 쓴다. 횟수가 1인 조건(어두운 장면)은 쌍마다 번갈아서
  // 한쪽 색으로만 몰리지 않게 한다 — 쌍 순번 + 조건 순번으로 시작 색을 정한다
  const pairOrder = [...new Set(items.map((item) => item.pair))];
  items.forEach(({ pair, level, repeats, markerSize }) => {
    const start = pairOrder.indexOf(pair) + (level === 'dark' || markerSize === 'small' ? 1 : 0);
    for (let r = 0; r < repeats; r += 1) {
      base.push({ pair, level, ...(markerSize ? { markerSize } : {}), odd: (r + start) % 2 === 0 ? 'a' : 'b' });
    }
  });

  /**
   * 하나씩 뽑되 바로 앞과 같은 쌍·방향은 빼고, 남은 개수가 많은 쪽을 먼저 고른다
   * (그래야 끝에 같은 쌍만 남아 막히지 않는다). 막히면 처음부터 다시 뽑는다.
   * 통째로 섞고 조건을 검사하는 방식은 31회에서 거의 통과하지 못한다.
   */
  const pickWeighted = <T,>(items: readonly T[], weight: (item: T) => number): T => {
    const total = items.reduce((sum, item) => sum + weight(item), 0);
    let r = rand() * total;
    for (const item of items) {
      r -= weight(item);
      if (r < 0) return item;
    }
    return items[items.length - 1];
  };

  for (let attempt = 0; attempt < 1000; attempt += 1) {
    const left = [...base];
    const dirLeft = new Map<GapDirection, number>(GAP_DIRECTIONS.map((d) => [d, 0]));
    base.forEach((_, i) => dirLeft.set(GAP_DIRECTIONS[i % 4], (dirLeft.get(GAP_DIRECTIONS[i % 4]) ?? 0) + 1));
    const out: ColorTrialPlan[] = [];
    let stuck = false;

    while (left.length > 0) {
      const prev = out[out.length - 1];
      const pairCount = (pair: ColorPairId) => left.filter((t) => t.pair === pair).length;
      const options = left.filter((t) => t.pair !== prev?.pair);
      const dirs = GAP_DIRECTIONS.filter((d) => d !== prev?.target && (dirLeft.get(d) ?? 0) > 0);
      if (options.length === 0 || dirs.length === 0) {
        stuck = true;
        break;
      }
      const item = pickWeighted(options, (t) => pairCount(t.pair) ** 2);
      const target = pickWeighted(dirs, (d) => (dirLeft.get(d) ?? 0) ** 2);
      left.splice(left.indexOf(item), 1);
      dirLeft.set(target, (dirLeft.get(target) ?? 0) - 1);
      out.push({ ...item, target, seed: seed * 1000 + out.length + 1 });
    }
    if (!stuck) return out;
  }
  // 여기에 오면 설정(횟수)이 조건을 만족할 수 없다는 뜻이다 — 조건을 빼고라도 화면은 살린다
  return base.map((t, i) => ({ ...t, target: GAP_DIRECTIONS[i % 4], seed: seed * 1000 + i + 1 }));
}

const both = (pair: ColorPairId) => [
  { pair, level: 'normal' as const, repeats: REPEATS.normal },
  { pair, level: 'dark' as const, repeats: REPEATS.dark },
];

/** V3-1: 검사 쌍 5 × (보통 2 + 어두운 1) + 비교 쌍 2 × 보통 2 = 19회 */
export const PLAIN_PLAN: readonly ColorTrialPlan[] = buildPlan(
  [...TEST_PAIRS.flatMap(both), ...CONTROL_PAIRS.map((pair) => ({ pair, level: 'normal' as const, repeats: REPEATS.normal }))],
  31,
);

/** V3-2: 적록 쌍 3 × (보통 2 + 어두운 1) = 9회 */
export const CORRECTED_PLAN: readonly ColorTrialPlan[] = buildPlan(CORRECTED_PAIRS.flatMap(both), 32);

/** 연습: 파랑↔노랑 보통 2회 (V3-1 만). V3-2 는 같은 과제라 연습 없이 바로 */
export const PRACTICE_PLAN: readonly ColorTrialPlan[] = [
  { pair: 'blueYellow', level: 'normal', odd: 'a', target: 'left', seed: 901 },
  { pair: 'blueYellow', level: 'normal', odd: 'b', target: 'up', seed: 902 },
];

/* ── 작은 표시 찾기 ─────────────────────────────────────────────── */

/**
 * 어두운 장면(지도처럼 잔무늬가 있는 어두운 판) 위에 같은 모양의 둥근 표시 4개가 위·아래·왼쪽·
 * 오른쪽에 있고, 하나만 색이 다르다. 표시마다 밝기를 흔들어 밝기로는 못 고르게 한다.
 * 크게 28px (게임 아이콘·표식) / 작게 10px (미니맵 점) — 크기는 정한 값이고 표준은 없다
 */
export const MARKERS = {
  px: { large: 28, small: 10 } as Record<ColorMarkerSize, number>,
  /** 가운데에서 표시까지 (판 한 변 대비) */
  offset: 0.3,
  /** 장면 바탕: OKLab L, 조각마다 ± */
  sceneL: 0.3,
  sceneJitterL: 0.03,
  /** 표시마다 밝기 흔들기 (OKLab L ±) */
  jitterL: 0.04,
} as const;

const sized = (pair: ColorPairId) =>
  (['large', 'small'] as const).map((markerSize) => ({ pair, level: 'normal' as const, repeats: 1, markerSize }));

/** 검사 쌍 5 + 비교 쌍 2, 각 크게·작게 1회 = 14회 */
export const MARKERS_PLAN: readonly ColorTrialPlan[] = buildPlan([...TEST_PAIRS, ...CONTROL_PAIRS].flatMap(sized), 33);

export const MARKERS_PRACTICE: readonly ColorTrialPlan[] = [
  { pair: 'blueYellow', level: 'normal', markerSize: 'large', odd: 'a', target: 'right', seed: 911 },
  { pair: 'blueYellow', level: 'normal', markerSize: 'large', odd: 'b', target: 'down', seed: 912 },
];

/* ── 색 변화 알아채기 ─────────────────────────────────────────────── */

/**
 * 가운데 표시가 1.5~4초 뒤 같은 밝기의 다른 색으로 한 번에 바뀌면 바로 누른다 (반응속도 테스트와
 * 같은 엔진·대기 시간·3초 제한). 3초 안에 못 누르면 "바뀐 걸 못 알아챔"으로 본다.
 * 쌍마다 1회 (바뀌는 방향은 쌍마다 번갈아). 비교 쌍의 밝기 변화가 그 사람의 기준 반응시간이다
 */
export const CHANGE_SIGNAL_PX = 96;

/** 쌍마다 1회 = 7회 (14회는 길다는 피드백, 2026-12-23). 다른 영역 색(odd)이 바뀐 뒤 색이다. 방향(target)은 쓰지 않는다 */
export const CHANGE_PLAN: readonly ColorTrialPlan[] = buildPlan(
  [...TEST_PAIRS, ...CONTROL_PAIRS].map((pair) => ({ pair, level: 'normal' as const, repeats: 1 })),
  34,
);

export const CHANGE_PRACTICE: readonly ColorTrialPlan[] = [
  { pair: 'lightness', level: 'normal', odd: 'b', target: 'up', seed: 921 },
  { pair: 'blueYellow', level: 'normal', odd: 'a', target: 'up', seed: 922 },
];

export const CHANGE_RUN: { practice: ReactionRunConfig; main: ReactionRunConfig } = {
  practice: { ...RT_PRACTICE, trials: CHANGE_PRACTICE.length },
  main: { ...RT_MAIN, trials: CHANGE_PLAN.length },
};

export const PLANS: Record<ColorPartId, { practice: readonly ColorTrialPlan[]; main: readonly ColorTrialPlan[] }> = {
  plain: { practice: PRACTICE_PLAN, main: PLAIN_PLAN },
  markers: { practice: MARKERS_PRACTICE, main: MARKERS_PLAN },
  change: { practice: CHANGE_PRACTICE, main: CHANGE_PLAN },
  corrected: { practice: [], main: CORRECTED_PLAN },
};

export const COLOR_TIMING = {
  /** "연습!" / "이제 측정합니다" */
  openingMs: 1500,
  /** 답 뒤 판이 지워지고 다음 판까지 */
  delayMs: 500,
  afterAnswerMs: 500,
  /** 연습: 정답 안내를 읽을 시간 */
  practiceAfterAnswerMs: 1400,
} as const;
