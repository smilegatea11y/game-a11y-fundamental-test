import type { FieldExtentTrialKind } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  보이는 범위 (V4-2, 화면 위 움직이는 점 시야 검사) — 측정 조건 (SYSTEM_SPEC 4-8-2)
 * ─────────────────────────────────────────────────────────────────────────────
 *  가운데 십자를 보고 있으면 작은 노란 점이 화면 가장자리에서 가운데로 천천히 들어온다.
 *  점이 처음 보이는 순간 누른다. 방향마다 "여기부터 보인다"는 경계가 나온다.
 *  병원의 움직이는 점 시야 검사(운동 시야 검사)를 화면으로 옮겼다. 표적 찾기(4-8)가
 *  "찾는 데 걸린 시간"이라면 이 테스트는 "어디까지 보이는가"를 잰다.
 *
 *  **시야 전체가 아니라 "게임하는 자세에서 화면 가운데를 볼 때 화면의 어디까지 보이는가"다.**
 *  화면은 시야의 가운데 일부(24인치·60cm 에서 좌우 각 약 24°)만 담는다. PC 게임의 정보는
 *  화면 안에 있으므로 이 범위가 게임에 필요한 범위다. 결과는 화면 기준(면적 비율·쪽별 비율)으로
 *  해석하고 각도 환산은 참고값으로 둔다. 중심 결손은 재지 않는다 (참여자가 나타나면 전용 프로그램)
 *
 *  근거 (원문에서 확인한 것)
 *  - 점은 보이지 않는 바깥에서 가운데로 움직인다
 *    — Bjerre, Codina & Griffiths (2014) Neuro-Ophthalmology 38(4):189–198; Grobbel 외 (2016) TVST 5(2):5
 *  - 12방향, 30° 간격, 상하좌우 축에서 15° 비켜서 (15°, 45° … 345°) — Bjerre 외 (2014).
 *    반맹은 경계가 세로 축에 있어 축 위를 따라오면 보이는지 애매해진다
 *  - 속도: 건강한 사람에게 5°/s 권장 (Bjerre 2014). 간이 검사 5~7°/s (De Luca 외 2024, Brain Sci 14:235)
 *  - 점 크기: 병원 표준 III번 = 지름 0.43° (Swanson 2013, IOVS 54:3984). 2026-12-24 결정
 *  - 반응 지연 보정: 이미 보이는 곳에서 점을 움직여 반응시간을 재고, 누른 위치를 그만큼 바깥으로
 *    옮긴다 (Grobbel 2016, Bjerre 2014). 180ms 미만·1500ms 초과 반응시간은 버린다 (Bjerre 2014)
 *  - 점이 나오기 전에 누른 횟수를 센다 (브라우저 시야 검사의 false positive — Meyerov 외 2022, Ophthalmol Sci 2:100172)
 *
 *  우리가 정한 값
 *  - **픽셀로 고정한다** (4-9 와 같은 규칙: 참여자가 입력한 화면 정보로 자극을 바꾸지 않는다).
 *    점 16px · 속도 190px/s 는 24인치 FHD 모니터를 60cm 에서 볼 때 약 0.43° · 약 5°/s 다.
 *    다른 환경의 각도는 시스템 B 가 화면 맞추기(4-0) 값으로 환산한다
 *  - 두 눈을 뜨고 잰다 (게임하는 조건). 한 눈씩 재는 병원 값과 다르다
 *  - 눈이 가운데에 있는지는 확인할 수 없다 (시선 추적 없음. 병원·브라우저 검사의 맹점 확인은
 *    한 눈을 가려야 해서 쓸 수 없다). 대신 사분면마다 한 방향을 다시 재서 두 값을 비교한다
 *  - 반응시간은 본측정 끝에 4번, 첫 측정 경계의 80% 지점(이미 보이는 곳)에서 점을 출발시켜 잰다.
 *    중심이 안 보이는 참여자도 경계 바로 안쪽은 보인다
 *  - 가운데까지 와도 안 누르면 "가운데까지 안 보임"으로 넘어간다
 *  - 순서·대기 시간은 고정, 모든 참여자에게 같다
 *  - 점이 나오기 전에 누르거나 나온 뒤 100ms 안에 누르면 (점을 보고 누를 수 없는 시간 — 다른
 *    반응 테스트와 같은 기준) "점이 보일 때 누르세요"를 띄우고 그 회차를 처음부터 다시 기다린다.
 *    fe-v1 은 횟수만 세서, 연타하면 점이 나오자마자 "가장자리에서 보임"으로 잡혔다 (fe-v2).
 *    다시 기다리는 횟수에 한도를 두지 않는다 — 한도가 있으면 연타 몇 번으로 넘겨 버린다.
 *    계속 누르면 점이 나오지 않을 뿐이고, 누르기를 멈추면 이어진다. Esc 로 언제든 그만둔다
 *
 *  바꾸면 FIELD_EXTENT_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const FIELD_EXTENT_PROTOCOL = 'fe-v2';

