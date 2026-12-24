import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TEST_COMMON_COPY as C } from '../../data/testCopy';
import { nextStepLabel, stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import type { useSession } from '../../state/useSession';
import { nextPendingTest, testPlanFor } from '../../tests/registry';
import type { TestDefinition } from '../../tests/registry';
import type { SkipReason, TestDataMap, TestId, TestRecord, TestsState } from '../../types/tests';
import { zoomChangedSince } from '../../state/viewingSetup';
import { TEST_COMPONENTS } from './testComponents';
import { ViewingSetupScreen } from './ViewingSetupScreen';
import '../consent/consent.css';

interface TestsScreenProps {
  session: ReturnType<typeof useSession>;
  onComplete: () => void;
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
export function TestsScreen({ session, onComplete }: TestsScreenProps) {
  const draft = session.draft;
  if (draft === null) return null;

  const plan = testPlanFor(draft);
  const next = nextPendingTest(draft);

  if (next === null) {
    return <AllTestsDone session={session} onComplete={onComplete} />;
  }

  const tests = draft.tests;

  const saveRecord = <K extends TestId>(record: TestRecord<K>, detail: string) => {
    // 여러 부분으로 된 테스트(청각)의 중간 저장은 결과로 옮겨졌으니 지운다
    const { [record.testId as keyof TestsState['progress']]: _done, ...progress } = tests.progress;
    const nextTests: TestsState = {
      ...tests,
      records: { ...tests.records, [record.testId]: record },
      progress,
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
    />
  );
}

function AllTestsDone({ session, onComplete }: TestsScreenProps) {
  const headingRef = useScreenSetup(C.allDone.title, true);
  const { current } = stepProgress('tests');

  return (
    <main className="page" id="main">
      <p className="page__step">{current}단계 / 역량 테스트</p>
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        <span aria-hidden="true">✓ </span>
        {C.allDone.title}
      </h1>
      <ThemeToggle />
      <SaveStatus state={session.saveState} error={session.saveError} />
      <p className="section__lead">{C.allDone.body}</p>
      <div className="actions">
        <button type="button" className="btn btn--primary" onClick={onComplete}>
          {nextStepLabel('tests')}
        </button>
      </div>
      <StepBackButton session={session} to="device" />
    </main>
  );
}
