import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { TOKEN_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { TOKEN_ITEMS, TOKEN_PRACTICE, TOKENS } from '../../data/tokenItems';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { createTokenRunner } from '../../tests/token/runner';
import type { AbortCause, TokenRunner } from '../../tests/token/runner';
import { buildTokenResult } from '../../tests/token/summary';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 2문항 (맞았는지 알려 준다). 끝나면 바로 main — main 의 첫 카드가 "측정 시작"이다
 * main     — 1~6부분. 부분이 바뀔 때마다 안내 카드
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'tok';

/**
 * 지시 따르기 테스트 (K8, SYSTEM_SPEC 4-20). 자막 읽기(SubtitleTest)를 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습 → 본측정 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 */
export function TokenTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'token'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  const arenaRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const cardButtonRef = useRef<HTMLSpanElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<TokenRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const text = textRef.current;
    const message = messageRef.current;
    const cardButton = cardButtonRef.current;
    const board = boardRef.current;
    const progress = progressRef.current;
    if (!arena || !text || !message || !cardButton || !board || !progress) return;
    const tokens = Array.from(board.querySelectorAll<HTMLElement>('[data-token]'));

    const isPractice = phase === 'practice';
    const runner = createTokenRunner(
      { arena, message, text, cardButton, board, tokens, progress },
      isPractice,
      {
        progress: (practice, current, total) =>
          C.run.progress(practice ? C.run.practiceLabel : C.run.mainLabel, current, total),
        intro: (part, total) => C.arena.intro(part, total),
        retry: C.arena.retry,
        correct: C.arena.correct,
        practiceMoveOn: C.arena.practiceMoveOn,
        buttons: C.arena.buttons,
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
          latest.current.onComplete(buildTokenResult(result.trials, result.discontinued, result.frameIntervalMs));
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
          <p className="test-counts">{C.intro.counts(TOKEN_PRACTICE.length, TOKEN_ITEMS.length)}</p>
          <ol className="test-how tok-steps">
            {C.intro.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <p className="test-subnote">{C.intro.tokens}</p>
          <p className="test-subnote">{C.intro.keyboard}</p>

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
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* role="application": 스크린리더의 탐색 모드가 키 입력을 가로채지 않게 한다 */}
          <div className="tok-arena" ref={arenaRef} data-step="blank" role="application" aria-label={C.run.arenaLabel} tabIndex={-1}>
            {/* 카드: 영역 한가운데 문구 하나 + 버튼 하나. 안내(card) 또는 지시(reading) — 엔진이 채운다 */}
            <div className="tok-card">
              <p className="tok-message" role="status" ref={messageRef} />
              {/* 지시 글은 측정 자극이다 */}
              <p className="tok-text" ref={textRef} aria-hidden="true" />
              <span className="tok-action__box" data-action="card" ref={cardButtonRef} aria-hidden="true" />
            </div>
            {/* 누르는 단계: 위 띠에 안내 (지시는 다시 보여 주지 않는다) */}
            <div className="tok-band" aria-hidden="true">
              <p className="tok-hint">{C.arena.actHint}</p>
            </div>
            <div className="tok-board" ref={boardRef} data-state="hidden" aria-hidden="true">
              {TOKENS.map((t) => (
                <span
                  key={t.id}
                  className="tok-token"
                  data-token={t.id}
                  data-shape={t.shape}
                  data-size={t.size}
                  data-color={t.color}
                  data-hidden="true"
                  data-selected="false"
                  data-cursor="false"
                  style={{ gridRow: t.row + 1, gridColumn: t.col + 1 }}
                />
              ))}
            </div>
            {/* 누르는 단계: 판 아래 "다 했어요" */}
            <div className="tok-finish" aria-hidden="true">
              <span className="tok-action__box" data-action="finish">
                {C.arena.finish}
              </span>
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
