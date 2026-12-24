import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ErrorSummary } from '../../components/a11y/ErrorSummary';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import {
  AUDIO_SETUP_COPY,
  EFFECT_LABELS,
  HEARING_COPY as C,
  HEARING_RUN_COPY as RUN,
  SOUND_REACTION_COPY as SRT,
  TEST_COMMON_COPY as COMMON,
} from '../../data/testCopy';
import type { SessionLogType } from '../../lib/sessionStore';
import { stepProgress } from '../../lib/sessionStore';
import { useErrorFocus } from '../../lib/useErrorFocus';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { audioEnvironment, EFFECT_SOUNDS, SOUND_TYPES, unlockAudio } from '../../tests/audio';
import { createChoiceRunner } from '../../tests/hearing/choiceRunner';
import type { ChoiceRunnerResult } from '../../tests/hearing/choiceRunner';
import {
  buildDirectionResult,
  createDirectionSource,
  DIRECTION_PRACTICE_TRIALS,
  DIRECTION_STAIRCASE,
  DIRECTION_TIMING,
  keyToEar,
  mouseToEar,
} from '../../tests/hearing/direction';
import type { DirectionMeta } from '../../tests/hearing/direction';
import {
  buildEffectIdResult,
  buildEffectInNoiseResult,
  createEffectIdSource,
  createEffectInNoiseSource,
  EFFECT_ID_PRACTICE,
  EFFECT_ID_TRIALS,
  EFFECT_NOISE_PRACTICE,
  EFFECT_STAIRCASE,
  EFFECT_TIMING,
  keyToEffect,
  mouseToEffect,
} from '../../tests/hearing/effect';
import type { EffectMeta } from '../../tests/hearing/effect';
import { randomBetween } from '../../tests/hearing/input';
import { buildQuietToneResult, createToneRunner, TONE_FREQUENCIES_HZ } from '../../tests/hearing/tones';
import type { ToneRunnerResult } from '../../tests/hearing/tones';
import { HEARING_PART_SECONDS, HEARING_PARTS, HEARING_PROTOCOL } from '../../tests/hearing/config';
import {
  SOUND_MAIN_CONFIG,
  SOUND_PRACTICE_CONFIG,
  SOUND_REACTION_PROTOCOL,
  soundSequence,
} from '../../tests/soundReaction/config';
import { createSoundReactionRunner } from '../../tests/soundReaction/runner';
import type { AbortCause, SoundRunnerResult } from '../../tests/soundReaction/runner';
import { mean, median, roundOrNull, sampleSd } from '../../tests/stats';
import type {
  EffectSound,
  Ear,
  HearingPartDataMap,
  HearingPartId,
  HearingPartRecord,
  HearingParts,
  HearingProgress,
  HearingResult,
  SkipReason,
  SoundReactionResult,
  SoundReactionTrial,
} from '../../types/tests';
import { AudioPreviewToggle, AudioSetupPanel, validateAudioSetup } from './AudioSetupPanel';
import type { AudioSetupDraft } from './AudioSetupPanel';
import { SkipPanel } from './common';
import type { TestScreenProps } from './common';
import '../../tests/stimulus.css';
import './tests.css';

/**
 * intro    — 처음: 안내 + 소리 크기 맞추기 + 듣는 방법 / 이어서: 소리 다시 들어 보기만
 * skip     — 청각 테스트 전체 건너뛰기 이유
 * card     — 부분 안내 카드 ("2 / 4 · 소리 방향"). 측정 영역 자리에 뜬다
 * practice — 그 부분의 연습. 끝나면 버튼 없이 바로 main
 * main     — 그 부분의 본측정. 끝나면 저장하고 다음 부분 card 로
 */
type Phase = 'intro' | 'skip' | 'card' | 'practice' | 'main';

const ID = 'hear';

const nowIso = () => new Date().toISOString();

/* ── H1 소리 반응속도 결과 ─────────────────────────────────────────────────── */

const hitTimes = (trials: readonly SoundReactionTrial[]) =>
  trials.flatMap((t) => (t.outcome === 'hit' && t.rtMs !== null ? [t.rtMs] : []));

