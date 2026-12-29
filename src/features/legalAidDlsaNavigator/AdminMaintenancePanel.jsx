/**
 * @file AdminMaintenancePanel.jsx
 * @description Administrator / maintainer data-governance workflow for auditing
 * official source freshness and validating local-only catalog update drafts (#7309).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { DATA_KINDS, FRESHNESS_STATES, GUIDE_META } from './catalog.js';
import { buildAdminSourceDraft, summarizeSourceAudit } from './engine.js';
import { sanitizeOfficialUrl } from './privacy.js';

const INITIAL_DRAFT = {
  id: '',
  title: '',
  authority: '',
  tier: 'district',
  jurisdiction: '',
  sourceUrl: '',
  lastVerifiedAt: GUIDE_META.referenceDate,
  ruleVersion: '2026.12',
  freshnessState: 'verified',
  dataKind: 'official_reference',
  notes: '',
};

export function AdminMaintenancePanel({ drafts = [], onSaveDraft, onRemoveDraft }) {
  const audit = useMemo(() => summarizeSourceAudit(), []);
  const [form, setForm] = useState(INITIAL_DRAFT);
  const [errors, setErrors] = useState([]);
  const [previewJson, setPreviewJson] = useState('');
  const [feedback, setFeedback] = useState('');

  const updateField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleValidateAndSave = (e) => {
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
      result.sensitiveFindings.length > 0
        ? `Draft validated and saved locally with redaction (${result.sensitiveFindings.join(', ')} masked). Submit via pull request review to update catalog.js.`
        : 'Draft validated and saved locally. No live catalog was modified — submit the JSON patch via PR review.'
    );
  };

  return (
    <section className="lan-panel" aria-labelledby="lan-admin-heading">
      <h2 id="lan-admin-heading">Administrator: Official Source &amp; Directory Maintenance</h2>
      <div className="lan-banner lan-banner--safeguard">
        <strong>Governance Boundary:</strong> This workspace validates maintainer update drafts
        locally inside the browser. It does <strong>not</strong> mutate production records or imply
        live government synchronization. Approved updates must pass PR review in{' '}
        <code>src/features/legalAidDlsaNavigator/catalog.js</code>.
      </div>

      <h3>Catalog Freshness Audit (Reference date: {GUIDE_META.referenceDate})</h3>
      <div className="lan-grid--stats" role="region" aria-label="Source freshness summary counts">
        <div className="lan-stat">
          <strong>{audit.counts.total}</strong>
          <span>Total Sources</span>
        </div>
        <div className="lan-stat">
          <strong>{audit.counts.verified}</strong>
          <span>Verified</span>
        </div>
        <div className="lan-stat">
          <strong>{audit.counts.outdated}</strong>
          <span>Outdated (&gt;180d)</span>
        </div>
        <div className="lan-stat">
          <strong>{audit.counts.incomplete}</strong>
          <span>Incomplete</span>
        </div>
        <div className="lan-stat">
          <strong>{audit.counts.conflicting}</strong>
          <span>Conflicting</span>
        </div>
        <div className="lan-stat">
          <strong>{audit.counts.unavailable}</strong>
          <span>Unavailable</span>
        </div>
      </div>

      <div className="lan-table-wrap">
        <table className="lan-table">
          <thead>
            <tr>
              <th scope="col">ID</th>
              <th scope="col">Authority &amp; Jurisdiction</th>
              <th scope="col">Status</th>
              <th scope="col">Last Verified</th>
              <th scope="col">Official Source</th>
            </tr>
          </thead>
          <tbody>
            {audit.rows.map(({ source, evaluation }) => {
              const safeUrl = sanitizeOfficialUrl(source.sourceUrl);
              return (
                <tr key={source.id}>
                  <td>
                    <code>{source.id}</code>
                  </td>
                  <td>
                    <strong>{source.authority}</strong>
                    <br />
                    <span className="lan-muted">{source.jurisdiction}</span>
                  </td>
                  <td>
                    <span className={`lan-badge lan-badge--${evaluation.status}`}>
                      {evaluation.badge}
                    </span>
                  </td>
                  <td>{source.lastVerifiedAt}</td>
                  <td>
                    {safeUrl ? (
                      <a
                        className="lan-source-link"
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {safeUrl}
                      </a>
                    ) : (
                      <span>Invalid URL</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Validate &amp; Build Source Update Draft</h3>
      <form onSubmit={handleValidateAndSave} noValidate>
        <div className="lan-grid">
          <div className="lan-field">
            <label htmlFor="lan-adm-id">Record ID (lowercase-hyphens)</label>
            <input
              id="lan-adm-id"
              className="lan-input"
              value={form.id}
              onChange={(e) => updateField('id', e.target.value)}
              placeholder="e.g., mh-pune-dlsa"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-title">Source title</label>
            <input
              id="lan-adm-title"
              className="lan-input"
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="e.g., Pune DLSA Official Notice"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-authority">Authority name</label>
            <input
              id="lan-adm-authority"
              className="lan-input"
              value={form.authority}
              onChange={(e) => updateField('authority', e.target.value)}
              placeholder="e.g., District Legal Services Authority, Pune"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-jurisdiction">Jurisdiction</label>
            <input
              id="lan-adm-jurisdiction"
              className="lan-input"
              value={form.jurisdiction}
              onChange={(e) => updateField('jurisdiction', e.target.value)}
              placeholder="e.g., Maharashtra — Pune"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-tier">Tier</label>
            <select
              id="lan-adm-tier"
              className="lan-select"
              value={form.tier}
              onChange={(e) => updateField('tier', e.target.value)}
            >
              <option value="national">national</option>
              <option value="state">state</option>
              <option value="district">district</option>
              <option value="taluk">taluk</option>
            </select>
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-url">Official HTTPS URL (.gov.in / .nic.in)</label>
            <input
              id="lan-adm-url"
              className="lan-input"
              value={form.sourceUrl}
              onChange={(e) => updateField('sourceUrl', e.target.value)}
              placeholder="https://legalservices.maharashtra.gov.in/"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-date">Last verified date (YYYY-MM-DD)</label>
            <input
              id="lan-adm-date"
              className="lan-input"
              value={form.lastVerifiedAt}
              onChange={(e) => updateField('lastVerifiedAt', e.target.value)}
              placeholder="2026-12-29"
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-version">Rule version</label>
            <input
              id="lan-adm-version"
              className="lan-input"
              value={form.ruleVersion}
              onChange={(e) => updateField('ruleVersion', e.target.value)}
            />
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-freshness">Freshness state</label>
            <select
              id="lan-adm-freshness"
              className="lan-select"
              value={form.freshnessState}
              onChange={(e) => updateField('freshnessState', e.target.value)}
            >
              {FRESHNESS_STATES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div className="lan-field">
            <label htmlFor="lan-adm-kind">Data kind</label>
            <select
              id="lan-adm-kind"
              className="lan-select"
              value={form.dataKind}
              onChange={(e) => updateField('dataKind', e.target.value)}
            >
              {DATA_KINDS.map((dk) => (
                <option key={dk} value={dk}>
                  {dk}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="lan-field">
          <label htmlFor="lan-adm-notes">Verification notes (no personal data)</label>
          <textarea
            id="lan-adm-notes"
            className="lan-textarea"
            value={form.notes}
            onChange={(e) => updateField('notes', e.target.value)}
            placeholder="Summarize what changed on the official portal and any gaps or caveats."
          />
        </div>

        {errors.length > 0 && (
          <div className="lan-banner lan-banner--error" role="alert">
            <strong>Validation failed:</strong>
            <ul style={{ margin: '0.35rem 0 0' }}>
              {errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {feedback && (
          <div className="lan-banner lan-banner--success" role="status" aria-live="polite">
            {feedback}
          </div>
        )}

        <button type="submit" className="lan-btn">
          Validate &amp; Save Local Draft
        </button>
      </form>

      {previewJson && (
        <div style={{ marginTop: '0.9rem' }}>
          <h3>Validated Catalog Patch Preview (JSON)</h3>
          <pre className="lan-code-box">{previewJson}</pre>
        </div>
      )}

      <h3>Saved Maintenance Drafts ({drafts.length})</h3>
      {drafts.length === 0 ? (
        <EmptyState
          title="No admin maintenance drafts yet"
          message="Use the form above to validate a new or updated official source record before submitting a pull request."
        />
      ) : (
        drafts.map((d) => (
          <article key={d.id} className="lan-card">
            <div className="lan-card-head">
              <strong>
                <code>{d.id}</code> — {d.title}
              </strong>
              <button
                type="button"
                className="lan-btn lan-btn--danger"
                onClick={() => onRemoveDraft(d.id)}
              >
                Delete Draft
              </button>
            </div>
            <p className="lan-muted" style={{ margin: '0.2rem 0' }}>
              {d.authority} | {d.jurisdiction} | Verified: {d.lastVerifiedAt} | {d.freshnessState}
            </p>
            <p style={{ margin: '0.2rem 0' }}>
              <code>{d.sourceUrl}</code>
            </p>
          </article>
        ))
      )}
    </section>
  );
}
