/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  지속 집중 (K3, PVT-B) — 측정 조건 (SYSTEM_SPEC 4-13)
 * ─────────────────────────────────────────────────────────────────────────────
 *  3분 동안 화면을 지켜보다가 신호(가운데 원이 노랗게 켜짐)가 나오면 바로 누른다.
 *  언제 나올지 모르는 신호를 끝까지 놓치지 않는지 — 게임에서 오래 기다리다 갑자기 오는 상황.
 *
 *  근거 (원문에서 확인한 것) — Basner, Mollicone & Dinges (2011), Acta Astronautica 69, 949–959
 *  - 길이 3분 (표준 검사는 10분)
 *  - 신호 간격 1~4초 무작위, "1초 피드백 시간 포함" (2.2절)
 *  - 신호 없이 누르거나 100ms 안에 누르면 "너무 빠름"(false start), 100ms 이상이 유효 반응 (2.3절)
 *  - 집중이 끊김(lapse) = 355ms 이상. 표준 10분 검사의 500ms 기준과 같은 빈도가 되게 낮춘 값 (2.3절)
 *  - 30초 동안 누르지 않으면 신호를 주고 끊김으로 센다 (2.2절)
 *  - 요약 값: 1/RT 평균, 가장 느린 10% 의 1/RT, 끊김 횟수, 가장 빠른 10% RT, 수행 점수 (2.3절)
 *
 *  원본과 다르게 한 것 (결과 비공개 원칙)
 *  - 원본은 숫자 카운터가 신호이고, 누르면 그 반응시간 숫자를 1초 보여 준다. 우리는 반응속도
 *    테스트와 같은 원(회색 → 노랑)을 신호로 쓰고, 누른 뒤 1초는 빈 화면이다
 *  - 원본은 너무 빨리 누르면 경고를 띄운다. 우리는 연습에서만 알려 준다 (누를 때와 참을 때와 같다)
 *
 *  우리가 정한 값 (원문에 없다)
 *  - 빈 화면에서 누르면 횟수만 세고 신호 시각은 바꾸지 않는다 (원문은 간격을 다시 시작하는지 밝히지 않았다)
 *  - 30초 신호는 반응 영역 안의 문구로 준다 (원문은 신호 종류를 밝히지 않았다. 소리는 쓰지 않는다)
 *  - 남은 시간은 보여 주지 않는다. 안내 화면에서 "3분"이라고만 알린다
 *  - 3분이 되면 새 신호를 내지 않는다. 이미 켜진 신호는 반응(또는 30초)까지 기다린다
 *  - 연습은 신호 3번
 *
 *  바꾸면 VIGILANCE_PROTOCOL 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const VIGILANCE_PROTOCOL = 'pvtb-v1';

export interface VigilanceRunConfig {
  /** 시간으로 끝낸다 (본측정). null 이면 신호 횟수로 끝낸다 (연습) */
  durationMs: number | null;
  /** 연습: 이 횟수만큼 신호를 내고 끝낸다 */
  stimulusCount: number | null;
  /** 반응(또는 30초 신호) 뒤 다음 신호까지. 앞의 1초는 원본의 피드백 시간 자리 */
  isiMinMs: number;
  isiMaxMs: number;
  /** 원본의 피드백 시간. 이 동안은 빈 화면 (연습의 안내 문구도 이 동안 보인다) */
  feedbackMs: number;
  /** 신호 뒤 이 시간보다 빠른 입력은 너무 빠름 */
  anticipationMs: number;
  /** 이 시간 동안 누르지 않으면 끊김으로 세고 다음으로 */
  timeoutMs: number;
  /** 연습: 너무 빠르면 알려 준다 */
  feedback: boolean;
  /** 블록 시작 문구를 보여 주는 시간 */
  openingMs: number;
}

const BASE = {
  isiMinMs: 1000,
  isiMaxMs: 4000,
  feedbackMs: 1000,
  anticipationMs: 100,
  timeoutMs: 30_000,
} as const;

/** 끊김 기준. 355ms 가 3분형의 기준, 500ms 는 표준 10분형의 기준 (비교용으로 함께 센다) */
export const LAPSE_MS = 355;
export const LAPSE_STANDARD_MS = 500;

/** 연습 신호 3번 (약 10초) */
export const PRACTICE_CONFIG: VigilanceRunConfig = {
  ...BASE,
  durationMs: null,
  stimulusCount: 3,
  feedback: true,
  openingMs: 1500,
};
/** 본측정 3분 */
export const MAIN_CONFIG: VigilanceRunConfig = {
  ...BASE,
  durationMs: 180_000,
  stimulusCount: null,
  feedback: false,
  openingMs: 2500,
};
