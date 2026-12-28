import { useEffect, useRef, useState } from 'react';
import { LiveRegion } from '../../components/a11y/LiveRegion';
import { SaveStatus } from '../../components/a11y/SaveStatus';
import { StepBackButton } from '../../components/ui/StepBackButton';
import { ThemeToggle } from '../../components/ui/ThemeToggle';
import { SUBMISSION_INFO } from '../../data/consentItems';
import { SUBMIT_COPY as C } from '../../data/submitCopy';
import { buildResultFilename, toCsv } from '../../lib/csv';
import { stepProgress } from '../../lib/sessionStore';
import { useCsvFile } from '../../lib/useCsvFile';
import { useScreenSetup } from '../../lib/useScreenSetup';
import { buildResultRows } from '../../state/resultFile';
import type { useSession } from '../../state/useSession';
import '../consent/consent.css';
import './submit.css';

interface SubmitScreenProps {
  session: ReturnType<typeof useSession>;
  /** 이 기기의 기록을 지운 뒤 */
  onErased: () => void;
}

/**
 * 6단계 결과 제출 (SYSTEM_SPEC 3-5).
 *
 * 내려받기 → 이메일로 보내기 → 이 기기에서 지우기. 이 앱은 아무것도 전송하지 않으므로
 * 참여자가 파일을 보내는 순간이 유일한 수집 시점이다.
 *
 * 결과 수치는 보여주지 않는다. 파일 안에는 있지만 화면에 펼치지 않는다.
 */
export function SubmitScreen({ session, onErased }: SubmitScreenProps) {
  const headingRef = useScreenSetup(C.title, true);
  const { current } = stepProgress('submit');
  const draft = session.draft;
  const participantId = draft?.basicInfo?.participantId ?? '';

  /*
   * 파일은 화면을 열 때 한 번 만든다. 값이 바뀔 때마다 다시 만들면 내려받기 주소가 바뀌어
   * 내려받는 중에 끊길 수 있다. 앞 단계로 돌아갔다 오면 화면이 새로 열려 새로 만든다.
   */
  const [file] = useState(() => {
    const submittedAt = new Date();
    return {
      csv: draft === null ? null : toCsv(buildResultRows(draft, submittedAt)),
      filename: buildResultFilename(participantId, submittedAt),
    };
  });
  const href = useCsvFile(file.csv);
  const [downloadStatus, setDownloadStatus] = useState('');

  const subject = C.email.subject(participantId);
  const mailto =
    `mailto:${SUBMISSION_INFO.email}` +
    `?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(C.email.mailtoBody)}`;

  /* ── 지우기 확인 ── */
  const [confirming, setConfirming] = useState(false);
  const confirmHeadingRef = useRef<HTMLHeadingElement>(null);
  const eraseButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusToErase = useRef(false);

  // 확인 영역이 열리면 그 제목으로, 취소하면 지우기 버튼으로 포커스를 돌려준다
  useEffect(() => {
    if (confirming) {
      confirmHeadingRef.current?.focus();
    } else if (returnFocusToErase.current) {
      returnFocusToErase.current = false;
      eraseButtonRef.current?.focus();
    }
  }, [confirming]);

  const handleCancel = () => {
    returnFocusToErase.current = true;
    setConfirming(false);
  };

  const handleErase = () => {
    session.reset();
    onErased();
  };

  return (
    <main className="page" id="main">
      <p className="page__step">{current}단계 / {C.title}</p>
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        {C.title}
      </h1>
      <ThemeToggle />
      <SaveStatus state={session.saveState} error={session.saveError} />

      <p className="section__lead">{C.lead}</p>

      <section className="section" aria-labelledby="submit-download-heading">
        <h2 className="section__heading" id="submit-download-heading">
          {C.download.heading}
        </h2>
        <dl className="detail-list">
          <div className="detail-list__row">
            <dt>{C.download.fileNameLabel}</dt>
            <dd className="submit__value">{file.filename}</dd>
          </div>
        </dl>
        <div className="submit__action">
          {href !== null ? (
            <a
              className="btn btn--primary submit__link-button"
              href={href}
              download={file.filename}
              onClick={() => setDownloadStatus(C.download.started)}
            >
              {C.download.link}
            </a>
          ) : null}
        </div>
        <LiveRegion message={downloadStatus} visible />
      </section>

      <section className="section" aria-labelledby="submit-email-heading">
        <h2 className="section__heading" id="submit-email-heading">
          {C.email.heading}
        </h2>
        <p className="section__lead">{C.email.body}</p>
        <dl className="detail-list">
          <div className="detail-list__row">
            <dt>{C.email.addressLabel}</dt>
            <dd className="submit__value">{SUBMISSION_INFO.email}</dd>
          </div>
          <div className="detail-list__row">
            <dt>{C.email.subjectLabel}</dt>
            <dd className="submit__value">{subject}</dd>
          </div>
        </dl>
        <p className="submit__action">
          <a href={mailto}>{C.email.mailtoLink}</a>
        </p>
        <p className="submit__note">{C.email.mailtoNote}</p>
      </section>

      <section className="notice notice--flow" aria-labelledby="submit-withdrawal-heading">
        <h2 className="notice__heading" id="submit-withdrawal-heading">
          {C.withdrawal.heading}
        </h2>
        <ul className="notice__list">
          {C.withdrawal.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="section" aria-labelledby="submit-erase-heading">
        <h2 className="section__heading" id="submit-erase-heading">
          {C.erase.heading}
        </h2>
        <ul className="notice__list submit__list">
          {C.erase.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        {confirming ? (
          <div className="notice submit__confirm" role="group" aria-labelledby="submit-confirm-heading">
            <h3 className="notice__heading" id="submit-confirm-heading" ref={confirmHeadingRef} tabIndex={-1}>
              {C.erase.confirmHeading}
            </h3>
            <p className="notice__body">{C.erase.confirmBody}</p>
            <div className="submit__confirm-actions">
              <button type="button" className="btn btn--primary" onClick={handleErase}>
                {C.erase.confirmButton}
              </button>
              <button type="button" className="btn btn--secondary" onClick={handleCancel}>
                {C.erase.cancelButton}
              </button>
            </div>
          </div>
        ) : (
          <div className="submit__action">
            <button
              type="button"
              className="btn btn--secondary"
              ref={eraseButtonRef}
              onClick={() => setConfirming(true)}
            >
              {C.erase.button}
            </button>
          </div>
        )}
      </section>

      <StepBackButton session={session} to="tests" />
    </main>
  );
}

/** 기록을 지운 뒤. 세션이 없으므로 session 을 받지 않는다. */
export function FinishedScreen() {
  const headingRef = useScreenSetup(C.finished.title, true);
  return (
    <main className="page" id="main">
      <h1 className="page__title" ref={headingRef} tabIndex={-1}>
        <span aria-hidden="true">✓ </span>
        {C.finished.title}
      </h1>
      <ThemeToggle />
      {C.finished.body.map((line) => (
        <p className="section__lead" key={line}>
          {line}
        </p>
      ))}
      <p className="section__lead">{C.finished.fileReminder}</p>
    </main>
  );
}
