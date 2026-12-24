import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ErrorSummary } from '../../components/a11y/ErrorSummary';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { OptionGroup } from '../../components/ui/OptionGroup';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { TextField } from '../../components/ui/TextField';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { VIEWING_DISTANCE_OPTIONS, VIEWING_SETUP_COPY as C } from '../../data/viewingSetupCopy';
import { stepProgress } from '../../lib/sessionStore';
import { useErrorFocus } from '../../lib/useErrorFocus';
import { useScreenSetup } from '../../lib/useScreenSetup';
import type { useSession } from '../../state/useSession';
import {
  CARD_MM,
  CARD_SLIDER,
  buildViewingSetup,
  cardSliderMax,
  emptyViewingSetupDraft,
  isDistanceCmIncomplete,
  viewingSetupDomId as domId,
  viewingSetupErrors,
} from '../../state/viewingSetup';
import type { ViewingSetup, ViewingSetupDraft } from '../../types/viewingSetup';

interface ViewingSetupScreenProps {
  session: ReturnType<typeof useSession>;
  /** first — 처음, zoomChanged — 화면 배율이 바뀌어 다시 맞춤 */
  reason: ViewingSetup['reason'];
  /** 저장 뒤 부른다. 참여자 흐름에서는 저장만으로 다음 테스트가 열리므로 넘기지 않는다 */
  onDone?: (setup: ViewingSetup) => void;
  showStepBack?: boolean;
}

/**
 * 화면 맞추기 — 시각 테스트 앞에서 한 번 (SYSTEM_SPEC 4-0).
 *
 *  1. 카드로 화면 크기 맞추기 → 1픽셀의 실제 크기
 *  2. 화면과의 거리 고르기 (몸 기준. 자로 잰 값을 알면 숫자)
 *  3. "테스트하는 동안 자세 유지" 안내
 *
 * 측정 자극이 아니라 셸 화면이다. 카드 네모도 토큰(핫핑크 테두리)을 쓴다.
 * 이 값으로 테스트 자극을 바꾸지 않는다 — 기록만 한다.
 */
