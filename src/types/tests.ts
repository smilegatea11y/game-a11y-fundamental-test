/**
 * 역량 테스트 결과 (SYSTEM_SPEC 4).
 *
 * 테스트는 계속 늘어난다. 새 테스트를 추가할 때는
 *  1. 아래 TestDataMap 에 `테스트id: 결과타입` 한 줄을 넣고
 *  2. src/tests/registry.ts 에 정의(대상 조건 포함)를 넣고
 *  3. src/screens/tests/testComponents.ts 의 TEST_COMPONENTS 에 화면을,
 *     src/sandbox/resultViews.tsx 의 RESULT_VIEWS 에 단독 화면 결과 표시를 연결하고
 *  4. SESSION_SCHEMA_VERSION 을 올린다
 * 이 파일의 나머지 타입은 TestDataMap 에서 파생되므로 건드리지 않는다.
 */

import type { ViewingSetup, ViewingSetupDraft } from './viewingSetup';

/* ── 공통 ──────────────────────────────────────────────────────────────────── */

/**
 * 실제로 들어온 입력의 종류. 이벤트에서 읽은 값이다.
 *
 * 모든 테스트는 키보드·마우스 조건으로 고정한다 (src/lib/deviceSupport.ts).
 * 스위치·아이트래커 같은 보조기기도 운영체제에서 키보드·마우스로 들어온다.
 * 세부 기기는 기기 사양(DeviceSpec.inputDevices)에 따로 남아 있다.
 */
export type InputKind = 'keyboard' | 'mouse';

/** 테스트를 건너뛴 이유. 화면 문구는 data/testCopy.ts. */
export type SkipReason = 'cannotPerceive' | 'cannotInput' | 'unwell' | 'other';

/**
 * 측정 환경. 결과 해석에 필요한 값만 남긴다 (브라우저 식별 문자열은 남기지 않는다).
 *
 * frameIntervalMs — 화면 한 장이 바뀌는 간격의 중앙값. 자극이 화면에 나타난
 *   시각은 이 간격 단위로만 알 수 있으므로, 측정값의 정밀도가 이 값에 묶인다.
 *   기기사양에서 고른 주사율과 비교해 검증할 수도 있다.
 * devicePixelRatio·viewport — 브라우저 확대/축소가 걸려 있었는지 사후에 확인한다.
 *   자극 크기는 px 로 고정했지만 브라우저 확대는 막을 수 없다.
 */
export interface MeasurementEnvironment {
  frameIntervalMs: number | null;
  devicePixelRatio: number;
  viewportWidth: number;
  viewportHeight: number;
}

/* ── 반응속도 ──────────────────────────────────────────────────────────────── */

/**
 * hit     — 시간 안에 반응
 * miss    — 반응 시간 제한 안에 입력이 없음
 * invalid — 신호 전 입력이 한 회차에서 상한을 넘어 그 회차를 포기함
 */
export type TrialOutcome = 'hit' | 'miss' | 'invalid';

export interface ReactionTrial {
  /** 1부터 */
  index: number;
  outcome: TrialOutcome;
  /** 반응시간(ms, 소수 첫째 자리). hit 일 때만 값이 있다. */
  rtMs: number | null;
  /** 이 회차에서 신호까지 기다린 시간(ms) */
  foreperiodMs: number;
  /** 이 회차에서 신호 전에(또는 신호 직후 100ms 안에) 누른 횟수 */
  falseStarts: number;
  inputKind: InputKind | null;
  /** 키 코드(예: Space) 또는 버튼 번호. 어느 키를 눌렀는지 외의 정보는 없다. */
  inputDetail: string | null;
}

export interface ReactionTimeSummary {
  hitCount: number;
  missCount: number;
  invalidCount: number;
  falseStartCount: number;
  medianMs: number | null;
  meanMs: number | null;
  /** 표본 표준편차 (n-1). 반응이 2회 미만이면 null. */
  sdMs: number | null;
  minMs: number | null;
  maxMs: number | null;
}

export interface ReactionTimeResult {
  /** 측정 조건 버전 (tests/reactionTime/config.ts 의 REACTION_TIME_PROTOCOL) */
  protocol: string;
  trials: ReactionTrial[];
  summary: ReactionTimeSummary;
  environment: MeasurementEnvironment;
}

/* ── 선택 반응속도 ─────────────────────────────────────────────────────────── */

/**
 * 키는 KeyboardEvent.code 로 다룬다 (예: KeyR, Digit3). 글자(key)가 아니라 키보드의
 * 물리적 위치라서 한/영 입력 상태와 상관없이 같은 키로 판단된다.
 * 숫자패드 숫자는 위쪽 숫자 줄과 같은 키로 인정한다 (원래 코드는 inputDetail 에 남는다).
 */
export type KeyCode = string;

/**
 * hit     — 시간 안에 화면에 나온 키
 * error   — 시간 안에 다른 키 (반응 키 목록 안의 키)
 * miss    — 반응 시간 제한 안에 반응 키 입력이 없음
 * invalid — 신호 전 입력이 한 회차에서 상한을 넘어 그 회차를 포기함
 */
export type ChoiceOutcome = 'hit' | 'error' | 'miss' | 'invalid';

export interface ChoiceTrial {
  /** 블록 안에서 1부터 */
  index: number;
  /** 나올 수 있는 키의 수 (34 = 영문 24 + 숫자 10) */
  choices: number;
  target: KeyCode;
  outcome: ChoiceOutcome;
  /**
   * 누른 키. hit·error 일 때만 (숫자패드는 숫자 줄 코드로 바꿔 적는다). crt-v2 부터는 반응 키가
   * 아닌 키(Space·KeyI·Comma 등)도 그대로 들어온다
   */
  response: KeyCode | null;
  /** 반응시간(ms, 소수 첫째 자리). hit·error 일 때만 — 틀린 반응도 시간을 남긴다 */
  rtMs: number | null;
  foreperiodMs: number;
  falseStarts: number;
  /** 실제로 들어온 키 코드 그대로 (예: Numpad3) */
  inputDetail: string | null;
}

export interface ChoiceBlockSummary {
  choices: number;
  trialCount: number;
  hitCount: number;
  errorCount: number;
  missCount: number;
  invalidCount: number;
  falseStartCount: number;
  /** 오답률 = error / (hit + error). 반응이 없으면 null. 소수 셋째 자리 */
  errorRate: number | null;
  /** 맞힌 회차의 반응시간 */
  medianMs: number | null;
  meanMs: number | null;
  sdMs: number | null;
}

/**
 * 선택지가 하나뿐인 단순 반응속도와의 차이(불확실성 비용)는 두 테스트 결과를
 * 함께 보는 시스템 B 에서 계산한다. 여기서는 이 테스트 안의 값만 남긴다.
 *
 * 키 위치(손·줄)별로 나눠 보지 않는다. 한 번에 키 하나를 누르는 것으로는 손을
 * 뻗는 거리나 한 손 사용의 어려움이 드러나지 않는다 — 그건 떨어진 키를 연달아
 * 누르거나 한 키를 누른 채 다른 키를 누르는 테스트에서 본다 (docs/test-candidates.md).
 */
export type ChoiceReactionSummary = ChoiceBlockSummary;

export interface ChoiceReactionResult {
  /** 측정 조건 버전 (tests/choiceReaction/config.ts 의 CHOICE_REACTION_PROTOCOL) */
  protocol: string;
  /** 본측정 회차만. 연습은 남기지 않는다 */
  trials: ChoiceTrial[];
  summary: ChoiceReactionSummary;
  environment: MeasurementEnvironment;
}

/* ── 테스트 목록 ───────────────────────────────────────────────────────────── */

/** 테스트 id → 결과 타입. 새 테스트는 여기에 한 줄 추가한다. */
/* ── 조준 클릭 (포인팅) ────────────────────────────────────────────────────── */

/**
 * hit     — 표적 안을 클릭
 * miss    — 표적 밖을 클릭 (그래도 다음 표적으로 넘어간다 — ISO 9241-411 방식)
 * timeout — 제한 시간 안에 클릭하지 못해 다음 표적으로 넘김
 */
export type PointingOutcome = 'hit' | 'miss' | 'timeout';

/**
 * 커서 경로 지표 (MacKenzie, Kauppinen & Silfverberg 2001). 경로 원본(좌표 목록)은
 * 남기지 않는다 — 회차마다 수백 개라 결과 파일이 커진다. 대신 경로의 모양을 숫자로 줄인다.
 * "과제 축" = 이전 표적 중심 → 이번 표적 중심을 잇는 직선.
 */
export interface PointingPath {
  /** 커서가 실제로 움직인 거리(px). 직선 거리보다 길수록 돌아서 간 것이다 */
  lengthPx: number;
  /** 표적 안으로 들어간 횟수. 2 이상이면 들어갔다 나왔다 다시 들어간 것 (TRE = 값 − 1) */
  targetEntries: number;
  /** 시작부터 표적 안에 처음 들어가기까지(ms). 이 값과 이동 시간의 차이가 표적 위에서 머뭇거린 시간이다 */
  firstEntryMs: number | null;
  /** MDC — 축에서 옆으로 움직이는 방향이 바뀐 횟수 (흔들림·떨림) */
  perpendicularChanges: number;
  /** ODC — 축 방향으로 앞뒤가 바뀐 횟수 (지나쳤다가 되돌아오기) */
  axialChanges: number;
  /** MV — 축에서 벗어난 거리의 표준편차(px). 경로가 얼마나 들쭉날쭉한가 */
  variabilityPx: number | null;
  /** ME — 축에서 벗어난 거리 절댓값의 평균(px) */
  errorPx: number | null;
  /** MO — 축에서 벗어난 거리의 평균(px, 부호 있음). 한쪽으로 치우쳐 가는가 */
  offsetPx: number | null;
  /** 계산에 쓴 커서 위치 표본 수. 마우스 보고 빈도가 낮으면 적다 */
  sampleCount: number;
}

export interface PointingTrial {
  /** 블록 안에서 1부터 */
  index: number;
  targetWidthPx: number;
  /** 이전 표적 중심 → 이번 표적 중심 거리(px) */
  amplitudePx: number;
  outcome: PointingOutcome;
  /** 앞 회차가 시간 초과였는가. 시작점이 표적이 아니므로 처리량 계산에서 뺀다 */
  afterTimeout: boolean;
  /** 시작(앞 클릭)부터 이번 클릭까지(ms, 소수 첫째 자리). timeout 이면 null */
  movementMs: number | null;
  /** 클릭 지점 − 표적 중심을 과제 축 방향으로 잰 값(px). + 는 지나친 쪽 */
  endAlongPx: number | null;
  /** 클릭 지점 − 표적 중심을 축에 수직으로 잰 값(px) */
  endAcrossPx: number | null;
  /** 실제 이동(앞 클릭 지점 → 이번 클릭 지점)을 축에 투영한 거리(px). 유효 거리 계산용 */
  movedAlongPx: number | null;
  path: PointingPath;
}

