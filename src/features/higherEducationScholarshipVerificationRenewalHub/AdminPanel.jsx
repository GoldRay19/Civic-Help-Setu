/**
 * @file AdminPanel.jsx
 * @description Local browser-simulation Administrator Maintenance Console for maintaining
 * source verification metadata, reviewing citizen gap reports, exporting formula-safe audit CSV,
 * and reverting local overrides (#7302).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { StatusBadge } from './CitizenPanels.jsx';
import { exportAuditCsv } from './engine.js';
import { ALLOWED_DATA_STATUSES, validateAdminOverride } from './schema.js';

function downloadCsv(filename, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export default function AdminPanel({
  auditSummary,
  gapReports,
  auditLog,
  referenceDate,
  onSaveOverride,
  onRevertOverride,
  onResetAllOverrides,
  onUpdateReportStatus,
}) {
  const { counts, evaluated } = auditSummary;
  const [selectedId, setSelectedId] = useState(evaluated[0]?.id || 'src-up-stale');
  const selectedSource = evaluated.find((s) => s.id === selectedId) || evaluated[0];

  const [dataStatus, setDataStatus] = useState(selectedSource?.effectiveStatus || 'verified');
  const [url, setUrl] = useState(selectedSource?.url || '');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(selectedSource?.lastVerifiedDate || referenceDate);
  const [expiresOn, setExpiresOn] = useState(selectedSource?.expiresOn || '');
  const [notes, setNotes] = useState(selectedSource?.notes || '');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const handleSelectSource = (nextId) => {
    setSelectedId(nextId);
    setErrors({});
    setFeedback('');
    const next = evaluated.find((s) => s.id === nextId);
    if (next) {
      setDataStatus(next.dataStatus || next.effectiveStatus || 'verified');
      setUrl(next.url || '');
      setLastVerifiedDate(next.lastVerifiedDate || referenceDate);
      setExpiresOn(next.expiresOn || '');
      setNotes(next.notes || '');
    }
  };

  const handleSave = (e) => {
    e.preventDefault();
    setFeedback('');
    const check = validateAdminOverride({
      sourceId: selectedId,
      dataStatus,
      url,
      lastVerifiedDate,
      expiresOn,
      notes,
    });
    if (!check.valid || !check.override) {
      setErrors(check.errors);
      return;
    }
    setErrors({});
    onSaveOverride(check.override);
    setFeedback(`Saved local override for "${selectedId}".`);
  };

  return (
    <div>
      <div className="hesh-banner hesh-banner--admin" role="note">
        <strong>Local Administrator Maintenance Console (Browser Simulation Only)</strong>
        <p>
          Changes made here are stored only in your browser’s localStorage to help maintainers preview metadata updates, audit freshness, and review citizen gap reports. They do NOT modify production data, git history, or any government portal.
        </p>
      </div>

      <section className="hesh-card" aria-labelledby="hesh-admin-kpis">
        <div className="hesh-source-card__top">
          <h2 id="hesh-admin-kpis">Source Freshness Health KPIs</h2>
          <div className="hesh-form-actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="hesh-btn hesh-btn--primary hesh-btn--sm"
              onClick={() => downloadCsv('scholarship-source-audit.csv', exportAuditCsv(evaluated))}
            >
              Export Audit CSV
            </button>
            <button
              type="button"
              className="hesh-btn hesh-btn--danger hesh-btn--sm"
              onClick={onResetAllOverrides}
              disabled={counts.withLocalOverride === 0}
            >
              Reset All Overrides ({counts.withLocalOverride})
            </button>
          </div>
        </div>

        <div className="hesh-kpi-grid" style={{ marginTop: '0.85rem' }}>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.total}</div><div className="hesh-kpi__label">Total Sources</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.verified}</div><div className="hesh-kpi__label">Verified</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.stale}</div><div className="hesh-kpi__label">Stale (&gt;180d)</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.missing}</div><div className="hesh-kpi__label">Missing</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.conflicting}</div><div className="hesh-kpi__label">Conflicting</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.expired}</div><div className="hesh-kpi__label">Expired</div></div>
          <div className="hesh-kpi"><div className="hesh-kpi__value">{counts.unavailable}</div><div className="hesh-kpi__label">Unavailable</div></div>
        </div>
      </section>

      <div className="hesh-two-col">
        <section className="hesh-card" aria-labelledby="hesh-admin-edit">
          <h2 id="hesh-admin-edit">Update Source Verification Metadata</h2>

          {feedback && (
            <div className="hesh-banner hesh-banner--success" role="status" aria-live="polite">
              <p>{feedback}</p>
            </div>
          )}

          <form onSubmit={handleSave} noValidate>
            <div className="hesh-field">
              <label htmlFor="hesh-adm-source">Select source record</label>
              <select id="hesh-adm-source" value={selectedId} onChange={(e) => handleSelectSource(e.target.value)}>
                {evaluated.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title} [{src.effectiveStatus}]{src.hasLocalOverride ? ' *override*' : ''}
                  </option>
                ))}
              </select>
            </div>

            {selectedSource && (
              <p style={{ fontSize: '0.85rem', margin: '0.5rem 0' }}>
                Current effective status: <StatusBadge status={selectedSource.effectiveStatus} />
              </p>
            )}

            <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="hesh-adm-status">Verification status</label>
              <select id="hesh-adm-status" value={dataStatus} onChange={(e) => setDataStatus(e.target.value)}>
                {ALLOWED_DATA_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
              {errors.dataStatus && <span className="hesh-field-error" role="alert">{errors.dataStatus}</span>}
            </div>

            <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="hesh-adm-url">Official HTTPS URL</label>
              <input id="hesh-adm-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
              {errors.url && <span className="hesh-field-error" role="alert">{errors.url}</span>}
            </div>

            <div className="hesh-form-grid" style={{ marginTop: '0.75rem' }}>
              <div className="hesh-field">
                <label htmlFor="hesh-adm-verified">Last-verified date (YYYY-MM-DD)</label>
                <input id="hesh-adm-verified" type="text" value={lastVerifiedDate} onChange={(e) => setLastVerifiedDate(e.target.value)} />
                {errors.lastVerifiedDate && <span className="hesh-field-error" role="alert">{errors.lastVerifiedDate}</span>}
              </div>
              <div className="hesh-field">
                <label htmlFor="hesh-adm-expires">Expiry date (optional, YYYY-MM-DD)</label>
                <input id="hesh-adm-expires" type="text" value={expiresOn} onChange={(e) => setExpiresOn(e.target.value)} />
                {errors.expiresOn && <span className="hesh-field-error" role="alert">{errors.expiresOn}</span>}
              </div>
            </div>

            <div className="hesh-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="hesh-adm-notes">Maintainer verification note</label>
              <textarea id="hesh-adm-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            <div className="hesh-form-actions">
              <button type="submit" className="hesh-btn hesh-btn--primary">Save Local Override</button>
              {selectedSource?.hasLocalOverride && (
                <button
                  type="button"
                  className="hesh-btn hesh-btn--danger"
                  onClick={() => {
                    onRevertOverride(selectedId);
                    setFeedback(`Reverted local override for "${selectedId}".`);
                  }}
                >
                  Revert Override
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="hesh-card" aria-labelledby="hesh-admin-queue">
          <h2 id="hesh-admin-queue">Citizen Gap Report Review Queue ({gapReports.length})</h2>
          {gapReports.length === 0 ? (
            <EmptyState
              compact
              title="No queued gap reports"
              message="Reports submitted from the citizen 'Report a Data Gap' tab appear here for local review."
            />
          ) : (
            <ul className="hesh-checklist">
              {gapReports.map((rep) => (
                <li key={rep.id} className="hesh-checklist__item" style={{ flexDirection: 'column' }}>
                  <div className="hesh-source-card__top" style={{ width: '100%' }}>
                    <strong>{rep.category.replace(/_/g, ' ')} — {rep.jurisdiction}</strong>
                    <span className="hesh-tag hesh-tag--optional">{rep.status}</span>
                  </div>
                  <p style={{ margin: '0.25rem 0' }}>{rep.summary}</p>
                  <small>Source: {rep.sourceId} | Submitted: {rep.submittedAt.slice(0, 10)}</small>
                  <div className="hesh-form-actions" style={{ marginTop: '0.45rem' }}>
                    <button
                      type="button"
                      className="hesh-btn hesh-btn--sm"
                      onClick={() => onUpdateReportStatus(rep.id, 'reviewed')}
                    >
                      Mark Reviewed
                    </button>
                    <button
                      type="button"
                      className="hesh-btn hesh-btn--danger hesh-btn--sm"
                      onClick={() => onUpdateReportStatus(rep.id, 'dismissed')}
                    >
                      Dismiss
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="hesh-card" aria-labelledby="hesh-admin-audit">
        <h2 id="hesh-admin-audit">Local Maintenance Audit Log</h2>
        {auditLog.length === 0 ? (
          <EmptyState
            compact
            title="No maintenance actions recorded"
            message="Overrides, reverts, and gap-report status updates are logged here locally."
          />
        ) : (
          <div className="hesh-table-wrap">
            <table className="hesh-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.at.slice(0, 19).replace('T', ' ')}</td>
                    <td>{entry.action}</td>
                    <td>{entry.target}</td>
                    <td>{entry.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