export function ViewingSetupScreen({ session, reason, onDone, showStepBack = true }: ViewingSetupScreenProps) {
  const headingRef = useScreenSetup(C.title, true);
  const tests = session.draft?.tests;
  const previous = tests?.viewingSetups[tests.viewingSetups.length - 1];

  const [value, setValue] = useState<ViewingSetupDraft>(
    () => tests?.progress.viewingSetup ?? emptyViewingSetupDraft(previous),
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [failedSubmitCount, setFailedSubmitCount] = useState(0);
  /** 거리 입력란을 벗어났거나 제출했는지. 그 전에는 치는 도중의 값을 오류로 보이지 않는다 */
  const [cmSettled, setCmSettled] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  // 창 너비는 처음 한 번만 읽는다. 맞추는 도중에 슬라이더 범위가 바뀌면 손이 헷갈린다.
  const [sliderMax] = useState(() => cardSliderMax(window.innerWidth));

  const update = (patch: Partial<ViewingSetupDraft>) => setValue((prev) => ({ ...prev, ...patch }));

  /*
   * 값이 바뀔 때마다 저장한다 (CLAUDE.md "진행 상황은 값이 바뀔 때마다 저장한다").
   * 로그는 마칠 때만 남긴다.
   */
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const current = session.draft?.tests;
    if (!current) return;
    session.save({ tests: { ...current, progress: { ...current.progress, viewingSetup: value } } });
    // session 객체는 매 렌더 새로 만들어지므로 의존성에 넣지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const errors = useMemo(() => viewingSetupErrors(value), [value]);
  useErrorFocus(failedSubmitCount, errors, errorSummaryRef);
  // 제출을 막는 것은 errors 전부, 화면에 보이는 것은 치는 도중의 값을 뺀 것
  const cmPending = !cmSettled && isDistanceCmIncomplete(value.distanceCmText);
  const shownErrors = submitAttempted ? errors.filter((e) => !(e.key === 'distanceCm' && cmPending)) : [];
  const errorFor = (key: string) => shownErrors.find((e) => e.key === key)?.message ?? null;

  if (!tests) return null;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setCmSettled(true);
    if (errors.length > 0) {
      setFailedSubmitCount((n) => n + 1);
      return;
    }
    const setup = buildViewingSetup(value, reason);
    const { viewingSetup: _draft, ...progress } = tests.progress;
    session.save(
      { tests: { ...tests, progress, viewingSetups: [...tests.viewingSetups, setup] } },
      {
        type: 'section-saved',
        step: 'tests',
        detail: reason === 'first' ? '화면 맞추기 완료' : '화면 맞추기 다시 함 (화면 배율 바뀜)',
      },
    );
    onDone?.(setup);
  };

  const widthPx = Math.min(Math.max(value.cardWidthPx, CARD_SLIDER.minPx), sliderMax);
  const scale = widthPx / CARD_MM.width;
  const { current: stepNo } = stepProgress('tests');

  return (
    <main className="page" id="main">
      <p className="page__step">{stepNo}단계 / 역량 테스트</p>

      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.title}
      </h1>

      <ThemeToggle />

      <SaveStatus state={session.saveState} error={session.saveError} />

      <form onSubmit={handleSubmit} noValidate>
        <ErrorSummary
          ref={errorSummaryRef}
          errors={shownErrors}
          title={C.errorTitle}
          headingId="vs-error-summary-heading"
        />

        <p className="section__lead">{C.lead}</p>
        {reason === 'zoomChanged' && (
          <p className="notice">
            <span aria-hidden="true">ⓘ </span>
            {C.zoomChanged}
          </p>
        )}

        <section className="section" aria-labelledby="vs-card-heading">
          <h2 className="section__heading" id="vs-card-heading">
            {C.card.heading}
          </h2>
          <p className="section__lead">{C.card.body}</p>
          <p className="section__lead">{C.card.note}</p>

          {!value.cardSkipped && (
            <>
              {/* 눈으로 카드를 대 보는 그림이라 보조기술에는 슬라이더 값(aria-valuetext)으로 전한다 */}
              <div className="vs-card-stage" aria-hidden="true">
                <div
                  className="vs-card"
                  style={{
                    width: `${widthPx}px`,
                    height: `${Math.round(CARD_MM.height * scale)}px`,
                    borderRadius: `${Math.round(CARD_MM.cornerRadius * scale)}px`,
                  }}
                />
              </div>

              <div className="tx-control">
                <label className="tx-control__label" htmlFor={domId.slider}>
                  {C.card.slider}
                </label>
                <p className="field__hint" id={`${domId.slider}-hint`}>
                  {C.card.sliderHint}
                </p>
                <div className="tx-control__row">
                  <span className="tx-control__end" aria-hidden="true">
                    {C.card.smaller}
                  </span>
                  <input
                    className="tx-slider"
                    type="range"
                    id={domId.slider}
                    min={CARD_SLIDER.minPx}
                    max={sliderMax}
                    step={1}
                    value={widthPx}
                    onChange={(e) => update({ cardWidthPx: Number(e.target.value) })}
                    aria-valuetext={C.card.valueText(widthPx)}
                    aria-describedby={`${domId.slider}-hint`}
                  />
                  <span className="tx-control__end" aria-hidden="true">
                    {C.card.larger}
                  </span>
                </div>
              </div>
            </>
          )}

          <div className="radio-option vs-skip">
            <input
              type="checkbox"
              id={domId.cardSkipped}
              checked={value.cardSkipped}
              onChange={(e) => update({ cardSkipped: e.target.checked })}
            />
            <label htmlFor={domId.cardSkipped}>{C.card.skip}</label>
            {value.cardSkipped && <p className="radio-option__description">{C.card.skipped}</p>}
          </div>
        </section>

        <section className="section" aria-labelledby="vs-distance-heading">
          <h2 className="section__heading" id="vs-distance-heading">
            {C.distance.heading}
          </h2>
          <OptionGroup
            type="radio"
            groupId={domId.distance}
            legend={C.distance.legend}
            hint={C.distance.hint}
            error={errorFor('distance')}
            options={VIEWING_DISTANCE_OPTIONS}
            selected={value.distance === null ? [] : [value.distance]}
            onToggle={(v, checked) => checked && update({ distance: v })}
            renderRevealed={(v) =>
              v === 'measured' ? (
                <TextField
                  id={domId.distanceCm}
                  label={C.distance.cmLabel}
                  hint={C.distance.cmHint}
                  value={value.distanceCmText}
                  onChange={(text) => {
                    setCmSettled(false);
                    update({ distanceCmText: text });
                  }}
                  onBlur={() => setCmSettled(true)}
                  error={errorFor('distanceCm')}
                  inputMode="numeric"
                  maxLength={3}
                  required
                />
              ) : null
            }
          />
        </section>

        <p className="notice">
          <span aria-hidden="true">ⓘ </span>
          {C.keepPosture}
        </p>

        <div className="actions">
          <button type="submit" className="btn btn--primary">
            {C.submit}
          </button>
          {showStepBack && <StepBackButton session={session} to="device" />}
        </div>
      </form>
    </main>
  );
}