export interface PointingBlockSummary {
  targetWidthPx: number;
  amplitudePx: number;
  /** 명목 난이도 ID = log2(거리 / 크기 + 1), bits */
  nominalId: number;
  trialCount: number;
  hitCount: number;
  missCount: number;
  timeoutCount: number;
  /** miss / (hit + miss) */
  errorRate: number | null;
  meanMovementMs: number | null;
  /** 유효 폭 We = 4.133 × 클릭 지점(축 방향)의 표준편차 */
  effectiveWidthPx: number | null;
  /** 유효 거리 Ae = 실제 이동 거리(축 투영)의 평균 */
  effectiveAmplitudePx: number | null;
  /** 유효 난이도 IDe = log2(Ae / We + 1) */
  effectiveId: number | null;
  /** 처리량 = IDe / 평균 이동 시간(초), bits/s */
  throughputBps: number | null;
}

export interface PointingSummary {
  /** 표적 크기별 (큰 것 → 작은 것) */
  blocks: PointingBlockSummary[];
  /** 블록별 처리량의 평균 (Soukoreff & MacKenzie 2004) */
  throughputBps: number | null;
  errorRate: number | null;
  timeoutCount: number;
  meanMovementMs: number | null;
  /** 표적에 다시 들어간 횟수(TRE)의 회차 평균 */
  meanTargetReEntries: number | null;
  /** 경로 흔들림(MV)의 회차 평균 */
  meanVariabilityPx: number | null;
}

export interface PointingResult {
  /** 측정 조건 버전 (tests/pointing/config.ts 의 POINTING_PROTOCOL) */
  protocol: string;
  /** 본측정 회차만. 연습은 남기지 않는다 */
  trials: PointingTrial[];
  summary: PointingSummary;
  environment: MeasurementEnvironment;
}

/* ── 키 조합 ───────────────────────────────────────────────────────────────── */

/**
 * KeyboardEvent.code (예: KeyW, Space, Digit1). 단 왼쪽·오른쪽 Shift 는 'Shift' 하나로,
 * 숫자패드 숫자는 숫자 줄 숫자로 본다. 마우스 왼쪽 버튼은 'Mouse0'.
 * 실제로 어느 쪽 Shift 였는지는 events 에 원래 코드로 남는다.
 */
export type ComboInput = string;

/**
 * 1부 (누른 채로 누르기, C4·M3) — 종류마다 위치가 다른 조합 3개 (tests/keyCombo/config.ts)
 *   near2    — 한 손으로 누르는 가까운 두 키 (예: Shift+W, D+F)
 *   far2     — 크게 벌리거나 두 손으로 누르는 먼 두 키 (예: S+L, Z+5)
 *   three    — 한 손 세 키 (예: Q+E+R)
 *   keyMouse — 키 + 마우스 클릭, 두 손 협응 (예: Space+클릭)
 * 2부 (순서대로 누르기, M6)
 *   seqNear  — 붙어 있는 세 키 (1→2→3, X→C→V)
 *   seqFar   — 떨어진 세 키 (1→5→9, Z→T→5)
 */
export type ComboKind = 'near2' | 'far2' | 'three' | 'keyMouse' | 'seqNear' | 'seqFar';

/**
 * hit     — 시간 안에 완성
 * error   — 조합에 없는 키를 누름 (2부는 순서가 틀린 것도)
 * miss    — 5초 안에 완성하지 못함
 * invalid — 신호 전 입력이 한 회차에서 상한을 넘어 그 회차를 포기함
 */
export type ComboOutcome = 'hit' | 'error' | 'miss' | 'invalid';

/** 신호 후 들어온 입력 하나. 원래 코드(ShiftLeft 등)로 남긴다 */
export interface ComboEvent {
  type: 'down' | 'up';
  input: string;
  /** 신호가 나타난 때부터(ms) */
  atMs: number;
}

export interface ComboTrial {
  part: 'hold' | 'sequence';
  /** 부 안에서 1부터 */
  index: number;
  kind: ComboKind;
  target: ComboInput[];
  outcome: ComboOutcome;
  /** 신호 → 첫 입력(ms). 읽고 준비하는 시간 */
  rtMs: number | null;
  /** 첫 입력 → 완성(ms). 손이 실제로 해내는 시간. hit 일 때만 */
  execMs: number | null;
  /** 2부: 키 사이 간격(ms) [1→2, 2→3]. 누른 데까지만 */
  interKeyMs: number[] | null;
  /** 1부: 완성 전에 조합의 키를 뗀 횟수 (계속 시도할 수 있다 — 게임에서도 다시 누르면 된다) */
  earlyReleases: number;
  /** Shift 를 누른 채가 아니라 고정 키(Sticky Keys) 상태로 인정했는가 */
  shiftLatched: boolean;
  /** error 일 때 누른 입력 (원래 코드) */
  wrongInput: string | null;
  foreperiodMs: number;
  falseStarts: number;
  /** 신호 후 입력 기록 (자동 반복 제외, 최대 40개) */
  events: ComboEvent[];
}

export interface ComboKindSummary {
  kind: ComboKind;
  trialCount: number;
  hitCount: number;
  errorCount: number;
  missCount: number;
  invalidCount: number;
  /** 맞힌 회차의 첫 입력까지 시간 중앙값 */
  medianRtMs: number | null;
  /** 맞힌 회차의 실행 시간 중앙값 */
  medianExecMs: number | null;
  earlyReleaseCount: number;
  shiftLatchedCount: number;
}

/**
 * 종류별로만 요약한다. 가까운 것과 먼 것의 차이("거리 비용") 같은 비교는
 * 시스템 B 에서 계산한다. 회차별 입력 기록은 trials 에 있다.
 */
export interface ComboSummary {
  kinds: ComboKindSummary[];
  falseStartCount: number;
}

export interface KeyComboResult {
  /** 측정 조건 버전 (tests/keyCombo/config.ts 의 KEY_COMBO_PROTOCOL) */
  protocol: string;
  /** 본측정 회차만 (1부 → 2부 순서). 연습은 남기지 않는다 */
  trials: ComboTrial[];
  summary: ComboSummary;
  environment: MeasurementEnvironment;
}

/* ── 연타 ──────────────────────────────────────────────────────────────────── */

/**
 * 연타 한 회(블록). 스페이스바를 처음 누른 순간부터 durationMs 동안.
 * 누른 횟수는 "떼었다가 다시 누른 것"만 센다 (누른 채 두면 생기는 자동 반복은 빼고).
 */
export interface TappingBlockResult {
  key: 'burst' | 'sustained';
  durationMs: number;
  tapCount: number;
  /** tapCount / 초 */
  tapsPerSecond: number;
  /** 누름 사이 간격 (앞 누름 → 다음 누름) */
  meanIntervalMs: number | null;
  sdIntervalMs: number | null;
  /** 변동계수 = 표준편차 / 평균. 클수록 간격이 들쭉날쭉하다 (떨림·불수의 운동) */
  cvInterval: number | null;
  /** 한 번 누를 때 키를 누르고 있던 시간의 중앙값. 길면 떼는 동작이 느린 것이다 */
  medianPressMs: number | null;
  /** 시간을 셋으로 나눈 앞 구간·뒤 구간의 누른 횟수 */
  firstThirdCount: number;
  lastThirdCount: number;
  /** 감소율 = 1 − 뒤 / 앞. 클수록 뒤로 갈수록 느려졌다 (피로) */
  declineRatio: number | null;
  /** 스페이스바가 아닌 키를 누른 횟수 (세지 않는다) */
  otherKeyCount: number;
  /** 누름 사이 간격 전체(ms). 시간대별 변화를 시스템 B 에서 볼 수 있게 남긴다 */
  intervalsMs: number[];
  /** 누름마다 누르고 있던 시간(ms). 시간이 끝날 때 아직 누르고 있었으면 null */
  pressMs: (number | null)[];
}

export interface TappingSummary {
  /** 10초 회의 초당 횟수 — 최대 빠르기 */
  burstTapsPerSecond: number | null;
  /** 30초 회의 초당 횟수 */
  sustainedTapsPerSecond: number | null;
  /** 30초 회의 감소율 — 피로 */
  sustainedDecline: number | null;
  /** 10초 회의 간격 변동계수 */
  burstCvInterval: number | null;
}

export interface TappingResult {
  /** 측정 조건 버전 (tests/tapping/config.ts 의 TAPPING_PROTOCOL) */
  protocol: string;
  /** 본측정 블록만 (연습 제외) */
  blocks: TappingBlockResult[];
  summary: TappingSummary;
  environment: MeasurementEnvironment;
}

/* ── 누르고 떼기 ────────────────────────────────────────────────────────────── */

/** 한 회. 막대가 다 찰 때까지(barMs) 누르고 있다가, 다 차면 바로 뗀다 */
export interface HoldTrial {
  index: number;
  /** 누르고 있던 시간 (누른 순간 → 뗀 순간) */
  heldMs: number;
  /** 막대가 다 찰 때까지 버텼는가 */
  reachedEnd: boolean;
  /** 다 찬 화면이 나온 순간 → 뗀 순간. 일찍 뗐으면 null */
  releaseLatencyMs: number | null;
  /** 누르는 동안 스페이스바가 아닌 키를 누른 횟수 */
  otherKeyCount: number;
}

export interface HoldReleaseSummary {
  trialCount: number;
  /** 끝까지 버틴 회 수 */
  reachedCount: number;
  /** 가장 짧게 누르고 있던 시간 — 버티는 힘의 하한 */
  minHeldMs: number | null;
  /** 다 찬 뒤 떼기까지 걸린 시간 */
  medianReleaseLatencyMs: number | null;
  maxReleaseLatencyMs: number | null;
}

export interface HoldReleaseResult {
  /** 측정 조건 버전 (tests/holdRelease/config.ts 의 HOLD_RELEASE_PROTOCOL) */
  protocol: string;
  /** 떼기 칸 입구까지 걸리는 시간 = "떼라" 신호 시각 */
  barMs: number;
  /** 떼기 칸을 다 채우는 데 걸리는 시간 (칸 입구 → 막대 끝) */
  releaseZoneMs: number;
  /** 본측정만 (연습 제외) */
  trials: HoldTrial[];
  summary: HoldReleaseSummary;
  environment: MeasurementEnvironment;
}

/* ── 청각 공통 ──────────────────────────────────────────────────────────────── */

/**
 * 듣는 방법 = 지금 소리가 들어오는 경로. 청각 테스트 안내에서 참여자가 고른다.
 * 보청기를 쓰는 사람도 그날은 스피커로 들을 수 있어서 장애정보로는 알 수 없다.
 * 어느 귀가 들리는지·어느 쪽에 보청기/인공와우를 쓰는지는 3단계 장애정보에 이미 있으므로
 * (oneSideDeaf·hearingAid·cochlearImplant 의 좌우) 여기서 다시 묻지 않는다 (2026-12-23).
 * 보청기·인공와우 연결은 장애정보와 겹치는 민감정보다 — 결과 CSV 를 만들 때
 * 이 값은 result_ 가 아니라 info_ 묶음에 둔다 (철회 시 지워져야 한다. CLAUDE.md "데이터 흐름").
 */
export type ListeningMethod = 'speaker' | 'headphones' | 'hearingAid' | 'cochlearImplant' | 'other';

export interface AudioSetup {
  method: ListeningMethod;
}

