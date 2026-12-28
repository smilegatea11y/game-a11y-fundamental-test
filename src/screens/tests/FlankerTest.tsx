import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { FLANKER_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { ARROW_HEIGHT_PX, ARROW_WIDTH_PX, MAIN_CONFIG, PRACTICE_CONFIG, trialCountOf } from '../../tests/flanker/config';
import { createFlankerRunner } from '../../tests/flanker/runner';
import type { AbortCause, FlankerRunner } from '../../tests/flanker/runner';
import { buildFlankerResult } from '../../tests/flanker/summary';
import type { FlankerDirection } from '../../types/tests';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 (예시 그림 두 개) + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 4회 (틀리면 알려 준다). 끝나면 버튼 없이 바로 main 으로
 * main     — 본측정 40회
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'flk';

/** 오른쪽을 가리키는 화살표 (몸통 + 머리). 왼쪽은 CSS 로 뒤집는다 */
const ARROW_POINTS = '0,10 24,10 24,2 40,14 24,26 24,18 0,18';

function Arrow({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox={`0 0 ${ARROW_WIDTH_PX} ${ARROW_HEIGHT_PX}`}
      width={ARROW_WIDTH_PX}
      height={ARROW_HEIGHT_PX}
      aria-hidden="true"
      focusable="false"
    >
      <polygon points={ARROW_POINTS} />
    </svg>
  );
}

/**
 * 화살표 다섯 개. 2번째 자리(가운데)가 답할 화살표다. 방향은 부모의
 * data-target · data-flanker 로 CSS 가 정한다 — 측정 중 방향을 바꿀 때 React 를 거치지 않는다.
 */
function ArrowRow() {
  return (
    <span className="flk-row">
      <Arrow className="flk-arrow flk-arrow--flanker" />
      <Arrow className="flk-arrow flk-arrow--flanker" />
      <Arrow className="flk-arrow flk-arrow--target" />
      <Arrow className="flk-arrow flk-arrow--flanker" />
      <Arrow className="flk-arrow flk-arrow--flanker" />
    </span>
  );
}

/** 안내 화면 예시. 측정 영역과 같은 고정색 판 위에 같은 크기로 그린다 */
function ExampleRow({ target, flanker }: { target: FlankerDirection; flanker: FlankerDirection }) {
  return (
    <span className="flk-legend__plate flk-stimulus" data-state="on" data-target={target} data-flanker={flanker}>
      <ArrowRow />
    </span>
  );
}

const EXAMPLES: readonly { target: FlankerDirection; flanker: FlankerDirection }[] = [
  { target: 'left', flanker: 'left' },
  { target: 'right', flanker: 'left' },
];

/**
 * 방해 속 판단 테스트 (K2, SYSTEM_SPEC 4-14). 누를 때와 참을 때(GoNoGoTest)를 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습("연습!", 틀리면 알려 줌) → 본측정("이제 측정합니다") → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 자극과 문구는 runner 가 DOM 을 직접 바꾼다.
 */
export function FlankerTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'flanker'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const stimulusRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<FlankerRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const stimulus = stimulusRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !stimulus || !progress || !feedback) return;

    const isPractice = phase === 'practice';
    const label = isPractice ? C.run.practiceHeading : C.run.mainHeading;
    const runner = createFlankerRunner(
      { arena, stimulus, progress, feedback },
      isPractice ? PRACTICE_CONFIG : MAIN_CONFIG,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: isPractice ? C.arena.practice : C.arena.main,
        error: C.arena.error,
        miss: C.arena.miss,
        early: C.arena.early,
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
          latest.current.onComplete(buildFlankerResult(result));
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

          <ul className="flk-legend">
            {EXAMPLES.map((example, i) => {
              const text = C.intro.examples[i];
              return (
                <li className="flk-legend__item" key={i}>
                  <ExampleRow target={example.target} flanker={example.flanker} />
                  <span className="flk-legend__text">
                    <span className="visually-hidden">{text.look}: </span>
                    {text.answer}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="test-counts">{C.intro.counts(trialCountOf(PRACTICE_CONFIG), trialCountOf(MAIN_CONFIG))}</p>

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
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div className="rt-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 자극은 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려 주면 측정이 바뀐다 */}
            <div
              className="flk-stimulus"
              ref={stimulusRef}
              data-state="blank"
              data-target="left"
              data-flanker="left"
              aria-hidden="true"
            >
              <span className="flk-fixation" />
              <ArrowRow />
            </div>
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
