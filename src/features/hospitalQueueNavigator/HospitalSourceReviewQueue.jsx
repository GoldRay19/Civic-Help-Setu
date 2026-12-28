import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  CORRECTION_RESOLUTIONS,
  CORRECTION_RESOLUTION_LABELS,
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/hospitalQueueNavigator';
import {
  fetchHospitalQueueAuditTrail,
  fetchHospitalQueueReviewQueue,
  submitHospitalQueueCorrectionDecision,
  submitHospitalQueueReviewDecision,
} from '../../services/hospitalQueueNavigatorClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function HospitalSourceReviewQueue({ onCatalogUpdated }) {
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
  const [linkedReceiptCode, setLinkedReceiptCode] = useState('');
  const [correctedUrl, setCorrectedUrl] = useState('');
  const [correctedRequirement, setCorrectedRequirement] = useState('');
  const [correctedLastVerifiedDate, setCorrectedLastVerifiedDate] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [selectedReceipt, setSelectedReceipt] = useState('');
  const [resolution, setResolution] = useState('resolved');
  const [resolutionReason, setResolutionReason] = useState('');
  const [resolvingAppeal, setResolvingAppeal] = useState(false);

  const applyQueueData = useCallback((queueRes, auditRes) => {
    const nextRecords = queueRes?.records || [];
    const nextCorrections = queueRes?.pendingCorrections || [];
    setRecords(nextRecords);
    setCorrections(nextCorrections);
    setAuditEntries(auditRes?.entries || []);
    setSelectedId((prev) => prev || nextRecords[0]?.id || '');
    setSelectedReceipt((prev) => prev || nextCorrections[0]?.receiptCode || '');
    setStatusMsg(
      `Loaded ${nextRecords.length} source record(s) and ${nextCorrections.length} pending correction/appeal item(s).`
    );
  }, []);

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
        fetchHospitalQueueReviewQueue(token),
        fetchHospitalQueueAuditTrail(token),
      ]);
      applyQueueData(queueRes, auditRes);
    } catch (err) {
      setError(err?.message || 'Unable to load maintainer review queue.');
    } finally {
      setLoading(false);
    }
  }, [getSessionToken, applyQueueData]);

  useEffect(() => {
    if (!isUiAdmin || !getSessionToken) return undefined;
    let active = true;
    (async () => {
      try {
        const token = await getSessionToken();
        if (!active || !token) return;
        const [queueRes, auditRes] = await Promise.all([
          fetchHospitalQueueReviewQueue(token),
          fetchHospitalQueueAuditTrail(token),
        ]);
        if (active) applyQueueData(queueRes, auditRes);
      } catch (err) {
        if (active) setError(err?.message || 'Unable to load maintainer review queue.');
      }
    })();
    return () => {
      active = false;
    };
  }, [isUiAdmin, getSessionToken, applyQueueData]);

  const selectedRecord = records.find((r) => r.id === selectedId) || null;

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSubmitting(true);
    setError('');
    setStatusMsg('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) throw new Error('Verified maintainer session token missing.');
      const res = await submitHospitalQueueReviewDecision(token, {
        recordId: selectedRecord.id,
        action,
        reason,
        expectedRevision: selectedRecord.reviewMeta?.revision ?? 0,
        linkedReceiptCode: linkedReceiptCode || undefined,
        correctedUrl: correctedUrl || undefined,
        correctedRequirement: correctedRequirement || undefined,
        correctedLastVerifiedDate: correctedLastVerifiedDate || undefined,
      });
      setStatusMsg(
        `Recorded "${action}" on ${selectedRecord.id} (rev ${res.review?.revision ?? ''}, ${res.changes?.length || 0} field change(s)).`
      );
      setReason('');
      setLinkedReceiptCode('');
      setCorrectedUrl('');
      setCorrectedRequirement('');
      setCorrectedLastVerifiedDate('');
      await loadQueue();
      if (onCatalogUpdated) onCatalogUpdated();
    } catch (err) {
      setError(err?.message || 'Unable to record maintainer review.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResolveAppeal = async (e) => {
    e.preventDefault();
    if (!selectedReceipt) return;
    setResolvingAppeal(true);
    setError('');
    setStatusMsg('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) throw new Error('Verified maintainer session token missing.');
      await submitHospitalQueueCorrectionDecision(token, {
        receiptCode: selectedReceipt,
        resolution,
        resolutionReason,
      });
      setStatusMsg(`Updated request ${selectedReceipt} to "${resolution}".`);
      setResolutionReason('');
      await loadQueue();
    } catch (err) {
      setError(err?.message || 'Unable to update correction or appeal status.');
    } finally {
      setResolvingAppeal(false);
    }
  };

  if (!isUiAdmin) {
    return (
      <section className="hqn-card" aria-labelledby="hqn-maintainer-locked">
        <h3 id="hqn-maintainer-locked">
          <ShieldAlert size={18} aria-hidden="true" /> Maintainer source verification queue
        </h3>
        <p className="hqn-muted">
          Approving, editing, and retiring hospital queue or appointment source records requires an
          authenticated maintainer account verified server-side via Clerk role metadata (never
          email or display name).
        </p>
      </section>
    );
  }

  return (
    <section className="hqn-card hqn-stack" aria-labelledby="hqn-maintainer-heading">
      <div className="hqn-row-between">
        <div>
          <h3 id="hqn-maintainer-heading">
            <ShieldCheck size={18} aria-hidden="true" /> Maintainer source verification &amp; audit queue
          </h3>
          <p className="hqn-muted">
            Server-side Clerk role and jurisdiction scope enforced. Every decision logs field-level
            diffs, reviewer ID, timestamp, and reason.
          </p>
        </div>
        <button
          type="button"
          className="hqn-btn hqn-btn-secondary"
          onClick={loadQueue}
          disabled={loading}
        >
          <RefreshCw size={15} aria-hidden="true" /> {loading ? 'Refreshing…' : 'Refresh queue'}
        </button>
      </div>

      {error && (
        <p role="alert" className="hqn-banner hqn-banner-danger">
          {error}
        </p>
      )}
      {statusMsg && (
        <p role="status" aria-live="polite" className="hqn-banner hqn-banner-success">
          {statusMsg}
        </p>
      )}

      <form onSubmit={handleReviewSubmit} className="hqn-stack hqn-subcard">
        <h4>Review, correct, approve, or retire catalog record</h4>
        <div className="hqn-grid-2">
          <div>
            <label htmlFor="hqn-rev-record">Source record</label>
            <select
              id="hqn-rev-record"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.id} — {rec.verificationStatus} (rev {rec.reviewMeta?.revision ?? 0})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="hqn-rev-action">Review action</label>
            <select
              id="hqn-rev-action"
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
        </div>

        {selectedRecord && (
          <p className="hqn-muted">
            Current status:{' '}
            <strong>
              {VERIFICATION_STATUS_LABELS[selectedRecord.verificationStatus] ||
                selectedRecord.verificationStatus}
            </strong>{' '}
            · Freshness: {selectedRecord.freshness?.label}
          </p>
        )}

        <div className="hqn-grid-2">
          <div>
            <label htmlFor="hqn-rev-reason">Audit reason (required)</label>
            <input
              id="hqn-rev-reason"
              type="text"
              required
              minLength={4}
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Verified current OPD portal notice and dates"
            />
          </div>
          <div>
            <label htmlFor="hqn-rev-receipt">Linked correction receipt (optional)</label>
            <input
              id="hqn-rev-receipt"
              type="text"
              maxLength={40}
              value={linkedReceiptCode}
              onChange={(e) => setLinkedReceiptCode(e.target.value)}
              placeholder="HQN-COR-XXXX-XXXX"
            />
          </div>
        </div>

        {action === 'correct' && (
          <div className="hqn-stack">
            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-rev-url">Updated HTTPS official URL (optional)</label>
                <input
                  id="hqn-rev-url"
                  type="url"
                  value={correctedUrl}
                  onChange={(e) => setCorrectedUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div>
                <label htmlFor="hqn-rev-date">Updated last-verified date (optional)</label>
                <input
                  id="hqn-rev-date"
                  type="date"
                  value={correctedLastVerifiedDate}
                  onChange={(e) => setCorrectedLastVerifiedDate(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="hqn-rev-req">Updated official requirement text (optional)</label>
              <textarea
                id="hqn-rev-req"
                rows={2}
                maxLength={800}
                value={correctedRequirement}
                onChange={(e) => setCorrectedRequirement(e.target.value)}
                placeholder="Authoritative rule text without personal or patient data"
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          className="hqn-btn hqn-btn-primary"
          disabled={submitting || !selectedRecord}
        >
          {submitting ? 'Recording review…' : 'Submit review decision'}
        </button>
      </form>

      <div className="hqn-subcard hqn-stack">
        <h4>Pending citizen corrections &amp; classification appeals ({corrections.length})</h4>
        {corrections.length === 0 ? (
          <p className="hqn-muted">No pending correction requests or appeals in your scope.</p>
        ) : (
          <form onSubmit={handleResolveAppeal} className="hqn-stack">
            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-corr-receipt">Pending request</label>
                <select
                  id="hqn-corr-receipt"
                  value={selectedReceipt}
                  onChange={(e) => setSelectedReceipt(e.target.value)}
                >
                  {corrections.map((c) => (
                    <option key={c.receiptCode} value={c.receiptCode}>
                      {c.receiptCode} — {SUBMISSION_KIND_LABELS[c.submissionKind] || c.submissionKind}{' '}
                      ({c.recordId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-corr-res">Resolution</label>
                <select
                  id="hqn-corr-res"
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value)}
                >
                  {CORRECTION_RESOLUTIONS.map((r) => (
                    <option key={r} value={r}>
                      {CORRECTION_RESOLUTION_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="hqn-corr-reason">Resolution audit reason (required)</label>
              <input
                id="hqn-corr-reason"
                type="text"
                required
                minLength={4}
                maxLength={240}
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
                placeholder="Explain verification outcome against official hospital source"
              />
            </div>
            <button type="submit" className="hqn-btn hqn-btn-secondary" disabled={resolvingAppeal}>
              {resolvingAppeal ? 'Saving resolution…' : 'Record appeal/correction decision'}
            </button>
          </form>
        )}
      </div>

      <div className="hqn-subcard">
        <h4>Recent maintainer audit log ({auditEntries.length})</h4>
        {auditEntries.length === 0 ? (
          <p className="hqn-muted">No review audit events recorded yet.</p>
        ) : (
          <ul className="hqn-audit-list">
            {auditEntries.slice(0, 10).map((entry) => (
              <li key={entry.id}>
                <strong>{entry.recordId}</strong> · {entry.action} ({entry.previousStatus} →{' '}
                {entry.nextStatus}) · {entry.at} · by <code>{entry.reviewer}</code> —{' '}
                {entry.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
