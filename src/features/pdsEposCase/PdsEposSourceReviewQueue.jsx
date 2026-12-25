import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/pdsEposCase';
import {
  fetchPdsEposAuditTrail,
  fetchPdsEposReviewQueue,
  submitPdsEposReviewDecision,
} from '../../services/pdsEposCaseClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function PdsEposSourceReviewQueue({ onCatalogUpdated }) {
  const auth = useOptionalAuth();
  const user = auth?.user || null;
  const getSessionToken = auth?.getSessionToken || null;
  const isUiAdmin = user?.role === 'admin';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [records, setRecords] = useState([]);
  const [corrections, setCorrections] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [action, setAction] = useState('approve');
  const [reason, setReason] = useState('');
  const [linkedReceipt, setLinkedReceipt] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) {
        setError('A verified session token is required. Maintainer permissions are enforced server-side.');
        setLoading(false);
        return;
      }
      const [queueRes, auditRes] = await Promise.all([
        fetchPdsEposReviewQueue(token),
        fetchPdsEposAuditTrail(token),
      ]);
      const nextRecords = queueRes?.records || [];
      setRecords(nextRecords);
      setCorrections(queueRes?.pendingCorrections || []);
      setAuditEntries(auditRes?.entries || []);
      if (nextRecords.length > 0 && !selectedId) {
        setSelectedId(nextRecords[0].id);
      }
      setStatusMsg(`Loaded ${nextRecords.length} reviewable source record(s).`);
    } catch (err) {
      setError(err?.message || 'Unable to load maintainer review queue.');
    } finally {
      setLoading(false);
    }
  }, [getSessionToken, selectedId]);

  useEffect(() => {
    if (isUiAdmin && getSessionToken) {
      loadQueue();
    }
  }, [isUiAdmin, getSessionToken, loadQueue]);

  const selectedRecord = records.find((r) => r.id === selectedId) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSubmitting(true);
    setError('');
    setStatusMsg('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) throw new Error('Verified maintainer token required.');
      await submitPdsEposReviewDecision(token, {
        recordId: selectedRecord.id,
        action,
        reason,
        expectedRevision: selectedRecord.reviewMeta?.revision ?? 0,
        correctionReceiptCode: linkedReceipt || undefined,
      });
      setReason('');
      setLinkedReceipt('');
      setStatusMsg(`Review decision "${action}" recorded for ${selectedRecord.id}.`);
      await loadQueue();
      if (typeof onCatalogUpdated === 'function') onCatalogUpdated();
    } catch (err) {
      setError(err?.message || 'Review decision rejected by server.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isUiAdmin) {
    return (
      <section className="pds-epos-card" aria-labelledby="pds-review-denied-heading">
        <div className="pds-epos-banner pds-epos-banner--warn" role="status">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <h3 id="pds-review-denied-heading">Maintainer Review Restricted</h3>
            <p className="pds-epos-muted">
              Only authenticated accounts carrying the server-verified <code>admin</code> role in
              Clerk metadata can approve, correct, retire, or reopen official source records. Roles
              are never inferred from email address or display name, and permissions are enforced
              server-side on <code>/api/pds-epos-case-builder/reviews</code> and <code>/review</code>.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="pds-epos-card" aria-labelledby="pds-review-heading">
      <div className="pds-epos-actions" style={{ justifyContent: 'space-between' }}>
        <h2 id="pds-review-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
          <ShieldCheck size={18} aria-hidden="true" />
          Maintainer Source Review Queue
        </h2>
        <button type="button" className="pds-epos-btn" onClick={loadQueue} disabled={loading}>
          <RefreshCw size={15} aria-hidden="true" />
          {loading ? 'Refreshing...' : 'Refresh queue'}
        </button>
      </div>

      {statusMsg && (
        <div className="pds-epos-banner pds-epos-banner--ok" role="status" aria-live="polite">
          <span>{statusMsg}</span>
        </div>
      )}
      {error && (
        <div className="pds-epos-banner pds-epos-banner--error" role="alert">
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="pds-epos-grid pds-epos-grid--2">
        <div className="pds-epos-field">
          <label htmlFor="pds-review-record">Source record</label>
          <select
            id="pds-review-record"
            className="pds-epos-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {records.length === 0 && <option value="">No records loaded</option>}
            {records.map((rec) => (
              <option key={rec.id} value={rec.id}>
                {rec.id} — {rec.title} ({VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus}, rev {rec.reviewMeta?.revision ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="pds-epos-field">
          <label htmlFor="pds-review-action">Review action</label>
          <select
            id="pds-review-action"
            className="pds-epos-select"
            value={action}
            onChange={(e) => setAction(e.target.value)}
          >
            {REVIEW_ACTIONS.map((act) => (
              <option key={act} value={act}>
                {REVIEW_ACTION_LABELS[act]}
              </option>
            ))}
          </select>
        </div>

        <div className="pds-epos-field">
          <label htmlFor="pds-review-receipt">Linked pending correction receipt (optional)</label>
          <input
            id="pds-review-receipt"
            type="text"
            className="pds-epos-input"
            value={linkedReceipt}
            onChange={(e) => setLinkedReceipt(e.target.value)}
            placeholder="e.g., PDS-COR-1A2B-3C4D"
          />
        </div>

        <div className="pds-epos-field">
          <label htmlFor="pds-review-reason">Mandatory audit reason (no personal data)</label>
          <input
            id="pds-review-reason"
            type="text"
            required
            minLength={5}
            maxLength={400}
            className="pds-epos-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Explain source check or change reason..."
          />
        </div>

        <div className="pds-epos-actions">
          <button
            type="submit"
            className="pds-epos-btn pds-epos-btn--primary"
            disabled={submitting || !selectedRecord || reason.trim().length < 5}
          >
            {submitting ? 'Recording...' : 'Record review decision'}
          </button>
        </div>
      </form>

      <div>
        <h3>Pending correction requests ({corrections.length})</h3>
        {corrections.length === 0 ? (
          <p className="pds-epos-muted">No pending correction requests in your jurisdiction scope.</p>
        ) : (
          <ul>
            {corrections.map((c) => (
              <li key={c.receiptCode}>
                <strong>{c.receiptCode}</strong> · {c.recordId} · {c.reason} — {c.note}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3>Recent audit entries ({auditEntries.length})</h3>
        {auditEntries.length === 0 ? (
          <p className="pds-epos-muted">No audit history entries loaded yet.</p>
        ) : (
          <ul>
            {auditEntries.slice(0, 12).map((entry) => (
              <li key={entry.id}>
                <strong>{entry.recordId}</strong> rev {entry.revision}: {entry.action} ({entry.previousStatus} → {entry.nextStatus}) by {entry.reviewer} on {entry.at} — {entry.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
