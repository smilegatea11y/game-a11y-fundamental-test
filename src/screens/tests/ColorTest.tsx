import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { COLOR_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import type { SessionLogType } from '../../lib/sessionStore';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import {
  buildColorChangeResult,
  buildColorPartResult,
  changeColors,
  createColorSource,
  keyToSide,
  mouseToSide,
} from '../../tests/color/board';
import type { ColorMeta } from '../../tests/color/board';
import {
  CHANGE_RUN,
  COLOR_PART_SECONDS,
  COLOR_PARTS,
  COLOR_SERIES_PROTOCOL,
  COLOR_TIMING,
  GAP_DIRECTIONS,
  PLANS,
} from '../../tests/color/config';
import { createChoiceRunner } from '../../tests/hearing/choiceRunner';
import type { ChoiceRunner, ChoiceRunnerResult } from '../../tests/hearing/choiceRunner';
import type { AbortCause } from '../../tests/hearing/input';
import { createReactionRunner } from '../../tests/reactionTime/runner';
import type { DisabilityInfo } from '../../types/disability';
import type {
  ColorPartId,
  ColorPartRecord,
  ColorProgress,
  ColorResult,
  GapDirection,
  ReactionTrial,
  SkipReason,
} from '../../types/tests';
import { isLightSensitive, SkipPanel, VisionPostureNote } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 처음 안내 / 이어서 할 때 안내
 * skip     — 색 구분 테스트 전체 건너뛰기 이유
 * card     — 부분 안내 카드 ("2 / 2 · 색 구분 · 보정한 화면")
 * practice — 그 부분의 연습 (V3-1 만). 끝나면 버튼 없이 바로 main
 * main     — 그 부분의 본측정. 끝나면 저장하고 다음 부분 card 로
 */
type Phase = 'intro' | 'skip' | 'card' | 'practice' | 'main';

const ID = 'col';
const nowIso = () => new Date().toISOString();

/**
 * 이 참여자에게 낼 부분. V3-2(녹색약용 보정 화면)는 파랑·노랑이 어렵거나 대부분의 색이
 * 어렵다고 답한 참여자에게는 내지 않는다 — 그 보정이 다루지 않는 색이다 (2026-12-23 결정).
 * 개발 서버에서만 `?sandbox=color&part=corrected` 처럼 일부만 연다 (배포 빌드에서는 빠진다)
 */
function assignedParts(disability: DisabilityInfo | null | undefined): readonly ColorPartId[] {
  const type = disability?.colorVisionType ?? null;
  return COLOR_PARTS.filter((p) => p !== 'corrected' || (type !== 'blueYellow' && type !== 'most'));
}

/** 개발 서버에서만 `?part=` 로 고른 부분만 (배정 안 됨으로 치지 않는다 — 결과에는 아예 빠진다) */
function devSubset(parts: readonly ColorPartId[]): readonly ColorPartId[] {
  if (import.meta.env.DEV) {
    const picked = new URLSearchParams(window.location.search).get('part')?.split(',') ?? [];
    const found = parts.filter((p) => picked.includes(p));
    if (found.length > 0) return found;
  }
  return parts;
}

const withPart = (progress: ColorProgress, part: ColorPartId, record: ColorPartRecord): ColorProgress => ({
  ...progress,
  parts: { ...progress.parts, [part]: record },
});

/** 배정하지 않은 부분은 "배정 안 됨"으로 채운다. 이유는 남기지 않는다 (결과 묶음으로 장애 정보가 새지 않게) */
function buildResult(progress: ColorProgress, assigned: readonly ColorPartId[]): ColorResult {
  const parts = { ...progress.parts };
  for (const p of COLOR_PARTS) if (!assigned.includes(p) && parts[p] === undefined) parts[p] = { status: 'notAssigned' };
  return {
    protocol: COLOR_SERIES_PROTOCOL,
    parts,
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
 * 색 구분 테스트 (V3-1 · V3-2, SYSTEM_SPEC 4-10). 보기 테스트와 같은 시리즈 구조다.
 *
 * - 부분 하나가 끝날 때마다 저장한다 (TestsState.progress.color). 새로고침하면 다음 부분부터
 * - Esc·창 벗어남은 지금 부분만 그만둔다 — 그 부분 안내 카드로 돌아가 처음부터 다시
 */
export function ColorTest({ session, position, onComplete, onSkip, showStepBack = true }: TestScreenProps<'color'>) {
  const headingRef = useScreenSetup(C.title, true);
  const progress = session.draft?.tests.progress.color ?? null;
  const assigned = assignedParts(session.draft?.disability);
  const plan = devSubset(assigned);
  const currentPart = plan.find((p) => progress?.parts[p] === undefined) ?? null;
  const sensitive = isLightSensitive(session.draft?.disability);
  const totalMinutes = Math.max(1, Math.round(plan.reduce((sum, p) => sum + COLOR_PART_SECONDS[p], 0) / 60));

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
  const runnerRef = useRef<Pick<ChoiceRunner, 'abort'> | null>(null);
  const practiceRef = useRef<ChoiceRunnerResult<GapDirection, ColorMeta> | null>(null);
  const signalRef = useRef<HTMLDivElement>(null);
  const changePracticeRef = useRef<ReactionTrial[]>([]);

  // 측정 엔진 콜백은 시작 시점에 만들어진다. 끝날 때는 최신 세션·진행을 읽어야 한다.
  const latest = useRef({ session, progress, onComplete, plan, assigned });
  latest.current = { session, progress, onComplete, plan, assigned };

  const saveProgress = (next: ColorProgress, type: SessionLogType, detail: string) => {
    const { session: s } = latest.current;
    const tests = s.draft?.tests;
    if (!tests) return;
    s.save({ tests: { ...tests, progress: { ...tests.progress, color: next } } }, { type, step: 'tests', detail });
  };

  /** 본측정을 시작했다 — 시작 횟수를 올려 저장한다 */
  const countRun = (part: ColorPartId) => {
    const current = latest.current.progress;
    if (current === null) return;
    const count = (current.runCounts[part] ?? 0) + 1;
    saveProgress(
      { ...current, runCounts: { ...current.runCounts, [part]: count } },
      'test-started',
      `색 구분 · ${C.parts[part].name} 본측정 시작 (${count}번째)`,
    );
  };

  /** 부분 하나를 끝냈다(또는 건너뛰었다). 남은 부분이 없으면 시리즈 결과를 넘긴다 */
  const finishPart = (part: ColorPartId, record: ColorPartRecord) => {
    const { progress: current, plan: parts, assigned: given } = latest.current;
    if (current === null) return;
    const next = withPart(current, part, record);
    if (parts.every((p) => next.parts[p] !== undefined)) {
      latest.current.onComplete(buildResult(next, given));
      return;
    }
    const done = record.status === 'completed' ? '완료' : '건너뜀';
    saveProgress(next, record.status === 'completed' ? 'test-completed' : 'test-skipped', `색 구분 · ${C.parts[part].name} ${done}`);
    setStopped(null);
    setPhase('card');
  };

  const running = phase === 'practice' || phase === 'main';

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  /** 색 변화 알아채기 — 반응속도 엔진에 회차마다 색을 바꿔 끼운다 */
  const startChange = (isPractice: boolean) => {
    const arena = arenaRef.current;
    const signal = signalRef.current;
    const progressEl = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !signal || !progressEl || !feedback) return null;
    const plan = isPractice ? PLANS.change.practice : PLANS.change.main;
    const runner = createReactionRunner(
      { arena, stimulus: signal, progress: progressEl, feedback },
      isPractice ? CHANGE_RUN.practice : CHANGE_RUN.main,
      {
        progress: (done, total) => (isPractice ? C.run.progressPractice(done, total) : C.run.progress(done, total)),
        opening: isPractice ? C.run.opening.practice : C.run.opening.main,
        falseStart: C.change.falseStart,
        tooManyFalseStarts: C.change.tooManyFalseStarts,
        miss: C.change.miss,
      },
      {
        // 누른 뒤에는 원을 지운다 — 다음 색이 바로 이어 나오면 "또 바뀌었다"로 보여 다시 누르게 된다.
        // 대기를 시작할 때 이번 회차의 "바뀌기 전" 색으로 다시 나타난다 (2026-12-23 피드백)
        onTrialPhase: (phase, i) => {
          if (phase === 'between') {
            signal.dataset.shown = 'false';
            return;
          }
          const colors = changeColors(plan[Math.min(i, plan.length - 1)]);
          signal.style.setProperty('--cc-from', colors.fromHex);
          signal.style.setProperty('--cc-to', colors.toHex);
          signal.dataset.shown = 'true';
        },
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('card');
        },
        onFinish: (result) => {
          if (isPractice) {
            changePracticeRef.current = result.trials;
            countRun('change');
            setPhase('main');
            return;
          }
          const current = latest.current.progress;
          if (current === null) return;
          finishPart('change', {
            status: 'completed',
            finishedAt: nowIso(),
            runCount: Math.max(current.runCounts.change ?? 0, 1),
            data: buildColorChangeResult(changePracticeRef.current, result.trials, result.frameIntervalMs),
          });
        },
      },
    );
    return runner;
  };

  useEffect(() => {
    if (!running || currentPart === null) return;
    if (currentPart === 'change') {
      const runner = startChange(phase === 'practice');
      if (runner === null) return;
      runnerRef.current = runner;
      if (phase === 'practice') runHeadingRef.current?.focus({ preventScroll: true });
      arenaRef.current?.scrollIntoView({ block: 'nearest' });
      runner.start();
      return () => {
        runner.destroy();
        runnerRef.current = null;
      };
    }
    const arena = arenaRef.current;
    const canvas = canvasRef.current;
    const progressEl = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !canvas || !progressEl || !feedback) return;

    const part = currentPart;
    const isPractice = phase === 'practice';
    const source = createColorSource(part, isPractice, canvas);
    const total = isPractice ? PLANS[part].practice.length : PLANS[part].main.length;

    const runner = createChoiceRunner<GapDirection, ColorMeta>(
      { arena, progress: progressEl, feedback },
      source,
      {
        keyToAnswer: keyToSide,
        mouseToAnswer: mouseToSide,
        delayMs: () => COLOR_TIMING.delayMs,
        afterAnswerMs: isPractice ? COLOR_TIMING.practiceAfterAnswerMs : COLOR_TIMING.afterAnswerMs,
        showChosen: markChosen(arena),
        practiceFeedback: isPractice ? (target) => C.run.was[target] : null,
        openingMs: COLOR_TIMING.openingMs,
        // 판은 답할 때까지 남는다 — 제한 시간 없음
        responseTimeoutMs: null,
        noResponseMessage: '',
        stopOnAnswer: true,
      },
      {
        opening: isPractice ? C.run.opening.practice : C.run.opening.main,
        progress: (done) => (isPractice ? C.run.progressPractice(done, total) : C.run.progress(done, total)),
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('card');
        },
        onFinish: (result) => {
          if (isPractice) {
            practiceRef.current = result;
            countRun(part);
            setPhase('main');
            return;
          }
          const current = latest.current.progress;
          if (current === null) return;
          finishPart(part, {
            status: 'completed',
            finishedAt: nowIso(),
            runCount: Math.max(current.runCounts[part] ?? 0, 1),
            data: buildColorPartResult(part, PLANS[part].practice.length > 0 ? practiceRef.current : null, result),
          });
        },
      },
    );

    runnerRef.current = runner;
    // 포커스는 보이지 않는 제목으로 (보기 테스트와 같은 이유 — 자극 둘레에 노란 테두리가 생기지 않게)
    if (isPractice || PLANS[part].practice.length === 0) runHeadingRef.current?.focus({ preventScroll: true });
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
    if (progress === null) saveProgress({ parts: {}, runCounts: {} }, 'section-saved', '색 구분 · 시작');
    setPhase('card');
  };

  const handleStartPart = () => {
    if (currentPart === null) return;
    setStopped(null);
    practiceRef.current = null;
    if (PLANS[currentPart].practice.length > 0) {
      setPhase('practice');
      return;
    }
    countRun(currentPart);
    setPhase('main');
  };

  const handleSkipPart = () => {
    if (currentPart === null || progress === null) return;
    finishPart(currentPart, { status: 'skipped', finishedAt: nowIso(), runCount: progress.runCounts[currentPart] ?? 0 });
  };

  /** 전체 건너뛰기. 이미 끝낸 부분이 있으면 그것은 살리고 남은 부분만 건너뜀으로 */
  const handleSkipAll = (reason: SkipReason) => {
    const done = progress !== null && plan.some((p) => progress.parts[p] !== undefined);
    if (!done || progress === null) {
      onSkip(reason);
      return;
    }
    const filled = plan
      .filter((p) => progress.parts[p] === undefined)
      .reduce<ColorProgress>(
        (acc, p) => withPart(acc, p, { status: 'skipped', finishedAt: nowIso(), runCount: acc.runCounts[p] ?? 0, skipReason: reason }),
        progress,
      );
    onComplete(buildResult(filled, assigned));
  };

  const { current: stepNo } = stepProgress('tests');
  const partIndex = currentPart === null ? plan.length : plan.indexOf(currentPart) + 1;
  const hasPractice = currentPart !== null && PLANS[currentPart].practice.length > 0;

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
              <p className="test-counts">{C.intro.counts(plan.length, totalMinutes)}</p>
              <p className="test-how">{C.intro.how}</p>
              <p className="notice">
                <span aria-hidden="true">ⓘ </span>
                {C.intro.filterNote}
              </p>
            </>
          ) : (
            <>
              <p className="test-lead">{C.intro.resumeLead}</p>
              <p className="test-counts">
                {C.part.heading(partIndex, plan.length, currentPart ? C.parts[currentPart].name : '')}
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
          {plan.length > 1 && (
            <p className="notice test-esc">
              <span aria-hidden="true">ⓘ </span>
              {C.intro.escNotice}
            </p>
          )}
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
            {C.part.heading(partIndex, plan.length, C.parts[currentPart].name)}
          </h2>
          <p className="test-lead">{C.parts[currentPart].how}</p>
          <p className="test-counts">{C.counts(PLANS[currentPart].practice.length, PLANS[currentPart].main.length)}</p>
          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={handleStartPart}>
              {hasPractice ? C.part.start.practice : C.part.start.main}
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
            <p className="test-method">
              {currentPart === 'change' ? C.change.method : currentPart === 'markers' ? C.run.methodMarkers : C.run.method}
            </p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {currentPart === 'change' ? (
            <div className="sg-arena cc-arena" data-bg="dark" ref={arenaRef} role="application" aria-label={C.change.arenaLabel}>
              {/* 원은 시각 자극이라 스크린리더에 노출하지 않는다. 색은 엔진이 회차마다 넣는다 */}
              <div className="cc-signal" ref={signalRef} data-state="off" data-shown="false" aria-hidden="true" />
              <p className="sg-message cc-message" role="status" ref={messageRef} />
            </div>
          ) : (
            <div className="sg-arena cl-arena" data-bg="dark" ref={arenaRef} role="application" aria-label={C.run.arenaLabel}>
              {/* 판과 화살표 칸은 시각 자극이라 스크린리더에 노출하지 않는다 */}
              <canvas className="cl-board" data-board="" ref={canvasRef} aria-hidden="true" />
              <p className="sg-message" role="status" ref={messageRef} />
              {GAP_DIRECTIONS.map((d) => (
                <div className={`sg-answer sg-answer--${d}`} data-answer={d} key={d} aria-hidden="true">
                  {C.run.arrows[d]}
                </div>
              ))}
            </div>
          )}

          <button type="button" className="btn btn--secondary test-stop-button" onClick={() => runnerRef.current?.abort()}>
            {COMMON.stop.button}
          </button>
        </section>
      )}
    </main>
  );
}
