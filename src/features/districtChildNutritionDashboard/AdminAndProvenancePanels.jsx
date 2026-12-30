import { useState } from 'react';
import { compareNoticeVersions } from './engine.js';
import { getRolePermissions, detectDuplicates } from './reviewEngine.js';
import { REVIEW_ROLES, SUBMISSION_CATEGORIES } from './schema.js';
import { safeOfficialUrl } from './privacy.js';

function SafeDocLink({ url, label }) {
  const safe = safeOfficialUrl(url);
  if (!safe) return <span>Link unavailable or blocked</span>;
  return (
    <a className="dcn-link" href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

export function ProvenancePanel({ copy, sources }) {
  const [leftId, setLeftId] = useState(
    sources.find((s) => s.id === 'src-mh-pune-circular-v1')?.id || sources[0]?.id || '',
  );
  const [rightId, setRightId] = useState(
    sources.find((s) => s.id === 'src-mh-pune-circular-v2')?.id || sources[1]?.id || '',
  );

  const leftDoc = sources.find((s) => s.id === leftId);
  const rightDoc = sources.find((s) => s.id === rightId);
  const diffRows = compareNoticeVersions(leftDoc, rightDoc);

  return (
    <div className="dcn-stack" role="tabpanel" id="panel-provenance" aria-labelledby="tab-provenance">
      <section className="dcn-card" aria-labelledby="compare-heading">
        <h2 id="compare-heading">Notice & Document Version Comparison</h2>
        <p>
          Compare any two source versions side by side to see changed schedules, superseded notices,
          or withdrawn guidance.
        </p>
        <div className="dcn-grid">
          <div className="dcn-field">
            <label htmlFor="cmp-left">Version A</label>
            <select
              id="cmp-left"
              className="dcn-select"
              value={leftId}
              onChange={(e) => setLeftId(e.target.value)}
            >
              {sources.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.documentCode} (v{doc.version} — {copy.noticeStatusLabels[doc.status]})
                </option>
              ))}
            </select>
          </div>
          <div className="dcn-field">
            <label htmlFor="cmp-right">Version B</label>
            <select
              id="cmp-right"
              className="dcn-select"
              value={rightId}
              onChange={(e) => setRightId(e.target.value)}
            >
              {sources.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  {doc.documentCode} (v{doc.version} — {copy.noticeStatusLabels[doc.status]})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="dcn-table-wrap">
          <table className="dcn-table">
            <thead>
              <tr>
                <th scope="col">Field</th>
                <th scope="col">{leftDoc?.documentCode || 'Version A'}</th>
                <th scope="col">{rightDoc?.documentCode || 'Version B'}</th>
                <th scope="col">Diff</th>
              </tr>
            </thead>
            <tbody>
              {diffRows.map((row) => (
                <tr key={row.key} className={row.changed ? 'dcn-diff-changed' : ''}>
                  <td>
                    <strong>{row.label}</strong>
                  </td>
                  <td>{row.valueA || copy.unavailableLabel}</td>
                  <td>{row.valueB || copy.unavailableLabel}</td>
                  <td>{row.changed ? 'Changed' : 'Same'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="dcn-card" aria-labelledby="sources-list-heading">
        <h2 id="sources-list-heading">All Indexed Source Documents & Notice States</h2>
        <div className="dcn-stack">
          {sources.map((doc) => {
            const replacement = doc.supersededById
              ? sources.find((s) => s.id === doc.supersededById)
              : null;
            return (
              <article className="dcn-card" key={doc.id}>
                <div className="dcn-badges">
                  <span className={`dcn-badge dcn-badge--${doc.status}`}>
                    {copy.noticeStatusLabels[doc.status]}
                  </span>
                  <span className={`dcn-badge dcn-badge--${doc.dataKind}`}>
                    {copy.dataKindLabels[doc.dataKind]}
                  </span>
                  <span className="dcn-badge dcn-badge--unverified">
                    {doc.documentCode} · v{doc.version}
                  </span>
                </div>
                <h3>{doc.title}</h3>
                <p>
                  <strong>Authority:</strong> {doc.authority} · <strong>Scope:</strong>{' '}
                  {doc.jurisdictionScope}
                </p>
                <p>
                  <strong>Published:</strong> {doc.publicationDate} ·{' '}
                  <strong>Last Verified:</strong> {doc.lastVerifiedAt}
                </p>
                <p>{doc.changeSummary}</p>
                {doc.status === 'superseded' && replacement && (
                  <p className="dcn-banner dcn-banner--warning">
                    <strong>Superseded notice:</strong> Replaced by{' '}
                    <strong>{replacement.documentCode}</strong> ({replacement.title}).
                  </p>
                )}
                {doc.status === 'withdrawn' && (
                  <p className="dcn-banner dcn-banner--emergency">
                    <strong>Withdrawn notice:</strong> {doc.withdrawnReason}
                  </p>
                )}
                <p>
                  <strong>Official link:</strong>{' '}
                  <SafeDocLink url={doc.sourceUrl} label={doc.sourceUrl} />
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function HistoryPanel({ copy, auditEvents, sourcesById }) {
  const ordered = [...auditEvents].sort((a, b) =>
    String(b.timestamp || '').localeCompare(String(a.timestamp || '')),
  );

  return (
    <div className="dcn-stack" role="tabpanel" id="panel-history" aria-labelledby="tab-history">
      <section className="dcn-banner dcn-banner--boundary">
        <h2>Auditable Status & Review History</h2>
        <p>
          Every event carries a timestamp, actor type, and source attribution. These entries reflect
          published circulars, automated 180-day staleness checks, local review actions, and local
          drafts — <strong>never live government portal status</strong>.
        </p>
      </section>

      <ol className="dcn-timeline">
        {ordered.map((evt) => {
          const src = evt.sourceId ? sourcesById.get(evt.sourceId) : null;
          return (
            <li className="dcn-timeline-item" key={evt.id}>
              <div className="dcn-badges">
                <span className={`dcn-badge dcn-badge--${evt.status}`}>{evt.status}</span>
                <span className={`dcn-badge dcn-badge--${evt.dataKind}`}>
                  {evt.dataKind === 'local_draft'
                    ? 'Local Session Action'
                    : copy.dataKindLabels[evt.dataKind] || evt.dataKind}
                </span>
                <span className="dcn-badge dcn-badge--unverified">{evt.actorType}</span>
              </div>
              <p>
                <strong>{evt.timestamp}</strong> · Record: <code>{evt.recordId}</code>
                {evt.previousStatus ? ` (${evt.previousStatus} → ${evt.status})` : ''}
              </p>
              <p>{evt.summary}</p>
              {src && (
                <p style={{ fontSize: '0.84rem' }}>
                  Source:{' '}
                  <SafeDocLink url={src.sourceUrl} label={`${src.documentCode} — ${src.title}`} />
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AdminReviewPanel({
  copy,
  actorRole,
  onRoleChange,
  jurisdictions,
  centres,
  submissions,
  sources,
  onSubmitPublicInfo,
  onTransitionSubmission,
}) {
  const perms = getRolePermissions(actorRole);
  const [form, setForm] = useState({
    title: '',
    category: 'schedule_update',
    jurisdictionId: jurisdictions[0]?.id || '',
    noticeCode: '',
    proposedSchedule: '',
    sourceUrl: '',
    summary: '',
  });
  const [formErrors, setFormErrors] = useState([]);
  const [formNotice, setFormNotice] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewError, setReviewError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    setFormErrors([]);
    setFormNotice('');
    const result = onSubmitPublicInfo(form);
    if (!result.ok) {
      setFormErrors(result.errors || ['Submission could not be validated.']);
      return;
    }
    setFormNotice(
      result.duplicateCheck.hasLikelyDuplicate
        ? 'Queued and automatically flagged as a likely duplicate. Reviewer action required.'
        : 'Public update validated and queued locally for review.',
    );
    setForm((prev) => ({
      ...prev,
      title: '',
      noticeCode: '',
      proposedSchedule: '',
      sourceUrl: '',
      summary: '',
    }));
  };

  const handleAction = (submission, nextStatus) => {
    setReviewError('');
    const note = reviewNotes[submission.id] || '';
    const result = onTransitionSubmission(submission, nextStatus, note);
    if (!result.ok) {
      setReviewError(result.error || 'Transition denied.');
      return;
    }
    setReviewNotes((prev) => ({ ...prev, [submission.id]: '' }));
  };

  return (
    <div className="dcn-stack" role="tabpanel" id="panel-review" aria-labelledby="tab-review">
      <section className="dcn-banner dcn-banner--warning">
        <h2>Role-Aware Administrative Review Queue (Client-Side Preview)</h2>
        <p>
          Demonstrates role-gated validation and deterministic duplicate detection for submitted
          public information. Changes stay strictly in your current browser session and do not
          alter official government records or imply server authentication.
        </p>
        <div className="dcn-field" style={{ maxWidth: '340px', marginTop: '0.6rem' }}>
          <label htmlFor="dcn-role-select">Active preview role</label>
          <select
            id="dcn-role-select"
            className="dcn-select"
            value={actorRole}
            onChange={(e) => onRoleChange(e.target.value)}
          >
            {REVIEW_ROLES.map((r) => (
              <option key={r} value={r}>
                {copy.roleLabels[r]}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="dcn-card" aria-labelledby="submit-info-heading">
        <h2 id="submit-info-heading">Submit Public Centre / Notice Update</h2>
        {!perms.submit ? (
          <p>
            Switch preview role to <strong>Contributor</strong>, <strong>Reviewer</strong>, or{' '}
            <strong>Admin</strong> to submit public-information updates.
          </p>
        ) : (
          <form className="dcn-stack" onSubmit={handleSubmit} noValidate>
            <div className="dcn-grid">
              <div className="dcn-field">
                <label htmlFor="sub-title">Public update title</label>
                <input
                  id="sub-title"
                  className="dcn-input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Updated VHSND schedule for sector notice board"
                />
              </div>
              <div className="dcn-field">
                <label htmlFor="sub-category">Update category</label>
                <select
                  id="sub-category"
                  className="dcn-select"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {SUBMISSION_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {copy.submissionCategoryLabels[c]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dcn-field">
                <label htmlFor="sub-jurisdiction">Exact jurisdiction authority</label>
                <select
                  id="sub-jurisdiction"
                  className="dcn-select"
                  value={form.jurisdictionId}
                  onChange={(e) => setForm({ ...form, jurisdictionId: e.target.value })}
                >
                  {jurisdictions.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.stateName} / {j.districtName} — {j.localBodyName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="dcn-field">
                <label htmlFor="sub-code">Official notice code (optional)</label>
                <input
                  id="sub-code"
                  className="dcn-input"
                  value={form.noticeCode}
                  onChange={(e) => setForm({ ...form, noticeCode: e.target.value })}
                  placeholder="e.g. MH-ZP-ICDS-2026-08"
                />
              </div>
              <div className="dcn-field">
                <label htmlFor="sub-schedule">Posted schedule summary (optional)</label>
                <input
                  id="sub-schedule"
                  className="dcn-input"
                  value={form.proposedSchedule}
                  onChange={(e) => setForm({ ...form, proposedSchedule: e.target.value })}
                  placeholder="e.g. 1st & 3rd Tuesday, 09:30–13:00"
                />
              </div>
              <div className="dcn-field">
                <label htmlFor="sub-url">Official .gov.in / .nic.in link (optional)</label>
                <input
                  id="sub-url"
                  className="dcn-input"
                  value={form.sourceUrl}
                  onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                  placeholder="https://womenchild.maharashtra.gov.in/"
                />
              </div>
            </div>
            <div className="dcn-field">
              <label htmlFor="sub-summary">
                Public information summary (never include child/family personal data)
              </label>
              <textarea
                id="sub-summary"
                className="dcn-textarea"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
              />
            </div>

            {formErrors.length > 0 && (
              <div className="dcn-banner dcn-banner--emergency" role="alert">
                <ul className="dcn-error-list">
                  {formErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            {formNotice && (
              <div className="dcn-banner dcn-banner--boundary" role="status">
                {formNotice}
              </div>
            )}
            <div>
              <button type="submit" className="dcn-btn dcn-btn--primary">
                Validate & Queue Public Update
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="dcn-card" aria-labelledby="queue-heading">
        <h2 id="queue-heading">Review Queue ({submissions.length})</h2>
        {reviewError && (
          <div className="dcn-banner dcn-banner--emergency" role="alert">
            {reviewError}
          </div>
        )}
        <div className="dcn-stack">
          {submissions.map((sub) => {
            const jur = jurisdictions.find((j) => j.id === sub.jurisdictionId);
            const dupCheck = detectDuplicates(sub, centres, submissions, sources);
            return (
              <article className="dcn-card" key={sub.id}>
                <div className="dcn-badges">
                  <span className={`dcn-badge dcn-badge--${sub.status}`}>
                    {copy.reviewStatusLabels[sub.status] || sub.status}
                  </span>
                  <span className="dcn-badge dcn-badge--unverified">
                    {copy.submissionCategoryLabels[sub.category]}
                  </span>
                  {dupCheck.hasLikelyDuplicate && (
                    <span className="dcn-badge dcn-badge--duplicate_flagged">
                      Likely duplicate detected
                    </span>
                  )}
                </div>
                <h3>{sub.title}</h3>
                <p>
                  <strong>Authority:</strong> {jur?.authorityName || sub.authorityId} ·{' '}
                  <strong>Notice code:</strong> {sub.noticeCode || copy.unavailableLabel}
                </p>
                <p>{sub.summary}</p>
                {sub.sourceUrl && (
                  <p>
                    <strong>Supporting URL:</strong>{' '}
                    <SafeDocLink url={sub.sourceUrl} label={sub.sourceUrl} />
                  </p>
                )}
                {dupCheck.matches.length > 0 && (
                  <div className="dcn-banner dcn-banner--warning">
                    <strong>Duplicate Detection Matches:</strong>
                    <ul className="dcn-error-list" style={{ color: 'inherit' }}>
                      {dupCheck.matches.map((m) => (
                        <li key={`${m.targetType}-${m.targetId}`}>
                          {m.targetType}: <strong>{m.title}</strong> ({m.targetId}) —{' '}
                          {m.reasons.join('; ')}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {sub.reviewerNote && (
                  <p>
                    <strong>Reviewer rationale:</strong> {sub.reviewerNote}
                  </p>
                )}

                {(perms.flagDuplicate || perms.requestEvidence || perms.approveLocal || perms.reject) && (
                  <div className="dcn-stack">
                    <div className="dcn-field">
                      <label htmlFor={`note-${sub.id}`}>Reviewer rationale (non-identifying)</label>
                      <input
                        id={`note-${sub.id}`}
                        className="dcn-input"
                        value={reviewNotes[sub.id] || ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                        }
                        placeholder="Required for flagging duplicate, requesting evidence, or rejecting"
                      />
                    </div>
                    <div className="dcn-row-actions">
                      {perms.flagDuplicate && (
                        <button
                          type="button"
                          className="dcn-btn"
                          onClick={() => handleAction(sub, 'duplicate_flagged')}
                        >
                          Flag Duplicate
                        </button>
                      )}
                      {perms.requestEvidence && (
                        <button
                          type="button"
                          className="dcn-btn"
                          onClick={() => handleAction(sub, 'needs_evidence')}
                        >
                          Request Official Source
                        </button>
                      )}
                      {perms.approveLocal && (
                        <button
                          type="button"
                          className="dcn-btn dcn-btn--primary"
                          onClick={() => handleAction(sub, 'approved_local')}
                        >
                          Approve (Local Session)
                        </button>
                      )}
                      {perms.reject && (
                        <button
                          type="button"
                          className="dcn-btn dcn-btn--danger"
                          onClick={() => handleAction(sub, 'rejected')}
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
