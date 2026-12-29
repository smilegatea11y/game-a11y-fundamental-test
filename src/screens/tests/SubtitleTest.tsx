import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { SUBTITLE_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { setForAttempt, TOTAL_ITEMS } from '../../tests/subtitle/config';
import type { SubtitleList } from '../../tests/subtitle/config';
import { createSubtitleRunner } from '../../tests/subtitle/runner';
import type { AbortCause, SubtitleRunner } from '../../tests/subtitle/runner';
import { buildSubtitleResult } from '../../tests/subtitle/summary';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 한 문항 (정답을 알려 준다). 끝나면 버튼 없이 바로 main 으로
 * main     — 1부 낱말 8 → 2부 문장 8. 부분마다 안내 문구
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'sub';

const POSITIONS = [1, 2, 3, 4] as const;

/**
 * 자막 읽기 테스트 (K6, SYSTEM_SPEC 4-19). 규칙 바꾸기(RuleSwitchTest)를 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습 → 본측정 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터 (묶음도 새로 정한다)
 */
export function SubtitleTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'subtitle'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const arenaRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);
  const optionsRef = useRef<HTMLUListElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<SubtitleRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  /*
   * 문항 세트: 본측정을 몇 번째 시작하는지로 고른다 (그만두고 다시 하면 다른 세트).
   * 본 흐름에서는 저장된 시작 횟수가 새로고침 뒤에도 남는다. 개발용 단독 화면은 그 값을 저장하지
   * 않으므로 이 화면 안에서 센 횟수를 함께 본다 (본 흐름에서는 저장된 값이 늘 같거나 크다)
   */
  const localStarts = useRef(0);
  const savedStarts = session.draft?.tests.runCounts.subtitle ?? 0;
  const startsRef = useRef(savedStarts);
  startsRef.current = Math.max(savedStarts, localStarts.current);
  /** 연습을 시작할 때 고른 세트. 본측정도 같은 세트로 한다 */
  const setRef = useRef(setForAttempt(0));

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const stage = stageRef.current;
    const text = textRef.current;
    const question = questionRef.current;
    const optionList = optionsRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !stage || !text || !question || !optionList || !progress || !feedback) return;
    const options = Array.from(optionList.querySelectorAll<HTMLElement>('[data-position]'));

    const isPractice = phase === 'practice';
    if (isPractice) setRef.current = setForAttempt(startsRef.current);
    const set = setRef.current;
    // 글마다 어느 판을 보여 줄지 — 본측정을 시작할 때마다 새로 정한다
    const list: SubtitleList = Math.random() < 0.5 ? 'A' : 'B';
    const runner = createSubtitleRunner(
      { arena, stage, text, question, options, progress, feedback },
      isPractice ? { kind: 'practice', set } : { kind: 'main', set, list },
      {
        progress: (part, done, total) => C.run.progress(C.run.labels[part], done, total),
        intro: (part) => C.arena.intro[part],
        unsure: C.arena.unsure,
        correct: C.arena.correct,
        answer: C.arena.answer,
      },
      {
        onAbort: (cause) => {
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (isPractice) {
            localStarts.current += 1;
            latest.current.onRunStart();
            setPhase('main');
            return;
          }
          latest.current.onComplete(buildSubtitleResult(set.id, list, result.trials, result.frameIntervalMs));
        },
      },
    );
    runnerRef.current = runner;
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
          <p className="test-counts">{C.intro.counts(TOTAL_ITEMS)}</p>
          <p className="test-how">{C.intro.method}</p>
          <p className="test-subnote">{C.intro.unsureNote}</p>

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
            className="sub-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="sub-message" role="status" ref={messageRef} />
            {/* 글·질문은 측정 자극이다. 엔진이 직접 채우고 바꾼다 */}
            <div className="sub-stage" ref={stageRef} data-state="blank" aria-hidden="true">
              <div className="sub-reading">
                <p className="sub-text" ref={textRef} />
                <span className="sub-done" data-action="done">
                  {C.arena.done}
                </span>
              </div>
              <div className="sub-asking">
                <p className="sub-question" ref={questionRef} />
                <ul className="sub-options" ref={optionsRef}>
                  {POSITIONS.map((p) => (
                    <li className="sub-option" data-position={p} key={p}>
                      <span className="sub-option__key">{p}</span>
                      <span data-label />
                    </li>
                  ))}
                </ul>
              </div>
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
