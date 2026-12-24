import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { REACTION_TIME_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { MAIN_CONFIG, PRACTICE_CONFIG, REACTION_TIME_PROTOCOL } from '../../tests/reactionTime/config';
import { createReactionRunner } from '../../tests/reactionTime/runner';
import type { AbortCause, ReactionRunner, RunnerResult } from '../../tests/reactionTime/runner';
import { mean, median, roundOrNull, sampleSd } from '../../tests/stats';
import type { ReactionTimeResult } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 + 반응 도구 선택
 * skip     — 건너뛰기 이유
 * practice — 연습 3회. 끝나면 버튼 없이 바로 main 으로 넘어간다
 * main     — 본측정 10회
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'rt';

function buildResult(run: RunnerResult): ReactionTimeResult {
  const hits = run.trials.flatMap((t) => (t.outcome === 'hit' && t.rtMs !== null ? [t.rtMs] : []));
  return {
    protocol: REACTION_TIME_PROTOCOL,
    trials: run.trials,
    summary: {
      hitCount: hits.length,
      missCount: run.trials.filter((t) => t.outcome === 'miss').length,
      invalidCount: run.trials.filter((t) => t.outcome === 'invalid').length,
      falseStartCount: run.trials.reduce((sum, t) => sum + t.falseStarts, 0),
      medianMs: roundOrNull(median(hits)),
      meanMs: roundOrNull(mean(hits)),
      sdMs: roundOrNull(sampleSd(hits)),
      minMs: hits.length > 0 ? Math.min(...hits) : null,
      maxMs: hits.length > 0 ? Math.max(...hits) : null,
    },
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 반응속도 테스트 (SYSTEM_SPEC 4-1). 다른 테스트의 틀이 된다.
 *
 * 화면 흐름: 안내 → 연습("연습!") → 본측정("이제 측정합니다") → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 안내 화면은 짧게 둔다. 꼭 알아야 하는 것(무엇을 하는지, 몇 번 하는지, 무엇을
 * 누르는지, 그만두는 법)만 남기고, 나머지는 측정 화면 안의 큰 문구로 그때그때 알린다.
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 자극과 문구는
 * runner 가 DOM 을 직접 바꾼다 (tests/reactionTime/runner.ts).
 */
export function ReactionTimeTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'reactionTime'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  /** 측정을 그만두고 안내로 돌아왔을 때의 이유. 안내 맨 위에 알린다. */
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const stimulusRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<ReactionRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  // 측정이 끝나는 시점의 콜백은 runner 가 만들어질 때 묶인다. 최신 값을 읽게 ref 로 둔다.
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
    const runner = createReactionRunner(
      { arena, stimulus, progress, feedback },
      isPractice ? PRACTICE_CONFIG : MAIN_CONFIG,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: isPractice ? C.arena.practice : C.arena.main,
        falseStart: C.arena.falseStart,
        tooManyFalseStarts: C.arena.tooManyFalseStarts,
        miss: C.arena.miss,
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (isPractice) {
            // 연습이 끝나면 바로 본측정. 반응 영역은 그대로 두고 "이제 측정합니다"를 띄운다.
            latest.current.onRunStart();
            setPhase('main');
            return;
          }
          latest.current.onComplete(buildResult(result));
        },
      },
    );
    runnerRef.current = runner;
    // 반응 영역으로 포커스를 옮긴다. 스크린리더는 영역 이름(누르는 방법 포함)을 읽는다.
    arena.focus();
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [phase, running]);

  /*
   * 안내 화면으로 돌아왔을 때 포커스 위치.
   *  - 측정을 그만두고 왔으면 그 사실을 알리는 안내로
   *  - 건너뛰기를 취소하고 왔으면 누르고 떠났던 버튼으로
   */
  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase !== 'intro') return;
    if (stopped !== null) {
      stopNoticeRef.current?.focus();
    } else if (returnToIntro.current) {
      skipOpenRef.current?.focus();
    }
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

      {/* 측정 중에는 화면 설정 버튼을 치운다. 누르면 주변 색이 바뀌어 집중을 깬다. */}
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

          {/* 가장 중요한 문장. 가장 크게. */}
          <p className="test-lead">{C.intro.lead}</p>
          <p className="test-counts">{C.intro.counts(PRACTICE_CONFIG.trials, MAIN_CONFIG.trials)}</p>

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
        <section className="test-run" aria-labelledby={`${ID}-run-heading`}>
          {/* 반응 영역 안의 큰 문구("연습!")가 같은 정보를 주므로 제목은 스크린리더용으로만 둔다. */}
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {phase === 'practice' ? C.run.practiceHeading : C.run.mainHeading}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.intro.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {/*
            자극 영역. role="application" 은 스크린리더의 탐색 모드가 키 입력을
            가로채지 않고 그대로 이 페이지에 넘기게 한다. 그렇지 않으면 Space 등이
            스크린리더 명령으로 소비되어 반응이 기록되지 않는다.
          */}
          <div
            className="rt-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            {/*
              영역 안의 큰 문구 ("연습!", "이제 측정합니다", "너무 빨랐어요!").
              신호를 기다리는 동안에는 비워 둔다 (runner 가 관리).
            */}
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 원 자체는 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려주면 측정이 바뀐다. */}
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
