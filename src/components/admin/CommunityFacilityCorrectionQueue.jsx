import { useCallback, useEffect, useMemo, useState } from 'react';
import { Building2, CheckCircle2, ExternalLink, History, RotateCw, Search, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { FACILITY_CORRECTION_STATUSES } from '../../services/communityFacilityCorrectionService.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

const STATUS_TONES = {
  submitted: 'var(--warning, #b45309)',
  under_review: 'var(--accent-main)',
  verified_pending_catalog_update: 'var(--success, #15803d)',
  not_verified: 'var(--danger, #b91c1c)',
  closed_no_change: 'var(--text-secondary)',
};

const formatDate = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString();
};

export default function CommunityFacilityCorrectionQueue() {
  const { getSessionToken } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState('newest');
  const [reviewReason, setReviewReason] = useState({});
  const [verifiedSourceByReport, setVerifiedSourceByReport] = useState({});
  const [busyId, setBusyId] = useState('');
  const [auditByReport, setAuditByReport] = useState({});
  const [auditError, setAuditError] = useState({});

  const loadQueue = useCallback(async ({ append = false, after = null } = {}) => {
    setLoading(true);
    setError('');
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('Moderator sign-in is required to view facility reports.');
      const query = new URLSearchParams({ limit: '20' });
      if (after) query.set('cursor', after);
      const response = await fetch(`/api/community-facility-corrections/reviews?${query}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The review queue is unavailable.');
      setItems((previous) => {
        const combined = append ? [...previous, ...(data.items || [])] : (data.items || []);
        return [...new Map(combined.map((item) => [item.id, item])).values()];
      });
      setCursor(data.nextCursor || null);
    } catch (failure) {
      setError(failure.message || 'The review queue could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [getSessionToken]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadQueue(), 0);
    return () => window.clearTimeout(timer);
  }, [loadQueue]);

  const review = async (item, action) => {
    setBusyId(item.id);
    setError('');
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('Moderator sign-in is required to save a review.');
      const response = await fetch('/api/community-facility-corrections/review', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          reportId: item.id,
          action,
          expectedRevision: item.revision,
          reason: reviewReason[item.id] || '',
          ...(action === 'verify' ? { verifiedSource: verifiedSourceByReport[item.id] || {} } : {}),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Review action was not saved. Reload and retry.');
      setItems((previous) => previous.map((row) => row.id === item.id ? data.item : row));
      toast?.success?.(data.message || 'Review status saved.');
      setReviewReason((previous) => ({ ...previous, [item.id]: '' }));
    } catch (failure) {
      setError(failure.message || 'Review action was not saved.');
    } finally {
      setBusyId('');
    }
  };

  const loadAudit = async (item) => {
    if (auditByReport[item.id]) {
      setAuditByReport((previous) => ({ ...previous, [item.id]: null }));
      return;
    }
    setAuditError((previous) => ({ ...previous, [item.id]: '' }));
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('Moderator sign-in is required to view review history.');
      const response = await fetch(`/api/community-facility-corrections/audit?reportId=${encodeURIComponent(item.id)}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Review history is unavailable.');
      setAuditByReport((previous) => ({ ...previous, [item.id]: data.entries || [] }));
    } catch (failure) {
      setAuditError((previous) => ({ ...previous, [item.id]: failure.message || 'Review history is unavailable.' }));
    }
  };

  const visibleItems = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return items.filter((item) => (statusFilter === 'all' || item.status === statusFilter)
      && (!needle || [item.facilityName, item.facilityId, item.jurisdiction?.state, item.jurisdiction?.district, item.description]
        .some((value) => String(value || '').toLowerCase().includes(needle))))
      .sort((a, b) => {
        const dateDiff = new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime();
        const orderedDate = sortOrder === 'newest' ? -dateDiff : dateDiff;
        return orderedDate || String(a.id).localeCompare(String(b.id));
      });
  }, [items, search, statusFilter, sortOrder]);

  return (
    <section className="card" aria-labelledby="community-facility-correction-queue-title" style={{ padding: '1.25rem', marginTop: '2rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h3 id="community-facility-correction-queue-title"><Building2 size={18} aria-hidden="true" /> Public facility information review</h3>
          <p>Reports are user observations until checked. Verifying a report does not automatically change the public listing.</p>
        </div>
        <button type="button" onClick={() => loadQueue()} disabled={loading}><RotateCw size={15} aria-hidden="true" /> Refresh</button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.7rem', margin: '1rem 0' }}>
        <label style={{ display: 'grid', gap: '0.3rem' }}>
          <span>Search loaded reports</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}><Search size={15} aria-hidden="true" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
        </label>
        <label style={{ display: 'grid', gap: '0.3rem' }}>
          <span>Filter status</span>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="all">All statuses</option>
            {Object.entries(FACILITY_CORRECTION_STATUSES).map(([status, label]) => <option value={status} key={status}>{label}</option>)}
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.3rem' }}>
          <span>Sort reports</span>
          <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>
      </div>

      {loading && <p role="status" aria-live="polite">Loading facility reports…</p>}
      {error && <p role="alert">{error} <button type="button" onClick={() => loadQueue()}>Retry</button></p>}
      {!loading && !error && items.length === 0 && <p role="status">No facility reports have been submitted.</p>}
      {!loading && !error && items.length > 0 && visibleItems.length === 0 && <p role="status">No reports match these filters.</p>}

      <div style={{ display: 'grid', gap: '0.9rem' }}>
        {visibleItems.map((item) => {
          const referenceUrl = item.reference?.url ? safeHttpUrl(item.reference.url) : '';
          return (
            <article key={item.id} style={{ border: '1px solid var(--border-main)', borderRadius: '0.7rem', padding: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.7rem', flexWrap: 'wrap' }}>
                <div>
                  <h4>{item.facilityName}</h4>
                  <p>{item.correctionType.replaceAll('_', ' ')} · {item.jurisdiction?.district ? `${item.jurisdiction.district}, ` : ''}{item.jurisdiction?.state} · Submitted {formatDate(item.submittedAt)}</p>
                </div>
                <strong style={{ color: STATUS_TONES[item.status] || 'inherit' }}>{FACILITY_CORRECTION_STATUSES[item.status] || item.status}</strong>
              </div>
              <dl>
                {item.listedInformation && <><dt>Information currently shown</dt><dd>{item.listedInformation}</dd></>}
                {item.proposedInformation && <><dt>Suggested correction</dt><dd>{item.proposedInformation}</dd></>}
                <dt>Observation</dt><dd>{item.description}</dd>
                <dt>Revision</dt><dd>{item.revision}</dd>
              </dl>
              {referenceUrl && <p>
                User-provided reference — unverified: <a href={referenceUrl} target="_blank" rel="noopener noreferrer">Open reference <ExternalLink size={13} aria-hidden="true" /></a>
                {item.reference?.issuingAuthority ? ` · Issuer stated by reporter: ${item.reference.issuingAuthority}` : ''}
                {item.reference?.publicationDate ? ` · Date stated by reporter: ${item.reference.publicationDate}` : ''}
              </p>}
              {item.referenceVerification && <p>
                Moderator-checked source: {item.referenceVerification.issuingAuthority || 'Issuer not recorded'} · Publication date {item.referenceVerification.publicationDate || 'not stated by source'} · Last verified {formatDate(item.referenceVerification.lastVerifiedAt)}. <a href={safeHttpUrl(item.referenceVerification.sourceUrl)} target="_blank" rel="noopener noreferrer">Open checked source <ExternalLink size={13} aria-hidden="true" /></a>
              </p>}
              {item.reviewReason && <p>Latest moderator note: {item.reviewReason}</p>}

              <button type="button" onClick={() => loadAudit(item)}><History size={14} aria-hidden="true" /> {auditByReport[item.id] ? 'Hide review history' : 'View review history'}</button>
              {auditError[item.id] && <p role="alert">{auditError[item.id]}</p>}
              {Array.isArray(auditByReport[item.id]) && <ol aria-label={`Review history for ${item.facilityName}`}>
                {auditByReport[item.id].map((entry) => <li key={entry.id}>{formatDate(entry.occurredAt)} · {entry.previousStatus ? `${entry.previousStatus} → ` : ''}{entry.nextStatus} · {entry.reason}</li>)}
              </ol>}

              {['submitted', 'under_review'].includes(item.status) && <div style={{ display: 'grid', gap: '0.5rem', marginTop: '0.9rem' }}>
                {item.status === 'under_review' && <label style={{ display: 'grid', gap: '0.3rem' }}>
                  <span>Moderator reason (no personal details)</span>
                  <textarea rows={2} maxLength={500} value={reviewReason[item.id] || ''} onChange={(event) => setReviewReason((previous) => ({ ...previous, [item.id]: event.target.value }))} />
                </label>}
                {item.status === 'under_review' && <fieldset style={{ border: '1px solid var(--border-main)', borderRadius: '0.6rem', padding: '0.8rem' }}>
                  <legend>Source checked by moderator</legend>
                  <p>Enter the source actually reviewed. The reporter’s optional link and details remain unverified until you record the checked source here.</p>
                  <label style={{ display: 'grid', gap: '0.3rem', marginBottom: '0.6rem' }}>
                    <span>Public HTTPS source URL</span>
                    <input type="url" value={verifiedSourceByReport[item.id]?.url || ''} onChange={(event) => setVerifiedSourceByReport((previous) => ({ ...previous, [item.id]: { ...previous[item.id], url: event.target.value } }))} />
                  </label>
                  <label style={{ display: 'grid', gap: '0.3rem', marginBottom: '0.6rem' }}>
                    <span>Issuing authority shown on source</span>
                    <input maxLength={160} value={verifiedSourceByReport[item.id]?.issuingAuthority || ''} onChange={(event) => setVerifiedSourceByReport((previous) => ({ ...previous, [item.id]: { ...previous[item.id], issuingAuthority: event.target.value } }))} />
                  </label>
                  <label style={{ display: 'grid', gap: '0.3rem' }}>
                    <span>Publication date (leave blank if source does not state one)</span>
                    <input type="date" value={verifiedSourceByReport[item.id]?.publicationDate || ''} onChange={(event) => setVerifiedSourceByReport((previous) => ({ ...previous, [item.id]: { ...previous[item.id], publicationDate: event.target.value } }))} />
                  </label>
                </fieldset>}
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {item.status === 'submitted' && <button type="button" disabled={busyId === item.id} onClick={() => review(item, 'start_review')}>Start review</button>}
                  {item.status === 'under_review' && <>
                    <button type="button" disabled={busyId === item.id || !verifiedSourceByReport[item.id]?.url?.trim() || !verifiedSourceByReport[item.id]?.issuingAuthority?.trim()} onClick={() => review(item, 'verify')}><CheckCircle2 size={14} aria-hidden="true" /> Verify source; listing update pending</button>
                    <button type="button" disabled={busyId === item.id} onClick={() => review(item, 'reject')}><XCircle size={14} aria-hidden="true" /> Mark not verified</button>
                    <button type="button" disabled={busyId === item.id} onClick={() => review(item, 'close_no_change')}>Close without listing change</button>
                  </>}
                </div>
                {item.status === 'under_review' && <p role="note">Verification requires the moderator’s own checked source and issuing authority. A user-submitted reference alone is not proof.</p>}
              </div>}
            </article>
          );
        })}
      </div>
      {cursor && <button type="button" disabled={loading} onClick={() => loadQueue({ append: true, after: cursor })}>Load more reports</button>}
    </section>
  );
}
