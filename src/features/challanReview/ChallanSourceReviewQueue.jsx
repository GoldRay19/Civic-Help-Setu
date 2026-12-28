import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  CORRECTION_RESOLUTIONS,
  CORRECTION_RESOLUTION_LABELS,
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/trafficChallanReview';
import {
  fetchChallanAuditTrail,
  fetchChallanReviewQueue,
  submitChallanCorrectionDecision,
  submitChallanReviewDecision,
} from '../../services/trafficChallanReviewClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function ChallanSourceReviewQueue({ onCatalogUpdated }) {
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
        fetchChallanReviewQueue(token),
        fetchChallanAuditTrail(token),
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
          fetchChallanReviewQueue(token),
          fetchChallanAuditTrail(token),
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
      const res = await submitChallanReviewDecision(token, {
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
      await submitChallanCorrectionDecision(token, {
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
    <section className="ecr-card ecr-stack" aria-labelledby="ecr-maintainer-heading">
      <div className="ecr-row-between">
        <div>
          <h3 id="ecr-maintainer-heading">
            <ShieldCheck size={18} aria-hidden="true" /> Maintainer Source Review &amp; Audit Queue
          </h3>
          <p className="ecr-muted">
            Authorised strictly server-side using Clerk JWT verification and role/jurisdiction
            metadata. Records who changed a source, what changed, when, and why.
          </p>
        </div>
        {isUiAdmin && (
          <button
            type="button"
            className="ecr-btn ecr-btn-secondary"
            onClick={loadQueue}
            disabled={loading}
          >
            <RefreshCw size={15} aria-hidden="true" /> {loading ? 'Refreshing…' : 'Refresh queue'}
          </button>
        )}
      </div>

      {!isUiAdmin && (
        <div className="ecr-banner ecr-banner-info" role="note">
          <ShieldAlert size={16} aria-hidden="true" /> Sign in with an authorised maintainer
          account (verified server-side via Clerk role metadata, never by email or display name) to
          review, approve, correct, or retire source records.
        </div>
      )}

      {error && (
        <p role="alert" className="ecr-banner ecr-banner-danger">
          {error}
        </p>
      )}
      {statusMsg && (
        <p role="status" aria-live="polite" className="ecr-banner ecr-banner-success">
          {statusMsg}
        </p>
      )}

      {isUiAdmin && (
        <>
          <form onSubmit={handleReviewSubmit} className="ecr-stack ecr-subcard">
            <h4>Source decision</h4>
            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-rev-record">Catalog record</label>
                <select
                  id="ecr-rev-record"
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
              <div>
                <label htmlFor="ecr-rev-action">Review action</label>
                <select
                  id="ecr-rev-action"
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

            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-rev-reason">Audit reason (required)</label>
                <input
                  id="ecr-rev-reason"
                  type="text"
                  required
                  minLength={4}
                  maxLength={240}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Describe verification outcome or reason for retirement"
                />
              </div>
              <div>
                <label htmlFor="ecr-rev-receipt">Linked correction receipt (optional)</label>
                <input
                  id="ecr-rev-receipt"
                  type="text"
                  value={linkedReceiptCode}
                  onChange={(e) => setLinkedReceiptCode(e.target.value)}
                  placeholder="ECR-COR-XXXX-XXXX"
                />
              </div>
            </div>

            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-rev-url">Updated official HTTPS URL (optional)</label>
                <input
                  id="ecr-rev-url"
                  type="url"
                  value={correctedUrl}
                  onChange={(e) => setCorrectedUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div>
                <label htmlFor="ecr-rev-date">Updated verification date (YYYY-MM-DD, optional)</label>
                <input
                  id="ecr-rev-date"
                  type="date"
                  value={correctedLastVerifiedDate}
                  onChange={(e) => setCorrectedLastVerifiedDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ecr-rev-req">Corrected official requirement summary (optional)</label>
              <textarea
                id="ecr-rev-req"
                rows={2}
                maxLength={800}
                value={correctedRequirement}
                onChange={(e) => setCorrectedRequirement(e.target.value)}
                placeholder="Update official procedure summary without personal details"
              />
            </div>

            <button type="submit" className="ecr-btn ecr-btn-primary" disabled={submitting}>
              {submitting ? 'Recording decision…' : 'Record maintainer decision'}
            </button>
          </form>

          {corrections.length > 0 && (
            <form onSubmit={handleResolveAppeal} className="ecr-stack ecr-subcard">
              <h4>Pending public corrections &amp; classification appeals ({corrections.length})</h4>
              <div className="ecr-grid-2">
                <div>
                  <label htmlFor="ecr-appeal-receipt">Queued request</label>
                  <select
                    id="ecr-appeal-receipt"
                    value={selectedReceipt}
                    onChange={(e) => setSelectedReceipt(e.target.value)}
                  >
                    {corrections.map((item) => (
                      <option key={item.receiptCode} value={item.receiptCode}>
                        {item.receiptCode} · {SUBMISSION_KIND_LABELS[item.submissionKind] || item.submissionKind} · {item.recordId}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ecr-appeal-res">Resolution decision</label>
                  <select
                    id="ecr-appeal-res"
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value)}
                  >
                    {CORRECTION_RESOLUTIONS.map((resOpt) => (
                      <option key={resOpt} value={resOpt}>
                        {CORRECTION_RESOLUTION_LABELS[resOpt]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="ecr-appeal-reason">Resolution note for audit log (required)</label>
                <input
                  id="ecr-appeal-reason"
                  type="text"
                  required
                  minLength={4}
                  maxLength={240}
                  value={resolutionReason}
                  onChange={(e) => setResolutionReason(e.target.value)}
                  placeholder="Explain decision on reported issue or classification appeal"
                />
              </div>
              <button type="submit" className="ecr-btn ecr-btn-secondary" disabled={resolvingAppeal}>
                {resolvingAppeal ? 'Saving resolution…' : 'Resolve / record appeal decision'}
              </button>
            </form>
          )}

          {auditEntries.length > 0 && (
            <div className="ecr-subcard">
              <h4>Recent source review audit log ({auditEntries.length})</h4>
              <ul className="ecr-audit-list">
                {auditEntries.slice(0, 12).map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.recordId}</strong> · {entry.action} (rev {entry.revision}) by{' '}
                    <code>{entry.reviewer}</code> on {entry.at} — {entry.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
