import type { SessionDraft } from '../lib/sessionStore';
import type { AspectGroup, DisabilityInfo } from '../types/disability';
import type { TestId } from '../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  역량 테스트 목록과 출제 규칙 (docs/test-candidates.md §7, 확정 2026-12-28)
 * ─────────────────────────────────────────────────────────────────────────────
 *  참여자가 2단계에서 고른 세부 양상(중복장애는 합집합)을 보고 해당하는 테스트만
 *  고른다. 고른 테스트는 이 배열 순서대로 하나씩 진행한다.
 *
 *  - 공통 묶음(반응속도·선택 반응속도·조준 클릭·키 조합)은 모두가 한다 (기준선)
 *  - 출제 조건은 "이 테스트가 측정하려는 역량과 관련된 어려움이 있는가"로 쓴다.
 *    수행할 수 있는지는 여기서 판단하지 않는다 — 할 수 없는 테스트는 참여자가
 *    안내 화면에서 직접 건너뛴다. 자동으로 빼면 "왜 이 테스트가 없었는지"가
 *    데이터에 남지 않는다. (예외: 전농이면서 보청기·인공와우를 쓰지 않으면 청각은
 *    소리를 낼 방법이 없으므로 내지 않는다)
 *  - 시간 상한으로 자르지 않는다 (2026-12-28). 전체 시간은 조합별로 따로 점검한다
 *  - 조건은 SessionDraft 만 읽는다. 화면 상태에 의존하지 않는다
 *  - 왜 냈는지(출제 근거)는 assignmentReasons() 로 계산한다. 장애정보에서 나온
 *    값이라 결과 파일에서는 info_ 묶음에 넣는다 (철회 시 함께 지워져야 한다)
 * ─────────────────────────────────────────────────────────────────────────────
 */

/**
 * 출제 규칙. 아래 조건 중 하나라도 맞으면 낸다.
 *
 * 양상 값은 src/data/disabilityFields.ts 의 선택지 값이다. 'other' 는 "기타 (직접 입력)".
 */
export interface AssignmentRule {
  /** 모든 참여자 */
  common?: true;
  /** 이 묶음(여럿이면 그중 어느 묶음이든)의 양상 중 무엇이든(기타 포함) 고르면 */
  anyIn?: AspectGroup | readonly AspectGroup[];
  /** 이 양상 중 하나를 고르면 (묶음별) */
  aspects?: Partial<Record<AspectGroup, readonly string[]>>;
  /** 뇌병변장애로 등록했으면 인지 양상을 고르지 않았어도 (§7 규칙 6) */
  brainLesionDefault?: true;
  /** 참이면 위 조건이 맞아도 내지 않는다 */
  unless?: (info: DisabilityInfo) => boolean;
}

export interface TestDefinition {
  id: TestId;
  /** 진행 표시·로그에 쓰는 짧은 이름 */
  shortTitle: string;
  /**
   * 안내 읽기·연습을 포함한 대략 시간(초). 시작 전 화면과 테스트 사이 화면에서 "약 N분"으로만 쓴다.
   * ⚠️ 설계 때 잡은 값이다 (docs/test-candidates.md 출제 표). 시범 운영에서 실측해 고칠 것
   */
  seconds: number;
  assign: AssignmentRule;
  /**
   * 결과가 화면 크기·거리에 따라 달라지는 시각 테스트. 이 중 첫 테스트 앞에서 화면 맞추기를
   * 한 번 한다 (screens/tests/ViewingSetupScreen.tsx)
   */
  vision?: true;
}

/** 시각 묶음에서 "기타"를 고르면 내는 기본 테스트: 보기 + 글자 보기 */
const VISION_OTHER = ['other'] as const;
/** 인지 묶음에서 "기타"를 고르면 내는 기본 테스트: 뇌병변 기본 묶음과 같은 세 개 */
const COGNITIVE_OTHER = ['other'] as const;

/**
 * 전농(양쪽 모두 전혀 들리지 않음)이면서 보청기·인공와우를 쓰지 않으면 소리 테스트를 할 수 없다.
 * 인공와우 사용자는 임상적으로 전농이어도 기기로 듣기 때문에 낸다.
 */
const cannotHear = (info: DisabilityInfo) => {
  const hearing = info.aspectsByGroup.hearingAspects ?? [];
  return (
    hearing.includes('deaf') && !hearing.includes('hearingAid') && !hearing.includes('cochlearImplant')
  );
};