/**
 * 소리 출력 환경. 블루투스·보청기 스트리밍은 출력 지연이 수십~수백 ms 붙을 수 있다.
 * onsetClock — 소리가 난 시각을 어떻게 잡았는가.
 *   outputTimestamp: 브라우저가 알려 준 출력 시각 (출력 지연 반영)
 *   estimate: 그 기능이 없어 지연값으로 추정
 */
export interface AudioEnvironment {
  sampleRate: number | null;
  baseLatencyMs: number | null;
  outputLatencyMs: number | null;
  onsetClock: 'outputTimestamp' | 'estimate';
}

/* ── 소리 반응속도 ─────────────────────────────────────────────────────────── */

/** 소리 종류 (tests/audio.ts SOUND_TYPES). low 둥 · mid 띵 · high 삐 · noise 칙 */
export type SoundType = 'low' | 'mid' | 'high' | 'noise';

/** 반응속도 회차에 그 회차의 소리 종류를 더한다 */
export interface SoundReactionTrial extends ReactionTrial {
  sound: SoundType;
}

export interface SoundTypeSummary {
  sound: SoundType;
  trialCount: number;
  hitCount: number;
  missCount: number;
  medianMs: number | null;
}

/**
 * 반응속도(rt-v1)와 같은 구조. 시각 반응속도와의 차이가 핵심 지표이므로 요약 모양을
 * 똑같이 두고(차이는 시스템 B 에서 계산), 소리 종류별 요약을 더한다.
 */
export interface SoundReactionResult {
  /** 측정 조건 버전 (tests/soundReaction/config.ts 의 SOUND_REACTION_PROTOCOL) */
  protocol: string;
  trials: SoundReactionTrial[];
  summary: ReactionTimeSummary;
  /** 소리 종류별 (SOUND_TYPES 순서) */
  bySound: SoundTypeSummary[];
  /** 부분마다 남긴다 — 새로고침 뒤 이어서 하면 출력 장치가 바뀌어 있을 수 있다 */
  audio: AudioEnvironment;
  environment: MeasurementEnvironment;
}

/* ── 청각 공통: 계단법 ─────────────────────────────────────────────────────── */

/**
 * 계단법 요약 (tests/hearing/staircase.ts). 값이 클수록 쉬운 쪽이다
 * (H2 좌우 차이 dB, H3 신호 대 소음 비율 dB).
 */
export interface StaircaseSummary {
  /** 마지막 반전 지점들의 평균. 반전이 2번 미만이면 null */
  thresholdDb: number | null;
  /** 방향이 바뀐 지점의 값, 순서대로 */
  reversalLevels: number[];
  /** 역치 평균에 쓴 반전 개수 */
  reversalsUsed: number;
  /** floor — 하한에서 연달아 맞혀 끝남 (stopAtMinAfter). 이때 역치는 하한 값이다 */
  stoppedBy: 'reversals' | 'maxTrials' | 'floor';
  /** 가장 어려운 값(하한)에 닿은 적이 있는가 — 역치가 그보다 낮을 수 있다 */
  reachedMin: boolean;
  /** 가장 쉬운 값(상한)에서도 틀린 적이 있는가 — 가장 쉬운 조건도 어려웠다 */
  missedAtMax: boolean;
}

/** 두 개 이상 중에서 고르는 회차의 공통 모양 (H2·H3) */
export interface ChoiceTrialBase<A extends string> {
  /** 1부터. 연습·본측정 따로 센다 */
  index: number;
  /** 정답 */
  target: A;
  /** null = 응답 없음 (소리 뒤 5초 동안 답하지 않아 넘어감). 계단법에서는 틀림으로 친다 */
  answer: A | null;
  correct: boolean;
  /** 소리(H3 는 효과음)가 나온 순간부터 답까지 (ms). 빠르기가 아니라 정확도를 보는 값이라 참고용 */
  rtMs: number | null;
  inputKind: InputKind | null;
  inputDetail: string | null;
  /** 소리가 나오기 전에 누른 횟수 (답으로 치지 않는다) */
  earlyInputs: number;
  /** 답을 기다리는 동안 답이 아닌 키를 누른 횟수 (답으로 치지 않는다, 보조 키 제외). 2026-12-31 부터 */
  otherKeys: number;
  /**
   * "안 보여요"를 골랐다 (보기 테스트만, see-v2 부터). 이때 answer 는 null, correct 는 false —
   * 계단법에서는 틀림으로 친다. "안 보여요"가 없는 테스트에는 이 값이 없다
   */
  passed?: boolean;
}

/* ── H2 소리 방향 ──────────────────────────────────────────────────────────── */

export type Ear = 'left' | 'right';

export interface DirectionTrial extends ChoiceTrialBase<Ear> {
  /** 작은 쪽 귀가 큰 쪽보다 몇 dB 작았나. null = 한쪽 귀에만 (연습) */
  deltaDb: number | null;
}

export interface DirectionResult {
  /** tests/hearing/direction.ts 의 DIRECTION_PROTOCOL */
  protocol: string;
  /** 연습 2회 — 한쪽 귀에만 나는 소리. 둘 다 틀리면 좌우가 나뉘어 들리지 않는 환경일 수 있다 */
  practice: DirectionTrial[];
  trials: DirectionTrial[];
  /** 대표 수치: 구분할 수 있는 최소 좌우 차이 (dB) */
  staircase: StaircaseSummary;
  summary: { leftCount: number; leftCorrect: number; rightCount: number; rightCorrect: number; noResponseCount: number };
  audio: AudioEnvironment;
  environment: MeasurementEnvironment;
}

/* ── H3 효과음 구분 ────────────────────────────────────────────────────────── */

/** up ↗ 올라가는 소리 · down ↘ 내려가는 소리 · double •• 두 번 울리는 소리 (tests/audio.ts) */
export type EffectSound = 'up' | 'down' | 'double';

export interface EffectTrial extends ChoiceTrialBase<EffectSound> {
  /** 효과음이 배경 잡음보다 몇 dB 컸나. null = 잡음 없음 */
  snrDb: number | null;
}

export interface EffectSoundSummary {
  sound: EffectSound;
  trialCount: number;
  correctCount: number;
}

/** H3-1 소음 없이 — 소리끼리 구분 자체가 되는가 */
export interface EffectIdResult {
  protocol: string;
  practice: EffectTrial[];
  trials: EffectTrial[];
  summary: EffectSummary;
  audio: AudioEnvironment;
  environment: MeasurementEnvironment;
}

export interface EffectSummary {
  trialCount: number;
  correctCount: number;
  noResponseCount: number;
  bySound: EffectSoundSummary[];
}

/** H3-2 소음 속 — 대표 수치는 SNR 역치 (dB). 낮을수록 소음 속에서 잘 듣는 것 */
export interface EffectInNoiseResult {
  protocol: string;
  /** 배경 잡음 크기 (기준 대비 dB) */
  noiseDb: number;
  practice: EffectTrial[];
  trials: EffectTrial[];
  staircase: StaircaseSummary;
  summary: EffectSummary;
  audio: AudioEnvironment;
  environment: MeasurementEnvironment;
}

/* ── H4 높낮이별 작은 소리 ─────────────────────────────────────────────────── */

export interface ToneTrial {
  /** 1부터. 연습·본측정 따로 센다 */
  index: number;
  hz: number;
  /** 기준 대비 dB (0 이하) */
  levelDb: number;
  heard: boolean;
  /** 소리 시작부터 누를 때까지 (ms). 못 들었으면 null */
  rtMs: number | null;
}

/**
 * found               — 올라가며 들린 지점 2번의 평균
 * notHeardAtReference — 기준 크기(0 dB)에서도 들리지 않았다. 더 키우지 않는다
 * belowFloor          — 가장 작은 소리(하한)까지 들렸다. 역치는 하한보다 낮다
 * maxTrials           — 횟수 상한. 들린 지점이 1번이면 그 값, 없으면 null
 */
export type ToneThresholdStatus = 'found' | 'notHeardAtReference' | 'belowFloor' | 'maxTrials';

export interface ToneThreshold {
  hz: number;
  /** 기준 대비 들리는 최소 크기 (dB). 같은 사람 안에서 주파수끼리 비교하는 값이다 — dB HL 이 아니다 */
  thresholdDb: number | null;
  status: ToneThresholdStatus;
  /** 올라가다 처음 들린 지점들 */
  ascendingHits: number[];
  presentations: number;
  /** 소리가 없는데 누른 횟수 */
  falseAlarms: number;
}

export interface QuietToneResult {
  protocol: string;
  practice: ToneTrial[];
  trials: ToneTrial[];
  thresholds: ToneThreshold[];
  falseAlarmCount: number;
  audio: AudioEnvironment;
  environment: MeasurementEnvironment;
}

/* ── 청각 테스트 (H1~H4 시리즈) ───────────────────────────────────────────── */

/**
 * 청각 테스트는 부분 여러 개를 끊지 않고 이어서 하는 테스트 하나다 (2026-12-23).
 * 소리 크기 맞추기·듣는 방법은 맨 처음 한 번만 하고, 끝낸 부분은 바로 저장해서
 * 새로고침해도 다음 부분부터 이어진다 (TestsState.progress.hearing).
 *
 * 부분을 새로 만들면 HearingPartId 와 HearingPartDataMap 에 한 줄씩 넣는다.
 *   reaction      — H1 소리 반응속도
 *   direction     — H2 소리 방향
 *   effectId      — H3-1 효과음 구분 (소음 없이)
 *   effectInNoise — H3-2 효과음 구분 (소음 속)
 *   quietTone     — H4 높낮이별 작은 소리
 */
export type HearingPartId = 'reaction' | 'direction' | 'effectId' | 'effectInNoise' | 'quietTone';

export interface HearingPartDataMap {
  reaction: SoundReactionResult;
  direction: DirectionResult;
  effectId: EffectIdResult;
  effectInNoise: EffectInNoiseResult;
  quietTone: QuietToneResult;
}

export type HearingPartRecord<P extends HearingPartId = HearingPartId> =
  | {
      status: 'completed';
      finishedAt: string;
      /** 이 부분 본측정을 시작한 횟수. 2 이상이면 그만뒀다가 다시 한 것이다 */
      runCount: number;
      data: HearingPartDataMap[P];
    }
  | {
      status: 'skipped';
      finishedAt: string;
      runCount: number;
      /** 청각 테스트 전체를 건너뛰며 남은 부분이 건너뛰어졌을 때만 있다. 부분 건너뛰기는 이유를 묻지 않는다 */
      skipReason?: SkipReason;
    };

export type HearingParts = { [P in HearingPartId]?: HearingPartRecord<P> };

/** 진행 중인 청각 테스트. 시리즈가 끝나면 TestRecord 로 옮기고 지운다 */
export interface HearingProgress {
  audioSetup: AudioSetup;
  parts: HearingParts;
  runCounts: Partial<Record<HearingPartId, number>>;
}

export interface HearingResult {
  /** 시리즈 구성 버전 (tests/hearing/config.ts). 부분마다 자기 측정 조건 버전이 따로 있다 */
  protocol: string;
  /** 민감정보 — 결과 CSV 에서는 info_ 묶음 (AudioSetup 주석) */
  audioSetup: AudioSetup;
  parts: HearingParts;
  /** 시리즈를 마친 시점의 화면 정보. 화면 갱신 간격은 부분별 environment 에 있다 */
  environment: MeasurementEnvironment;
}

