import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TEST_COMMON_COPY as COMMON, VIGILANCE_COPY as C } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { MAIN_CONFIG, PRACTICE_CONFIG } from '../../tests/vigilance/config';
import { createVigilanceRunner } from '../../tests/vigilance/runner';
import type { AbortCause, VigilanceRunner } from '../../tests/vigilance/runner';
import { buildVigilanceResult } from '../../tests/vigilance/summary';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 신호 3번 (너무 빠르면 알려 준다). 끝나면 버튼 없이 바로 main 으로
 * main     — 본측정 3분
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'vig';
const MAIN_MINUTES = Math.round((MAIN_CONFIG.durationMs ?? 0) / 60_000);

/**
 * 지속 집중 테스트 (K3, SYSTEM_SPEC 4-13). 누를 때와 참을 때(GoNoGoTest)를 틀로 했다.
 * 신호는 반응속도 테스트와 같은 원(회색 → 노랑)이다.
 *
 * 화면 흐름: 안내 → 연습("연습!") → 본측정("이제 측정합니다", 3분) → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 신호와 문구는 runner 가 DOM 을 직접 바꾼다.
 */
export function VigilanceTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'vigilance'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const stimulusRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<VigilanceRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const stimulus = stimulusRef.current;
    const feedback = messageRef.current;
    if (!arena || !stimulus || !feedback) return;

    const isPractice = phase === 'practice';
    const runner = createVigilanceRunner(
      { arena, stimulus, feedback },
      isPractice ? PRACTICE_CONFIG : MAIN_CONFIG,
      {
        opening: isPractice ? C.arena.practice : C.arena.main,
        early: C.arena.early,
        timeout: C.arena.timeout,
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (isPractice) {
            latest.current.onRunStart();
            setPhase('main');
            return;
          }
          latest.current.onComplete(buildVigilanceResult(result));
        },
      },
    );
    runnerRef.current = runner;
    // 반응 영역으로 포커스를 옮긴다. 스크린리더는 영역 이름(누르는 방법 포함)을 읽는다
    arena.focus();
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [phase, running]);

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase !== 'intro') return;
    if (stopped !== null) stopNoticeRef.current?.focus();
    else if (returnToIntro.current) skipOpenRef.current?.focus();
    returnToIntro.current = false;
  }, [phase, stopped]);

  const handleStartPractice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStopped(null);
    setPhase('practice');
  };

  const { current: stepNo } = stepProgress('tests');

  return (
    <main className="page" id="main">
      <p className="page__step">{COMMON.stepLine(stepNo, position.index, position.total)}</p>

      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.title}
      </h1>

      {!running && <ThemeToggle />}

      <SaveStatus state={session.saveState} error={session.saveError} />

      {phase === 'intro' && (
        <form onSubmit={handleStartPractice} noValidate>
          {stopped !== null && (
            <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
              <p className="notice__body">
                <span aria-hidden="true">■ </span>
                {stopped === 'user' ? COMMON.stop.byUser : COMMON.stop.byFocusLost}
              </p>
            </div>
          )}

          <p className="test-lead">{C.intro.lead}</p>

          <p className="test-counts">{C.intro.counts(PRACTICE_CONFIG.stimulusCount ?? 0, MAIN_MINUTES)}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-how">{C.intro.method}</p>

          <p className="notice test-esc">
            <span aria-hidden="true">ⓘ </span>
            {COMMON.stop.notice}
          </p>

          <div className="actions">
            <button type="submit" className="btn btn--primary">
              {COMMON.startPractice}
            </button>
            <button type="button" className="btn btn--secondary" ref={skipOpenRef} onClick={() => setPhase('skip')}>
              {COMMON.skipOpen}
            </button>
          </div>

          {showStepBack && <StepBackButton session={session} to="device" />}
        </form>
      )}

      {phase === 'skip' && (
        <SkipPanel
          idPrefix={ID}
          testTitle={C.title}
          onConfirm={onSkip}
          onCancel={() => {
            returnToIntro.current = true;
            setPhase('intro');
          }}
        />
      )}

      {running && (
        <section className="test-run" aria-labelledby={`${ID}-run-heading`}>
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {phase === 'practice' ? C.run.practiceHeading : C.run.mainHeading}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.run.method}</p>
            {/* 남은 시간·횟수는 보여 주지 않는다 */}
            <p className="test-progress">
              {phase === 'practice' ? C.run.progress(C.run.practiceHeading, null) : C.run.progress(C.run.mainHeading, MAIN_MINUTES)}
            </p>
          </div>

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div className="rt-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 신호는 스크린리더에 노출하지 않는다 — 시각 신호를 소리로 알려 주면 측정이 바뀐다 */}
            <div className="rt-stimulus" ref={stimulusRef} data-state="off" aria-hidden="true" />
          </div>

          <button
            type="button"
            className="btn btn--secondary test-stop-button"
            onClick={() => runnerRef.current?.abort()}
          >
            {COMMON.stop.button}
          </button>
        </section>
      )}
    </main>
  );
}
