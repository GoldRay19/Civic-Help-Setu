/**
 * @file AdminPanel.jsx
 * @description Local browser-simulation Administrator Maintenance Console for managing
 * institution calendars, fee sources, verification dates, gap reports, and CSV audits (#7301).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { buildAuditCsv, createValidatedOverride } from './engine.js';
import { DATA_STATUSES, GAP_REPORT_REVIEW_STATES } from './schema.js';
import { StatusBadge } from './CitizenPanels.jsx';
import { STATUS_DISPLAY } from './translations.js';

function downloadCsv(filename, content) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function AdminPanel({
  sources,
  auditSummary,
  gapReports,
  auditLog,
  onSaveOverride,
  onResetOverride,
  onResetAllOverrides,
  onReviewGapReport,
  onNotify,
}) {
  const firstSource = sources[0] || {};
  const [selectedId, setSelectedId] = useState(firstSource.id || '');
  const [dataStatus, setDataStatus] = useState(firstSource.dataStatus || 'verified');
  const [url, setUrl] = useState(firstSource.url || '');
  const [cycleLabel, setCycleLabel] = useState(firstSource.cycleLabel || '');
  const [feePolicyNote, setFeePolicyNote] = useState(firstSource.feePolicyNote || '');
  const [deadlineNote, setDeadlineNote] = useState(firstSource.deadlineNote || '');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(firstSource.lastVerifiedDate || '');
  const [expiresOn, setExpiresOn] = useState(firstSource.expiresOn || '');
  const [changeNote, setChangeNote] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  function handleSelectRecord(nextId) {
    setSelectedId(nextId);
    setErrors({});
    setFeedback('');
    const record = sources.find((s) => s.id === nextId);
    if (!record) return;
    setDataStatus(record.dataStatus || 'missing');
    setUrl(record.url || '');
    setCycleLabel(record.cycleLabel || '');
    setFeePolicyNote(record.feePolicyNote || '');
    setDeadlineNote(record.deadlineNote || '');
    setLastVerifiedDate(record.lastVerifiedDate || '');
    setExpiresOn(record.expiresOn || '');
    setChangeNote('');
  }

  function handleSubmit(event) {
    event.preventDefault();
    const result = createValidatedOverride({
      sourceId: selectedId,
      dataStatus,
      url,
      cycleLabel,
      feePolicyNote,
      deadlineNote,
      lastVerifiedDate,
      expiresOn,
      changeNote,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setFeedback('');
      onNotify('Admin override validation failed. Fix highlighted fields.');
      return;
    }
    setErrors({});
    onSaveOverride(result.override);
    setChangeNote('');
    setFeedback('Local calendar/fee source override saved in browser storage.');
    onNotify('Local metadata override saved.');
  }

  return (
    <div>
      <div className="ueg-banner" role="note">
        <strong>Local simulation notice:</strong> This Administrator Maintenance Console saves
        overrides strictly in your browser&apos;s <code>localStorage</code>. It does not edit
        production databases or repository files. Export the audit CSV and submit verified updates
        through a pull request.
      </div>

      <section className="ueg-card" aria-labelledby="ueg-kpi-heading">
        <div className="ueg-source-head">
          <h2 id="ueg-kpi-heading">Source &amp; calendar freshness summary</h2>
          <button
            type="button"
            className="ueg-btn"
            onClick={() => {
              downloadCsv('exam-revaluation-audit.csv', buildAuditCsv(sources, auditLog));
              onNotify('Formula-safe audit CSV downloaded.');
            }}
          >
            Export audit CSV
          </button>
        </div>
        <div className="ueg-kpi-grid">
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.verified}</span>
            <span className="ueg-kpi__label">Verified</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.stale}</span>
            <span className="ueg-kpi__label">Stale</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.missing}</span>
            <span className="ueg-kpi__label">Missing</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.conflicting}</span>
            <span className="ueg-kpi__label">Conflicting</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.expired}</span>
            <span className="ueg-kpi__label">Expired</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.unavailable}</span>
            <span className="ueg-kpi__label">Unavailable</span>
          </div>
          <div className="ueg-kpi">
            <span className="ueg-kpi__value">{auditSummary.overriddenLocally}</span>
            <span className="ueg-kpi__label">Local overrides</span>
          </div>
        </div>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-override-heading">
        <h3 id="ueg-override-heading">Update institution calendar / fee source metadata</h3>
        {feedback && (
          <div className="ueg-banner ueg-banner--success" role="status" aria-live="polite">
            {feedback}
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <div className="ueg-form-grid">
            <div className="ueg-field">
              <label htmlFor="ueg-adm-source">Source / calendar record</label>
              <select
                id="ueg-adm-source"
                value={selectedId}
                onChange={(e) => handleSelectRecord(e.target.value)}
              >
                {sources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.title} [{src.effectiveStatus}]
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-status">Verification status</label>
              <select
                id="ueg-adm-status"
                value={dataStatus}
                onChange={(e) => setDataStatus(e.target.value)}
              >
                {DATA_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_DISPLAY[st]?.label || st}
                  </option>
                ))}
              </select>
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-url">Official HTTPS URL</label>
              <input
                id="ueg-adm-url"
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                aria-invalid={Boolean(errors.url)}
                aria-describedby={errors.url ? 'ueg-adm-url-err' : undefined}
              />
              {errors.url && (
                <p id="ueg-adm-url-err" className="ueg-field-error" role="alert">
                  {errors.url}
                </p>
              )}
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-cycle">Exam cycle label</label>
              <input
                id="ueg-adm-cycle"
                type="text"
                value={cycleLabel}
                onChange={(e) => setCycleLabel(e.target.value)}
              />
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-verified">Last verified date (YYYY-MM-DD)</label>
              <input
                id="ueg-adm-verified"
                type="text"
                value={lastVerifiedDate}
                onChange={(e) => setLastVerifiedDate(e.target.value)}
                placeholder="2026-12-29"
                aria-invalid={Boolean(errors.lastVerifiedDate)}
                aria-describedby={errors.lastVerifiedDate ? 'ueg-adm-verified-err' : undefined}
              />
              {errors.lastVerifiedDate && (
                <p id="ueg-adm-verified-err" className="ueg-field-error" role="alert">
                  {errors.lastVerifiedDate}
                </p>
              )}
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-expires">Cycle expiry date (optional, YYYY-MM-DD)</label>
              <input
                id="ueg-adm-expires"
                type="text"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
                placeholder="YYYY-MM-DD"
                aria-invalid={Boolean(errors.expiresOn)}
                aria-describedby={errors.expiresOn ? 'ueg-adm-expires-err' : undefined}
              />
              {errors.expiresOn && (
                <p id="ueg-adm-expires-err" className="ueg-field-error" role="alert">
                  {errors.expiresOn}
                </p>
              )}
            </div>
          </div>

          <div className="ueg-form-grid" style={{ marginTop: '0.85rem' }}>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-fee">Fee source note</label>
              <textarea
                id="ueg-adm-fee"
                value={feePolicyNote}
                onChange={(e) => setFeePolicyNote(e.target.value)}
              />
            </div>
            <div className="ueg-field">
              <label htmlFor="ueg-adm-deadline">Calendar / deadline note</label>
              <textarea
                id="ueg-adm-deadline"
                value={deadlineNote}
                onChange={(e) => setDeadlineNote(e.target.value)}
              />
            </div>
          </div>

          <div className="ueg-field" style={{ marginTop: '0.85rem' }}>
            <label htmlFor="ueg-adm-change">Audit verification note (required, 5–240 chars)</label>
            <input
              id="ueg-adm-change"
              type="text"
              value={changeNote}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="e.g., Re-verified active HTTPS notification on official exam branch portal."
              aria-invalid={Boolean(errors.changeNote)}
              aria-describedby={errors.changeNote ? 'ueg-adm-change-err' : undefined}
            />
            {errors.changeNote && (
              <p id="ueg-adm-change-err" className="ueg-field-error" role="alert">
                {errors.changeNote}
              </p>
            )}
          </div>

          <div className="ueg-actions">
            <button type="submit" className="ueg-btn ueg-btn--primary">
              Save local override
            </button>
            <button
              type="button"
              className="ueg-btn"
              onClick={() => {
                onResetOverride(selectedId);
                setFeedback('Selected record reverted to catalog baseline.');
              }}
            >
              Revert selected record
            </button>
            <button
              type="button"
              className="ueg-btn ueg-btn--danger"
              onClick={() => {
                onResetAllOverrides();
                setFeedback('All local overrides cleared.');
              }}
            >
              Reset all overrides
            </button>
          </div>
        </form>
      </section>

      <section className="ueg-card" aria-labelledby="ueg-queue-heading">
        <h3 id="ueg-queue-heading">Citizen gap report review queue ({gapReports.length})</h3>
        {gapReports.length === 0 ? (
          <EmptyState
            compact
            title="No queued gap reports"
            message="Reports submitted from the Report Gap / Outdated Rule tab appear here for local review."
          />
        ) : (
          <ul className="ueg-list">
            {gapReports.map((rep) => (
              <li key={rep.id} className="ueg-source-item">
                <div className="ueg-source-head">
                  <strong>
                    {rep.jurisdiction} · {rep.category.replaceAll('_', ' ')}
                  </strong>
                  <span className="ueg-badge ueg-badge--unavailable">
                    {rep.reviewState.replaceAll('_', ' ')}
                  </span>
                </div>
                <p className="ueg-muted">{rep.note}</p>
                {rep.suggestedUrl && (
                  <p className="ueg-muted">
                    Suggested URL:{' '}
                    <a href={rep.suggestedUrl} target="_blank" rel="noopener noreferrer">
                      {rep.suggestedUrl}
                    </a>
                  </p>
                )}
                <div className="ueg-actions">
                  {GAP_REPORT_REVIEW_STATES.map((nextState) => (
                    <button
                      key={nextState}
                      type="button"
                      className={`ueg-btn ${rep.reviewState === nextState ? 'ueg-btn--active' : ''}`}
                      onClick={() => onReviewGapReport(rep.id, nextState)}
                    >
                      Mark {nextState.replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ueg-card" aria-labelledby="ueg-audit-heading">
        <h3 id="ueg-audit-heading">Local audit log ({auditLog.length})</h3>
        {auditLog.length === 0 ? (
          <EmptyState
            compact
            title="No audit events yet"
            message="Saving or reverting overrides and reviewing gap reports records local audit entries."
          />
        ) : (
          <ul className="ueg-list">
            {auditLog.slice(0, 15).map((entry) => (
              <li key={entry.id} className="ueg-source-item">
                <div className="ueg-source-head">
                  <strong>{entry.action}</strong>
                  <StatusBadge status="unavailable" />
                </div>
                <p className="ueg-muted">
                  {entry.at} · Target: {entry.targetId} — {entry.detail}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
