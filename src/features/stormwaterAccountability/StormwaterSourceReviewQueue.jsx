import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { useOptionalAuth } from '../../context/AuthContext';
import {
  fetchMaintainerAuditLog,
  fetchMaintainerReviewQueue,
  submitMaintainerReviewAction,
} from '../../services/stormwaterAccountabilityClient';
import { REVIEW_ACTIONS } from '../../constants/stormwaterAccountability';

const ACTION_LABELS = {
  approve: 'Approve & verify',
  correct: 'Mark needs correction',
  retire: 'Retire record',
  reopen: 'Reopen record',
};

/**
 * Maintainer review console for approving, correcting, retiring, and reopening
 * stormwater source records (#4306).
 *
 * Security invariant: UI gating uses strictly `user?.role === 'admin'` (never email/displayName),
 * and every API endpoint independently verifies the JWT, `publicMetadata.role`, and jurisdiction.
 */
export default function StormwaterSourceReviewQueue({ onAnnounce, onReviewUpdated }) {
  const auth = useOptionalAuth();
  const user = auth?.user || null;
  const getSessionToken = auth?.getSessionToken || null;

  const isMaintainerRole = user?.role === 'admin';

  const [status, setStatus] = useState('idle'); // idle | loading | ready | error
  const [errorMsg, setErrorMsg] = useState('');
  const [items, setItems] = useState([]);
  const [pendingCorrections, setPendingCorrections] = useState([]);
  const [auditEntries, setAuditEntries] = useState([]);
  const [reasons, setReasons] = useState({});
  const [busyRecordId, setBusyRecordId] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadQueue = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    const token = getSessionToken ? await getSessionToken().catch(() => null) : null;

    const [queueRes, auditRes] = await Promise.all([
      fetchMaintainerReviewQueue({ token }),
      fetchMaintainerAuditLog({ token }),
    ]);

    if (!queueRes.ok) {
      setStatus('error');
      setErrorMsg(queueRes.message || 'Unable to load maintainer review queue.');
      onAnnounce?.(queueRes.message || 'Unable to load maintainer review queue.');
      return;
    }

    setItems(queueRes.data?.items || []);
    setPendingCorrections(queueRes.data?.pendingCorrections || []);
    setAuditEntries(auditRes.ok ? auditRes.data?.entries || [] : []);
    setStatus('ready');
    onAnnounce?.(`Loaded ${(queueRes.data?.items || []).length} source records for review.`);
  }, [getSessionToken, onAnnounce]);

  useEffect(() => {
    if (isMaintainerRole) {
      loadQueue();
    }
  }, [isMaintainerRole, loadQueue]);

  const handleAction = async (item, action) => {
    const reason = (reasons[item.recordId] || '').trim();
    if (reason.length < 5) {
      const msg = 'Enter a maintainer reason (at least 5 characters) before recording this decision.';
      setFeedback(msg);
      onAnnounce?.(msg);
      return;
    }

    setBusyRecordId(item.recordId);
    setFeedback('');
    const token = getSessionToken ? await getSessionToken().catch(() => null) : null;
    const res = await submitMaintainerReviewAction(
      {
        recordId: item.recordId,
        action,
        revision: item.revision,
        reason,
      },
      { token }
    );
    setBusyRecordId('');

    if (!res.ok) {
      const msg = res.message || 'Review decision was refused by the server.';
      setFeedback(msg);
      onAnnounce?.(msg);
      return;
    }

    const doneMsg = `Recorded "${ACTION_LABELS[action]}" for ${item.recordId} (revision ${res.data?.review?.revision}).`;
    setFeedback(doneMsg);
    setReasons((prev) => ({ ...prev, [item.recordId]: '' }));
    onAnnounce?.(doneMsg);
    onReviewUpdated?.();
    await loadQueue();
  };

  if (!isMaintainerRole) {
    return (
      <section className="sw-panel" aria-labelledby="sw-review-heading">
        <h2 id="sw-review-heading">Maintainer Source Review</h2>
        <div className="sw-banner sw-banner--info" role="note">
          <ShieldCheck size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <strong>Server-enforced maintainer access required.</strong> Sign in with an account
            holding the verified <code>admin</code> role in identity-provider metadata. Access is
            never inferred from email addresses or display names, and the API rejects unauthorized
            requests with HTTP 401/403.
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="sw-panel" aria-labelledby="sw-review-heading">
      <div className="sw-hero-top">
        <h2 id="sw-review-heading">Maintainer Source Review Queue</h2>
        <button type="button" className="sw-btn" onClick={loadQueue} disabled={status === 'loading'}>
          <RefreshCw size={15} aria-hidden="true" />
          Refresh queue
        </button>
      </div>
      <p className="sw-muted">
        Every approval, correction flag, retirement, or reopen writes an append-only audit entry
        with timestamp, reviewer attribution, revision number, and reason.
      </p>

      {feedback && (
        <div className="sw-banner sw-banner--info" role="status">
          {feedback}
        </div>
      )}

      {status === 'loading' && <p role="status">Loading maintainer review queue…</p>}
      {status === 'error' && (
        <div className="sw-banner sw-banner--danger" role="alert">
          {errorMsg}
        </div>
      )}

      {status === 'ready' && (
        <>
          <h3>Catalog Records ({items.length})</h3>
          {items.length === 0 ? (
            <p className="sw-muted">No records fall within your assigned jurisdiction scope.</p>
          ) : (
            <div className="sw-table-wrap">
              <table className="sw-table">
                <thead>
                  <tr>
                    <th scope="col">ID & Title</th>
                    <th scope="col">Status</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Rev</th>
                    <th scope="col">Decision Reason & Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.recordId}>
                      <td>
                        <strong>{item.recordId}</strong>
                        <div>{item.title}</div>
                        <div className="sw-muted">{item.state}</div>
                      </td>
                      <td>
                        <span className="sw-badge">{item.verificationStatus}</span>
                      </td>
                      <td>{item.lastVerifiedDate || 'Unconfirmed'}</td>
                      <td>{item.revision}</td>
                      <td>
                        <div className="sw-field">
                          <label htmlFor={`sw-reason-${item.recordId}`} className="sw-sr-only">
                            Review reason for {item.recordId}
                          </label>
                          <input
                            id={`sw-reason-${item.recordId}`}
                            type="text"
                            placeholder="Reason (min 5 chars)"
                            value={reasons[item.recordId] || ''}
                            onChange={(e) =>
                              setReasons((prev) => ({ ...prev, [item.recordId]: e.target.value }))
                            }
                          />
                        </div>
                        <div className="sw-actions-row">
                          {REVIEW_ACTIONS.map((action) => (
                            <button
                              key={action}
                              type="button"
                              className={action === 'retire' ? 'sw-btn sw-btn--danger' : 'sw-btn'}
                              disabled={busyRecordId === item.recordId}
                              onClick={() => handleAction(item, action)}
                            >
                              {ACTION_LABELS[action]}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3>Pending Citizen Correction Requests ({pendingCorrections.length})</h3>
          {pendingCorrections.length === 0 ? (
            <p className="sw-muted">No pending correction requests.</p>
          ) : (
            <ul className="sw-evidence-list">
              {pendingCorrections.map((corr) => (
                <li key={corr.receiptCode} className="sw-evidence-item">
                  <div>
                    <strong>{corr.receiptCode}</strong> · {corr.recordId} ({corr.issueType})
                    <div className="sw-muted">{corr.note}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <h3>Audit Trail ({auditEntries.length})</h3>
          {auditEntries.length === 0 ? (
            <p className="sw-muted">No maintainer audit entries recorded yet.</p>
          ) : (
            <ul className="sw-meta-list">
              {auditEntries.slice(0, 20).map((entry) => (
                <li key={entry.auditId}>
                  <strong>{entry.recordId}</strong> — {entry.action} ({entry.previousStatus} →{' '}
                  {entry.nextStatus}, rev {entry.revision}) by {entry.reviewerId} ({entry.reviewerRole})
                  at {entry.timestamp}: {entry.reason}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