/* ── 보기 테스트 (V1 크기 · V2 대비 시리즈) ───────────────────────────────── */

/**
 * 보기 테스트는 청각처럼 부분 여러 개를 이어서 하는 테스트 하나다 (2026-12-23).
 * 'C' 모양 고리의 트인 방향(위·아래·왼쪽·오른쪽)을 고른다.
 *   size          — 크기: 뚜렷한 고리를 점점 작게
 *   contrastDark  — 대비 · 어두운 바탕: 큰 고리를 바탕 밝기에 점점 가깝게
 *   contrastLight — 대비 · 밝은 바탕: 같음 (빛 번짐이 있으면 여기서 차이가 난다)
 */
export type SeeingPartId = 'size' | 'contrastDark' | 'contrastLight';

export type GapDirection = 'up' | 'down' | 'left' | 'right';

export interface RingTrial extends ChoiceTrialBase<GapDirection> {
  /** 계단법 값 (데시로그 = 10 × log10). 크기는 지름 px, 대비는 % 의 로그 */
  level: number;
  /** 고리 지름(CSS px) */
  diameterPx: number;
  /** 고리 회색값(0~255)과 실제 대비 (마이컬슨, %). 회색값이 정수라 계단법 값과 조금 다를 수 있다 */
  ringGray: number;
  contrastPct: number;
}

export interface SeeingPartResult {
  /** 측정 조건 버전 (tests/seeing/config.ts) */
  protocol: string;
  part: SeeingPartId;
  /** 바탕 회색값(0~255) */
  backgroundGray: number;
  practice: RingTrial[];
  trials: RingTrial[];
  /** 계단법 요약. 값은 데시로그 (thresholdDb 이름은 공용 타입이라 그대로 둔다) */
  staircase: StaircaseSummary;
  /** 역치를 사람이 읽는 단위로 바꾼 값. 크기는 지름 px, 대비 부분은 null */
  thresholdDiameterPx: number | null;
  /** 대비 역치 (%). 크기 부분은 null */
  thresholdContrastPct: number | null;
  /** 이 화면에서 낼 수 있는 가장 어려운 값 (크기: 최소 지름 px, 대비: 회색 한 단계의 대비 %) */
  floorValue: number;
  correctCount: number;
  noResponseCount: number;
  /** "안 보여요"를 고른 횟수 (see-v2 부터. 그 전 기록에는 없다) */
  unseenCount?: number;
  environment: MeasurementEnvironment;
}

export type SeeingPartRecord =
  | { status: 'completed'; finishedAt: string; runCount: number; data: SeeingPartResult }
  | { status: 'skipped'; finishedAt: string; runCount: number; skipReason?: SkipReason };

export type SeeingParts = Partial<Record<SeeingPartId, SeeingPartRecord>>;

/** 진행 중인 보기 테스트. 끝나면 TestRecord 로 옮기고 지운다 */
export interface SeeingProgress {
  parts: SeeingParts;
  runCounts: Partial<Record<SeeingPartId, number>>;
}

export interface SeeingResult {
  /** 시리즈 구성 버전 */
  protocol: string;
  parts: SeeingParts;
  environment: MeasurementEnvironment;
}

/* ── 글자 보기 (V7 글자 크기 · 글자 대비) ─────────────────────────────────── */

/**
 * 글자 보기 테스트는 세 부분으로 된 시리즈다 (2026-12-23, SYSTEM_SPEC 4-11).
 *   size     — 크기: 겨우 읽히는 크기와 한눈에 편하게 읽히는 가장 작은 크기를 각각 줄여 가며·키워 가며
 *              슬라이더로 맞춘다
 *   contrast — 대비: 크기를 고정하고 바탕 세 가지(어두운·밝은·게임 장면)에서 겨우 읽히는
 *              진하기를 흐리게 해 가며·진하게 해 가며 맞춘다
 *   style    — 표시 방식 고르기 (2026-12-24): 겨우 읽히는 크기의 1.5배 글자를 게임 장면 위에 두 가지
 *              방식(글자만·외곽선·반투명 판·노란 글자)으로 나란히 보여 주고 더 잘 읽히는 쪽을 고른다
 * 참여자 스스로의 판단이다 — 맞고 틀림이 없다.
 */
export type TextPartId = 'size' | 'contrast' | 'style';

/** 슬라이더로 맞추는 부분 (크기·대비) */
export type TextAdjustPartId = Exclude<TextPartId, 'style'>;

/** 겨우 읽힘 / 편하게 읽힘 */
export type TextCriterion = 'minimum' | 'comfortable';

/** 조절 시작점: 쉬운 쪽(크게·진하게)에서 줄여 감 / 어려운 쪽(작게·흐리게)에서 늘려 감 */
export type AdjustDirection = 'fromEasy' | 'fromHard';

export type TextBackground = 'dark' | 'light' | 'scene';

export interface TextAdjustment {
  /** 1부터. 부분 안에서 센다 */
  index: number;
  criterion: TextCriterion;
  direction: AdjustDirection;
  background: TextBackground;
  /** 보여준 문장 */
  phrase: string;
  /** 시작값과 고른 값. 크기 부분은 글자 크기(px), 대비 부분은 글자 회색값(0~255) */
  startValue: number;
  finalValue: number;
  /** 고른 글자 크기 (px) */
  fontSizePx: number;
  /** 고른 글자 회색값, 바탕(장면은 평균) 대비 — 마이컬슨 %, 웹 접근성 기준 대비비 N:1 */
  textGray: number;
  contrastPct: number;
  contrastRatio: number;
  /** "가장 크게(진하게) 해도 읽기 어려워요"를 눌렀다. 고른 값은 슬라이더 끝 값 */
  atLimit: boolean;
  /** 슬라이더를 움직인 횟수 (입력 이벤트 수, − / + 버튼 포함) */
  adjustCount: number;
  /** 그중 − / + 버튼으로 움직인 칸 수 */
  buttonAdjustCount: number;
  /** 이 회차를 시작해서 정하기까지 (ms) */
  durationMs: number;
  inputKind: InputKind | null;
}

/** 줄여 가며·늘려 가며 두 값의 요약. 크기는 기하평균, 대비는 대비(%)의 기하평균 */
export interface TextSettingSummary {
  /** 크기 부분: px / 대비 부분: 마이컬슨 % */
  value: number | null;
  /** 대비 부분만: 대비비 N:1 (평균 대비에 가장 가까운 회색값으로 환산) */
  contrastRatio: number | null;
  /** 두 값 중 하나라도 끝 값에서 "어려워요"를 눌렀다 */
  atLimit: boolean;
}

export interface TextPartResult {
  protocol: string;
  part: TextAdjustPartId;
  fontWeight: number;
  /** 대비 부분의 고정 글자 크기 (px)와 정한 방법. 크기 부분은 null */
  fixedFontSizePx: number | null;
  fixedFontSizeSource: 'default' | 'fromSize' | null;
  adjustments: TextAdjustment[];
  /** 크기 부분: 기준별 / 대비 부분: 바탕별 (겨우 읽힘 기준) */
  bySetting: Partial<Record<TextCriterion | TextBackground, TextSettingSummary>>;
  /** 측정 시점에 측정용 글꼴이 실제로 불러와져 있었는가. 아니면 기본 글꼴로 그려졌다 */
  fontLoaded: boolean;
  environment: MeasurementEnvironment;
}

/**
 * 게임 글씨의 표시 방식.
 *   plain   — 흰 글자만 (회색 242)
 *   outline — 흰 글자 + 어두운 외곽선
 *   plate   — 흰 글자 + 글자 뒤 반투명 어두운 판 (자막 배경)
 *   yellow  — 노란 글자만 (#ffd400)
 */
export type TextStyle = 'plain' | 'outline' | 'plate' | 'yellow';

/** 표시 방식 고르기의 두 크기. small = 겨우 읽히는 크기 그대로, large = 그 1.5배 */
export type StyleSizeTier = 'small' | 'large';

export interface TextStyleTrial {
  /** 1부터 */
  index: number;
  phrase: string;
  left: TextStyle;
  right: TextStyle;
  /** 더 잘 읽힌다고 고른 쪽. same = 비슷해요 */
  choice: 'left' | 'right' | 'same';
  /** 고른 방식. 비슷해요면 null */
  chosen: TextStyle | null;
  sizeTier: StyleSizeTier;
  /** 실제로 그린 글자 크기 (px). 반쪽 영역 너비에 안 들어가면 목표보다 작아진다 */
  fontSizePx: number;
  /** 보여 준 뒤 고르기까지 (ms) */
  durationMs: number;
  inputKind: InputKind | null;
}

/** 방식별 집계: 나온 횟수, 더 잘 읽힌다고 고른 횟수, 비슷해요 횟수 */
export interface TextStyleTally {
  shown: number;
  chosen: number;
  same: number;
}

export interface TextStyleResult {
  protocol: string;
  part: 'style';
  fontWeight: number;
  /** 기준 크기 (px) — 겨우 읽히는 크기 */
  baseFontSizePx: number;
  /** 기준 크기를 어디서: fromMinimum 겨우 읽히는 크기 / fromComfortable 편하게 읽히는 크기 ÷ 1.5 / default 크기 결과 없음 */
  fontSizeSource: 'fromMinimum' | 'fromComfortable' | 'default';
  /** 크기별 목표 글자 크기 (px) */
  targetFontSizesPx: Record<StyleSizeTier, number>;
  trials: TextStyleTrial[];
  /** 크기별 · 방식별 집계 */
  byStyle: Record<StyleSizeTier, Record<TextStyle, TextStyleTally>>;
  fontLoaded: boolean;
  environment: MeasurementEnvironment;
}

export type TextPartRecord =
  | { status: 'completed'; finishedAt: string; runCount: number; data: TextPartResult | TextStyleResult }
  | { status: 'skipped'; finishedAt: string; runCount: number; skipReason?: SkipReason };

export type TextParts = Partial<Record<TextPartId, TextPartRecord>>;

export interface TextProgress {
  parts: TextParts;
  runCounts: Partial<Record<TextPartId, number>>;
}

export interface TextResult {
  protocol: string;
  parts: TextParts;
  environment: MeasurementEnvironment;
}

/* ── 색 구분 (V3) ───────────────────────────────────────────────────────────── */

/**
 * 색 구분 테스트는 두 부분으로 된 시리즈다 (2026-12-23, SYSTEM_SPEC 4-10).
 *   plain     — V3-1 색 구분: 모자이크 판에서 색이 다른 둥근 영역이 어느 쪽인지 고른다
 *   corrected — V3-2 보정 화면: 같은 과제를 녹색약용 색 보정을 건 화면으로 (적록 쌍만)
 * 테두리가 없고, 조각마다 밝기를 흔들어 밝기로는 영역이 드러나지 않는다.
 */
export type ColorPartId = 'plain' | 'markers' | 'change' | 'corrected';

/**
 * 게임에 맞춘 두 부분 (2026-12-23 추가, 2026-12-24 둘 다 남기기로 확정):
 *   markers — 작은 표시 찾기: 어두운 장면 위 같은 모양의 표시 4개 중 색이 다른 하나 (크게·작게)
 *   change  — 색이 바뀌는 순간 알아채기: 표시가 같은 밝기의 다른 색으로 바뀌면 바로 누름 (반응속도)
 */
