/**
 * 반응속도 테스트의 측정 조건. 바꾸면 이전 참여자와 결과를 비교할 수 없게 되므로
 * 모집 시작 후에는 고치지 않는다. 바꿔야 한다면 REACTION_TIME_PROTOCOL 을 올려
 * 결과에 어떤 조건으로 측정했는지가 남게 한다.
 */
export const REACTION_TIME_PROTOCOL = 'rt-v1';

export interface ReactionRunConfig {
  trials: number;
  /** 신호까지 기다리는 시간의 범위. 매 회차 이 안에서 무작위로 정한다. */
  foreperiodMinMs: number;
  foreperiodMaxMs: number;
  /** 신호 후 이 시간 안에 반응이 없으면 miss */
  responseWindowMs: number;
  /**
   * 신호 후 이 시간보다 빠른 반응은 신호를 보고 누른 것으로 보지 않는다
   * (사람의 단순 반응시간은 이보다 짧을 수 없다). 신호 전 입력과 같이 처리한다.
   */
  anticipationMs: number;
  /** 한 회차에서 신호 전 입력이 이 횟수를 넘으면 그 회차를 invalid 로 넘긴다 */
  maxFalseStartsPerTrial: number;
  /** 반응 후 다음 회차 대기가 시작되기까지의 간격 */
  interTrialMs: number;
  /** 신호 전 입력·놓침 후 다음 대기가 시작되기까지의 간격 (안내 문구가 떠 있는 시간) */
  recoverMs: number;
  /** 블록 시작 문구("연습!", "이제 측정합니다")를 보여주는 시간 */
  openingMs: number;
}

const BASE = {
  foreperiodMinMs: 1500,
  foreperiodMaxMs: 4000,
  // 아이트래커 응시 클릭(dwell)처럼 입력 자체에 시간이 드는 방식도 받을 수 있게 넉넉히 둔다.
  responseWindowMs: 3000,
  anticipationMs: 100,
  maxFalseStartsPerTrial: 3,
  interTrialMs: 800,
  recoverMs: 1500,
} as const;

export const PRACTICE_CONFIG: ReactionRunConfig = { ...BASE, trials: 3, openingMs: 1500 };
// 연습이 끝나면 버튼 없이 바로 본측정으로 넘어간다. 그 전환을 알아챌 시간을 조금 더 준다.
export const MAIN_CONFIG: ReactionRunConfig = { ...BASE, trials: 10, openingMs: 2500 };
