import { useEffect, useMemo, useRef, useState } from 'react';
import { AppHeader } from '../components/ui/AppHeader';
import { SKIP_REASON_OPTIONS } from '../data/testCopy';
import { useScreenSetup } from '../lib/useScreenSetup';
import { TEST_COMPONENTS } from '../screens/tests/testComponents';
import { TestsScreen } from '../screens/tests/TestsScreen';
import { ViewingSetupScreen } from '../screens/tests/ViewingSetupScreen';
import { VIEWING_DISTANCE_OPTIONS } from '../data/viewingSetupCopy';
import type { ViewingSetup } from '../types/viewingSetup';
import { TEST_DEFINITIONS } from '../tests/registry';
import type { TestDefinition } from '../tests/registry';
import type { SkipReason, TestDataMap, TestId, TestsState } from '../types/tests';
import { CompletedResult } from './resultViews';
import { REVIEW_BUILD, sandboxUrl } from './sandbox';
import { useSandboxSession } from './useSandboxSession';
import '../screens/consent/consent.css';
import './sandbox.css';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  개발용 단독 테스트 화면
 * ─────────────────────────────────────────────────────────────────────────────
 *  테스트를 고칠 때마다 동의 → 기본정보 → 장애정보 → 기기사양을 다시 거치지
 *  않도록, 테스트 하나만 바로 열어 해 보고 결과를 확인한다.
 *
 *  - 개발 서버(npm run dev)에서만 열린다. 배포 빌드에는 이 코드가 들어가지 않는다
 *    (src/sandbox/sandbox.ts)
 *  - 참여자 초안(localStorage)을 읽지도 쓰지도 않는다
 *  - 결과 수치를 보여준다 — 참여자 화면에서는 금지된 일이고, 그래서 이 화면은
 *    참여자에게 열리면 안 된다
 * ─────────────────────────────────────────────────────────────────────────────
 */

type Outcome =
  | { kind: 'completed'; data: TestDataMap[TestId]; runCount: number }
  | { kind: 'skipped'; reason: SkipReason };

/** 화면 맞추기는 테스트가 아니라 registry 에 없다. 단독 화면에서는 이 id 로 연다 */
const VIEWING_SETUP_ID = 'viewingSetup';
/** 모든 테스트를 실제 참여자 흐름(시작 전 화면 → 테스트 → 진행률 화면 …)대로 이어서 */
const ALL_TESTS_ID = 'all';

export function TestSandbox({ testId }: { testId: string }) {
  if (testId === VIEWING_SETUP_ID) return <SandboxViewingSetup />;
  if (testId === ALL_TESTS_ID) return <SandboxAllTests />;
  const test = TEST_DEFINITIONS.find((t) => t.id === testId);
  if (!test) return <SandboxIndex unknownId={testId || null} />;
  return <SandboxRunner test={test} />;
}

function SandboxBanner() {
  return (
    <p className="sandbox-banner">
      {REVIEW_BUILD ? (
        <>
          <strong>검토용 빌드</strong> — 배포 전 확인용입니다. 참여자에게 공개되는 사이트에는 들어가지
          않습니다.
        </>
      ) : (
        <>
          <strong>개발용 단독 테스트 화면</strong> — 개발 서버에서만 열리고 참여자에게는 보이지
          않습니다.
        </>
      )}{' '}
      입력과 결과는 어디에도 저장되지 않으며 새로고침하면 사라집니다.
    </p>
  );
}

function SandboxIndex({ unknownId }: { unknownId: string | null }) {
  const headingRef = useScreenSetup('단독 테스트 목록', false);
  return (
    <main className="page" id="main">
      <SandboxBanner />
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        단독 테스트 목록
      </h1>
      {unknownId !== null && (
        <p className="notice">
          <span aria-hidden="true">⚠ </span>"{unknownId}" 테스트를 찾을 수 없습니다. 아래에서 골라 주세요.
        </p>
      )}
      <p className="sandbox-all">
        <a className="btn btn--primary sandbox-link-button" href={sandboxUrl(ALL_TESTS_ID)}>
          모든 테스트 이어서 하기 ({TEST_DEFINITIONS.length}개)
        </a>
      </p>
      <h2 className="section__heading">하나씩 해 보기</h2>
      <ul className="sandbox-list">
        {TEST_DEFINITIONS.map((t) => (
          <li key={t.id}>
            <a href={sandboxUrl(t.id)}>{t.shortTitle}</a> <code>{t.id}</code>
          </li>
        ))}
        <li>
          <a href={sandboxUrl(VIEWING_SETUP_ID)}>화면 맞추기 (시각 테스트 앞 단계)</a> <code>{VIEWING_SETUP_ID}</code>
        </li>
      </ul>
    </main>
  );
}

