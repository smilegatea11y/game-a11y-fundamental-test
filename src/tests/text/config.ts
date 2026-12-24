import type {
  AdjustDirection,
  StyleSizeTier,
  TextAdjustPartId,
  TextBackground,
  TextCriterion,
  TextPartId,
  TextStyle,
} from '../../types/tests';
import { BACKGROUND_GRAY, grayToLuminance } from '../seeing/config';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  글자 보기 테스트 (V7, SYSTEM_SPEC 4-11) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  게임 안내 글씨 같은 짧은 문장을 보여 주고, 참여자가 슬라이더로 글자를 직접 조절해
 *  "읽히는 지점"을 고른다 (조절법). 보기 테스트('C' 모양 고리)가 눈의 해상력을 잰다면,
 *  이 테스트는 실제 한글 글씨가 얼마나 커야·진해야 읽히는지를 참여자 판단으로 잰다.
 *  2026-12-23 처음엔 비슷한 글자 넷 중 고르기로 만들었다가 "핵심은 얼마나 커야 보이느냐"라는
 *  피드백으로 슬라이더 조절로 바꿨다.
 *
 *  - 크기: 겨우 읽히는 크기 · 한눈에 편하게 읽히는 가장 작은 크기를 각각 두 번 (크게 시작해 줄여 감, 작게
 *    시작해 키워 감). 줄여 갈 때는 작게, 키워 갈 때는 크게 멈추는 쏠림이 있어 둘을 평균한다
 *  - 대비: 글자 크기를 고정하고 (편하게 읽히는 크기) 바탕 세 가지에서 겨우 읽히는 진하기를
 *    두 번씩 (진하게 시작해 흐리게, 흐리게 시작해 진하게)
 *  - 표시 방식: 같은 크기의 글자를 게임 장면 위에 두 방식으로 나란히 보여 주고 더 잘 읽히는 쪽을
 *    고른다 (4방식 → 6쌍, 겨우 읽히는 크기 그대로 · 그 1.5배 두 크기에서 한 번씩). 게임의 자막
 *    배경·외곽선 옵션이 얼마나 도움이 되는지
 *  - 슬라이더 양 끝 값은 회차마다 조금씩 흔든다 — 손잡이 위치를 기억해 맞추지 못하게
 *  - 화면에 크기·대비 숫자는 보여주지 않는다
 *  - 글자는 캔버스에 그린다. 화면 글자로 두면 브라우저의 "최소 글꼴 크기" 설정이 작은
 *    글자를 키워 측정값이 바뀐다. 글꼴은 자체 호스팅한 Pretendard Regular 고정
 *  바꾸면 TEXT_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
/*
 * txt-v3 (2026-12-24, 배포 전이라 한 번에 묶었다):
 *  - "편하게 읽히는 크기" → "한눈에 편하게 읽히는 가장 작은 크기". 크면 클수록 다 편하므로 "가장 작은"이
 *    있어야 기준이 하나로 정해진다. "한눈에" — 뜯어보지 않고 바로 읽히는 것 (게임 중 흘끗 보기)
 *  - 게임 장면 바탕을 회색 얼룩에서 여러 색 얼룩으로 (밝기 분포는 그대로)
 *  - 3부분 "표시 방식 고르기" 추가
 * txt-v4 (2026-12-24):
 *  - 표시 방식 고르기를 두 크기로 (겨우 읽히는 크기 × 1.5 에 더해 겨우 읽히는 크기 그대로). 6회 → 12회.
 *    크기가 겨우 읽히는 선에 가까울수록 판·외곽선의 도움이 드러난다
 *  - 슬라이더 옆 − / + 버튼 (한 번 누르면 한 칸, 꾹 누르면 계속). 슬라이더를 끌기 어려운 참여자용.
 *    숫자 입력은 두지 않는다 — 앞 회차 숫자를 다시 쓰거나 딱 떨어지는 값을 골라 측정이 흔들린다
 */
