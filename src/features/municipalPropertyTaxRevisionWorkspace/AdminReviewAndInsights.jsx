import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, History, ShieldAlert } from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { PLAIN_LANGUAGE_GLOSSARY } from './catalog.js';
import { compareDocumentVersions, detectDuplicateSubmission, getAuditTimeline } from './engine.js';
import { ROLES, detectSensitiveData, hasPermission, PERMISSIONS, safeHttpsUrl } from './privacy.js';
import { DOCUMENT_STATES, RECORD_TYPES, REVIEW_STATUSES } from './schema.js';

export function ProvenanceAndTimelinePanel({
  copy,
  documents,
  authorities,
  events,
  selectedOlderDocId,
  selectedNewerDocId,
  onSelectOlderDoc,
  onSelectNewerDoc,
  timelineAuthorityId,
  onTimelineAuthorityChange,
}) {
  const olderDoc = documents.find((d) => d.id === selectedOlderDocId) || null;
  const newerDoc = documents.find((d) => d.id === selectedNewerDocId) || null;
  const diff = compareDocumentVersions(olderDoc, newerDoc);
  const timeline = getAuditTimeline(events, { authorityId: timelineAuthorityId });

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-diff-heading">
        <h2 id="mptx-diff-heading" className="mptx-card__title">
          Document Provenance &amp; Version Comparison
        </h2>
        <p className="mptx-muted">
          Compare two notice or circular versions side by side. Superseded and withdrawn records remain visible for transparency.
        </p>

        <div className="mptx-grid mptx-grid--2">
          <label className="mptx-field" htmlFor="mptx-older-doc">
            <span>Baseline / Earlier Document</span>
            <select
              id="mptx-older-doc"
              value={selectedOlderDocId}
              onChange={(event) => onSelectOlderDoc(event.target.value)}
            >
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.noticeCode} (v{doc.version}) [{copy.documentStateLabels[doc.documentState]}]
                </option>
              ))}
            </select>
          </label>
          <label className="mptx-field" htmlFor="mptx-newer-doc">
            <span>Comparison / Newer Document</span>
            <select
              id="mptx-newer-doc"
              value={selectedNewerDocId}
              onChange={(event) => onSelectNewerDoc(event.target.value)}
            >
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.noticeCode} (v{doc.version}) [{copy.documentStateLabels[doc.documentState]}]
                </option>
              ))}
            </select>
          </label>
        </div>

        {diff.valid && !diff.sameAuthority && (
          <div className="mptx-callout mptx-callout--warning" role="alert">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>
              <strong>Cross-authority comparison warning:</strong> These documents belong to different municipalities. Do not apply rules from one city to another.
            </span>
          </div>
        )}

        {diff.valid && (
          <>
            <p className="mptx-result-meta">
              Summary: <strong>{diff.summary.changed}</strong> changed ·{' '}
              <strong>{diff.summary.added}</strong> added ·{' '}
              <strong>{diff.summary.removed}</strong> removed ·{' '}
              <strong>{diff.summary.unchanged}</strong> unchanged
            </p>
            <div className="mptx-table-wrap">
              <table className="mptx-table">
                <caption>Version comparison between {olderDoc.noticeCode} and {newerDoc.noticeCode}</caption>
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">{olderDoc.noticeCode}</th>
                    <th scope="col">{newerDoc.noticeCode}</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.rows.map((row) => (
                    <tr key={row.key} className={`mptx-diff-row--${row.changeType}`}>
                      <th scope="row">{row.label}</th>
                      <td>{row.olderValue}</td>
                      <td>{row.newerValue}</td>
                      <td>
                        <span className={`mptx-badge mptx-badge--${row.changeType === 'unchanged' ? 'neutral' : 'warning'}`}>
                          {row.changeType}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="mptx-card" aria-labelledby="mptx-timeline-heading">
        <div className="mptx-section-head">
          <div>
            <h2 id="mptx-timeline-heading" className="mptx-card__title">
              <History size={18} aria-hidden="true" /> Auditable Public-Record Event History
            </h2>
            <p className="mptx-muted">
              Every entry below records a verified editorial/public-source change with source attribution and timestamp. This is NOT live government case status.
            </p>
          </div>
          <label className="mptx-field mptx-field--compact" htmlFor="mptx-tl-authority">
            <span>Filter by authority</span>
            <select
              id="mptx-tl-authority"
              value={timelineAuthorityId}
              onChange={(event) => onTimelineAuthorityChange(event.target.value)}
            >
              <option value="ALL">All Authorities</option>
              {authorities.map((auth) => (
                <option key={auth.id} value={auth.id}>{auth.shortName}</option>
              ))}
            </select>
          </label>
        </div>

        {timeline.length === 0 ? (
          <EmptyState title="No events for this filter" message="Select another authority to view recorded provenance events." />
        ) : (
          <ol className="mptx-timeline">
            {timeline.map((evt) => {
              const auth = authorities.find((a) => a.id === evt.authorityId);
              return (
                <li key={evt.id} className="mptx-timeline__item">
                  <div className="mptx-timeline__head">
                    <strong>{auth?.shortName || evt.authorityId}</strong> · <code>{evt.eventType}</code>
                    <time dateTime={evt.timestamp}>{evt.timestamp}</time>
                  </div>
                  <p>{evt.summary}</p>
                  <p className="mptx-muted">
                    Source attribution: {evt.sourceAttribution} · Recorded by: {evt.recordedByRole} ·{' '}
                    <span className="mptx-badge mptx-badge--info">Public Log (Not Live Gov Status)</span>
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}

export function AdminReviewPanel({
  role,
  onRoleChange,
  authorities,
  records,
  submissions,
  onStageSubmission,
  onTransitionSubmission,
}) {
  const [form, setForm] = useState({
    authorityId: authorities[0]?.id || '',
    recordType: RECORD_TYPES.OBJECTION_PROCEDURE,
    noticeCode: '',
    title: '',
    summary: '',
    sourceUrl: '',
    publicationDate: '',
  });
  const [formFeedback, setFormFeedback] = useState({ errors: [], message: '', duplicateReport: null });
  const [noteById, setNoteById] = useState({});

  const liveSensitiveHits = [
    ...detectSensitiveData(form.title),
    ...detectSensitiveData(form.summary),
  ];

  const handleSubmit = (event) => {
    event.preventDefault();
    const res = onStageSubmission(form);
    if (!res.valid) {
      setFormFeedback({ errors: res.errors, message: '', duplicateReport: res.duplicateReport });
    } else {
      setFormFeedback({
        errors: [],
        message: res.duplicateReport.isProbableDuplicate
          ? `Submission queued with probable duplicate alert (${res.duplicateReport.matches.length} match in same authority).`
          : 'Public update queued locally for review.',
        duplicateReport: res.duplicateReport,
      });
      setForm((prev) => ({ ...prev, noticeCode: '', title: '', summary: '', sourceUrl: '', publicationDate: '' }));
    }
  };

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-admin-heading">
        <div className="mptx-section-head">
          <div>
            <h2 id="mptx-admin-heading" className="mptx-card__title">
              Role-Aware Public Information Review Queue
            </h2>
            <p className="mptx-muted">
              Client-side demonstration of Civic Help Setu&apos;s moderation controls (validation, duplicate detection, and RBAC transitions). No government database is modified.
            </p>
          </div>
          <label className="mptx-field mptx-field--compact" htmlFor="mptx-role-select">
            <span>Active view role</span>
            <select id="mptx-role-select" value={role} onChange={(event) => onRoleChange(event.target.value)}>
              <option value={ROLES.CITIZEN}>Citizen (Submit Only)</option>
              <option value={ROLES.REVIEWER}>Reviewer / Editor</option>
              <option value={ROLES.ADMIN}>Administrator</option>
            </select>
          </label>
        </div>

        <form className="mptx-form" onSubmit={handleSubmit}>
          <h3>Submit a Public-Source Update (Local Queue)</h3>
          {liveSensitiveHits.length > 0 && (
            <div className="mptx-callout mptx-callout--warning" role="alert">
              <ShieldAlert size={16} aria-hidden="true" />
              <span>Sensitive pattern detected ({Array.from(new Set(liveSensitiveHits)).join(', ')}). Text will be redacted automatically.</span>
            </div>
          )}
          {formFeedback.errors.length > 0 && (
            <div className="mptx-callout mptx-callout--danger" role="alert">
              <AlertTriangle size={16} aria-hidden="true" />
              <ul>{formFeedback.errors.map((err) => <li key={err}>{err}</li>)}</ul>
            </div>
          )}
          {formFeedback.message && (
            <div className="mptx-callout mptx-callout--info" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>{formFeedback.message}</span>
            </div>
          )}

          <div className="mptx-grid mptx-grid--3">
            <label className="mptx-field" htmlFor="mptx-sub-auth">
              <span>Authority</span>
              <select
                id="mptx-sub-auth"
                value={form.authorityId}
                onChange={(event) => setForm((p) => ({ ...p, authorityId: event.target.value }))}
              >
                {authorities.map((a) => (
                  <option key={a.id} value={a.id}>{a.shortName} — {a.districtName}</option>
                ))}
              </select>
            </label>
            <label className="mptx-field" htmlFor="mptx-sub-code">
              <span>Official notice code</span>
              <input
                id="mptx-sub-code"
                type="text"
                placeholder="e.g. MCD-REV-2026-03"
                value={form.noticeCode}
                onChange={(event) => setForm((p) => ({ ...p, noticeCode: event.target.value }))}
              />
            </label>
            <label className="mptx-field" htmlFor="mptx-sub-date">
              <span>Publication date</span>
              <input
                id="mptx-sub-date"
                type="date"
                value={form.publicationDate}
                onChange={(event) => setForm((p) => ({ ...p, publicationDate: event.target.value }))}
              />
            </label>
          </div>

          <div className="mptx-grid mptx-grid--2">
            <label className="mptx-field" htmlFor="mptx-sub-title">
              <span>Update title</span>
              <input
                id="mptx-sub-title"
                type="text"
                placeholder="Plain-language title of circular or rule update"
                value={form.title}
                onChange={(event) => setForm((p) => ({ ...p, title: event.target.value }))}
              />
            </label>
            <label className="mptx-field" htmlFor="mptx-sub-url">
              <span>Official HTTPS source URL</span>
              <input
                id="mptx-sub-url"
                type="url"
                placeholder="https://mcdonline.nic.in/..."
                value={form.sourceUrl}
                onChange={(event) => setForm((p) => ({ ...p, sourceUrl: event.target.value }))}
              />
            </label>
          </div>

          <label className="mptx-field" htmlFor="mptx-sub-summary">
            <span>Public summary (no personal data)</span>
            <textarea
              id="mptx-sub-summary"
              rows={2}
              value={form.summary}
              onChange={(event) => setForm((p) => ({ ...p, summary: event.target.value }))}
            />
          </label>

          <button type="submit" className="mptx-btn mptx-btn--primary">
            Validate &amp; Queue Public Update
          </button>
        </form>

        <div className="mptx-record-list">
          <h3>Queued Submissions ({submissions.length})</h3>
          {submissions.map((sub) => {
            const dup = detectDuplicateSubmission(sub, { existingRecords: records, existingSubmissions: submissions });
            const auth = authorities.find((a) => a.id === sub.authorityId);
            const urlHref = safeHttpsUrl(sub.sourceUrl);
            const noteVal = noteById[sub.id] || '';
            return (
              <article key={sub.id} className="mptx-record-card">
                <div className="mptx-record-card__head">
                  <div>
                    <p className="mptx-record-card__meta">
                      <strong>{auth?.shortName || sub.authorityId}</strong> · <code>{sub.noticeCode || 'NO-CODE'}</code>
                    </p>
                    <h4>{sub.title}</h4>
                  </div>
                  <div className="mptx-badge-group">
                    <span className="mptx-badge mptx-badge--info">{sub.reviewStatus}</span>
                    {dup.isProbableDuplicate && (
                      <span className="mptx-badge mptx-badge--danger">
                        Probable Duplicate ({dup.matches.length})
                      </span>
                    )}
                  </div>
                </div>
                <p>{sub.summary}</p>
                <p className="mptx-muted">
                  Source URL:{' '}
                  {urlHref ? (
                    <a href={urlHref} target="_blank" rel="noopener noreferrer">
                      {urlHref}
                    </a>
                  ) : (
                    <strong>Missing / unverified official HTTPS link</strong>
                  )}
                </p>
                {dup.isProbableDuplicate && (
                  <p className="mptx-callout mptx-callout--warning">
                    Duplicate match in same authority: <code>{dup.matches[0].matchedId}</code> ({dup.matches[0].reason}, score {dup.matches[0].score}).
                  </p>
                )}
                {sub.reviewerNote && (
                  <p className="mptx-muted"><strong>Latest reviewer note:</strong> {sub.reviewerNote}</p>
                )}

                {hasPermission(role, PERMISSIONS.REVIEW_SUBMISSION) ? (
                  <div className="mptx-review-controls">
                    <input
                      type="text"
                      aria-label={`Reviewer note for ${sub.title}`}
                      placeholder="Short reviewer note (no PII)"
                      value={noteVal}
                      onChange={(event) => setNoteById((p) => ({ ...p, [sub.id]: event.target.value }))}
                    />
                    <div className="mptx-action-row">
                      <button
                        type="button"
                        className="mptx-btn mptx-btn--secondary"
                        onClick={() => onTransitionSubmission(sub.id, REVIEW_STATUSES.DUPLICATE_FLAGGED, noteVal)}
                      >
                        Flag Duplicate
                      </button>
                      <button
                        type="button"
                        className="mptx-btn mptx-btn--secondary"
                        onClick={() => onTransitionSubmission(sub.id, REVIEW_STATUSES.NEEDS_CLARIFICATION, noteVal)}
                      >
                        Request Clarification
                      </button>
                      <button
                        type="button"
                        className="mptx-btn mptx-btn--secondary"
                        onClick={() => onTransitionSubmission(sub.id, REVIEW_STATUSES.REJECTED, noteVal)}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="mptx-btn mptx-btn--primary"
                        disabled={!hasPermission(role, PERMISSIONS.APPROVE_GUIDANCE)}
                        title={hasPermission(role, PERMISSIONS.APPROVE_GUIDANCE) ? '' : 'Administrator role required to approve'}
                        onClick={() => onTransitionSubmission(sub.id, REVIEW_STATUSES.APPROVED_GUIDANCE, noteVal)}
                      >
                        Approve Guidance
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="mptx-muted">Switch view role to Reviewer/Editor or Administrator to inspect moderation controls.</p>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function SourcesAndGlossaryPanel({ language, copy, documents, authorities }) {
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const q = glossaryQuery.trim().toLowerCase();
  const visibleTerms = PLAIN_LANGUAGE_GLOSSARY.filter((item) => {
    if (!q) return true;
    return [item.term, item.termHi, item.definition, item.definitionHi].join(' ').toLowerCase().includes(q);
  });

  return (
    <div className="mptx-stack">
      <section className="mptx-card" aria-labelledby="mptx-sources-heading">
        <h2 id="mptx-sources-heading" className="mptx-card__title">
          Official Source Directory &amp; Freshness Log
        </h2>
        <div className="mptx-table-wrap">
          <table className="mptx-table">
            <caption>Source documents with publication date, verification date, and lifecycle state</caption>
            <thead>
              <tr>
                <th scope="col">Authority</th>
                <th scope="col">Document</th>
                <th scope="col">State</th>
                <th scope="col">Published</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Link</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => {
                const auth = authorities.find((a) => a.id === doc.authorityId);
                const href = safeHttpsUrl(doc.sourceUrl);
                return (
                  <tr key={doc.id}>
                    <td>{auth?.shortName || doc.authorityId}</td>
                    <td>
                      <strong>{doc.title}</strong>
                      <div className="mptx-muted">{doc.noticeCode} · v{doc.version}</div>
                    </td>
                    <td>
                      <span className={`mptx-badge mptx-badge--${doc.documentState === DOCUMENT_STATES.ACTIVE ? 'success' : doc.documentState === DOCUMENT_STATES.WITHDRAWN ? 'danger' : 'warning'}`}>
                        {copy.documentStateLabels[doc.documentState]}
                      </span>
                    </td>
                    <td>{doc.publicationDate || copy.unavailableLabel}</td>
                    <td>{doc.lastVerifiedAt || copy.unavailableLabel}</td>
                    <td>
                      {href ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          Open <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      ) : copy.unavailableLabel}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mptx-card" aria-labelledby="mptx-glossary-heading">
        <div className="mptx-section-head">
          <h2 id="mptx-glossary-heading" className="mptx-card__title">
            {language === 'hi' ? 'सरल शब्दावली' : 'Plain-Language Glossary'}
          </h2>
          <label className="mptx-field mptx-field--compact" htmlFor="mptx-glossary-search">
            <span>Filter terms</span>
            <input
              id="mptx-glossary-search"
              type="search"
              placeholder="provenance, withdrawn..."
              value={glossaryQuery}
              onChange={(event) => setGlossaryQuery(event.target.value)}
            />
          </label>
        </div>
        <dl className="mptx-glossary-list">
          {visibleTerms.map((item) => (
            <div key={item.term} className="mptx-subcard">
              <dt>{language === 'hi' ? `${item.termHi} (${item.term})` : item.term}</dt>
              <dd>{language === 'hi' ? item.definitionHi : item.definition}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
