/**
 * @file AdminReviewPanel.jsx
 * @description Public information correction submission form (validation + duplicate
 * detection) and role-aware administrative review queue using Civic Help Setu's
 * shared accessControl service (roleOf / getCurrentActor / subscribeActor).
 */

import { useEffect, useMemo, useState } from 'react';
import { getCurrentActor, roleOf, subscribeActor } from '../../services/accessControl.js';
import {
  createPublicInfoSubmission,
  detectSubmissionDuplicates,
  getDistrictOptions,
  getStateOptions,
  reviewPublicInfoSubmission,
} from './engine.js';
import { getSafeHttpsUrl } from './privacy.js';
import { ADMIN_SUBMISSION_STATUSES, DEFAULT_REFERENCE_DATE } from './schema.js';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const REVIEW_ACTIONS = [
  { id: ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR, label: 'Approve for PR Draft' },
  { id: ADMIN_SUBMISSION_STATUSES.DUPLICATE, label: 'Mark Duplicate' },
  { id: ADMIN_SUBMISSION_STATUSES.NEEDS_CORRECTION, label: 'Request Correction' },
  { id: ADMIN_SUBMISSION_STATUSES.FLAGGED_CONFLICTING, label: 'Flag Conflicting' },
  { id: ADMIN_SUBMISSION_STATUSES.REJECTED, label: 'Reject' },
];

