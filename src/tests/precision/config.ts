import type { PrecisionDirection, PrecisionPartId } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  정밀 조작 (M5) — 측정 조건 (SYSTEM_SPEC 4-17)
 * ─────────────────────────────────────────────────────────────────────────────
 *  세 부분: 1부 작은 표적 클릭 → 2부 더블클릭 → 3부 끌어 놓기. 게임의 작은 버튼·아이콘
 *  누르기, 아이템 더블클릭으로 쓰기, 인벤토리에서 아이템 옮기기에 해당한다. 조준 클릭(C3)이
 *  "얼마나 빠르고 정확하게 옮겨 누르는가"를 본다면, 이 테스트는 "작은 표적·두 번 누르기·
 *  누른 채 옮기기를 결국 해내는가, 몇 번 만에"를 본다.
 *
 *  근거 — Gajos, Wobbrock & Weld (2008), CHI '08, 1257–1266 (SUPPLE++ 능력 측정 과제)
 *  · 같은 저자 (2007), UIST '07. 원문에서 확인한 것 (2026-12-29)
 *  - 운동장애 사용자의 능력을 네 과제로 잰다: 포인팅 · 끌기 · 목록 고르기 · 여러 번 클릭.
 *    목록 고르기는 게임과 거리가 멀어 뺐다. 포인팅 중 큰 표적은 조준 클릭(C3)이 잰다
 *  - 포인팅: 표적 10~90px (6단계: 10·15·25·40·60·90), 거리 25~675px, 16방향
 *  - 클릭 성공 = 버튼을 누르고 떼는 것이 둘 다 표적 안 (요즘 화면 요소가 그렇게 동작한다).
 *    회차마다 성공까지 걸린 시간과 실패한 클릭 수를 기록한다
 *  - 끌기: 한 방향(가로·세로)으로만 움직이는 대상을 오가며 끈다. 표적 10~40px 3단계,
 *    거리 100·300px, 방향 상하좌우. 끌기 약 40회면 모형을 세우기에 충분했다
 *  - 여러 번 클릭: 지름 10~60px 표적 5개에서 여러 번 클릭하는 속도
 *  - 끌기를 할 수 없는 참여자(아이트래커)는 끌기 과제를 건너뛰었다
 *
 *  원문과 다른 점 — 우리가 정한 값 ⚠️ 문헌에서 가져온 수치가 아니다
 *  - 1부 작은 표적: 원문 크기 중 작은 셋(25·15·10px)만, 거리 하나(약 256px), 9방향.
 *    크기마다 9회 (원 위 9자리를 한 바퀴)
 *  - 2부: 원문은 여러 번 클릭의 "속도"를 쟀지만, 게임에서 흔한 더블클릭의 성공 여부로 바꿨다.
 *    크기 60·25·10px (원문 범위의 양 끝과 가운데), 크기마다 4회.
 *    두 누름 사이 0.5초 안이면 더블클릭으로 친다 (윈도우 기본값. 참여자 기기 설정은 읽을 수
 *    없어 고정한다 — 간격 자체를 함께 남긴다)
 *  - 3부: 원문은 한 줄로만 움직였지만 게임 인벤토리처럼 자유롭게 끌어 칸에 놓는다 (2026-12-29
 *    결정). 방향·거리는 원문대로 상하좌우 · 100·300px. 원문의 "표적 크기"는 칸의 여유로
 *    옮겼다 — 아이템(32px)이 칸 안에 다 들어가면 성공, 칸은 아이템보다 40·20·10px 크다.
 *    ⚠️ 원문 3단계 중 가운데 값은 밝히지 않아 20 으로 정했다. 크기마다 4회 (방향마다 1회,
 *    거리는 100·300 이 2회씩)
 *  - 회차마다 성공할 때까지 다시 한다 (원문과 같다). 단 10초 안에 성공하지 못하면 넘어간다
 *    (조준 클릭과 같은 값 — 헤드 마우스·아이트래커 사용자가 멈춰 버리지 않게)
 *  - 부분마다 연습 2회. 부분마다 "이 부분은 할 수 없어요"로 건너뛸 수 있다 (원문처럼)
 *  - 블록 시작은 표적과 다른 동작: 반응 영역 가운데 "시작" 버튼 (Enter·Space 도 된다).
 *    첫 회차는 버튼을 누른 때부터 잰다. 1부 첫 회차만 이동 거리가 다르다 (가운데 → 원 위)
 *  - 크기는 큰 것 → 작은 것 순서로 고정 (조준 클릭과 같은 이유)
 *  - 연습에서만 더블클릭·끌어 놓기 실패 이유를 알려 준다
 *
 *  바꾸면 PRECISION_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const PRECISION_PROTOCOL = 'prc-v1';

export const PART_ORDER: readonly PrecisionPartId[] = ['click', 'double', 'drag'];

/** 표적을 그리는 영역 (px). 좌표의 기준. stimulus.css 의 .pr-field 와 같아야 한다 */
export const FIELD_W = 640;
export const FIELD_H = 420;

/** 한 회차에 이 시간 안에 성공하지 못하면 넘어간다 */
export const TIMEOUT_MS = 10_000;
export const TIMEOUT_SECONDS = TIMEOUT_MS / 1000;
/** 두 누름 사이가 이 시간 안이어야 더블클릭 (윈도우 기본값) */
export const DOUBLE_CLICK_MS = 500;

export interface Point {
  x: number;
  y: number;
}

const CENTER: Point = { x: FIELD_W / 2, y: FIELD_H / 2 };

/* ── 1부 작은 표적 ─────────────────────────────────────────────────────────── */

