/**
 * @file AdminMaintenancePanel.jsx
 * @description Local staging data-maintenance workspace for administrators/maintainers
 * (explicitly requested by Issue #7297).
 *
 * Safeguards:
 * - Clearly labelled as a browser-local staging preview — never implies live server publishing.
 * - Enforces HTTPS .gov.in / .nic.in URLs, valid ISO dates, and mandatory review rationale.
 * - Never allows marking a record as live-integrated.
 * - Supports JSON/CSV export and validated JSON import for PR review workflows.
 */

import { useMemo, useState } from 'react';
import {
  applyAdminSourceUpdate,
  evaluateSourceFreshness,
  exportMaintenanceBundleCsv,
  exportMaintenanceBundleJson,
  parseMaintenanceBundleJson,
  summarizeSourceHealth,
} from './engine.js';
import { EFFECTIVE_STATUSES, VERIFICATION_STATUSES } from './schema.js';
import { StatusBadge } from './CitizenPanels.jsx';

const EMPTY_FORM = {
  id: '',
  title: '',
  authority: '',
  jurisdiction: '',
  url: '',
  isContactRecord: false,
  lastVerifiedDate: '',
  expiryDate: '',
  effectiveStatus: 'in_force',
  verificationStatus: 'unverified',
  notes: '',
  changeReason: '',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function AdminMaintenancePanel({
  sources,
  adminOverrides,
  referenceDate,
  bannerTitle,
  bannerBody,
  onSaveOverrides,
  onResetOverrides,
}) {
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState([]);
  const [feedback, setFeedback] = useState('');
  const [importText, setImportText] = useState('');

  const health = useMemo(
    () => summarizeSourceHealth(sources, referenceDate),
    [sources, referenceDate],
  );

  const filteredSources = useMemo(() => {
    return sources.filter((src) => {
      if (filter === 'all') return true;
      const ev = evaluateSourceFreshness(src, referenceDate);
      if (filter === 'needs_review') return ev.status !== 'verified';
      return ev.status === filter || src.verificationStatus === filter;
    });
  }, [sources, filter, referenceDate]);

  const handleLoadForEdit = (src) => {
    setForm({
      id: src.id || '',
      title: src.title || '',
      authority: src.authority || '',
      jurisdiction: src.jurisdiction || '',
      url: src.url || '',
      isContactRecord: Boolean(src.isContactRecord),
      lastVerifiedDate: src.lastVerifiedDate || '',
      expiryDate: src.expiryDate || '',
      effectiveStatus: src.effectiveStatus || 'unknown',
      verificationStatus: src.verificationStatus || 'unverified',
      notes: src.notes || '',
      changeReason: '',
    });
    setErrors([]);
    setFeedback(`Loaded "${src.id}" into the staging editor.`);
  };

  const handleSave = (e) => {
    e.preventDefault();
    const res = applyAdminSourceUpdate(adminOverrides, form, referenceDate);
    if (!res.valid) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    setErrors([]);
    onSaveOverrides(res.overrides);
    setFeedback(`Saved local staging override for "${res.record.id}". Export JSON to propose for repository review.`);
    setForm(EMPTY_FORM);
  };

  const handleImport = () => {
    const res = parseMaintenanceBundleJson(importText);
    if (!res.valid) {
      setErrors(res.errors);
      setFeedback('');
      return;
    }
    setErrors([]);
    onSaveOverrides(res.records);
    setImportText('');
    setFeedback(`Imported ${res.records.length} validated staging record(s) into this browser.`);
  };

  return (
    <section aria-labelledby="sv-admin-heading">
      <div className="sv-banner sv-banner--admin" role="note">
        <h2 id="sv-admin-heading">{bannerTitle}</h2>
        <p>{bannerBody}</p>
      </div>

      <div className="sv-panel">
        <h3>Source Catalog Health Summary (Reference: {referenceDate})</h3>
        <div className="sv-stat-row">
          <div className="sv-stat"><strong>{health.total}</strong><span>Total records</span></div>
          <div className="sv-stat"><strong>{health.verified}</strong><span>Verified</span></div>
          <div className="sv-stat"><strong>{health.needsReview}</strong><span>Needs review</span></div>
          <div className="sv-stat"><strong>{health.stale}</strong><span>Stale</span></div>
          <div className="sv-stat"><strong>{health.conflicting}</strong><span>Conflicting</span></div>
          <div className="sv-stat"><strong>{health.expired}</strong><span>Expired / Invalid</span></div>
          <div className="sv-stat"><strong>{health.unavailable}</strong><span>Unavailable</span></div>
          <div className="sv-stat"><strong>{health.localDrafts}</strong><span>Local drafts</span></div>
        </div>

        <div className="sv-actions-row">
          <button
            type="button"
            className="sv-btn sv-btn--primary"
            onClick={() =>
              triggerDownload(
                'street-vendor-cov-tvc-staging-bundle.json',
                exportMaintenanceBundleJson(adminOverrides, referenceDate),
                'application/json;charset=utf-8',
              )
            }
          >
            Export Staging JSON ({adminOverrides.length})
          </button>
          <button
            type="button"
            className="sv-btn"
            onClick={() =>
              triggerDownload(
                'street-vendor-cov-tvc-source-health.csv',
                exportMaintenanceBundleCsv(sources, referenceDate),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export Health CSV
          </button>
          {adminOverrides.length > 0 && (
            <button
              type="button"
              className="sv-btn sv-btn--danger"
              onClick={() => {
                onResetOverrides();
                setFeedback('Cleared all local admin staging overrides. Showing repository baseline.');
                setErrors([]);
              }}
            >
              Reset to Baseline Catalog
            </button>
          )}
        </div>
      </div>

      <div className="sv-panel">
        <h3>Add or Update Official Source Record (Staging Only)</h3>
        {errors.length > 0 && (
          <div className="sv-banner sv-banner--error" role="alert">
            <strong>Validation errors:</strong>
            <ul className="sv-meta-list">
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {feedback && (
          <div className="sv-banner sv-banner--success" role="status">
            <p>{feedback}</p>
          </div>
        )}

        <form onSubmit={handleSave} noValidate>
          <div className="sv-grid">
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-id">Source ID *</label>
              <input
                id="sv-adm-id"
                className="sv-input"
                value={form.id}
                onChange={(e) => setForm((prev) => ({ ...prev, id: e.target.value }))}
                placeholder="e.g., src-mh-pmc-portal"
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-title">Title *</label>
              <input
                id="sv-adm-title"
                className="sv-input"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-authority">Issuing Authority *</label>
              <input
                id="sv-adm-authority"
                className="sv-input"
                value={form.authority}
                onChange={(e) => setForm((prev) => ({ ...prev, authority: e.target.value }))}
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-jurisdiction">Jurisdiction *</label>
              <input
                id="sv-adm-jurisdiction"
                className="sv-input"
                value={form.jurisdiction}
                onChange={(e) => setForm((prev) => ({ ...prev, jurisdiction: e.target.value }))}
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-url">Official HTTPS URL (.gov.in / .nic.in)</label>
              <input
                id="sv-adm-url"
                type="url"
                className="sv-input"
                value={form.url}
                onChange={(e) => setForm((prev) => ({ ...prev, url: e.target.value }))}
                placeholder="https://pmc.gov.in/"
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-verified-status">Verification Status *</label>
              <select
                id="sv-adm-verified-status"
                className="sv-select"
                value={form.verificationStatus}
                onChange={(e) => setForm((prev) => ({ ...prev, verificationStatus: e.target.value }))}
              >
                {VERIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-effective-status">Effective Status *</label>
              <select
                id="sv-adm-effective-status"
                className="sv-select"
                value={form.effectiveStatus}
                onChange={(e) => setForm((prev) => ({ ...prev, effectiveStatus: e.target.value }))}
              >
                {EFFECTIVE_STATUSES.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-last-verified">Last-Verified Date (YYYY-MM-DD)</label>
              <input
                id="sv-adm-last-verified"
                type="date"
                className="sv-input"
                value={form.lastVerifiedDate}
                onChange={(e) => setForm((prev) => ({ ...prev, lastVerifiedDate: e.target.value }))}
              />
            </div>
            <div className="sv-field">
              <label className="sv-label" htmlFor="sv-adm-expiry">Expiry Date (optional)</label>
              <input
                id="sv-adm-expiry"
                type="date"
                className="sv-input"
                value={form.expiryDate}
                onChange={(e) => setForm((prev) => ({ ...prev, expiryDate: e.target.value }))}
              />
            </div>
          </div>

          <div className="sv-field" style={{ marginTop: '0.7rem' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                className="sv-checkbox"
                checked={form.isContactRecord}
                onChange={(e) => setForm((prev) => ({ ...prev, isContactRecord: e.target.checked }))}
              />
              <span>Treat as contact record (stricter 90-day re-verification limit)</span>
            </label>
          </div>

          <div className="sv-field" style={{ marginTop: '0.7rem' }}>
            <label className="sv-label" htmlFor="sv-adm-notes">Scope / Caveat Notes</label>
            <textarea
              id="sv-adm-notes"
              className="sv-textarea"
              value={form.notes}
              onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
            />
          </div>

          <div className="sv-field" style={{ marginTop: '0.7rem' }}>
            <label className="sv-label" htmlFor="sv-adm-reason">Review Rationale * (required for audit trail)</label>
            <input
              id="sv-adm-reason"
              className="sv-input"
              value={form.changeReason}
              onChange={(e) => setForm((prev) => ({ ...prev, changeReason: e.target.value }))}
              placeholder="e.g., Re-verified PMC portal URL on 2026-12-29"
            />
          </div>

          <div className="sv-actions-row">
            <button type="submit" className="sv-btn sv-btn--primary">Save Local Staging Update</button>
            <button
              type="button"
              className="sv-btn"
              onClick={() => {
                setForm(EMPTY_FORM);
                setErrors([]);
              }}
            >
              Clear Form
            </button>
          </div>
        </form>
      </div>

      <div className="sv-panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>Maintenance Queue</h3>
          <div className="sv-field" style={{ minWidth: '210px' }}>
            <label className="sv-label" htmlFor="sv-adm-filter">Filter by status</label>
            <select
              id="sv-adm-filter"
              className="sv-select"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">All records ({sources.length})</option>
              <option value="needs_review">Needs review ({health.needsReview})</option>
              <option value="stale">Stale ({health.stale})</option>
              <option value="conflicting">Conflicting</option>
              <option value="expired">Expired / Invalid</option>
              <option value="unavailable">Unavailable</option>
              <option value="unverified">Unverified</option>
              <option value="verified">Verified ({health.verified})</option>
            </select>
          </div>
        </div>

        <div className="sv-card-list">
          {filteredSources.map((src) => {
            const ev = evaluateSourceFreshness(src, referenceDate);
            return (
              <article key={src.id} className="sv-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <strong>{src.title}</strong>{' '}
                    <span className="sv-hint">({src.id})</span>
                  </div>
                  <StatusBadge statusKey={ev.badgeKey} />
                </div>
                <p className="sv-hint" style={{ margin: '0.3rem 0' }}>
                  {src.jurisdiction} · Last verified: {src.lastVerifiedDate || 'Missing'} · Kind: {src.dataKind}
                </p>
                <p style={{ margin: '0.25rem 0 0.6rem' }}>{ev.reason}</p>
                <button
                  type="button"
                  className="sv-btn"
                  onClick={() => handleLoadForEdit(src)}
                >
                  Edit in Staging Form
                </button>
              </article>
            );
          })}
        </div>
      </div>

      <div className="sv-panel">
        <h3>Import Staging JSON Bundle</h3>
        <p className="sv-hint">All imported records are re-validated before saving (invalid URLs, dates, or live-status flags are rejected).</p>
        <div className="sv-field">
          <label className="sv-label" htmlFor="sv-adm-import">Paste JSON Bundle</label>
          <textarea
            id="sv-adm-import"
            className="sv-textarea"
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder='{"records":[{"id":"src-mh-pmc-portal","title":"...","authority":"...","jurisdiction":"...","url":"https://pmc.gov.in/","verificationStatus":"verified","effectiveStatus":"in_force","lastVerifiedDate":"2026-12-29","changeReason":"Verified official portal"}]}'
          />
        </div>
        <div className="sv-actions-row">
          <button type="button" className="sv-btn" onClick={handleImport}>Validate & Import JSON</button>
        </div>
      </div>
    </section>
  );
}
