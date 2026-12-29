import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext.jsx';
import { can } from '../../services/accessControl.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { REVIEW_ACTIONS } from './engine.js';

export default function SourceReviewQueue({ apiClient, auth: authOverride, onCatalogUpdated } = {}) {
  const ctxAuth = useOptionalAuth();
  const auth = authOverride || ctxAuth;
  const isAdmin =
    Boolean(auth?.user?.isClerk && auth?.user?.role === 'admin') ||
    can('antiRaggingNavigator.review', auth?.user || null);

  const [records, setRecords] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [reasons, setReasons] = useState({});
  const [selectedActions, setSelectedActions] = useState({});
  const [correctionReasons, setCorrectionReasons] = useState({});
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  if (!isAdmin) {
    return (
      <section className="arn-panel" aria-label="Maintainer Verification Access">
        <h3>Maintainer Verification &amp; Audit Queue</h3>
        <p>
          Access restricted: signed-in Clerk maintainers with server-verified <code>admin</code> role
          can review pending discrepancy flags, amend or supersede records, and inspect the append-only
          change audit trail.
        </p>
      </section>
    );
  }

  async function loadQueue({ preserveMessage = false } = {}) {
    if (!apiClient) return;
    setBusy(true);
    setErrorMessage('');
    if (!preserveMessage) setStatusMessage('');
    const [revRes, auditRes] = await Promise.all([
      apiClient.fetchReviews(),
      apiClient.fetchAuditTrail(),
    ]);
    setBusy(false);

    if (!revRes.ok) {
      setErrorMessage(revRes.error || 'Could not load maintainer review queue.');
      return;
    }
    setRecords(Array.isArray(revRes.data?.records) ? revRes.data.records : []);
    setPendingCorrections(Array.isArray(revRes.data?.pendingCorrections) ? revRes.data.pendingCorrections : []);
    if (auditRes.ok) {
      setAuditEntries(Array.isArray(auditRes.data?.entries) ? auditRes.data.entries : []);
    }
    if (!preserveMessage) {
      setStatusMessage(
        `Loaded ${(revRes.data?.records || []).length} record(s) and ${(revRes.data?.pendingCorrections || []).length} pending correction(s).`
      );
    }
  }

  async function handleReviewSubmit(record) {
    if (!apiClient) return;
    const action = selectedActions[record.id] || 'approve';
    const reason = (reasons[record.id] || '').trim();
    if (reason.length < 6) {
      setErrorMessage('Enter a reviewer rationale of at least 6 characters.');
      return;
    }
    setBusy(true);
    setErrorMessage('');
    const res = await apiClient.submitReviewDecision({
      recordId: record.id,
      action,
      reason,
      expectedRevision: record.revision ?? 0,
    });
    setBusy(false);

    if (!res.ok) {
      setErrorMessage(res.error || 'Failed to save review decision.');
      return;
    }
    setReasons((prev) => ({ ...prev, [record.id]: '' }));
    setStatusMessage(`Recorded "${action}" for ${record.id} (rev ${res.data?.review?.revision}).`);
    await loadQueue({ preserveMessage: true });
    if (typeof onCatalogUpdated === 'function') onCatalogUpdated();
  }

  async function handleCorrectionDecision(receiptCode, decision) {
    if (!apiClient) return;
    const reason = (correctionReasons[receiptCode] || '').trim();
    if (reason.length < 6) {
      setErrorMessage('Enter a resolution reason of at least 6 characters.');
      return;
    }
    setBusy(true);
    setErrorMessage('');
    const res = await apiClient.decideCorrection({ receiptCode, decision, reason });
    setBusy(false);

    if (!res.ok) {
      setErrorMessage(res.error || 'Failed to record correction decision.');
      return;
    }
    setCorrectionReasons((prev) => ({ ...prev, [receiptCode]: '' }));
    setStatusMessage(`Marked correction ${receiptCode} as ${decision}.`);
    await loadQueue({ preserveMessage: true });
  }

  return (
    <section className="arn-panel" aria-label="Maintainer Verification and Audit Queue">
      <div className="arn-record-header">
        <div>
          <h3>Maintainer Source Review &amp; Audit Queue</h3>
          <p>
            Server-enforced RBAC (Clerk <code>admin</code> role). Every review action records a revision-checked,
            append-only diff in the audit trail.
          </p>
        </div>
        <button type="button" className="arn-btn arn-btn--primary" disabled={busy} onClick={loadQueue}>
          {busy ? 'Loading...' : 'Load Review Queue & Audit Log'}
        </button>
      </div>

      {errorMessage && (
        <div className="arn-alert" role="alert">
          {errorMessage}
        </div>
      )}
      {statusMessage && (
        <div className="arn-status-msg" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      {pendingCorrections.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h4>Pending Zero-PII Discrepancy Flags ({pendingCorrections.length})</h4>
          {pendingCorrections.map((item) => {
            const safeSug = safeHttpUrl(item.suggestedUrl || '');
            return (
              <div key={item.receiptCode} className="arn-record-card">
                <strong>{item.receiptCode}</strong> · Record: <code>{item.recordId}</code> · Reason:{' '}
                <span>{item.reason}</span>
                <p>{item.note}</p>
                {safeSug && (
                  <p>
                    Suggested HTTPS URL:{' '}
                    <a href={safeSug} target="_blank" rel="noopener noreferrer">
                      {safeSug}
                    </a>
                  </p>
                )}
                <div className="arn-field">
                  <label htmlFor={`cor-reason-${item.receiptCode}`}>Resolution Rationale</label>
                  <input
                    id={`cor-reason-${item.receiptCode}`}
                    className="arn-input"
                    value={correctionReasons[item.receiptCode] || ''}
                    onChange={(e) =>
                      setCorrectionReasons((prev) => ({ ...prev, [item.receiptCode]: e.target.value }))
                    }
                    placeholder="Explain how the discrepancy was verified or dismissed"
                  />
                </div>
                <div className="arn-actions">
                  <button
                    type="button"
                    className="arn-btn arn-btn--primary"
                    disabled={busy}
                    onClick={() => handleCorrectionDecision(item.receiptCode, 'resolved')}
                  >
                    Resolve Correction
                  </button>
                  <button
                    type="button"
                    className="arn-btn"
                    disabled={busy}
                    onClick={() => handleCorrectionDecision(item.receiptCode, 'dismissed')}
                  >
                    Dismiss Correction
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {records.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h4>Catalog Records Under Governance ({records.length})</h4>
          {records.map((rec) => (
            <div key={rec.id} className="arn-record-card">
              <div className="arn-record-header">
                <div>
                  <strong>{rec.title}</strong>
                  <div style={{ fontSize: '0.84rem' }}>
                    ID: <code>{rec.id}</code> · Status: <strong>{rec.status}</strong> · Rev:{' '}
                    {rec.revision ?? 0} · Last verified: {rec.lastVerifiedDate}
                  </div>
                </div>
              </div>
              <div className="arn-grid-2" style={{ marginTop: '0.6rem' }}>
                <div className="arn-field">
                  <label htmlFor={`rev-action-${rec.id}`}>Review Action</label>
                  <select
                    id={`rev-action-${rec.id}`}
                    className="arn-select"
                    value={selectedActions[rec.id] || 'approve'}
                    onChange={(e) =>
                      setSelectedActions((prev) => ({ ...prev, [rec.id]: e.target.value }))
                    }
                  >
                    {REVIEW_ACTIONS.map((act) => (
                      <option key={act} value={act}>
                        {act}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="arn-field">
                  <label htmlFor={`rev-reason-${rec.id}`}>Reviewer Rationale</label>
                  <input
                    id={`rev-reason-${rec.id}`}
                    className="arn-input"
                    value={reasons[rec.id] || ''}
                    onChange={(e) => setReasons((prev) => ({ ...prev, [rec.id]: e.target.value }))}
                    placeholder="Minimum 6 characters, zero PII"
                  />
                </div>
              </div>
              <div className="arn-actions">
                <button
                  type="button"
                  className="arn-btn arn-btn--primary"
                  disabled={busy}
                  onClick={() => handleReviewSubmit(rec)}
                >
                  Apply Decision
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {auditEntries.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h4>Append-Only Change Audit Log ({auditEntries.length})</h4>
          <ul className="arn-version-list">
            {auditEntries.map((entry) => (
              <li key={entry.id}>
                <strong>{entry.action}</strong> on <code>{entry.recordId}</code> ({entry.previousStatus} →{' '}
                {entry.nextStatus}) — {entry.reason} · <small>{entry.at}</small>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
