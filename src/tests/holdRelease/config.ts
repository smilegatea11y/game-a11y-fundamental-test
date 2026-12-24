/**
 * 누르고 떼기 테스트의 측정 조건 (SYSTEM_SPEC 4-6). 바꾸면 이전 참여자와 결과를 비교할 수
 * 없게 되므로 모집 시작 후에는 고치지 않는다. 바꿔야 한다면 HOLD_RELEASE_PROTOCOL 을 올린다.
 *
 * 회차마다 막대가 다 찰 때(BAR_MS)까지 누르고 있다가, 다 차면 바로 뗀다. 두 가지를 잰다.
 *  - 버티기: 끝까지 누르고 있을 수 있는가 (근력·떨림). 게임의 "길게 누르기"
 *  - 떼기: 다 찬 화면이 나온 뒤 얼마 만에 떼는가. 누르는 반응(반응속도 테스트)과 달리
 *    힘을 빼는 반응이다 — 경직이 있으면 떼는 쪽이 더 늦어질 수 있다
 *
 * 2026-12-22: 처음에는 "움직이는 막대가 표시 구간에 왔을 때 떼기"를 2부로 두었으나 뺐다.
 * 시각 추적·타이밍 예측·떼기 제어가 섞여 오차가 무엇 때문인지 알 수 없고, 떼기 제어는
 * 위 "떼기"가 이미 잰다. 타이밍 예측은 별도 후보로 남긴다 (docs/test-candidates.md).
 */
export const HOLD_RELEASE_PROTOCOL = 'hr-v1';

/** 누르는 키: 스페이스바 고정. 연타 테스트와 같은 이유 (tests/tapping/config.ts) */
export const HOLD_KEY = 'Space';

/**
 * 떼기 칸 입구까지 걸리는 시간 = 꾹 누르고 있어야 하는 시간 (버티기의 기준).
 * 근거가 되는 단일 표준은 없다. Windows 느린 키(Slow Keys)의 입력 인정 시간 범위
 * 0.5~2초를 간접 근거로 처음에는 3초로 두었다가 5초를 거쳐 4초로 정했다 (2026-12-22 결정).
 * 짧은 길게 누르기(상호작용·확인, 대략 1~3초)를 여유 있게 덮고 긴 것(부활·해체)도 어느 정도
 * 보되, 한 회를 버티는 체감이 너무 길지 않게 한 절충이다. 지구력·피로는 연타 30초가 따로 본다.
 */
export const BAR_MS = 4000;

/**
 * 떼기 칸. 막대 오른쪽 끝에 붙어 있고, 채움이 같은 속도로 그 안까지 이어진다
 * (닿았다고 멈추거나 튕기지 않는다 — 2026-12-22). 칸을 다 채우는 데 걸리는 시간.
 * 칸 입구(BAR_MS)에 닿은 순간이 "떼라" 신호이고, 떼기까지 걸린 시간은 그때부터 잰다.
 * 막대에서 칸이 차지하는 비율을 20%로 유지하도록 BAR_MS 의 1/4 로 둔다.
 */
export const RELEASE_ZONE_MS = 1000;

/** 막대 전체를 채우는 시간 */
export const TOTAL_MS = BAR_MS + RELEASE_ZONE_MS;

/** 막대에서 떼기 칸이 차지하는 비율 (%). 화면 배치와 시간이 같은 값에서 나온다 */
export const RELEASE_ZONE_PERCENT = (RELEASE_ZONE_MS / TOTAL_MS) * 100;

/** 뗀 뒤 다음 회차 준비까지. 막대가 비워진 상태로 잠깐 둔다 */
export const NEXT_DELAY_MS = 800;

export interface HoldReleaseBlock {
  key: 'practice' | 'main';
  practice: boolean;
  trialCount: number;
}

export const HOLD_RELEASE_BLOCKS: readonly HoldReleaseBlock[] = [
  { key: 'practice', practice: true, trialCount: 1 },
  { key: 'main', practice: false, trialCount: 3 },
];
