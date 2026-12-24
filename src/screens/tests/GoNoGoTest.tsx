import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { GO_NO_GO_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { MAIN_CONFIG, PRACTICE_CONFIG, trialCountOf } from '../../tests/goNoGo/config';
import { createGoNoGoRunner } from '../../tests/goNoGo/runner';
import type { AbortCause, GoNoGoRunner } from '../../tests/goNoGo/runner';
import { buildGoNoGoResult } from '../../tests/goNoGo/summary';
import type { GoNoGoKind } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 (두 모양 그림) + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 6회 (틀리면 알려 준다). 끝나면 버튼 없이 바로 main 으로
 * main     — 본측정 40회
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'gng';

/** 8개 뿔 별. 원(아군)과 모양으로 구분된다 — 색각이상이 있어도 모양이 다르다 */
const STAR_POINTS =
  '50,2 58,30.6 83.9,16.1 69.4,42 98,50 69.4,58 83.9,83.9 58,69.4 50,98 42,69.4 16.1,83.9 30.6,58 2,50 30.6,42 16.1,16.1 42,30.6';

/**
 * 적·아군 모양. 측정 영역의 자극과 안내 화면의 그림이 같은 모양을 쓴다.
 * 색은 stimulus.css 의 고정값 (모양으로 구분되고 색은 거든다).
 */
export function GoNoGoShape({ kind, className }: { kind: GoNoGoKind; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-kind={kind}>
      {kind === 'go' ? <polygon points={STAR_POINTS} /> : <circle cx="50" cy="50" r="44" />}
    </svg>
  );
}

/**
 * 누를 때와 참을 때 테스트 (K1, SYSTEM_SPEC 4-12). 반응속도 테스트(ReactionTimeTest)를 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습("연습!", 틀리면 알려 줌) → 본측정("이제 측정합니다") → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 자극과 문구는 runner 가 DOM 을 직접 바꾼다.
 */
export function GoNoGoTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'goNoGo'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const stimulusRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<GoNoGoRunner | null>(null);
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
    const runner = createGoNoGoRunner(
      { arena, stimulus, progress, feedback },
      isPractice ? PRACTICE_CONFIG : MAIN_CONFIG,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: isPractice ? C.arena.practice : C.arena.main,
        commission: C.arena.commission,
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
          latest.current.onComplete(buildGoNoGoResult(result));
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

          {/* 두 모양. 그림은 자극과 같은 고정색 판 위에 그린다 (밝은 화면에서도 같은 모양으로 보이게) */}
          <ul className="gng-legend">
            {(['go', 'noGo'] as const).map((kind) => {
              const item = C.intro.legend[kind];
              return (
                <li className="gng-legend__item" key={kind}>
                  <span className="gng-legend__plate">
                    <GoNoGoShape kind={kind} className="gng-shape" />
                  </span>
                  <span className="gng-legend__text">
                    <strong>{item.name}</strong>
                    <span className="visually-hidden"> ({item.look})</span> — {item.action}
                  </span>
                </li>
              );
            })}
          </ul>

          <p className="test-counts">{C.intro.counts(trialCountOf(PRACTICE_CONFIG), trialCountOf(MAIN_CONFIG))}</p>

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
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div className="rt-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 자극은 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려 주면 측정이 바뀐다 */}
            <div className="gng-stimulus" ref={stimulusRef} data-state="off" data-kind="go" aria-hidden="true">
              <GoNoGoShape kind="go" className="gng-shape gng-shape--go" />
              <GoNoGoShape kind="noGo" className="gng-shape gng-shape--noGo" />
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