export const TEST_DEFINITIONS: readonly TestDefinition[] = [
  /* ── 공통 ── */
  { id: 'reactionTime', shortTitle: '반응속도', seconds: 90, assign: { common: true } },
  { id: 'choiceReaction', shortTitle: '선택 반응속도', seconds: 90, assign: { common: true } },
  { id: 'pointing', shortTitle: '조준 클릭', seconds: 90, assign: { common: true } },
  { id: 'keyCombo', shortTitle: '키 조합', seconds: 90, assign: { common: true } },

  /* ── 조작: 연타·누르고 떼기는 묶음 전체 (둘 다 1분 안팎이라 양상별로 가르지 않는다) ── */
  { id: 'tapping', shortTitle: '연타', seconds: 60, assign: { anyIn: 'motorAspects' } },
  { id: 'holdRelease', shortTitle: '누르고 떼기', seconds: 60, assign: { anyIn: 'motorAspects' } },
  /* 정밀 조작: 떨림·정밀 조준·불수의 운동 + 기타 (조작 "기타"는 묶음 전체를 낸다) */
  {
    id: 'precision',
    shortTitle: '정밀 조작', seconds: 210,
    assign: { aspects: { motorAspects: ['tremor', 'preciseAim', 'involuntary', 'other'] } },
  },
  /* 표적 따라가기: 정밀 조작과 같은 양상 (움직이는 표적에 조준 유지) */
  {
    id: 'tracking',
    shortTitle: '표적 따라가기', seconds: 120,
    assign: { aspects: { motorAspects: ['tremor', 'preciseAim', 'involuntary', 'other'] } },
  },

  /* ── 청각: 시리즈 전체 ── */
  { id: 'hearing', shortTitle: '청각', seconds: 360, assign: { anyIn: 'hearingAspects', unless: cannotHear } },

  /* ── 시각: 양상별 ── */
  {
    id: 'visualField',
    shortTitle: '표적 찾기', seconds: 90,
    vision: true,
    assign: {
      aspects: {
        visionAspects: ['hemianopia', 'peripheralLoss', 'centralLoss', 'oneEyeBlind', 'nystagmus'],
      },
    },
  },
  {
    id: 'fieldExtent',
    shortTitle: '보이는 범위', seconds: 180,
    vision: true,
    assign: { aspects: { visionAspects: ['hemianopia', 'peripheralLoss'] } },
  },
  {
    id: 'seeing',
    shortTitle: '보기', seconds: 180,
    vision: true,
    assign: {
      aspects: {
        visionAspects: [
          'lowVision',
          'smallText',
          'diplopia',
          'lowContrast',
          'glare',
          'nystagmus',
          ...VISION_OTHER,
        ],
      },
    },
  },
  {
    id: 'text',
    shortTitle: '글자 보기', seconds: 210,
    vision: true,
    assign: {
      aspects: { visionAspects: ['lowVision', 'smallText', 'lowContrast', 'glare', ...VISION_OTHER] },
    },
  },
  {
    id: 'color',
    shortTitle: '색 구분', seconds: 120,
    vision: true,
    assign: { aspects: { visionAspects: ['colorVision'] } },
  },

  /* ── 인지: 양상별 + 뇌병변 기본 ── */
  {
    id: 'goNoGo',
    shortTitle: '누를 때와 참을 때', seconds: 120,
    assign: {
      aspects: { cognitiveAspects: ['reactionSpeed', 'suddenPrompt', ...COGNITIVE_OTHER] },
      brainLesionDefault: true,
    },
  },
  {
    id: 'vigilance',
    shortTitle: '지속 집중', seconds: 180,
    assign: {
      aspects: {
        cognitiveAspects: ['sustainedFocus', ...COGNITIVE_OTHER],
        internalAspects: ['medication', 'needBreaks'],
      },
      brainLesionDefault: true,
    },
  },
  {
    id: 'flanker',
    shortTitle: '방해 속 판단', seconds: 60,
    assign: { aspects: { cognitiveAspects: ['manyElements', 'suddenPrompt'] } },
  },
  {
    id: 'corsi',
    shortTitle: '위치 순서 기억', seconds: 150,
    assign: {
      aspects: { cognitiveAspects: ['memory', 'learningTime', ...COGNITIVE_OTHER] },
      brainLesionDefault: true,
    },
  },
  {
    id: 'ruleSwitch',
    shortTitle: '규칙 바꾸기', seconds: 150,
    assign: {
      aspects: { cognitiveAspects: ['learningTime', 'complexInstruction'] },
    },
  },
  /*
   * 자막 읽기: 인지 어려운 낱말·긴 문장 + 청각 묶음 전체 + 말하기 묶음 전체 (2026-12-29 결정).
   * 전농이 아니어도 보청기·인공와우 사용자 중 언어 발달에 어려움이 있는 경우가 많고(수어가 첫
   * 언어인 경우 포함), 청각장애 없는 언어장애도 있다. 말하기 묶음은 안면장애도 묻지만, 거기서
   * 무언가를 골랐다면 소통에 어려움이 있다는 뜻이라 그대로 낸다
   */
  {
    id: 'subtitle',
    shortTitle: '자막 읽기', seconds: 180,
    assign: {
      anyIn: ['hearingAspects', 'speechAspects'],
      aspects: { cognitiveAspects: ['difficultWords', 'longSentence'] },
    },
  },
  {
    id: 'token',
    shortTitle: '지시 따르기', seconds: 300,
    assign: { aspects: { cognitiveAspects: ['complexInstruction'] } },
  },
];

