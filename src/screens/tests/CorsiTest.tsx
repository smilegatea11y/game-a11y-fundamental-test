import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { CORSI_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import {
  BLOCK_COUNT,
  KEY_LABELS,
  MAIN_TIMING,
  PRACTICE_LENGTH,
  PRACTICE_TIMING,
  PRACTICE_TRIALS,
} from '../../tests/corsi/config';
import { createCorsiRunner } from '../../tests/corsi/runner';
import type { AbortCause, CorsiRunner } from '../../tests/corsi/runner';
import { buildCorsiResult } from '../../tests/corsi/summary';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 (키보드 자리 그림) + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 길이 3 순서 3회 (맞고 틀림을 알려 준다). 끝나면 버튼 없이 바로 main 으로
 * main     — 길이 2 부터, 둘 다 틀리면 끝
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'corsi';
const BLOCK_INDEXES = Array.from({ length: BLOCK_COUNT }, (_, i) => i);

/**
 * 위치 순서 기억 테스트 (K4, SYSTEM_SPEC 4-15). 누를 때와 참을 때(GoNoGoTest)를 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습("연습!", 맞고 틀림 알려 줌) → 본측정("이제 측정합니다") → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 블록과 문구는 runner 가 DOM 을 직접 바꾼다.
 */
export function CorsiTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'corsi'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<CorsiRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const grid = gridRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !grid || !progress || !feedback) return;
    const blocks = Array.from(grid.querySelectorAll<HTMLElement>('[data-block]'));

    const isPractice = phase === 'practice';
    const label = isPractice ? C.run.practiceHeading : C.run.mainHeading;
    const runner = createCorsiRunner(
      { arena, blocks, progress, feedback },
      isPractice ? PRACTICE_TIMING : MAIN_TIMING,
      isPractice,
      {
        progress: (trialNo, total) => C.run.progress(label, trialNo, total),
        opening: isPractice ? C.arena.practice : C.arena.main,
        watch: C.arena.watch,
        go: C.arena.go,
        correct: C.arena.correct,
        wrong: C.arena.wrong,
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (isPractice) {
            latest.current.onRunStart();
            setPhase('main');
            return;
          }
          latest.current.onComplete(buildCorsiResult(result));
        },
      },
    );
    runnerRef.current = runner;
    // 반응 영역으로 포커스를 옮긴다. 스크린리더는 영역 이름(누르는 방법 포함)을 읽는다
    arena.focus();
    runner.start();
    return () => {
      runner.destroy();
      runnerRef.current = null;
    };
  }, [phase, running]);

  const returnToIntro = useRef(false);
  useEffect(() => {
    if (phase !== 'intro') return;
    if (stopped !== null) stopNoticeRef.current?.focus();
    else if (returnToIntro.current) skipOpenRef.current?.focus();
    returnToIntro.current = false;
  }, [phase, stopped]);

  const handleStartPractice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStopped(null);
    setPhase('practice');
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
        <form onSubmit={handleStartPractice} noValidate>
          {stopped !== null && (
            <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
              <p className="notice__body">
                <span aria-hidden="true">■ </span>
                {stopped === 'user' ? COMMON.stop.byUser : COMMON.stop.byFocusLost}
              </p>
            </div>
          )}

          <p className="test-lead">{C.intro.lead}</p>

          <p className="test-counts">{C.intro.counts(PRACTICE_TRIALS, PRACTICE_LENGTH)}</p>

          <p className="test-how">{C.intro.method}</p>

          {/* 키 자리 그림은 보조. 같은 내용을 아래 문장으로 읽는다 */}
          <div className="corsi-keymap">
            <p className="corsi-keymap__title">{C.intro.keyMapTitle}</p>
            <div className="corsi-keymap__grid" aria-hidden="true">
              {KEY_LABELS.map((k) => (
                <span className="corsi-keymap__cell" key={k.numpad}>
                  {k.numpad} · {k.letter}
                </span>
              ))}
            </div>
            <p className="corsi-keymap__note">{C.intro.keyMapNote}</p>
          </div>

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
            {phase === 'practice' ? C.run.practiceHeading : C.run.mainHeading}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{C.run.method}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div
            className="rt-arena corsi-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 블록은 스크린리더에 노출하지 않는다 — 켜지는 위치를 소리로 알려 주면 측정이 바뀐다 */}
            <div className="corsi-grid" ref={gridRef} aria-hidden="true">
              {BLOCK_INDEXES.map((i) => (
                <span className="corsi-block" key={i} data-block={i} data-state="off" />
              ))}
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
