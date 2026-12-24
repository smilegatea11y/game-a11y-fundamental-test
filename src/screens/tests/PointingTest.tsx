import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { POINTING_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { POINTING_BLOCKS, POINTING_PROTOCOL, TIMEOUT_SECONDS } from '../../tests/pointing/config';
import { summarize, summarizeBlock } from '../../tests/pointing/metrics';
import { createPointingRunner } from '../../tests/pointing/runner';
import type { AbortCause, PointingRunner } from '../../tests/pointing/runner';
import { median, roundOrNull } from '../../tests/stats';
import type { PointingResult, PointingTrial } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내
 * skip  — 건너뛰기 이유
 * run   — 연습 5회 → 본측정 큰 표적 13회 → 작은 표적 13회. 블록마다 맨 위 표적을 눌러 시작
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'pt';

const MAIN_BLOCKS = POINTING_BLOCKS.filter((b) => !b.practice);
const PRACTICE_MOVES = POINTING_BLOCKS.find((b) => b.practice)?.config.moves ?? 0;
const MAIN_MOVES = MAIN_BLOCKS.reduce((sum, b) => sum + b.config.moves, 0);

/** 본측정 진행 표시는 블록을 이어서 센다 (1~26) */
const mainOffsetOf = (blockIndex: number) =>
  POINTING_BLOCKS.slice(0, blockIndex)
    .filter((b) => !b.practice)
    .reduce((sum, b) => sum + b.config.moves, 0);

function buildResult(trials: PointingTrial[], frameIntervals: (number | null)[]): PointingResult {
  const frameValues = frameIntervals.filter((v): v is number => v !== null);
  const blocks = MAIN_BLOCKS.map((b) => {
    const mine = trials.filter((t) => t.targetWidthPx === b.config.targetWidthPx);
    return summarizeBlock(mine, b.config.targetWidthPx, mine[0]?.amplitudePx ?? 0);
  });
  return {
    protocol: POINTING_PROTOCOL,
    trials,
    summary: summarize(blocks, trials),
    environment: {
      frameIntervalMs: roundOrNull(median(frameValues)),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 조준 클릭 테스트 (SYSTEM_SPEC 4-3).
 *
 * 화면 흐름은 반응속도와 같다: 안내 → 연습 → 본측정 → 다음 테스트.
 * 블록 사이에 버튼을 두지 않는다. 반응 영역 가운데 문구로 알리고, 맨 위 표적을
 * 누르면 다음 블록이 시작된다. 반응 영역은 연습부터 본측정까지 그대로 있다.
 */
export function PointingTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'pointing'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<PointingRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  /** 본측정 회차와 프레임 간격. 블록이 끝날 때마다 쌓고, 그만두면 비운다. */
  const collected = useRef<{ trials: PointingTrial[]; frames: (number | null)[] }>({ trials: [], frames: [] });

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'run';
  const block = POINTING_BLOCKS[blockIndex];

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const field = fieldRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !field || !progress || !feedback) return;

    const current = POINTING_BLOCKS[blockIndex];
    const label = C.run.headings[current.key];
    const offset = current.practice ? 0 : mainOffsetOf(blockIndex);
    const total = current.practice ? current.config.moves : MAIN_MOVES;

    // 본측정 첫 블록에 들어갈 때 한 번만 센다
    if (!current.practice && offset === 0) latest.current.onRunStart();

    const runner = createPointingRunner(
      { arena, field, progress, feedback },
      current.config,
      {
        progress: (done) => C.run.progress(label, offset + done, total),
        opening: C.arena[current.key],
      },
      {
        onAbort: (cause) => {
          collected.current = { trials: [], frames: [] };
          setStopped(cause);
          setBlockIndex(0);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (!current.practice) {
            collected.current.trials.push(...result.trials);
            collected.current.frames.push(result.frameIntervalMs);
          }
          if (blockIndex + 1 < POINTING_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          const { trials, frames } = collected.current;
          latest.current.onComplete(buildResult(trials, frames));
        },
      },
    );
    runnerRef.current = runner;
    if (blockIndex === 0) {
      // 반응 영역으로 포커스를 옮기고, 표적 전체가 화면에 들어오게 가운데로 맞춘다
      arena.focus({ preventScroll: true });
      arena.scrollIntoView({ block: 'center' });
    }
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
    collected.current = { trials: [], frames: [] };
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
          <p className="test-counts">{C.intro.counts(PRACTICE_MOVES, MAIN_MOVES)}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-how">{C.intro.method}</p>
          <p className="test-subnote">{C.intro.flow(TIMEOUT_SECONDS)}</p>
          <p className="test-subnote">{C.intro.deviceNote}</p>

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
            <p className="test-method">{C.intro.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          <div
            className="pt-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            {/* 표적은 측정 엔진이 직접 그린다. 스크린리더에 노출하지 않는다 — 시각 자극이다. */}
            <div className="pt-field" ref={fieldRef} aria-hidden="true" />
            <p className="pt-message" role="status" ref={messageRef} />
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