export const TEXT_PROTOCOL = 'txt-v4';
export const TEXT_SERIES_PROTOCOL = 'text-v4';

export const TEXT_PARTS: readonly TextPartId[] = ['size', 'contrast', 'style'];

/** 부분별 대략 시간(초). 조절 한 번에 약 10초, 고르기 한 번에 약 6초 */
export const TEXT_PART_SECONDS: Record<TextPartId, number> = { size: 50, contrast: 70, style: 80 };

export const FONT_FAMILY = 'Pretendard';
export const FONT_WEIGHT = 400;

/* ── 바탕 ─────────────────────────────────────────────────────────────────── */

/**
 * 바탕 회색값. 어두운·밝은 바탕은 보기 테스트와 같다. 게임 장면은 평균 밝기(회색 62와 같은 밝기)
 * 둘레로 밝고 어두운 **여러 색** 얼룩(±26 회색 단계만큼의 밝기)이 진 바탕 — 장면 위에 얹힌
 * 자막·안내 글씨 상황. 색을 넣어도 얼룩마다 밝기를 맞춰 두어 밝기 분포는 회색일 때와 같다.
 * 장면의 대비는 평균 회색 기준으로 계산한다 (밝은 얼룩 위에서는 실제보다 덜 보인다)
 */
export const BACKGROUND: Record<TextBackground, number> = {
  dark: BACKGROUND_GRAY.dark,
  light: BACKGROUND_GRAY.light,
  scene: 62,
};
export const SCENE = {
  amplitude: 26,
  blobs: 34,
  seed: 7,
  /**
   * 얼룩 색상 (OKLCH 색상각, 도) — 하늘·물·풀·숲·흙·불빛·마법 같은 게임 장면 색.
   * 채도는 chroma 로 두고, 그 밝기에서 화면이 낼 수 없으면 채도를 줄인다
   */
  hues: [235, 200, 140, 120, 60, 40, 15, 310],
  /** 그 밝기에서 낼 수 있는 만큼 진하게 (낼 수 없으면 낮춘다) */
  chroma: 0.2,
  /** 얼룩 반지름 중 이 비율까지는 색을 그대로 칠하고 그 바깥만 흐리게 — 색 덩어리가 또렷해진다 */
  solidCore: 0.45,
  /** 위(하늘 쪽)·아래(땅 쪽) 바탕 그러데이션 색상각 — 둘 다 평균 밝기 */
  skyHue: 245,
  groundHue: 95,
} as const;

/** 크기 부분 글자 회색값 — 가장 뚜렷하게 (보기 테스트 고리와 같은 값) */
export const SIZE_TEXT_GRAY = 242;

