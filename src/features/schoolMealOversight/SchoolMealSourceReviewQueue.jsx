import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  CORRECTION_RESOLUTIONS,
  CORRECTION_RESOLUTION_LABELS,
  REVIEW_ACTIONS,
  REVIEW_ACTION_LABELS,
  SUBMISSION_KIND_LABELS,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/schoolMealOversight';
import {
  fetchSchoolMealAuditTrail,
  fetchSchoolMealReviewQueue,
  submitSchoolMealCorrectionDecision,
  submitSchoolMealReviewDecision,
} from '../../services/schoolMealOversightClient';
import { useOptionalAuth } from '../../context/AuthContext';

export default function SchoolMealSourceReviewQueue({ onCatalogUpdated }) {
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

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) {
        setError(
          'A verified session token is required. Maintainer permissions are enforced server-side.'
        );
        setLoading(false);
        return;
      }
      const [queueRes, auditRes] = await Promise.all([
        fetchSchoolMealReviewQueue(token),
        fetchSchoolMealAuditTrail(token),
      ]);
      const nextRecords = queueRes?.records || [];
      const nextCorrections = queueRes?.pendingCorrections || [];
      setRecords(nextRecords);
      setCorrections(nextCorrections);
      setAuditEntries(auditRes?.entries || []);
      setSelectedId((prev) => prev || nextRecords[0]?.id || '');
      setSelectedReceipt((prev) => prev || nextCorrections[0]?.receiptCode || '');
      setStatusMsg(
        `Loaded ${nextRecords.length} reviewable source record(s) and ${nextCorrections.length} pending correction/appeal item(s).`
      );
    } catch (err) {
      setError(err?.message || 'Unable to load maintainer review queue.');
    } finally {
      setLoading(false);
    }
  }, [getSessionToken]);

  useEffect(() => {
    if (!isUiAdmin || !getSessionToken) return undefined;
    let active = true;
    (async () => {
      try {
        const token = await getSessionToken();
        if (!active) return;
        if (!token) {
          setError(
            'A verified session token is required. Maintainer permissions are enforced server-side.'
          );
          return;
        }
        const [queueRes, auditRes] = await Promise.all([
          fetchSchoolMealReviewQueue(token),
          fetchSchoolMealAuditTrail(token),
        ]);
        if (!active) return;
        const nextRecords = queueRes?.records || [];
        const nextCorrections = queueRes?.pendingCorrections || [];
        setRecords(nextRecords);
        setCorrections(nextCorrections);
        setAuditEntries(auditRes?.entries || []);
        setSelectedId((prev) => prev || nextRecords[0]?.id || '');
        setSelectedReceipt((prev) => prev || nextCorrections[0]?.receiptCode || '');
        setStatusMsg(
          `Loaded ${nextRecords.length} reviewable source record(s) and ${nextCorrections.length} pending correction/appeal item(s).`
        );
      } catch (err) {
        if (active) setError(err?.message || 'Unable to load maintainer review queue.');
      }
    })();
    return () => {
      active = false;
    };
  }, [isUiAdmin, getSessionToken]);

  const selectedRecord = records.find((r) => r.id === selectedId) || null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedRecord) return;
    setSubmitting(true);
    setError('');
    setStatusMsg('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) throw new Error('Verified maintainer session token missing.');
      const res = await submitSchoolMealReviewDecision(token, {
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
        `Recorded "${action}" for ${selectedRecord.id} (revision ${res?.review?.revision ?? 'updated'}).`
      );
      setReason('');
      setCorrectedUrl('');
      setCorrectedRequirement('');
      setCorrectedLastVerifiedDate('');
      setLinkedReceiptCode('');
      await loadQueue();
      if (onCatalogUpdated) onCatalogUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to record maintainer review decision.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCorrectionDecision = async (e) => {
    e.preventDefault();
    if (!selectedReceipt) return;
    setResolvingAppeal(true);
    setError('');
    setStatusMsg('');
    try {
      const token = getSessionToken ? await getSessionToken() : null;
      if (!token) throw new Error('Verified maintainer session token missing.');
      const res = await submitSchoolMealCorrectionDecision(token, {
        receiptCode: selectedReceipt,
        resolution,
        reason: resolutionReason,
      });
      setStatusMsg(
        `Updated request ${selectedReceipt} to "${res?.correction?.status || resolution}".`
      );
      setResolutionReason('');
      await loadQueue();
    } catch (err) {
      setError(err?.message || 'Failed to update correction or appeal status.');
    } finally {
      setResolvingAppeal(false);
    }
  };

  if (!isUiAdmin) {
    return null;
  }

  return (
    <section
      className="smm-card smm-admin-panel"
      aria-labelledby="smm-admin-heading"
    >
      <div className="smm-admin-header">
        <div>
          <span className="smm-badge smm-badge-admin">
            <ShieldCheck size={14} aria-hidden="true" />
            Maintainer Source Review & Audit Queue
          </span>
          <h3 id="smm-admin-heading">Review, Correct, or Retire Source Records</h3>
          <p className="smm-muted">
            Authorization and jurisdiction scope are enforced server-side via Clerk JWT metadata.
            Never record personal or student information in decision reasons.
          </p>
        </div>
        <button
          type="button"
          className="smm-btn smm-btn-secondary"
          onClick={loadQueue}
          disabled={loading}
        >
          <RefreshCw size={15} aria-hidden="true" />
          {loading ? 'Refreshing…' : 'Refresh Queue'}
        </button>
      </div>

      {error && (
        <div className="smm-alert smm-alert-error" role="alert">
          <ShieldAlert size={16} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {statusMsg && (
        <div className="smm-alert smm-alert-ok" role="status" aria-live="polite">
          <span>{statusMsg}</span>
        </div>
      )}

      {records.length > 0 && (
        <form onSubmit={handleSubmit} className="smm-form-grid">
          <div className="smm-field">
            <label htmlFor="smm-admin-record">Source record</label>
            <select
              id="smm-admin-record"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>
                  {rec.id} — {rec.title} ({VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus} · rev {rec.reviewMeta?.revision ?? 0})
                </option>
              ))}
            </select>
          </div>

          <div className="smm-field">
            <label htmlFor="smm-admin-action">Maintainer action</label>
            <select
              id="smm-admin-action"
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

          <div className="smm-field smm-field-wide">
            <label htmlFor="smm-admin-reason">Reason for audit trail (required, non-PII)</label>
            <input
              id="smm-admin-reason"
              type="text"
              required
              minLength={5}
              maxLength={240}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Confirmed HTTPS link and circular date against State Education directory."
            />
          </div>

          <div className="smm-field">
            <label htmlFor="smm-admin-url">Updated official HTTPS URL (optional)</label>
            <input
              id="smm-admin-url"
              type="url"
              value={correctedUrl}
              onChange={(e) => setCorrectedUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="smm-field">
            <label htmlFor="smm-admin-verified">Updated verification date (YYYY-MM-DD, optional)</label>
            <input
              id="smm-admin-verified"
              type="date"
              value={correctedLastVerifiedDate}
              onChange={(e) => setCorrectedLastVerifiedDate(e.target.value)}
            />
          </div>

          <div className="smm-field">
            <label htmlFor="smm-admin-receipt">Resolve linked correction receipt (optional)</label>
            <input
              id="smm-admin-receipt"
              type="text"
              value={linkedReceiptCode}
              onChange={(e) => setLinkedReceiptCode(e.target.value)}
              placeholder="MDM-COR-XXXX-XXXX"
            />
          </div>

          <div className="smm-field smm-field-wide">
            <label htmlFor="smm-admin-req">Updated official requirement note (optional)</label>
            <textarea
              id="smm-admin-req"
              rows={2}
              value={correctedRequirement}
              onChange={(e) => setCorrectedRequirement(e.target.value)}
              placeholder="Only verified wording from authoritative government notices."
            />
          </div>

          <div className="smm-field smm-field-wide">
            <button
              type="submit"
              className="smm-btn smm-btn-primary"
              disabled={submitting || reason.trim().length < 5}
            >
              {submitting ? 'Saving Decision…' : 'Record Maintainer Decision'}
            </button>
          </div>
        </form>
      )}

      {corrections.length > 0 && (
        <div className="smm-subpanel">
          <h4>Pending Source Corrections & Classification Appeals ({corrections.length})</h4>
          <ul className="smm-plain-list">
            {corrections.map((c) => (
              <li key={c.receiptCode}>
                <strong>{c.receiptCode}</strong> · {SUBMISSION_KIND_LABELS[c.submissionKind] || c.submissionKind} · Target: <code>{c.recordId}</code> · Reason: {c.reason}
                <p className="smm-muted">{c.note}</p>
              </li>
            ))}
          </ul>

          <form onSubmit={handleCorrectionDecision} className="smm-form-grid">
            <div className="smm-field">
              <label htmlFor="smm-cor-select">Pending receipt</label>
              <select
                id="smm-cor-select"
                value={selectedReceipt}
                onChange={(e) => setSelectedReceipt(e.target.value)}
              >
                {corrections.map((c) => (
                  <option key={c.receiptCode} value={c.receiptCode}>
                    {c.receiptCode} ({c.recordId})
                  </option>
                ))}
              </select>
            </div>
            <div className="smm-field">
              <label htmlFor="smm-cor-resolution">Resolution</label>
              <select
                id="smm-cor-resolution"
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
            <div className="smm-field smm-field-wide">
              <label htmlFor="smm-cor-reason">Resolution reason (non-PII)</label>
              <input
                id="smm-cor-reason"
                type="text"
                required
                minLength={5}
                maxLength={240}
                value={resolutionReason}
                onChange={(e) => setResolutionReason(e.target.value)}
              />
            </div>
            <div className="smm-field smm-field-wide">
              <button
                type="submit"
                className="smm-btn smm-btn-secondary"
                disabled={resolvingAppeal || resolutionReason.trim().length < 5}
              >
                {resolvingAppeal ? 'Updating…' : 'Resolve Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {auditEntries.length > 0 && (
        <div className="smm-subpanel">
          <h4>Recent Maintainer Audit History ({auditEntries.length})</h4>
          <ul className="smm-plain-list">
            {auditEntries.slice(0, 10).map((entry) => (
              <li key={entry.id}>
                <strong>{entry.recordId}</strong> · {entry.action} ({entry.previousStatus} →{' '}
                {entry.nextStatus}) · By <code>{entry.reviewer}</code> at {entry.at}
                <div className="smm-muted">Reason: {entry.reason}</div>
                {Array.isArray(entry.changes) && entry.changes.length > 0 && (
                  <div className="smm-muted">
                    Changed:{' '}
                    {entry.changes
                      .map((ch) => `${ch.field}: ${String(ch.from ?? 'null')} → ${String(ch.to ?? 'null')}`)
                      .join('; ')}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
