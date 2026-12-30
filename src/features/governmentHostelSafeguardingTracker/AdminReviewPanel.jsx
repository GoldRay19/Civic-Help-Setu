/**
 * @file AdminReviewPanel.jsx
 * @description Role-aware public information submission & review queue (Tab 5).
 * Reuses shared `getCurrentActor`, `subscribeActor`, and `roleOf` from
 * `src/services/accessControl.js`. Duplicate checks run before queuing, and
 * non-admin sessions stay strictly read-only.
 */

import { useEffect, useState } from 'react';
import { getCurrentActor, roleOf, subscribeActor } from '../../services/accessControl.js';
import { RESPONSIBLE_OFFICES, SOURCE_DOCUMENTS } from './catalog.js';
import { buildPublicInfoSubmission, reviewPublicInfoSubmission } from './engine.js';
import { getSafeOfficialHref } from './privacy.js';

const EMPTY_FORM = {
  title: '',
  stateCode: 'MH',
  authorityId: 'auth-mh-sjsa',
  version: '',
  publicationDate: '',
  sourceUrl: '',
  changeType: 'correction',
  summary: '',
};

export default function AdminReviewPanel({
  copy,
  submissions,
  auditLog,
  onAddSubmission,
  onApplyDecision,
}) {
  const [actor, setActor] = useState(() => getCurrentActor());
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState([]);
  const [formMessage, setFormMessage] = useState('');
  const [rationales, setRationales] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  useEffect(() => {
    const unsubscribe = subscribeActor(() => {
      setActor(getCurrentActor());
    });
    return unsubscribe;
  }, []);

  const isAdmin = roleOf(actor) === 'admin';

  const handleSubmitProposal = (e) => {
    e.preventDefault();
    setFormMessage('');
    const result = buildPublicInfoSubmission(form, SOURCE_DOCUMENTS, submissions);
    if (!result.ok) {
      setFormErrors(result.errors);
      return;
    }
    setFormErrors([]);
    onAddSubmission(result.submission);
    setForm(EMPTY_FORM);
    setFormMessage(
      result.duplicate.isDuplicate
        ? `Queued locally as ${result.submission.submissionId} (DUPLICATE WARNING: matched ${result.duplicate.matches.length} existing entry).`
        : `Queued locally as ${result.submission.submissionId} awaiting admin review.`,
    );
  };

  const handleDecision = (sub, decision) => {
    const res = reviewPublicInfoSubmission(sub, decision, {
      actor,
      rationale: rationales[sub.submissionId] || '',
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      return;
    }
    setReviewFeedback(
      `Recorded decision "${decision}" for ${sub.submissionId}. Update catalog.js via PR for shared publication.`,
    );
    onApplyDecision(res.updatedSubmission, res.auditEvent);
  };

  const uniqueAuthorities = Array.from(
    new Map(RESPONSIBLE_OFFICES.map((o) => [o.authorityId, `${o.officeName} (${o.stateCode})`])).entries(),
  );

  return (
    <div className="ghst-stack">
      <section className="ghst-card" aria-labelledby="ghst-review-heading">
        <div className="ghst-stack-sm">
          <div>
            <h2 id="ghst-review-heading" className="ghst-section-title">{copy.reviewTitle}</h2>
            <p className="ghst-muted">{copy.reviewIntro}</p>
          </div>
          <div className="ghst-privacy-strip">
            <span className={`ghst-badge ${isAdmin ? 'ghst-badge--verified_current' : 'ghst-badge--neutral'}`}>
              Current Role: {isAdmin ? 'Admin (review actions enabled locally)' : 'Citizen / Guest (read-only queue)'}
            </span>
            <span className="ghst-small ghst-muted">
              Note: Client-side role gating prevents accidental edits; shared production enforcement requires backend / Firebase rules.
            </span>
          </div>
        </div>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-submit-proposal-heading">
        <h3 id="ghst-submit-proposal-heading" className="ghst-section-title">
          Submit a Public Circular or Correction Proposal (Queued Locally)
        </h3>
        <form onSubmit={handleSubmitProposal} className="ghst-stack-sm" noValidate>
          <div className="ghst-filter-grid">
            <div className="ghst-field ghst-field--wide">
              <label htmlFor="ghst-prop-title">Notice / Circular Title (required)</label>
              <input
                id="ghst-prop-title"
                type="text"
                className="ghst-input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Official circular title (no personal names)"
              />
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-prop-state">State Code</label>
              <input
                id="ghst-prop-state"
                type="text"
                className="ghst-input"
                value={form.stateCode}
                onChange={(e) => setForm({ ...form, stateCode: e.target.value.toUpperCase() })}
                maxLength={4}
              />
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-prop-authority">Authority</label>
              <select
                id="ghst-prop-authority"
                className="ghst-select"
                value={form.authorityId}
                onChange={(e) => setForm({ ...form, authorityId: e.target.value })}
              >
                {uniqueAuthorities.map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-prop-version">Version / Circular No. (required)</label>
              <input
                id="ghst-prop-version"
                type="text"
                className="ghst-input"
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                placeholder="e.g., 2.1"
              />
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-prop-date">Publication Date (optional)</label>
              <input
                id="ghst-prop-date"
                type="date"
                className="ghst-input"
                value={form.publicationDate}
                onChange={(e) => setForm({ ...form, publicationDate: e.target.value })}
              />
            </div>

            <div className="ghst-field">
              <label htmlFor="ghst-prop-change-type">Change Type</label>
              <select
                id="ghst-prop-change-type"
                className="ghst-select"
                value={form.changeType}
                onChange={(e) => setForm({ ...form, changeType: e.target.value })}
              >
                <option value="correction">Correction</option>
                <option value="new_circular">New Official Circular</option>
                <option value="stale_flag">Stale / Broken Link Flag</option>
                <option value="conflict_flag">Conflicting Source Flag</option>
                <option value="withdrawal">Withdrawn Notice</option>
              </select>
            </div>

            <div className="ghst-field ghst-field--wide">
              <label htmlFor="ghst-prop-url">Official HTTPS Source URL (required)</label>
              <input
                id="ghst-prop-url"
                type="url"
                className="ghst-input"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder="https://sjsa.maharashtra.gov.in/"
              />
            </div>
          </div>

          <div className="ghst-field">
            <label htmlFor="ghst-prop-summary">Factual Change Summary (min 20 chars, zero PII)</label>
            <textarea
              id="ghst-prop-summary"
              className="ghst-textarea"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              placeholder="State what changed and cite the official page section."
            />
          </div>

          {formErrors.length > 0 && (
            <div className="ghst-alert ghst-alert--danger" role="alert">
              <ul className="ghst-list">
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {formMessage && <p className="ghst-ok-text" role="status">{formMessage}</p>}

          <div className="ghst-toolbar">
            <button type="submit" className="ghst-btn ghst-btn--primary">
              Validate & Queue Locally
            </button>
          </div>
        </form>
      </section>

      <section className="ghst-card" aria-labelledby="ghst-queue-heading">
        <h3 id="ghst-queue-heading" className="ghst-section-title">
          Queued Review Items ({submissions.length})
        </h3>
        {reviewFeedback && <p className="ghst-small ghst-warn-text" role="status">{reviewFeedback}</p>}

        {submissions.length === 0 ? (
          <p className="ghst-muted">No local proposals queued yet.</p>
        ) : (
          <div className="ghst-stack-sm">
            {submissions.map((sub) => {
              const safeUrl = getSafeOfficialHref(sub.sourceUrl);
              return (
                <article key={sub.submissionId} className="ghst-subpanel">
                  <div className="ghst-badge-row">
                    <span className="ghst-badge ghst-badge--neutral">{sub.submissionId}</span>
                    <span className={`ghst-badge ${sub.reviewStatus === 'duplicate_flagged' ? 'ghst-badge--conflicting' : 'ghst-badge--aging'}`}>
                      {sub.reviewStatus}
                    </span>
                    <span className="ghst-badge ghst-badge--neutral">v{sub.version}</span>
                  </div>
                  <h4 className="ghst-record-title">{sub.title}</h4>
                  <p className="ghst-small ghst-muted">
                    {sub.stateCode} · {sub.authorityId} · Type: {sub.changeType}
                  </p>
                  <p className="ghst-small">{sub.summary}</p>
                  {safeUrl && (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ghst-ext-link"
                    >
                      Official Source ↗
                    </a>
                  )}
                  {sub.duplicateMatches?.length > 0 && (
                    <div className="ghst-alert ghst-alert--warn" role="alert">
                      <strong>Possible duplicate detected:</strong>{' '}
                      {sub.duplicateMatches.map((m) => `${m.id} (${m.title})`).join('; ')}
                    </div>
                  )}
                  {sub.reviewNote && (
                    <p className="ghst-small ghst-ok-text">
                      <strong>Recorded review note ({sub.reviewerLabel}):</strong> {sub.reviewNote}
                    </p>
                  )}

                  {isAdmin ? (
                    <div className="ghst-stack-sm ghst-admin-controls">
                      <div className="ghst-field">
                        <label htmlFor={`ghst-rat-${sub.submissionId}`}>
                          Admin rationale (required, min 10 chars)
                        </label>
                        <input
                          id={`ghst-rat-${sub.submissionId}`}
                          type="text"
                          className="ghst-input"
                          value={rationales[sub.submissionId] || ''}
                          onChange={(e) =>
                            setRationales((prev) => ({
                              ...prev,
                              [sub.submissionId]: e.target.value,
                            }))
                          }
                          placeholder="Verified against official department portal"
                        />
                      </div>
                      <div className="ghst-toolbar">
                        <button
                          type="button"
                          className="ghst-btn ghst-btn--primary"
                          onClick={() => handleDecision(sub, 'approved_for_pr')}
                        >
                          Approve for PR
                        </button>
                        <button
                          type="button"
                          className="ghst-btn ghst-btn--secondary"
                          onClick={() => handleDecision(sub, 'needs_correction')}
                        >
                          Request Correction
                        </button>
                        <button
                          type="button"
                          className="ghst-btn ghst-btn--danger-outline"
                          onClick={() => handleDecision(sub, 'rejected')}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="ghst-small ghst-muted">
                      Read-only: Sign in with an authorized <strong>admin</strong> role to record review decisions.
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {auditLog.length > 0 && (
        <section className="ghst-card" aria-labelledby="ghst-review-audit-heading">
          <h3 id="ghst-review-audit-heading" className="ghst-section-title">
            Local Admin Review Audit Trail ({auditLog.length})
          </h3>
          <ol className="ghst-timeline">
            {auditLog.map((evt) => (
              <li key={evt.eventId}>
                <strong>{evt.decision}</strong> on {evt.submissionId} — {evt.timestamp} by {evt.reviewerLabel}: {evt.rationale}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
