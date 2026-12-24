/**
 * 조준 클릭(포인팅) 테스트의 측정 조건 (SYSTEM_SPEC 4-3). 바꾸면 이전 참여자와 결과를
 * 비교할 수 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면
 * POINTING_PROTOCOL 을 올려 결과에 어떤 조건으로 측정했는지가 남게 한다.
 *
 * 과제는 ISO 9241-411 의 다방향 클릭 과제다. 원형으로 놓인 표적 중 하나가 켜지고,
 * 누르면 맞은편 표적이 켜진다. 원을 가로지르며 모든 표적을 한 번씩 거친다.
 */
export const POINTING_PROTOCOL = 'pt-v1';

/** 원 위의 표적 수. 홀수여야 맞은편으로 건너뛰며 모든 표적을 한 번씩 거친다 */
export const TARGET_COUNT = 13;

/**
 * 다음 표적까지 건너뛰는 칸 수. 13개 중 7칸 → 0, 7, 1, 8, 2 … 순서로 원을 가로지른다.
 * 어느 회차든 이동 거리(표적 중심 사이)가 같다: 지름 × sin(7/13 × 180°) ≈ 지름 × 0.993
 */
export const TARGET_STEP = 7;

/** 표적이 놓인 원의 지름(px). 이동 거리가 이 값에 정해진다 */
export const RING_DIAMETER_PX = 480;

/**
 * 표적 크기(지름, px). 큰 것 → 작은 것 순서로 고정한다 — 참여자끼리 순서가 같아야
 * 비교되고, 쉬운 것부터 해야 처음부터 좌절하지 않는다.
 * 난이도 ID = log2(거리/크기 + 1): 96px ≈ 2.6, 32px ≈ 4.0 bits.
 * 처리량은 클릭 지점이 흩어진 정도로 계산해서 크기마다 13회는 있어야 값이 안정된다.
 * 더 작은 표적은 정밀 클릭 테스트(M5)에서 따로 본다.
 */
export const LARGE_WIDTH_PX = 96;
export const SMALL_WIDTH_PX = 32;

/** 표적이 놓이는 정사각형 영역의 한 변. 가장 큰 표적까지 원 밖으로 나가지 않는 크기 */
export const FIELD_SIZE_PX = RING_DIAMETER_PX + LARGE_WIDTH_PX;

export interface PointingRunConfig {
  targetWidthPx: number;
  /** 측정하는 이동 횟수. 처음 표적을 누르는 것(시작)은 세지 않는다 */
  moves: number;
  /**
   * 한 표적을 이 시간 안에 누르지 못하면 놓침으로 넘긴다. 헤드 마우스·아이트래커
   * 사용자가 작은 표적에서 멈춰 버리지 않게 한다.
   */
  timeoutMs: number;
}

export interface PointingBlock {
  key: 'practice' | 'large' | 'small';
  practice: boolean;
  config: PointingRunConfig;
}

const TIMEOUT_MS = 10_000;

/**
 * 진행 순서. 블록마다 처음 표적을 누르면 시작한다 (시간 재기 전이라 읽고 준비할 수 있다).
 * 본측정은 표적 크기 2단계 × 13회 = 26회. 연습 포함 약 1~2분.
 */
export const POINTING_BLOCKS: readonly PointingBlock[] = [
  { key: 'practice', practice: true, config: { targetWidthPx: LARGE_WIDTH_PX, moves: 5, timeoutMs: TIMEOUT_MS } },
  { key: 'large', practice: false, config: { targetWidthPx: LARGE_WIDTH_PX, moves: TARGET_COUNT, timeoutMs: TIMEOUT_MS } },
  { key: 'small', practice: false, config: { targetWidthPx: SMALL_WIDTH_PX, moves: TARGET_COUNT, timeoutMs: TIMEOUT_MS } },
];

export const TIMEOUT_SECONDS = TIMEOUT_MS / 1000;

/** 표적 k 의 중심 (영역 왼쪽 위 기준 px). 0번은 맨 위, 시계 방향 */
export function targetCenter(k: number): { x: number; y: number } {
  const angle = -Math.PI / 2 + (k * 2 * Math.PI) / TARGET_COUNT;
  const c = FIELD_SIZE_PX / 2;
  const r = RING_DIAMETER_PX / 2;
  return { x: c + r * Math.cos(angle), y: c + r * Math.sin(angle) };
}

/** j 번째로 켜지는 표적 번호. 0번째는 시작 표적 */
export const targetAt = (j: number) => (j * TARGET_STEP) % TARGET_COUNT;
