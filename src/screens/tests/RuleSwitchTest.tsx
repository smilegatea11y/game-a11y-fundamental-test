import { useEffect, useRef, useState } from 'react';
import type { FormEvent, Ref } from 'react';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { RULE_SWITCH_COPY as C, TEST_COMMON_COPY as COMMON } from '../../data/testCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { CARDS, CARD_SIZE_PX, MAIN_TRIAL_TOTAL, PRACTICE_TRIALS } from '../../tests/ruleSwitch/config';
import type { Card, CardSet } from '../../tests/ruleSwitch/config';
import { createRuleSwitchRunner } from '../../tests/ruleSwitch/runner';
import type { AbortCause, RuleSwitchRunResult, RuleSwitchRunner } from '../../tests/ruleSwitch/runner';
import { buildRuleSwitchResult } from '../../tests/ruleSwitch/summary';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 안내 (예시 그림) + 건너뛰기
 * skip     — 건너뛰기 이유
 * practice — 연습 (두 규칙을 섞어 4회, 기준에 못 미치면 4회를 한 번 더).
 *            통과하면 버튼 없이 바로 main 으로, 두 번 다 못 미치면 테스트를 마친다
 * main     — 본측정 (바꾸기 전 5 → 바꾼 뒤 5 → 섞기 30, 기준에 못 미치면 그 자리에서 마친다)
 */
type Phase = 'intro' | 'skip' | 'practice' | 'main';

const ID = 'rsw';

/**
 * 그림 하나. 네 모양을 모두 그려 두고 data-shape 로 하나만 보인다 — 측정 중 그림을 바꿀 때
 * React 를 거치지 않는다. 색은 data-color 로 CSS 가 정한다.
 */
function CardView({ card, cardRef }: { card: Card; cardRef?: Ref<HTMLSpanElement> }) {
  return (
    <span className="rs-card" data-shape={card.shape} data-color={card.color} ref={cardRef}>
      <svg viewBox="0 0 100 100" width={CARD_SIZE_PX} height={CARD_SIZE_PX} aria-hidden="true" focusable="false">
        <circle className="rs-shape rs-shape--circle" cx="50" cy="50" r="42" />
        <polygon className="rs-shape rs-shape--triangle" points="50,8 94,88 6,88" />
        <polygon
          className="rs-shape rs-shape--star"
          points="50,8 61.2,38.6 93.7,39.8 68.1,59.9 77,91.2 50,73 23,91.2 31.9,59.9 6.3,39.8 38.8,38.6"
        />
        <path
          className="rs-shape rs-shape--heart"
          d="M50 90 C 22 68, 6 50, 6 32 C 6 18, 17 8, 30 8 C 40 8, 47 14, 50 22 C 53 14, 60 8, 70 8 C 83 8, 94 18, 94 32 C 94 50, 78 68, 50 90 Z"
        />
      </svg>
    </span>
  );
}

/** 아래 양쪽 기준 그림. 측정 내내 보이고, 마우스로 누르면 그 쪽이 답이다 (data-side) */
function Targets({ set }: { set: CardSet }) {
  return (
    <span className="rs-targets">
      {(['left', 'right'] as const).map((side) => (
        <span className="rs-target" data-side={side} key={side}>
          <CardView card={CARDS[set][side]} />
          <span className="rs-target__key">{C.run.targetKeys[side]}</span>
        </span>
      ))}
    </span>
  );
}

/**
 * 규칙 바꾸기 테스트 (K5, SYSTEM_SPEC 4-16). 방해 속 판단(FlankerTest)을 틀로 했다.
 *
 * 화면 흐름: 안내 → 연습(틀리면 알려 줌) → 본측정(블록마다 안내) → 다음 테스트
 *            안내에서 "할 수 없어요" → 건너뛰기 이유 → 다음 테스트
 *            측정 중 Esc·그만두기·창 전환 → 안내로 돌아가 처음부터
 *
 * 측정 중에는 React 가 화면을 다시 그리지 않는다. 그림과 문구는 runner 가 DOM 을 직접 바꾼다.
 */
