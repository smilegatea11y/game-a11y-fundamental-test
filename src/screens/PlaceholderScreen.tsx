import { SaveStatus } from '../components/a11y/SaveStatus';
import { StepBackButton } from '../components/ui/StepBackButton';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { SUBMISSION_INFO } from '../data/consentItems';
import { ASPECT_GROUP_MAP, TYPE_LABEL } from '../data/disabilityFields';
import { buildResultFilename } from '../lib/csv';
import { PARTICIPANT_ID_EXAMPLE } from '../lib/participantId';
import { STEP_LABEL, STEP_ORDER } from '../lib/sessionStore';
import type { SessionStep } from '../lib/sessionStore';
import { useScreenSetup } from '../lib/useScreenSetup';
import type { useSession } from '../state/useSession';
import type { TestDataMap, TestRecord } from '../types/tests';
import './consent/consent.css';

type CompletedRecord = Extract<TestRecord, { status: 'completed' }>;

interface PlaceholderScreenProps {
  step: SessionStep;
  session: ReturnType<typeof useSession>;
}

const LOG_TYPE_LABEL: Record<string, string> = {
  'session-started': '세션 시작',
  'consent-granted': '동의 완료',
  'step-entered': '단계 진입',
  'section-saved': '입력 저장',
  'session-reset': '세션 초기화',
  'save-failed': '저장 실패',
  'test-started': '테스트 시작',
  'test-completed': '테스트 완료',
  'test-skipped': '테스트 건너뜀',
};

/**
 * 아직 만들지 않은 단계를 받는 공용 화면.
 *
 * 단계별로 빈 화면을 따로 만들면 나중에 실제 화면으로 바꿀 때마다 지워야 할
 * 파일이 늘어난다. 하나로 받고, 해당 단계가 구현되면 App 의 분기에서 빼면 된다.
 *
 * 아래 "진행 기록"은 개발·검증용 표시다. 실제 화면이 모두 붙으면 제거한다.
 */
