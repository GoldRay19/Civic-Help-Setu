import { useState } from 'react';
import {
  JURISDICTION_LEVELS,
  VERIFICATION_STATUSES,
} from '../../data/animalBiteReferralData.js';
import { can } from '../../services/accessControl.js';

export default function ReviewControlsPanel({
  records,
  flags,
  auditLog,
  onAddRecord,
  onReviewRecord,
}) {
  const isReviewer = can('animalBiteReferral.review');
  const [newTitle, setNewTitle] = useState('');
  const [newAuthority, setNewAuthority] = useState('');
  const [newLevel, setNewLevel] = useState('state');
  const [newScope, setNewScope] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newNote, setNewNote] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const [reviewRecordId, setReviewRecordId] = useState(records[0]?.id || '');
  const [nextStatus, setNextStatus] = useState('stale');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewMessage, setReviewMessage] = useState('');

  function handleCreateRecord(event) {
    event.preventDefault();
    setFeedback('');
    const result = onAddRecord(
      {
        title: newTitle,
        issuingAuthority: newAuthority,
        jurisdictionLevel: newLevel,
        jurisdictionScope: newScope,
        sourceUrl: newUrl,
        summary: newSummary,
        verificationStatus: 'unverified',
      },
      newNote || 'Submitted for verification'
    );
    if (!result?.ok) {
      setFormErrors(result?.errors || { general: result?.error || 'Could not add record.' });
      return;
    }
    setFormErrors({});
    setNewTitle('');
    setNewAuthority('');
    setNewScope('');
    setNewUrl('');
    setNewSummary('');
    setNewNote('');
    setFeedback(`Added "${result.record.title}" as unverified with initial amendment history.`);
  }

  function handleStatusChange(event) {
    event.preventDefault();
    const res = onReviewRecord({
      recordId: reviewRecordId,
      nextStatus,
      reason: reviewNote,
    });
    if (res?.ok) {
      setReviewMessage(`Updated record status to "${nextStatus}" (v${res.record.version}) and logged audit entry.`);
      setReviewNote('');
    } else {
      setReviewMessage(res?.error || 'Status update failed.');
    }
  }

  return (
    <section className="abr-panel" aria-labelledby="abr-review-heading">
      <div className="abr-section-head">
        <span className="abr-eyebrow">Change management &amp; audit</span>
        <h2 id="abr-review-heading">Review controls &amp; source change history</h2>
        <p>
          Public source updates require admin review permission (`animalBiteReferral.review`). Residents can submit flags from any source card without overwriting official records.
        </p>
      </div>

      <div className="abr-summary-grid">
        <div>
          <strong>{records.length}</strong>
          <span>Catalogued source records</span>
        </div>
        <div>
          <strong>{flags.filter((f) => f.status === 'open').length}</strong>
          <span>Open review flags</span>
        </div>
        <div>
          <strong>{auditLog.length}</strong>
          <span>Audit history entries</span>
        </div>
      </div>

      {!isReviewer ? (
        <aside className="abr-caution-note" role="note">
          <strong>Read-only view:</strong> Editing public source records and viewing reviewer audit logs require an authorized reviewer role (<code>animalBiteReferral.review</code> / <code>animalBiteReferral.audit</code>).
        </aside>
      ) : (
        <div className="abr-stack">
          <form className="abr-subpanel" onSubmit={handleCreateRecord}>
            <h3>Add a public reference record</h3>
            <div className="abr-grid">
              <label htmlFor="rev-title">
                Record title
                <input id="rev-title" type="text" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
              </label>
              <label htmlFor="rev-authority">
                Issuing authority
                <input id="rev-authority" type="text" value={newAuthority} onChange={(e) => setNewAuthority(e.target.value)} />
              </label>
              <label htmlFor="rev-level">
                Jurisdiction tier
                <select id="rev-level" value={newLevel} onChange={(e) => setNewLevel(e.target.value)}>
                  {JURISDICTION_LEVELS.filter((j) => j.id !== 'all').map((tier) => (
                    <option key={tier.id} value={tier.id}>{tier.label.en}</option>
                  ))}
                </select>
              </label>
              <label htmlFor="rev-scope">
                Jurisdiction boundary
                <input id="rev-scope" type="text" value={newScope} onChange={(e) => setNewScope(e.target.value)} />
              </label>
              <label htmlFor="rev-url">
                Official source URL
                <input id="rev-url" type="url" value={newUrl} onChange={(e) => setNewUrl(e.target.value)} placeholder="https://example.gov.in/" />
              </label>
              <label htmlFor="rev-note">
                Reviewer note
                <input id="rev-note" type="text" value={newNote} onChange={(e) => setNewNote(e.target.value)} />
              </label>
            </div>
            <label htmlFor="rev-summary">
              Summary
              <textarea id="rev-summary" rows={2} value={newSummary} onChange={(e) => setNewSummary(e.target.value)} />
            </label>

            {Object.keys(formErrors).length > 0 ? (
              <ul className="abr-error-list" role="alert">
                {Object.entries(formErrors).map(([key, msg]) => (
                  <li key={key}>{msg}</li>
                ))}
              </ul>
            ) : null}

            <div className="abr-actions">
              <button type="submit" className="abr-btn">Validate &amp; add record</button>
            </div>
            {feedback ? <p className="abr-status-line" role="status">{feedback}</p> : null}
          </form>

          <form className="abr-subpanel" onSubmit={handleStatusChange}>
            <h3>Review / transition existing record</h3>
            <div className="abr-grid">
              <label htmlFor="rev-target">
                Target record
                <select id="rev-target" value={reviewRecordId} onChange={(e) => setReviewRecordId(e.target.value)}>
                  {records.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {rec.title} ({rec.verificationStatus})
                    </option>
                  ))}
                </select>
              </label>
              <label htmlFor="rev-status">
                Next status
                <select id="rev-status" value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  {VERIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </label>
            </div>
            <label htmlFor="rev-reason">
              Reviewer reason (required)
              <input id="rev-reason" type="text" value={reviewNote} onChange={(e) => setReviewNote(e.target.value)} placeholder="Explain why this status changed." />
            </label>
            <div className="abr-actions">
              <button type="submit" className="abr-btn">Record review decision</button>
            </div>
            {reviewMessage ? <p className="abr-status-line" role="status">{reviewMessage}</p> : null}
          </form>
        </div>
      )}

      <div className="abr-subpanel">
        <h3>Open citizen flags ({flags.length})</h3>
        {flags.length === 0 ? (
          <p className="abr-muted-note">No review flags submitted yet.</p>
        ) : (
          <ul className="abr-history-list">
            {flags.map((flag) => (
              <li key={flag.id}>
                <strong>[{flag.status.toUpperCase()} · {flag.reason}]</strong> {flag.recordId} — {flag.note}
              </li>
            ))}
          </ul>
        )}
      </div>

      {isReviewer ? (
        <div className="abr-subpanel">
          <h3>Auditable change history</h3>
          {auditLog.length === 0 ? (
            <p className="abr-muted-note">No reviewer changes logged in this session.</p>
          ) : (
            <ul className="abr-history-list">
              {auditLog.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.action}</strong> · {entry.actorLabel} ({entry.timestamp.slice(0, 10)}) — {entry.summary} <code>{entry.entryHash}</code>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
