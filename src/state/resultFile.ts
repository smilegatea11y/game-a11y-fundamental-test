import { SESSION_SCHEMA_VERSION } from '../lib/sessionStore';
import type { SessionDraft } from '../lib/sessionStore';
import { assignmentReasons, TEST_DEFINITIONS } from '../tests/registry';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  결과 파일 내용 (SYSTEM_SPEC 3-5)
 * ─────────────────────────────────────────────────────────────────────────────
 *  세로형: 한 줄에 값 하나. 열은 [고유ID, 묶음, 항목, 값] 네 개로 고정한다 (2026-12-28 결정).
 *
 *  왜 세로형인가 — 엑셀 칸 하나에는 32,767자까지만 들어간다. 회차가 많은 테스트의
 *  회차별 기록을 한 칸에 몰아 넣으면, 관리자가 철회 처리를 하려고 엑셀에서 열었다가
 *  저장할 때 잘린 채로 저장된다. 값 하나가 한 칸이면 그런 일이 없다.
 *
 *  묶음은 id → info → result 순서로 붙어 있다. 철회 처리는 "묶음" 열에서 info 를
 *  걸러 그 줄들을 지우는 것으로 끝난다 — 그래서 2~4단계에서 나온 값(장애정보에서
 *  유도된 출제 근거, 청각의 듣는 방법, 화면 맞추기 포함)은 반드시 info 에 둔다.
 *  result 에 섞이면 철회해도 지워지지 않는다 (CLAUDE.md "데이터 흐름").
 *
 *  모든 줄에 고유 ID 를 적는다. 여러 참여자 파일을 그냥 이어 붙여도 줄의 주인이
 *  남는다. ID 는 철회 후에도 남는 값이고 개인정보를 담지 않는다 (SYSTEM_SPEC 3-1).
 *
 *  값은 코드 그대로 쓴다 (예: 'severe', 'lowVision'). 화면 문구는 바뀔 수 있어서
 *  문구로 적으면 파일끼리 비교가 깨진다. 문구 대응은 src/data 에 있다.
 *
 *  항목 이름은 점으로 이은 경로다. 배열은 0부터 번호 (예: reactionTime.data.trials.3.rtMs).
 *  구성(항목 이름·묶음 배치)을 바꾸면 RESULT_FILE_FORMAT 을 올린다.
 * ─────────────────────────────────────────────────────────────────────────────
 */
export const RESULT_FILE_FORMAT = 'result-v1';

export const RESULT_FILE_HEADER = ['고유ID', '묶음', '항목', '값'] as const;

export type ResultGroup = 'id' | 'info' | 'result';

/** 값 하나를 칸에 적는 형태로. null·빈 배열·빈 객체는 빈 칸 (항목이 있었다는 사실은 남긴다). */
function flatten(key: string, value: unknown, out: [string, string][]): void {
  if (value === undefined) return;
  if (value === null) {
    out.push([key, '']);
  } else if (Array.isArray(value)) {
    if (value.length === 0) out.push([key, '']);
    value.forEach((item, index) => flatten(`${key}.${index}`, item, out));
  } else if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) out.push([key, '']);
    for (const [k, v] of entries) flatten(`${key}.${k}`, v, out);
  } else if (typeof value === 'number') {
    out.push([key, Number.isFinite(value) ? String(value) : '']);
  } else {
    out.push([key, String(value)]);
  }
}

/**
 * 결과 파일의 모든 줄 (머리줄 포함).
 * submittedAt — 파일을 만든 시각. 파일 이름의 날짜와 같은 값을 넘긴다.
 */
export function buildResultRows(draft: SessionDraft, submittedAt: Date): string[][] {
  const participantId = draft.basicInfo?.participantId ?? '';
  const rows: string[][] = [[...RESULT_FILE_HEADER]];
  const push = (group: ResultGroup, key: string, value: unknown) => {
    const cells: [string, string][] = [];
    flatten(key, value, cells);
    for (const [k, v] of cells) rows.push([participantId, group, k, v]);
  };

  /* ── id: 철회 후에도 남는다. 개인정보를 넣지 않는다 ── */
  push('id', 'participantId', participantId);
  push('id', 'participantIdIssuedAt', draft.basicInfo?.participantIdIssuedAt ?? null);
  push('id', 'consentVersion', draft.consent?.consentVersion ?? null);
  push('id', 'consentAgreedAt', draft.consent?.agreedAt ?? null);
  push('id', 'consent', draft.consent?.items ?? null);
  push('id', 'submittedAt', submittedAt.toISOString());
  push('id', 'fileFormat', RESULT_FILE_FORMAT);
  push('id', 'sessionSchemaVersion', SESSION_SCHEMA_VERSION);

  /* ── info: 철회 시 지운다. 2~4단계 입력과 거기서 나온 값 전부 ── */
  if (draft.basicInfo !== null) {
    const { participantId: _id, participantIdIssuedAt: _issued, ...basicInfo } = draft.basicInfo;
    push('info', 'basicInfo', basicInfo);
  }
  push('info', 'disability', draft.disability);
  push('info', 'deviceSpec', draft.deviceSpec);
  // 화면 맞추기 — 시청 거리·카드 크기. 측정값 해석에 필요해도 참여자 정보다 (SYSTEM_SPEC 3-5)
  draft.tests.viewingSetups.forEach((setup, index) => push('info', `viewingSetup.${index}`, setup));
  // 청각의 듣는 방법 — 보청기·인공와우 연결은 장애정보와 겹치는 민감정보다
  const hearing = draft.tests.records.hearing;
  if (hearing?.status === 'completed') push('info', 'hearingAudioSetup', hearing.data.audioSetup);
  // 출제 근거 — 장애정보에서 나온 값 (test-candidates §7 규칙 5)
  const reasons = assignmentReasons(draft);
  for (const test of TEST_DEFINITIONS) {
    const testReasons = reasons[test.id];
    if (testReasons !== undefined) push('info', `assignment.${test.id}`, testReasons.join(' '));
  }

  /* ── result: 철회 후에도 남는다. 테스트별 상태와 측정값만 ── */
  for (const test of TEST_DEFINITIONS) {
    const record = draft.tests.records[test.id];
    if (record === undefined) {
      // 냈는데 기록이 없다 = 하지 않고 넘어갔다 (예: 앞 단계로 돌아가 장애정보를 바꿨다)
      if (reasons[test.id] !== undefined) push('result', `${test.id}.status`, 'notDone');
      continue;
    }
    push('result', `${test.id}.status`, record.status);
    push('result', `${test.id}.finishedAt`, record.finishedAt);
    push('result', `${test.id}.runCount`, record.runCount);
    if (record.status === 'skipped') {
      push('result', `${test.id}.skipReason`, record.skipReason);
      continue;
    }
    if (test.id === 'hearing' && hearing?.status === 'completed') {
      const { audioSetup: _setup, ...rest } = hearing.data;
      push('result', `${test.id}.data`, rest);
    } else {
      push('result', `${test.id}.data`, record.data);
    }
  }

  return rows;
}