export type ColorMarkerSize = 'large' | 'small';

/** 색 쌍. 앞 5개는 검사 쌍, 뒤 2개는 비교 쌍 */
export type ColorPairId =
  | 'redGreen'
  | 'greenOrange'
  | 'bluePurple'
  | 'blueGreen'
  | 'yellowGray'
  | 'blueYellow'
  | 'lightness';

/** 보통 밝기 / 어두운 장면 */
export type ColorLevel = 'normal' | 'dark';

export interface ColorTrial extends ChoiceTrialBase<GapDirection> {
  pair: ColorPairId;
  level: ColorLevel;
  /** 다른 영역(정답)의 색이 쌍의 앞 색(a)인지 뒤 색(b)인지 */
  odd: 'a' | 'b';
  /** 판 바탕색·다른 영역 색 (보정 전, 밝기 흔들기 전 기준색 #rrggbb) */
  fieldHex: string;
  regionHex: string;
  /** 색 보정을 걸었는가 (V3-2) */
  corrected: boolean;
  /** 작은 표시 찾기만: 표시 크기와 지름 px (영역 판에서는 없다) */
  markerSize?: ColorMarkerSize;
  markerPx?: number;
}

export interface ColorCellSummary {
  correct: number;
  total: number;
  /** 맞힌 회차의 걸린 시간 중앙값 (ms) */
  medianRtMs: number | null;
}

export interface ColorPartResult {
  protocol: string;
  /** 고르기 부분만. 색 변화 알아채기는 ColorChangeResult */
  part: Exclude<ColorPartId, 'change'>;
  practice: ColorTrial[];
  trials: ColorTrial[];
  /** 쌍 × 밝기별. 그 조건 회차가 없으면 빠진다 */
  byPair: Partial<Record<ColorPairId, Partial<Record<ColorLevel, ColorCellSummary>>>>;
  /** 묶음별 — 적록 쌍 / 청황 쌍 / 비교 쌍 */
  byGroup: Partial<Record<'redGreen' | 'blueYellow' | 'control', ColorCellSummary>>;
  /** 작은 표시 찾기만: 크기별 */
  bySize?: Partial<Record<ColorMarkerSize, ColorCellSummary>>;
  correctCount: number;
  environment: MeasurementEnvironment;
}

/** 색 변화 알아채기의 한 회차 — 반응속도 회차에 색 정보를 더한다 */
export interface ColorChangeTrial extends ReactionTrial {
  pair: ColorPairId;
  /** 바뀌기 전·후 색 (#rrggbb) */
  fromHex: string;
  toHex: string;
}

export interface ColorChangeCell {
  total: number;
  hitCount: number;
  missCount: number;
  /** 맞게 누른 회차의 반응시간 중앙값 (ms) */
  medianRtMs: number | null;
}

export interface ColorChangeResult {
  protocol: string;
  part: 'change';
  practice: ColorChangeTrial[];
  trials: ColorChangeTrial[];
  byPair: Partial<Record<ColorPairId, ColorChangeCell>>;
  byGroup: Partial<Record<'redGreen' | 'blueYellow' | 'control', ColorChangeCell>>;
  environment: MeasurementEnvironment;
}

/**
 * notAssigned — 장애 정보에 따라 이 참여자에게는 내지 않은 부분 (V3-2: 파랑·노랑 또는
 * 대부분의 색이 어렵다고 답함). **이유는 남기지 않는다** — 결과 묶음은 철회해도 남으므로
 * 이유를 적으면 장애 정보가 결과 쪽으로 샌다 (CLAUDE.md "결과 CSV 열")
 */
export type ColorPartRecord =
  | { status: 'completed'; finishedAt: string; runCount: number; data: ColorPartResult | ColorChangeResult }
  | { status: 'skipped'; finishedAt: string; runCount: number; skipReason?: SkipReason }
  | { status: 'notAssigned' };

export type ColorParts = Partial<Record<ColorPartId, ColorPartRecord>>;

export interface ColorProgress {
  parts: ColorParts;
  runCounts: Partial<Record<ColorPartId, number>>;
}

export interface ColorResult {
  protocol: string;
  parts: ColorParts;
  environment: MeasurementEnvironment;
}

/* ── 주변 시야 + 무작위 표적 클릭 (V4) ─────────────────────────────────────── */

/** 화면 가운데에서 본 표적 방향. 화면 좌표라 아래가 down */
export type FieldDirection = 'right' | 'downRight' | 'down' | 'downLeft' | 'left' | 'upLeft' | 'up' | 'upRight';

/** near — 가운데와 가장자리 사이 중간쯤, far — 가장자리 가까이 */
export type FieldEccentricity = 'near' | 'far';

export type FieldSize = 'large' | 'small';

/**
 * hit     — 표적을 클릭함 (빗나간 클릭이 있었어도 결국 맞힘)
 * timeout — 제한 시간 안에 맞히지 못함 (못 찾았거나 못 맞힘)
 */
export type FieldOutcome = 'hit' | 'timeout';

export interface VisualFieldTrial {
  /** 1부터 */
  index: number;
  direction: FieldDirection;
  eccentricity: FieldEccentricity;
  size: FieldSize;
  targetSizePx: number;
  /** 가운데 시작점을 누른 뒤 표적이 나오기까지(ms) */
  foreperiodMs: number;
  /** 표적 중심 − 반응 영역 가운데(px). +x 오른쪽, +y 아래 */
  targetXPx: number;
  targetYPx: number;
  /** 표적 중심 − 가운데 거리를 영역 반너비·반높이로 나눈 값 (−1 ~ 1). 화면 크기가 달라도 비교된다 */
  targetXRatio: number;
  targetYRatio: number;
  /** 반응 영역 가운데 → 표적 중심 거리(px) */
  eccentricityPx: number;
  /** 표적이 나온 순간의 커서 → 표적 중심 거리(px) */
  startDistancePx: number;
  outcome: FieldOutcome;
  /**
   * 찾기·반응 시간: 표적이 나온 뒤 커서가 표적 쪽으로 움직이기 시작하기까지(ms).
   * 표적 방향으로 ONSET 기준(config) 이상 나아간 첫 표본. 움직이지 않았으면 null
   */
  onsetMs: number | null;
  /** 표적이 나온 뒤 맞히기까지(ms). timeout 이면 null */
  hitMs: number | null;
  /** 옮기기 시간 = hitMs − onsetMs */
  movementMs: number | null;
  /** 표적 밖을 누른 횟수 (표적이 나온 뒤) */
  missClicks: number;
  /** 표적이 나오기 전에 누른 횟수 (무시했다) */
  earlyClicks: number;
  /** 표적이 나온 순간의 커서 → 표적 경로 지표 (조준 클릭과 같은 계산) */
  path: PointingPath;
}

/** 묶음(방향·거리·크기)별 요약 */
export interface VisualFieldGroupSummary {
  key: string;
  trialCount: number;
  hitCount: number;
  /** 찾기·반응 시간 중앙값 (맞힌 회차) */
  medianOnsetMs: number | null;
  /** 맞히기까지 중앙값 */
  medianHitMs: number | null;
  medianMovementMs: number | null;
}

export interface VisualFieldSummary {
  trialCount: number;
  hitCount: number;
  timeoutCount: number;
  missClickCount: number;
  medianOnsetMs: number | null;
  medianHitMs: number | null;
  medianMovementMs: number | null;
  /** 왼쪽(왼·왼위·왼아래) / 오른쪽 / 위 / 아래. 대각선은 두 쪽에 다 들어간다 */
  bySide: VisualFieldGroupSummary[];
  byDirection: VisualFieldGroupSummary[];
  byEccentricity: VisualFieldGroupSummary[];
  bySize: VisualFieldGroupSummary[];
}

/**
 * 화면 정보. 반응 영역이 곧 브라우저 창 크기라, 창을 최대화했는지가 결과 해석에 들어간다.
 * 화면 크기는 CSS px (screen.width 등). 개인을 가리는 값이 아니다.
 */
export interface VisualFieldEnvironment extends MeasurementEnvironment {
  arenaWidthPx: number;
  arenaHeightPx: number;
  screenWidthPx: number;
  screenHeightPx: number;
  /** 작업 표시줄 등을 뺀 화면 크기 */
  screenAvailWidthPx: number;
  screenAvailHeightPx: number;
  /** 브라우저 창 바깥 크기 */
  windowOuterWidthPx: number;
  windowOuterHeightPx: number;
}

export interface VisualFieldResult {
  /** 측정 조건 버전 (tests/visualField/config.ts) */
  protocol: string;
  /** 본측정 회차만 */
  trials: VisualFieldTrial[];
  summary: VisualFieldSummary;
  environment: VisualFieldEnvironment;
}

/* ── 보이는 범위 (V4-2, 움직이는 점 시야 검사) ────────────────────────────── */

/** boundary = 경계 재기 · repeat = 같은 방향 다시 재기 · reaction = 반응시간 재기 (이미 보이는 곳에서 출발) */
export type FieldExtentTrialKind = 'boundary' | 'repeat' | 'reaction';

export interface FieldExtentTrial {
  /** 1부터 */
  index: number;
  kind: FieldExtentTrialKind;
  /** 0° = 오른쪽, 90° = 위 */
  angleDeg: number;
  foreperiodMs: number;
  /** 그 방향 가운데에서 영역 가장자리까지 (px). 화면이 허락하는 최대 거리 */
  edgeDistancePx: number;
  /** 점이 출발한 곳, 가운데에서 (px) */
  startDistancePx: number;
  /** seen = 보여서 누름 · notSeen = 가운데까지 와도 누르지 않음 */
  outcome: 'seen' | 'notSeen';
  /** 점이 나온 때부터 누를 때까지 (ms) */
  elapsedMs: number | null;
  /** 누른 순간 점의 위치, 가운데에서 (px). 반응 지연 보정 전 */
  pressDistancePx: number | null;
  /** 이 점이 나오기 전(대기·앞 회차 뒤)에 누른 횟수 */
  pressesBefore: number;
  inputKind: InputKind | null;
  inputDetail: string | null;
}

/**
 * 방향 하나의 경계.
 * edge    — 출발하자마자 보임 → "화면 끝까지 보임" (실제 시야는 화면보다 넓을 수 있다)
 * seen    — 화면 안에서 경계가 잡힘
 * notSeen — 가운데까지 와도 안 보임
 */
export interface FieldExtentMeridian {
  angleDeg: number;
  edgeDistancePx: number;
  status: 'edge' | 'seen' | 'notSeen';
  /** 누른 위치 (보정 전, px) */
  rawDistancePx: number | null;
  /** 반응 지연을 보정한 경계 (px) = 누른 위치 + 속도 × 반응시간 중앙값. 가장자리를 넘지 않는다 */
  boundaryPx: number | null;
  /** 경계 ÷ 가장자리 거리 (0~1) */
  boundaryRatio: number | null;
  /** 경계의 가운데 기준 좌표 (px, 오른쪽·위가 +) */
  boundaryX: number | null;
  boundaryY: number | null;
  /** 다시 잰 방향만: 다시 잰 경계와 차이 (px, 다시 잰 값 − 처음 값) */
  repeatBoundaryPx: number | null;
  repeatDiffPx: number | null;
}

