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
 *  - 1부 작은 표적: 원문 크기 중 작은 셋(25·15·10px)만, 크기마다 9회.
 *    표적은 영역 곳곳에 흩어져 나온다 — 원문처럼 거리와 방향을 섞는다. 거리 80~320px
 *    (30px 간격 9가지, 크기마다 같은 9가지), 16방향. 원문의 거리 25~675px 는 영역(640×420)에
 *    다 들어가지 않아 줄였다
 *    prc-v1 은 원 위 9자리를 맞은편으로 건너뛰는 배치였다. 조준 클릭(C3)과 같은 모양이라
 *    같은 테스트를 다시 하는 것처럼 보였고, 다음 자리를 예측할 수 있었다 (2026-12-30 바꿈)
 *  - 2부: 원문은 여러 번 클릭의 "속도"를 쟀지만, 게임에서 흔한 더블클릭의 성공 여부로 바꿨다.
 *    크기 60·25·10px (원문 범위의 양 끝과 가운데), 크기마다 4회. 위치는 1부처럼 흩어진다
 *    (거리 100·170·240·310px, 크기마다 같은 네 가지).
 *    두 누름 사이 0.5초 안이면 더블클릭으로 친다 (윈도우 기본값. 참여자 기기 설정은 읽을 수
 *    없어 고정한다 — 간격 자체를 함께 남긴다)
 *  - 3부: 원문은 한 줄로만 움직였지만 게임 인벤토리처럼 자유롭게 끌어 칸에 놓는다 (2026-12-29
 *    결정). 방향·거리는 원문대로 상하좌우 · 100·300px. 원문의 "표적 크기"는 칸의 여유로
 *    옮겼다 — 아이템(32px)이 칸 안에 다 들어가면 성공, 칸은 아이템보다 40·20·10px 크다.
 *    ⚠️ 원문 3단계 중 가운데 값은 밝히지 않아 20 으로 정했다. 크기마다 4회 (방향마다 1회,
 *    거리는 100·300 이 2회씩)
 *  - 회차마다 성공할 때까지 다시 한다 (원문과 같다). 단 10초 안에 성공하지 못하면 넘어간다
 *    (조준 클릭과 같은 값 — 헤드 마우스·아이트래커 사용자가 멈춰 버리지 않게)
 *  - 부분마다 연습 2회. 부분마다 "이 테스트는 할 수 없어요"로 건너뛸 수 있다 (원문처럼)
 *  - 흩어진 배치는 **모든 참여자에게 같다** (아래 표). 참여자에게는 무작위로 보이지만 사람마다
 *    따로 뽑으면 누구는 가까운 표적만, 누구는 먼 표적만 받아 결과를 견줄 수 없다. 표는 고정
 *    씨앗 난수로 한 번 만들어 옮겨 적었다 — 같은 방향·바로 되돌아가는 방향은 잇달아 쓰지 않고,
 *    16방향을 고루 쓰고, 영역 가장자리에서 40px 안쪽에만 둔다. 회차마다 앞 표적에서 온
 *    거리(distancePx)를 함께 남긴다
 *  - 블록 시작은 표적과 다른 동작: 반응 영역 가운데 "시작" 버튼 (Enter·Space 도 된다).
 *    첫 회차는 버튼을 누른 때부터 재고, 거리는 버튼 가운데에서 잰다
 *  - 크기는 큰 것 → 작은 것 순서로 고정 (조준 클릭과 같은 이유)
 *  - 연습에서만 더블클릭·끌어 놓기 실패 이유를 알려 준다
 *
 *  바꾸면 PRECISION_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const PRECISION_PROTOCOL = 'prc-v2';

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
/**
 * 시작 버튼 가운데 (영역 좌표). 버튼은 반응 영역(높이 500) 가운데이고 영역은 위에서 68px
 * 내려와 있다 (stimulus.css .pr-arena · .pr-field). 블록 첫 회차 거리의 출발점
 */
const START: Point = { x: FIELD_W / 2, y: 250 - 68 };

/* ── 1부 작은 표적 ─────────────────────────────────────────────────────────── */

export const CLICK_SIZES = [25, 15, 10] as const;
const CLICK_PRACTICE = 2;

/*
 * 표적 자리. 크기 하나(9회)마다 한 줄이고, 줄마다 거리 80·110·…·320px 가 한 번씩 섞여 있다.
 * 주석은 앞 표적에서 온 거리와 방향 (0° 오른쪽, 90° 아래). 본측정은 한 블록이라 둘째·셋째 줄
 * 첫 칸은 앞 줄 마지막 표적에서, 첫 줄 첫 칸은 시작 버튼에서 온다.
 */
