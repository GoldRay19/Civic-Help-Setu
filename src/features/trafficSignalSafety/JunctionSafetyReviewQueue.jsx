import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  CORRECTION_RESOLUTIONS,
  CORRECTION_RESOLUTION_LABELS,
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/trafficSignalSafety';
import {
  fetchSignalSafetyAuditTrail,
  fetchSignalSafetyReviewQueue,
  submitSignalSafetyCorrectionDecision,
  submitSignalSafetyReviewDecision,
} from '../../services/trafficSignalSafetyClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function JunctionSafetyReviewQueue({ onCatalogUpdated }) {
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
        fetchSignalSafetyReviewQueue(token),
        fetchSignalSafetyAuditTrail(token),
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
          fetchSignalSafetyReviewQueue(token),
          fetchSignalSafetyAuditTrail(token),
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
      const res = await submitSignalSafetyReviewDecision(token, {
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
      await submitSignalSafetyCorrectionDecision(token, {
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

  return (
    <section className="tsj-card tsj-stack" aria-labelledby="tsj-maintainer-heading">
      <div className="tsj-row-between">
        <div>
          <h2 id="tsj-maintainer-heading">
            <ShieldCheck size={18} aria-hidden="true" /> Maintainer Source Review Queue
          </h2>
          <p className="tsj-muted">
            Approving, correcting, flagging conflicts, retiring, and resolving appeals require
            server-verified Clerk maintainer authorization and jurisdiction scope.
          </p>
        </div>
        {isUiAdmin && (
          <button
            type="button"
            className="tsj-btn tsj-btn-secondary"
            onClick={loadQueue}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" /> {loading ? 'Loading…' : 'Reload queue'}
          </button>
        )}
      </div>

      {!isUiAdmin ? (
        <div className="tsj-banner tsj-banner-info" role="note">
          <ShieldAlert size={16} aria-hidden="true" />{' '}
          <span>
            Maintainer review controls are restricted to authenticated maintainers with server-verified
            admin metadata. Residents can still submit zero-PII source corrections and classification
            appeals above.
          </span>
        </div>
      ) : (
        <div className="tsj-stack">
          {error && (
            <p role="alert" className="tsj-banner tsj-banner-danger">
              {error}
            </p>
          )}
          {statusMsg && (
            <p role="status" aria-live="polite" className="tsj-banner tsj-banner-success">
              {statusMsg}
            </p>
          )}

          {records.length > 0 && (
            <form onSubmit={handleReviewSubmit} className="tsj-subcard tsj-stack">
              <h3>Review or update source record</h3>
              <div className="tsj-grid-2">
                <div>
                  <label htmlFor="tsj-rev-record">Source record</label>
                  <select
                    id="tsj-rev-record"
                    value={selectedId}
                    onChange={(e) => setSelectedId(e.target.value)}
                  >
                    {records.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.id} — {VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus} (rev{' '}
                        {rec.reviewMeta?.revision ?? 0})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tsj-rev-action">Review action</label>
                  <select
                    id="tsj-rev-action"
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

              <div className="tsj-grid-2">
                <div>
                  <label htmlFor="tsj-rev-url">Corrected official HTTPS URL on the same host (optional)</label>
                  <input
                    id="tsj-rev-url"
                    type="url"
                    value={correctedUrl}
                    onChange={(e) => setCorrectedUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label htmlFor="tsj-rev-date">Verification date (required when changing URL or guidance)</label>
                  <input
                    id="tsj-rev-date"
                    type="date"
                    value={correctedLastVerifiedDate}
                    onChange={(e) => setCorrectedLastVerifiedDate(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="tsj-rev-req">Corrected official requirement (optional)</label>
                <textarea
                  id="tsj-rev-req"
                  rows={2}
                  value={correctedRequirement}
                  onChange={(e) => setCorrectedRequirement(e.target.value)}
                  placeholder="Optional updated summary grounded strictly in the official source."
                />
              </div>

              <div className="tsj-grid-2">
                <div>
                  <label htmlFor="tsj-rev-reason">Audit reason (required)</label>
                  <input
                    id="tsj-rev-reason"
                    type="text"
                    required
                    minLength={4}
                    maxLength={240}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Why is this status or metadata changing?"
                  />
                </div>
                <div>
                  <label htmlFor="tsj-rev-receipt">Linked correction receipt (optional)</label>
                  <input
                    id="tsj-rev-receipt"
                    type="text"
                    value={linkedReceiptCode}
                    onChange={(e) => setLinkedReceiptCode(e.target.value)}
                    placeholder="TSJ-COR-..."
                  />
                </div>
              </div>

              <button type="submit" className="tsj-btn tsj-btn-primary" disabled={submitting}>
                {submitting ? 'Saving audit record…' : 'Apply review decision'}
              </button>
            </form>
          )}

          {corrections.length > 0 && (
            <form onSubmit={handleResolveAppeal} className="tsj-subcard tsj-stack">
              <h3>Pending resident corrections &amp; classification appeals ({corrections.length})</h3>
              <div className="tsj-grid-2">
                <div>
                  <label htmlFor="tsj-corr-select">Pending request</label>
                  <select
                    id="tsj-corr-select"
                    value={selectedReceipt}
                    onChange={(e) => setSelectedReceipt(e.target.value)}
                  >
                    {corrections.map((c) => (
                      <option key={c.receiptCode} value={c.receiptCode}>
                        {c.receiptCode} — {SUBMISSION_KIND_LABELS[c.submissionKind] || c.submissionKind} ({c.recordId})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tsj-corr-res">Resolution</label>
                  <select
                    id="tsj-corr-res"
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                  >
                    {CORRECTION_RESOLUTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {CORRECTION_RESOLUTION_LABELS[opt]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="tsj-corr-res-reason">Resolution note (required)</label>
                <input
                  id="tsj-corr-res-reason"
                  type="text"
                  required
                  minLength={4}
                  maxLength={240}
                  value={resolutionReason}
                  onChange={(e) => setResolutionReason(e.target.value)}
                  placeholder="Document verified check or outcome."
                />
              </div>
              <button
                type="submit"
                className="tsj-btn tsj-btn-secondary"
                disabled={resolvingAppeal}
              >
                {resolvingAppeal ? 'Updating…' : 'Record appeal / correction decision'}
              </button>
            </form>
          )}

          <div>
            <h3>Recent append-only audit log ({auditEntries.length})</h3>
            {auditEntries.length === 0 ? (
              <p className="tsj-muted">No recorded maintainer audit events yet.</p>
            ) : (
              <ul className="tsj-audit-list">
                {auditEntries.slice(0, 12).map((entry) => (
                  <li key={entry.id} className="tsj-evidence-item">
                    <div>
                      <strong>{entry.recordId}</strong> · {entry.action} ({entry.previousStatus} →{' '}
                      {entry.nextStatus}) · rev {entry.revision}
                    </div>
                    <p className="tsj-muted">
                      Who: {entry.reviewer} · When: {entry.at} · Why: {entry.reason}
                    </p>
                    {Array.isArray(entry.changes) && entry.changes.length > 0 && (
                      <p className="tsj-muted">
                        Changes:{' '}
                        {entry.changes
                          .map((ch) => `${ch.field}: ${String(ch.before)} → ${String(ch.after)}`)
                          .join(' | ')}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
