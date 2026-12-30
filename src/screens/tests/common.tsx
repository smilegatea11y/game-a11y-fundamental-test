import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode, RefObject } from 'react';
import { ErrorSummary } from '../../components/a11y/ErrorSummary';
import { OptionGroup } from '../../components/ui/OptionGroup';
import { SKIP_REASON_OPTIONS, TEST_COMMON_COPY as C } from '../../data/testCopy';
import { useErrorFocus } from '../../lib/useErrorFocus';
import type { useSession } from '../../state/useSession';
import type { DisabilityInfo } from '../../types/disability';
import type { SkipReason, TestDataMap, TestId } from '../../types/tests';

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  모든 테스트 화면이 같이 쓰는 부품
 * ─────────────────────────────────────────────────────────────────────────────
 *  테스트는 계속 늘어나고 전부 같은 흐름(안내 → 연습 → 본측정)을 따른다.
 *  건너뛰기 화면을 테스트마다 새로 만들면 문구와 포커스 처리가
 *  어긋난다. 여기서 한 번만 만든다.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/** TestsScreen 이 각 테스트 화면에 넘기는 값 */
export interface TestScreenProps<K extends TestId> {
  session: ReturnType<typeof useSession>;
  /** 이 참여자의 테스트 목록에서 몇 번째인지 (1부터) */
  position: { index: number; total: number };
  /** 본측정을 시작할 때. 중간에 끊겼다가 다시 한 횟수를 남기는 데 쓴다. */
  onRunStart: () => void;
  onComplete: (data: TestDataMap[K]) => void;
  onSkip: (reason: SkipReason) => void;
  /**
   * "이전 단계로" 버튼을 보일지. 단독 테스트 화면(개발용, src/sandbox)에서는
   * 되돌아갈 단계가 없으므로 끈다.
   */
  showStepBack?: boolean;
}

/** 빛·점멸 자극에 민감하다고 알려준 참여자인지. 안내 문구를 덧붙이는 데만 쓴다. */
const LIGHT_SENSITIVE_ASPECTS = ['flashing', 'pattern', 'unknownTrigger', 'sensoryOverload', 'glare'];

export function isLightSensitive(info: DisabilityInfo | null | undefined): boolean {
  if (!info) return false;
  if (info.types.includes('epilepsy')) return true;
  if (info.affectedAreas.includes('epilepsyAspects')) return true;
  return Object.values(info.aspectsByGroup).some((codes) =>
    (codes ?? []).some((code) => LIGHT_SENSITIVE_ASPECTS.includes(code)),
  );
}

/* ── 건너뛰기 ──────────────────────────────────────────────────────────────── */

interface SkipPanelProps {
  idPrefix: string;
  testTitle: string;
  onConfirm: (reason: SkipReason) => void;
  onCancel: () => void;
}

export function SkipPanel({ idPrefix, testTitle, onConfirm, onCancel }: SkipPanelProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [reason, setReason] = useState<SkipReason | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const groupId = `${idPrefix}-skip-reason`;

  const errors =
    attempted && reason === null
      ? [{ key: 'skipReason', targetId: `${groupId}-${SKIP_REASON_OPTIONS[0].value}`, message: C.skip.missing }]
      : [];

  // 화면이 바뀌었음을 알리기 위해 패널 제목으로 포커스를 옮긴다.
  useEffect(() => headingRef.current?.focus(), []);
  useErrorFocus(failedCount, errors, summaryRef);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAttempted(true);
    if (reason === null) {
      setFailedCount((n) => n + 1);
      return;
    }
    onConfirm(reason);
  };

  return (
    <section className="section" aria-labelledby={`${idPrefix}-skip-heading`}>
      <h2 className="section__heading" id={`${idPrefix}-skip-heading`} ref={headingRef} tabIndex={-1}>
        {C.skip.heading}: {testTitle}
      </h2>
      <p className="section__lead">{C.skip.body}</p>
      <form onSubmit={handleSubmit} noValidate>
        <ErrorSummary
          ref={summaryRef}
          errors={errors}
          title={C.skip.errorTitle}
          headingId={`${idPrefix}-skip-error-heading`}
        />
        <OptionGroup
          type="radio"
          groupId={groupId}
          legend={C.skip.legend}
          hint={C.skip.hint}
          error={errors[0]?.message ?? null}
          options={SKIP_REASON_OPTIONS}
          selected={reason === null ? [] : [reason]}
          onToggle={(v, checked) => checked && setReason(v)}
        />
        <div className="actions">
          <button type="submit" className="btn btn--primary">
            {C.skip.confirm}
          </button>
          <button type="button" className="btn btn--secondary" onClick={onCancel}>
            {C.skip.cancel}
          </button>
        </div>
      </form>
    </section>
  );
}