/** 쪽별 평균 경계 비율 (0~1). 그 쪽 6방향의 경계 ÷ 가장자리, 화면 끝까지 = 1, 안 보임 = 0 */
export interface FieldExtentSideRatios {
  left: number;
  right: number;
  upper: number;
  lower: number;
}

export interface FieldExtentSummary {
  /**
   * 주요 값: 가운데를 볼 때 보이는 화면 면적 비율 (0~1).
   * 12방향 경계를 이은 다각형 넓이 ÷ 12방향 가장자리를 이은 다각형 넓이.
   * 시야 전체가 아니라 "이 화면에서 보이는 부분"이다
   */
  visibleAreaRatio: number;
  sideRatios: FieldExtentSideRatios;
  /** 반응시간 중앙값 (180~1500ms 만). 없으면 보정하지 않는다 */
  rtMedianMs: number | null;
  rtValidCount: number;
  /** 보정에 쓴 거리 = 속도 × 반응시간 중앙값 (px) */
  rtCorrectionPx: number;
  /** 12방향, 각도 순 */
  meridians: FieldExtentMeridian[];
  edgeCount: number;
  notSeenCount: number;
  /** 다시 잰 방향들의 차이 절댓값 평균 (px, 둘 다 경계가 잡힌 방향만) */
  repeatMeanAbsDiffPx: number | null;
  /** 점이 나오기 전에 누른 횟수 합 */
  earlyPressCount: number;
}

export interface FieldExtentEnvironment extends VisualFieldEnvironment {
  /** 반응 영역 위쪽이 창 위에서 떨어진 거리 (안내 줄 높이) */
  arenaTopPx: number;
  arenaLeftPx: number;
  /** 브라우저 창의 모니터 안 위치 (window.screenX·Y) */
  windowScreenX: number;
  windowScreenY: number;
  /** 지금 모니터의 쓸 수 있는 영역 시작점 (Chrome·Edge 의 screen.availLeft·Top, 없으면 0) */
  screenAvailLeftPx: number;
  screenAvailTopPx: number;
  /** 창이 쓸 수 있는 영역을 꽉 채웠는가 (최대화 근사) */
  windowFillsScreen: boolean;
  /**
   * 반응 영역 가운데가 모니터 가운데에서 벗어난 거리 (px, 오른쪽·아래가 +). 근사값 —
   * 창 테두리·주소창 높이를 "바깥 크기 − 안쪽 크기"로 어림한다. 화면 가운데를 본다고
   * 가정할 때 측정 가운데가 어긋난 정도를 사후에 보려는 값이다
   */
  arenaCenterOffsetXPx: number;
  arenaCenterOffsetYPx: number;
}

export interface FieldExtentResult {
  protocol: string;
  dotPx: number;
  speedPxPerS: number;
  trials: FieldExtentTrial[];
  summary: FieldExtentSummary;
  environment: FieldExtentEnvironment;
}

/* ── 누를 때와 참을 때 (K1, Go/No-Go) ─────────────────────────────────────── */

/** 회차 종류. go = 적(누르기), noGo = 아군(참기) */
export type GoNoGoKind = 'go' | 'noGo';

/**
 * go   — hit 1초 안에 누름 · miss 누르지 않음(놓침)
 * noGo — correctReject 참음 · commission 누름(잘못 누름)
 * early — 자극 뒤 100ms 안의 입력. 자극을 보고 누른 것이 아니다 (둘 다)
 */
export type GoNoGoOutcome = 'hit' | 'miss' | 'correctReject' | 'commission' | 'early';

export interface GoNoGoTrial {
  /** 1부터 */
  index: number;
  kind: GoNoGoKind;
  outcome: GoNoGoOutcome;
  /** 자극부터 첫 입력까지 (ms). 누르지 않았으면 null */
  rtMs: number | null;
  /** 이 자극 앞의 빈 화면 시간 (ms) */
  itiMs: number;
  /** 이 자극 앞 빈 화면 동안 누른 횟수 (자극 없이 누름) */
  pressesBefore: number;
  /** 첫 입력 뒤 같은 반응 시간 안에 더 누른 횟수 */
  extraPresses: number;
  inputKind: InputKind | null;
  inputDetail: string | null;
}

export interface GoNoGoSummary {
  goCount: number;
  hitCount: number;
  missCount: number;
  /** 놓친 비율 (놓침 ÷ 누르기 회차) */
  omissionRate: number | null;
  /** 누르기 회차 반응시간 (hit 만) */
  goMedianMs: number | null;
  goMeanMs: number | null;
  goSdMs: number | null;
  noGoCount: number;
  commissionCount: number;
  /** 잘못 누른 비율 (잘못 누름 ÷ 참기 회차) — 이 테스트의 주요 값 */
  commissionRate: number | null;
  /** 잘못 누른 회차의 반응시간 중앙값 */
  commissionMedianMs: number | null;
  /** 100ms 안의 입력 (누르기·참기 회차 합) */
  earlyCount: number;
  /** 자극 없는 빈 화면에서 누른 횟수 합 */
  strayPressCount: number;
}

export interface GoNoGoResult {
  protocol: string;
  trials: GoNoGoTrial[];
  summary: GoNoGoSummary;
  environment: MeasurementEnvironment;
}

/* ── 지속 집중 (K3, PVT-B) ────────────────────────────────────────────────── */

/**
 * response — 신호 뒤 100ms 이상에 누름 (유효 반응. 355ms 이상이면 요약에서 끊김으로 센다)
 * early    — 신호 뒤 100ms 안에 누름 (너무 빠름)
 * timeout  — 30초 동안 누르지 않음 (끊김)
 */
export type VigilanceOutcome = 'response' | 'early' | 'timeout';

export interface VigilanceTrial {
  /** 1부터 */
  index: number;
  /** 본측정 시작부터 이 신호가 나온 때까지 (ms). 시간대별 변화를 보는 데 쓴다 */
  onsetElapsedMs: number | null;
  outcome: VigilanceOutcome;
  /** 신호부터 첫 입력까지 (ms). 누르지 않았으면 null */
  rtMs: number | null;
  /** 이 신호 앞의 빈 화면 시간 (ms, 1~4초) */
  isiMs: number;
  /** 이 신호 앞 빈 화면 동안 누른 횟수 (신호 없이 누름 = 너무 빠름) */
  pressesBefore: number;
  inputKind: InputKind | null;
  inputDetail: string | null;
}

/** 1분 단위 요약 (시간이 지나며 느려지는지) */
export interface VigilanceMinute {
  /** 1부터 */
  minute: number;
  stimulusCount: number;
  validCount: number;
  medianMs: number | null;
  /** 1/RT 평균 (초당) */
  meanSpeed: number | null;
  /** 355ms 이상 + 30초 무반응 */
  lapseCount: number;
}

export interface VigilanceSummary {
  /** 본측정 실제 길이 (ms) */
  elapsedMs: number;
  stimulusCount: number;
  /** 100ms 이상에 누른 신호 */
  validCount: number;
  /** 1/RT 평균 (초당, 반응시간을 초로 바꿔 역수) — 원문의 주요 값. 클수록 빠르다 */
  meanSpeed: number | null;
  /** 가장 느린 10% 의 1/RT 평균 */
  slowest10Speed: number | null;
  /** 가장 빠른 10% 의 반응시간 평균 (ms) */
  fastest10Ms: number | null;
  medianMs: number | null;
  meanMs: number | null;
  /** 끊김: 355ms 이상 + 30초 무반응 (3분형 기준) */
  lapseCount: number;
  /** 끊김: 500ms 이상 + 30초 무반응 (표준 10분형 기준, 비교용) */
  lapseStandardCount: number;
  timeoutCount: number;
  /** 너무 빠름: 신호 뒤 100ms 안 + 신호 없이 누름 */
  falseStartCount: number;
  /** 그중 신호 없이 누른 횟수 */
  noStimulusPressCount: number;
  /** 수행 점수 0~1 = 1 − (끊김 + 너무 빠름) ÷ (유효 신호 + 너무 빠름) */
  performanceScore: number | null;
  byMinute: VigilanceMinute[];
}

export interface VigilanceResult {
  protocol: string;
  trials: VigilanceTrial[];
  /** 마지막 신호 뒤 빈 화면에서 누른 횟수 */
  trailingPresses: number;
  summary: VigilanceSummary;
  environment: MeasurementEnvironment;
}

/* ── 방해 속 판단 (K2, 화살표 플랭커) ─────────────────────────────────────── */

/** congruent = 양옆이 가운데와 같은 방향 · incongruent = 반대 방향 */
export type FlankerCongruency = 'congruent' | 'incongruent';
export type FlankerDirection = 'left' | 'right';

/**
 * correct — 가운데 방향을 1.7초 안에 맞게 누름
 * error   — 반대 방향을 누름
 * miss    — 1.7초 안에 답하지 않음
 * early   — 화살표 뒤 100ms 안의 입력. 화살표를 보고 누른 것이 아니다
 */
export type FlankerOutcome = 'correct' | 'error' | 'miss' | 'early';

export interface FlankerTrial {
  /** 1부터 */
  index: number;
  congruency: FlankerCongruency;
  /** 가운데 화살표 방향 (정답) */
  target: FlankerDirection;
  outcome: FlankerOutcome;
  /** 누른 방향. 답하지 않았으면 null */
  response: FlankerDirection | null;
  /** 화살표부터 답까지 (ms). 답하지 않았으면 null */
  rtMs: number | null;
  /** 화살표 앞 가운데 + 만 보인 시간 (ms) */
  fixationMs: number;
  /** 화살표 앞 빈 화면·+ 동안 누른 횟수 */
  pressesBefore: number;
  /** 화살표가 보이는 동안 답이 아닌 키·버튼을 누른 횟수 */
  otherPresses: number;
  inputKind: InputKind | null;
  inputDetail: string | null;
}

/** 조건 하나(일치 또는 불일치)의 요약 */
export interface FlankerConditionSummary {
  trialCount: number;
  correctCount: number;
  errorCount: number;
  missCount: number;
  /** 오답률 = (반대 방향 + 놓침 + 너무 빠름) ÷ 회차 */
  errorRate: number | null;
  /** 맞힌 회차의 반응시간 */
  medianMs: number | null;
  meanMs: number | null;
  sdMs: number | null;
}

export interface FlankerSummary {
  congruent: FlankerConditionSummary;
  incongruent: FlankerConditionSummary;
  /** 방해받은 정도 (반응시간): 불일치 중앙값 − 일치 중앙값 (ms) — 이 테스트의 주요 값 */
  interferenceMedianMs: number | null;
  /** 같은 값을 평균으로 (ANT 원문은 평균을 쓴다) */
  interferenceMeanMs: number | null;
  /** 방해받은 정도 (오답률): 불일치 오답률 − 일치 오답률 */
  interferenceErrorRate: number | null;
  /** 전체 맞힌 회차의 반응시간 중앙값 */
  overallMedianMs: number | null;
  overallErrorRate: number | null;
  earlyCount: number;
  /** 화살표 없는 동안 누른 횟수 합 */
  strayPressCount: number;
  /** 화살표가 보이는 동안 답이 아닌 키·버튼을 누른 횟수 합 */
  otherPressCount: number;
}

