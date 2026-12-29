/**
 * @file AdminMaintenancePanel.jsx
 * @description Local-staging administrator maintenance workspace (#7296).
 *
 * Allows maintainers to inspect freshness/conflict health, add or update
 * source-grounded records with strict validation, review the local audit log,
 * reset to baseline, and export/import sanitized JSON or CSV bundles for PR review.
 * Clearly labeled as local browser staging only — never implies live publishing.
 */

import { useMemo, useState } from 'react';
import { EmptyState, ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  computeHealthSummary,
  exportBundleJson,
  exportRecordsCsv,
  filterRecords,
  importBundleJson,
  upsertStagedRecord,
} from './engine.js';
import {
  AREA_TYPES,
  RECORD_CATEGORIES,
  RECORD_STATUSES,
} from './schema.js';
import { STATUS_BADGE_LABELS } from './uiConstants.js';
import { StatusBadge } from './CitizenPanels.jsx';

const EMPTY_FORM = {
  id: '',
  title: '',
  category: 'credit_support',
  jurisdiction: 'Central / All India',
  area: 'rural',
  authority: '',
  sourceUrl: '',
  status: 'verified',
  lastVerifiedDate: '2026-12-29',
  publishedOn: '',
  periodEndsOn: '',
  locator: '',
  quote: '',
  summary: '',
  transparencyNote: '',
  changeReason: '',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function AdminMaintenancePanel({
  records,
  rawRecords,
  auditLog,
  onSaveRecords,
  onResetBaseline,
  asOfDate,
  copy,
}) {
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState({});
  const [formWarnings, setFormWarnings] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  const health = useMemo(
    () => computeHealthSummary(rawRecords, asOfDate),
    [rawRecords, asOfDate]
  );

  const visibleRecords = useMemo(
    () => filterRecords(records, { status: statusFilter }),
    [records, statusFilter]
  );

  const handleEdit = (rec) => {
    setForm({
      id: rec.id || '',
      title: rec.title || '',
      category: rec.category || 'credit_support',
      jurisdiction: rec.jurisdiction || '',
      area: rec.area || 'both',
      authority: rec.authority || '',
      sourceUrl: rec.sourceUrl || '',
      status: rec.status || 'unverified',
      lastVerifiedDate: rec.lastVerifiedDate || '',
      publishedOn: rec.publishedOn || '',
      periodEndsOn: rec.periodEndsOn || '',
      locator: rec.locator || '',
      quote: rec.quote || '',
      summary: rec.summary || '',
      transparencyNote: rec.transparencyNote || '',
      changeReason: '',
    });
    setFormErrors({});
    setFormWarnings([]);
    setFeedback(`Loaded "${rec.id}" into editor.`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = upsertStagedRecord(rawRecords, form, auditLog);
    setFormWarnings(res.warnings || []);
    if (!res.ok) {
      setFormErrors(res.errors || {});
      setFeedback('');
      return;
    }
    setFormErrors({});
    onSaveRecords(res.records, res.auditLog);
    setFeedback(
      `${res.action === 'create' ? 'Added' : 'Updated'} "${res.savedRecord.id}" in local browser staging.`
    );
    setForm(EMPTY_FORM);
  };

  const handleExportJson = () => {
    triggerDownload(
      'shg-navigator-staging-bundle.json',
      exportBundleJson(rawRecords, auditLog),
      'application/json'
    );
    setFeedback('Exported sanitized JSON staging bundle.');
  };

  const handleExportCsv = () => {
    triggerDownload(
      'shg-navigator-records.csv',
      exportRecordsCsv(records),
      'text/csv;charset=utf-8'
    );
    setFeedback('Exported formula-safe CSV.');
  };

  const handleImport = () => {
    setImportError('');
    const res = importBundleJson(importText);
    if (!res.valid) {
      setImportError(res.error);
      return;
    }
    const nextLog = [
      {
        at: new Date().toISOString().slice(0, 10),
        recordId: 'bundle-import',
        action: 'import',
        reason: `Imported ${res.records.length} validated record(s) into local staging.`,
      },
      ...auditLog,
    ].slice(0, 50);
    onSaveRecords(res.records, nextLog);
    setImportText('');
    setFeedback(`Imported ${res.records.length} record(s) into local staging.`);
  };

  return (
    <section aria-labelledby="shg-admin-heading">
      <div className="shg-banner shg-banner--warning" role="note">
        <h2 id="shg-admin-heading">{copy.adminBadge}</h2>
        <p>{copy.adminNotice}</p>
      </div>

      {feedback && (
        <div className="shg-banner shg-banner--success" role="status">
          <p>{feedback}</p>
        </div>
      )}

      <div className="shg-stats-grid" aria-label="Source health summary">
        <div className="shg-stat-tile">
          <span className="shg-stat-value">{health.total}</span>
          <span className="shg-stat-label">Total records</span>
        </div>
        <div className="shg-stat-tile">
          <span className="shg-stat-value">{health.verified}</span>
          <span className="shg-stat-label">Verified</span>
        </div>
        <div className="shg-stat-tile">
          <span className="shg-stat-value">{health.conflicting + health.expired}</span>
          <span className="shg-stat-label">Conflicting / Expired</span>
        </div>
        <div className="shg-stat-tile">
          <span className="shg-stat-value">{health.stale + health.unavailable + health.unverified}</span>
          <span className="shg-stat-label">Stale / Unverified / Unavail.</span>
        </div>
      </div>

      <div className="shg-card">
        <div className="shg-record-header">
          <h3>Staged Records</h3>
          <div className="shg-action-group">
            <button type="button" className="shg-btn" onClick={handleExportJson}>
              Export JSON Bundle
            </button>
            <button type="button" className="shg-btn" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button
              type="button"
              className="shg-btn shg-btn--danger"
              onClick={onResetBaseline}
            >
              Reset to Baseline
            </button>
          </div>
        </div>

        <div className="shg-field" style={{ maxWidth: 280, marginBottom: '0.85rem' }}>
          <label htmlFor="shg-admin-status-filter">Filter by effective status</label>
          <select
            id="shg-admin-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            {RECORD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_BADGE_LABELS[s] || s}
              </option>
            ))}
          </select>
        </div>

        {visibleRecords.length === 0 ? (
          <EmptyState
            compact
            title="No records match this status"
            message="Choose another status filter to view staged records."
            actionLabel="Show all"
            onAction={() => setStatusFilter('all')}
          />
        ) : (
          <div className="shg-table-wrap">
            <table className="shg-table">
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Title</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Status</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {visibleRecords.map((rec) => (
                  <tr key={rec.id}>
                    <td><code>{rec.id}</code></td>
                    <td>{rec.title}</td>
                    <td>{rec.jurisdiction}</td>
                    <td><StatusBadge status={rec.effectiveStatus || rec.status} /></td>
                    <td>{rec.lastVerifiedDate || '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="shg-btn"
                        onClick={() => handleEdit(rec)}
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="shg-card">
        <h3>Add or Update Source Record (Local Staging)</h3>
        {formWarnings.length > 0 && (
          <div className="shg-banner shg-banner--warning" role="status">
            <p>{formWarnings.join(' ')}</p>
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate>
          <div className="shg-grid shg-grid--2">
            <div className="shg-field">
              <label htmlFor="shg-adm-id">Record ID</label>
              <input
                id="shg-adm-id"
                value={form.id}
                onChange={(e) => setForm({ ...form, id: e.target.value })}
                placeholder="e.g., mh-umed-rf-circular-2026"
              />
              {formErrors.id && <span className="shg-field-error" role="alert">{formErrors.id}</span>}
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-title">Title</label>
              <input
                id="shg-adm-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
              {formErrors.title && <span className="shg-field-error" role="alert">{formErrors.title}</span>}
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-cat">Category</label>
              <select
                id="shg-adm-cat"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {RECORD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-status">Status</label>
              <select
                id="shg-adm-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {RECORD_STATUSES.map((s) => (
                  <option key={s} value={s}>{STATUS_BADGE_LABELS[s]}</option>
                ))}
              </select>
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-jur">Jurisdiction</label>
              <input
                id="shg-adm-jur"
                value={form.jurisdiction}
                onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })}
              />
              {formErrors.jurisdiction && <span className="shg-field-error" role="alert">{formErrors.jurisdiction}</span>}
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-area">Area</label>
              <select
                id="shg-adm-area"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
              >
                {AREA_TYPES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-auth">Authority</label>
              <input
                id="shg-adm-auth"
                value={form.authority}
                onChange={(e) => setForm({ ...form, authority: e.target.value })}
              />
              {formErrors.authority && <span className="shg-field-error" role="alert">{formErrors.authority}</span>}
            </div>
            <div className="shg-field">
              <label htmlFor="shg-adm-verified">Last Verified Date (YYYY-MM-DD)</label>
              <input
                id="shg-adm-verified"
                value={form.lastVerifiedDate}
                onChange={(e) => setForm({ ...form, lastVerifiedDate: e.target.value })}
              />
              {formErrors.lastVerifiedDate && <span className="shg-field-error" role="alert">{formErrors.lastVerifiedDate}</span>}
            </div>
          </div>

          <div className="shg-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="shg-adm-url">Official Source URL (https://)</label>
            <input
              id="shg-adm-url"
              value={form.sourceUrl}
              onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
              placeholder="https://www.pib.gov.in/..."
            />
            {formErrors.sourceUrl && <span className="shg-field-error" role="alert">{formErrors.sourceUrl}</span>}
          </div>

          <div className="shg-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="shg-adm-summary">Plain-Language Summary</label>
            <textarea
              id="shg-adm-summary"
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
            />
            {formErrors.summary && <span className="shg-field-error" role="alert">{formErrors.summary}</span>}
          </div>

          <div className="shg-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="shg-adm-reason">Change Reason (required for audit log)</label>
            <input
              id="shg-adm-reason"
              value={form.changeReason}
              onChange={(e) => setForm({ ...form, changeReason: e.target.value })}
              placeholder="e.g., Re-verified URL and updated status after circular review"
            />
            {formErrors.changeReason && <span className="shg-field-error" role="alert">{formErrors.changeReason}</span>}
          </div>

          <div className="shg-action-group" style={{ marginTop: '0.9rem' }}>
            <button type="submit" className="shg-btn shg-btn--primary">
              Save to Local Staging
            </button>
            <button
              type="button"
              className="shg-btn"
              onClick={() => {
                setForm(EMPTY_FORM);
                setFormErrors({});
                setFormWarnings([]);
              }}
            >
              Clear Form
            </button>
          </div>
        </form>
      </div>

      <div className="shg-card">
        <h3>Import Validated JSON Staging Bundle</h3>
        <div className="shg-field">
          <label htmlFor="shg-adm-import">Paste exported JSON bundle</label>
          <textarea
            id="shg-adm-import"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"records": [...]}'
          />
        </div>
        {importError && (
          <div style={{ marginTop: '0.65rem' }}>
            <ErrorState
              compact
              title="Bundle validation failed"
              message={importError}
            />
          </div>
        )}
        <div className="shg-action-group" style={{ marginTop: '0.75rem' }}>
          <button type="button" className="shg-btn" onClick={handleImport}>
            Validate &amp; Import Bundle
          </button>
        </div>
      </div>

      {auditLog.length > 0 && (
        <div className="shg-card">
          <h3>Local Audit Log</h3>
          <ul className="shg-steps">
            {auditLog.slice(0, 10).map((entry, idx) => (
              <li key={`${entry.recordId}-${idx}`}>
                <strong>{entry.at}</strong> · <code>{entry.action}</code> ·{' '}
                <code>{entry.recordId}</code> — {entry.reason}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
