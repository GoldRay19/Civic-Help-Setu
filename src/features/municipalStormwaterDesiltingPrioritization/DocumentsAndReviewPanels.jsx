/**
 * @file DocumentsAndReviewPanels.jsx
 * @description Tab 4 (Document provenance, active/superseded/withdrawn lifecycle,
 * side-by-side version comparison, plain-language glossary) and Tab 5 (Public
 * info update submission with validation & duplicate detection, plus role-aware
 * Admin Review Queue reusing Civic Help Setu's accessControl service).
 */

import { useEffect, useMemo, useState } from 'react';
import { getCurrentActor, roleOf, subscribeActor } from '../../services/accessControl.js';
import { PLAIN_LANGUAGE_GLOSSARY, SOURCE_DOCUMENTS } from './catalog.js';
import {
  compareDocumentVersions,
  createPublicInfoSubmission,
  detectSubmissionDuplicates,
  evaluateFreshness,
  getDistrictOptions,
  getStateOptions,
  reviewPublicInfoSubmission,
} from './engine.js';
import { getSafeHttpsUrl } from './privacy.js';
import { ADMIN_SUBMISSION_STATUSES, DEFAULT_REFERENCE_DATE, DOCUMENT_LIFECYCLE } from './schema.js';

function formatLabel(value) {
  return String(value || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function DocumentsAndVersionsPanel({ copy, referenceDate = DEFAULT_REFERENCE_DATE }) {
  const [lifecycleFilter, setLifecycleFilter] = useState('');
  const [leftDocId, setLeftDocId] = useState('doc-bmc-swd-2026-v1');
  const [rightDocId, setRightDocId] = useState('doc-bmc-swd-2026-v2');

  const filteredDocs = useMemo(
    () =>
      SOURCE_DOCUMENTS.filter(
        (doc) => !lifecycleFilter || doc.lifecycleState === lifecycleFilter,
      ),
    [lifecycleFilter],
  );

  const leftDoc = SOURCE_DOCUMENTS.find((d) => d.documentId === leftDocId) || SOURCE_DOCUMENTS[0];
  const rightDoc = SOURCE_DOCUMENTS.find((d) => d.documentId === rightDocId) || SOURCE_DOCUMENTS[1];
  const diff = useMemo(() => compareDocumentVersions(leftDoc, rightDoc), [leftDoc, rightDoc]);

  return (
    <div className="msw-stack">
      <section className="msw-panel" aria-labelledby="msw-docs-heading">
        <div className="msw-panel__header">
          <div>
            <h2 id="msw-docs-heading">Document & Notice Provenance Registry</h2>
            <p className="msw-muted msw-small">
              Superseded and withdrawn notices stay visible for historical audit continuity and are flagged explicitly.
            </p>
          </div>
          <div className="msw-field">
            <label htmlFor="msw-doc-lifecycle">Lifecycle Filter</label>
            <select
              id="msw-doc-lifecycle"
              value={lifecycleFilter}
              onChange={(e) => setLifecycleFilter(e.target.value)}
            >
              <option value="">All Lifecycle States</option>
              <option value={DOCUMENT_LIFECYCLE.ACTIVE}>Active</option>
              <option value={DOCUMENT_LIFECYCLE.SUPERSEDED}>Superseded</option>
              <option value={DOCUMENT_LIFECYCLE.WITHDRAWN}>Withdrawn</option>
            </select>
          </div>
        </div>

        <div className="msw-card-grid">
          {filteredDocs.map((doc) => {
            const freshness = evaluateFreshness(
              {
                lastVerifiedAt: doc.lastVerifiedAt,
                freshnessOverride: doc.freshnessOverride,
                officialUrl: doc.url,
              },
              referenceDate,
            );
            const safeUrl = getSafeHttpsUrl(doc.url, { officialOnly: true });
            return (
              <article key={doc.documentId} className="msw-card">
                <div className="msw-badge-row">
                  <span className={`msw-badge msw-badge--doc-${doc.lifecycleState}`}>
                    {formatLabel(doc.lifecycleState)}
                  </span>
                  <span className={`msw-badge msw-badge--fresh-${freshness.status}`}>
                    {formatLabel(freshness.status)}
                  </span>
                  <span className="msw-badge msw-badge--neutral">{doc.version}</span>
                </div>
                <h3>{doc.title}</h3>
                <p className="msw-small msw-muted">
                  <strong>Publisher:</strong> {doc.publisher} · <strong>Authority:</strong> <code>{doc.authorityId}</code>
                </p>
                <p className="msw-small">{doc.summary}</p>
                <p className="msw-small msw-muted">
                  Published: {doc.publicationDate || copy.unavailableText} · Effective:{' '}
                  {doc.effectiveDate || copy.unavailableText} · Last verified: {doc.lastVerifiedAt || copy.unavailableText}
                </p>
                {doc.lifecycleState === DOCUMENT_LIFECYCLE.SUPERSEDED && doc.supersededById && (
                  <p className="msw-small msw-notice msw-notice--warn" role="alert">
                    Superseded by <code>{doc.supersededById}</code> — compare versions below before relying on dates.
                  </p>
                )}
                {doc.lifecycleState === DOCUMENT_LIFECYCLE.WITHDRAWN && (
                  <p className="msw-small msw-notice msw-notice--danger" role="alert">
                    Withdrawn: {doc.withdrawnReason}
                  </p>
                )}
                {safeUrl && (
                  <a className="msw-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                    Open Official Source ↗
                  </a>
                )}
              </article>
            );
          })}
        </div>
      </section>

      <section className="msw-panel" aria-labelledby="msw-diff-heading">
        <h3 id="msw-diff-heading">Side-by-Side Notice Version Comparison</h3>
        <div className="msw-filter-grid">
          <div className="msw-field">
            <label htmlFor="msw-diff-left">Baseline Notice (Version A)</label>
            <select id="msw-diff-left" value={leftDocId} onChange={(e) => setLeftDocId(e.target.value)}>
              {SOURCE_DOCUMENTS.map((doc) => (
                <option key={doc.documentId} value={doc.documentId}>
                  {doc.title} ({doc.version})
                </option>
              ))}
            </select>
          </div>
          <div className="msw-field">
            <label htmlFor="msw-diff-right">Comparison Notice (Version B)</label>
            <select id="msw-diff-right" value={rightDocId} onChange={(e) => setRightDocId(e.target.value)}>
              {SOURCE_DOCUMENTS.map((doc) => (
                <option key={doc.documentId} value={doc.documentId}>
                  {doc.title} ({doc.version})
                </option>
              ))}
            </select>
          </div>
        </div>

        {diff.comparable && !diff.sameAuthority && (
          <div className="msw-alert msw-alert--warn" role="alert">
            Warning: You are comparing notices from different authorities ({leftDoc.authorityId} vs {rightDoc.authorityId}). Rules may not be comparable.
          </div>
        )}

        <div className="msw-table-wrap">
          <table className="msw-table">
            <caption>Side-by-side comparison of selected stormwater source notices</caption>
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">{leftDoc.version} ({leftDoc.documentId})</th>
                <th scope="col">{rightDoc.version} ({rightDoc.documentId})</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              {diff.rows.map((row) => (
                <tr key={row.key} className={row.changed ? 'msw-row-changed' : ''}>
                  <th scope="row">{row.label}</th>
                  <td>{row.left}</td>
                  <td>{row.right}</td>
                  <td>{row.changed ? 'Changed' : 'Same'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {(diff.addedProvisions.length > 0 || diff.removedProvisions.length > 0) && (
          <div className="msw-two-col msw-mt">
            <div className="msw-card msw-card--warn">
              <h4>Removed / Replaced Clauses</h4>
              <ul className="msw-list">
                {diff.removedProvisions.length === 0 ? (
                  <li>None</li>
                ) : (
                  diff.removedProvisions.map((item) => <li key={item}>{item}</li>)
                )}
              </ul>
            </div>
            <div className="msw-card msw-card--ok">
              <h4>Added / Updated Clauses</h4>
              <ul className="msw-list">
                {diff.addedProvisions.length === 0 ? (
                  <li>None</li>
                ) : (
                  diff.addedProvisions.map((item) => <li key={item}>{item}</li>)
                )}
              </ul>
            </div>
          </div>
        )}
      </section>

      <section className="msw-panel" aria-labelledby="msw-glossary-heading">
        <h3 id="msw-glossary-heading">Plain-Language Stormwater Glossary</h3>
        <dl className="msw-glossary-grid">
          {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
            <div key={entry.term} className="msw-card">
              <dt><strong>{entry.term}</strong></dt>
              <dd className="msw-small">{entry.plainMeaning}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}

const REVIEW_ACTIONS = [
  { id: ADMIN_SUBMISSION_STATUSES.APPROVED_FOR_CATALOG_PR, label: 'Approve for PR Draft' },
  { id: ADMIN_SUBMISSION_STATUSES.DUPLICATE, label: 'Mark Duplicate' },
  { id: ADMIN_SUBMISSION_STATUSES.NEEDS_CORRECTION, label: 'Request Correction' },
  { id: ADMIN_SUBMISSION_STATUSES.FLAGGED_CONFLICTING, label: 'Flag Conflicting' },
  { id: ADMIN_SUBMISSION_STATUSES.REJECTED, label: 'Reject' },
];

export function AdminReviewPanel({
  submissions = [],
  auditEvents = [],
  catalogRecords = [],
  onAddSubmission,
  onApplyReviewDecision,
}) {
  const [actor, setActor] = useState(() => getCurrentActor());
  useEffect(() => subscribeActor(() => setActor(getCurrentActor())), []);

  const currentRole = actor ? roleOf(actor) : 'guest';
  const isAdmin = currentRole === 'admin';

  const [stateCode, setStateCode] = useState('MH');
  const [district, setDistrict] = useState('Mumbai');
  const [category, setCategory] = useState('asset_metadata_update');
  const [assetCode, setAssetCode] = useState('');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [officialUrl, setOfficialUrl] = useState('https://portal.mcgm.gov.in/');
  const [publicationDate, setPublicationDate] = useState('');
  const [formErrors, setFormErrors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});

  const stateOptions = useMemo(() => getStateOptions(), []);
  const districtOptions = useMemo(() => getDistrictOptions(stateCode), [stateCode]);

  const liveDuplicates = useMemo(() => {
    if (!title.trim() && !assetCode.trim()) return [];
    return detectSubmissionDuplicates(
      { stateCode, title, assetCode, officialUrl },
      { catalogRecords, existingSubmissions: submissions },
    );
  }, [stateCode, title, assetCode, officialUrl, catalogRecords, submissions]);

  const handleSubmitProposal = (event) => {
    event.preventDefault();
    const res = createPublicInfoSubmission(
      {
        stateCode,
        district,
        category,
        assetCode,
        title,
        summary,
        officialUrl,
        publicationDate,
      },
      { catalogRecords, existingSubmissions: submissions },
    );
    if (!res.ok) {
      setFormErrors(res.errors);
      setFeedback('');
      return;
    }
    setFormErrors([]);
    onAddSubmission?.(res.submission);
    setTitle('');
    setSummary('');
    setAssetCode('');
    setPublicationDate('');
    setFeedback(
      `Queued local proposal ${res.submission.submissionId} for maintainer review. Catalog files are never modified automatically.`,
    );
  };

  const handleDecision = (submission, decision) => {
    const res = reviewPublicInfoSubmission(submission, {
      actor,
      decision,
      note: reviewNotes[submission.submissionId] || '',
    });
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    onApplyReviewDecision?.(res.submission, res.auditEvent);
    setReviewNotes((prev) => ({ ...prev, [submission.submissionId]: '' }));
    setFeedback(`Recorded admin review decision "${decision}" for ${submission.submissionId}.`);
  };

  return (
    <div className="msw-stack">
      <section className="msw-panel" aria-labelledby="msw-submit-info-heading">
        <h2 id="msw-submit-info-heading">Submit Public Stormwater Source Update (Local Queue)</h2>
        <p className="msw-muted msw-small">
          Propose corrections for stale URLs, superseded notices, or newly published municipal asset tables. Proposals stay in this browser queue for maintainer review — no unofficial server endpoint is called.
        </p>

        {formErrors.length > 0 && (
          <div className="msw-alert msw-alert--danger" role="alert">
            <ul>
              {formErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {feedback && (
          <div className="msw-alert msw-alert--ok" role="status" aria-live="polite">
            {feedback}
          </div>
        )}

        <form onSubmit={handleSubmitProposal} className="msw-stack" noValidate>
          <div className="msw-filter-grid">
            <div className="msw-field">
              <label htmlFor="msw-sub-state">State / UT</label>
              <select
                id="msw-sub-state"
                value={stateCode}
                onChange={(e) => {
                  const next = e.target.value;
                  setStateCode(next);
                  setDistrict(getDistrictOptions(next)[0] || '');
                }}
              >
                {stateOptions.map((st) => (
                  <option key={st.stateCode} value={st.stateCode}>
                    {st.stateName}
                  </option>
                ))}
              </select>
            </div>
            <div className="msw-field">
              <label htmlFor="msw-sub-district">District</label>
              <select id="msw-sub-district" value={district} onChange={(e) => setDistrict(e.target.value)}>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="msw-field">
              <label htmlFor="msw-sub-cat">Update Category</label>
              <select id="msw-sub-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="asset_metadata_update">Asset metadata update</option>
                <option value="notice_superseded_or_withdrawn">Notice superseded / withdrawn</option>
                <option value="authority_boundary_conflict">Authority boundary conflict</option>
                <option value="broken_or_moved_url">Broken or moved official URL</option>
              </select>
            </div>
            <div className="msw-field">
              <label htmlFor="msw-sub-code">Related Asset / Drain Code (optional)</label>
              <input
                id="msw-sub-code"
                type="text"
                value={assetCode}
                onChange={(e) => setAssetCode(e.target.value)}
                placeholder="e.g. BMC-SWD-KW-TRK-01"
              />
            </div>
            <div className="msw-field">
              <label htmlFor="msw-sub-url">Official .gov.in / .nic.in Source URL *</label>
              <input
                id="msw-sub-url"
                type="url"
                value={officialUrl}
                onChange={(e) => setOfficialUrl(e.target.value)}
                placeholder="https://portal.mcgm.gov.in/"
              />
            </div>
            <div className="msw-field">
              <label htmlFor="msw-sub-pubdate">Publication Date (optional)</label>
              <input
                id="msw-sub-pubdate"
                type="date"
                value={publicationDate}
                onChange={(e) => setPublicationDate(e.target.value)}
              />
            </div>
          </div>

          <div className="msw-field">
            <label htmlFor="msw-sub-title">Proposal Title *</label>
            <input
              id="msw-sub-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Concise summary of the official public notice update"
            />
          </div>

          <div className="msw-field">
            <label htmlFor="msw-sub-summary">Factual Update Summary *</label>
            <textarea
              id="msw-sub-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Cite what changed in the official circular without personal identifiers."
            />
          </div>

          {liveDuplicates.length > 0 && (
            <div className="msw-alert msw-alert--warn" role="status">
              <strong>Possible Duplicate(s) Detected:</strong>
              <ul>
                {liveDuplicates.map((dup) => (
                  <li key={`${dup.kind}-${dup.refId}`}>
                    <code>{dup.refId}</code> — {dup.title} ({dup.reason})
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <button type="submit" className="msw-btn msw-btn--primary">
              Queue Public Info Proposal
            </button>
          </div>
        </form>
      </section>

      <section className="msw-panel" aria-labelledby="msw-admin-queue-heading">
        <div className="msw-panel__header">
          <div>
            <h2 id="msw-admin-queue-heading">Role-Aware Administrative Review Queue</h2>
            <p className="msw-muted msw-small">
              Current session role: <strong>{currentRole}</strong>.{' '}
              {isAdmin
                ? 'Admin review controls unlocked (local PR-draft note only; never silently mutates catalog.js).'
                : 'Read-only view: only authenticated admin sessions can record review decisions.'}
            </p>
          </div>
        </div>

        {submissions.length === 0 ? (
          <p className="msw-muted">No public info proposals queued yet.</p>
        ) : (
          <div className="msw-stack">
            {submissions.map((sub) => {
              const safeUrl = getSafeHttpsUrl(sub.officialUrl, { officialOnly: true });
              return (
                <article key={sub.submissionId} className="msw-card">
                  <div className="msw-badge-row">
                    <span className="msw-badge msw-badge--neutral">{formatLabel(sub.status)}</span>
                    <span className="msw-badge msw-badge--neutral">
                      {sub.stateCode}/{sub.district}
                    </span>
                    {sub.duplicateMatches?.length > 0 && (
                      <span className="msw-badge msw-badge--fresh-conflicting">
                        {sub.duplicateMatches.length} Duplicate Warning(s)
                      </span>
                    )}
                  </div>
                  <h3>{sub.title}</h3>
                  <p className="msw-small">{sub.summary}</p>
                  <p className="msw-small msw-muted">
                    ID: <code>{sub.submissionId}</code> · Category: {formatLabel(sub.category)} · Submitted:{' '}
                    {sub.submittedAt}
                  </p>
                  {safeUrl && (
                    <a className="msw-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                      Inspect Submitted Official URL ↗
                    </a>
                  )}
                  {sub.prDraftNote && (
                    <p className="msw-small msw-notice msw-notice--info">{sub.prDraftNote}</p>
                  )}

                  {isAdmin && (
                    <div className="msw-transition-box msw-mt">
                      <div className="msw-field">
                        <label htmlFor={`msw-rev-note-${sub.submissionId}`}>Reviewer Note</label>
                        <input
                          id={`msw-rev-note-${sub.submissionId}`}
                          type="text"
                          value={reviewNotes[sub.submissionId] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [sub.submissionId]: e.target.value }))
                          }
                          placeholder="Reason for approval, duplicate flag, or rejection"
                        />
                      </div>
                      <div className="msw-btn-row">
                        {REVIEW_ACTIONS.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            className="msw-btn msw-btn--secondary"
                            onClick={() => handleDecision(sub, action.id)}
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
          <div className="msw-mt">
            <h3>Review Audit Trail</h3>
            <ol className="msw-audit-list">
              {auditEvents.map((evt) => (
                <li key={evt.eventId} className="msw-small">
                  <strong>{evt.action}</strong> → <code>{evt.toStatus}</code> ({evt.actorRole}) · {evt.timestamp}
                  <br />
                  <span className="msw-muted">Source: {evt.sourceAttribution} — {evt.note}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
    </div>
  );
}
