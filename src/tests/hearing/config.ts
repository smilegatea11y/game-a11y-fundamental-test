import type { HearingPartId } from '../../types/tests';

/**
 * 청각 테스트 시리즈 구성 (SYSTEM_SPEC 4-7, docs/test-candidates.md 4).
 *
 * 부분을 끊지 않고 이어서 한다. 소리 크기 맞추기·듣는 방법은 맨 처음 한 번만 한다.
 * 구성(부분 목록·순서)을 바꾸면 HEARING_PROTOCOL 을 올린다. 각 부분의 측정 조건은
 * 부분마다 자기 PROTOCOL 이 따로 있다.
 *
 * 부분별로 가르지 않고 시리즈 전체를 낸다 (출제 규칙 — tests/registry.ts). 한쪽만 들려도
 * 그대로 내고, 할 수 없는 부분은 참여자가 건너뛴다.
 */
export const HEARING_PROTOCOL = 'hearing-v1';

/**
 * 진행 순서. H3 는 소음 없는 부분과 소음 속 부분으로 나눈다 — 부분 안내 카드가
 * "이번엔 소음 속에서"를 분명히 갈라 준다 (2026-12-23)
 */
export const HEARING_PARTS: readonly HearingPartId[] = [
  'reaction',
  'direction',
  'effectId',
  'effectInNoise',
  'quietTone',
];

/** 안내 화면의 "약 N분" 계산용. 연습·안내 포함 대략값(초) */
export const HEARING_PART_SECONDS: Record<HearingPartId, number> = {
  reaction: 50,
  direction: 35,
  effectId: 40,
  effectInNoise: 80,
  quietTone: 100,
};
