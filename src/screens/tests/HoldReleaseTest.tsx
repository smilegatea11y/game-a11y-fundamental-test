import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { HOLD_RELEASE_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import {
  BAR_MS,
  HOLD_RELEASE_BLOCKS,
  HOLD_RELEASE_PROTOCOL,
  RELEASE_ZONE_MS,
  RELEASE_ZONE_PERCENT,
} from '../../tests/holdRelease/config';
import { summarizeHoldRelease } from '../../tests/holdRelease/metrics';
import { createHoldReleaseRunner } from '../../tests/holdRelease/runner';
import type { AbortCause, HoldReleaseRunner } from '../../tests/holdRelease/runner';
import { median, roundOrNull } from '../../tests/stats';
import type { HoldReleaseResult, HoldTrial } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내
 * skip  — 건너뛰기 이유
 * run   — 연습 1회 → 본측정 3회를 버튼 없이 이어서
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'hr';

const countOf = (key: (typeof HOLD_RELEASE_BLOCKS)[number]['key']) =>
  HOLD_RELEASE_BLOCKS.find((b) => b.key === key)?.trialCount ?? 0;

interface Collected {
  trials: HoldTrial[];
  frames: (number | null)[];
}

const EMPTY: () => Collected = () => ({ trials: [], frames: [] });

function buildResult({ trials, frames }: Collected): HoldReleaseResult {
  const frameValues = frames.filter((v): v is number => v !== null);
  return {
    protocol: HOLD_RELEASE_PROTOCOL,
    barMs: BAR_MS,
    releaseZoneMs: RELEASE_ZONE_MS,
    trials,
    summary: summarizeHoldRelease(trials),
    environment: {
      frameIntervalMs: roundOrNull(median(frameValues)),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 누르고 떼기 테스트 (SYSTEM_SPEC 4-6).
 *
 * 화면 흐름은 다른 테스트와 같다: 안내 → 연습 → 본측정 → 다음 테스트.
 * 회차마다 참여자가 스페이스바를 누를 때 시작한다.
 */
export function HoldReleaseTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'holdRelease'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  const endZoneRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<HoldReleaseRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const collected = useRef<Collected>(EMPTY());
  const runStarted = useRef(false);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'run';
  const block = HOLD_RELEASE_BLOCKS[blockIndex];

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const fill = fillRef.current;
    const endZone = endZoneRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !fill || !endZone || !progress || !feedback) return;

    const current = HOLD_RELEASE_BLOCKS[blockIndex];
    const label = C.run.headings[current.key];

    if (!current.practice && !runStarted.current) {
      runStarted.current = true;
      latest.current.onRunStart();
    }

    const runner = createHoldReleaseRunner(
      { arena, fill, endZone, progress, feedback },
      current.trialCount,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: C.arena.opening(current.practice),
        ready: C.arena.ready,
        full: C.arena.full,
      },
      {
        onAbort: (cause) => {
          collected.current = EMPTY();
          runStarted.current = false;
          setStopped(cause);
          setBlockIndex(0);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (!current.practice) {
            collected.current.trials.push(...result.trials);
            collected.current.frames.push(result.frameIntervalMs);
          }
          if (blockIndex + 1 < HOLD_RELEASE_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          latest.current.onComplete(buildResult(collected.current));
        },
      },
    );
    runnerRef.current = runner;
    if (blockIndex === 0) arena.focus();
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [running, blockIndex]);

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

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    collected.current = EMPTY();
    runStarted.current = false;
    setStopped(null);
    setBlockIndex(0);
    setPhase('run');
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
          <p className="test-counts">{C.intro.counts(countOf('practice'), countOf('main'))}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-subnote">{C.intro.detail}</p>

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
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {C.run.headings[block.key]}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.run.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application" — 스크린리더가 스페이스바를 가로채지 않고 페이지에 넘기게 한다. */}
          <div
            className="hr-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="hr-message" role="status" ref={messageRef} />
            {/* 막대는 시각 자극이다. 스크린리더에 노출하지 않는다. */}
            {/* 층: 떼기 칸 바탕 → 노란 채움 → 칸 경계선·"떼기" 글자. 채움이 칸 안으로 들어가도 글자가 보인다 */}
            <div className="hr-bar" aria-hidden="true">
              <div
                className="hr-end"
                ref={endZoneRef}
                data-state="off"
                style={{ width: `${RELEASE_ZONE_PERCENT}%` }}
              />
              <div className="hr-fill" ref={fillRef} />
              <div className="hr-end-label" style={{ width: `${RELEASE_ZONE_PERCENT}%` }}>
                {C.arena.endZone}
              </div>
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