export function PlaceholderScreen({ step, session }: PlaceholderScreenProps) {
  const label = STEP_LABEL[step];
  const headingRef = useScreenSetup(label, true);
  const { draft, log, saveState, saveError, reset } = session;

  const stepNumber = STEP_ORDER.indexOf(step) + 1;
  // 한 단계 뒤. 동의 화면(index 0)으로는 여기서 돌아가지 않는다.
  const previousStep = STEP_ORDER[STEP_ORDER.indexOf(step) - 1] ?? null;
  const basicInfo = draft?.basicInfo ?? null;
  const disability = draft?.disability ?? null;
  const deviceSpec = draft?.deviceSpec ?? null;

  return (
    <main className="page" id="main">
      <p className="page__step">
        {stepNumber}단계 / {label}
      </p>

      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {label}
      </h1>

      <ThemeToggle />

      <SaveStatus state={saveState} error={saveError} />

      <section className="notice" aria-labelledby="pending-heading">
        <h2 className="notice__heading" id="pending-heading">
          이 단계는 아직 준비 중입니다
        </h2>
        <ul className="notice__list">
          <li>
            <strong>지금까지 입력하신 내용은 저장되어 있습니다.</strong> 창을 닫아도 이 브라우저에서
            이어서 하실 수 있습니다.
          </li>
          <li>남은 단계가 완성되면 이어서 진행하시게 됩니다.</li>
        </ul>
      </section>

      {/*
        * 지금까지 저장된 내용 요약. 개발·검증용 표시이며 실제 화면이 모두
        * 붙으면 제거한다. 값 자체보다 "어디까지 저장됐는지"를 보기 위한 것이라
        * 민감한 자유 서술(장애 주관식)은 길이만 표시하고 내용은 싣지 않는다.
        */}
      {(basicInfo !== null || disability !== null || deviceSpec !== null) ? (
        <section className="section" aria-labelledby="saved-heading">
          <h2 className="section__heading" id="saved-heading">
            저장된 입력 내용
          </h2>
          <dl className="detail-list">
            {basicInfo !== null ? (
              <>
                <div className="detail-list__row">
                  <dt>고유 ID</dt>
                  <dd>
                    <code>{basicInfo.participantId || '(아직 만들지 않음)'}</code>
                  </dd>
                </div>
                <div className="detail-list__row">
                  <dt>선호 장르</dt>
                  <dd>{basicInfo.genres.length > 0 ? basicInfo.genres.join(', ') : '(미입력)'}</dd>
                </div>
                <div className="detail-list__row">
                  <dt>평소 보조기기</dt>
                  <dd>
                    {basicInfo.dailyAssistiveDeviceUse === 'yes'
                      ? `사용 — ${basicInfo.dailyAssistiveDeviceNames || '명칭 미입력'}`
                      : basicInfo.dailyAssistiveDeviceUse === 'no'
                        ? '사용하지 않음'
                        : '(미입력)'}
                  </dd>
                </div>
              </>
            ) : null}

            {disability !== null ? (
              <>
                <div className="detail-list__row">
                  <dt>장애인 등록</dt>
                  <dd>
                    {disability.registration === 'registered'
                      ? '등록 장애인'
                      : disability.registration === 'unregistered'
                        ? '미등록 (접근성 문제 있음)'
                        : '(미입력)'}
                  </dd>
                </div>
                {disability.registration === 'registered' ? (
                  <>
                    <div className="detail-list__row">
                      <dt>장애 정도</dt>
                      <dd>
                        {disability.severity === 'severe'
                          ? '심한 장애 (중증)'
                          : disability.severity === 'mild'
                            ? '심하지 않은 장애 (경증)'
                            : '(미입력)'}
                      </dd>
                    </div>
                    <div className="detail-list__row">
                      <dt>장애 유형</dt>
                      <dd>
                        {disability.types.length > 0
                          ? disability.types.map((t) => TYPE_LABEL[t]).join(', ')
                          : '(미입력)'}
                      </dd>
                    </div>
                  </>
                ) : null}
                {disability.registration === 'unregistered' ? (
                  <div className="detail-list__row">
                    <dt>영향을 주는 영역</dt>
                    <dd>
                      {disability.affectedAreas.length > 0
                        ? disability.affectedAreas
                            .map((a) => ASPECT_GROUP_MAP[a].title)
                            .join(', ')
                        : '(미입력)'}
                    </dd>
                  </div>
                ) : null}
                <div className="detail-list__row">
                  <dt>세부 양상</dt>
                  <dd>
                    {Object.values(disability.aspectsByGroup).flat().length > 0
                      ? `${Object.values(disability.aspectsByGroup).flat().length}건 선택`
                      : '(미입력)'}
                  </dd>
                </div>
                <div className="detail-list__row">
                  <dt>주관식 설명</dt>
                  <dd>
                    {disability.narrative.length > 0
                      ? `${disability.narrative.length}자 입력됨`
                      : '(비워둠 — 선택 항목)'}
                  </dd>
                </div>
              </>
            ) : null}

            {deviceSpec !== null ? (
              <>
                <div className="detail-list__row">
                  <dt>게임할 때 쓰는 입력장치</dt>
                  <dd>
                    {deviceSpec.inputDevices.length > 0
                      ? deviceSpec.inputDevices.join(', ')
                      : '(미입력)'}
                  </dd>
                </div>
                <div className="detail-list__row">
                  <dt>화면 모델명</dt>
                  <dd>{deviceSpec.screenModelName || '(비워둠 — 선택 항목)'}</dd>
                </div>
                <div className="detail-list__row">
                  <dt>그 외 기기·보조기기</dt>
                  <dd>
                    {deviceSpec.extraDevices.length > 0
                      ? deviceSpec.extraDevices.map((d) => d.modelName).join(', ')
                      : '(없음)'}
                  </dd>
                </div>
              </>
            ) : null}

            {draft !== null
              ? Object.values(draft.tests.records).map((record) =>
                  record === undefined ? null : (
                    <div className="detail-list__row" key={record.testId}>
                      <dt>테스트: {record.testId}</dt>
                      <dd>
                        {record.status === 'skipped'
                          ? `건너뜀 (${record.skipReason})`
                          : `완료 — ${describeTestData(record)}, 프레임 ${record.data.environment.frameIntervalMs ?? '-'}ms`}
                        {` · 본측정 시작 ${record.runCount}회`}
                      </dd>
                    </div>
                  ),
                )
              : null}
          </dl>
        </section>
      ) : null}

      <section className="section" aria-labelledby="remaining-heading">
        <h2 className="section__heading" id="remaining-heading">
          전체 단계
        </h2>
        <ol className="roadmap">
          {STEP_ORDER.map((s, index) => (
            <li key={s}>
              <strong>
                {index + 1}. {STEP_LABEL[s]}
              </strong>
              {s === step ? ' — 준비 중' : index < stepNumber - 1 ? ' — 완료' : ''}
            </li>
          ))}
        </ol>
      </section>

      <section className="section" aria-labelledby="csv-heading">
        <h2 className="section__heading" id="csv-heading">
          결과 제출 방식
        </h2>
        <p className="section__lead">
          모든 단계를 마치면 결과가 CSV 파일 하나로 저장되고, 참여자가 그 파일을 안내된 주소로
          직접 보냅니다. 서버로 전송되는 정보는 없습니다.
        </p>
        <dl className="detail-list">
          <div className="detail-list__row">
            <dt>파일명 형식</dt>
            <dd>
              <code>
                {buildResultFilename(
                  basicInfo?.participantId || PARTICIPANT_ID_EXAMPLE,
                  new Date(2026, 8, 9),
                )}
              </code>
            </dd>
          </div>
          <div className="detail-list__row">
            <dt>제출 주소</dt>
            <dd>{SUBMISSION_INFO.email}</dd>
          </div>
        </dl>
      </section>

      <section className="section" aria-labelledby="log-heading">
        <h2 className="section__heading" id="log-heading">
          진행 기록
        </h2>
        <p className="section__lead">
          이 브라우저에 저장된 진행 로그입니다. 개발·검증용 표시이며 실제 화면이 모두 붙으면
          제거합니다.
          {draft !== null
            ? ` 세션 ${draft.sessionId.slice(0, 8)} · 마지막 저장 ${new Date(
                draft.updatedAt,
              ).toLocaleString('ko-KR')}`
            : ''}
        </p>
        <ol className="roadmap">
          {log.map((entry, index) => (
            <li key={`${entry.at}-${index}`}>
              <strong>{LOG_TYPE_LABEL[entry.type] ?? entry.type}</strong>{' '}
              {new Date(entry.at).toLocaleTimeString('ko-KR')}
              {entry.detail ? ` — ${entry.detail}` : ''}
            </li>
          ))}
        </ol>
      </section>

      <div className="actions">
        {/*
          되돌릴 수 없는 동작이라 확인을 한 번 받는다. 확인 없이 지우면
          잘못 눌렀을 때 30분 넘게 입력한 내용이 그 자리에서 사라진다.
        */}
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => {
            if (
              window.confirm(
                '저장된 동의와 입력, 진행 기록을 모두 지우고 1단계로 돌아갑니다. 되돌릴 수 없습니다. 계속하시겠습니까?',
              )
            ) {
              reset();
            }
          }}
        >
          진행 기록 초기화 (개발용)
        </button>
        <p className="actions__hint">
          저장된 동의와 입력, 진행 로그를 지우고 1단계 동의 화면으로 돌아갑니다. 개발·검증 중에만
          사용합니다.
        </p>
        {previousStep !== null ? <StepBackButton session={session} to={previousStep} /> : null}
      </div>
    </main>
  );
}

