import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TEST_COMMON_COPY as COMMON, TRACKING_COPY as C } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { TRACKING_BLOCKS } from '../../tests/tracking/config';
import { createTrackingRunner } from '../../tests/tracking/runner';
import type { AbortCause, TrackingRunner } from '../../tests/tracking/runner';
import { buildTrackingResult, summarizeRun } from '../../tests/tracking/summary';
import type { TrackingRunSummary } from '../../types/tests';
import { isLightSensitive, SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro — 안내 + 테스트 전체 건너뛰기
 * skip  — 건너뛰기 이유
 * run   — 연습(느림 10초) → 느림 30초 → 빠름 30초. 블록마다 반응 영역 가운데 "시작" 버튼으로 시작
 */
type Phase = 'intro' | 'skip' | 'run';

const ID = 'trk';

const LABEL = {
  practice: C.run.practiceLabel,
  slow: C.run.slowLabel,
  fast: C.run.fastLabel,
} as const;

/**
 * 표적 따라가기 테스트 (M4, SYSTEM_SPEC 4-18). 정밀 조작(PrecisionTest)을 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습 → 느림 → 빠름 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 연습부터 다시
 *
 * 결과는 이 화면의 메모리에만 모았다가 마지막에 한 번 저장한다 (2분 남짓이라 이어 하기 없음).
 */
export function TrackingTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'tracking'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [blockIndex, setBlockIndex] = useState(0);
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const sensitive = isLightSensitive(session.draft?.disability);

  const arenaRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const runnerRef = useRef<TrackingRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const collected = useRef<{ runs: TrackingRunSummary[]; frames: (number | null)[]; started: boolean }>({
    runs: [],
    frames: [],
    started: false,
  });

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const block = TRACKING_BLOCKS[blockIndex];
  const running = phase === 'run';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const field = fieldRef.current;
    const target = targetRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    const startButton = startRef.current;
    if (!arena || !field || !target || !progress || !feedback || !startButton) return;

    if (!block.practice && !collected.current.started) {
      collected.current.started = true;
      latest.current.onRunStart();
    }

    const label = LABEL[block.key];
    const runner = createTrackingRunner(
      { arena, field, target, progress, feedback, startButton },
      block,
      {
        progress: (secondsLeft) => C.run.progress(label, secondsLeft),
        opening: C.arena[block.key],
      },
      {
        onAbort: (cause) => {
          collected.current = { runs: [], frames: [], started: false };
          setStopped(cause);
          setBlockIndex(0);
          setPhase('intro');
        },
        onFinish: ({ run, frameIntervalMs }) => {
          if (!block.practice) {
            collected.current.runs.push(summarizeRun(run));
            collected.current.frames.push(frameIntervalMs);
          }
          if (blockIndex + 1 < TRACKING_BLOCKS.length) {
            setBlockIndex(blockIndex + 1);
            return;
          }
          const { runs, frames } = collected.current;
          latest.current.onComplete(buildTrackingResult(runs, frames));
        },
      },
    );
    runnerRef.current = runner;
    if (block.practice) arena.scrollIntoView({ block: 'center' });
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [running, block, blockIndex]);

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase !== 'intro') return;
    if (stopped !== null) stopNoticeRef.current?.focus();
    else if (returnToIntro.current) skipOpenRef.current?.focus();
    returnToIntro.current = false;
  }, [phase, stopped]);

  const handleStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    collected.current = { runs: [], frames: [], started: false };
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
          <p className="test-subnote">{C.intro.counts}</p>
          <p className="test-subnote">{C.intro.flow}</p>

          {sensitive && (
            <p className="test-note--caution">
              <span aria-hidden="true">⚠ </span>
              {C.intro.sensitiveNote}
            </p>
          )}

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

      {running && (
        <section className="test-run" aria-labelledby={`${ID}-run-heading`}>
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {C.title} · {LABEL[block.key]}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          <div className="trk-arena" ref={arenaRef} role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            <p className="trk-message" role="status" ref={messageRef} />
            {/* 블록 시작 버튼 (셸 버튼). 시작하면 엔진이 숨긴다 */}
            <button type="button" className="btn btn--primary trk-start" ref={startRef}>
              {C.run.start}
            </button>
            {/* 표적은 시각 자극이라 스크린리더에 노출하지 않는다. 위치는 엔진이 직접 정한다 */}
            <div className="trk-field" ref={fieldRef} aria-hidden="true">
              <div className="trk-target" ref={targetRef} hidden />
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
