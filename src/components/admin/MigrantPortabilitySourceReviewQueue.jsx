import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FileClock, RotateCw, XCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const API_URL = '/api/migrant-portability-source-reviews';

export default function MigrantPortabilitySourceReviewQueue() {
  const { getSessionToken } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('Administrator sign-in is required.');
      const response = await fetch(API_URL, { headers: { Authorization: `Bearer ${token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Unable to load source review submissions.');
      setItems(Array.isArray(result.items) ? result.items : []);
    } catch (failure) {
      setError(failure.message || 'Unable to load source review submissions.');
    } finally {
      setLoading(false);
    }
  }, [getSessionToken]);

  useEffect(() => {
    const timer = window.setTimeout(loadQueue, 0);
    return () => window.clearTimeout(timer);
  }, [loadQueue]);

  const review = async (id, decision) => {
    setBusyId(id);
    try {
      const token = await getSessionToken?.();
      if (!token) throw new Error('Administrator sign-in is required.');
      const response = await fetch(API_URL, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ id, decision }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Review decision was not saved.');
      setItems((previous) => previous.filter((item) => item.id !== id));
      toast?.success?.(`Source report marked ${decision}. Update published guidance only after verifying the cited authority.`);
    } catch (failure) {
      toast?.error?.(failure.message || 'Review decision was not saved.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="card" aria-labelledby="migrant-portability-review-title" style={{ padding: '1.5rem', marginTop: '2rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h3 id="migrant-portability-review-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
          <FileClock size={18} aria-hidden="true" /> Migrant Welfare Source Review Queue
        </h3>
        <button type="button" className="btn btn-sm" onClick={loadQueue} disabled={loading}>
          <RotateCw size={14} aria-hidden="true" /> Refresh
        </button>
      </div>
      <p style={{ color: 'var(--text-secondary)' }}>
        Reports contain source and rule context only. A review decision does not publish a rule change.
      </p>
      {loading && <p role="status">Loading source review submissions…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && <p>No pending migrant welfare source reports.</p>}
      <div aria-live="polite">
        {items.map((item) => (
          <article key={item.id} style={{ border: '1px solid var(--border-main)', borderRadius: 'var(--radius-sm)', padding: '1rem', marginTop: '0.75rem' }}>
            <h4 style={{ marginTop: 0 }}>
              {item.issueType?.replaceAll('_', ' ') || 'Source concern'}
            </h4>
            <p>
              {item.originState}{item.originDistrict ? ` / ${item.originDistrict}` : ''}
              {' → '}
              {item.destinationState}{item.destinationDistrict ? ` / ${item.destinationDistrict}` : ''}
            </p>
            <p><strong>Rule ID:</strong> {item.ruleId}</p>
            {item.sourceUrl && (
              <p>
                <strong>Proposed source:</strong>{' '}
                <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">{item.sourceUrl}</a>
              </p>
            )}
            {item.note && <p><strong>Report note:</strong> {item.note}</p>}
            <p><strong>Received:</strong> {item.createdAt}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button type="button" className="btn btn-sm" disabled={busyId === item.id} onClick={() => review(item.id, 'verified')}>
                <CheckCircle2 size={14} aria-hidden="true" /> Mark reviewed
              </button>
              <button type="button" className="btn btn-sm" disabled={busyId === item.id} onClick={() => review(item.id, 'needs-correction')}>
                <FileClock size={14} aria-hidden="true" /> Needs follow-up
              </button>
              <button type="button" className="btn btn-sm" disabled={busyId === item.id} onClick={() => review(item.id, 'dismissed')}>
                <XCircle size={14} aria-hidden="true" /> Dismiss
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