const CLICK_POSITIONS: readonly (readonly Point[])[] = [
  [
    { x: 520, y: 182 }, // 200px 0°
    { x: 463, y: 239 }, // 80px 135°
    { x: 398, y: 82 }, // 170px 247.5°
    { x: 108, y: 82 }, // 290px 180°
    { x: 186, y: 160 }, // 110px 45°
    { x: 482, y: 282 }, // 320px 22.5°
    { x: 482, y: 52 }, // 230px 270°
    { x: 536, y: 181 }, // 140px 67.5°
    { x: 296, y: 280 }, // 260px 157.5°
  ],
  [
    { x: 91, y: 75 }, // 290px 225°
    { x: 91, y: 245 }, // 170px 90°
    { x: 193, y: 203 }, // 110px 337.5°
    { x: 453, y: 203 }, // 260px 0°
    { x: 422, y: 277 }, // 80px 112.5°
    { x: 293, y: 223 }, // 140px 202.5°
    { x: 456, y: 60 }, // 230px 315°
    { x: 256, y: 60 }, // 200px 180°
    { x: 552, y: 182 }, // 320px 22.5°
  ],
  [
    { x: 583, y: 108 }, // 80px 292.5°
    { x: 481, y: 66 }, // 110px 202.5°
    { x: 255, y: 292 }, // 320px 135°
    { x: 495, y: 193 }, // 260px 337.5°
    { x: 205, y: 193 }, // 290px 180°
    { x: 128, y: 378 }, // 200px 112.5°
    { x: 128, y: 148 }, // 230px 270°
    { x: 227, y: 247 }, // 140px 45°
    { x: 70, y: 312 }, // 170px 157.5°
  ],
];
const CLICK_PRACTICE_POSITIONS: readonly Point[] = [
  { x: 70, y: 182 }, // 250px 180°
  { x: 127, y: 43 }, // 150px 292.5°
];

/* ── 2부 더블클릭 ──────────────────────────────────────────────────────────── */

export const DOUBLE_SIZES = [60, 25, 10] as const;
const DOUBLE_PRACTICE = 2;
/** 1부와 같은 방식. 줄마다 거리 100·170·240·310px 가 한 번씩 */
const DOUBLE_POSITIONS: readonly (readonly Point[])[] = [
  [
    { x: 542, y: 274 }, // 240px 22.5°
    { x: 542, y: 174 }, // 100px 270°
    { x: 232, y: 174 }, // 310px 180°
    { x: 75, y: 109 }, // 170px 202.5°
  ],
  [
    { x: 315, y: 109 }, // 240px 0°
    { x: 250, y: 266 }, // 170px 112.5°
    { x: 536, y: 147 }, // 310px 337.5°
    { x: 574, y: 239 }, // 100px 67.5°
  ],
  [
    { x: 454, y: 119 }, // 170px 225°
    { x: 284, y: 289 }, // 240px 135°
    { x: 192, y: 327 }, // 100px 157.5°
    { x: 411, y: 108 }, // 310px 315°
  ],
];
const DOUBLE_PRACTICE_POSITIONS: readonly Point[] = [
  { x: 459, y: 239 }, // 150px 22.5°
  { x: 282, y: 62 }, // 250px 225°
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
  | { kind: 'click'; sizePx: number; center: Point; distancePx: number }
  | { kind: 'double'; sizePx: number; center: Point; distancePx: number }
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

/**
 * 자리 목록을 회차로. 거리는 앞 자리(첫 회차는 시작 버튼)에서 잰다 — 블록마다 시작 버튼을
 * 누르고 시작하므로 크기가 바뀌는 줄 사이에서도 앞 표적에서 이어진다 (본측정은 한 블록)
 */
const pointTrials = <K extends 'click' | 'double'>(kind: K, rows: readonly { sizePx: number; at: Point }[]) => {
  let prev = START;
  return rows.map(({ sizePx, at }) => {
    const distancePx = Math.round(Math.hypot(at.x - prev.x, at.y - prev.y));
    prev = at;
    return { kind, sizePx, center: at, distancePx };
  });
};

/** 부분 하나의 블록: 연습 → 본측정 */
export function blocksOf(part: PrecisionPartId): [PrecisionBlock, PrecisionBlock] {
  if (part === 'click' || part === 'double') {
    const sizes = part === 'click' ? CLICK_SIZES : DOUBLE_SIZES;
    const rows = part === 'click' ? CLICK_POSITIONS : DOUBLE_POSITIONS;
    const practiceAt = part === 'click' ? CLICK_PRACTICE_POSITIONS : DOUBLE_PRACTICE_POSITIONS;
    const count = part === 'click' ? CLICK_PRACTICE : DOUBLE_PRACTICE;
    const main = pointTrials(
      part,
      sizes.flatMap((sizePx, s) => rows[s].map((at) => ({ sizePx, at }))),
    );
    const practice = pointTrials(
      part,
      practiceAt.slice(0, count).map((at) => ({ sizePx: sizes[0], at })),
    );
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