export const CLICK_SIZES = [25, 15, 10] as const;
/** 원 위 자리 수. 홀수여야 맞은편으로 건너뛰며 모든 자리를 한 번씩 거친다 */
const RING_COUNT = 9;
/** 다음 자리까지 건너뛰는 칸 수 → 0, 4, 8, 3, 7 … 원을 가로지른다 */
const RING_STEP = 4;
/** 원 지름 (px). 이동 거리 = 지름 × sin(4/9 × 180°) ≈ 256px */
const RING_DIAMETER = 260;
const CLICK_PRACTICE = 2;

const ringPoint = (k: number): Point => {
  const angle = -Math.PI / 2 + (k * 2 * Math.PI) / RING_COUNT;
  return { x: CENTER.x + (RING_DIAMETER / 2) * Math.cos(angle), y: CENTER.y + (RING_DIAMETER / 2) * Math.sin(angle) };
};
/** j 번째 표적 자리. 0 은 맨 위 */
const ringAt = (j: number) => ringPoint((j * RING_STEP) % RING_COUNT);

/* ── 2부 더블클릭 ──────────────────────────────────────────────────────────── */

export const DOUBLE_SIZES = [60, 25, 10] as const;
const DOUBLE_PER_SIZE = 4;
const DOUBLE_PRACTICE = 2;
/** 네 귀퉁이를 왼쪽 위 → 오른쪽 아래 → 오른쪽 위 → 왼쪽 아래 순서로 돈다 */
const DOUBLE_POSITIONS: readonly Point[] = [
  { x: 120, y: 90 },
  { x: 520, y: 330 },
  { x: 520, y: 90 },
  { x: 120, y: 330 },
];

/* ── 3부 끌어 놓기 ─────────────────────────────────────────────────────────── */

/** 아이템 한 변 (px) */
export const DRAG_ITEM_PX = 32;
export const DRAG_TOLERANCES = [40, 20, 10] as const;
const DIRECTION_VECTOR: Record<PrecisionDirection, Point> = {
  right: { x: 1, y: 0 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  up: { x: 0, y: -1 },
};
/** 칸 여유마다 네 방향 한 번씩. 거리는 100·300 이 2회씩이고, 여유마다 짝을 바꾼다 */
const DRAG_PLAN: readonly (readonly [PrecisionDirection, number])[][] = [
  [['right', 300], ['down', 100], ['left', 300], ['up', 100]],
  [['right', 100], ['down', 300], ['left', 100], ['up', 300]],
  [['right', 300], ['down', 100], ['left', 300], ['up', 100]],
];
const DRAG_PRACTICE: readonly (readonly [PrecisionDirection, number])[] = [
  ['right', 300],
  ['left', 100],
];

/* ── 블록 ───────────────────────────────────────────────────────────────────── */

export type TrialSpec =
  | { kind: 'click'; sizePx: number; center: Point }
  | { kind: 'double'; sizePx: number; center: Point }
  | {
      kind: 'drag';
      tolerancePx: number;
      distancePx: number;
      direction: PrecisionDirection;
      from: Point;
      to: Point;
    };

export interface PrecisionBlock {
  part: PrecisionPartId;
  practice: boolean;
  trials: TrialSpec[];
}

const dragSpec = (tolerancePx: number, direction: PrecisionDirection, distancePx: number): TrialSpec => {
  const v = DIRECTION_VECTOR[direction];
  return {
    kind: 'drag',
    tolerancePx,
    distancePx,
    direction,
    from: { x: CENTER.x - (v.x * distancePx) / 2, y: CENTER.y - (v.y * distancePx) / 2 },
    to: { x: CENTER.x + (v.x * distancePx) / 2, y: CENTER.y + (v.y * distancePx) / 2 },
  };
};

/** 부분 하나의 블록: 연습 → 본측정 */
export function blocksOf(part: PrecisionPartId): [PrecisionBlock, PrecisionBlock] {
  if (part === 'click') {
    const main = CLICK_SIZES.flatMap((sizePx, s) =>
      Array.from({ length: RING_COUNT }, (_, i) => ({
        kind: 'click' as const,
        sizePx,
        center: ringAt(s * RING_COUNT + i + 1),
      })),
    );
    const practice = Array.from({ length: CLICK_PRACTICE }, (_, i) => ({
      kind: 'click' as const,
      sizePx: CLICK_SIZES[0],
      center: ringAt(i + 1),
    }));
    return [
      { part, practice: true, trials: practice },
      { part, practice: false, trials: main },
    ];
  }
  if (part === 'double') {
    const main = DOUBLE_SIZES.flatMap((sizePx) =>
      DOUBLE_POSITIONS.slice(0, DOUBLE_PER_SIZE).map((center) => ({ kind: 'double' as const, sizePx, center })),
    );
    const practice = DOUBLE_POSITIONS.slice(0, DOUBLE_PRACTICE).map((center) => ({
      kind: 'double' as const,
      sizePx: DOUBLE_SIZES[0],
      center,
    }));
    return [
      { part, practice: true, trials: practice },
      { part, practice: false, trials: main },
    ];
  }
  const main = DRAG_TOLERANCES.flatMap((tol, s) => DRAG_PLAN[s].map(([dir, dist]) => dragSpec(tol, dir, dist)));
  const practice = DRAG_PRACTICE.map(([dir, dist]) => dragSpec(DRAG_TOLERANCES[0], dir, dist));
  return [
    { part, practice: true, trials: practice },
    { part, practice: false, trials: main },
  ];
}

/** 부분마다 연습·본측정 회차 수 (안내 문구용) */
export const countsOf = (part: PrecisionPartId) => {
  const [practice, main] = blocksOf(part);
  return { practice: practice.trials.length, main: main.trials.length };
};
