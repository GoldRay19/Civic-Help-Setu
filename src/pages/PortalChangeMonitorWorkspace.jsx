import { useState, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  WifiOff,
} from 'lucide-react';
import DestinationReview from '../features/destinationReview/DestinationReview';
import { useAuth } from '../context/AuthContext';
import { useNetwork } from '../context/NetworkContext';
import {
  DEFAULT_MONITORED_PORTALS,
  destinationReasons,
  listPortalReviewQueue,
  listMonitoredPortals,
  reviewPortalChange,
} from '../services/portalChangeMonitorService';

export default function PortalChangeMonitorWorkspace() {
  const { user } = useAuth();
  const { isOnline } = useNetwork();

  const canReview = user?.isClerk && ['admin', 'reviewer', 'municipal_officer'].includes(user.role);
  const portals = DEFAULT_MONITORED_PORTALS;
  const [localChecks] = useState(() => listMonitoredPortals().filter(item =>
    item && !portals.some(p => p.sourceId === item.sourceId && p.lastCheckedAt === item.lastCheckedAt)
  ));
  const [reviewQueue, setReviewQueue] = useState(() => {
    try {
      return listPortalReviewQueue();
    } catch {
      return [];
    }
  });
  const [errorMsg, setErrorMsg] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const refresh = useCallback(() => {
    try {
      setReviewQueue(listPortalReviewQueue());
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load portal monitor state.');
    }
  }, []);

  const handleReview = (changeId, decision) => {
    if (!canReview) return;
    setErrorMsg('');
    try {
      reviewPortalChange({
        changeId,
        reviewerId: user.role,
        reviewerRole: user.role,
        decision,
        rationale: decision === 'APPROVE' ? 'Accepted for source follow-up' : 'Insufficient evidence',
      });
      refresh();
      setAnnouncement(`Portal change ${changeId} ${decision === 'APPROVE' ? 'approved' : 'rejected'}.`);
    } catch (err) {
      setErrorMsg(err.message || 'Review failed.');
    }
  };

  return (
    <div className="section" style={{ padding: '1.5rem 1rem', maxWidth: '1150px', margin: '0 auto' }}>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <header style={{ marginBottom: '1.5rem', borderBottom: '1px solid var(--border-main, #e2e8f0)', paddingBottom: '1rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: 0, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Activity size={28} color="var(--primary, #2563eb)" aria-hidden="true" />
          Government Portal Change Detection &amp; Broken-Link Monitor
        </h1>
        <p style={{ margin: '0.35rem 0 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
          Check redirects, expired pages, certificate warnings and possible ownership changes. This independent workspace records observations for human review. It cannot confirm a transfer or change an official link.
        </p>
      </header>

      {!isOnline && (
        <div role="status" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', background: 'rgba(234,179,8,0.12)', border: '1px solid rgba(234,179,8,0.4)', marginBottom: '1rem', fontSize: '0.88rem' }}>
          <WifiOff size={16} aria-hidden="true" />
          <span>Offline mode. HTTP checks are paused. Previously loaded references and local flags remain available.</span>
        </div>
      )}

      {errorMsg && (
        <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', background: 'rgba(239,68,68,0.1)', color: '#b91c1c', marginBottom: '1rem', fontSize: '0.88rem' }}>
          <AlertTriangle size={16} aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Monitored Portals */}
      <section aria-label="Monitored Government Portals" style={{ marginBottom: '1.75rem' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 0.75rem 0' }}>
          Monitored Official Sources ({portals.length})
        </h2>

        {portals.map(portal => (
          <DestinationReview key={portal.sourceId} portal={portal} online={isOnline} refresh={refresh} />
        ))}
      </section>

      {localChecks.length > 0 && <details>
        <summary>Previous local checks · may include simulated results</summary>
        {localChecks.map((item, i) => <p key={i}>
          {portals.find(p => p.sourceId === item.sourceId)?.sourceOwner || 'Other local source'}
          {' · '}{new Date(item.lastCheckedAt).toLocaleString()}
          {' · '}{Number.isInteger(item.httpStatus) ? 'HTTP ' + item.httpStatus : 'Status unavailable'}
        </p>)}
      </details>}

      {/* Human Review Queue */}
      <section aria-label="Portal Change Human Review Queue">
        <h2 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '0 0 0.75rem 0' }}>
          Human Review Queue · this browser ({reviewQueue.length})
        </h2>
        <p>These local decisions do not change public records. Use the original source and reviewer notes to assess each flag.</p>
        {reviewQueue.length === 0 ? (
          <div style={{ padding: '1.5rem', borderRadius: '0.6rem', border: '1px dashed var(--border-main, #cbd5e1)', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
            No local flags recorded.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {reviewQueue.map((item) => (
              <div key={item.changeId} style={{ padding: '0.8rem 1rem', borderRadius: '0.5rem', border: '1px solid var(--border-light, #e2e8f0)', fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div>
                  <strong>{portals.find(p => p.sourceId === item.sourceId)?.sourceOwner || 'Other local source'}</strong> — {Object.hasOwn(destinationReasons, item.reason) ? destinationReasons[item.reason] : 'Legacy portal observation'}
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                    Local status · <strong>{item.status}</strong> &bull; Detected {new Date(item.detectedAt).toLocaleString()}
                    {item.reviewedAt && <p>Reviewed {new Date(item.reviewedAt).toLocaleString()} · {
                      item.status === 'APPROVED' ? 'Accepted for follow-up' : 'Insufficient evidence'
                    }</p>}
                  </div>
                </div>
                {canReview && item.status === 'PENDING_REVIEW' && (
                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button type="button" onClick={() => handleReview(item.changeId, 'APPROVE')} style={{ padding: '0.25rem 0.6rem', borderRadius: '0.3rem', border: 'none', background: '#166534', color: '#fff', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                      <CheckCircle2 size={12} aria-hidden="true" /> Accept for follow-up
                    </button>
                    <button type="button" onClick={() => handleReview(item.changeId, 'REJECT')} style={{ padding: '0.25rem 0.6rem', borderRadius: '0.3rem', border: 'none', background: '#991b1b', color: '#fff', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                      <XCircle size={12} aria-hidden="true" /> Insufficient evidence
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
