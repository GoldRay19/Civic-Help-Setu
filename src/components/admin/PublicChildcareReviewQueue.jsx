import { useState } from 'react';
import { useOptionalAuth } from '../../context/AuthContext';
import { REVIEW_DECISIONS } from '../../features/4900-public-childcare-explorer/publicChildcareExplorerModel.js';
import { safeHttpUrl } from '../../utils/safeContent';

const ENDPOINT = '/api/public-childcare-reports';
const ACTION_DECISIONS = REVIEW_DECISIONS.filter((d) => d !== 'pending_review');

export default function PublicChildcareReviewQueue({ auth: providedAuth }) {
  const ctxAuth = useOptionalAuth();
  const auth = providedAuth || ctxAuth;
  const [items, setItems] = useState([]);
  const [reasons, setReasons] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  if (!auth?.user?.isClerk || auth.user.role !== 'admin') return null;

  async function loadQueue() {
    if (typeof auth.getSessionToken !== 'function') return;
    setBusy(true);
    try {
      const token = await auth.getSessionToken();
      const res = await fetch(`${ENDPOINT}?view=queue`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.items)) {
        throw new Error(data.error || 'Failed to load childcare moderation queue.');
      }
      setItems(data.items);
      setMessage(`${data.items.length} user-submitted childcare report(s) loaded for moderation.`);
    } catch (err) {
      setMessage(err.message || 'Moderation queue unavailable.');
    } finally {
      setBusy(false);
    }
  }

  async function decide(id, status) {
    if (typeof auth.getSessionToken !== 'function') return;
    const reason = (reasons[id] || '').trim();
    if (reason.length < 5) {
      setMessage('Enter a moderation reason of at least 5 characters (zero child-level data).');
      return;
    }
    setBusy(true);
    try {
      const token = await auth.getSessionToken();
      const res = await fetch(ENDPOINT, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, status, reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Moderation decision rejected.');
      }
      setItems((prev) => prev.map((it) => (it.id === id ? data.item || { ...it, status } : it)));
      setReasons((prev) => ({ ...prev, [id]: '' }));
      setMessage(`Decision "${status}" recorded in audit history. Official facility records remain unchanged.`);
    } catch (err) {
      setMessage(err.message || 'Could not record moderation decision.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      style={{
        marginTop: '2rem',
        padding: '1.25rem',
        borderRadius: '0.85rem',
        border: '1px solid var(--border-main, #cbd5e1)',
        backgroundColor: 'var(--bg-surface, #ffffff)',
      }}
      aria-label="Public Childcare Feedback & Correction Moderation Queue"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700 }}>
          Public Childcare Feedback &amp; Correction Moderation Queue (#4900)
        </h3>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={loadQueue}>
          Load Pending Childcare Submissions
        </button>
      </div>
      <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #475569)', marginTop: '0.5rem' }}>
        Moderate user-submitted childcare feedback and facility/inspection correction flags. Verify zero child-level data (names, photos, or attendance) before approving. Official .gov.in/.nic.in findings remain separated and unchanged.
      </p>
      {message && (
        <p role="status" style={{ fontSize: '0.85rem', fontWeight: 600 }}>
          {message}
        </p>
      )}
      {items.map((item) => {
        const safeUrl = safeHttpUrl(item.officialSourceUrl || '');
        const finalized = item.status !== 'pending_review' && item.status !== 'needs_correction';
        return (
          <fieldset
            key={item.id}
            disabled={busy}
            style={{
              marginTop: '0.75rem',
              padding: '0.85rem',
              borderRadius: '0.6rem',
              border: '1px solid var(--border-light, #e2e8f0)',
            }}
          >
            <legend style={{ fontWeight: 600, fontSize: '0.88rem' }}>
              {item.id} · {item.submissionKind} · {item.category} · {item.jurisdictionLabel} [{item.schemeYear}] · {item.status}
            </legend>
            <p style={{ margin: '0.25rem 0', fontSize: '0.86rem' }}>{item.details}</p>
            {safeUrl && (
              <p style={{ margin: '0.25rem 0', fontSize: '0.82rem' }}>
                Source:{' '}
                <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                  {safeUrl}
                </a>
              </p>
            )}
            <label style={{ display: 'block', marginTop: '0.5rem', fontSize: '0.82rem', fontWeight: 600 }}>
              Moderation reason (zero child-level data)
              <input
                type="text"
                value={reasons[item.id] || ''}
                onChange={(e) => setReasons((p) => ({ ...p, [item.id]: e.target.value }))}
                style={{ width: '100%', padding: '0.45rem', marginTop: '0.25rem' }}
              />
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.5rem' }}>
              {ACTION_DECISIONS.map((decision) => (
                <button
                  key={decision}
                  type="button"
                  className="btn btn-secondary"
                  disabled={finalized}
                  onClick={() => decide(item.id, decision)}
                >
                  {decision}
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
    </section>
  );
}
