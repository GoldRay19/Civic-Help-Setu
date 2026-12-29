/**
 * @file AdminPanel.jsx
 * @description Local browser-simulation Administrator Maintenance Console for
 * Issue #7300. Provides freshness KPIs, strict HTTPS/date-validated source
 * overrides, citizen gap-report review queue, maintenance audit log, OWASP
 * CWE-1236 CSV export, and revert/reset controls. Does NOT write to any
 * backend server or repository file.
 */

import { useMemo, useState } from 'react';
import { buildSourcesAuditCsv, computeFreshnessKpis } from './engine.js';
import { VALID_FRESHNESS_STATES, VALID_REVIEW_STATUSES } from './schema.js';
import { SourceStatusBadge } from './CitizenPanels.jsx';

export default function AdminPanel({
  evaluatedSources,
  adminOverrides,
  adminAuditLog,
  gapReports,
  onSaveOverride,
  onRevertOverride,
  onResetAllOverrides,
  onUpdateGapStatus,
  lang,
}) {
  const kpis = useMemo(() => computeFreshnessKpis(evaluatedSources), [evaluatedSources]);
  const [selectedSourceId, setSelectedSourceId] = useState(evaluatedSources[0]?.id || 'src_naps');

  const selectedSource =
    evaluatedSources.find((s) => s.id === selectedSourceId) || evaluatedSources[0];

  const [formState, setFormState] = useState(() => ({
    authority: selectedSource?.authority || '',
    jurisdiction: selectedSource?.jurisdiction || '',
    ruleVersion: selectedSource?.ruleVersion || '',
    freshnessState: selectedSource?.freshnessState || 'verified',
    sourceUrl: selectedSource?.sourceUrl || '',
    lastVerifiedDate: selectedSource?.lastVerifiedDate || '',
    expiresOn: selectedSource?.expiresOn || '',
    notes: selectedSource?.notes || '',
    actorLabel: 'Catalog Reviewer',
  }));
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState('');
  const [csvPreview, setCsvPreview] = useState('');

  function handleSelectSource(nextId) {
    setSelectedSourceId(nextId);
    const src = evaluatedSources.find((s) => s.id === nextId);
    if (src) {
      setFormState({
        authority: src.authority || '',
        jurisdiction: src.jurisdiction || '',
        ruleVersion: src.ruleVersion || '',
        freshnessState: src.freshnessState || 'verified',
        sourceUrl: src.sourceUrl || '',
        lastVerifiedDate: src.lastVerifiedDate || '',
        expiresOn: src.expiresOn || '',
        notes: src.notes || '',
        actorLabel: formState.actorLabel || 'Catalog Reviewer',
      });
    }
    setErrors({});
    setFeedback('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    setFeedback('');
    const result = onSaveOverride({
      sourceId: selectedSourceId,
      ...formState,
    });
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    setFeedback(`Local override saved for ${selectedSourceId}. Citizen panels updated immediately.`);
  }

  function handleExportCsv() {
    const csv = buildSourcesAuditCsv(evaluatedSources);
    setCsvPreview(csv);
    setFeedback('Generated OWASP CWE-1236 formula-safe audit CSV preview below.');
  }

  const overrideCount = Object.keys(adminOverrides || {}).length;

  return (
    <section aria-labelledby="gag-admin-heading">
      <div className="gag-banner gag-banner--warning">
        <strong>Local Browser Simulation Only:</strong> Changes made in this Administrator
        Maintenance Console stay strictly in this browser session (or localStorage if consent is
        enabled). They do <strong>not</strong> mutate live government portals or repository files.
      </div>

      <div className="gag-card">
        <h2 id="gag-admin-heading">Source Freshness & Governance KPIs</h2>
        <div className="gag-grid-4">
          <div className="gag-kpi">
            <span className="gag-kpi__value">{kpis.total}</span>
            <span className="gag-kpi__label">Total Sources</span>
          </div>
          <div className="gag-kpi">
            <span className="gag-kpi__value">{kpis.verified}</span>
            <span className="gag-kpi__label">Verified</span>
          </div>
          <div className="gag-kpi">
            <span className="gag-kpi__value">{kpis.stale + kpis.aging}</span>
            <span className="gag-kpi__label">Aging / Stale</span>
          </div>
          <div className="gag-kpi">
            <span className="gag-kpi__value">
              {kpis.conflicting + kpis.missing + kpis.expired + kpis.unavailable}
            </span>
            <span className="gag-kpi__label">Degraded / Alerts</span>
          </div>
          <div className="gag-kpi">
            <span className="gag-kpi__value">{overrideCount}</span>
            <span className="gag-kpi__label">Local Overrides</span>
          </div>
          <div className="gag-kpi">
            <span className="gag-kpi__value">
              {gapReports.filter((r) => r.status === 'open').length}
            </span>
            <span className="gag-kpi__label">Open Gap Reports</span>
          </div>
        </div>
      </div>

      <div className="gag-card">
        <h3>Maintain Source Rule, Fee, Deadline & Authority Metadata</h3>
        <form onSubmit={handleSubmit} noValidate>
          <div className="gag-grid-2">
            <div className="gag-field">
              <label htmlFor="gag-admin-source-select">Source Record</label>
              <select
                id="gag-admin-source-select"
                className="gag-select"
                value={selectedSourceId}
                onChange={(e) => handleSelectSource(e.target.value)}
              >
                {evaluatedSources.map((src) => (
                  <option key={src.id} value={src.id}>
                    {src.id} — {src.title} [{src.effectiveStatus}]
                  </option>
                ))}
              </select>
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-status">Verification Status</label>
              <select
                id="gag-admin-status"
                className="gag-select"
                value={formState.freshnessState}
                onChange={(e) => setFormState({ ...formState, freshnessState: e.target.value })}
              >
                {VALID_FRESHNESS_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {errors.freshnessState && (
                <span className="gag-field-error" role="alert">
                  {errors.freshnessState}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-authority">Issuing Authority</label>
              <input
                id="gag-admin-authority"
                type="text"
                className="gag-input"
                value={formState.authority}
                onChange={(e) => setFormState({ ...formState, authority: e.target.value })}
              />
              {errors.authority && (
                <span className="gag-field-error" role="alert">
                  {errors.authority}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-jurisdiction">Jurisdiction Label</label>
              <input
                id="gag-admin-jurisdiction"
                type="text"
                className="gag-input"
                value={formState.jurisdiction}
                onChange={(e) => setFormState({ ...formState, jurisdiction: e.target.value })}
              />
              {errors.jurisdiction && (
                <span className="gag-field-error" role="alert">
                  {errors.jurisdiction}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-url">Official HTTPS URL (allowlisted only)</label>
              <input
                id="gag-admin-url"
                type="url"
                className="gag-input"
                value={formState.sourceUrl}
                onChange={(e) => setFormState({ ...formState, sourceUrl: e.target.value })}
                placeholder="https://dgt.gov.in/"
              />
              {errors.sourceUrl && (
                <span className="gag-field-error" role="alert">
                  {errors.sourceUrl}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-version">Rule / Notice Version</label>
              <input
                id="gag-admin-version"
                type="text"
                className="gag-input"
                value={formState.ruleVersion}
                onChange={(e) => setFormState({ ...formState, ruleVersion: e.target.value })}
              />
              {errors.ruleVersion && (
                <span className="gag-field-error" role="alert">
                  {errors.ruleVersion}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-verified">Last Verified Date (YYYY-MM-DD)</label>
              <input
                id="gag-admin-verified"
                type="date"
                className="gag-input"
                value={formState.lastVerifiedDate}
                onChange={(e) => setFormState({ ...formState, lastVerifiedDate: e.target.value })}
              />
              {errors.lastVerifiedDate && (
                <span className="gag-field-error" role="alert">
                  {errors.lastVerifiedDate}
                </span>
              )}
            </div>

            <div className="gag-field">
              <label htmlFor="gag-admin-expires">Expiry Date (Optional YYYY-MM-DD)</label>
              <input
                id="gag-admin-expires"
                type="date"
                className="gag-input"
                value={formState.expiresOn}
                onChange={(e) => setFormState({ ...formState, expiresOn: e.target.value })}
              />
              {errors.expiresOn && (
                <span className="gag-field-error" role="alert">
                  {errors.expiresOn}
                </span>
              )}
            </div>
          </div>

          <div className="gag-field">
            <label htmlFor="gag-admin-actor">Maintainer Role Label (Non-PII)</label>
            <input
              id="gag-admin-actor"
              type="text"
              className="gag-input"
              value={formState.actorLabel}
              onChange={(e) => setFormState({ ...formState, actorLabel: e.target.value })}
            />
            {errors.actorLabel && (
              <span className="gag-field-error" role="alert">
                {errors.actorLabel}
              </span>
            )}
          </div>

          <div className="gag-field">
            <label htmlFor="gag-admin-notes">Verification / Caveat Notes</label>
            <textarea
              id="gag-admin-notes"
              className="gag-textarea"
              value={formState.notes}
              onChange={(e) => setFormState({ ...formState, notes: e.target.value })}
            />
            {errors.notes && (
              <span className="gag-field-error" role="alert">
                {errors.notes}
              </span>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
            <button type="submit" className="gag-btn gag-btn--primary">
              Save Local Override
            </button>
            {adminOverrides?.[selectedSourceId] && (
              <button
                type="button"
                className="gag-btn"
                onClick={() => {
                  onRevertOverride(selectedSourceId);
                  setFeedback(`Reverted local override for ${selectedSourceId}.`);
                }}
              >
                Revert Selected Override
              </button>
            )}
            {overrideCount > 0 && (
              <button
                type="button"
                className="gag-btn gag-btn--danger"
                onClick={() => {
                  onResetAllOverrides();
                  setFeedback('Reset all local overrides.');
                }}
              >
                Reset All Overrides
              </button>
            )}
            <button type="button" className="gag-btn" onClick={handleExportCsv}>
              Preview Formula-Safe Audit CSV
            </button>
          </div>
        </form>

        {feedback && (
          <div className="gag-banner gag-banner--success" role="status" aria-live="polite">
            {feedback}
          </div>
        )}

        {csvPreview && (
          <div style={{ marginTop: '0.9rem' }}>
            <h4>Audit CSV Export Preview (CWE-1236 Safe)</h4>
            <pre className="gag-pre">{csvPreview}</pre>
          </div>
        )}
      </div>

      <div className="gag-card">
        <h3>Citizen Data-Gap Review Queue ({gapReports.length})</h3>
        {gapReports.length === 0 ? (
          <p>No citizen gap reports queued yet. Submit one in Tab 7 (Report Gap).</p>
        ) : (
          <div className="gag-table-wrap">
            <table className="gag-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type & Scope</th>
                  <th>Summary</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {gapReports.map((report) => (
                  <tr key={report.id}>
                    <td>{report.createdAt}</td>
                    <td>
                      <strong>{report.reportType.replaceAll('_', ' ')}</strong>
                      <div>
                        <small>{report.scopeLabel}</small>
                      </div>
                    </td>
                    <td>{report.summary}</td>
                    <td>
                      <select
                        aria-label={`Review status for ${report.scopeLabel}`}
                        className="gag-select"
                        value={report.status}
                        onChange={(e) => onUpdateGapStatus(report.id, e.target.value)}
                      >
                        {VALID_REVIEW_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="gag-card">
        <h3>Local Maintenance Audit Log ({adminAuditLog.length})</h3>
        {adminAuditLog.length === 0 ? (
          <p>No local maintenance events recorded yet.</p>
        ) : (
          <div className="gag-table-wrap">
            <table className="gag-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Actor Role</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Summary</th>
                </tr>
              </thead>
              <tbody>
                {adminAuditLog.map((log) => (
                  <tr key={log.id}>
                    <td>{log.timestamp.slice(0, 19).replace('T', ' ')}</td>
                    <td>{log.actorLabel}</td>
                    <td>{log.action}</td>
                    <td>{log.targetId}</td>
                    <td>{log.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="gag-card">
        <h3>Quick Status Snapshot</h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {evaluatedSources.map((src) => (
            <div key={src.id} className="gag-source-meta">
              <span>{src.id}:</span>
              <SourceStatusBadge status={src.effectiveStatus} lang={lang} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
