/**
 * @file AdminPanel.jsx
 * @description Local Administrator Maintenance Console for reviewing citizen
 * correction reports, managing facility verification overrides, inspecting
 * ownership/freshness metrics, and exporting audit bundles (#7305).
 *
 * Explicitly client-side sandbox only — no server authentication or implied
 * government administrator privileges.
 */

import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { ACCESSIBILITY_FIELD_LABELS } from './catalog.js';
import {
  buildGovernanceSummary,
  exportGovernanceBundleJson,
} from './engine.js';
import {
  ACCESSIBILITY_VALUES,
  RECORD_STATUSES,
  validateAdminOverride,
} from './schema.js';

export function AdminPanel({
  records,
  corrections,
  adminOverrides,
  auditLog,
  onReviewCorrection,
  onSaveOverride,
  onClearOverride,
  referenceDate,
}) {
  const summary = buildGovernanceSummary(records, corrections);
  const [targetId, setTargetId] = useState(records[0]?.id || '');
  const activeRecord = records.find((r) => r.id === targetId) || records[0];

  const [formState, setFormState] = useState(() => createOverrideDraft(activeRecord, referenceDate));
  const [reviewerNotes, setReviewerNotes] = useState({});
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');

  const handleSelectTarget = (nextId) => {
    setTargetId(nextId);
    const nextRec = records.find((r) => r.id === nextId);
    setFormState(createOverrideDraft(nextRec, referenceDate));
    setErrors({});
    setFeedback('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    setFeedback('');
    const result = validateAdminOverride({
      ...formState,
      libraryId: activeRecord?.id || targetId,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    onSaveOverride({
      ...formState,
      libraryId: activeRecord?.id || targetId,
    });
    setFeedback(`Saved local metadata override for "${activeRecord?.name}".`);
  };

  const handleExportJson = () => {
    const json = exportGovernanceBundleJson({
      records,
      corrections,
      adminOverrides,
      auditLog,
      referenceDate,
    });
    if (typeof document !== 'undefined' && typeof Blob !== 'undefined' && URL.createObjectURL) {
      const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
      const href = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = href;
      a.download = 'library-directory-governance-export.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    }
    setFeedback('Exported governance bundle JSON (overrides, corrections, and audit log).');
  };

  return (
    <section aria-labelledby="plad-admin-heading" className="plad-stack">
      <div className="plad-section-head">
        <div>
          <h2 id="plad-admin-heading">Administrator Data Maintenance Console</h2>
          <p className="plad-muted">
            Client-side maintenance sandbox for reviewing citizen corrections and preparing verified metadata updates. Changes stay in your browser and can be exported for repository review.
          </p>
        </div>
        <button type="button" className="plad-btn plad-btn--secondary" onClick={handleExportJson}>
          <Download size={16} aria-hidden="true" /> Export Review JSON
        </button>
      </div>

      <div className="plad-alert plad-alert--warning" role="note">
        <ShieldAlert size={16} aria-hidden="true" />
        <span>
          <strong>No live backend authentication:</strong> This local console demonstrates the maintainer workflow required for data stewardship and never modifies live government systems.
        </span>
      </div>

      <div className="plad-kpi-grid" aria-label="Directory data-quality metrics">
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.total}</span><span>Total Records</span></div>
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.fresh}</span><span>Verified Recent</span></div>
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.staleOrExpired}</span><span>Stale / Expired</span></div>
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.conflictingOrUnavailable}</span><span>Conflicting / Missing</span></div>
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.pendingCorrections}</span><span>Pending Corrections</span></div>
        <div className="plad-kpi"><span className="plad-kpi__num">{summary.withLocalOverrides}</span><span>Local Overrides</span></div>
      </div>

      <div className="plad-card">
        <h3>Citizen Correction Review Queue ({corrections.length})</h3>
        {corrections.length === 0 ? (
          <p className="plad-muted">No pending corrections. Submit one from the Submit Correction tab to test the triage flow.</p>
        ) : (
          <ul className="plad-plain-list">
            {corrections.map((item) => (
              <li key={item.id} className="plad-list-card">
                <div className="plad-list-card__top">
                  <strong>{item.libraryName}</strong>
                  <span className={`plad-badge plad-badge--${item.status === 'approved' ? 'success' : item.status === 'rejected' ? 'danger' : 'warning'}`}>
                    {item.status.replace(/_/g, ' ')}
                  </span>
                </div>
                <p className="plad-small plad-muted">{item.issueType.replace(/_/g, ' ')} • {item.submittedAt}</p>
                <p className="plad-small">{item.summary}</p>
                <label className="plad-field">
                  <span>Reviewer Note (redacted on save)</span>
                  <input
                    type="text"
                    value={reviewerNotes[item.id] ?? item.reviewerNote ?? ''}
                    onChange={(e) => setReviewerNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                    placeholder="e.g. Verified against official portal PDF"
                  />
                </label>
                <div className="plad-action-row">
                  <button
                    type="button"
                    className="plad-btn plad-btn--primary"
                    onClick={() => onReviewCorrection(item.id, 'approved', reviewerNotes[item.id] ?? item.reviewerNote ?? '')}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    className="plad-btn plad-btn--secondary"
                    onClick={() => onReviewCorrection(item.id, 'needs_source', reviewerNotes[item.id] ?? item.reviewerNote ?? '')}
                  >
                    Needs Source
                  </button>
                  <button
                    type="button"
                    className="plad-btn plad-btn--danger"
                    onClick={() => onReviewCorrection(item.id, 'rejected', reviewerNotes[item.id] ?? item.reviewerNote ?? '')}
                  >
                    Reject
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <form onSubmit={handleSave} noValidate className="plad-card plad-form">
        <h3>Facility Metadata & Verification Override Editor</h3>
        <div className="plad-filter-grid">
          <label className="plad-field">
            <span>Select Facility</span>
            <select value={activeRecord?.id || ''} onChange={(e) => handleSelectTarget(e.target.value)}>
              {records.map((rec) => (
                <option key={rec.id} value={rec.id}>{rec.name}</option>
              ))}
            </select>
          </label>

          <label className="plad-field">
            <span>Verification Status *</span>
            <select
              value={formState.recordStatus}
              onChange={(e) => setFormState((prev) => ({ ...prev, recordStatus: e.target.value }))}
            >
              {RECORD_STATUSES.map((st) => (
                <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
              ))}
            </select>
            {errors.recordStatus && <span className="plad-error-text">{errors.recordStatus}</span>}
          </label>

          <label className="plad-field">
            <span>Last Verified Date * (YYYY-MM-DD)</span>
            <input
              type="text"
              value={formState.lastVerifiedDate}
              onChange={(e) => setFormState((prev) => ({ ...prev, lastVerifiedDate: e.target.value }))}
              aria-invalid={Boolean(errors.lastVerifiedDate)}
            />
            {errors.lastVerifiedDate && <span className="plad-error-text">{errors.lastVerifiedDate}</span>}
          </label>

          <label className="plad-field">
            <span>Update Owner Role *</span>
            <input
              type="text"
              value={formState.ownerRole}
              onChange={(e) => setFormState((prev) => ({ ...prev, ownerRole: e.target.value }))}
              aria-invalid={Boolean(errors.ownerRole)}
            />
            {errors.ownerRole && <span className="plad-error-text">{errors.ownerRole}</span>}
          </label>
        </div>

        <label className="plad-field">
          <span>Official Source URL (HTTPS only)</span>
          <input
            type="url"
            value={formState.sourceUrl}
            onChange={(e) => setFormState((prev) => ({ ...prev, sourceUrl: e.target.value }))}
            placeholder="https://official-library.gov.in/rules"
            aria-invalid={Boolean(errors.sourceUrl)}
          />
          {errors.sourceUrl && <span className="plad-error-text">{errors.sourceUrl}</span>}
        </label>

        <fieldset className="plad-fieldset">
          <legend>Accessibility Attribute Verification</legend>
          <div className="plad-filter-grid">
            {Object.entries(ACCESSIBILITY_FIELD_LABELS).map(([key, label]) => (
              <label key={key} className="plad-field">
                <span>{label}</span>
                <select
                  value={formState[key]}
                  onChange={(e) => setFormState((prev) => ({ ...prev, [key]: e.target.value }))}
                >
                  {ACCESSIBILITY_VALUES.map((val) => (
                    <option key={val} value={val}>{val}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="plad-field">
          <span>Verification Audit Note</span>
          <textarea
            rows={2}
            value={formState.note}
            onChange={(e) => setFormState((prev) => ({ ...prev, note: e.target.value }))}
            placeholder="Explain source checked and reason for update."
          />
        </label>

        {errors.form && <p className="plad-error-text" role="alert">{errors.form}</p>}

        {feedback && (
          <div className="plad-alert plad-alert--success" role="status" aria-live="polite">
            <CheckCircle2 size={16} aria-hidden="true" /> {feedback}
          </div>
        )}

        <div className="plad-action-row">
          <button type="submit" className="plad-btn plad-btn--primary">
            Save Local Override
          </button>
          {activeRecord?.hasLocalOverride && (
            <button
              type="button"
              className="plad-btn plad-btn--secondary"
              onClick={() => {
                onClearOverride(activeRecord.id);
                setFeedback(`Cleared local override for "${activeRecord.name}".`);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" /> Revert to Seed Data
            </button>
          )}
        </div>
      </form>

      <div className="plad-card">
        <h3>Local Maintenance Audit Log ({auditLog.length})</h3>
        {auditLog.length === 0 ? (
          <p className="plad-muted">No administrator actions recorded in this session.</p>
        ) : (
          <div className="plad-table-wrap">
            <table className="plad-table">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Action</th>
                  <th scope="col">Target</th>
                  <th scope="col">Summary</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.map((entry) => (
                  <tr key={entry.id}>
                    <td>{entry.timestamp}</td>
                    <td>{entry.action}</td>
                    <td>{entry.targetId}</td>
                    <td>{entry.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function createOverrideDraft(record, referenceDate) {
  return {
    sourceUrl: record?.auditMetadata?.sourceUrl || '',
    lastVerifiedDate: record?.auditMetadata?.lastVerifiedDate || referenceDate,
    ownerRole: record?.auditMetadata?.ownerRole || 'Directory Maintainer',
    recordStatus: record?.recordStatus || 'verified',
    wheelchairAccessible: record?.accessibility?.wheelchairAccessible || 'unknown',
    brailleSection: record?.accessibility?.brailleSection || 'unknown',
    screenReaderWorkstations: record?.accessibility?.screenReaderWorkstations || 'unknown',
    audioBooksAvailable: record?.accessibility?.audioBooksAvailable || 'unknown',
    accessibleRestrooms: record?.accessibility?.accessibleRestrooms || 'unknown',
    note: record?.overrideNote || '',
  };
}
