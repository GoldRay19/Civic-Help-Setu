/**
 * @file AdminMaintenancePanel.jsx
 * @description Administrator / maintainer workspace for auditing official source
 * freshness and validating local-only PR-ready catalog update drafts (#7292).
 * Never modifies production data or claims live government sync.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { buildAdminSourceDraft, summarizeSourceAudit } from './engine.js';
import { DATA_KINDS, SOURCE_STATUSES } from './schema.js';
import { StatusBadge } from './GuidePanels.jsx';

export function AdminMaintenancePanel({
  referenceDate,
  adminDrafts = [],
  onSaveDraft,
  onRemoveDraft,
}) {
  const audit = useMemo(
    () => summarizeSourceAudit(undefined, referenceDate),
    [referenceDate]
  );

  const [form, setForm] = useState({
    id: '',
    title: '',
    authority: '',
    jurisdiction: '',
    url: '',
    lastVerifiedDate: referenceDate,
    dataStatus: 'verified',
    dataKind: 'official_reference',
    coverage: '',
    notes: '',
  });
  const [errors, setErrors] = useState([]);
  const [previewJson, setPreviewJson] = useState('');
  const [feedback, setFeedback] = useState('');

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setFeedback('');
    const result = buildAdminSourceDraft(form);
    if (!result.ok) {
      setErrors(result.errors);
      setPreviewJson('');
      return;
    }
    setErrors([]);
    setPreviewJson(result.jsonPatch);
    onSaveDraft(result.draft);
    setFeedback(
      result.redactedFindings.length > 0
        ? `Draft validated & saved locally with redaction (${result.redactedFindings.join(', ')}). Submit the JSON patch via PR review.`
        : 'Draft validated & saved locally. No live catalog was modified — submit the JSON patch via PR review.'
    );
  };

  return (
    <section className="sct-panel" aria-labelledby="sct-admin-heading">
      <h2 id="sct-admin-heading">Administrator: Official Source &amp; Rule Maintenance</h2>
      <div className="sct-banner sct-banner--safeguard">
        <strong>Governance Boundary:</strong> This maintainer view audits catalog freshness and
        validates update drafts locally inside your browser. It does <strong>not</strong> mutate
        production records or connect to live government APIs. Approved updates go through pull
        request review in <code>src/features/seniorCitizenTribunalLifecycleGuide/catalog.js</code>.
      </div>

      <h3>Source Freshness Audit (Reference Date: {audit.referenceDate})</h3>
      <div className="sct-stats" role="region" aria-label="Catalog freshness counts">
        <div className="sct-stat">
          <strong>{audit.counts.total}</strong>
          <span>Total</span>
        </div>
        <div className="sct-stat">
          <strong>{audit.counts.verified}</strong>
          <span>Verified</span>
        </div>
        <div className="sct-stat">
          <strong>{audit.counts.stale}</strong>
          <span>Stale (&gt;180d)</span>
        </div>
        <div className="sct-stat">
          <strong>{audit.counts.conflicting}</strong>
          <span>Conflicting</span>
        </div>
        <div className="sct-stat">
          <strong>{audit.counts.unavailable}</strong>
          <span>Unavailable</span>
        </div>
        <div className="sct-stat">
          <strong>{audit.counts.missing_metadata + audit.counts.expired}</strong>
          <span>Missing / Expired</span>
        </div>
      </div>

      <form className="sct-card sct-form" onSubmit={handleSubmit} noValidate>
        <h3>Validate a New or Updated Official Source Draft</h3>
        <div className="sct-grid sct-grid--two">
          <div className="sct-field">
            <label htmlFor="sct-adm-id">Source ID (lowercase kebab-case)</label>
            <input
              id="sct-adm-id"
              type="text"
              value={form.id}
              onChange={(e) => updateField('id', e.target.value)}
              placeholder="e.g., src-bihar-sw-rules"
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-title">Source Title</label>
            <input
              id="sct-adm-title"
              type="text"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Bihar Social Welfare Department Rules"
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-authority">Issuing Authority</label>
            <input
              id="sct-adm-authority"
              type="text"
              value={form.authority}
              onChange={(e) => updateField('authority', e.target.value)}
              placeholder="e.g., Government of Bihar"
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-jurisdiction">Jurisdiction</label>
            <input
              id="sct-adm-jurisdiction"
              type="text"
              value={form.jurisdiction}
              onChange={(e) => updateField('jurisdiction', e.target.value)}
              placeholder="e.g., Bihar or Central / India"
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-url">Official URL (https:// or http://)</label>
            <input
              id="sct-adm-url"
              type="url"
              value={form.url}
              onChange={(e) => updateField('url', e.target.value)}
              placeholder="https://example.gov.in/"
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-date">Last Verified Date</label>
            <input
              id="sct-adm-date"
              type="date"
              value={form.lastVerifiedDate}
              onChange={(e) => updateField('lastVerifiedDate', e.target.value)}
            />
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-status">Verification Status</label>
            <select
              id="sct-adm-status"
              value={form.dataStatus}
              onChange={(e) => updateField('dataStatus', e.target.value)}
            >
              {SOURCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="sct-field">
            <label htmlFor="sct-adm-kind">Record Kind</label>
            <select
              id="sct-adm-kind"
              value={form.dataKind}
              onChange={(e) => updateField('dataKind', e.target.value)}
            >
              {DATA_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kind}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="sct-field">
          <label htmlFor="sct-adm-coverage">Coverage Summary</label>
          <textarea
            id="sct-adm-coverage"
            rows={2}
            value={form.coverage}
            onChange={(e) => updateField('coverage', e.target.value)}
            placeholder="Which rules, forms, or authorities this source verifies..."
          />
        </div>
        <div className="sct-field">
          <label htmlFor="sct-adm-notes">Caveats / Review Notes</label>
          <textarea
            id="sct-adm-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="List any conflicts, unverified fees, or follow-up review actions..."
          />
        </div>
        <div className="sct-actions">
          <button type="submit" className="sct-btn sct-btn--primary">
            Validate &amp; Save Draft Locally
          </button>
        </div>

        {errors.length > 0 && (
          <div className="sct-feedback sct-feedback--error" role="alert">
            <strong>Please fix the following before saving:</strong>
            <ul>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}
        {feedback && (
          <p className="sct-feedback sct-feedback--success" role="status" aria-live="polite">
            {feedback}
          </p>
        )}
        {previewJson && (
          <pre className="sct-code-block" aria-label="Validated JSON patch preview">
            {previewJson}
          </pre>
        )}
      </form>

      <h3>Locally Saved Maintainer Drafts ({adminDrafts.length})</h3>
      {adminDrafts.length === 0 ? (
        <EmptyState
          title="No maintainer drafts saved"
          message="Use the validation form above to prepare a PR-ready source update without editing live catalog files directly."
          compact
        />
      ) : (
        <ul className="sct-diary-list">
          {adminDrafts.map((draft) => (
            <li key={`${draft.id}-${draft.lastVerifiedDate}`} className="sct-card sct-diary-item">
              <div className="sct-card__header">
                <h4>
                  {draft.title} (<code>{draft.id}</code>)
                </h4>
                <div className="sct-card__actions-inline">
                  <StatusBadge status={draft.dataStatus} label={draft.dataStatus} />
                  <button
                    type="button"
                    className="sct-btn sct-btn--small"
                    onClick={() => onRemoveDraft(draft.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
              <p className="sct-meta">
                {draft.authority} · {draft.jurisdiction} · Verified: {draft.lastVerifiedDate}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