export default function AdminReviewPanel({
  submissions = [],
  auditEvents = [],
  catalogRecords = [],
  onAddSubmission,
  onApplyReviewDecision,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [actor, setActor] = useState(() => getCurrentActor());
  useEffect(() => subscribeActor(() => setActor(getCurrentActor())), []);

  const currentRole = actor ? roleOf(actor) : 'guest';
  const isAdmin = currentRole === 'admin';

  const [stateCode, setStateCode] = useState('UP');
  const [district, setDistrict] = useState('Lucknow');
  const [category, setCategory] = useState('source_update');
  const [targetCode, setTargetCode] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [officialUrl, setOfficialUrl] = useState('https://fcs.up.gov.in/');
  const [publicationDate, setPublicationDate] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});

  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(
    () => getDistrictOptions(stateCode, catalogRecords),
    [stateCode, catalogRecords],
  );

  const liveDuplicates = useMemo(() => {
    if (!title && !targetCode && !officialUrl) return [];
    return detectSubmissionDuplicates(
      { stateCode, targetCode, officialUrl, category, title, summary },
      submissions,
      catalogRecords,
    );
  }, [stateCode, targetCode, officialUrl, category, title, summary, submissions, catalogRecords]);

  const handleSubmit = (event) => {
    event.preventDefault();
    const res = createPublicInfoSubmission(
      { stateCode, district, category, targetCode, title, summary, officialUrl, publicationDate },
      submissions,
      catalogRecords,
      referenceDate,
    );
    if (!res.ok) {
      setFormErrors(res.errors);
      setFeedback('');
      return;
    }
    setFormErrors([]);
    onAddSubmission(res.submission);
    setTitle('');
    setSummary('');
    setTargetCode('');
    setPublicationDate('');
    setFeedback(
      res.submission.duplicateMatches.length > 0
        ? `Queued locally for review with ${res.submission.duplicateMatches.length} duplicate warning(s).`
        : 'Queued locally for authorised admin review. Public records are NOT changed automatically.',
    );
  };

  const handleReview = (sub, decision) => {
    const note = reviewNotes[sub.submissionId] || '';
    const res = reviewPublicInfoSubmission(sub, decision, { note, actor });
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    onApplyReviewDecision(res.submission, res.auditEvent);
    setFeedback(`Recorded "${formatLabel(decision)}" for ${sub.submissionId}. Catalog unchanged until PR review.`);
  };

  return (
    <div className="spds-stack">
      <section className="spds-card" aria-labelledby="spds-submit-heading">
        <h2 id="spds-submit-heading">Submit Public Notice or Directory Correction (Local Queue)</h2>
        <p className="spds-muted">
          Use this only to flag publicly published government notices, outdated FPS metadata, or conflicting circulars — never submit personal complaints, Aadhaar, phone numbers, or ration card numbers.
        </p>

        <form className="spds-stack-sm" onSubmit={handleSubmit} noValidate>
          <div className="spds-filter-grid">
            <div className="spds-field">
              <label htmlFor="spds-sub-state">State / UT Authority *</label>
              <select
                id="spds-sub-state"
                value={stateCode}
                onChange={(e) => {
                  setStateCode(e.target.value);
                  setDistrict('');
                }}
              >
                {stateOptions.map((s) => (
                  <option key={s.stateCode} value={s.stateCode}>{s.stateName}</option>
                ))}
              </select>
            </div>

            <div className="spds-field">
              <label htmlFor="spds-sub-district">District *</label>
              <select id="spds-sub-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
                <option value="">Select district</option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="spds-field">
              <label htmlFor="spds-sub-cat">Submission Type</label>
              <select id="spds-sub-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="source_update">Updated official notice URL</option>
                <option value="stale_record">Outdated / stale record</option>
                <option value="conflicting_notice">Conflicting circular</option>
                <option value="withdrawn_order">Withdrawn / superseded order</option>
                <option value="directory_correction">FPS directory correction</option>
              </select>
            </div>

            <div className="spds-field">
              <label htmlFor="spds-sub-code">Target FPS / Document Code (optional)</label>
              <input
                id="spds-sub-code"
                type="text"
                value={targetCode}
                onChange={(e) => setTargetCode(e.target.value)}
                placeholder="e.g., UP-FPS-401-LKO"
              />
            </div>

            <div className="spds-field">
              <label htmlFor="spds-sub-url">Official HTTPS Source URL *</label>
              <input
                id="spds-sub-url"
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="spds-field">
              <label htmlFor="spds-sub-date">Publication Date (optional)</label>
              <input
                id="spds-sub-date"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
              />
            </div>
          </div>

          <div className="spds-field">
            <label htmlFor="spds-sub-title">Short Title *</label>
            <input
              id="spds-sub-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Revised monthly distribution cycle notice for Lucknow"
            />
          </div>

          <div className="spds-field">
            <label htmlFor="spds-sub-summary">Plain-Language Summary *</label>
            <textarea
              id="spds-sub-summary"
              rows={2}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Summarize what changed on the official portal. Sensitive identifiers are auto-redacted."
            />
          </div>

          {liveDuplicates.length > 0 && (
            <div className="spds-banner spds-banner--warn" role="status">
              <strong>Possible duplicate(s) detected ({liveDuplicates.length}):</strong>
              <ul>
                {liveDuplicates.slice(0, 3).map((m) => (
                  <li key={`${m.matchType}-${m.matchId}`}>
                    {m.title} — score {Math.round(m.score * 100)}% ({m.reasons.map(formatLabel).join(', ')})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {formErrors.length > 0 && (
            <div className="spds-banner spds-banner--danger" role="alert">
              <ul>
                {formErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <button type="submit" className="spds-btn spds-btn--primary">
            Queue Public Info Proposal Locally
          </button>
        </form>

        {feedback && (
          <p className="spds-muted" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
      </section>

      <section className="spds-card" aria-labelledby="spds-queue-heading">
        <div className="spds-section-head">
          <div>
            <h2 id="spds-queue-heading">Role-Aware Administrative Review Queue</h2>
            <p className="spds-muted">
              Current verified session role (via <code>accessControl.roleOf</code>):{' '}
              <strong>{currentRole}</strong>. Real shared enforcement requires backend/Firebase rules; approvals prepare PR review notes and never silently alter government data.
            </p>
          </div>
          <span className={`spds-badge ${isAdmin ? 'spds-badge--verified' : 'spds-badge--neutral'}`}>
            {isAdmin ? 'Admin review enabled' : 'Read-only (admin required)'}
          </span>
        </div>

        {!isAdmin && (
          <div className="spds-banner spds-banner--info" role="status">
            Administrative approval, conflict flagging, and duplicate disposition actions are restricted to signed-in <strong>admin</strong> accounts. Citizen and guest roles cannot grant themselves review permissions.
          </div>
        )}

        {submissions.length === 0 ? (
          <p className="spds-muted">No public information proposals queued yet.</p>
        ) : (
          <div className="spds-stack-sm">
            {submissions.map((sub) => {
              const safeUrl = getSafeHttpsUrl(sub.officialUrl);
              return (
                <article key={sub.submissionId} className="spds-record-card">
                  <div className="spds-record-card__top">
                    <span className="spds-badge spds-badge--info">{formatLabel(sub.status)}</span>
                    <span className="spds-badge spds-badge--neutral">{sub.stateCode} · {sub.district}</span>
                    {sub.duplicateMatches?.length > 0 && (
                      <span className="spds-badge spds-badge--conflicting">
                        {sub.duplicateMatches.length} duplicate signal(s)
                      </span>
                    )}
                  </div>
                  <h3>{sub.title}</h3>
                  <p>{sub.summary}</p>
                  <p className="spds-muted">
                    Code: {sub.targetCode} · Published: {sub.publicationDate || 'Unavailable'} ·{' '}
                    {safeUrl ? (
                      <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                        Official source
                      </a>
                    ) : (
                      'Invalid URL'
                    )}
                  </p>
                  {isAdmin && (
                    <div className="spds-stack-sm spds-no-print">
                      <div className="spds-field">
                        <label htmlFor={`note-${sub.submissionId}`}>Reviewer note (zero PII)</label>
                        <input
                          id={`note-${sub.submissionId}`}
                          type="text"
                          value={reviewNotes[sub.submissionId] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [sub.submissionId]: e.target.value }))
                          }
                          placeholder="Explain source check or duplicate match..."
                        />
                      </div>
                      <div className="spds-inline-controls">
                        {REVIEW_ACTIONS.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            className="spds-btn spds-btn--ghost spds-btn--sm"
                            onClick={() => handleReview(sub, action.id)}
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {auditEvents.length > 0 && (
          <details className="spds-table-disclosure" open>
            <summary>Administrative Review Audit Trail ({auditEvents.length})</summary>
            <ol className="spds-event-log">
              {auditEvents.map((evt) => (
                <li key={evt.eventId}>
                  <strong>{formatLabel(evt.decision)}</strong> on {evt.submissionId} by {evt.actorId} ({evt.actorRole}) ·{' '}
                  <time dateTime={evt.timestamp}>{evt.timestamp}</time>
                  <div>{evt.note}</div>
                </li>
              ))}
            </ol>
          </details>
        )}
      </section>
    </div>
  );
}
