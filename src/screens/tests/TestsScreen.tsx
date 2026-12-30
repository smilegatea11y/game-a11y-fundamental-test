import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { TEST_COMMON_COPY as C } from '../../data/testCopy';
import { nextStepLabel, stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import type { useSession } from '../../state/useSession';
import { estimatedMinutes, nextPendingTest, testPlanFor } from '../../tests/registry';
import type { TestDefinition } from '../../tests/registry';
import type { SkipReason, TestDataMap, TestId, TestRecord, TestsState } from '../../types/tests';
import { zoomChangedSince } from '../../state/viewingSetup';
import { TEST_COMPONENTS } from './testComponents';
import { ViewingSetupScreen } from './ViewingSetupScreen';
import '../consent/consent.css';
import './tests.css';

interface TestsScreenProps {
  session: ReturnType<typeof useSession>;
  onComplete: () => void;
  /**
   * 개발·검토용(src/sandbox "모든 테스트 이어서")에서만 넘긴다. 참여자 흐름에서는
   * 넘기지 않으며 장애 정보로 고른 목록(testPlanFor)을 쓴다.
   */
  planOverride?: readonly TestDefinition[];
  /** "이전 단계로" 버튼. 개발·검토용에서는 되돌아갈 단계가 없어 끈다 */
  showStepBack?: boolean;
}

/**
 * 역량 테스트 단계 (5단계).
 *
 * 이 참여자에게 해당하는 테스트(registry.ts)를 하나씩 보여준다. 테스트 하나가
 * 끝나거나 건너뛰어지면 결과를 바로 저장하고 다음 테스트로 넘어간다.
 * 그래서 중간에 창을 닫아도 **끝낸 테스트는 남고**, 다시 열면 아직 하지 않은
 * 테스트부터 이어진다. 하던 테스트는 처음부터 다시 한다 — 시간 측정을 중간에서
 * 이어 붙이면 값을 믿을 수 없다.
 */
export function TestsScreen({
  session,
  onComplete,
  planOverride,
  showStepBack = true,
}: TestsScreenProps) {
  const draft = session.draft;
  if (draft === null) return null;

  const plan = planOverride ?? testPlanFor(draft);
  const next =
    planOverride === undefined
      ? nextPendingTest(draft)
      : (plan.find((test) => draft.tests.records[test.id] === undefined) ?? null);

  if (next === null) {
    return <AllTestsDone session={session} onComplete={onComplete} showStepBack={showStepBack} />;
  }

  const tests = draft.tests;

  /*
   * 정보 입력에서 바로 테스트로 들어가면 적응하기 어렵다. 첫 테스트 앞에 몇 개를,
   * 대략 몇 분 동안 하는지 알리는 화면을 한 번 둔다.
   */
  if (!tests.welcomed) {
    return (
      <TestsWelcome
        session={session}
        plan={plan}
        showStepBack={showStepBack}
        onStart={() =>
          session.save(
            { tests: { ...tests, welcomed: true } },
            { type: 'step-entered', step: 'tests', detail: '테스트 시작 전 안내 확인' },
          )
        }
      />
    );
  }

  /* 테스트 하나를 끝낼 때마다 진행률을 보여 주고 숨을 돌리게 한다. */
  if (tests.breakPending) {
    const remaining = plan.filter((t) => tests.records[t.id] === undefined);
    return (
      <TestsBreak
        key={`break-${plan.length - remaining.length}`}
        session={session}
        plan={plan}
        remaining={remaining}
        next={next}
        onContinue={() => session.save({ tests: { ...tests, breakPending: false } })}
      />
    );
  }

  const saveRecord = <K extends TestId>(record: TestRecord<K>, detail: string) => {
    // 여러 부분으로 된 테스트(청각)의 중간 저장은 결과로 옮겨졌으니 지운다
    const { [record.testId as keyof TestsState['progress']]: _done, ...progress } = tests.progress;
    const nextTests: TestsState = {
      ...tests,
      records: { ...tests.records, [record.testId]: record },
      progress,
      breakPending: true,
    };
    session.save(
      { tests: nextTests },
      { type: record.status === 'completed' ? 'test-completed' : 'test-skipped', step: 'tests', detail },
    );
  };

  const handleRunStart = (test: TestDefinition) => () => {
    const count = (tests.runCounts[test.id] ?? 0) + 1;
    session.save(
      { tests: { ...tests, runCounts: { ...tests.runCounts, [test.id]: count } } },
      { type: 'test-started', step: 'tests', detail: `${test.shortTitle} 본측정 시작 (${count}번째)` },
    );
  };

  const runCountOf = (id: TestId) => Math.max(tests.runCounts[id] ?? 0, 1);

  const handleComplete = (test: TestDefinition) => (data: TestDataMap[typeof test.id]) =>
    saveRecord(
      {
        testId: test.id,
        status: 'completed',
        finishedAt: new Date().toISOString(),
        runCount: runCountOf(test.id),
        data,
      },
      `${test.shortTitle} 완료`,
    );

  const handleSkip = (test: TestDefinition) => (reason: SkipReason) =>
    saveRecord(
      {
        testId: test.id,
        status: 'skipped',
        finishedAt: new Date().toISOString(),
        runCount: tests.runCounts[test.id] ?? 0,
        skipReason: reason,
      },
      `${test.shortTitle} 건너뜀 (${reason})`,
    );

  /*
   * 시각 테스트의 첫 테스트 앞에서 화면 맞추기를 한 번 한다. 그 뒤 화면 배율(브라우저 확대,
   * 윈도우 화면 배율, 다른 모니터로 옮김)이 바뀌었으면 다음 시각 테스트 앞에서 다시 맞춘다 —
   * 1픽셀의 실제 크기가 달라졌기 때문이다. 저장되면 이 화면이 다시 그려지며 테스트로 넘어간다.
   */
  if (next.vision) {
    const last = tests.viewingSetups[tests.viewingSetups.length - 1];
    if (last === undefined || zoomChangedSince(last)) {
      return (
        <ViewingSetupScreen
          key={`viewing-setup-${tests.viewingSetups.length}`}
          session={session}
          reason={last === undefined ? 'first' : 'zoomChanged'}
          showStepBack={showStepBack}
        />
      );
    }
  }

  const Screen = TEST_COMPONENTS[next.id];
  return (
    <Screen
      // 테스트가 바뀌면 화면을 새로 만든다 — 상태가 섞이지 않고, 제목으로 포커스가 다시 간다.
      key={next.id}
      session={session}
      position={{ index: plan.indexOf(next) + 1, total: plan.length }}
      onRunStart={handleRunStart(next)}
      onComplete={handleComplete(next)}
      onSkip={handleSkip(next)}
      showStepBack={showStepBack}
    />
  );
}

/** 이 참여자의 테스트 목록을 칸으로 그린다. 끝낸 칸은 채우고(✓), 남은 칸은 비운다 */
function PlanBar({ plan, records }: { plan: readonly TestDefinition[]; records: TestsState['records'] }) {
  return (
    <ol className="tests-plan-bar" aria-hidden="true">
      {plan.map((t) => {
        const done = records[t.id] !== undefined;
        return (
          <li key={t.id} className={done ? 'tests-plan-bar__cell is-done' : 'tests-plan-bar__cell'}>
            {done ? '✓' : ''}
          </li>
        );
      })}
    </ol>
  );
}

interface TestsWelcomeProps {
  session: ReturnType<typeof useSession>;
  plan: readonly TestDefinition[];
  showStepBack: boolean;
  onStart: () => void;
}

function TestsWelcome({ session, plan, showStepBack, onStart }: TestsWelcomeProps) {
  const headingRef = useScreenSetup(C.welcome.title, true);
  const { current } = stepProgress('tests');
  const tests = session.draft?.tests;
  const minutes = estimatedMinutes(plan, (tests?.viewingSetups.length ?? 0) === 0);

  return (
    <main className="page" id="main">
      <p className="page__step">{current}단계 / 역량 테스트</p>
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.welcome.title}
      </h1>
      <SaveStatus state={session.saveState} error={session.saveError} />

      <p className="section__lead">{C.welcome.lead}</p>
      <div className="tests-summary">
        <p className="tests-summary__big">
          <span>{C.welcome.count(plan.length)}</span>
          <span className="tests-summary__sep" aria-hidden="true">
            ·
          </span>
          <span>{C.welcome.time(minutes)}</span>
        </p>
        <p className="tests-summary__note">{C.welcome.timeNote}</p>
      </div>

      <ul className="tests-points">
        {C.welcome.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>

      <div className="tests-go">
        <button type="button" className="btn btn--primary tests-go__button" onClick={onStart}>
          {C.welcome.start}
        </button>
      </div>
      {showStepBack && <StepBackButton session={session} to="device" />}
    </main>
  );
}

interface TestsBreakProps {
  session: ReturnType<typeof useSession>;
  plan: readonly TestDefinition[];
  remaining: readonly TestDefinition[];
  next: TestDefinition;
  onContinue: () => void;
}

function TestsBreak({ session, plan, remaining, next, onContinue }: TestsBreakProps) {
  const done = plan.length - remaining.length;
  const title = C.progressBreak.title(done, plan.length);
  const headingRef = useScreenSetup(title, true);
  const { current } = stepProgress('tests');
  const tests = session.draft?.tests;
  const minutes = estimatedMinutes(remaining, (tests?.viewingSetups.length ?? 0) === 0);

  return (
    <main className="page" id="main">
      <p className="page__step">{current}단계 / 역량 테스트</p>
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        <span aria-hidden="true">✓ </span>
        {title}
      </h1>
      <SaveStatus state={session.saveState} error={session.saveError} />

      <PlanBar plan={plan} records={tests?.records ?? {}} />

      <div className="tests-summary">
        <p className="tests-summary__big">{C.progressBreak.next(next.shortTitle)}</p>
        <p className="tests-summary__note">
          {C.progressBreak.remaining(remaining.length, minutes)}
        </p>
      </div>
      <p className="section__lead">{C.progressBreak.rest}</p>

      <div className="tests-go">
        <button type="button" className="btn btn--primary tests-go__button" onClick={onContinue}>
          {C.progressBreak.continue}
        </button>
      </div>
    </main>
  );
}

function AllTestsDone({
  session,
  onComplete,
  showStepBack,
}: {
  session: ReturnType<typeof useSession>;
  onComplete: () => void;
  showStepBack: boolean;
}) {
  const headingRef = useScreenSetup(C.allDone.title, true);
  const { current } = stepProgress('tests');

  return (
    <main className="page" id="main">
      <p className="page__step">{current}단계 / 역량 테스트</p>
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        <span aria-hidden="true">✓ </span>
        {C.allDone.title}
      </h1>
      <SaveStatus state={session.saveState} error={session.saveError} />
      <p className="section__lead">{C.allDone.body}</p>
      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={onComplete}>
          {nextStepLabel('tests')}
        </button>
      </div>
      {showStepBack && <StepBackButton session={session} to="device" />}
    </main>
  );
}
