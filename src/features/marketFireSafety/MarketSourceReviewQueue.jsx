import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  CORRECTION_RESOLUTIONS,
  CORRECTION_RESOLUTION_LABELS,
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/marketFireSafety';
import {
  fetchMarketFireAuditTrail,
  fetchMarketFireReviewQueue,
  submitMarketFireCorrectionDecision,
  submitMarketFireReviewDecision,
} from '../../services/marketFireSafetyClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function MarketSourceReviewQueue({ onCatalogUpdated }) {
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
        setError(
          'A verified maintainer session token is required. Role permissions are enforced server-side.'
        );
        setLoading(false);
        return;
      }
      const [queueRes, auditRes] = await Promise.all([
        fetchMarketFireReviewQueue(token),
        fetchMarketFireAuditTrail(token),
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
          fetchMarketFireReviewQueue(token),
          fetchMarketFireAuditTrail(token),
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

  if (!isUiAdmin) {
    return null;
  }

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
      const res = await submitMarketFireReviewDecision(token, {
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
      await submitMarketFireCorrectionDecision(token, {
        receiptCode: selectedReceipt,
        resolution,
        resolutionReason,
      });
      setStatusMsg(`Updated request ${selectedReceipt} to "${resolution}".`);
      setResolutionReason('');
      await loadQueue();
    } catch (err) {
      setError(err?.message || 'Unable to resolve correction or appeal.');
    } finally {
      setResolvingAppeal(false);
    }
  };

  return (
    <section className="mfs-card mfs-review-panel" aria-labelledby="mfs-maintainer-heading">
      <div className="mfs-card-header">
        <div>
          <h3 id="mfs-maintainer-heading">
            <ShieldCheck size={18} aria-hidden="true" /> Maintainer Source Governance &amp; Audit Queue
          </h3>
          <p className="mfs-muted">
            Server-verified admin queue with optimistic revision locking and append-only audit logs.
          </p>
        </div>
        <button
          type="button"
          className="mfs-btn-secondary"
          onClick={loadQueue}
          disabled={loading}
        >
          <RefreshCw size={15} aria-hidden="true" /> {loading ? 'Refreshing...' : 'Refresh Queue'}
        </button>
      </div>

      {error && (
        <div className="mfs-error-banner" role="alert">
          <ShieldAlert size={16} aria-hidden="true" /> {error}
        </div>
      )}
      {statusMsg && (
        <p className="mfs-status-banner" role="status">
          {statusMsg}
        </p>
      )}

      <div className="mfs-two-col">
        <form onSubmit={handleReviewSubmit} className="mfs-subcard">
          <h4>Review / Correct Catalog Source</h4>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-rec">Target source record</label>
            <select
              id="mfs-rev-rec"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.id} — {rec.title} ({VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus}, rev {rec.reviewMeta?.revision ?? 0})
                </option>
              ))}
            </select>
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-act">Review action</label>
            <select
              id="mfs-rev-act"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              {REVIEW_ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {REVIEW_ACTION_LABELS[a]}
                </option>
              ))}
            </select>
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-reason">Verification / change rationale</label>
            <input
              id="mfs-rev-reason"
              type="text"
              required
              minLength={5}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Document official circular/portal check"
            />
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-url">Updated official HTTPS URL (optional)</label>
            <input
              id="mfs-rev-url"
              type="url"
              value={correctedUrl}
              onChange={(e) => setCorrectedUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-date">Updated verification date (YYYY-MM-DD, optional)</label>
            <input
              id="mfs-rev-date"
              type="date"
              value={correctedLastVerifiedDate}
              onChange={(e) => setCorrectedLastVerifiedDate(e.target.value)}
            />
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-req">Corrected statutory requirement text (optional)</label>
            <textarea
              id="mfs-rev-req"
              rows={2}
              value={correctedRequirement}
              onChange={(e) => setCorrectedRequirement(e.target.value)}
            />
          </div>
          <div className="mfs-field">
            <label htmlFor="mfs-rev-receipt">Linked public receipt code (optional)</label>
            <input
              id="mfs-rev-receipt"
              type="text"
              value={linkedReceiptCode}
              onChange={(e) => setLinkedReceiptCode(e.target.value)}
              placeholder="MFS-COR-XXXX-XXXX"
            />
          </div>
          <button type="submit" className="mfs-btn-primary" disabled={submitting || !selectedRecord}>
            {submitting ? 'Saving review...' : 'Apply Maintainer Decision'}
          </button>
        </form>

        <form onSubmit={handleResolveAppeal} className="mfs-subcard">
          <h4>Pending Corrections &amp; Appeals ({corrections.length})</h4>
          {corrections.length === 0 ? (
            <p className="mfs-muted">No pending public corrections or appeals in queue.</p>
          ) : (
            <>
              <div className="mfs-field">
                <label htmlFor="mfs-cor-receipt">Pending submission</label>
                <select
                  id="mfs-cor-receipt"
                  value={selectedReceipt}
                  onChange={(e) => setSelectedReceipt(e.target.value)}
                >
                  {corrections.map((c) => (
                    <option key={c.receiptCode} value={c.receiptCode}>
                      {c.receiptCode} · {SUBMISSION_KIND_LABELS[c.submissionKind] || c.submissionKind} ({c.recordId})
                    </option>
                  ))}
                </select>
              </div>
              <div className="mfs-field">
                <label htmlFor="mfs-cor-decision">Decision</label>
                <select
                  id="mfs-cor-decision"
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
              <div className="mfs-field">
                <label htmlFor="mfs-cor-reason">Resolution note</label>
                <input
                  id="mfs-cor-reason"
                  type="text"
                  required
                  minLength={5}
                  value={resolutionReason}
                  onChange={(e) => setResolutionReason(e.target.value)}
                />
              </div>
              <button type="submit" className="mfs-btn-primary" disabled={resolvingAppeal}>
                {resolvingAppeal ? 'Updating...' : 'Record Correction Decision'}
              </button>
            </>
          )}

          <h4 style={{ marginTop: '1.25rem' }}>Recent Audit Log ({auditEntries.length})</h4>
          {auditEntries.length === 0 ? (
            <p className="mfs-muted">No recorded maintainer changes yet.</p>
          ) : (
            <ul className="mfs-audit-list">
              {auditEntries.slice(0, 8).map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.recordId}</strong> · {entry.action} ({entry.previousStatus} →{' '}
                  {entry.nextStatus}) · {entry.at?.slice(0, 10)}
                </li>
              ))}
            </ul>
          )}
        </form>
      </div>
    </section>
  );
}