/** 저장된 테스트 결과의 한 줄 요약. 결과 제출 화면이 생기면 이 자리표시 화면과 함께 없어진다. */
function describeTestData(record: CompletedRecord): string {
  switch (record.testId) {
    case 'reactionTime': {
      const s = (record.data as TestDataMap['reactionTime']).summary;
      return `반응 ${s.hitCount}회, 중앙값 ${s.medianMs ?? '-'}ms`;
    }
    case 'choiceReaction': {
      const s = (record.data as TestDataMap['choiceReaction']).summary;
      return `맞음 ${s.hitCount}회, 중앙값 ${s.medianMs ?? '-'}ms`;
    }
    case 'pointing': {
      const s = (record.data as TestDataMap['pointing']).summary;
      return `처리량 ${s.throughputBps ?? '-'} bits/s, 오류율 ${s.errorRate ?? '-'}`;
    }
    case 'keyCombo': {
      const kinds = (record.data as TestDataMap['keyCombo']).summary.kinds;
      const hits = kinds.reduce((sum, k) => sum + k.hitCount, 0);
      const total = kinds.reduce((sum, k) => sum + k.trialCount, 0);
      return `성공 ${hits} / ${total}회`;
    }
    case 'tapping': {
      const s = (record.data as TestDataMap['tapping']).summary;
      return `10초 초당 ${s.burstTapsPerSecond ?? '-'}회, 30초 감소율 ${s.sustainedDecline ?? '-'}`;
    }
    case 'hearing': {
      const parts = Object.entries((record.data as TestDataMap['hearing']).parts);
      return parts.map(([id, p]) => `${id} ${p?.status === 'completed' ? '완료' : '건너뜀'}`).join(', ');
    }
    case 'seeing': {
      const parts = Object.entries((record.data as TestDataMap['seeing']).parts);
      return parts.map(([id, p]) => `${id} ${p?.status === 'completed' ? '완료' : '건너뜀'}`).join(', ');
    }
    case 'text': {
      const parts = Object.entries((record.data as TestDataMap['text']).parts);
      return parts.map(([id, p]) => `${id} ${p?.status === 'completed' ? '완료' : '건너뜀'}`).join(', ');
    }
    case 'color': {
      const parts = Object.entries((record.data as TestDataMap['color']).parts);
      const label = { completed: '완료', skipped: '건너뜀', notAssigned: '배정 안 됨' } as const;
      return parts.map(([id, p]) => `${id} ${p ? label[p.status] : '-'}`).join(', ');
    }
    case 'goNoGo': {
      const s = (record.data as TestDataMap['goNoGo']).summary;
      return `잘못 누름 ${s.commissionCount}/${s.noGoCount}, 놓침 ${s.missCount}/${s.goCount}`;
    }
    case 'fieldExtent': {
      const s = (record.data as TestDataMap['fieldExtent']).summary;
      return `보이는 화면 ${Math.round(s.visibleAreaRatio * 100)}%, 끝까지 ${s.edgeCount} · 안 보임 ${s.notSeenCount}방향`;
    }
    case 'vigilance': {
      const s = (record.data as TestDataMap['vigilance']).summary;
      return `신호 ${s.stimulusCount}회, 끊김 ${s.lapseCount}, 너무 빠름 ${s.falseStartCount}`;
    }
    case 'corsi': {
      const s = (record.data as TestDataMap['corsi']).summary;
      return `기억 폭 ${s.span}, 맞힘 ${s.correctTrialCount}/${s.trialCount}`;
    }
    case 'flanker': {
      const s = (record.data as TestDataMap['flanker']).summary;
      return `맞힘 ${s.congruent.correctCount + s.incongruent.correctCount}/${s.congruent.trialCount + s.incongruent.trialCount}, 방해 ${s.interferenceMedianMs ?? '-'}ms`;
    }
    case 'visualField': {
      const s = (record.data as TestDataMap['visualField']).summary;
      return `맞힘 ${s.hitCount}/${s.trialCount}, 찾기·반응 중앙값 ${s.medianOnsetMs ?? '-'}ms`;
    }
    case 'holdRelease': {
      const s = (record.data as TestDataMap['holdRelease']).summary;
      return `끝까지 누름 ${s.reachedCount}/${s.trialCount}, 떼기까지 중앙값 ${s.medianReleaseLatencyMs ?? '-'}ms`;
    }
  }
}
