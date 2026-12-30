import { useEffect, useMemo, useState } from 'react';
import { buildLocalFlagPacket } from './engine.js';
import { detectSensitiveRedactions, safeOfficialUrl } from './privacy.js';
import { validateFlagDraft } from './schema.js';

const ISSUE_TYPES = [
  { value: 'stale_closure', label: 'Stale temporary closure or missed reopening notice' },
  { value: 'conflicting_referral', label: 'Conflicting alternate facility / referral instructions' },
  { value: 'broken_link', label: 'Broken or unreachable official notice link' },
  { value: 'wrong_authority', label: 'Missing or incorrect issuing authority / timestamp' },
  { value: 'other_notice_issue', label: 'Other public notice accuracy issue' },
];

export default function NoticeFlagForm({ notices = [], sources = [], initialNoticeId = '' }) {
  const [draft, setDraft] = useState({
    noticeId: initialNoticeId || notices[0]?.id || '',
    issueType: 'stale_closure',
    description: '',
    officialUrl: '',
    privacyConfirmed: false,
  });
  const [errors, setErrors] = useState({});
  const [packet, setPacket] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (initialNoticeId) {
      setDraft((prev) => ({ ...prev, noticeId: initialNoticeId }));
    }
  }, [initialNoticeId]);

  const selectedNotice = useMemo(
    () => notices.find((n) => n.id === draft.noticeId) || null,
    [notices, draft.noticeId],
  );

  const redactionCheck = useMemo(
    () => detectSensitiveRedactions(draft.description, { max: 1000, multiline: true }),
    [draft.description],
  );

  function updateField(key, value) {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
    setStatusMessage('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const res = validateFlagDraft(draft);
    if (!res.valid) {
      setErrors(res.fieldErrors);
      setPacket(null);
      setStatusMessage('Please fix the highlighted fields before generating your local draft.');
      return;
    }
    const built = buildLocalFlagPacket(draft, selectedNotice, sources);
    setErrors({});
    setPacket(built);
    setStatusMessage(
      'Local redacted draft ready. Civic Help Setu has NOT submitted or uploaded this report.',
    );
  }

  function handleReset() {
    setDraft({
      noticeId: initialNoticeId || notices[0]?.id || '',
      issueType: 'stale_closure',
      description: '',
      officialUrl: '',
      privacyConfirmed: false,
    });
    setErrors({});
    setPacket(null);
    setStatusMessage('Draft cleared.');
  }

  return (
    <section className="phed-panel" aria-labelledby="phed-flag-heading">
      <h2 id="phed-flag-heading" className="phed-section-title">
        Flag an Outdated, Conflicting, or Broken Notice (Local Draft Only)
      </h2>
      <p className="phed-lead">
        Prepare a privacy-redacted summary in your browser to copy into an official portal such as
        CPGRAMS or your state health department. Nothing entered here leaves your device.
      </p>

      <div className="phed-callout phed-callout--warning" role="note">
        <strong>Do not enter personal or medical data.</strong> Never include patient names,
        diagnoses, ABHA/PMJAY/MRN numbers, Aadhaar, PAN, OTPs, or personal phone numbers.
        Automatic masking runs before generating the draft packet.
      </div>

      <form className="phed-form" onSubmit={handleSubmit} noValidate>
        <div className="phed-form-grid">
          <div className="phed-field">
            <label htmlFor="phed-flag-notice">Notice to flag</label>
            <select
              id="phed-flag-notice"
              value={draft.noticeId}
              onChange={(e) => updateField('noticeId', e.target.value)}
              aria-invalid={Boolean(errors.noticeId)}
              aria-describedby={errors.noticeId ? 'phed-flag-notice-err' : undefined}
            >
              <option value="">Select a notice</option>
              {notices.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.facilityName} — {n.title}
                </option>
              ))}
            </select>
            {errors.noticeId && (
              <p id="phed-flag-notice-err" className="phed-field-error" role="alert">
                {errors.noticeId}
              </p>
            )}
          </div>

          <div className="phed-field">
            <label htmlFor="phed-flag-type">Issue type</label>
            <select
              id="phed-flag-type"
              value={draft.issueType}
              onChange={(e) => updateField('issueType', e.target.value)}
              aria-invalid={Boolean(errors.issueType)}
              aria-describedby={errors.issueType ? 'phed-flag-type-err' : undefined}
            >
              {ISSUE_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
            {errors.issueType && (
              <p id="phed-flag-type-err" className="phed-field-error" role="alert">
                {errors.issueType}
              </p>
            )}
          </div>
        </div>

        <div className="phed-field">
          <label htmlFor="phed-flag-desc">What looks wrong with the public notice?</label>
          <textarea
            id="phed-flag-desc"
            rows={4}
            maxLength={1000}
            value={draft.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Example: Entry-gate notice conflicts with the district health bulletin about the alternate facility."
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? 'phed-flag-desc-err phed-flag-desc-hint' : 'phed-flag-desc-hint'
            }
          />
          <p id="phed-flag-desc-hint" className="phed-hint">
            Minimum 12 characters. Any phone, email, Aadhaar, ABHA/PMJAY/MRN, or OTP pattern will
            be redacted automatically.
          </p>
          {errors.description && (
            <p id="phed-flag-desc-err" className="phed-field-error" role="alert">
              {errors.description}
            </p>
          )}
          {redactionCheck.changed && (
            <div className="phed-callout phed-callout--info" role="status" aria-live="polite">
              <strong>Sensitive details detected and masked:</strong>
              <p className="phed-small">{redactionCheck.redacted}</p>
            </div>
          )}
        </div>

        <div className="phed-field">
          <label htmlFor="phed-flag-url">Updated official notice URL (optional)</label>
          <input
            id="phed-flag-url"
            type="url"
            value={draft.officialUrl}
            onChange={(e) => updateField('officialUrl', e.target.value)}
            placeholder="https://example.gov.in/notice"
            aria-invalid={Boolean(errors.officialUrl)}
            aria-describedby={errors.officialUrl ? 'phed-flag-url-err' : undefined}
          />
          {errors.officialUrl && (
            <p id="phed-flag-url-err" className="phed-field-error" role="alert">
              {errors.officialUrl}
            </p>
          )}
        </div>

        <div className="phed-field">
          <label className="phed-checkbox-row" htmlFor="phed-flag-privacy">
            <input
              id="phed-flag-privacy"
              type="checkbox"
              checked={draft.privacyConfirmed}
              onChange={(e) => updateField('privacyConfirmed', e.target.checked)}
              aria-invalid={Boolean(errors.privacyConfirmed)}
              aria-describedby={errors.privacyConfirmed ? 'phed-flag-privacy-err' : undefined}
            />
            <span>
              I confirm this draft contains no patient names, medical history, Aadhaar, ABHA,
              PMJAY, or personal phone numbers.
            </span>
          </label>
          {errors.privacyConfirmed && (
            <p id="phed-flag-privacy-err" className="phed-field-error" role="alert">
              {errors.privacyConfirmed}
            </p>
          )}
        </div>

        <div className="phed-actions">
          <button type="submit" className="phed-btn phed-btn--primary">
            Generate local redacted draft
          </button>
          <button type="button" className="phed-btn phed-btn--secondary" onClick={handleReset}>
            Clear draft
          </button>
        </div>

        {statusMessage && (
          <p className="phed-feedback" role="status" aria-live="polite">
            {statusMessage}
          </p>
        )}
      </form>

      {packet && (
        <article className="phed-packet-card" aria-labelledby="phed-packet-heading">
          <h3 id="phed-packet-heading">Local Draft Packet (NOT Submitted)</h3>
          <p className="phed-small">
            Submission state: <strong>{packet.submissionState}</strong> · Checksum:{' '}
            <code>{packet.checksum}</code>
          </p>
          <pre className="phed-code-block">{JSON.stringify(packet, null, 2)}</pre>
          <p className="phed-small">
            Official hand-off portal:{' '}
            <a
              href={safeOfficialUrl(packet.verifiedFallbackChannel.url)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {packet.verifiedFallbackChannel.title}
            </a>
          </p>
        </article>
      )}
    </section>
  );
}
