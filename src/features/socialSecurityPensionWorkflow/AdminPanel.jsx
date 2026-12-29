/**
 * @file AdminPanel.jsx
 * @description Local browser-simulation Administrator Data Maintenance Console (#7295).
 *
 * Lets maintainers monitor source freshness KPIs, apply validated https://
 * metadata overrides, triage citizen data-gap reports queued locally, inspect
 * the audit log, preview an OWASP CWE-1236 formula-safe CSV, and revert or
 * reset overrides. Never modifies live government portals or repo files.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { OFFICIAL_SOURCES } from './catalog.js';
import { TagBadge } from './CitizenPanels.jsx';
import { buildAdminAuditCsv, computeSourceKpis } from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  GAP_REPORT_STATUSES,
  validateAdminOverride,
  VERIFICATION_TAGS,
} from './schema.js';

export default function AdminPanel({
  adminState,
  evaluatedSources,
  onApplyOverride,
  onRevertOverride,
  onResetAllOverrides,
  onUpdateGapStatus,
  copy,
}) {
  const kpis = useMemo(() => computeSourceKpis(evaluatedSources), [evaluatedSources]);
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [tag, setTag] = useState(OFFICIAL_SOURCES[0].tag);
  const [lastVerified, setLastVerified] = useState(DEFAULT_REFERENCE_DATE);
  const [validUntil, setValidUntil] = useState(OFFICIAL_SOURCES[0].validUntil || '');
  const [url, setUrl] = useState(OFFICIAL_SOURCES[0].url);
  const [reviewerNote, setReviewerNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [csvPreview, setCsvPreview] = useState('');

  function handleSelectSource(nextId) {
    setSourceId(nextId);
    const match = evaluatedSources.find((s) => s.id === nextId);
    if (match) {
      setTag(match.tag);
      setLastVerified(match.lastVerified);
      setValidUntil(match.validUntil || '');
      setUrl(match.url);
    }
    setErrors([]);
    setStatusMessage('');
  }

  function handleSubmit(e) {
    e.preventDefault();
    const check = validateAdminOverride(
      { sourceId, tag, lastVerified, validUntil, url, reviewerNote },
      OFFICIAL_SOURCES.map((s) => s.id)
    );
    if (!check.valid) {
      setErrors(check.errors);
      setStatusMessage('');
      return;
    }
    setErrors([]);
    onApplyOverride({ sourceId, tag, lastVerified, validUntil, url, reviewerNote });
    setReviewerNote('');
    setStatusMessage(`Local override applied for ${sourceId}.`);
  }

  return (
    <div>
      <div className="ssp-banner ssp-banner--warning" role="note">
        <strong>Admin Console Scope:</strong> {copy.adminNote}
      </div>

      <section className="ssp-card" aria-label="Source freshness metrics">
        <h2>Source Freshness & Verification KPIs</h2>
        <div className="ssp-kpi-grid">
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.total}</div>
            <div className="ssp-kpi__label">Total Sources</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.verified}</div>
            <div className="ssp-kpi__label">Verified</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.stateVaries}</div>
            <div className="ssp-kpi__label">State Varies</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.staleOrUnverified}</div>
            <div className="ssp-kpi__label">Stale / Unverified</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.expired}</div>
            <div className="ssp-kpi__label">Expired</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.unavailable}</div>
            <div className="ssp-kpi__label">Unavailable</div>
          </div>
          <div className="ssp-kpi">
            <div className="ssp-kpi__value">{kpis.overridden}</div>
            <div className="ssp-kpi__label">Local Overrides</div>
          </div>
        </div>
      </section>

      <section className="ssp-card">
        <h3>Update Source Verification Metadata (Local Override)</h3>
        <form onSubmit={handleSubmit} noValidate>
          <div className="ssp-form-grid">
            <div className="ssp-field">
              <label htmlFor="ssp-admin-source">Source Record</label>
              <select
                id="ssp-admin-source"
                className="ssp-select"
                value={sourceId}
                onChange={(e) => handleSelectSource(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="ssp-field">
              <label htmlFor="ssp-admin-tag">Verification Tag</label>
              <select
                id="ssp-admin-tag"
                className="ssp-select"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
              >
                {VERIFICATION_TAGS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="ssp-field">
              <label htmlFor="ssp-admin-verified">Last Verified (YYYY-MM-DD)</label>
              <input
                id="ssp-admin-verified"
                type="text"
                className="ssp-input"
                value={lastVerified}
                onChange={(e) => setLastVerified(e.target.value)}
              />
            </div>
            <div className="ssp-field">
              <label htmlFor="ssp-admin-expiry">Valid Until (optional YYYY-MM-DD)</label>
              <input
                id="ssp-admin-expiry"
                type="text"
                className="ssp-input"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                placeholder="Leave blank if open-ended"
              />
            </div>
          </div>

          <div className="ssp-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="ssp-admin-url">Official HTTPS URL</label>
            <input
              id="ssp-admin-url"
              type="url"
              className="ssp-input"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>

          <div className="ssp-field" style={{ marginTop: '0.75rem' }}>
            <label htmlFor="ssp-admin-note">Reviewer Note (no personal data)</label>
            <input
              id="ssp-admin-note"
              type="text"
              className="ssp-input"
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="Example: Re-checked circular against official portal"
            />
          </div>

          {errors.length > 0 && (
            <div className="ssp-banner ssp-banner--otp" role="alert" style={{ marginTop: '0.75rem' }}>
              {errors.join(' ')}
            </div>
          )}
          {statusMessage && (
            <div className="ssp-banner ssp-banner--success" role="status" style={{ marginTop: '0.75rem' }}>
              {statusMessage}
            </div>
          )}

          <div className="ssp-btn-row">
            <button type="submit" className="ssp-btn">
              Apply Local Override
            </button>
            <button
              type="button"
              className="ssp-btn ssp-btn--secondary"
              onClick={() => {
                onRevertOverride(sourceId);
                setStatusMessage(`Reverted local override for ${sourceId}.`);
              }}
            >
              Revert Selected Override
            </button>
            <button
              type="button"
              className="ssp-btn ssp-btn--danger"
              onClick={() => {
                onResetAllOverrides();
                setStatusMessage('All local admin overrides cleared.');
              }}
            >
              Reset All Overrides
            </button>
          </div>
        </form>
      </section>

      <section className="ssp-card">
        <h3>Active Local Overrides</h3>
        {Object.keys(adminState.overrides).length === 0 ? (
          <EmptyState
            compact
            title="No local overrides active"
            message="All source metadata currently matches the baseline catalog."
          />
        ) : (
          <ul className="ssp-list-plain">
            {Object.entries(adminState.overrides).map(([id, ov]) => (
              <li key={id}>
                <strong>{id}</strong> <TagBadge tag={ov.tag} /> — verified {ov.lastVerified}{' '}
                {ov.reviewerNote ? `("${ov.reviewerNote}")` : ''}{' '}
                <button
                  type="button"
                  className="ssp-btn ssp-btn--secondary"
                  style={{ marginLeft: '0.5rem', minHeight: '36px', padding: '0.2rem 0.6rem' }}
                  onClick={() => onRevertOverride(id)}
                >
                  Revert
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="ssp-card">
        <h3>Citizen Data-Gap Triage Queue ({adminState.gapReports.length})</h3>
        {adminState.gapReports.length === 0 ? (
          <EmptyState
            compact
            title="No data-gap reports queued"
            message="Reports submitted from the Official Sources tab appear here for local review."
          />
        ) : (
          <div className="ssp-table-wrap">
            <table className="ssp-table">
              <thead>
                <tr>
                  <th scope="col">ID / Source</th>
                  <th scope="col">Issue</th>
                  <th scope="col">Summary (Redacted)</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {adminState.gapReports.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <strong>{report.id}</strong>
                      <div className="ssp-field-hint">{report.sourceId}</div>
                    </td>
                    <td>{report.issueKind}</td>
                    <td>{report.summary}</td>
                    <td>
                      <label htmlFor={`gap-status-${report.id}`} className="ssp-field-hint">
                        Update status
                      </label>
                      <select
                        id={`gap-status-${report.id}`}
                        className="ssp-select"
                        value={report.status}
                        onChange={(e) => onUpdateGapStatus(report.id, e.target.value)}
                      >
                        {GAP_REPORT_STATUSES.map((st) => (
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
      </section>

      <section className="ssp-card">
        <h3>Local Audit Log & Formula-Safe CSV Preview ({adminState.auditLog.length})</h3>
        <div className="ssp-btn-row" style={{ marginBottom: '0.75rem' }}>
          <button
            type="button"
            className="ssp-btn ssp-btn--secondary"
            onClick={() => setCsvPreview(buildAdminAuditCsv(adminState.auditLog))}
          >
            Preview Safe Audit CSV
          </button>
        </div>
        {csvPreview && <pre className="ssp-pre">{csvPreview}</pre>}
      </section>
    </div>
  );
}
