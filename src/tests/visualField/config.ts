import type { FieldDirection, FieldEccentricity, FieldSize } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  V4 주변 시야 + 무작위 표적 클릭 (SYSTEM_SPEC 4-8, docs/test-candidates.md 3) — 측정 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  가운데 시작점(＋)을 클릭해 눈과 커서를 가운데에 두고 기다리면, 화면 어딘가에 노란 원이
 *  갑자기 나타난다. 찾아서 클릭한다. 게임의 "옆에서 불쑥 나타난 적 조준"에 해당한다.
 *  시선 추적이 없으므로 시야 결손은 **위치별 찾기 시간의 차이**로 본다 —
 *  한쪽 시야가 없으면 그쪽 표적만 찾기 시간이 길어진다.
 *
 *  - 반응 영역 = 브라우저 창 전체 (위쪽 얇은 안내 줄 빼고). 전체 화면(Fullscreen API)은
 *    쓰지 않는다 — 전체 화면에서는 브라우저가 Esc 를 먼저 가져가 "Esc 는 항상 그만두기"가
 *    깨진다. 창·화면 크기를 결과에 남긴다
 *  - 위치: 8방향(상하좌우 + 네 모서리 쪽) × 2거리(near·far) = 16회. 거리는 가운데에서
 *    그 방향 가장자리까지의 비율이라 화면 비율이 달라도 "가장자리 가까이"는 가장자리 가까이다
 *  - 크기: 96·32px — 조준 클릭(C3)과 같은 두 크기. 방향마다 한 번씩
 *    (가까운 쪽: 상하좌우 큰 것·대각선 작은 것, 먼 쪽: 반대) → 크기 × 거리 각 4회
 *  - 순서·대기 시간은 고정. **모든 참여자에게 같다** (참여자끼리 비교)
 *  - 표적이 나온 뒤 10초 안에 맞히지 못하면 넘어간다 (조준 클릭과 같은 제한)
 *  - 바꾸면 VISUAL_FIELD_PROTOCOL 을 올린다
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const VISUAL_FIELD_PROTOCOL = 'vf-v1';

export const TARGET_SIZE_PX: Record<FieldSize, number> = { large: 96, small: 32 };

/** 가장 큰 표적의 반지름 + 여유. 표적 중심은 영역 가장자리에서 이만큼 안쪽까지만 간다 */
export const EDGE_INSET_PX = TARGET_SIZE_PX.large / 2 + 24;

/** 그 방향 최대 거리에 대한 비율 */
export const ECCENTRICITY_RATIO: Record<FieldEccentricity, number> = { near: 0.45, far: 1 };

/**
 * 방향 부호 (아래가 +y). 대각선은 45° 가 아니라 **화면 모서리 쪽**이다 — 넓은 화면에서
 * 45° 로 가면 모서리가 아니라 위·아래 가장자리에 닿는다. 게임의 미니맵·상태 표시는
 * 모서리에 있으므로 모서리를 본다
 */
export const DIRECTION_SIGN: Record<FieldDirection, { x: -1 | 0 | 1; y: -1 | 0 | 1 }> = {
  right: { x: 1, y: 0 },
  downRight: { x: 1, y: 1 },
  down: { x: 0, y: 1 },
  downLeft: { x: -1, y: 1 },
  left: { x: -1, y: 0 },
  upLeft: { x: -1, y: -1 },
  up: { x: 0, y: -1 },
  upRight: { x: 1, y: -1 },
};

export const FIELD_DIRECTIONS = Object.keys(DIRECTION_SIGN) as FieldDirection[];

export interface FieldTrialSpec {
  direction: FieldDirection;
  eccentricity: FieldEccentricity;
  size: FieldSize;
  /** 시작점을 누른 뒤 표적이 나오기까지(ms) */
  foreperiodMs: number;
}

const t = (
  direction: FieldDirection,
  eccentricity: FieldEccentricity,
  size: FieldSize,
  foreperiodMs: number,
): FieldTrialSpec => ({ direction, eccentricity, size, foreperiodMs });

/** 연습 3회. 본측정과 겹치지 않는 조합으로, 큰 것부터 */
export const PRACTICE_TRIALS: readonly FieldTrialSpec[] = [
  t('downRight', 'near', 'large', 1200),
  t('left', 'far', 'large', 1600),
  t('up', 'near', 'small', 1000),
];

/**
 * 본측정 16회 (고정 순서). 같은 방향이 연달아 나오지 않고, 좌우·거리·크기가 고루 섞인다.
 * 대기 시간 1.0~2.0초도 고정 — 언제 나올지 짐작해서 미리 움직이지 못하게 들쭉날쭉하게 둔다.
 */
export const MAIN_TRIALS: readonly FieldTrialSpec[] = [
  t('upLeft', 'far', 'large', 1200),
  t('right', 'near', 'large', 1800),
  t('down', 'far', 'small', 1000),
  t('left', 'near', 'large', 1500),
  t('upRight', 'far', 'large', 2000),
  t('downLeft', 'near', 'small', 1300),
  t('up', 'near', 'large', 1700),
  t('right', 'far', 'small', 1100),
  t('downRight', 'near', 'small', 1900),
  t('left', 'far', 'small', 1400),
  t('upRight', 'near', 'small', 1000),
  t('down', 'near', 'large', 1600),
  t('downLeft', 'far', 'large', 1200),
  t('up', 'far', 'small', 2000),
  t('upLeft', 'near', 'small', 1500),
  t('downRight', 'far', 'large', 1300),
];

export const FIELD_TIMING = {
  /** 표적이 나온 뒤 이 시간 안에 맞히지 못하면 넘어간다 */
  timeoutMs: 10_000,
  /** 맞힌 뒤 다음 시작점이 나오기까지 */
  afterTrialMs: 500,
} as const;

export const TIMEOUT_SECONDS = FIELD_TIMING.timeoutMs / 1000;

/** 가운데 시작점(＋) 지름. 이 안을 눌러야 회차가 시작된다 */
export const START_MARK_PX = 64;

/**
 * 움직이기 시작한 것으로 보는 거리(px). 표적이 나온 순간의 커서 위치에서 **표적 쪽으로**
 * 이만큼 나아간 첫 표본. 방향을 보는 이유 — 손떨림은 방향이 제각각이라 표적 쪽 성분이
 * 쌓이지 않는다
 */
export const ONSET_THRESHOLD_PX = 16;

/**
 * 영역 크기(px)와 회차 조건 → 표적 중심 (영역 왼쪽 위 기준 px).
 * 가운데에서 그 방향 가장자리(안쪽 여유 EDGE_INSET_PX)까지를 1 로 보고 비율만큼 간다
 */
export function targetPosition(
  spec: Pick<FieldTrialSpec, 'direction' | 'eccentricity'>,
  width: number,
  height: number,
): { x: number; y: number } {
  const sign = DIRECTION_SIGN[spec.direction];
  const ratio = ECCENTRICITY_RATIO[spec.eccentricity];
  const halfW = Math.max(0, width / 2 - EDGE_INSET_PX);
  const halfH = Math.max(0, height / 2 - EDGE_INSET_PX);
  return { x: width / 2 + sign.x * halfW * ratio, y: height / 2 + sign.y * halfH * ratio };
}