export function RuleSwitchTest({
  session,
  position,
  onRunStart,
  onComplete,
  onSkip,
  showStepBack = true,
}: TestScreenProps<'ruleSwitch'>) {
  const headingRef = useScreenSetup(C.title, true);
  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  const arenaRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLParagraphElement>(null);
  const cardRef = useRef<HTMLSpanElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<RuleSwitchRunner | null>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);
  /** 연습 결과. 본측정 결과와 합쳐 저장한다 */
  const practiceRef = useRef<RuleSwitchRunResult | null>(null);

  const latest = useRef({ onComplete, onRunStart });
  latest.current = { onComplete, onRunStart };

  const running = phase === 'practice' || phase === 'main';
  const set: CardSet = phase === 'practice' ? 'practice' : 'main';

  useEffect(() => {
    if (!running) return;
    const arena = arenaRef.current;
    const stage = stageRef.current;
    const cue = cueRef.current;
    const card = cardRef.current;
    const progress = progressRef.current;
    const feedback = messageRef.current;
    if (!arena || !stage || !cue || !card || !progress || !feedback) return;

    const isPractice = phase === 'practice';
    const runner = createRuleSwitchRunner(
      { arena, stage, cue, card, progress, feedback },
      isPractice ? 'practice' : 'main',
      {
        progress: (kind, done, total) => C.run.progress(C.run.blockLabels[kind], done, total),
        intro: (kind, retry) => `${retry ? `${C.arena.retry} ` : ''}${C.arena.intro[kind]}\n${C.arena.ready}`,
        cue: C.arena.cue,
        correct: C.arena.correct,
        error: (dimension, answer) => C.arena.error(C.arena.cue[dimension], C.arena.sideNames[answer]),
        miss: C.arena.miss,
        early: C.arena.early,
        end: C.arena.end,
      },
      {
        onAbort: (cause) => {
          practiceRef.current = null;
          setStopped(cause);
          setPhase('intro');
        },
        onFinish: (result) => {
          if (isPractice) {
            practiceRef.current = result;
            if (result.stoppedAt === null) {
              latest.current.onRunStart();
              setPhase('main');
              return;
            }
            // 연습 기준에 못 미쳤다. 원문처럼 여기서 마친다
            latest.current.onComplete(buildRuleSwitchResult(result, null));
            return;
          }
          const practice = practiceRef.current;
          if (practice) latest.current.onComplete(buildRuleSwitchResult(practice, result));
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

          <figure className="rs-legend">
            {/* 그림 판은 측정 영역과 같은 근검정 고정색. 그림 설명은 아래 글로 함께 둔다 */}
            <span className="rs-legend__plate" aria-hidden="true">
              <span className="rs-legend__card">
                <CardView card={CARDS.main.a} />
              </span>
              <Targets set="main" />
            </span>
            <figcaption className="rs-legend__text">
              <span className="rs-legend__title">{C.intro.exampleTitle}</span>
              <span>{C.intro.exampleCard}</span>
              <span>{C.intro.exampleTargets}</span>
              <ul className="rs-legend__answers">
                {C.intro.exampleAnswers.map((answer) => (
                  <li key={answer}>{answer}</li>
                ))}
              </ul>
            </figcaption>
          </figure>

          <p className="test-counts">{C.intro.counts(PRACTICE_TRIALS, MAIN_TRIAL_TOTAL)}</p>

          <p className="test-how">{C.intro.method}</p>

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
            className="rt-arena rs-arena"
            ref={arenaRef}
            role="application"
            aria-label={C.run.arenaLabel}
            tabIndex={-1}
          >
            <p className="rt-message" role="status" ref={messageRef} />
            {/* 자극은 스크린리더에 노출하지 않는다 — 시각 자극을 소리로 알려 주면 측정이 바뀐다 */}
            <div className="rs-stage" ref={stageRef} data-state="blank" aria-hidden="true">
              <p className="rs-cue" ref={cueRef} />
              <span className="rs-center">
                <CardView card={CARDS[set].a} cardRef={cardRef} />
              </span>
              {/* key: 연습 → 본측정에서 기준 그림이 바뀐다 */}
              <Targets key={set} set={set} />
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
