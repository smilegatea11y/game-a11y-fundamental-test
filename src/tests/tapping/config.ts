/**
 * 연타 테스트의 측정 조건 (SYSTEM_SPEC 4-5). 바꾸면 이전 참여자와 결과를 비교할 수
 * 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면 TAPPING_PROTOCOL 을 올린다.
 *
 * 근거: 손가락 두드리기 검사(Finger Tapping Test, Halstead-Reitan). 한 회 10초로
 * 최대 빠르기를 재는 구조를 따르고, 피로를 보려고 30초 한 회를 더한다.
 * 본측정은 10초 1회 + 30초 1회 (2026-12-22, 참여자 부담을 줄이려 10초 두 번에서 줄임).
 * 최대 빠르기가 한 번의 값이 되는 대신, 30초 회의 앞 ⅓ 구간이 같은 값을 한 번 더 보여 준다.
 */
export const TAPPING_PROTOCOL = 'tap-v1';

/**
 * 연타 키: 스페이스바 고정 (2026-12-22 결정). 게임 연타 QTE 에서 가장 흔하고, 넓어서
 * 엄지·손바닥·주먹으로도 누를 수 있으며, 다른 키와 간섭이 적다.
 * 마우스만 쓰는 사람은 마우스 전용 프로그램에서 버튼에 스페이스바를 지정하면 된다.
 */
export const TAP_KEY = 'Space';

export interface TappingRunConfig {
  /** 첫 번째로 누른 순간부터 잴 시간 */
  durationMs: number;
  /** 이 블록 전에 쉬는 시간. 쉬는 동안 누른 것은 세지 않는다 */
  restBeforeMs: number;
}

export interface TappingBlockDef {
  key: 'practice' | 'burst' | 'sustained';
  practice: boolean;
  config: TappingRunConfig;
}

/**
 * 진행 순서 (연습 포함 약 1분). 블록마다 스페이스바를 처음 누르는 순간 시간이
 * 시작된다 — 신호에 반응하는 시간이 섞이지 않게. 쉬는 시간이 끝나도 바로 시작하지 않고
 * 참여자가 누를 때까지 기다리므로 더 쉬어도 된다.
 */
export const TAPPING_BLOCKS: readonly TappingBlockDef[] = [
  { key: 'practice', practice: true, config: { durationMs: 3000, restBeforeMs: 0 } },
  { key: 'burst', practice: false, config: { durationMs: 10_000, restBeforeMs: 3000 } },
  { key: 'sustained', practice: false, config: { durationMs: 30_000, restBeforeMs: 5000 } },
];

/**
 * 시간이 끝난 뒤 이만큼 더 기다렸다가 집계한다. 끝나기 직전에 누른 입력이 타이머보다
 * 늦게 처리될 수 있어서다. 세는 기준은 입력의 시각이라 이 여유 동안 누른 것은 들어가지 않는다.
 */
export const COLLECT_GRACE_MS = 80;

/** "그만!"을 보여 주는 시간 */
export const STOP_DISPLAY_MS = 1200;
