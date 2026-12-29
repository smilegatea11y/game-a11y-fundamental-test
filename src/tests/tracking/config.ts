import type { TrackingSpeed } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  표적 따라가기 (M4) — 측정 조건 (SYSTEM_SPEC 4-18)
 * ─────────────────────────────────────────────────────────────────────────────
 *  노란 원이 화면 안을 부드럽게, 미리 알기 어려운 곡선으로 움직인다. 커서를 원 위에 계속
 *  둔다. 버튼은 누르지 않는다. 게임에서 움직이는 적에게 조준을 유지하는 일에 해당한다.
 *  조준 클릭·정밀 조작이 "멈춘 표적까지 옮겨 누르기"라면 이 테스트는 "움직임을 계속 맞추기"다.
 *
 *  근거 — Jones, Donaldson & Sharman (1996), IEEE Trans Biomed Eng 43(10), 1001–
 *  (파킨슨병 환자의 표적 따라가기). 원문에서 확인한 것 (2026-12-29)
 *  - 표적의 현재 위치만 보여 주고(미리 보기 없음), 화살표를 표적 위에 계속 두게 한다
 *  - 표적 움직임: 무작위 파형 0.21Hz 대역(10배 진동수마다 20dB 줄어듦), 사인파 0.14Hz 등
 *  - 과제 하나 120초. 재는 값: 평균 절대 오차, 표적보다 늦은 정도(교차상관의 꼭짓점)
 *  - 운전대로 가로로만 움직인다
 *
 *  원문과 다른 점 — 우리가 정한 값 ⚠️ 문헌에서 가져온 수치가 아니다
 *  - 상하좌우 자유롭게 (2026-12-29 결정 — 게임 조준에 가깝게). 가로·세로 각각 사인파 다섯 개를
 *    더한 움직임. 가장 높은 진동수는 원문 대역과 같은 0.21Hz 안팎이고, 진폭은 진동수에
 *    반비례(원문의 10배마다 20dB 줄어듦과 같은 기울기). 위상을 고정해 모든 참여자가 같은
 *    경로를 따라간다
 *  - 속도 두 단계 (2026-12-29 결정): 느림 = 위 움직임, 빠름 = 진동수 2배 (같은 경로 모양을
 *    두 배 빠르게가 아니라, 같은 진폭으로 두 배 자주 바뀐다)
 *  - 120초 대신 속도마다 30초 채점. 시작하면 1초 멈춰 있다가 2초 동안 서서히 움직이기 시작하고
 *    (이 3초는 채점하지 않는다), 그 뒤 30초를 채점한다. 연습은 느림으로 10초
 *  - 표적 지름 40px. 원 안에 있던 비율, 지연을 뺀 오차, 10초 구간별 오차, 경로 길이 비율을
 *    더 남긴다. 지연은 교차상관 대신 "늦춘 표적과의 평균 거리가 가장 작은 늦춤"으로 구한다
 *    (표적 위치를 식으로 알기 때문에 다시 표본을 뽑지 않아도 된다)
 *  - 시작은 정밀 조작과 같은 "시작" 버튼 (Enter·Space 도 된다). 표적은 영역 가운데에서 나온다
 *
 *  바꾸면 TRACKING_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const TRACKING_PROTOCOL = 'trk-v1';

/** 표적 영역 (px). stimulus.css 의 .trk-field 와 같아야 한다 */
export const FIELD_W = 640;
export const FIELD_H = 420;
export const TARGET_SIZE_PX = 40;

/** 시작 뒤 표적이 가운데에 멈춰 있는 시간 */
export const HOLD_MS = 1000;
/** 그 뒤 움직임이 0 에서 제 크기까지 서서히 커지는 시간 */
export const RAMP_MS = 2000;
/** 채점하지 않는 앞부분 */
export const LEAD_MS = HOLD_MS + RAMP_MS;
/** 지연을 찾는 범위와 간격 */
export const LAG_MAX_MS = 1000;
export const LAG_STEP_MS = 10;
/** 구간별 오차의 구간 길이 */
export const SEGMENT_MS = 10_000;

export interface TrackingBlock {
  key: 'practice' | 'slow' | 'fast';
  practice: boolean;
  speed: TrackingSpeed;
  /** 채점 구간 길이 (LEAD_MS 뒤부터) */
  scoredMs: number;
}

export const TRACKING_BLOCKS: readonly TrackingBlock[] = [
  { key: 'practice', practice: true, speed: 'slow', scoredMs: 10_000 },
  { key: 'slow', practice: false, speed: 'slow', scoredMs: 30_000 },
  { key: 'fast', practice: false, speed: 'fast', scoredMs: 30_000 },
];

/* ── 움직임 ─────────────────────────────────────────────────────────────────── */

/** 느림의 진동수 (Hz). 가로·세로가 서로 다른 값이라 같은 모양이 되풀이되지 않는다 */
const X_FREQS = [0.04, 0.07, 0.11, 0.16, 0.21];
const Y_FREQS = [0.05, 0.08, 0.13, 0.17, 0.2];
/** 고정 위상 (라디안) */
const X_PHASES = [0.3, 1.7, 4.1, 2.6, 5.2];
const Y_PHASES = [2.2, 0.9, 3.6, 5.5, 1.4];
const SPEED_FACTOR: Record<TrackingSpeed, number> = { slow: 1, fast: 2 };

/** 중심에서 벗어날 수 있는 최대 거리 = 진폭의 합. 표적이 영역 밖으로 나가지 않는다 */
const X_RANGE = FIELD_W / 2 - TARGET_SIZE_PX;
const Y_RANGE = FIELD_H / 2 - TARGET_SIZE_PX;

/** 진폭은 진동수에 반비례하고, 합이 범위와 같다 */
const amplitudes = (freqs: number[], range: number) => {
  const inv = freqs.map((f) => 1 / f);
  const total = inv.reduce((a, b) => a + b, 0);
  return inv.map((w) => (w / total) * range);
};
const X_AMPS = amplitudes(X_FREQS, X_RANGE);
const Y_AMPS = amplitudes(Y_FREQS, Y_RANGE);

const sumOfSines = (t: number, freqs: number[], amps: number[], phases: number[], factor: number) =>
  freqs.reduce((acc, f, i) => acc + amps[i] * Math.sin(2 * Math.PI * f * factor * t + phases[i]), 0);

/** 0→1 부드럽게 (smoothstep) */
const ease = (u: number) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
};

/**
 * 시작 뒤 elapsedMs 일 때 표적 중심 (영역 왼쪽 위 기준 px).
 * 처음 1초는 가운데, 다음 2초 동안 움직임의 크기를 0 에서 1 로 키운다.
 * 경로 자체는 시작 시각부터 흐른다 — 서서히 키우는 동안 갑자기 튀지 않는다.
 */
export function targetAt(elapsedMs: number, speed: TrackingSpeed): { x: number; y: number } {
  const w = ease((elapsedMs - HOLD_MS) / RAMP_MS);
  const t = Math.max(0, elapsedMs) / 1000;
  const k = SPEED_FACTOR[speed];
  return {
    x: FIELD_W / 2 + w * sumOfSines(t, X_FREQS, X_AMPS, X_PHASES, k),
    y: FIELD_H / 2 + w * sumOfSines(t, Y_FREQS, Y_AMPS, Y_PHASES, k),
  };
}
