import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TAPPING_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { TAPPING_BLOCKS, TAPPING_PROTOCOL } from '../../tests/tapping/config';
import { summarizeTapBlock, summarizeTapping } from '../../tests/tapping/metrics';
import { createTappingRunner } from '../../tests/tapping/runner';
import type { AbortCause, TappingRunner } from '../../tests/tapping/runner';
import { median, roundOrNull } from '../../tests/stats';
import type { TappingBlockResult, TappingResult } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내
 * skip  — 건너뛰기 이유
 * run   — 연습 3초 → 10초 → (5초 쉼) 30초. 블록마다 스페이스바를 누르면 시작
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'tap';

const PRACTICE_SECONDS = (TAPPING_BLOCKS.find((b) => b.practice)?.config.durationMs ?? 0) / 1000;

function buildResult(blocks: TappingBlockResult[], frameIntervals: (number | null)[]): TappingResult {
  const frameValues = frameIntervals.filter((v): v is number => v !== null);
  return {
    protocol: TAPPING_PROTOCOL,
    blocks,
    summary: summarizeTapping(blocks),
    environment: {
      frameIntervalMs: roundOrNull(median(frameValues)),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 연타 테스트 (SYSTEM_SPEC 4-5).
 *
 * 화면 흐름은 다른 테스트와 같다: 안내 → 연습 → 본측정 → 다음 테스트.
 * 블록 사이에 버튼을 두지 않는다. 쉬는 시간이 지나면 "스페이스바를 누르면 시작"
 * 문구가 나오고, 참여자가 누르는 순간 다음 블록의 시간이 시작된다.
 */
export function TappingTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'tapping'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const clockRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<TappingRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  /** 본측정 블록 결과와 프레임 간격. 블록이 끝날 때마다 쌓고, 그만두면 비운다. */
  const collected = useRef<{ blocks: TappingBlockResult[]; frames: (number | null)[] }>({ blocks: [], frames: [] });
  const runStarted = useRef(false);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'run';
  const block = TAPPING_BLOCKS[blockIndex];

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const feedback = messageRef.current;
    const clock = clockRef.current;
    if (!arena || !feedback || !clock) return;

    const current = TAPPING_BLOCKS[blockIndex];

    if (!current.practice && !runStarted.current) {
      runStarted.current = true;
      latest.current.onRunStart();
    }

    const runner = createTappingRunner(
      { arena, feedback, clock },
      current.config,
      {
        opening: C.arena.opening(current.practice),
        openingSr: C.arena.openingSr(current.config.durationMs / 1000),
        rest: C.arena.rest(current.config.durationMs / 1000),
        stop: C.arena.stop,
        countdown: C.run.countdown,
      },
      {
        onAbort: (cause) => {
          collected.current = { blocks: [], frames: [] };
          runStarted.current = false;
          setStopped(cause);
          setBlockIndex(0);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (current.key !== 'practice') {
            collected.current.blocks.push(
              summarizeTapBlock(current.key, current.config.durationMs, result.taps, result.otherKeyCount),
            );
            collected.current.frames.push(result.frameIntervalMs);
          }
          if (blockIndex + 1 < TAPPING_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          const { blocks, frames } = collected.current;
          latest.current.onComplete(buildResult(blocks, frames));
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
    collected.current = { blocks: [], frames: [] };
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
          <p className="test-counts">{C.intro.counts(PRACTICE_SECONDS)}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-how">{C.intro.method}</p>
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

          {/* 무엇을 하는지는 제목과 반응 영역 문구가 이미 말한다. 진행 위치만 둔다 */}
          <div className="test-run__bar">
            <p className="test-progress">{C.run.headings[block.key]}</p>
          </div>

          {/* role="application" — 스크린리더가 스페이스바를 가로채지 않고 페이지에 넘기게 한다. */}
          <div
            className="tap-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="tap-message" role="status" ref={messageRef} />
            {/* 매초 바뀌므로 라이브 리전으로 두지 않는다 — 낭독이 연타를 방해한다. */}
            <p className="tap-clock" ref={clockRef} />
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
