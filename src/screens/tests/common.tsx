import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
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

/**
 * 시각 테스트 안내 화면의 한 줄 — 화면 맞추기(ViewingSetupScreen) 때의 자세를 유지해 달라는 안내.
 * 거리를 기록해 두었어도 테스트 중에 화면에 다가가면 그 기록이 맞지 않게 된다.
 */
export function VisionPostureNote() {
  return (
    <p className="notice test-esc">
      <span aria-hidden="true">ⓘ </span>
      {C.keepPosture}
    </p>
  );
}
