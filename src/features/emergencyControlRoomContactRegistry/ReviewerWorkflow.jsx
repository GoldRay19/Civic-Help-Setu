import { useEffect, useMemo, useState } from 'react';
import {
  REVIEW_ACTION_LABELS,
  REVIEWER_ROLES,
  REGISTRY_META,
} from './catalog.js';
import { buildSanitizedAuditExport } from './engine.js';
import {
  detectSensitiveRedactions,
  maskReferenceCode,
  redactReviewerText,
  safeOfficialUrl,
} from './privacy.js';
import { validateReviewSubmission } from './schema.js';
import {
  clearReviewQueue,
  deleteReviewEntry,
  loadReviewQueue,
  saveReviewEntry,
  updateReviewStatus,
} from './storage.js';

const REVIEW_STATE_BADGES = {
  pending: { label: 'Pending local review', tone: 'info' },
  approved_local: { label: 'Approved (local session)', tone: 'success' },
  withdrawn_local: { label: 'Withdrawn (local session)', tone: 'danger' },
  returned: { label: 'Returned for verification', tone: 'warning' },
};

export default function ReviewerWorkflow({
  contacts = [],
  sources = [],
  referenceDate = REGISTRY_META.referenceDate,
  preselectedContactId = '',
  preselectedAction = 'confirm_unchanged',
  onApplyReview = null,
}) {
  const [reviews, setReviews] = useState(() => loadReviewQueue());
  const [contactId, setContactId] = useState(
    preselectedContactId || contacts[0]?.id || '',
  );
  const [action, setAction] = useState(preselectedAction || 'confirm_unchanged');
  const [reviewerRole, setReviewerRole] = useState(REVIEWER_ROLES[0]);
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [fieldName, setFieldName] = useState('phone');
  const [proposedValue, setProposedValue] = useState('');
  const [replacementContactId, setReplacementContactId] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [summary, setSummary] = useState('');
  const [noTestCallConfirmed, setNoTestCallConfirmed] = useState(false);
  const [privacyConfirmed, setPrivacyConfirmed] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState('');
  const [showExport, setShowExport] = useState(false);
  const [copiedExport, setCopiedExport] = useState(false);

  useEffect(() => {
    if (preselectedContactId) setContactId(preselectedContactId);
  }, [preselectedContactId]);

  useEffect(() => {
    if (preselectedAction) setAction(preselectedAction);
  }, [preselectedAction]);

  const redactionCheck = useMemo(
    () => detectSensitiveRedactions(summary, { max: 1000, multiline: true }),
    [summary],
  );

  const exportText = useMemo(
    () => buildSanitizedAuditExport(contacts, sources, reviews, referenceDate),
    [contacts, sources, reviews, referenceDate],
  );

  const selectedContact = contacts.find((c) => c.id === contactId) || null;

  function handleSubmit(event) {
    event.preventDefault();
    const validation = validateReviewSubmission({
      contactId,
      action,
      reviewerRole,
      observedDate,
      sourceUrl,
      summary,
      replacementContactId,
      noTestCallConfirmed,
      privacyConfirmed,
    });

    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      setStatusMessage('Please fix the highlighted fields before saving this local review note.');
      return;
    }

    setFieldErrors({});
    const entry = {
      id: `rev-${Date.now()}`,
      createdAt: new Date().toISOString(),
      contactId,
      contactName: selectedContact?.officeName || contactId,
      action,
      reviewerRole,
      observedDate,
      fieldName,
      proposedValue: redactReviewerText(proposedValue, {
        max: 240,
        multiline: false,
      }),
      replacementContactId:
        action === 'mark_superseded' ? replacementContactId : '',
      referenceCodeMasked: maskReferenceCode(referenceCode),
      sourceUrl: safeOfficialUrl(sourceUrl),
      summary: redactionCheck.redacted,
      noTestCallConfirmed: true,
      privacyConfirmed: true,
      reviewState: 'pending',
    };

    const result = saveReviewEntry(entry);
    setReviews(result.reviews);
    setSummary('');
    setProposedValue('');
    setReferenceCode('');
    setNoTestCallConfirmed(false);
    setPrivacyConfirmed(false);
    setStatusMessage(
      result.persistedToDisk
        ? 'Review note saved locally in this browser (not published externally). Redaction applied.'
        : 'Review note saved in session memory only (storage unavailable). Not published externally.',
    );
  }

  function handleDecision(review, nextState) {
    const result = updateReviewStatus(review.id, nextState);
    setReviews(result.reviews);
    const updated = result.reviews.find((r) => r.id === review.id);
    if (
      updated &&
      (nextState === 'approved_local' || nextState === 'withdrawn_local') &&
      typeof onApplyReview === 'function'
    ) {
      onApplyReview(updated);
    }
    setStatusMessage(
      `Local review ${review.id} updated to "${REVIEW_STATE_BADGES[nextState]?.label || nextState}".`,
    );
  }

  function handleDelete(id) {
    const next = deleteReviewEntry(id);
    setReviews(next);
    setStatusMessage(`Removed local review note ${id}.`);
  }

  function handleClearAll() {
    clearReviewQueue();
    setReviews([]);
    setStatusMessage('Cleared all local review notes from this browser.');
  }

  async function handleCopyExport() {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportText);
        setCopiedExport(true);
        setStatusMessage('Sanitized JSON audit summary copied to clipboard.');
      } else {
        setShowExport(true);
        setStatusMessage('Clipboard unavailable; preview opened below for manual copy.');
      }
    } catch {
      setShowExport(true);
      setStatusMessage('Clipboard permission denied; preview opened below for manual copy.');
    }
  }

  return (
    <section aria-labelledby="ecrr-reviewer-heading">
      <h2 id="ecrr-reviewer-heading" className="ecrr-section-title">
        Local Reviewer Workflow &amp; Change Queue
      </h2>
      <p className="ecrr-subtext">
        Log verification checks, changed numbers, duplicate flags, or fast
        withdrawals locally in your browser. Entries are never sent to a remote
        server, never expose personal staff details, and do not modify official
        agency directories.
      </p>

      <div className="ecrr-callout ecrr-callout--warning" role="note">
        <strong>No-test-call policy:</strong> Never dial 112, 1070, 1077, 108,
        101, or any district control room to verify whether a line works. Check
        only official government portals, gazettes, or written agency notices.
      </div>

      {statusMessage && (
        <div
          className="ecrr-callout ecrr-callout--success"
          role="status"
          aria-live="polite"
        >
          {statusMessage}
        </div>
      )}

      <form className="ecrr-card" onSubmit={handleSubmit} noValidate>
        <div className="ecrr-filter-grid">
          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-contact">Control-room record</label>
            <select
              id="ecrr-rev-contact"
              value={contactId}
              onChange={(e) => setContactId(e.target.value)}
            >
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.officeName} ({c.id})
                </option>
              ))}
            </select>
            {fieldErrors.contactId && (
              <p className="ecrr-error-text">{fieldErrors.contactId}</p>
            )}
          </div>

          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-action">Review action</label>
            <select
              id="ecrr-rev-action"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              {Object.entries(REVIEW_ACTION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            {fieldErrors.action && (
              <p className="ecrr-error-text">{fieldErrors.action}</p>
            )}
          </div>

          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-role">Institutional reviewer role</label>
            <select
              id="ecrr-rev-role"
              value={reviewerRole}
              onChange={(e) => setReviewerRole(e.target.value)}
            >
              {REVIEWER_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            {fieldErrors.reviewerRole && (
              <p className="ecrr-error-text">{fieldErrors.reviewerRole}</p>
            )}
          </div>

          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-date">Observed / verified date</label>
            <input
              id="ecrr-rev-date"
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
            {fieldErrors.observedDate && (
              <p className="ecrr-error-text">{fieldErrors.observedDate}</p>
            )}
          </div>
        </div>

        {action === 'number_changed' && (
          <div className="ecrr-filter-grid" style={{ marginTop: '0.75rem' }}>
            <div className="ecrr-field">
              <label htmlFor="ecrr-rev-field">Changed channel</label>
              <select
                id="ecrr-rev-field"
                value={fieldName}
                onChange={(e) => setFieldName(e.target.value)}
              >
                <option value="phone">Phone</option>
                <option value="sms">SMS</option>
                <option value="web">Web portal</option>
                <option value="accessible">Accessible alternative</option>
              </select>
            </div>
            <div className="ecrr-field">
              <label htmlFor="ecrr-rev-proposed">
                Published replacement value (public institutional channel only)
              </label>
              <input
                id="ecrr-rev-proposed"
                type="text"
                value={proposedValue}
                onChange={(e) => setProposedValue(e.target.value)}
                placeholder="e.g., 1077 or DEMO-1077-V2"
              />
            </div>
          </div>
        )}

        {action === 'mark_superseded' && (
          <div className="ecrr-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="ecrr-rev-replacement">Replacement record ID</label>
            <select
              id="ecrr-rev-replacement"
              value={replacementContactId}
              onChange={(e) => setReplacementContactId(e.target.value)}
            >
              <option value="">Select replacement record...</option>
              {contacts
                .filter((c) => c.id !== contactId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.officeName} ({c.id})
                  </option>
                ))}
            </select>
            {fieldErrors.replacementContactId && (
              <p className="ecrr-error-text">
                {fieldErrors.replacementContactId}
              </p>
            )}
          </div>
        )}

        <div className="ecrr-filter-grid" style={{ marginTop: '0.75rem' }}>
          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-source-url">
              Official source URL (optional, http/https only)
            </label>
            <input
              id="ecrr-rev-source-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://ndmindia.mha.gov.in/"
            />
            {fieldErrors.sourceUrl && (
              <p className="ecrr-error-text">{fieldErrors.sourceUrl}</p>
            )}
          </div>

          <div className="ecrr-field">
            <label htmlFor="ecrr-rev-ref">
              Public notice reference code (auto-masked)
            </label>
            <input
              id="ecrr-rev-ref"
              type="text"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="Optional; only last 4 chars kept"
            />
          </div>
        </div>

        <div className="ecrr-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="ecrr-rev-summary">
            Review summary (plain language; personal staff details auto-redacted)
          </label>
          <textarea
            id="ecrr-rev-summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which official notice was checked and what changed or needs withdrawal..."
          />
          {fieldErrors.summary && (
            <p className="ecrr-error-text">{fieldErrors.summary}</p>
          )}
          {redactionCheck.changed && (
            <p className="ecrr-callout ecrr-callout--warning" role="status">
              <strong>Privacy redaction preview:</strong> Potential personal or
              reference data detected and will be saved as:{' '}
              <code>{redactionCheck.redacted}</code>
            </p>
          )}
        </div>

        <div className="ecrr-checkbox-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '0.45rem' }}>
          <label className="ecrr-checkbox-label">
            <input
              type="checkbox"
              checked={noTestCallConfirmed}
              onChange={(e) => setNoTestCallConfirmed(e.target.checked)}
            />
            <span>
              I confirm I did NOT test-call any emergency number to perform this
              check.
            </span>
          </label>
          {fieldErrors.noTestCallConfirmed && (
            <p className="ecrr-error-text">{fieldErrors.noTestCallConfirmed}</p>
          )}

          <label className="ecrr-checkbox-label">
            <input
              type="checkbox"
              checked={privacyConfirmed}
              onChange={(e) => setPrivacyConfirmed(e.target.checked)}
            />
            <span>
              I confirm this note contains no private staff names, personal
              phone numbers, emails, Aadhaar, or sensitive submissions.
            </span>
          </label>
          {fieldErrors.privacyConfirmed && (
            <p className="ecrr-error-text">{fieldErrors.privacyConfirmed}</p>
          )}
        </div>

        <div className="ecrr-actions">
          <button type="submit" className="ecrr-btn">
            Save local review note
          </button>
          <button
            type="button"
            className="ecrr-btn ecrr-btn--secondary"
            onClick={() => setShowExport((prev) => !prev)}
          >
            {showExport ? 'Hide audit JSON' : 'Preview sanitized audit JSON'}
          </button>
          <button
            type="button"
            className="ecrr-btn ecrr-btn--secondary"
            onClick={handleCopyExport}
          >
            {copiedExport ? 'Copied audit JSON' : 'Copy audit JSON'}
          </button>
        </div>
      </form>

      {showExport && (
        <div className="ecrr-card" style={{ marginTop: '0.9rem' }}>
          <h3 className="ecrr-card__title">Sanitized Audit Export (JSON)</h3>
          <p className="ecrr-card__meta">
            Contains zero personal staff details; safe for reviewer handoff.
          </p>
          <pre className="ecrr-pre">{exportText}</pre>
        </div>
      )}

      <div style={{ marginTop: '1.25rem' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.5rem',
            marginBottom: '0.6rem',
          }}
        >
          <h3 className="ecrr-card__title">
            Local Review Queue ({reviews.length})
          </h3>
          {reviews.length > 0 && (
            <button
              type="button"
              className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
              onClick={handleClearAll}
            >
              Clear local queue
            </button>
          )}
        </div>

        {reviews.length === 0 ? (
          <div className="ecrr-card">
            <p className="ecrr-subtext" style={{ marginBottom: 0 }}>
              No local review notes queued yet. Submit a note above or click
              &ldquo;Queue review&rdquo; or &ldquo;Withdraw&rdquo; on any
              control-room record.
            </p>
          </div>
        ) : (
          <div className="ecrr-card-list">
            {reviews.map((rev) => {
              const badge = REVIEW_STATE_BADGES[rev.reviewState] || REVIEW_STATE_BADGES.pending;
              return (
                <article key={rev.id} className="ecrr-card">
                  <div className="ecrr-card__header">
                    <div>
                      <h4 className="ecrr-card__title">{rev.contactName}</h4>
                      <p className="ecrr-card__meta">
                        {REVIEW_ACTION_LABELS[rev.action] || rev.action} ·{' '}
                        {rev.reviewerRole} · Observed {rev.observedDate}
                      </p>
                    </div>
                    <span className={`ecrr-badge ecrr-badge--${badge.tone}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p style={{ margin: '0.35rem 0', fontSize: '0.92rem' }}>
                    {rev.summary}
                  </p>
                  {rev.proposedValue && (
                    <p className="ecrr-card__meta">
                      Proposed ({rev.fieldName}): <strong>{rev.proposedValue}</strong>
                    </p>
                  )}
                  {rev.replacementContactId && (
                    <p className="ecrr-card__meta">
                      Replacement record ID:{' '}
                      <strong>{rev.replacementContactId}</strong>
                    </p>
                  )}
                  {rev.referenceCodeMasked && (
                    <p className="ecrr-card__meta">
                      Masked notice ref: {rev.referenceCodeMasked}
                    </p>
                  )}
                  {rev.sourceUrl && (
                    <p className="ecrr-card__meta">
                      Source:{' '}
                      <a
                        href={rev.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {rev.sourceUrl}
                      </a>
                    </p>
                  )}
                  <div className="ecrr-actions">
                    <button
                      type="button"
                      className="ecrr-btn ecrr-btn--sm"
                      onClick={() => handleDecision(rev, 'approved_local')}
                    >
                      Approve locally
                    </button>
                    <button
                      type="button"
                      className="ecrr-btn ecrr-btn--danger ecrr-btn--sm"
                      onClick={() => handleDecision(rev, 'withdrawn_local')}
                    >
                      Apply withdrawal
                    </button>
                    <button
                      type="button"
                      className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                      onClick={() => handleDecision(rev, 'returned')}
                    >
                      Return
                    </button>
                    <button
                      type="button"
                      className="ecrr-btn ecrr-btn--secondary ecrr-btn--sm"
                      onClick={() => handleDelete(rev.id)}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