function SandboxRunner({ test }: { test: TestDefinition }) {
  const [lightSensitive, setLightSensitive] = useState(false);
  const [colorBlueYellow, setColorBlueYellow] = useState(false);
  const conditions = useMemo(() => ({ lightSensitive, colorBlueYellow }), [lightSensitive, colorBlueYellow]);
  const session = useSandboxSession(conditions);
  const [round, setRound] = useState(1);
  const [runCount, setRunCount] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const restart = () => {
    session.reset(); // 청각 테스트의 중간 저장(progress)도 지운다
    setOutcome(null);
    setRunCount(0);
    setRound((n) => n + 1);
  };

  if (outcome !== null) {
    return <SandboxResult test={test} outcome={outcome} onRestart={restart} />;
  }

  const Screen = TEST_COMPONENTS[test.id];
  return (
    <>
      <header className="page sandbox-bar">
        <SandboxBanner />
        <fieldset className="sandbox-conditions">
          <legend>참여자 조건 흉내 내기</legend>
          <label className="sandbox-check">
            <input
              type="checkbox"
              checked={lightSensitive}
              onChange={(e) => {
                setLightSensitive(e.target.checked);
                setRound((n) => n + 1);
              }}
            />
            빛·점멸 민감 (뇌전증) 참여자
          </label>
          <label className="sandbox-check">
            <input
              type="checkbox"
              checked={colorBlueYellow}
              onChange={(e) => {
                setColorBlueYellow(e.target.checked);
                setRound((n) => n + 1);
              }}
            />
            색각이상: 파랑과 노랑 구분이 어려운 참여자
          </label>
        </fieldset>
        <p>
          <a href={sandboxUrl('')}>단독 테스트 목록으로</a>
        </p>
      </header>
      <Screen
        key={round}
        session={session}
        position={{ index: 1, total: 1 }}
        showStepBack={false}
        onRunStart={() => setRunCount((n) => n + 1)}
        onComplete={(data) => setOutcome({ kind: 'completed', data, runCount: Math.max(runCount, 1) })}
        onSkip={(reason) => setOutcome({ kind: 'skipped', reason })}
      />
    </>
  );
}

function SandboxResult({
  test,
  outcome,
  onRestart,
}: {
  test: TestDefinition;
  outcome: Outcome;
  onRestart: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = `${test.shortTitle} 결과 (개발용)`;
    headingRef.current?.focus();
  }, [test.shortTitle]);

  return (
    <main className="page" id="main">
      <SandboxBanner />
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {test.shortTitle} 결과
      </h1>

      {outcome.kind === 'skipped' ? (
        <p className="notice">
          건너뜀 — 이유: {SKIP_REASON_OPTIONS.find((o) => o.value === outcome.reason)?.label}{' '}
          <code>({outcome.reason})</code>
        </p>
      ) : (
        <CompletedResult testId={test.id} data={outcome.data} runCount={outcome.runCount} />
      )}

      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={onRestart}>
          처음부터 다시 하기
        </button>
        <a className="btn btn--secondary sandbox-link-button" href={sandboxUrl('')}>
          단독 테스트 목록으로
        </a>
      </div>
    </main>
  );
}

const NO_CONDITIONS = { lightSensitive: false, colorBlueYellow: false };

/**
 * 모든 테스트를 참여자 흐름 그대로 이어서 한다 — 테스트 시작 전 화면, 시각 테스트 앞 화면 맞추기,
 * 테스트 사이 진행률 화면까지 실제 TestsScreen 을 쓴다. 장애 정보로 고르지 않고 21개 전부를 낸다.
 * 다 끝나면 모든 결과를 한 화면에 보여 준다 (개발·검토용이라 결과 수치를 보여 줘도 된다).
 */
function SandboxAllTests() {
  const session = useSandboxSession(NO_CONDITIONS);
  const [finished, setFinished] = useState(false);

  if (finished && session.draft !== null) {
    return <SandboxAllResults records={session.draft.tests.records} />;
  }

  /*
   * 검토용 임시 건너뛰기 (2026-12-30 요청). 전체를 이어서 확인하다가 고칠 곳이 나온 테스트를
   * 끝까지 하지 않고 다음으로 넘어간다. 참여자의 "할 수 없어요"와 섞이지 않게 이유를 비워
   * 두고, 결과 화면에서 "검토 중 건너뜀"으로 보인다. 하던 측정은 화면이 바뀌며 정리된다.
   */
  const tests = session.draft?.tests;
  const current = tests ? (TEST_DEFINITIONS.find((t) => tests.records[t.id] === undefined) ?? null) : null;
  const skipCurrent = () => {
    if (!tests || current === null) return;
    const { [current.id as keyof TestsState['progress']]: _dropped, ...progress } = tests.progress;
    session.save(
      {
        tests: {
          ...tests,
          welcomed: true,
          breakPending: true,
          progress,
          records: {
            ...tests.records,
            [current.id]: {
              testId: current.id,
              status: 'skipped',
              finishedAt: new Date().toISOString(),
              runCount: tests.runCounts[current.id] ?? 0,
            },
          },
        },
      },
      { type: 'test-skipped', step: 'tests', detail: `${current.shortTitle} 검토 중 건너뜀` },
    );
  };

  return (
    <>
      <header className="page sandbox-bar">
        <SandboxBanner />
        <p className="sandbox-skip">
          <a href={sandboxUrl('')}>테스트 목록으로</a>
          {current !== null && (
            <button type="button" className="btn btn--secondary" onClick={skipCurrent}>
              다음 테스트로 건너뛰기 <span className="sandbox-skip__now">(지금: {current.shortTitle})</span>
            </button>
          )}
        </p>
      </header>
      <TestsScreen
        session={session}
        onComplete={() => setFinished(true)}
        planOverride={TEST_DEFINITIONS}
        showStepBack={false}
      />
    </>
  );
}