/** 점이 나온 뒤 이보다 빠른 누름은 점을 보고 누른 것이 아니다 (ms) */
export const ANTICIPATION_MS = 100;

/** 점 지름 (px) */
export const DOT_PX = 16;
/** 점 속도 (px/s) */
export const SPEED_PX_PER_S = 190;
/** 점이 출발하는 곳: 영역 가장자리에서 이만큼 안쪽 (점이 잘리지 않게) */
export const EDGE_INSET_PX = DOT_PX / 2 + 8;
/** 반응시간 측정에서 점이 출발하는 곳 = 첫 측정 경계 × 이 비율 */
export const RT_START_RATIO = 0.8;
/** 반응시간으로 인정하는 범위 (Bjerre 2014) */
export const RT_VALID_MIN_MS = 180;
export const RT_VALID_MAX_MS = 1500;

/** 방향 각도. 0° = 오른쪽, 90° = 위 (시야 검사 관례). 상하좌우 축에서 15° 비켜 있다 */
export const MERIDIANS = [15, 45, 75, 105, 135, 165, 195, 225, 255, 285, 315, 345] as const;
export type Meridian = (typeof MERIDIANS)[number];

export interface FieldExtentTrialSpec {
  kind: FieldExtentTrialKind;
  /** 0° = 오른쪽, 90° = 위 */
  angleDeg: number;
  /** 점이 나오기 전 대기 (ms) */
  foreperiodMs: number;
}

const b = (angleDeg: number, foreperiodMs: number): FieldExtentTrialSpec => ({ kind: 'boundary', angleDeg, foreperiodMs });
const r = (angleDeg: number, foreperiodMs: number): FieldExtentTrialSpec => ({ kind: 'repeat', angleDeg, foreperiodMs });
const rt = (angleDeg: number, foreperiodMs: number): FieldExtentTrialSpec => ({ kind: 'reaction', angleDeg, foreperiodMs });

/** 연습 2회. 본측정에 없는 방향 (오른쪽·왼쪽 축) */
export const PRACTICE_TRIALS: readonly FieldExtentTrialSpec[] = [b(0, 1200), b(180, 1500)];

/**
 * 본측정 20회 (고정 순서)
 * - 12방향: 이웃한 방향·같은 쪽이 연달아 나오지 않게 섞었다
 * - 다시 재기 4방향: 사분면마다 하나 (45·135·225·315°)
 * - 반응시간 4회: 같은 네 방향, 첫 측정 경계의 80% 지점에서 출발
 * 대기 시간 1.0~2.0초 — 언제 나올지 짐작해서 미리 누르지 못하게 들쭉날쭉하게 둔다
 */
export const MAIN_TRIALS: readonly FieldExtentTrialSpec[] = [
  b(45, 1400),
  b(225, 1100),
  b(105, 1700),
  b(285, 1300),
  b(165, 1900),
  b(345, 1200),
  b(75, 1600),
  b(255, 1000),
  b(135, 1500),
  b(315, 1800),
  b(195, 1300),
  b(15, 1100),
  r(225, 1600),
  r(45, 1200),
  r(315, 1900),
  r(135, 1400),
  rt(45, 1300),
  rt(225, 1700),
  rt(135, 1100),
  rt(315, 1500),
];

/** 각도 → 화면 단위 벡터 (아래가 +y) */
export function unitVector(angleDeg: number): { x: number; y: number } {
  const a = (angleDeg * Math.PI) / 180;
  return { x: Math.cos(a), y: -Math.sin(a) };
}

/** 가운데에서 그 방향으로 영역 가장자리(EDGE_INSET_PX 안쪽)까지의 거리 (px) */
export function edgeDistance(angleDeg: number, width: number, height: number): number {
  const u = unitVector(angleDeg);
  const hx = width / 2 - EDGE_INSET_PX;
  const hy = height / 2 - EDGE_INSET_PX;
  const tx = Math.abs(u.x) < 1e-9 ? Infinity : hx / Math.abs(u.x);
  const ty = Math.abs(u.y) < 1e-9 ? Infinity : hy / Math.abs(u.y);
  return Math.max(0, Math.min(tx, ty));
}
