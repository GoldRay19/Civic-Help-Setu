import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { GUIDE_META } from './catalog.js';
import {
  evaluateSourceFreshness,
  exportSourceAuditCsv,
  summarizeFreshness,
} from './engine.js';
import { ALLOWED_DATA_STATUSES, validateAdminSourceUpdate } from './schema.js';
import { StatusBadge, LayerBadge } from './CitizenPanels.jsx';

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Safe no-op in non-download test contexts.
  }
}

export default function AdminPanel({
  sources,
  corrections,
  auditLog,
  onSaveSourceOverride,
  onResetSourceOverride,
  onReviewCorrection,
  onResetAllAdmin,
  onAnnounce,
}) {
  const [selectedId, setSelectedId] = useState(sources[0]?.id || '');
  const selectedSource = useMemo(
    () => sources.find((s) => s.id === selectedId) || sources[0],
    [sources, selectedId],
  );

  const [dataStatus, setDataStatus] = useState(selectedSource?.dataStatus || 'verified');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(
    selectedSource?.lastVerifiedDate || GUIDE_META.referenceDate,
  );
  const [expiresOn, setExpiresOn] = useState(selectedSource?.expiresOn || '');
  const [url, setUrl] = useState(selectedSource?.url || '');
  const [verificationNote, setVerificationNote] = useState(selectedSource?.verificationNote || '');
  const [errors, setErrors] = useState([]);
  const [savedNotice, setSavedNotice] = useState('');

  const [reviewNotes, setReviewNotes] = useState({});

  const metrics = useMemo(() => summarizeFreshness(sources), [sources]);

  function handleSelectSource(id) {
    setSelectedId(id);
    const next = sources.find((s) => s.id === id);
    if (next) {
      setDataStatus(next.dataStatus);
      setLastVerifiedDate(next.lastVerifiedDate || GUIDE_META.referenceDate);
      setExpiresOn(next.expiresOn || '');
      setUrl(next.url || '');
      setVerificationNote(next.verificationNote || '');
      setErrors([]);
      setSavedNotice('');
    }
  }

  function handleSaveOverride(event) {
    event.preventDefault();
    if (!selectedSource) return;
    const payload = {
      dataStatus,
      lastVerifiedDate,
      expiresOn,
      url,
      verificationNote,
    };
    const validation = validateAdminSourceUpdate(payload);
    if (!validation.valid) {
      setErrors(validation.errors);
      setSavedNotice('');
      onAnnounce?.('Source update validation failed.');
      return;
    }
    setErrors([]);
    onSaveSourceOverride(selectedSource.id, payload);
    setSavedNotice(`Saved local maintenance override for "${selectedSource.id}".`);
    onAnnounce?.(`Updated local verification metadata for ${selectedSource.id}.`);
  }

  return (
    <section aria-labelledby="sira-admin-heading">
      <div className="sira-banner sira-banner--admin" role="note">
        <strong id="sira-admin-heading">
          Local Administrator Maintenance Console (Browser Simulation Only)
        </strong>
        <p>
          Changes made here update ONLY your browser’s local state so maintainers can preview verification updates, stale/conflict flags, and correction triage. Nothing is written to a live government database or repository.
        </p>
      </div>

      <div className="sira-kpi-row" aria-label="Source freshness metrics">
        <div className="sira-kpi"><strong>{metrics.total}</strong><span>Total Sources</span></div>
        <div className="sira-kpi"><strong>{metrics.verified}</strong><span>Verified</span></div>
        <div className="sira-kpi"><strong>{metrics.stale}</strong><span>Stale</span></div>
        <div className="sira-kpi"><strong>{metrics.conflicting}</strong><span>Conflicting</span></div>
        <div className="sira-kpi"><strong>{metrics.expired}</strong><span>Expired</span></div>
        <div className="sira-kpi"><strong>{metrics.unavailable + metrics.missing}</strong><span>Missing / Unavail.</span></div>
        <div className="sira-kpi"><strong>{metrics.overriddenCount}</strong><span>Local Edits</span></div>
      </div>

      <div className="sira-panel">
        <h2>Update Source Verification Metadata</h2>
        <form onSubmit={handleSaveOverride} noValidate>
          <div className="sira-grid">
            <div className="sira-field">
              <label htmlFor="sira-admin-src">Source record</label>
              <select
                id="sira-admin-src"
                value={selectedId}
                onChange={(e) => handleSelectSource(e.target.value)}
              >
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sira-field">
              <label htmlFor="sira-admin-status">Verification status</label>
              <select
                id="sira-admin-status"
                value={dataStatus}
                onChange={(e) => setDataStatus(e.target.value)}
              >
                {ALLOWED_DATA_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="sira-field">
              <label htmlFor="sira-admin-verified-date">Last verified date</label>
              <input
                id="sira-admin-verified-date"
                type="date"
                value={lastVerifiedDate}
                onChange={(e) => setLastVerifiedDate(e.target.value)}
              />
            </div>
            <div className="sira-field">
              <label htmlFor="sira-admin-expires">Expiry date (optional)</label>
              <input
                id="sira-admin-expires"
                type="date"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
            </div>
          </div>

          <div className="sira-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="sira-admin-url">Official HTTPS URL (leave blank if unavailable)</label>
            <input
              id="sira-admin-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>

          <div className="sira-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="sira-admin-note">
              Verification / rationale note (required when status is not verified)
            </label>
            <textarea
              id="sira-admin-note"
              value={verificationNote}
              onChange={(e) => setVerificationNote(e.target.value)}
              placeholder="Record circular reference, outage date, or re-verification note (no student PII)."
            />
          </div>

          {errors.length > 0 && (
            <ul className="sira-error-list" role="alert">
              {errors.map((err) => <li key={err}>{err}</li>)}
            </ul>
          )}
          {savedNotice && (
            <div className="sira-banner sira-banner--success" role="status" style={{ marginTop: '0.6rem' }}>
              <p>{savedNotice}</p>
            </div>
          )}

          <div className="sira-actions-row">
            <button type="submit" className="sira-btn sira-btn--primary">Apply local update</button>
            {selectedSource?.hasLocalAdminOverride && (
              <button
                type="button"
                className="sira-btn"
                onClick={() => onResetSourceOverride(selectedSource.id)}
              >
                Revert this source
              </button>
            )}
            <button
              type="button"
              className="sira-btn"
              onClick={() => triggerDownload('school-inclusion-source-audit.csv', exportSourceAuditCsv(sources), 'text/csv;charset=utf-8')}
            >
              Export audit CSV
            </button>
            <button
              type="button"
              className="sira-btn sira-btn--danger"
              onClick={onResetAllAdmin}
            >
              Reset all local edits
            </button>
          </div>
        </form>
      </div>

      <div className="sira-panel">
        <h2>Citizen Correction Proposal Queue ({corrections.length})</h2>
        {corrections.length === 0 ? (
          <EmptyState
            compact
            title="No citizen correction proposals queued"
            message="Switch to Family / Citizen Guide → Report Data Gap to submit a sample sanitized correction."
          />
        ) : (
          corrections.map((item) => (
            <article key={item.id} className="sira-card">
              <div className="sira-card-header">
                <div>
                  <strong>{item.issueType.replace(/_/g, ' ')}</strong>
                  <p className="sira-muted" style={{ margin: '0.15rem 0 0' }}>
                    {item.reportedDate} · Source: {item.sourceId} · {item.jurisdiction}
                  </p>
                </div>
                <span className="sira-badge sira-badge--layer">{item.status}</span>
              </div>
              <p style={{ margin: '0.3rem 0' }}>{item.description}</p>
              <div className="sira-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor={`sira-rev-note-${item.id}`}>Maintainer rationale note</label>
                <input
                  id={`sira-rev-note-${item.id}`}
                  type="text"
                  value={reviewNotes[item.id] ?? item.adminNote ?? ''}
                  onChange={(e) =>
                    setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Optional verification note..."
                />
              </div>
              <div className="sira-actions-row">
                <button
                  type="button"
                  className="sira-btn sira-btn--primary"
                  onClick={() =>
                    onReviewCorrection(item.id, 'approved_local', reviewNotes[item.id] ?? 'Approved for catalog PR')
                  }
                >
                  Approve (local)
                </button>
                <button
                  type="button"
                  className="sira-btn"
                  onClick={() =>
                    onReviewCorrection(item.id, 'under_review', reviewNotes[item.id] ?? 'Queued for official check')
                  }
                >
                  Mark under review
                </button>
                <button
                  type="button"
                  className="sira-btn sira-btn--danger"
                  onClick={() =>
                    onReviewCorrection(item.id, 'rejected_local', reviewNotes[item.id] ?? 'Needs official source URL')
                  }
                >
                  Reject (local)
                </button>
              </div>
            </article>
          ))
        )}
      </div>

      <div className="sira-panel">
        <h2>Source Register Snapshot</h2>
        <div className="sira-table-wrap">
          <table className="sira-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Authority &amp; Jurisdiction</th>
                <th>Layer</th>
                <th>Status</th>
                <th>Last Verified</th>
              </tr>
            </thead>
            <tbody>
              {sources.map((src) => {
                const freshness = evaluateSourceFreshness(src);
                return (
                  <tr key={src.id}>
                    <td><code>{src.id}</code></td>
                    <td>
                      <strong>{src.title}</strong>
                      <div className="sira-muted">{src.jurisdiction}</div>
                    </td>
                    <td><LayerBadge layer={src.guidanceLayer} /></td>
                    <td><StatusBadge freshness={freshness} /></td>
                    <td>{src.lastVerifiedDate || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sira-panel">
        <h2>Local Audit Log ({auditLog.length})</h2>
        {auditLog.length === 0 ? (
          <EmptyState compact title="No local maintenance actions recorded yet" message="Edits to source statuses or correction proposals are logged here." />
        ) : (
          <ul>
            {auditLog.map((ev) => (
              <li key={ev.id}>
                <strong>{ev.timestamp}</strong> — <code>{ev.action}</code> ({ev.targetId}): {ev.summary}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