function SandboxAllResults({
  records,
}: {
  records: NonNullable<ReturnType<typeof useSandboxSession>['draft']>['tests']['records'];
}) {
  const headingRef = useScreenSetup('모든 테스트 결과 (검토용)', false);
  return (
    <main className="page" id="main">
      <SandboxBanner />
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        모든 테스트 결과
      </h1>
      {TEST_DEFINITIONS.map((test) => {
        const record = records[test.id];
        return (
          <section className="section" key={test.id} aria-labelledby={`all-result-${test.id}`}>
            <h2 className="section__heading" id={`all-result-${test.id}`}>
              {test.shortTitle} <code>{test.id}</code>
            </h2>
            {record === undefined ? (
              <p>기록 없음</p>
            ) : record.status === 'skipped' ? (
              <p className="notice">
                {record.skipReason === undefined
                  ? '검토 중 건너뜀 (다음 테스트로 건너뛰기 버튼)'
                  : `건너뜀 — 이유: ${SKIP_REASON_OPTIONS.find((o) => o.value === record.skipReason)?.label}`}
              </p>
            ) : (
              <CompletedResult testId={test.id} data={record.data} runCount={record.runCount} />
            )}
          </section>
        );
      })}
      <div className="actions">
        <a className="btn btn--secondary sandbox-link-button" href={sandboxUrl('')}>
          테스트 목록으로
        </a>
      </div>
    </main>
  );
}

/**
 * 화면 맞추기 단독 화면. 참여자 흐름에서는 시각 테스트 앞에 저절로 나온다 (TestsScreen).
 * 결과에 "보는 각도 1°가 몇 픽셀인지"를 함께 보여 카드·거리 값이 그럴듯한지 확인한다.
 */
function SandboxViewingSetup() {
  const session = useSandboxSession(NO_CONDITIONS);
  const [round, setRound] = useState(1);
  const [setup, setSetup] = useState<ViewingSetup | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (setup === null) return;
    document.title = '화면 맞추기 결과 (개발용)';
    headingRef.current?.focus();
  }, [setup]);

  if (setup === null) {
    return (
      <>
        <header className="page sandbox-bar">
          <SandboxBanner />
          <p>
            <a href={sandboxUrl('')}>단독 테스트 목록으로</a>
          </p>
        </header>
        <ViewingSetupScreen key={round} session={session} reason="first" showStepBack={false} onDone={setSetup} />
      </>
    );
  }

  // 구간은 가운데 값으로 어림한다 (시스템 B 도 같은 방식을 쓸 수 있다)
  const BAND_MID_CM: Record<string, number> = { under30: 25, from30to50: 40, from50to70: 60, over70: 85 };
  const cm = setup.distanceCm ?? BAND_MID_CM[setup.distance];
  const pxPerDegree =
    setup.card.status === 'matched' && cm !== undefined
      ? Math.round(((Math.tan(Math.PI / 180) * cm * 10) / setup.card.mmPerPx) * 10) / 10
      : null;
  const distanceLabel = VIEWING_DISTANCE_OPTIONS.find((o) => o.value === setup.distance)?.label;

  return (
    <main className="page" id="main">
      <SandboxBanner />
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        화면 맞추기 결과
      </h1>
      <dl className="detail-list">
        <dt>카드</dt>
        <dd>
          {setup.card.status === 'matched'
            ? `가로 ${setup.card.widthPx}px → 1px = ${setup.card.mmPerPx}mm`
            : '건너뜀 (기기사양으로 대신)'}
        </dd>
        <dt>거리</dt>
        <dd>
          {distanceLabel} <code>({setup.distance})</code>
          {setup.distanceCm !== null && ` — ${setup.distanceCm}cm`}
        </dd>
        <dt>보는 각도 1°</dt>
        <dd>{pxPerDegree === null ? '계산 안 됨' : `약 ${pxPerDegree}px (거리 ${cm}cm 로 어림)`}</dd>
        <dt>배율 · 창 크기</dt>
        <dd>{`${setup.devicePixelRatio} · ${setup.viewportWidth}×${setup.viewportHeight}`}</dd>
        <dt>방식</dt>
        <dd>
          <code>{setup.protocol}</code> · {setup.reason}
        </dd>
      </dl>
      <div className="actions">
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            session.reset();
            setSetup(null);
            setRound((n) => n + 1);
          }}
        >
          처음부터 다시 하기
        </button>
        <a className="btn btn--secondary sandbox-link-button" href={sandboxUrl('')}>
          단독 테스트 목록으로
        </a>
      </div>
    </main>
  );
}

/** 참여자 화면과 같은 머리 막대 (화면 밝기 포함) */
export const SandboxHeader = AppHeader;
