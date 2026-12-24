import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { SaveStatus } from "../../components/a11y/SaveStatus";
import { StepBackButton } from "../../components/ui/StepBackButton";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import {
  TEST_COMMON_COPY as COMMON,
  TEXT_COPY as C,
} from "../../data/testCopy";
import type { SessionLogType } from "../../lib/sessionStore";
import { stepProgress } from "../../lib/sessionStore";
import { useScreenSetup } from "../../lib/useScreenSetup";
import type { AbortCause } from "../../tests/hearing/input";
import {
  buildTextPartResult,
  createAdjustRunner,
  isTextFontLoaded,
  preloadTextFont,
} from "../../tests/text/adjust";
import type { AdjustMessages } from "../../tests/text/adjust";
import { buildStyleResult, createStyleRunner } from "../../tests/text/compare";
import {
  contrastFontSize,
  ROUNDS,
  STYLE_PLAN,
  styleFontSizes,
  TEXT_PART_SECONDS,
  TEXT_PARTS,
  TEXT_SERIES_PROTOCOL,
} from "../../tests/text/config";
import type {
  SkipReason,
  TextPartId,
  TextPartRecord,
  TextProgress,
  TextResult,
} from "../../types/tests";
import { isLightSensitive, SkipPanel, VisionPostureNote } from "./common";
import type { TestScreenProps } from "./common";
import "../../tests/stimulus.css";
import "./tests.css";

/**
 * intro — 처음 안내 / 이어서 할 때 안내
 * skip  — 글자 보기 테스트 전체 건너뛰기 이유
 * card  — 부분 안내 카드 ("2 / 2 · 글자 진하기")
 * run   — 그 부분의 조절. 연습 없이 바로 (맞고 틀림이 없는 조절이라 첫 회차가 곧 익히는 회차)
 */
type Phase = "intro" | "skip" | "card" | "run";

const ID = "txt";
const nowIso = () => new Date().toISOString();

/** 개발 서버에서만 `?sandbox=text&part=contrast` 처럼 일부만 연다 (배포 빌드에서는 빠진다) */
function partPlan(): readonly TextPartId[] {
  if (import.meta.env.DEV) {
    const picked =
      new URLSearchParams(window.location.search).get("part")?.split(",") ?? [];
    const found = TEXT_PARTS.filter((p) => picked.includes(p));
    if (found.length > 0) return found;
  }
  return TEXT_PARTS;
}
const PLAN = partPlan();

const firstPendingPart = (progress: TextProgress | null): TextPartId | null =>
  PLAN.find((p) => progress?.parts[p] === undefined) ?? null;

const withPart = (
  progress: TextProgress,
  part: TextPartId,
  record: TextPartRecord,
): TextProgress => ({
  ...progress,
  parts: { ...progress.parts, [part]: record },
});

const TOTAL_MINUTES = Math.max(
  1,
  Math.round(PLAN.reduce((sum, p) => sum + TEXT_PART_SECONDS[p], 0) / 60),
);

/** 크기 부분 결과 (겨우 읽힘 · 편하게 읽힘 px). 끝내지 않았으면 null */
function sizeResults(progress: TextProgress | null) {
  const size = progress?.parts.size;
  const by =
    size?.status === "completed" && size.data.part !== "style"
      ? size.data.bySetting
      : {};
  return {
    comfortable: by.comfortable?.value ?? null,
    minimum: by.minimum?.value ?? null,
  };
}

/** 대비 부분 글자 크기 — 크기 부분을 끝냈으면 그 결과에 맞춘다 */
const fixedSizeFor = (progress: TextProgress | null) =>
  contrastFontSize(sizeResults(progress));