/* ── 출제 근거 ──────────────────────────────────────────────────────────────── */

/**
 * 출제 근거 코드. 결과 파일에 그대로 적는다.
 *  - 'common'               공통 묶음
 *  - 'brainLesionDefault'   뇌병변 기본 출제 (참여자가 고른 어려움이 아니다 — 분석 때 구별)
 *  - '<묶음>:<양상>'          참여자가 고른 양상 (예: 'visionAspects:lowVision', 'motorAspects:other')
 */
export type AssignmentReason = 'common' | 'brainLesionDefault' | `${AspectGroup}:${string}`;

/** 이 테스트를 낸 근거. 비어 있으면 내지 않는다. */
export function reasonsFor(test: TestDefinition, draft: SessionDraft): AssignmentReason[] {
  const rule = test.assign;
  if (rule.common) return ['common'];

  const info = draft.disability;
  if (info === null) return [];
  if (rule.unless?.(info)) return [];

  const reasons: AssignmentReason[] = [];
  const picked = (group: AspectGroup) => info.aspectsByGroup[group] ?? [];

  const anyGroups: readonly AspectGroup[] =
    rule.anyIn === undefined ? [] : typeof rule.anyIn === 'string' ? [rule.anyIn] : rule.anyIn;
  for (const group of anyGroups) {
    for (const aspect of picked(group)) reasons.push(`${group}:${aspect}`);
  }
  for (const [group, wanted] of Object.entries(rule.aspects ?? {}) as [AspectGroup, readonly string[]][]) {
    for (const aspect of picked(group)) {
      if (wanted.includes(aspect)) reasons.push(`${group}:${aspect}`);
    }
  }
  if (rule.brainLesionDefault && info.registration === 'registered' && info.types.includes('brainLesion')) {
    reasons.push('brainLesionDefault');
  }
  return reasons;
}

/** 이 참여자에게 낸 테스트마다 출제 근거 (테스트 순서 유지) */
export function assignmentReasons(draft: SessionDraft): Partial<Record<TestId, AssignmentReason[]>> {
  const out: Partial<Record<TestId, AssignmentReason[]>> = {};
  for (const test of TEST_DEFINITIONS) {
    const reasons = reasonsFor(test, draft);
    if (reasons.length > 0) out[test.id] = reasons;
  }
  return out;
}

/** 이 참여자가 할 테스트 목록 (순서 유지) */
export function testPlanFor(draft: SessionDraft): TestDefinition[] {
  return TEST_DEFINITIONS.filter((test) => reasonsFor(test, draft).length > 0);
}

/** 화면 맞추기 대략 시간(초). 시각 테스트가 하나라도 있으면 한 번 더한다 */
const VIEWING_SETUP_SECONDS = 60;

/**
 * 테스트 목록의 대략 시간(분). 10분까지는 1분 단위, 그 위로는 5분 단위로 올린다 —
 * 길수록 사람마다 차이가 커서 1분 단위로 적으면 약속처럼 읽힌다. 짧을 때 5분 단위로
 * 올리면 테스트를 끝내도 남은 시간이 줄지 않아 보인다.
 * 아직 화면 맞추기를 안 했으면 includeViewingSetup 으로 더한다.
 */
export function estimatedMinutes(tests: readonly TestDefinition[], includeViewingSetup: boolean): number {
  const seconds =
    tests.reduce((sum, t) => sum + t.seconds, 0) +
    (includeViewingSetup && tests.some((t) => t.vision) ? VIEWING_SETUP_SECONDS : 0);
  if (seconds === 0) return 0;
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 10 ? minutes : Math.ceil(minutes / 5) * 5;
}

/** 아직 끝내지도 건너뛰지도 않은 첫 테스트. 다 끝났으면 null. */
export function nextPendingTest(draft: SessionDraft): TestDefinition | null {
  return testPlanFor(draft).find((test) => draft.tests.records[test.id] === undefined) ?? null;
}