/* ── 테스트 안내 화면 (공용 틀) ─────────────────────────────────────────── */

/**
 * 모든 테스트의 첫 화면. 테스트마다 다른 것과 늘 같은 것을 영역으로 나눈다 (2026-12-29).
 *
 *   위     핵심 문장 한 줄(가장 크게) + 횟수·시간 알약
 *          (빛 민감 참여자에게만) 주의 면
 *   가운데 "이렇게 하세요" 면 — 꼭 알아야 할 조작만. 크고 굵게. 예시 그림(있으면)도 이 면 안에
 *          "참고" — 부수적인 안내. 작은 글씨
 *   아래   고정 영역 — 모든 테스트에서 같은 자리·같은 모양:
 *          Esc 로 그만두기, (시각 테스트) 자세 유지, 시작 버튼, 할 수 없어요
 *
 * 고정 영역을 화면에 띄워 두지(sticky) 않는다. 글자를 키운 화면에서 떠 있는 띠가
 * 포커스 위치를 가린다 (WCAG 2.2 "포커스가 가려지지 않음").
 */
export interface TestIntroProps {
  /** 측정을 그만두고 돌아왔을 때 이유. null 이면 알림 없음 */
  stopped?: 'user' | 'focusLost' | null;
  stopNoticeRef?: RefObject<HTMLDivElement>;
  /** 이어서 하기 화면처럼 그만둔 알림 문구가 다를 때 */
  stoppedMessage?: string;
  lead: ReactNode;
  /** 횟수·시간 같은 짧은 사실. 알약으로 보인다 */
  facts?: readonly string[];
  /** 빛·점멸 민감 참여자에게만 — 이 테스트에서 무엇이 보이는지 한 문장 (null 이면 숨김) */
  caution?: string | null;
  /** "이렇게 하세요" — 문장 하나, 또는 순서가 있는 단계 목록 */
  how?: string | readonly string[];
  /** 예시 그림 등. "이렇게 하세요" 면 안에 함께 둔다 (조작 설명과 한 덩어리) */
  visual?: ReactNode;
  /** 커서를 움직이는 기기로만 할 수 있는 테스트면 참고 맨 앞에 공용 문장을 넣는다 */
  needsPointer?: boolean;
  notes?: readonly ReactNode[];
  /** 그 밖의 부품 (소리 크기 맞추기 등). 참고 아래 */
  extra?: ReactNode;
  /** 화면 맞추기를 한 시각 테스트 — 자세 유지 안내를 고정 영역에 넣는다 */
  posture?: boolean;
  /** 여러 부분을 이어서 하는 테스트 — Esc 가 지금 부분만 그만둔다 */
  partwise?: boolean;
  startLabel?: string;
  /** 시작하면 연습부터 하는 테스트 (기본). 연습이 없는 테스트는 false */
  practiceFirst?: boolean;
  onStart: () => void;
  /** 없으면 "할 수 없어요" 버튼을 두지 않는다 */
  onSkipOpen?: () => void;
  skipRef?: RefObject<HTMLButtonElement>;
  /** 맨 위 (오류 요약 등) */
  top?: ReactNode;
  /** 고정 영역 안, 시작 버튼 바로 위 (시작을 막는 알림 등) */
  dockAlert?: ReactNode;
  /** 고정 영역 아래 (이전 단계로 등) */
  footer?: ReactNode;
}