function buildReactionData(run: SoundRunnerResult, ctx: AudioContext): SoundReactionResult {
  const hits = hitTimes(run.trials);
  return {
    protocol: SOUND_REACTION_PROTOCOL,
    trials: run.trials,
    summary: {
      hitCount: hits.length,
      missCount: run.trials.filter((t) => t.outcome === 'miss').length,
      invalidCount: run.trials.filter((t) => t.outcome === 'invalid').length,
      falseStartCount: run.trials.reduce((sum, t) => sum + t.falseStarts, 0),
      medianMs: roundOrNull(median(hits)),
      meanMs: roundOrNull(mean(hits)),
      sdMs: roundOrNull(sampleSd(hits)),
      minMs: hits.length > 0 ? Math.min(...hits) : null,
      maxMs: hits.length > 0 ? Math.max(...hits) : null,
    },
    bySound: SOUND_TYPES.map((sound) => {
      const ofType = run.trials.filter((t) => t.sound === sound);
      const typeHits = hitTimes(ofType);
      return {
        sound,
        trialCount: ofType.length,
        hitCount: typeHits.length,
        missCount: ofType.filter((t) => t.outcome === 'miss').length,
        medianMs: roundOrNull(median(typeHits)),
      };
    }),
    audio: audioEnvironment(ctx),
    environment: {
      frameIntervalMs: run.frameIntervalMs,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/* ── 시리즈 ────────────────────────────────────────────────────────────────── */

function buildResult(progress: HearingProgress): HearingResult {
  return {
    protocol: HEARING_PROTOCOL,
    audioSetup: progress.audioSetup,
    parts: progress.parts,
    environment: {
      frameIntervalMs: null,
      devicePixelRatio: window.devicePixelRatio,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    },
  };
}

/**
 * 진행할 부분. 개발 서버에서만 `?sandbox=hearing&part=effectId,effectInNoise` 처럼
 * 일부만 골라 열 수 있다. 쉼표로 여럿을 주면 시리즈 순서대로 잇는다
 * (import.meta.env.DEV 는 배포 빌드에서 false 라 이 분기는 빠진다).
 */
function partPlan(): readonly HearingPartId[] {
  if (import.meta.env.DEV) {
    const picked = new URLSearchParams(window.location.search).get('part')?.split(',') ?? [];
    const found = HEARING_PARTS.filter((p) => picked.includes(p));
    if (found.length > 0) return found;
  }
  return HEARING_PARTS;
}
const PLAN = partPlan();

const firstPendingPart = (parts: HearingParts | undefined): HearingPartId | null =>
  PLAN.find((p) => parts?.[p] === undefined) ?? null;

const withPart = (progress: HearingProgress, part: HearingPartId, record: HearingPartRecord): HearingProgress => ({
  ...progress,
  parts: { ...progress.parts, [part]: record },
});

/** 부분 안내 카드의 횟수 문구 */
const PART_COUNTS: Record<HearingPartId, string> = {
  reaction: C.parts.reaction.counts(SOUND_PRACTICE_CONFIG.trials, SOUND_MAIN_CONFIG.trials),
  direction: C.parts.direction.counts(DIRECTION_PRACTICE_TRIALS, DIRECTION_STAIRCASE.maxTrials),
  effectId: C.parts.effectId.counts(EFFECT_ID_PRACTICE, EFFECT_ID_TRIALS),
  effectInNoise: C.parts.effectInNoise.counts(EFFECT_NOISE_PRACTICE, EFFECT_STAIRCASE.maxTrials),
  quietTone: C.parts.quietTone.counts(TONE_FREQUENCIES_HZ.length),
};

/** 측정 중 위 막대의 한 줄 안내 */
const RUN_METHOD: Record<HearingPartId, string> = {
  reaction: SRT.run.method,
  direction: RUN.direction.method,
  effectId: RUN.effect.method,
  effectInNoise: RUN.effect.method,
  quietTone: RUN.tone.method,
};

interface PartRunner {
  start: () => void;
  abort: () => void;
  destroy: () => void;
}

/** 고른 답 표시 ("이걸 골랐다"). 맞고 틀림은 보여주지 않는다 */
const markChosen = (arena: HTMLElement) => (answer: string | null) => {
  arena.querySelectorAll<HTMLElement>('[data-answer]').forEach((box) => {
    if (box.dataset.answer === answer) box.dataset.state = 'chosen';
    else delete box.dataset.state;
  });
};

const TOTAL_MINUTES = Math.max(
  1,
  Math.round(PLAN.reduce((sum, p) => sum + HEARING_PART_SECONDS[p], 0) / 60),
);

/**
 * 청각 테스트 (SYSTEM_SPEC 4-7). H1~H4 를 끊지 않고 이어서 한다.
 *
 * - 소리 크기 맞추기·듣는 방법은 맨 처음 한 번만. 이후 모든 소리는 그 크기를 0 dB 로 둔다
 * - 부분 하나가 끝날 때마다 저장한다 (TestsState.progress.hearing). 새로고침하면
 *   다음 부분부터 이어지고, 소리 크기는 다시 맞추지 않는다
 * - Esc·창 벗어남은 지금 부분만 그만둔다 — 그 부분 안내 카드로 돌아가 연습부터 다시
 * - 부분 사이 안내는 화면을 바꾸지 않고 측정 영역 자리에 카드로 띄운다
 */
export function HearingTest({ session, position, onComplete, onSkip, showStepBack = true }: TestScreenProps<'hearing'>) {
  const headingRef = useScreenSetup(C.title, true);
  const progress = session.draft?.tests.progress.hearing ?? null;
  const currentPart = firstPendingPart(progress?.parts);

  const [phase, setPhase] = useState<Phase>('intro');
  const [stopped, setStopped] = useState<AbortCause | null>(null);
  const [noAudio, setNoAudio] = useState(false);

  const [setup, setSetup] = useState<AudioSetupDraft>({ method: null });
  const [attempted, setAttempted] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const errors = attempted ? validateAudioSetup(ID, setup) : [];
  useErrorFocus(failedCount, errors, summaryRef);

  const cardHeadingRef = useRef<HTMLHeadingElement>(null);
  const stopNoticeRef = useRef<HTMLDivElement>(null);
  const skipOpenRef = useRef<HTMLButtonElement>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLParagraphElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const runnerRef = useRef<PartRunner | null>(null);
  /** 연습 결과. 본측정 결과와 함께 저장한다 (H2·H3·H4) */
  const practiceRef = useRef<unknown>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  // 측정 엔진 콜백은 시작 시점에 만들어진다. 끝날 때는 최신 세션·진행을 읽어야 한다.
  const latest = useRef({ session, progress, onComplete });
  latest.current = { session, progress, onComplete };

  const saveProgress = (next: HearingProgress, type: SessionLogType, detail: string) => {
    const { session: s } = latest.current;
    const tests = s.draft?.tests;
    if (!tests) return;
    s.save({ tests: { ...tests, progress: { ...tests.progress, hearing: next } } }, { type, step: 'tests', detail });
  };

  /** 부분 하나를 끝냈다(또는 건너뛰었다). 남은 부분이 없으면 시리즈 결과를 넘긴다 */
  const finishPart = (part: HearingPartId, record: HearingPartRecord) => {
    const current = latest.current.progress;
    if (current === null) return;
    const next = withPart(current, part, record);
    if (firstPendingPart(next.parts) === null) {
      latest.current.onComplete(buildResult(next));
      return;
    }
    const name = C.parts[part].name;
    saveProgress(
      next,
      record.status === 'completed' ? 'test-completed' : 'test-skipped',
      `청각 · ${name} ${record.status === 'completed' ? '완료' : '건너뜀'}`,
    );
    setStopped(null);
    setPhase('card');
  };

  const running = phase === 'practice' || phase === 'main';

  /* ── 측정 ──────────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!running || currentPart === null) return;
    const arena = arenaRef.current;
    const progressEl = progressRef.current;
    const feedback = messageRef.current;
    const ctx = ctxRef.current;
    if (!arena || !progressEl || !feedback || !ctx) return;

    const part = currentPart;
    const isPractice = phase === 'practice';
    const els = { arena, progress: progressEl, feedback };
    const opening = isPractice ? RUN.opening.practice : RUN.opening.main;
    if (isPractice) practiceRef.current = null;

    const onAbort = (cause: AbortCause) => {
      setStopped(cause);
      setPhase('card');
    };
    /** 연습이 끝나면 본측정 시작 횟수를 올리고 버튼 없이 바로 본측정 */
    const practiceDone = (result: unknown) => {
      practiceRef.current = result;
      const current = latest.current.progress;
      if (current === null) return;
      const count = (current.runCounts[part] ?? 0) + 1;
      saveProgress(
        { ...current, runCounts: { ...current.runCounts, [part]: count } },
        'test-started',
        `청각 · ${C.parts[part].name} 본측정 시작 (${count}번째)`,
      );
      setPhase('main');
    };
    const complete = (data: HearingPartDataMap[HearingPartId]) => {
      const current = latest.current.progress;
      if (current === null) return;
      finishPart(part, {
        status: 'completed',
        finishedAt: nowIso(),
        runCount: Math.max(current.runCounts[part] ?? 0, 1),
        data,
      });
    };

    let runner: PartRunner;
    if (part === 'reaction') {
      const label = isPractice ? SRT.run.practiceHeading : SRT.run.mainHeading;
      runner = createSoundReactionRunner(
        ctx,
        els,
        isPractice ? SOUND_PRACTICE_CONFIG : SOUND_MAIN_CONFIG,
        // 시작할 때마다 새 순서 — 그만뒀다 다시 하면 순서도 바뀐다
        soundSequence(isPractice),
        {
          progress: (done, total) => SRT.run.progress(label, done, total),
          opening,
          falseStart: SRT.arena.falseStart,
          tooManyFalseStarts: SRT.arena.tooManyFalseStarts,
          miss: SRT.arena.miss,
        },
        {
          onAbort,
          onFinish: (result) => (isPractice ? practiceDone(result) : complete(buildReactionData(result, ctx))),
        },
      );
    } else if (part === 'direction') {
      const source = createDirectionSource(ctx, isPractice);
      runner = createChoiceRunner<Ear, DirectionMeta>(
        els,
        source,
        {
          keyToAnswer: keyToEar,
          mouseToAnswer: mouseToEar,
          delayMs: () => randomBetween(DIRECTION_TIMING.delayMinMs, DIRECTION_TIMING.delayMaxMs),
          afterAnswerMs: isPractice ? DIRECTION_TIMING.practiceAfterAnswerMs : DIRECTION_TIMING.afterAnswerMs,
          showChosen: markChosen(arena),
          practiceFeedback: isPractice ? RUN.direction.was : null,
          openingMs: DIRECTION_TIMING.openingMs,
          responseTimeoutMs: DIRECTION_TIMING.responseTimeoutMs,
          noResponseMessage: RUN.noResponse,
        },
        {
          opening,
          progress: (done) =>
            isPractice
              ? RUN.progressPractice(done, DIRECTION_PRACTICE_TRIALS)
              : RUN.progressMax(done, DIRECTION_STAIRCASE.maxTrials),
        },
        {
          onAbort,
          onFinish: (result) =>
            isPractice
              ? practiceDone(result)
              : complete(
                  buildDirectionResult(
                    practiceRef.current as ChoiceRunnerResult<Ear, DirectionMeta> | null,
                    result,
                    source.summary(),
                    ctx,
                  ),
                ),
        },
      );
    } else if (part === 'effectId' || part === 'effectInNoise') {
      const inNoise = part === 'effectInNoise';
      const noiseSource = inNoise ? createEffectInNoiseSource(ctx, isPractice) : null;
      const source = noiseSource ?? createEffectIdSource(ctx, isPractice);
      const practiceTotal = inNoise ? EFFECT_NOISE_PRACTICE : EFFECT_ID_PRACTICE;
      runner = createChoiceRunner<EffectSound, EffectMeta>(
        els,
        source,
        {
          keyToAnswer: keyToEffect,
          mouseToAnswer: mouseToEffect,
          delayMs: () =>
            inNoise
              ? randomBetween(EFFECT_TIMING.noiseDelayMinMs, EFFECT_TIMING.noiseDelayMaxMs)
              : randomBetween(EFFECT_TIMING.quietDelayMinMs, EFFECT_TIMING.quietDelayMaxMs),
          afterAnswerMs: isPractice ? EFFECT_TIMING.practiceAfterAnswerMs : EFFECT_TIMING.afterAnswerMs,
          showChosen: markChosen(arena),
          practiceFeedback: isPractice ? (target) => RUN.effect.was(EFFECT_LABELS[target].label) : null,
          openingMs: EFFECT_TIMING.openingMs,
          responseTimeoutMs: EFFECT_TIMING.responseTimeoutMs,
          noResponseMessage: RUN.noResponse,
        },
        {
          opening,
          progress: (done) =>
            isPractice
              ? RUN.progressPractice(done, practiceTotal)
              : inNoise
                ? RUN.progressMax(done, EFFECT_STAIRCASE.maxTrials)
                : RUN.progressFixed(done, EFFECT_ID_TRIALS),
        },
        {
          onAbort,
          onFinish: (result) => {
            if (isPractice) {
              practiceDone(result);
              return;
            }
            const practice = practiceRef.current as ChoiceRunnerResult<EffectSound, EffectMeta> | null;
            complete(
              noiseSource
                ? buildEffectInNoiseResult(practice, result, noiseSource.summary(), ctx)
                : buildEffectIdResult(practice, result, ctx),
            );
          },
        },
      );
    } else {
      runner = createToneRunner(
        ctx,
        els,
        isPractice,
        {
          opening,
          practiceMiss: RUN.tone.practiceMiss,
          progressPractice: RUN.progressPractice,
          progressMain: RUN.tone.progressMain,
        },
        {
          onAbort,
          onFinish: (result) =>
            isPractice
              ? practiceDone(result)
              : complete(buildQuietToneResult(practiceRef.current as ToneRunnerResult | null, result, ctx)),
        },
      );
    }

    runnerRef.current = runner;
    arena.focus();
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
      // 그만뒀으면 알림으로, 아니면 부분 제목으로. 시작 버튼으로 바로 보내지 않는다 —
      // 마지막 회차에 누른 스페이스바가 떼어지는 순간 버튼이 눌릴 수 있다.
      if (stopped !== null) stopNoticeRef.current?.focus();
      else cardHeadingRef.current?.focus();
    } else if (phase === 'intro' && returnToIntro.current) {
      skipOpenRef.current?.focus();
      returnToIntro.current = false;
    }
  }, [phase, stopped, currentPart]);

  /* ── 조작 ──────────────────────────────────────────────────────────────── */

  /** 버튼 처리 안에서 깨워야 소리가 난다 (자동재생 제한) */
  const wakeAudio = (): boolean => {
    const ctx = unlockAudio();
    if (!ctx) {
      setNoAudio(true);
      return false;
    }
    ctxRef.current = ctx;
    return true;
  };

  const handleFirstStart = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    if (validateAudioSetup(ID, setup).length > 0 || setup.method === null) {
      setFailedCount((n) => n + 1);
      return;
    }
    if (!wakeAudio()) return;
    saveProgress(
      { audioSetup: { method: setup.method }, parts: {}, runCounts: {} },
      'section-saved',
      '청각 · 듣는 방법 저장',
    );
    setPhase('card');
  };

  const handleResume = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!wakeAudio()) return;
    setPhase('card');
  };

  const handleStartPart = () => {
    if (!wakeAudio()) return;
    setStopped(null);
    setPhase('practice');
  };

  const handleSkipPart = () => {
    if (currentPart === null || progress === null) return;
    finishPart(currentPart, {
      status: 'skipped',
      finishedAt: nowIso(),
      runCount: progress.runCounts[currentPart] ?? 0,
    });
  };

  /** 청각 테스트 전체 건너뛰기. 이미 끝낸 부분이 있으면 그것은 살리고 남은 부분만 건너뜀으로 */
  const handleSkipAll = (reason: SkipReason) => {
    const done = progress !== null && PLAN.some((p) => progress.parts[p] !== undefined);
    if (!done || progress === null) {
      onSkip(reason);
      return;
    }
    const rest = PLAN.filter((p) => progress.parts[p] === undefined);
    const filled = rest.reduce<HearingProgress>(
      (acc, p) =>
        withPart(acc, p, { status: 'skipped', finishedAt: nowIso(), runCount: acc.runCounts[p] ?? 0, skipReason: reason }),
      progress,
    );
    onComplete(buildResult(filled));
  };

  const { current: stepNo } = stepProgress('tests');
  const partIndex = currentPart === null ? PLAN.length : PLAN.indexOf(currentPart) + 1;

  const noAudioNotice = noAudio && (
    <p className="field__error">
      <span aria-hidden="true">⚠ </span>
      {AUDIO_SETUP_COPY.noAudio}
    </p>
  );

  const introActions = (submitLabel: string) => (
    <>
      <p className="notice test-esc">
        <span aria-hidden="true">ⓘ </span>
        {C.intro.escNotice}
      </p>
      {noAudioNotice}
      <div className="actions">
        <button type="submit" className="btn btn--primary">
          {submitLabel}
        </button>
        <button type="button" className="btn btn--secondary" ref={skipOpenRef} onClick={() => setPhase('skip')}>
          {COMMON.skipOpen}
        </button>
      </div>
      {showStepBack && <StepBackButton session={session} to="device" />}
    </>
  );

  return (
    <main className="page" id="main">
      <p className="page__step">{COMMON.stepLine(stepNo, position.index, position.total)}</p>

      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.title}
      </h1>

      {!running && <ThemeToggle />}

      <SaveStatus state={session.saveState} error={session.saveError} />

      {phase === 'intro' && progress === null && (
        <form onSubmit={handleFirstStart} noValidate>
          <ErrorSummary
            ref={summaryRef}
            errors={errors}
            title={AUDIO_SETUP_COPY.errorTitle}
            headingId={`${ID}-error-heading`}
          />
          <p className="test-lead">{C.intro.lead}</p>
          <p className="test-counts">{C.intro.counts(PLAN.length, TOTAL_MINUTES)}</p>
          <AudioSetupPanel idPrefix={ID} draft={setup} onChange={setSetup} errors={errors} />
          {introActions(C.intro.start)}
        </form>
      )}

      {phase === 'intro' && progress !== null && (
        <form onSubmit={handleResume} noValidate>
          <p className="test-lead">{C.intro.resumeLead}</p>
          <p className="test-counts">{C.part.heading(partIndex, PLAN.length, currentPart ? C.parts[currentPart].name : '')}</p>
          <AudioPreviewToggle />
          {introActions(C.intro.resume)}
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
          <p className="test-counts">{PART_COUNTS[currentPart]}</p>
          {noAudioNotice}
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
          <h2 className="visually-hidden" id={`${ID}-run-heading`}>
            {C.parts[currentPart].name} · {phase === 'practice' ? SRT.run.practiceHeading : SRT.run.mainHeading}
          </h2>

          <div className="test-run__bar">
            <p className="test-method">{RUN_METHOD[currentPart]}</p>
            <p className="test-progress" ref={progressRef} />
          </div>

          {/* 측정 중 화면은 바뀌지 않는다 — 신호는 소리뿐. 문구는 회차 사이에만 나온다 */}
          {(currentPart === 'reaction' || currentPart === 'quietTone') && (
            <div
              className="rt-arena"
              ref={arenaRef}
              role="application"
              aria-label={currentPart === 'reaction' ? SRT.run.arenaLabel : RUN.tone.arenaLabel}
              tabIndex={-1}
            >
              <p className="rt-message" role="status" ref={messageRef} />
            </div>
          )}

          {currentPart === 'direction' && (
            <div
              className="hd-arena"
              ref={arenaRef}
              role="application"
              aria-label={RUN.direction.arenaLabel}
              tabIndex={-1}
            >
              <p className="rt-message" role="status" ref={messageRef} />
              <div className="hd-side" data-answer="left" aria-hidden="true">
                {RUN.direction.left}
              </div>
              <div className="hd-side" data-answer="right" aria-hidden="true">
                {RUN.direction.right}
              </div>
            </div>
          )}

          {(currentPart === 'effectId' || currentPart === 'effectInNoise') && (
            <div className="he-arena" ref={arenaRef} role="application" aria-label={RUN.effect.arenaLabel} tabIndex={-1}>
              <p className="rt-message" role="status" ref={messageRef} />
              <div className="he-choices" aria-hidden="true">
                {EFFECT_SOUNDS.map((sound) => (
                  <div className="he-choice" data-answer={sound} key={sound}>
                    <span className="he-key">{EFFECT_LABELS[sound].key}</span>
                    <span className="he-symbol">{EFFECT_LABELS[sound].symbol}</span>
                    <span className="he-label">{EFFECT_LABELS[sound].label}</span>
                  </div>
                ))}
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