export interface FlankerResult {
  protocol: string;
  /** 화살표 크기 (px). 시각 크기 환산은 시스템 B 에서 화면 맞추기 값으로 한다 */
  arrowWidthPx: number;
  arrowGapPx: number;
  trials: FlankerTrial[];
  summary: FlankerSummary;
  environment: MeasurementEnvironment;
}

/* ── 위치 순서 기억 (K4, Corsi 블록) ──────────────────────────────────────── */

export interface CorsiTrial {
  /** 1부터 (본측정 안에서) */
  index: number;
  /** 순서 길이 */
  length: number;
  /** 이 길이에서 몇 번째 회차인지 (1 또는 2) */
  trialInLength: number;
  /** 켜진 순서. 칸 번호 0~8 (왼쪽 위부터 오른쪽으로, 줄 바꿔) */
  sequence: number[];
  /** 누른 순서 (칸 번호) */
  responses: number[];
  /** 순서를 모두 맞게 눌렀는가 */
  correct: boolean;
  /** 앞에서부터 몇 개까지 맞았는지 */
  correctPrefix: number;
  /** "누르세요" 신호부터 각 누름까지 (ms, 누적) */
  pressTimesMs: number[];
  /** 블록이 켜지는 동안 누른 횟수 (답으로 세지 않음) */
  pressesDuringShow: number;
  /** 칸과 짝지은 키가 아닌 키를 누른 횟수 (답으로 세지 않음, 보조 키 제외). 2026-12-31 부터 */
  otherKeys: number;
  /** 누름마다 입력 종류·세부 */
  inputs: string[];
}

export interface CorsiSummary {
  /** 기억 폭 = 하나라도 맞힌 가장 긴 길이. 길이 2 를 둘 다 틀리면 0 — 이 테스트의 주요 값 */
  span: number;
  trialCount: number;
  correctTrialCount: number;
  /** 기억 폭 × 맞힌 회차 수 (흔히 함께 보는 합산 점수) */
  totalScore: number;
  /** 마지막으로 낸 길이 */
  lastLength: number;
  /** 끝난 이유: 한 길이를 둘 다 틀림 · 최대 길이(9)까지 마침 */
  endedBy: 'twoFailures' | 'maxLength';
  /** 첫 번째 누름까지 걸린 시간의 중앙값 (ms) */
  firstPressMedianMs: number | null;
  pressesDuringShowCount: number;
}

export interface CorsiResult {
  protocol: string;
  /** 판: 3×3 격자 (원판의 불규칙 배치가 아니다) */
  layout: 'grid3x3';
  blockPx: number;
  blockGapPx: number;
  trials: CorsiTrial[];
  summary: CorsiSummary;
  environment: MeasurementEnvironment;
}

/* ── 규칙 바꾸기 (K5, 카드 분류 — DCCS 구조) ─────────────────────────────── */

/** 이번 회차의 분류 기준 */
export type RuleDimension = 'color' | 'shape';
export type RuleSide = 'left' | 'right';
/**
 * 분류할 그림 두 가지. 언제나 한 기준 그림과는 색이, 다른 기준 그림과는 모양이 같다.
 *  a — 왼쪽 기준 그림의 모양 + 오른쪽 기준 그림의 색
 *  b — 오른쪽 기준 그림의 모양 + 왼쪽 기준 그림의 색
 */
export type RuleStimulus = 'a' | 'b';
/** practice: 연습 (두 기준 섞어 4회) · preSwitch: 바꾸기 전 · postSwitch: 바꾼 뒤 · mixed: 섞기 */
export type RuleBlockKind = 'practice' | 'preSwitch' | 'postSwitch' | 'mixed';
/**
 * correct — 기준에 맞는 쪽을 제한 시간 안에 고름
 * error   — 반대쪽을 고름 (그림이 둘뿐이라 다른 기준대로 고른 것이다)
 * miss    — 제한 시간 안에 답하지 않음
 * early   — 그림 뒤 100ms 안의 입력. 그림을 보고 고른 것이 아니다
 */
export type RuleOutcome = 'correct' | 'error' | 'miss' | 'early';

export interface RuleTrial {
  /** 1부터 (연습과 본측정은 따로 센다. 연습은 묶음이 바뀌어도 이어 센다) */
  index: number;
  block: RuleBlockKind;
  /** 연습에서 몇 번째 묶음(4회)인가. 1~2. 본측정은 1 */
  series: number;
  dimension: RuleDimension;
  stimulus: RuleStimulus;
  /** 정답 쪽 */
  answer: RuleSide;
  outcome: RuleOutcome;
  response: RuleSide | null;
  /** 그림부터 답까지 (ms). 답하지 않았으면 null */
  rtMs: number | null;
  /** 섞기에서 앞 회차와 기준이 바뀌었나(switch) 같은가(repeat). 섞기 첫 회차와 다른 블록은 null */
  transition: 'switch' | 'repeat' | null;
  /** 그림 앞(빈 화면·기준 낱말만 보일 때) 누른 횟수 */
  pressesBefore: number;
  /** 그림이 보이는 동안 답이 아닌 키·버튼을 누른 횟수 */
  otherPresses: number;
  inputKind: InputKind | null;
  inputDetail: string | null;
}

/**
 * 어디서 끝났나. 원문(NIH Toolbox DCCS)처럼 기준에 못 미치면 그 자리에서 멈춘다.
 *  practice              — 연습 4회 중 3회를 두 번 다 못 맞힘
 *  preSwitch / postSwitch — 5회 중 4회를 못 맞힘
 *  null                  — 끝까지 마침
 */
export type RuleStoppedAt = 'practice' | 'preSwitch' | 'postSwitch' | null;

export interface RuleBlockSummary {
  trialCount: number;
  correctCount: number;
  /** 맞힌 회차의 반응시간 */
  medianMs: number | null;
  meanMs: number | null;
}

export interface RuleSwitchSummary {
  stoppedAt: RuleStoppedAt;
  /** 연습에 쓴 묶음 수 (1~2) */
  practiceSeries: number;
  preSwitch: RuleBlockSummary | null;
  postSwitch: RuleBlockSummary | null;
  /** 바꾼 뒤에 예전 기준(색)대로 고른 횟수 = 바꾼 뒤 틀린 횟수 */
  postSwitchPerseverationCount: number | null;
  mixed: {
    all: RuleBlockSummary;
    /** 흔한 기준(모양, 80%) · 드문 기준(색, 20%) */
    dominant: RuleBlockSummary;
    nonDominant: RuleBlockSummary;
    /** 섞기에서 기준이 바뀐 회차 · 이어진 회차 (앞 회차를 맞힌 회차만) */
    switchTrials: RuleBlockSummary;
    repeatTrials: RuleBlockSummary;
    /** 전환 비용 = 바뀐 회차 중앙값 − 이어진 회차 중앙값 (ms) */
    switchCostMedianMs: number | null;
  } | null;
  /** 원문 채점 재료 1: 본측정(바꾸기 전 5 + 바꾼 뒤 5 + 섞기 30) 맞힌 수. 멈췄으면 그때까지 */
  correctCount: number;
  /**
   * 원문 채점 재료 2: 섞기의 드문 기준 정답 반응시간 중앙값. 원문대로 100ms 미만과
   * 본측정 정답 반응시간 평균에서 3표준편차 넘게 벗어난 값을 뺀다 (ms)
   */
  nonDominantMedianMs: number | null;
  missCount: number;
  earlyCount: number;
  strayPressCount: number;
  otherPressCount: number;
}

export interface RuleSwitchResult {
  protocol: string;
  /** 연습 회차 (연습에서 멈춘 경우 그 근거) */
  practiceTrials: RuleTrial[];
  trials: RuleTrial[];
  summary: RuleSwitchSummary;
  environment: MeasurementEnvironment;
}

/* ── 정밀 조작 (M5, 작은 표적 클릭 · 더블클릭 · 끌어 놓기) ─────────────────── */

/** click: 작은 표적 클릭 · double: 더블클릭 · drag: 끌어 놓기 */
export type PrecisionPartId = 'click' | 'double' | 'drag';
/** success — 제한 시간 안에 성공 · timeout — 10초 안에 성공하지 못해 넘어감 */
export type PrecisionOutcome = 'success' | 'timeout';

interface PrecisionTrialBase {
  /** 1부터, 부분 안에서 센다 */
  index: number;
  outcome: PrecisionOutcome;
  /** 표적이 나온 때(앞 회차 성공·시작 클릭)부터 성공까지 (ms). 시간 초과면 null */
  timeMs: number | null;
  /** 이 회차에서 마우스 왼쪽 버튼을 누른 횟수 (성공한 누름 포함) */
  presses: number;
  /** 표적(끌어 놓기는 아이템) 밖을 누른 횟수 */
  misses: number;
  /** 표적 안에서 눌렀는데 밖에서 뗀 횟수 — 누르는 사이 커서가 미끄러졌다 */
  slips: number;
}

export interface PrecisionClickTrial extends PrecisionTrialBase {
  /** 표적 지름 (px) */
  sizePx: number;
  /** 앞 표적(블록 첫 회차는 시작 버튼) 가운데에서 이 표적 가운데까지 거리 (px). prc-v2 부터 */
  distancePx: number;
}

export interface PrecisionDoubleTrial extends PrecisionTrialBase {
  /** 표적 지름 (px) */
  sizePx: number;
  /** 앞 표적(블록 첫 회차는 시작 버튼) 가운데에서 이 표적 가운데까지 거리 (px). prc-v2 부터 */
  distancePx: number;
  /** 두 번째 누름이 0.5초 안에 오지 않은 횟수 */
  slow: number;
  /** 두 번째 누름이 표적 밖이었던 횟수 — 두 번 누르는 사이 커서가 움직였다 */
  moved: number;
  /** 성공한 더블클릭의 두 누름 사이 간격 (ms) */
  intervalMs: number | null;
  /** 성공한 더블클릭의 두 누름 사이 커서가 움직인 거리 (px) */
  movePx: number | null;
}

export type PrecisionDirection = 'right' | 'down' | 'left' | 'up';

export interface PrecisionDragTrial extends PrecisionTrialBase {
  /**
   * 칸의 여유 (px). 아이템이 칸 안에 다 들어가면 성공이고, 칸은 아이템보다 이만큼 크다.
   * 곧 아이템 중심이 칸 중심에서 가로·세로 각각 이 값의 절반 안이어야 한다
   */
  tolerancePx: number;
  /** 아이템 처음 자리에서 칸까지 거리 (px) */
  distancePx: number;
  direction: PrecisionDirection;
  /** 칸 밖에 놓은 횟수 (놓으면 아이템이 처음 자리로 돌아간다) */
  drops: number;
  /** 그중 칸까지 절반도 못 가서 놓은 횟수 — 끄는 도중 버튼이 풀렸다 */
  earlyDrops: number;
  /** 성공한 끌기: 아이템을 누른 때부터 칸에 놓은 때까지 (ms) */
  dragMs: number | null;
}

