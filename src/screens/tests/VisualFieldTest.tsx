import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TEST_COMMON_COPY as COMMON, VISUAL_FIELD_COPY as C } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { MAIN_TRIALS, PRACTICE_TRIALS, TIMEOUT_SECONDS } from '../../tests/visualField/config';
import { createVisualFieldRunner } from '../../tests/visualField/runner';
import type { AbortCause, VisualFieldRunner } from '../../tests/visualField/runner';
import { buildVisualFieldResult } from '../../tests/visualField/summary';
import { isLightSensitive, SkipPanel, VisionPostureNote } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내
 * skip     — 건너뛰기 이유
 * practice — 연습 3회
 * main     — 본측정 16회. 연습이 끝나면 버튼 없이 이어진다 (가운데 ＋를 눌러야 시작하므로)
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'vf';

/**
 * 주변 시야 + 무작위 표적 클릭 (V4, SYSTEM_SPEC 4-8).
 *
 * 측정 중에는 창 전체를 덮는 화면이 된다 (위쪽 얇은 줄에 방법·진행·그만두기).
 * 표적이 창 가장자리까지 나와야 주변 시야를 볼 수 있어서다. 안내·건너뛰기 화면은
 * 다른 테스트와 같은 셸 화면이다.
 */
export function VisualFieldTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'visualField'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const runHeadingRef = useRef<HTMLHeadingElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<VisualFieldRunner | null>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const startMark = startRef.current;
    const target = targetRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !startMark || !target || !progress || !feedback) return;

    const practice = phase === 'practice';
    const specs = practice ? PRACTICE_TRIALS : MAIN_TRIALS;
    const label = practice ? C.run.practiceLabel : C.run.mainLabel;
    if (!practice) latest.current.onRunStart();

    const runner = createVisualFieldRunner(
      { arena, startMark, target, progress, feedback },
      specs,
      {
        progress: (done) => C.run.progress(label, done, specs.length),
        opening: practice ? C.arena.practice : C.arena.main,
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (practice) {
            setPhase('main');
            return;
          }
          const rect = arena.getBoundingClientRect();
          latest.current.onComplete(
            buildVisualFieldResult(result.trials, result.frameIntervalMs, { width: rect.width, height: rect.height }),
          );
        },
      },
    );
    runnerRef.current = runner;
    // 포커스는 측정 화면의 (보이지 않는) 제목으로 옮긴다. 반응 영역에 주면 영역 둘레에
    // 노란 포커스 링이 그려지는데, 화면 가장자리의 노란 테두리는 노란 표적을 찾는 이
    // 테스트에서 방해 자극이 된다. 입력은 window 에서 받으므로 포커스 위치와 무관하다
    if (practice) runHeadingRef.current?.focus({ preventScroll: true });
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [running, phase]);

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase !== 'intro') return;
    if (stopped !== null) stopNoticeRef.current?.focus();
    else if (returnToIntro.current) skipOpenRef.current?.focus();
    returnToIntro.current = false;
  }, [phase, stopped]);

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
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
        <form onSubmit={handleStart} noValidate>
          {stopped !== null && (
            <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
              <p className="notice__body">
                <span aria-hidden="true">■ </span>
                {stopped === 'user' ? COMMON.stop.byUser : COMMON.stop.byFocusLost}
              </p>
            </div>
          )}

          <p className="test-lead">{C.intro.lead}</p>
          <p className="test-counts">{C.intro.counts(PRACTICE_TRIALS.length, MAIN_TRIALS.length)}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-how">{C.intro.method}</p>
          <p className="test-subnote">{C.intro.flow(TIMEOUT_SECONDS)}</p>

          <VisionPostureNote />
          <p className="notice test-esc">
            <span aria-hidden="true">ⓘ </span>
            {COMMON.stop.notice}
          </p>

          <div className="actions">
            <button type="submit" className="btn btn--primary">
              {COMMON.startPractice}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              ref={skipOpenRef}
              onClick={() => setPhase('skip')}
            >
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
        <section className="vf-run" aria-labelledby={`${ID}-run-heading`}>
          <h2 className="visually-hidden" id={`${ID}-run-heading`} ref={runHeadingRef} tabIndex={-1}>
            {C.run.heading}
          </h2>

          <div className="vf-bar">
            <p className="test-method">{C.run.method}</p>
            <p className="test-progress" ref={progressRef} />
            <button type="button" className="btn btn--secondary" onClick={() => runnerRef.current?.abort()}>
              {COMMON.stop.button}
            </button>
          </div>

          <div className="vf-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel}>
            {/* 시작점·표적은 측정 엔진이 직접 그린다. 시각 자극이라 스크린리더에 노출하지 않는다 */}
            <div className="vf-start" ref={startRef} data-state="off" aria-hidden="true" />
            <div className="vf-target" ref={targetRef} data-state="off" aria-hidden="true" />
            <p className="vf-message" role="status" ref={messageRef} />
          </div>
        </section>
      )}
    </main>
  );
}