/** 웹 접근성 기준(WCAG) 대비비 N:1 — 게임 제작 지침도 이 값을 쓴다 */
export function contrastRatio(grayA: number, grayB: number): number {
  const a = grayToLuminance(grayA);
  const b = grayToLuminance(grayB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/* ── 회차 ─────────────────────────────────────────────────────────────────── */

export interface RoundSpec {
  criterion: TextCriterion;
  direction: AdjustDirection;
  background: TextBackground;
}

export const ROUNDS: Record<TextAdjustPartId, readonly RoundSpec[]> = {
  size: [
    { criterion: 'minimum', direction: 'fromEasy', background: 'dark' },
    { criterion: 'minimum', direction: 'fromHard', background: 'dark' },
    { criterion: 'comfortable', direction: 'fromEasy', background: 'dark' },
    { criterion: 'comfortable', direction: 'fromHard', background: 'dark' },
  ],
  contrast: [
    { criterion: 'minimum', direction: 'fromEasy', background: 'dark' },
    { criterion: 'minimum', direction: 'fromHard', background: 'dark' },
    { criterion: 'minimum', direction: 'fromEasy', background: 'light' },
    { criterion: 'minimum', direction: 'fromHard', background: 'light' },
    { criterion: 'minimum', direction: 'fromEasy', background: 'scene' },
    { criterion: 'minimum', direction: 'fromHard', background: 'scene' },
  ],
};

/**
 * 문장 — 게임 알림처럼 짧게 (다섯 글자 안팎). 같은 문장을 다시 보면 외워서 읽게 되므로
 * 회차마다 다른 문장을 고정 순서로 쓴다 (크기 4 + 대비 6 + 표시 방식 6)
 */
export const PHRASES: Record<TextPartId, readonly string[]> = {
  size: ['아이템 획득', '탄약 부족', '퀘스트 완료', '보스 등장'],
  contrast: ['체력 회복', '임무 실패', '장비 강화', '적 발견', '보상 수령', '레벨 업'],
  style: [
    '길드 초대',
    '상점 열림',
    '함정 주의',
    '목표 갱신',
    '대화 시작',
    '지도 열림',
    '파티 해산',
    '장비 수리',
    '입장 대기',
    '저장 완료',
    '동료 합류',
    '문 열림',
  ],
};

/* ── 표시 방식 고르기 ───────────────────────────────────────────────────────── */

export const TEXT_STYLES: readonly TextStyle[] = ['plain', 'outline', 'plate', 'yellow'];

export interface StyleTrialSpec {
  left: TextStyle;
  right: TextStyle;
  tier: StyleSizeTier;
}

const t = (left: TextStyle, right: TextStyle, tier: StyleSizeTier): StyleTrialSpec => ({ left, right, tier });

/**
 * 12회 = 6쌍(4방식에서 둘씩) × 두 크기. 크기마다 6쌍이 한 번씩 나오고, 작은 크기에서는 큰 크기 때와
 * 좌우를 바꿔 놓아 방식마다 왼쪽·오른쪽에 세 번씩 나온다. 두 크기는 섞어서 — 크기가 매번 예측되지
 * 않게 — 같은 쌍이 연달아 나오지 않게 순서를 고정했다
 */
export const STYLE_PLAN: readonly StyleTrialSpec[] = [
  t('plate', 'plain', 'large'),
  t('yellow', 'outline', 'small'),
  t('plain', 'outline', 'large'),
  t('plate', 'yellow', 'small'),
  t('plain', 'plate', 'small'),
  t('yellow', 'plate', 'large'),
  t('outline', 'plain', 'small'),
  t('outline', 'yellow', 'large'),
  t('plate', 'outline', 'large'),
  t('yellow', 'plain', 'small'),
  t('outline', 'plate', 'small'),
  t('plain', 'yellow', 'large'),
];

export const STYLE_LOOK = {
  /** 흰 글자 회색값 (크기 부분과 같다) */
  textGray: SIZE_TEXT_GRAY,
  /** 노란 글자 — 다른 테스트의 노란 신호와 같은 색 */
  yellow: '#ffd400',
  /** 외곽선: 거의 검정. 선 두께는 글자 크기의 12% (최소 2px) — 바깥으로 보이는 두께는 그 절반 */
  outlineGray: 16,
  outlineEm: 0.12,
  outlineMinPx: 2,
  /** 반투명 판: 검정 60%, 여백은 글자 크기 기준 가로 0.4em · 세로 0.25em */
  plateAlpha: 0.6,
  platePadEm: { x: 0.4, y: 0.25 },
  /** 두 쪽 사이 틈 (px). 바탕(28) 색으로 칠해 두 장면을 가른다 */
  gapPx: 12,
} as const;

/**
 * 글자 크기 = 기준 크기(겨우 읽히는 크기) × 크기별 배수. 겨우 읽히는 크기는 어두운 바탕·진한 글자에서
 * 잰 값이라, 알록달록한 장면 위에서는 "글자만"이 안 읽히고 판·외곽선이 있으면 읽히는 차이가 가장
 * 잘 드러난다. 1.5배는 대부분 읽히는 크기에서도 방식에 따라 차이가 나는지를 본다
 */
export const STYLE_SIZE = {
  factors: { large: 1.5, small: 1 } as Record<StyleSizeTier, number>,
  /** 겨우 읽히는 크기가 없을 때: 편하게 읽히는 크기 ÷ 1.5 (보통 겨우 × 1.5~2 사이다) */
  comfortableDivisor: 1.5,
  /** 크기 결과가 하나도 없을 때의 기준 크기 */
  defaultBasePx: 24,
} as const;

export function styleFontSizes(size: { minimum: number | null; comfortable: number | null }): {
  basePx: number;
  source: 'fromMinimum' | 'fromComfortable' | 'default';
  px: Record<StyleSizeTier, number>;
} {
  const [basePx, source] =
    size.minimum !== null
      ? ([size.minimum, 'fromMinimum'] as const)
      : size.comfortable !== null
        ? ([size.comfortable / STYLE_SIZE.comfortableDivisor, 'fromComfortable'] as const)
        : ([STYLE_SIZE.defaultBasePx, 'default'] as const);
  return {
    basePx: round1px(basePx),
    source,
    px: { large: round1px(basePx * STYLE_SIZE.factors.large), small: round1px(basePx * STYLE_SIZE.factors.small) },
  };
}

// 호출 시점에 읽는다 (SIZE_RANGE 는 아래에 정의된다)
const round1px = (px: number) => Math.round(Math.min(SIZE_RANGE.highPx, px) * 10) / 10;

/* ── 슬라이더 ──────────────────────────────────────────────────────────────── */

/** 슬라이더 칸 수. 방향키 한 번 = 한 칸 (크기는 약 3%씩) */
export const SLIDER_STEPS = 100;

/**
 * 글자 크기 범위 (px). 아래 끝은 5~7px 사이에서 흔든다 (그 아래는 화면이 한글 획을 못 그린다).
 * 위 끝은 120px 와 "문장이 영역 너비에 들어가는 크기" 중 작은 값의 88~100%
 */
export const SIZE_RANGE = { lowMinPx: 5, lowMaxPx: 7, highPx: 120, highJitter: 0.12 } as const;

/** 대비 범위: 아래 끝은 회색 한 단계 차이에서 0~3 십분로그(최대 2배) 더 낮게 (그 구간은 한 단계로 묶인다) */
export const CONTRAST_LOW_EXTRA = 3;

/**
 * 대비 부분 글자 크기: 크기 부분의 "편하게 읽히는 크기". 없으면 "겨우 읽히는 크기" × 2,
 * 그것도 없으면 24px (1080p PC 게임 본문 글씨로 흔한 크기 — 표준값은 아니다). 24px 보다 작게는
 * 하지 않는다
 */
export const CONTRAST_DEFAULT_FONT_PX = 24;

export function contrastFontSize(size: { comfortable: number | null; minimum: number | null }): {
  px: number;
  source: 'default' | 'fromSize';
} {
  const fromSize = size.comfortable ?? (size.minimum === null ? null : size.minimum * 2);
  if (fromSize === null || fromSize <= CONTRAST_DEFAULT_FONT_PX) return { px: CONTRAST_DEFAULT_FONT_PX, source: 'default' };
  return { px: Math.round(Math.min(SIZE_RANGE.highPx, fromSize)), source: 'fromSize' };
}

export const TEXT_TIMING = {
  /** 회차 사이 빈 화면 */
  betweenMs: 600,
} as const;

/**
 * − / + 버튼. 한 번 누르면 한 칸, 꾹 누르고 있으면 holdDelayMs 뒤부터 repeatMs 마다 한 칸씩.
 * 끝에서 끝(100칸)까지 약 8초 — 너무 빠르면 손떨림이 있는 참여자가 원하는 곳에서 멈추기 어렵다
 */
export const NUDGE = { holdDelayMs: 500, repeatMs: 80 } as const;