/** 크기(끌어 놓기는 칸 여유)별 요약 */
export interface PrecisionSizeSummary {
  sizePx: number;
  trialCount: number;
  successCount: number;
  /** 한 번도 실패하지 않고 바로 성공한 회차 수 */
  firstTryCount: number;
  /** 성공 회차의 걸린 시간 중앙값 (ms) */
  medianTimeMs: number | null;
  misses: number;
  slips: number;
}

export interface PrecisionDoubleSizeSummary extends PrecisionSizeSummary {
  slow: number;
  moved: number;
  medianIntervalMs: number | null;
  medianMovePx: number | null;
}

export interface PrecisionDragSizeSummary extends PrecisionSizeSummary {
  drops: number;
  earlyDrops: number;
  medianDragMs: number | null;
}

/** 부분마다 했는지(completed) 참여자가 "이 테스트는 할 수 없어요"로 건너뛰었는지(skipped) */
export type PrecisionPartRecord<T, S> = { status: 'completed'; trials: T[]; bySize: S[] } | { status: 'skipped' };

export interface PrecisionResult {
  protocol: string;
  parts: {
    click: PrecisionPartRecord<PrecisionClickTrial, PrecisionSizeSummary>;
    double: PrecisionPartRecord<PrecisionDoubleTrial, PrecisionDoubleSizeSummary>;
    drag: PrecisionPartRecord<PrecisionDragTrial, PrecisionDragSizeSummary>;
  };
  environment: MeasurementEnvironment;
}

/* ── 표적 따라가기 (M4, 연속 추적) ──────────────────────────────────────────── */

export type TrackingSpeed = 'slow' | 'fast';

/** 속도 하나(30초)의 요약. 커서 경로 원본은 남기지 않는다 */
export interface TrackingRunSummary {
  speed: TrackingSpeed;
  /** 채점한 구간 길이 (ms). 시작 뒤 멈춤 1초·서서히 움직이기 2초는 뺀다 */
  scoredMs: number;
  /** 채점에 쓴 화면 갱신 수 (커서 위치를 아직 모르는 갱신은 뺀다) */
  sampleCount: number;
  /** 표적 중심과 커서 사이 거리의 평균 (px) — 원문(Jones 외 1996)의 평균 오차를 평면으로 옮긴 값 */
  meanErrorPx: number | null;
  /** 같은 거리의 제곱평균제곱근 (px) */
  rmsErrorPx: number | null;
  /** 커서가 표적 원 안에 있던 갱신의 비율 (0~1) */
  onTargetRatio: number | null;
  /** 커서가 표적보다 늦게 따라간 시간 (ms, 0~1000). 늦춘 표적과의 평균 거리가 가장 작아지는 값 */
  lagMs: number | null;
  /** 그 지연을 빼고 잰 평균 거리 (px). 지연과 상관없는 흔들림·벗어남이 남는다 */
  laggedMeanErrorPx: number | null;
  /** 10초 구간별 평균 거리 (px, 3개). 뒤로 갈수록 커지면 지침을 의심한다 */
  segmentMeanErrorPx: (number | null)[];
  /** 커서가 움직인 길이 ÷ 표적이 움직인 길이. 떨림·잦은 수정은 1 보다 커진다 */
  pathRatio: number | null;
  /** 표적의 평균 속력 (px/s). 화면 갱신 간격에 따른 차이를 확인하려고 남긴다 */
  targetMeanSpeedPxPerS: number | null;
}

export interface TrackingResult {
  protocol: string;
  /** 표적 지름 (px) */
  targetSizePx: number;
  runs: TrackingRunSummary[];
  environment: MeasurementEnvironment;
}

/* ── 자막 읽기 (K6) ────────────────────────────────────────────────────────── */

/** words: 1부 낱말 · sentences: 2부 문장 */
export type SubtitlePart = 'words' | 'sentences';
/** plain: 쉬운 판 · hard: 어려운 판 (어려운 낱말 / 긴 한 문장) */
export type SubtitleVersion = 'plain' | 'hard';
/** 고른 답. unsure = "잘 모르겠어요" */
export type SubtitleChoice = 'correct' | 'wrong' | 'unsure';

export interface SubtitleTrial {
  index: number;
  part: SubtitlePart;
  /** 문항 번호 (data/subtitleItems.ts) */
  itemId: string;
  version: SubtitleVersion;
  /** 보여 준 글의 글자 수 (띄어쓰기 빼고). 쉬운 판이 더 길 수 있어 읽은 시간과 함께 본다 */
  charCount: number;
  /** 글이 화면에 나온 때부터 "다 읽었어요"까지 */
  readMs: number | null;
  /** 질문이 화면에 나온 때부터 답할 때까지 */
  answerMs: number | null;
  choice: SubtitleChoice;
  /** 누른 선택지 자리 (1~4, 4 = 잘 모르겠어요) */
  chosenPosition: number;
  /** 정답이 놓인 자리 (1~3, 회차마다 섞는다) */
  correctPosition: number;
  /** 답한 입력 */
  inputKind: InputKind;
  inputDetail: string;
  /** 글을 읽거나 답하는 동안 쓸 수 없는 키를 누른 횟수 (보조 키 제외). 2026-12-31 부터 */
  otherKeys: number;
}

/** 부분 × 판 하나의 요약 */
export interface SubtitleCell {
  part: SubtitlePart;
  version: SubtitleVersion;
  count: number;
  correct: number;
  wrong: number;
  unsure: number;
  medianReadMs: number | null;
  /** 글자당 읽은 시간 중앙값 (ms) */
  medianReadMsPerChar: number | null;
  medianAnswerMs: number | null;
}

export interface SubtitleResult {
  protocol: string;
  /** 문항 판 (data/subtitleItems.ts 의 SUBTITLE_ITEMS_VERSION) */
  itemsVersion: string;
  /** 문항 세트 (1~3). 본측정을 몇 번째 시작했는지로 정해진다 — 대부분 1 */
  itemSet: number;
  /** 글마다 어느 판을 보여 줄지 정한 묶음 */
  list: 'A' | 'B';
  trials: SubtitleTrial[];
  summary: SubtitleCell[];
  environment: MeasurementEnvironment;
}

/* ── 지시 따르기 (K8) ──────────────────────────────────────────────────────── */

/** 한 번의 시도 (1~5부분은 틀리면 한 번 더 한다) */
export interface TokenAttempt {
  /** 마지막에 눌려 있던 조각 (누른 순서, data/tokenItems.ts 의 조각 id) */
  selected: string[];
  correct: boolean;
  /** 지시가 화면에 나온 때부터 "다 읽었어요"까지 */
  readMs: number | null;
  /** 지시가 사라진 때부터 첫 조각을 누를 때까지. 아무것도 누르지 않았으면 null */
  firstSelectMs: number | null;
  /** 지시가 사라진 때부터 "다 했어요"까지 */
  actMs: number | null;
  /** 누른 조각을 다시 눌러 취소한 횟수 */
  cancels: number;
  /** 조각 누르기·다 했어요에 쓴 입력 (예: 'mouse', 'keyboard') — 섞였으면 둘 다 */
  inputKinds: InputKind[];
}

export interface TokenTrial {
  index: number;
  part: 1 | 2 | 3 | 4 | 5 | 6;
  /** 원문 문항 번호 (1~36) */
  itemNo: number;
  /** 1 = 처음에 맞음 · 0.5 = 다시 해서 맞음 · 0 */
  score: number;
  attempts: TokenAttempt[];
}

export interface TokenPartSummary {
  part: 1 | 2 | 3 | 4 | 5 | 6;
  /** 한 문항 (그만두면 덜 할 수 있다) */
  items: number;
  score: number;
  maxScore: number;
  firstTryCorrect: number;
  /** 처음 시도 기준 중앙값 */
  medianReadMs: number | null;
  medianActMs: number | null;
}

export interface TokenResult {
  protocol: string;
  /** 지시문 판 (data/tokenItems.ts 의 TOKEN_ITEMS_VERSION) */
  itemsVersion: string;
  /** 1~5부분에서 다섯 문항 잇달아 0점이라 그만뒀는가 */
  discontinued: boolean;
  totalScore: number;
  /** 문항 수 (모두 처음에 맞히면 받는 점수) */
  maxScore: number;
  parts: TokenPartSummary[];
  trials: TokenTrial[];
  environment: MeasurementEnvironment;
}

export interface TestDataMap {
  reactionTime: ReactionTimeResult;
  choiceReaction: ChoiceReactionResult;
  pointing: PointingResult;
  keyCombo: KeyComboResult;
  tapping: TappingResult;
  holdRelease: HoldReleaseResult;
  hearing: HearingResult;
  visualField: VisualFieldResult;
  fieldExtent: FieldExtentResult;
  seeing: SeeingResult;
  text: TextResult;
  color: ColorResult;
  goNoGo: GoNoGoResult;
  vigilance: VigilanceResult;
  flanker: FlankerResult;
  corsi: CorsiResult;
  ruleSwitch: RuleSwitchResult;
  precision: PrecisionResult;
  tracking: TrackingResult;
  subtitle: SubtitleResult;
  token: TokenResult;
}

export type TestId = keyof TestDataMap;

export type TestRecord<K extends TestId = TestId> =
  | {
      testId: K;
      status: 'completed';
      finishedAt: string;
      /** 본측정을 시작한 횟수. 2 이상이면 중간에 그만뒀다가(Esc·창 전환·새로고침) 처음부터 다시 한 것이다. */
      runCount: number;
      data: TestDataMap[K];
    }
  | {
      testId: K;
      status: 'skipped';
      finishedAt: string;
      runCount: number;
      skipReason: SkipReason;
    };

export interface TestsState {
  records: { [K in TestId]?: TestRecord<K> };
  /** 본측정을 시작할 때마다 올린다. 끝내기 전에 새로고침해도 남는다. */
  runCounts: Partial<Record<TestId, number>>;
  /** 여러 부분으로 된 테스트의 중간 저장 (그리고 화면 맞추기의 입력 중 값) */
  progress: TestProgress;
  /**
   * 화면 맞추기 기록 (시각 테스트 앞에서 한 번). 화면 배율이 바뀌어 다시 맞추면 뒤에 덧붙는다 —
   * 앞서 끝낸 시각 테스트는 앞의 기록이 적용되므로 지우지 않는다. 테스트 결과의
   * environment.devicePixelRatio 로 어느 기록이 적용됐는지 맞춰 본다
   */
  viewingSetups: ViewingSetup[];
  /** 첫 테스트 앞 "이제 테스트를 시작합니다" 화면을 지나갔는지 */
  welcomed: boolean;
  /**
   * 방금 테스트 하나를 끝냈거나 건너뛰어 진행률 화면을 보여 줄 차례인지.
   * 결과를 저장할 때 켜고, 참여자가 "다음 테스트로"를 누르면 끈다
   */
  breakPending: boolean;
}

export interface TestProgress {
  hearing?: HearingProgress;
  seeing?: SeeingProgress;
  text?: TextProgress;
  color?: ColorProgress;
  /** 화면 맞추기 화면에서 입력 중인 값 (값이 바뀔 때마다 저장) */
  viewingSetup?: ViewingSetupDraft;
}

export const EMPTY_TESTS_STATE: TestsState = {
  records: {},
  runCounts: {},
  progress: {},
  viewingSetups: [],
  welcomed: false,
  breakPending: false,
};
