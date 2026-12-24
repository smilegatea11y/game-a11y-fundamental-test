import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { KEY_COMBO_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { COMBO_BLOCKS, KEY_COMBO_PROTOCOL } from '../../tests/keyCombo/config';
import type { ComboBlock } from '../../tests/keyCombo/config';
import { createComboRunner } from '../../tests/keyCombo/runner';
import type { AbortCause, ComboRunner } from '../../tests/keyCombo/runner';
import { median, roundOrNull } from '../../tests/stats';
import type { ComboKind, ComboKindSummary, ComboTrial, KeyComboResult } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내
 * skip  — 건너뛰기 이유
 * run   — 1부 연습 → 1부 본측정 → 2부 연습 → 2부 본측정을 버튼 없이 이어서
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'kc';

const KIND_ORDER: readonly ComboKind[] = ['near2', 'far2', 'three', 'keyMouse', 'seqNear', 'seqFar'];

const countOf = (key: ComboBlock['key']) => COMBO_BLOCKS.find((b) => b.key === key)?.config.items.length ?? 0;

function summarizeKind(kind: ComboKind, trials: readonly ComboTrial[]): ComboKindSummary {
  const mine = trials.filter((t) => t.kind === kind);
  const hits = mine.filter((t) => t.outcome === 'hit');
  const values = (pick: (t: ComboTrial) => number | null) =>
    hits.flatMap((t) => {
      const v = pick(t);
      return v === null ? [] : [v];
    });
  return {
    kind,
    trialCount: mine.length,
    hitCount: hits.length,
    errorCount: mine.filter((t) => t.outcome === 'error').length,
    missCount: mine.filter((t) => t.outcome === 'miss').length,
    invalidCount: mine.filter((t) => t.outcome === 'invalid').length,
    medianRtMs: roundOrNull(median(values((t) => t.rtMs))),
    medianExecMs: roundOrNull(median(values((t) => t.execMs))),
    earlyReleaseCount: mine.reduce((sum, t) => sum + t.earlyReleases, 0),
    shiftLatchedCount: mine.filter((t) => t.shiftLatched).length,
  };
}

function buildResult(trials: ComboTrial[], frameIntervals: (number | null)[]): KeyComboResult {
  const frameValues = frameIntervals.filter((v): v is number => v !== null);
  return {
    protocol: KEY_COMBO_PROTOCOL,
    trials,
    summary: {
      kinds: KIND_ORDER.map((kind) => summarizeKind(kind, trials)),
      falseStartCount: trials.reduce((sum, t) => sum + t.falseStarts, 0),
    },
    environment: {
      frameIntervalMs: roundOrNull(median(frameValues)),
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 키 조합 테스트 (SYSTEM_SPEC 4-4).
 *
 * 화면 흐름은 반응속도와 같다: 안내 → 연습 → 본측정 → 다음 테스트.
 * 1부·2부와 각 연습은 버튼 없이 반응 영역 안의 문구로 넘어간다. 측정 화면 위의
 * "누르는 방법" 한 줄은 부가 바뀔 때 함께 바뀐다.
 */
export function KeyComboTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'keyCombo'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<ComboRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  /** 본측정 회차와 프레임 간격. 블록이 끝날 때마다 쌓고, 그만두면 비운다. */
  const collected = useRef<{ trials: ComboTrial[]; frames: (number | null)[] }>({ trials: [], frames: [] });
  /** 본측정 시작을 한 번만 센다 (1부·2부 두 번 세지 않게) */
  const runStarted = useRef(false);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'run';
  const block = COMBO_BLOCKS[blockIndex];

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const cue = cueRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !cue || !progress || !feedback) return;

    const current = COMBO_BLOCKS[blockIndex];
    const label = C.run.headings[current.key];

    if (!current.practice && !runStarted.current) {
      runStarted.current = true;
      latest.current.onRunStart();
    }

    const runner = createComboRunner(
      { arena, cue, progress, feedback },
      current.config,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: C.arena[current.key],
        wrong: C.arena.wrong,
        falseStart: C.arena.falseStart,
        tooManyFalseStarts: C.arena.tooManyFalseStarts,
        miss: C.arena.miss,
      },
      {
        onAbort: (cause) => {
          collected.current = { trials: [], frames: [] };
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
          if (blockIndex + 1 < COMBO_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          const { trials, frames } = collected.current;
          latest.current.onComplete(buildResult(trials, frames));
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
    collected.current = { trials: [], frames: [] };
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
          <p className="test-counts">
            {C.intro.counts(
              countOf('holdPractice'),
              countOf('holdMain'),
              countOf('sequencePractice'),
              countOf('sequenceMain'),
            )}
          </p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

          <div className="test-how">
            <p>{C.intro.holdMethod}</p>
            <p>{C.intro.sequenceMethod}</p>
          </div>
          <p className="test-subnote">{C.intro.accessNote}</p>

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
            <p className="test-method">{C.run.method[block.config.part]}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application" — 스크린리더가 글자 키를 단축키로 가로채지 않고 페이지에 넘기게 한다. */}
          <div
            className="kc-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="kc-message" role="status" ref={messageRef} />
            {/* 조합은 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려주면 측정이 바뀐다. */}
            <div className="kc-cue" ref={cueRef} data-state="off" aria-hidden="true" />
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
