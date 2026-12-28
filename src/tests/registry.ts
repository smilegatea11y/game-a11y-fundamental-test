import type { SessionDraft } from '../lib/sessionStore';
import type { TestId } from '../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  역량 테스트 목록과 대상 조건
 * ─────────────────────────────────────────────────────────────────────────────
 *  참여자가 앞에서 입력한 장애 정보(중복장애 포함)와 겪고 있는 어려움을 보고
 *  해당하는 테스트만 고른다. 고른 테스트는 이 배열 순서대로 하나씩 진행한다.
 *
 *  - 반응속도는 장애 여부와 상관없이 모두가 먼저 한다 (기준선)
 *  - 대상 조건은 "이 테스트가 측정하려는 역량과 관련된 어려움이 있는가"로 쓴다.
 *    수행할 수 있는지는 여기서 판단하지 않는다 — 할 수 없는 테스트는 참여자가
 *    안내 화면에서 직접 건너뛴다. 자동으로 빼면 "왜 이 테스트가 없었는지"가
 *    데이터에 남지 않는다
 *  - 조건 함수는 SessionDraft 만 읽는다. 화면 상태에 의존하지 않는다
 *  - 어려움 → 테스트 매핑은 테스트를 다 만든 뒤 최종 결정한다
 *    (docs/test-candidates.md 7). 그때까지 새 테스트는 MAPPING_PENDING 으로 두어
 *    참여자 흐름에는 나오지 않고 개발용 단독 화면(src/sandbox)에서만 열린다
 * ─────────────────────────────────────────────────────────────────────────────
 */

export interface TestDefinition {
  id: TestId;
  /** 진행 표시·로그에 쓰는 짧은 이름 */
  shortTitle: string;
  appliesTo: (draft: SessionDraft) => boolean;
  /**
   * 결과가 화면 크기·거리에 따라 달라지는 시각 테스트. 이 중 첫 테스트 앞에서 화면 맞추기를
   * 한 번 한다 (screens/tests/ViewingSetupScreen.tsx)
   */
  vision?: true;
}

/** 출제 조건 미정. 참여자 흐름에서는 나오지 않는다 (단독 화면에서는 열린다). */
const MAPPING_PENDING = () => false;

export const TEST_DEFINITIONS: readonly TestDefinition[] = [
  {
    id: 'reactionTime',
    shortTitle: '반응속도',
    appliesTo: () => true,
  },
  {
    id: 'choiceReaction',
    shortTitle: '선택 반응속도',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'pointing',
    shortTitle: '조준 클릭',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'keyCombo',
    shortTitle: '키 조합',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'tapping',
    shortTitle: '연타',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'holdRelease',
    shortTitle: '누르고 떼기',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'hearing',
    shortTitle: '청각',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'visualField',
    shortTitle: '표적 찾기',
    vision: true,
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'fieldExtent',
    shortTitle: '보이는 범위',
    vision: true,
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'seeing',
    shortTitle: '보기',
    vision: true,
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'text',
    shortTitle: '글자 보기',
    vision: true,
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'color',
    shortTitle: '색 구분',
    vision: true,
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'goNoGo',
    shortTitle: '누를 때와 참을 때',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'vigilance',
    shortTitle: '지속 집중',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'flanker',
    shortTitle: '방해 속 판단',
    appliesTo: MAPPING_PENDING,
  },
  {
    id: 'corsi',
    shortTitle: '위치 순서 기억',
    appliesTo: MAPPING_PENDING,
  },
];

/** 이 참여자가 할 테스트 목록 (순서 유지) */
export function testPlanFor(draft: SessionDraft): TestDefinition[] {
  return TEST_DEFINITIONS.filter((test) => test.appliesTo(draft));
}

/** 아직 끝내지도 건너뛰지도 않은 첫 테스트. 다 끝났으면 null. */
export function nextPendingTest(draft: SessionDraft): TestDefinition | null {
  return testPlanFor(draft).find((test) => draft.tests.records[test.id] === undefined) ?? null;
}