export function TestIntro({
  stopped = null,
  stopNoticeRef,
  stoppedMessage,
  lead,
  facts,
  caution,
  how,
  visual,
  needsPointer = false,
  notes = [],
  extra,
  posture = false,
  partwise = false,
  startLabel = C.startTest,
  practiceFirst = true,
  onStart,
  onSkipOpen,
  skipRef,
  top,
  dockAlert,
  footer,
}: TestIntroProps) {
  const allNotes: ReactNode[] = needsPointer ? [C.intro.pointerDevice, ...notes] : [...notes];

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onStart();
  };

  return (
    <form className="test-intro" onSubmit={handleSubmit} noValidate>
      {top}
      {stopped !== null && (
        <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
          <p className="notice__body">
            <span aria-hidden="true">■ </span>
            {stoppedMessage ?? (stopped === 'user' ? C.stop.byUser : C.stop.byFocusLost)}
          </p>
        </div>
      )}

      <p className="test-lead">{lead}</p>
      {facts && facts.length > 0 && (
        <ul className="test-facts">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}

      {caution && (
        <div className="test-caution">
          <p className="test-caution__title">
            <span aria-hidden="true">⚠ </span>
            {C.intro.cautionTitle}
          </p>
          <p>
            {caution} {C.intro.cautionTail}
          </p>
        </div>
      )}

      {how && (
        <section className="test-key" aria-labelledby="test-key-heading">
          <h2 className="test-key__label" id="test-key-heading">
            {C.intro.keyLabel}
          </h2>
          {typeof how === 'string' ? (
            <p className="test-key__body">{how}</p>
          ) : (
            <ol className="test-key__body test-key__steps">
              {how.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          )}
          {visual && <div className="test-key__visual">{visual}</div>}
        </section>
      )}

      {!how && visual}

      {allNotes.length > 0 && (
        <section className="test-notes" aria-labelledby="test-notes-heading">
          <h2 className="test-notes__label" id="test-notes-heading">
            {C.intro.notesLabel}
          </h2>
          <ul className="test-notes__list">
            {allNotes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </section>
      )}

      {extra}

      <div className="test-dock">
        <ul className="test-dock__notes">
          <li>
            <kbd className="keycap">Esc</kbd> {partwise ? C.stop.partNotice : C.stop.notice}
          </li>
          {posture && (
            <li>
              <span className="test-dock__icon" aria-hidden="true">
                ◎
              </span>{' '}
              {C.keepPosture}
            </li>
          )}
        </ul>
        {dockAlert}
        {/*
          누를 것은 시작 버튼 하나만 크게 둔다. "할 수 없어요"는 버튼 모양은 유지하되
          작게, 따로 줄을 나눠 시작 버튼과 무게가 겹치지 않게 한다.
        */}
        {practiceFirst && <p className="test-dock__practice">{C.practiceFirst}</p>}
        <button type="submit" className="btn btn--primary test-dock__start">
          {startLabel}
        </button>
        {onSkipOpen && (
          <div className="test-dock__skip">
            <button
              type="button"
              className="btn btn--secondary btn--compact"
              ref={skipRef}
              onClick={onSkipOpen}
            >
              {C.skipOpen}
            </button>
          </div>
        )}
      </div>

      {footer}
    </form>
  );
}

/* ── 부분 화면 (공용 틀) ─────────────────────────────────────────────────── */

/**
 * 여러 부분으로 된 테스트(정밀 조작·청각·보기·글자 보기·색 구분)에서 부분마다 시작 전에 보이는 화면.
 * 안내 화면(TestIntro)과 같은 모양을 쓴다 — 이렇게 하세요 면, 고정 영역, 큰 시작 버튼 하나.
 *
 *   위     부분 진행 칸(끝낸 부분 ✓, 지금 부분 굵은 테두리) + 제목("1 / 3 · 작은 표적 클릭") + 횟수 알약
 *   가운데 "이렇게 하세요" 면
 *   아래   고정 영역: Esc 안내 · (시각) 자세 유지 · 연습 안내 · 시작 버튼 · 이 테스트는 할 수 없어요
 */
export interface PartCardProps {
  idPrefix: string;
  /** 지금 부분 (1부터) */
  index: number;
  total: number;
  /** 제목. 테스트마다 "1 / 3 · 이름" 꼴 */
  heading: string;
  /** 부분 이름 — 시작 버튼 "1 / 3 이름 테스트 시작하기" 에 쓴다 */
  name: string;
  headingRef: RefObject<HTMLHeadingElement>;
  how: string;
  facts?: readonly string[];
  /** 이 부분이 연습부터 하는지 */
  practiceFirst: boolean;
  /** Esc 가 지금 부분만 그만두는지 (false 면 테스트 처음으로 돌아간다) */
  partwise: boolean;
  /** 화면 맞추기를 한 시각 테스트 — 자세 유지 안내 */
  posture?: boolean;
  /** 이 부분을 하다 그만두고 돌아왔을 때 */
  stopped?: 'user' | 'focusLost' | null;
  stoppedMessage?: string;
  stopNoticeRef?: RefObject<HTMLDivElement>;
  /** 시작 버튼 바로 위 (시작을 막는 알림 등) */
  dockAlert?: ReactNode;
  onStart: () => void;
  onSkip: () => void;
}

export function PartCard({
  idPrefix,
  index,
  total,
  heading,
  name,
  headingRef,
  how,
  facts,
  practiceFirst,
  partwise,
  posture = false,
  stopped = null,
  stoppedMessage,
  stopNoticeRef,
  dockAlert,
  onStart,
  onSkip,
}: PartCardProps) {
  const keyHeadingId = `${idPrefix}-part-key-heading`;
  return (
    <section className="test-run part-card" aria-labelledby={`${idPrefix}-card-heading`}>
      {stopped !== null && (
        <div className="notice test-stopped" ref={stopNoticeRef} tabIndex={-1}>
          <p className="notice__body">
            <span aria-hidden="true">■ </span>
            {stoppedMessage}
          </p>
        </div>
      )}

      {/* 제목이 "1 / 3"을 글로 말하므로 칸은 스크린리더에서 숨긴다 */}
      <ol className="tests-plan-bar part-steps" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => {
          const n = i + 1;
          const done = n < index;
          const current = n === index;
          return (
            <li
              key={n}
              className={`tests-plan-bar__cell${done ? ' is-done' : ''}${current ? ' is-current' : ''}`}
            >
              {done ? '✓' : n}
            </li>
          );
        })}
      </ol>

      <h2 className="part-card__title" id={`${idPrefix}-card-heading`} ref={headingRef} tabIndex={-1}>
        {heading}
      </h2>
      {facts && facts.length > 0 && (
        <ul className="test-facts">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}

      <section className="test-key" aria-labelledby={keyHeadingId}>
        <h3 className="test-key__label" id={keyHeadingId}>
          {C.intro.keyLabel}
        </h3>
        <p className="test-key__body">{how}</p>
      </section>

      <div className="test-dock">
        <ul className="test-dock__notes">
          <li>
            <kbd className="keycap">Esc</kbd> {partwise ? C.stop.partNotice : C.stop.notice}
          </li>
          {posture && (
            <li>
              <span className="test-dock__icon" aria-hidden="true">
                ◎
              </span>{' '}
              {C.keepPosture}
            </li>
          )}
        </ul>
        {dockAlert}
        {practiceFirst && <p className="test-dock__practice">{C.part.practiceFirst}</p>}
        <button type="button" className="btn btn--primary test-dock__start" onClick={onStart}>
          {C.part.start(index, total, name)}
        </button>
        <div className="test-dock__skip">
          <button type="button" className="btn btn--secondary btn--compact" onClick={onSkip}>
            {C.part.skip}
          </button>
        </div>
      </div>
    </section>
  );
}