function buildResult(progress: TextProgress): TextResult {
  return {
    protocol: TEXT_SERIES_PROTOCOL,
    parts: progress.parts,
    environment: {
      frameIntervalMs: null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

const MESSAGES: AdjustMessages = {
  instruction: (round, part) =>
    part === "contrast"
      ? C.run.instruction.contrastMinimum
      : round.criterion === "minimum"
        ? C.run.instruction.sizeMinimum
        : C.run.instruction.sizeComfortable,
  change: (round, previous, part) => {
    if (part === "size")
      return previous !== null && previous.criterion !== round.criterion
        ? C.run.change.comfortable
        : null;
    if (previous !== null && previous.background === round.background)
      return null;
    return C.run.change[round.background];
  },
  progress: C.run.progress,
  valueText: C.run.valueText,
};

/**
 * 글자 보기 테스트 (V7 글자 크기 · 글자 대비, SYSTEM_SPEC 4-11). 보기 테스트와 같은 시리즈 구조다.
 *
 * - 부분 하나가 끝날 때마다 저장한다 (TestsState.progress.text). 새로고침하면 다음 부분부터
 * - Esc·창 벗어남은 지금 부분만 그만둔다 — 그 부분 안내 카드로 돌아가 처음부터 다시
 * - 조절은 엔진(tests/text/adjust.ts)이 DOM 을 직접 다룬다. 슬라이더는 값을 React 가 들고 있지 않는다
 */
export function TextTest({
  session,
  position,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<"text">) {
  const headingRef = useScreenSetup(C.title, true);
  const progress = session.draft?.tests.progress.text ?? null;
  const currentPart = firstPendingPart(progress);
  const sensitive = isLightSensitive(session.draft?.disability);

  const [phase, setPhase] = useState<Phase>("intro");
  const [stopped, setStopped] = useState<AbortCause | null>(null);

  const cardHeadingRef = useRef<HTMLHeadingElement>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const minusRef = useRef<HTMLButtonElement>(null);
  const plusRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const limitRef = useRef<HTMLButtonElement>(null);
  const leftRef = useRef<HTMLButtonElement>(null);
  const sameRef = useRef<HTMLButtonElement>(null);
  const rightRef = useRef<HTMLButtonElement>(null);
  const runHeadingRef = useRef<HTMLHeadingElement>(null);
  const instructionRef = useRef<HTMLParagraphElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<{ abort: () => void } | null>(null);
  const runSectionRef = useRef<HTMLElement>(null);

  // 측정용 글꼴은 안내 화면에서 미리 불러 둔다 (첫 문장이 기본 글꼴로 그려지지 않게)
  useEffect(() => preloadTextFont(), []);

  const latest = useRef({ session, progress, onComplete });
  latest.current = { session, progress, onComplete };

  const saveProgress = (
    next: TextProgress,
    type: SessionLogType,
    detail: string,
  ) => {
    const { session: s } = latest.current;
    const tests = s.draft?.tests;
    if (!tests) return;
    s.save(
      { tests: { ...tests, progress: { ...tests.progress, text: next } } },
      { type, step: "tests", detail },
    );
  };

  /** 부분 하나를 끝냈다(또는 건너뛰었다). 남은 부분이 없으면 시리즈 결과를 넘긴다 */
  const finishPart = (part: TextPartId, record: TextPartRecord) => {
    const current = latest.current.progress;
    if (current === null) return;
    const next = withPart(current, part, record);
    if (firstPendingPart(next) === null) {
      latest.current.onComplete(buildResult(next));
      return;
    }
    const done = record.status === "completed" ? "완료" : "건너뜀";
    saveProgress(
      next,
      record.status === "completed" ? "test-completed" : "test-skipped",
      `글자 보기 · ${C.parts[part].name} ${done}`,
    );
    setStopped(null);
    setPhase("card");
  };

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (phase !== "run" || currentPart === null) return;
    const arena = arenaRef.current;
    const canvas = canvasRef.current;
    const instruction = instructionRef.current;
    const progressEl = progressRef.current;
    const message = messageRef.current;
    if (!arena || !canvas || !instruction || !progressEl || !message) return;
    const part = currentPart;
    const onAbort = (cause: AbortCause) => {
      setStopped(cause);
      setPhase("card");
    };
    const runCount = () =>
      Math.max(latest.current.progress?.runCounts[part] ?? 0, 1);

    // 표시 방식 고르기 — 슬라이더 대신 세 버튼·방향키
    if (part === "style") {
      const left = leftRef.current;
      const same = sameRef.current;
      const right = rightRef.current;
      const focusTarget = runHeadingRef.current;
      if (!left || !same || !right || !focusTarget) return;
      const size = styleFontSizes(sizeResults(latest.current.progress));
      instruction.textContent = C.run.style.instruction;
      const runner = createStyleRunner(
        { arena, canvas, left, same, right, focusTarget, progress: progressEl },
        size.px,
        { progress: C.run.progress },
        {
          onAbort,
          onFinish: (trials) =>
            finishPart(part, {
              status: "completed",
              finishedAt: nowIso(),
              runCount: runCount(),
              data: buildStyleResult(trials, size, {
                fontLoaded: isTextFontLoaded(),
              }),
            }),
        },
      );
      runnerRef.current = runner;
      runSectionRef.current?.scrollIntoView({ block: "start" });
      runner.start();
      return () => {
        runner.destroy();
        runnerRef.current = null;
      };
    }

    const slider = sliderRef.current;
    const minus = minusRef.current;
    const plus = plusRef.current;
    const confirm = confirmRef.current;
    const limit = limitRef.current;
    if (!slider || !minus || !plus || !confirm || !limit) return;
    const fixed = fixedSizeFor(latest.current.progress);
    const runner = createAdjustRunner(
      part,
      {
        arena,
        canvas,
        slider,
        minus,
        plus,
        confirm,
        limit,
        instruction,
        progress: progressEl,
        message,
      },
      fixed.px,
      MESSAGES,
      {
        onAbort,
        onFinish: (adjustments) =>
          finishPart(part, {
            status: "completed",
            finishedAt: nowIso(),
            runCount: runCount(),
            data: buildTextPartResult(part, adjustments, fixed, {
              fontLoaded: isTextFontLoaded(),
            }),
          }),
      },
    );
    runnerRef.current = runner;
    // 안내 줄·영역·슬라이더·버튼이 한 화면에 들어오게 측정 구역 맨 위로
    runSectionRef.current?.scrollIntoView({ block: "start" });
    // 포커스는 엔진이 회차마다 슬라이더로 옮긴다
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
    // currentPart 는 부분이 끝나야 바뀌고, 그때 phase 도 card 로 바뀐다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  /* ── 포커스 ────────────────────────────────────────────────────────────── */

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase === "card") {
      if (stopped !== null) stopNoticeRef.current?.focus();
      else cardHeadingRef.current?.focus();
    } else if (phase === "intro" && returnToIntro.current) {
      skipOpenRef.current?.focus();
      returnToIntro.current = false;
    }
  }, [phase, stopped, currentPart]);

  /* ── 조작 ──────────────────────────────────────────────────────────────── */

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (progress === null)
      saveProgress(
        { parts: {}, runCounts: {} },
        "section-saved",
        "글자 보기 · 시작",
      );
    setPhase("card");
  };

  const handleStartPart = () => {
    if (currentPart === null || progress === null) return;
    const count = (progress.runCounts[currentPart] ?? 0) + 1;
    saveProgress(
      {
        ...progress,
        runCounts: { ...progress.runCounts, [currentPart]: count },
      },
      "test-started",
      `글자 보기 · ${C.parts[currentPart].name} 시작 (${count}번째)`,
    );
    setStopped(null);
    setPhase("run");
  };

  const handleSkipPart = () => {
    if (currentPart === null || progress === null) return;
    finishPart(currentPart, {
      status: "skipped",
      finishedAt: nowIso(),
      runCount: progress.runCounts[currentPart] ?? 0,
    });
  };

  /** 전체 건너뛰기. 이미 끝낸 부분이 있으면 그것은 살리고 남은 부분만 건너뜀으로 */
  const handleSkipAll = (reason: SkipReason) => {
    const done =
      progress !== null && PLAN.some((p) => progress.parts[p] !== undefined);
    if (!done || progress === null) {
      onSkip(reason);
      return;
    }
    const filled = PLAN.filter(
      (p) => progress.parts[p] === undefined,
    ).reduce<TextProgress>(
      (acc, p) =>
        withPart(acc, p, {
          status: "skipped",
          finishedAt: nowIso(),
          runCount: acc.runCounts[p] ?? 0,
          skipReason: reason,
        }),
      progress,
    );
    onComplete(buildResult(filled));
  };

  const { current: stepNo } = stepProgress("tests");
  const partIndex =
    currentPart === null ? PLAN.length : PLAN.indexOf(currentPart) + 1;
  const running = phase === "run";

  return (
    <main className="page" id="main">
      <p className="page__step">
        {COMMON.stepLine(stepNo, position.index, position.total)}
      </p>

      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.title}
      </h1>

      {!running && <ThemeToggle />}

      <SaveStatus state={session.saveState} error={session.saveError} />

      {phase === "intro" && (
        <form onSubmit={handleStart} noValidate>
          {progress === null ? (
            <>
              <p className="test-lead">{C.intro.lead}</p>
              <p className="test-counts">
                {C.intro.counts(PLAN.length, TOTAL_MINUTES)}
              </p>
              <p className="test-how">{C.intro.how}</p>
            </>
          ) : (
            <>
              <p className="test-lead">{C.intro.resumeLead}</p>
              <p className="test-counts">
                {C.part.heading(
                  partIndex,
                  PLAN.length,
                  currentPart ? C.parts[currentPart].name : "",
                )}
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
          {PLAN.length > 1 && (
            <p className="notice test-esc">
              <span aria-hidden="true">ⓘ </span>
              {C.intro.escNotice}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="btn btn--primary">
              {progress === null ? C.intro.start : C.intro.resume}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              ref={skipOpenRef}
              onClick={() => setPhase("skip")}
            >
              {COMMON.skipOpen}
            </button>
          </div>
          {showStepBack && <StepBackButton session={session} to="device" />}
        </form>
      )}

      {phase === "skip" && (
        <SkipPanel
          idPrefix={ID}
          testTitle={C.title}
          onConfirm={handleSkipAll}
          onCancel={() => {
            returnToIntro.current = true;
            setPhase("intro");
          }}
        />
      )}

      {phase === "card" && currentPart !== null && (
        <section
          className="test-run hearing-card"
          aria-labelledby={`${ID}-card-heading`}
        >
          {stopped !== null && (
            <div
              className="notice test-stopped"
              ref={stopNoticeRef}
              tabIndex={-1}
            >
              <p className="notice__body">
                <span aria-hidden="true">■ </span>
                {stopped === "user"
                  ? C.part.stoppedByUser
                  : C.part.stoppedByFocusLost}
              </p>
            </div>
          )}
          <h2
            className="section__heading"
            id={`${ID}-card-heading`}
            ref={cardHeadingRef}
            tabIndex={-1}
          >
            {C.part.heading(partIndex, PLAN.length, C.parts[currentPart].name)}
          </h2>
          <p className="test-lead">{C.parts[currentPart].how}</p>
          <p className="test-counts">
            {currentPart === "style"
              ? C.countsStyle(STYLE_PLAN.length)
              : C.counts(ROUNDS[currentPart].length)}
          </p>
          <div className="actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleStartPart}
            >
              {C.part.start}
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleSkipPart}
            >
              {C.part.skip}
            </button>
          </div>
        </section>
      )}

      {running && currentPart !== null && (
        <section
          className="test-run"
          aria-labelledby={`${ID}-run-heading`}
          ref={runSectionRef}
        >
          {/* 표시 방식 고르기에서는 회차마다 여기로 포커스를 둔다 (방향키로 고른다) */}
          <h2
            className="visually-hidden"
            id={`${ID}-run-heading`}
            ref={runHeadingRef}
            tabIndex={-1}
          >
            {C.parts[currentPart].name}
          </h2>

          <div className="test-run__bar">
            <p
              className="test-method"
              ref={instructionRef}
              aria-live="polite"
            />
            <p className="test-progress" ref={progressRef} />
          </div>

          <div
            className="sg-arena tx-arena"
            ref={arenaRef}
            role="img"
            aria-label={
              currentPart === "style"
                ? C.run.style.arenaLabel
                : C.run.arenaLabel
            }
          >
            {/* 문장은 시각 자극이라 스크린리더에 노출하지 않는다 */}
            <canvas className="tx-canvas" ref={canvasRef} aria-hidden="true" />
            <p
              className="sg-message tx-message"
              role="status"
              ref={messageRef}
            />
          </div>

          {currentPart === "style" ? (
            <div className="actions tx-choices">
              <button
                type="button"
                className="btn btn--secondary"
                ref={leftRef}
              >
                {C.run.style.left}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                ref={sameRef}
              >
                {C.run.style.same}
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                ref={rightRef}
              >
                {C.run.style.right}
              </button>
            </div>
          ) : (
            <div className="tx-control">
              <label className="tx-control__label" htmlFor={`${ID}-slider`}>
                {C.run.slider[currentPart]}
              </label>
              <div className="tx-control__row">
                <button
                  type="button"
                  className="btn btn--secondary tx-nudge"
                  ref={minusRef}
                >
                  <span aria-hidden="true">−</span>{" "}
                  {C.run.ends[currentPart][0]}
                </button>
                <input
                  className="tx-slider"
                  type="range"
                  id={`${ID}-slider`}
                  ref={sliderRef}
                  defaultValue={0}
                />
                <button
                  type="button"
                  className="btn btn--secondary tx-nudge"
                  ref={plusRef}
                >
                  <span aria-hidden="true">+</span>{" "}
                  {C.run.ends[currentPart][1]}
                </button>
              </div>
              <div className="actions">
                <button
                  type="button"
                  className="btn btn--primary"
                  ref={confirmRef}
                >
                  {C.run.confirm}
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  ref={limitRef}
                >
                  {C.run.limit[currentPart]}
                </button>
              </div>
            </div>
          )}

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
