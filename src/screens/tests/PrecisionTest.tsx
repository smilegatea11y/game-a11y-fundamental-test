import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { PRECISION_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { blocksOf, countsOf, PART_ORDER, TIMEOUT_SECONDS } from '../../tests/precision/config';
import { createPrecisionRunner } from '../../tests/precision/runner';
import type { AbortCause, PrecisionRunner } from '../../tests/precision/runner';
import { buildPrecisionResult, setPart } from '../../tests/precision/summary';
import type { PrecisionCollected } from '../../tests/precision/summary';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내 + 테스트 전체 건너뛰기
 * skip  — 건너뛰기 이유
 * card  — 부분 시작 전 화면 (연습 시작 / 이 부분은 할 수 없어요)
 * run   — 그 부분의 연습 2회 → 본측정. 블록마다 반응 영역 가운데 "시작" 버튼으로 시작
 */
type Phase = 'intro' | 'skip' | 'card' | 'run';

const ID = 'pr';

const COUNTS = {
  click: countsOf('click'),
  double: countsOf('double'),
  drag: countsOf('drag'),
};

const emptyCollected = (): PrecisionCollected => ({ click: [], double: [], drag: [] });

/**
 * 정밀 조작 테스트 (M5, SYSTEM_SPEC 4-17). 조준 클릭(PointingTest)을 틀로 했다.
 *
 * 화면 흐름: 안내 → [부분 화면 → 연습 → 본측정] × 3 → 다음 테스트
 *            부분 화면에서 "이 부분은 할 수 없어요" → 그 부분만 건너뜀으로 남기고 다음 부분
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 1부부터 다시
 *
 * 부분 결과는 이 화면의 메모리에만 모았다가 마지막에 한 번 저장한다. 3분 남짓이라 중간에서
 * 이어 하기를 두지 않는다 (다른 짧은 테스트와 같다).
 */
export function PrecisionTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'precision'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [partIndex, setPartIndex] = useState(0);
  const [practice, setPractice] = useState(true);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const cardHeadingRef = useRef<HTMLHeadingElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const runnerRef = useRef<PrecisionRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const collected = useRef<{ parts: PrecisionCollected; frames: (number | null)[]; started: boolean }>({
    parts: emptyCollected(),
    frames: [],
    started: false,
  });

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const part = PART_ORDER[partIndex];
  const running = phase === 'run';

  /** 다음 부분으로. 마지막이면 결과를 저장한다 */
  const nextPart = () => {
    if (partIndex + 1 < PART_ORDER.length) {
      setPartIndex(partIndex + 1);
      setPractice(true);
      setPhase('card');
      return;
    }
    const { parts, frames } = collected.current;
    latest.current.onComplete(buildPrecisionResult(parts, frames));
  };

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const field = fieldRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    const startButton = startRef.current;
    if (!arena || !field || !progress || !feedback || !startButton) return;

    const [practiceBlock, mainBlock] = blocksOf(part);
    const block = practice ? practiceBlock : mainBlock;
    const label = practice ? C.run.practiceLabel : C.run.mainLabel;

    // 본측정에 처음 들어갈 때 한 번만 센다 (부분이 셋이어도 테스트 한 번)
    if (!practice && !collected.current.started) {
      collected.current.started = true;
      latest.current.onRunStart();
    }

    const runner = createPrecisionRunner(
      { arena, field, progress, feedback, startButton },
      block,
      {
        progress: (done, total) => C.run.progress(label, done, total),
        opening: practice ? C.arena.practice : C.arena.main,
        slow: C.arena.slow,
        moved: C.arena.moved,
        dropped: C.arena.dropped,
      },
      {
        onAbort: (cause) => {
          collected.current = { parts: emptyCollected(), frames: [], started: false };
          setStopped(cause);
          setPartIndex(0);
          setPractice(true);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (practice) {
            setPractice(false);
            return;
          }
          setPart(collected.current.parts, part, result.trials);
          collected.current.frames.push(result.frameIntervalMs);
          nextPart();
        },
      },
    );
    runnerRef.current = runner;
    // 영역 전체가 화면에 들어오게 가운데로 맞춘다. 포커스는 엔진이 시작 버튼으로 옮긴다
    if (practice) arena.scrollIntoView({ block: 'center' });
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
    // nextPart 는 partIndex(= part)로 정해진다
  }, [running, part, practice]);

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase === 'card') {
      cardHeadingRef.current?.focus();
      return;
    }
    if (phase !== 'intro') return;
    if (stopped !== null) stopNoticeRef.current?.focus();
    else if (returnToIntro.current) skipOpenRef.current?.focus();
    returnToIntro.current = false;
  }, [phase, stopped, partIndex]);

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    collected.current = { parts: emptyCollected(), frames: [], started: false };
    setStopped(null);
    setPartIndex(0);
    setPractice(true);
    setPhase('card');
  };

  const handleSkipPart = () => {
    setPart(collected.current.parts, part, 'skipped');
    nextPart();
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
          <ul className="test-counts">
            {C.intro.parts(COUNTS.click.main, COUNTS.double.main, COUNTS.drag.main).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="test-subnote">{C.intro.counts}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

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

      {phase === 'card' && (
        <section className="test-run hearing-card" aria-labelledby={`${ID}-part-heading`}>
          <h2 className="section__heading" id={`${ID}-part-heading`} ref={cardHeadingRef} tabIndex={-1}>
            {C.part.heading(partIndex + 1, PART_ORDER.length, C.parts[part].name)}
          </h2>
          <p className="test-lead">{C.parts[part].how}</p>
          <div className="actions">
            <button type="button" className="btn btn--primary" onClick={() => setPhase('run')}>
              {C.part.start}
            </button>
            <button type="button" className="btn btn--secondary" onClick={handleSkipPart}>
              {C.part.skip}
            </button>
          </div>
        </section>
      )}

      {running && (
        <section className="test-run" aria-labelledby={`${ID}-run-heading`}>
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {C.parts[part].name} · {practice ? C.run.practiceLabel : C.run.mainLabel}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.parts[part].method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          <div className="pr-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            <p className="pr-message" role="status" ref={messageRef} />
            {/*
              블록 시작 버튼. 표적(노란 원)과 다른 모양·동작이어야 첫 클릭이 측정인지 헷갈리지 않는다.
              셸 버튼이라 글자 크기·포커스 링은 셸 기준을 따른다. 시작하면 엔진이 숨긴다
            */}
            <button type="button" className="btn btn--primary pr-start" ref={startRef}>
              {C.run.start}
            </button>
            {/* 표적은 측정 엔진이 직접 그린다. 스크린리더에 노출하지 않는다 — 시각 자극이다 */}
            <div className="pr-field" ref={fieldRef} aria-hidden="true" />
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
