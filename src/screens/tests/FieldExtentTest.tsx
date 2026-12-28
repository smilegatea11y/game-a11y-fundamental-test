import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { FIELD_EXTENT_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { MAIN_TRIALS, PRACTICE_TRIALS } from '../../tests/fieldExtent/config';
import { createFieldExtentRunner } from '../../tests/fieldExtent/runner';
import type { AbortCause, FieldExtentRunner } from '../../tests/fieldExtent/runner';
import { buildFieldExtentResult } from '../../tests/fieldExtent/summary';
import { isLightSensitive, SkipPanel, VisionPostureNote } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내
 * skip     — 건너뛰기 이유
 * practice — 연습 2회 (점이 나오기 전에 누르면 알려 준다). 끝나면 바로 main 으로
 * main     — 본측정 20회 (12방향 + 다시 재기 4 + 반응시간 4)
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'fe';

/**
 * 보이는 범위 (V4-2, SYSTEM_SPEC 4-8-2). 표적 찾기(VisualFieldTest)를 틀로 했다.
 *
 * 측정 중에는 창 전체를 덮는 화면이 된다 (위쪽 얇은 줄에 방법·진행·그만두기).
 * 점이 창 가장자리에서 출발해야 화면이 허락하는 만큼 넓게 잴 수 있어서다.
 */
export function FieldExtentTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'fieldExtent'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const runHeadingRef = useRef<HTMLHeadingElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<FieldExtentRunner | null>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const dot = dotRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !dot || !progress || !feedback) return;

    const practice = phase === 'practice';
    const specs = practice ? PRACTICE_TRIALS : MAIN_TRIALS;
    const label = practice ? C.run.practiceLabel : C.run.mainLabel;
    if (!practice) latest.current.onRunStart();

    const runner = createFieldExtentRunner(
      { arena, dot, progress, feedback },
      specs,
      {
        progress: (done) => C.run.progress(label, done, specs.length),
        opening: practice ? C.arena.practice : C.arena.main,
        early: C.arena.early,
      },
      { feedback: practice },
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
          // 모니터 안에서 반응 영역 가운데가 어디인지 어림한다. 창 테두리는 좌우 같게,
          // 주소창·탭 줄은 위에 있다고 본다 (바깥 크기 − 안쪽 크기)
          const scr = window.screen as Screen & { availLeft?: number; availTop?: number };
          const availLeft = scr.availLeft ?? 0;
          const availTop = scr.availTop ?? 0;
          const borderX = Math.max(0, (window.outerWidth - window.innerWidth) / 2);
          const chromeTop = Math.max(0, window.outerHeight - window.innerHeight - borderX);
          const centerX = window.screenX + borderX + rect.left + rect.width / 2;
          const centerY = window.screenY + chromeTop + rect.top + rect.height / 2;
          latest.current.onComplete(
            buildFieldExtentResult(result, {
              frameIntervalMs: result.frameIntervalMs,
              devicePixelRatio: window.devicePixelRatio,
              viewportWidth: window.innerWidth,
              viewportHeight: window.innerHeight,
              arenaWidthPx: Math.round(rect.width),
              arenaHeightPx: Math.round(rect.height),
              arenaTopPx: Math.round(rect.top),
              screenWidthPx: window.screen.width,
              screenHeightPx: window.screen.height,
              screenAvailWidthPx: window.screen.availWidth,
              screenAvailHeightPx: window.screen.availHeight,
              windowOuterWidthPx: window.outerWidth,
              windowOuterHeightPx: window.outerHeight,
              arenaLeftPx: Math.round(rect.left),
              windowScreenX: window.screenX,
              windowScreenY: window.screenY,
              screenAvailLeftPx: availLeft,
              screenAvailTopPx: availTop,
              windowFillsScreen:
                window.outerWidth >= window.screen.availWidth - 2 && window.outerHeight >= window.screen.availHeight - 2,
              arenaCenterOffsetXPx: Math.round(centerX - (availLeft + window.screen.availWidth / 2)),
              arenaCenterOffsetYPx: Math.round(centerY - (availTop + window.screen.availHeight / 2)),
            }),
          );
        },
      },
    );
    runnerRef.current = runner;
    // 포커스는 측정 화면의 (보이지 않는) 제목으로 옮긴다. 반응 영역에 주면 영역 둘레에
    // 노란 포커스 링이 그려지는데, 가장자리의 노란 테두리는 노란 점을 찾는 이 테스트에서
    // 방해 자극이 된다. 입력은 window 에서 받으므로 포커스 위치와 무관하다 (표적 찾기와 같다)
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
          <p className="test-subnote">{C.intro.flow}</p>

          <VisionPostureNote />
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

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div className="vf-arena fe-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel}>
            {/* 십자·점은 시각 자극이라 스크린리더에 노출하지 않는다 */}
            <div className="fe-cross" aria-hidden="true" />
            <div className="fe-center" aria-hidden="true" />
            <div className="fe-dot" ref={dotRef} data-state="off" aria-hidden="true" />
            <p className="vf-message" role="status" ref={messageRef} />
          </div>
        </section>
      )}
    </main>
  );
}
