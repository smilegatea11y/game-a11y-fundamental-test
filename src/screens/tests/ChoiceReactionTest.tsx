import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { CHOICE_REACTION_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { CHOICE_BLOCKS, CHOICE_REACTION_PROTOCOL, FULL_KEYS, trialCountOf } from '../../tests/choiceReaction/config';
import { createChoiceRunner } from '../../tests/choiceReaction/runner';
import type { AbortCause, ChoiceRunner } from '../../tests/choiceReaction/runner';
import { mean, median, roundOrNull, sampleSd } from '../../tests/stats';
import type { ChoiceBlockSummary, ChoiceReactionResult, ChoiceTrial } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내
 * skip  — 건너뛰기 이유
 * run   — 연습 3회 → 본측정 10회를 버튼 없이 이어서
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'crt';

const hitTimes = (trials: readonly ChoiceTrial[]) =>
  trials.flatMap((t) => (t.outcome === 'hit' && t.rtMs !== null ? [t.rtMs] : []));

function summarizeBlock(choices: number, trials: readonly ChoiceTrial[]): ChoiceBlockSummary {
  const hits = hitTimes(trials);
  const errorCount = trials.filter((t) => t.outcome === 'error').length;
  const answered = hits.length + errorCount;
  return {
    choices,
    trialCount: trials.length,
    hitCount: hits.length,
    errorCount,
    missCount: trials.filter((t) => t.outcome === 'miss').length,
    invalidCount: trials.filter((t) => t.outcome === 'invalid').length,
    falseStartCount: trials.reduce((sum, t) => sum + t.falseStarts, 0),
    errorRate: answered > 0 ? Math.round((errorCount / answered) * 1000) / 1000 : null,
    medianMs: roundOrNull(median(hits)),
    meanMs: roundOrNull(mean(hits)),
    sdMs: roundOrNull(sampleSd(hits)),
  };
}

function buildResult(trials: ChoiceTrial[], frameIntervals: (number | null)[]): ChoiceReactionResult {
  const frameValues = frameIntervals.filter((v): v is number => v !== null);
  return {
    protocol: CHOICE_REACTION_PROTOCOL,
    trials,
    summary: summarizeBlock(FULL_KEYS.length, trials),
    environment: {
      frameIntervalMs: roundOrNull(median(frameValues)),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 선택 반응속도 테스트 (SYSTEM_SPEC 4-2).
 *
 * 화면 흐름은 반응속도와 같다: 안내 → 연습 → 본측정 → 다음 테스트.
 * 연습이 끝나면 버튼을 두지 않고 반응 영역 안의 문구("이제 측정합니다")로 본측정에
 * 넘어간다. 반응 영역은 연습부터 본측정까지 그대로 있다.
 */
export function ChoiceReactionTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'choiceReaction'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const stimulusRef = useRef<HTMLDivElement>(null);
  const symbolRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<ChoiceRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  /** 본측정 회차와 프레임 간격. 블록이 끝날 때마다 쌓고, 그만두면 비운다. */
  const collected = useRef<{ trials: ChoiceTrial[]; frames: (number | null)[] }>({ trials: [], frames: [] });

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'run';
  const block = CHOICE_BLOCKS[blockIndex];

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const stimulus = stimulusRef.current;
    const symbol = symbolRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !stimulus || !symbol || !progress || !feedback) return;

    const current = CHOICE_BLOCKS[blockIndex];
    const label = C.run.headings[current.key];
    const opening = current.practice ? C.arena.practice : C.arena.main;

    if (!current.practice) latest.current.onRunStart();

    const runner = createChoiceRunner(
      { arena, stimulus, symbol, progress, feedback },
      current.config,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening,
        wrong: C.arena.wrong,
        falseStart: C.arena.falseStart,
        tooManyFalseStarts: C.arena.tooManyFalseStarts,
        miss: C.arena.miss,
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
          if (blockIndex + 1 < CHOICE_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          const { trials, frames } = collected.current;
          latest.current.onComplete(buildResult(trials, frames));
        },
      },
    );
    runnerRef.current = runner;
    // 첫 블록에서만 반응 영역으로 포커스를 옮긴다. 이후 블록은 이미 그 안에 있다.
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
    collected.current = { trials: [], frames: [] };
    setStopped(null);
    setBlockIndex(0);
    setPhase('run');
  };

  const { current: stepNo } = stepProgress('tests');
  const practiceBlock = CHOICE_BLOCKS.find((b) => b.practice);
  const mainBlock = CHOICE_BLOCKS.find((b) => !b.practice);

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
          <p className="test-counts">
            {C.intro.counts(
              practiceBlock ? trialCountOf(practiceBlock.config) : 0,
              mainBlock ? trialCountOf(mainBlock.config) : 0,
            )}
          </p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <p className="test-how">{C.intro.method}</p>
          <p className="test-subnote">{C.intro.mouseNote}</p>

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

          {/* role="application" — 스크린리더가 글자 키를 단축키로 가로채지 않고 페이지에 넘기게 한다. */}
          <div
            className="crt-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="crt-message" role="status" ref={messageRef} />
            {/* 글자는 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려주면 측정이 바뀐다. */}
            <div className="crt-stimulus" ref={stimulusRef} data-state="off" aria-hidden="true">
              <span className="crt-symbol" ref={symbolRef} />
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
