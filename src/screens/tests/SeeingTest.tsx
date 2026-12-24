import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { SEEING_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import type { SessionLogType } from '../../lib/sessionStore';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { createChoiceRunner } from '../../tests/hearing/choiceRunner';
import type { ChoiceRunner, ChoiceRunnerResult } from '../../tests/hearing/choiceRunner';
import type { AbortCause } from '../../tests/hearing/input';
import {
  GAP_DIRECTIONS,
  PART_BACKGROUND,
  PRACTICE_TRIALS,
  SEEING_PART_SECONDS,
  SEEING_PARTS,
  SEEING_SERIES_PROTOCOL,
  SEEING_TIMING,
  SIZE_STAIRCASE,
} from '../../tests/seeing/config';
import { buildSeeingPartResult, createRingSource, keyToGap, mouseToGap } from '../../tests/seeing/ring';
import type { RingMeta } from '../../tests/seeing/ring';
import type {
  GapDirection,
  SeeingPartId,
  SeeingPartRecord,
  SeeingProgress,
  SeeingResult,
  SkipReason,
} from '../../types/tests';
import { isLightSensitive, SkipPanel, VisionPostureNote } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 처음 안내 / 이어서 할 때 안내
 * skip     — 보기 테스트 전체 건너뛰기 이유
 * card     — 부분 안내 카드 ("2 / 3 · 흐린 고리 · 어두운 바탕")
 * practice — 그 부분의 연습. 끝나면 버튼 없이 바로 main
 * main     — 그 부분의 본측정. 끝나면 저장하고 다음 부분 card 로
 */
type Phase = 'intro' | 'skip' | 'card' | 'practice' | 'main';

const ID = 'see';
const nowIso = () => new Date().toISOString();

/** 개발 서버에서만 `?sandbox=seeing&part=contrastLight` 처럼 일부만 연다 (배포 빌드에서는 빠진다) */
function partPlan(): readonly SeeingPartId[] {
  if (import.meta.env.DEV) {
    const picked = new URLSearchParams(window.location.search).get('part')?.split(',') ?? [];
    const found = SEEING_PARTS.filter((p) => picked.includes(p));
    if (found.length > 0) return found;
  }
  return SEEING_PARTS;
}
const PLAN = partPlan();

const firstPendingPart = (progress: SeeingProgress | null): SeeingPartId | null =>
  PLAN.find((p) => progress?.parts[p] === undefined) ?? null;

const withPart = (progress: SeeingProgress, part: SeeingPartId, record: SeeingPartRecord): SeeingProgress => ({
  ...progress,
  parts: { ...progress.parts, [part]: record },
});

const TOTAL_MINUTES = Math.max(1, Math.round(PLAN.reduce((sum, p) => sum + SEEING_PART_SECONDS[p], 0) / 60));
const MAX_TRIALS = SIZE_STAIRCASE.maxTrials;

function buildResult(progress: SeeingProgress): SeeingResult {
  return {
    protocol: SEEING_SERIES_PROTOCOL,
    parts: progress.parts,
    environment: {
      frameIntervalMs: null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/** 고른 답 표시 ("이걸 골랐다"). 맞고 틀림은 보여주지 않는다 */
const markChosen = (arena: HTMLElement) => (answer: string | null) => {
  arena.querySelectorAll<HTMLElement>('[data-answer]').forEach((box) => {
    if (box.dataset.answer === answer) box.dataset.state = 'chosen';
    else delete box.dataset.state;
  });
};

/**
 * 보기 테스트 (V1 크기 · V2 대비, SYSTEM_SPEC 4-9). 청각 테스트와 같은 시리즈 구조다.
 *
 * - 부분 하나가 끝날 때마다 저장한다 (TestsState.progress.seeing). 새로고침하면 다음 부분부터
 * - Esc·창 벗어남은 지금 부분만 그만둔다 — 그 부분 안내 카드로 돌아가 연습부터 다시
 * - 측정 엔진은 청각의 "듣고 고르기" 엔진을 같이 쓴다 (소리 대신 고리를 그린다)
 */
export function SeeingTest({ session, position, onComplete, onSkip, showStepBack = true }: TestScreenProps<'seeing'>) {
  const headingRef = useScreenSetup(C.title, true);
  const progress = session.draft?.tests.progress.seeing ?? null;
  const currentPart = firstPendingPart(progress);
  const sensitive = isLightSensitive(session.draft?.disability);

  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);

  const cardHeadingRef = useRef<HTMLHeadingElement>(null);
  const runHeadingRef = useRef<HTMLHeadingElement>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<ChoiceRunner | null>(null);
  const practiceRef = useRef<ChoiceRunnerResult<GapDirection, RingMeta> | null>(null);

  // 측정 엔진 콜백은 시작 시점에 만들어진다. 끝날 때는 최신 세션·진행을 읽어야 한다.
  const latest = useRef({ session, progress, onComplete });
  latest.current = { session, progress, onComplete };

  const saveProgress = (next: SeeingProgress, type: SessionLogType, detail: string) => {
    const { session: s } = latest.current;
    const tests = s.draft?.tests;
    if (!tests) return;
    s.save({ tests: { ...tests, progress: { ...tests.progress, seeing: next } } }, { type, step: 'tests', detail });
  };

  /** 부분 하나를 끝냈다(또는 건너뛰었다). 남은 부분이 없으면 시리즈 결과를 넘긴다 */
  const finishPart = (part: SeeingPartId, record: SeeingPartRecord) => {
    const current = latest.current.progress;
    if (current === null) return;
    const next = withPart(current, part, record);
    if (firstPendingPart(next) === null) {
      latest.current.onComplete(buildResult(next));
      return;
    }
    const done = record.status === 'completed' ? '완료' : '건너뜀';
    saveProgress(next, record.status === 'completed' ? 'test-completed' : 'test-skipped', `보기 · ${C.parts[part].name} ${done}`);
    setStopped(null);
    setPhase('card');
  };

  const running = phase === 'practice' || phase === 'main';

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!running || currentPart === null) return;
    const arena = arenaRef.current;
    const canvas = canvasRef.current;
    const progressEl = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !canvas || !progressEl || !feedback) return;

    const part = currentPart;
    const isPractice = phase === 'practice';
    if (isPractice) practiceRef.current = null;
    const source = createRingSource(part, isPractice, canvas);

    const runner = createChoiceRunner<GapDirection, RingMeta>(
      { arena, progress: progressEl, feedback },
      source,
      {
        keyToAnswer: keyToGap,
        mouseToAnswer: mouseToGap,
        delayMs: () => SEEING_TIMING.delayMs,
        afterAnswerMs: isPractice ? SEEING_TIMING.practiceAfterAnswerMs : SEEING_TIMING.afterAnswerMs,
        showChosen: markChosen(arena),
        practiceFeedback: isPractice ? (target) => C.run.was[target] : null,
        openingMs: SEEING_TIMING.openingMs,
        // 고리는 답할 때까지 남는다 — 제한 시간 없음
        responseTimeoutMs: null,
        noResponseMessage: '',
        stopOnAnswer: true,
      },
      {
        opening: isPractice ? C.run.opening.practice : C.run.opening.main,
        progress: (done) =>
          isPractice ? C.run.progressPractice(done, PRACTICE_TRIALS) : C.run.progressMax(done, MAX_TRIALS),
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('card');
        },
        onFinish: (result) => {
          if (isPractice) {
            practiceRef.current = result;
            const current = latest.current.progress;
            if (current === null) return;
            const count = (current.runCounts[part] ?? 0) + 1;
            saveProgress(
              { ...current, runCounts: { ...current.runCounts, [part]: count } },
              'test-started',
              `보기 · ${C.parts[part].name} 본측정 시작 (${count}번째)`,
            );
            setPhase('main');
            return;
          }
          const current = latest.current.progress;
          if (current === null) return;
          finishPart(part, {
            status: 'completed',
            finishedAt: nowIso(),
            runCount: Math.max(current.runCounts[part] ?? 0, 1),
            data: buildSeeingPartResult(part, practiceRef.current, result, source.summary()),
          });
        },
      },
    );

    runnerRef.current = runner;
    // 포커스는 보이지 않는 제목으로. 측정 영역에 주면 둘레에 노란 포커스 링이 그려져
    // 대비를 보는 자극 옆에 밝은 테두리가 생긴다. 입력은 window 에서 받는다
    if (isPractice) runHeadingRef.current?.focus({ preventScroll: true });
    arena.scrollIntoView({ block: 'nearest' });
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
    // currentPart 는 부분이 끝나야 바뀌고, 그때 phase 도 card 로 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, running]);

  /* ── 포커스 ────────────────────────────────────────────────────────────── */

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase === 'card') {
      if (stopped !== null) stopNoticeRef.current?.focus();
      else cardHeadingRef.current?.focus();
    } else if (phase === 'intro' && returnToIntro.current) {
      skipOpenRef.current?.focus();
      returnToIntro.current = false;
    }
  }, [phase, stopped, currentPart]);

  /* ── 조작 ──────────────────────────────────────────────────────────────── */

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (progress === null) saveProgress({ parts: {}, runCounts: {} }, 'section-saved', '보기 · 시작');
    setPhase('card');
  };

  const handleStartPart = () => {
    setStopped(null);
    setPhase('practice');
  };

  const handleSkipPart = () => {
    if (currentPart === null || progress === null) return;
    finishPart(currentPart, { status: 'skipped', finishedAt: nowIso(), runCount: progress.runCounts[currentPart] ?? 0 });
  };

  /** 보기 테스트 전체 건너뛰기. 이미 끝낸 부분이 있으면 그것은 살리고 남은 부분만 건너뜀으로 */
  const handleSkipAll = (reason: SkipReason) => {
    const done = progress !== null && PLAN.some((p) => progress.parts[p] !== undefined);
    if (!done || progress === null) {
      onSkip(reason);
      return;
    }
    const filled = PLAN.filter((p) => progress.parts[p] === undefined).reduce<SeeingProgress>(
      (acc, p) =>
        withPart(acc, p, { status: 'skipped', finishedAt: nowIso(), runCount: acc.runCounts[p] ?? 0, skipReason: reason }),
      progress,
    );
    onComplete(buildResult(filled));
  };

  const { current: stepNo } = stepProgress('tests');
  const partIndex = currentPart === null ? PLAN.length : PLAN.indexOf(currentPart) + 1;
  const background = currentPart !== null && PART_BACKGROUND[currentPart] > 128 ? 'light' : 'dark';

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
          {progress === null ? (
            <>
              <p className="test-lead">{C.intro.lead}</p>
              <p className="test-counts">{C.intro.counts(PLAN.length, TOTAL_MINUTES)}</p>
              <p className="test-how">{C.intro.how}</p>
            </>
          ) : (
            <>
              <p className="test-lead">{C.intro.resumeLead}</p>
              <p className="test-counts">
                {C.part.heading(partIndex, PLAN.length, currentPart ? C.parts[currentPart].name : '')}
              </p>
            </>
          )}
          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}
          <VisionPostureNote />
          <p className="notice test-esc">
            <span aria-hidden="true">ⓘ </span>
            {C.intro.escNotice}
          </p>
          <div className="actions">
            <button type="submit" className="btn btn--primary">
              {progress === null ? C.intro.start : C.intro.resume}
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
          onConfirm={handleSkipAll}
          onCancel={() => {
            returnToIntro.current = true;
            setPhase('intro');
          }}
        />
      )}

      {phase === 'card' && currentPart !== null && (
        <section className="test-run hearing-card" aria-labelledby={`${ID}-card-heading`}>
          {stopped !== null && (
            <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
              <p className="notice__body">
                <span aria-hidden="true">■ </span>
                {stopped === 'user' ? C.part.stoppedByUser : C.part.stoppedByFocusLost}
              </p>
            </div>
          )}
          <h2 className="section__heading" id={`${ID}-card-heading`} ref={cardHeadingRef} tabIndex={-1}>
            {C.part.heading(partIndex, PLAN.length, C.parts[currentPart].name)}
          </h2>
          <p className="test-lead">{C.parts[currentPart].how}</p>
          <p className="test-counts">{C.counts(PRACTICE_TRIALS, MAX_TRIALS)}</p>
          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={handleStartPart}>
              {C.part.start}
            </button>
            <button type="button" className="btn btn--secondary" onClick={handleSkipPart}>
              {C.part.skip}
            </button>
          </div>
        </section>
      )}

      {running && currentPart !== null && (
        <section className="test-run" aria-labelledby={`${ID}-run-heading`}>
          <h2 className="visually-hidden" id={`${ID}-run-heading`} ref={runHeadingRef} tabIndex={-1}>
            {C.parts[currentPart].name} · {phase === 'practice' ? '연습' : '본측정'}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.run.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          <div className="sg-arena" data-bg={background} ref={arenaRef} role="application" aria-label={C.run.arenaLabel}>
            {/* 고리와 화살표 칸은 시각 자극이라 스크린리더에 노출하지 않는다 */}
            <canvas className="sg-ring" ref={canvasRef} aria-hidden="true" />
            <p className="sg-message" role="status" ref={messageRef} />
            {GAP_DIRECTIONS.map((d) => (
              <div className={`sg-answer sg-answer--${d}`} data-answer={d} key={d} aria-hidden="true">
                {C.run.arrows[d]}
              </div>
            ))}
          </div>

          <button type="button" className="btn btn--secondary test-stop-button" onClick={() => runnerRef.current?.abort()}>
            {COMMON.stop.button}
          </button>
        </section>
      )}
    </main>
  );
}
