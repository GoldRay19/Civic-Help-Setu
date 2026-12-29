/**
 * @file AdminPanel.jsx
 * @description Local browser-simulation Administrator Maintenance Console (#7298).
 *
 * Allows maintainers to inspect freshness KPIs, apply validated HTTPS metadata
 * overrides to catalog sources, triage citizen gap reports queued locally,
 * review the local audit log, preview an OWASP CWE-1236 formula-safe audit CSV,
 * and revert single overrides or reset all overrides.
 *
 * Never modifies live government portals or repository files.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { OFFICIAL_SOURCES } from './catalog.js';
import { SourceStatusBadge } from './CitizenPanels.jsx';
import { buildAdminAuditCsv, computeSourceKpis } from './engine.js';
import {
  DEFAULT_REFERENCE_DATE,
  VALID_FRESHNESS_STATES,
  VALID_GAP_STATUSES,
} from './schema.js';

export default function AdminPanel({
  state,
  evaluatedSources,
  onApplyOverride,
  onRevertOverride,
  onResetAllOverrides,
  onUpdateGapStatus,
  language = 'en',
}) {
  const kpis = useMemo(() => computeSourceKpis(evaluatedSources), [evaluatedSources]);
  const [sourceId, setSourceId] = useState(OFFICIAL_SOURCES[0].id);
  const [freshnessState, setFreshnessState] = useState('verified');
  const [lastVerifiedDate, setLastVerifiedDate] = useState(DEFAULT_REFERENCE_DATE);
  const [expiresOn, setExpiresOn] = useState('');
  const [sourceUrl, setSourceUrl] = useState(OFFICIAL_SOURCES[0].sourceUrl || '');
  const [reviewerNote, setReviewerNote] = useState('');
  const [errors, setErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');
  const [csvPreview, setCsvPreview] = useState('');

  function handleSourceSelect(nextId) {
    setSourceId(nextId);
    const match = evaluatedSources.find((s) => s.id === nextId);
    if (match) {
      setFreshnessState(match.freshnessState);
      setLastVerifiedDate(match.lastVerifiedDate);
      setExpiresOn(match.expiresOn || '');
      setSourceUrl(match.sourceUrl || '');
    }
    setErrors([]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const res = onApplyOverride({
      sourceId,
      freshnessState,
      lastVerifiedDate,
      expiresOn,
      sourceUrl,
      reviewerNote,
    });
    if (!res.ok) {
      setErrors(res.errors);
      setStatusMessage('');
      return;
    }
    setErrors([]);
    setReviewerNote('');
    setStatusMessage(`Local override applied to ${sourceId}.`);
  }

  function handleGenerateCsv() {
    const csv = buildAdminAuditCsv(evaluatedSources);
    setCsvPreview(csv);
    setStatusMessage('Generated OWASP CWE-1236 formula-safe audit CSV preview locally.');
  }

  const overriddenEntries = evaluatedSources.filter((s) => s.isLocallyOverridden);

  return (
    <div className="iwe-stack">
      <section className="iwe-card" aria-labelledby="iwe-admin-heading">
        <h2 id="iwe-admin-heading">Administrator Maintenance Console (Local Simulation)</h2>
        <div className="iwe-callout iwe-callout--info" role="note">
          Changes here run strictly inside your browser to simulate source governance and review. They do NOT alter live government portals or repository files. Submit verified updates via pull request to <code>catalog.js</code>.
        </div>

        <div className="iwe-kpi-grid" aria-label="Source freshness metrics">
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.total}</span>
            <span className="iwe-kpi__label">Total sources</span>
          </div>
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.verified}</span>
            <span className="iwe-kpi__label">Verified</span>
          </div>
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.aging + kpis.stale}</span>
            <span className="iwe-kpi__label">Aging / Stale</span>
          </div>
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.conflicting}</span>
            <span className="iwe-kpi__label">Conflicting</span>
          </div>
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.missing + kpis.unavailable}</span>
            <span className="iwe-kpi__label">Missing / Unavailable</span>
          </div>
          <div className="iwe-kpi">
            <span className="iwe-kpi__val">{kpis.expired}</span>
            <span className="iwe-kpi__label">Expired</span>
          </div>
        </div>
      </section>

      <section className="iwe-card" aria-labelledby="iwe-override-heading">
        <h2 id="iwe-override-heading">Apply Validated Source Override</h2>
        <form onSubmit={handleSubmit} noValidate className="iwe-form">
          {errors.length > 0 && (
            <div className="iwe-callout iwe-callout--error" role="alert">
              <strong>Override rejected:</strong>
              <ul>
                {errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}
          {statusMessage && (
            <p className="iwe-status" role="status" aria-live="polite">
              {statusMessage}
            </p>
          )}

          <div className="iwe-grid iwe-grid--2">
            <div className="iwe-field">
              <label htmlFor="iwe-admin-source">Source record *</label>
              <select
                id="iwe-admin-source"
                value={sourceId}
                onChange={(e) => handleSourceSelect(e.target.value)}
              >
                {OFFICIAL_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} — {s.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-admin-state">Freshness state *</label>
              <select
                id="iwe-admin-state"
                value={freshnessState}
                onChange={(e) => setFreshnessState(e.target.value)}
              >
                {VALID_FRESHNESS_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-admin-verified">Last verified date *</label>
              <input
                id="iwe-admin-verified"
                type="date"
                value={lastVerifiedDate}
                onChange={(e) => setLastVerifiedDate(e.target.value)}
              />
            </div>
            <div className="iwe-field">
              <label htmlFor="iwe-admin-expires">Expires on (optional)</label>
              <input
                id="iwe-admin-expires"
                type="date"
                value={expiresOn}
                onChange={(e) => setExpiresOn(e.target.value)}
              />
            </div>
          </div>

          <div className="iwe-field">
            <label htmlFor="iwe-admin-url">Official HTTPS URL (blank allowed only for missing/unavailable)</label>
            <input
              id="iwe-admin-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://eshram.gov.in/..."
            />
          </div>

          <div className="iwe-field">
            <label htmlFor="iwe-admin-note">Reviewer note (min 10 chars, no personal data) *</label>
            <textarea
              id="iwe-admin-note"
              rows={2}
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="e.g., Re-checked official circular against eshram.gov.in."
            />
          </div>

          <div className="iwe-actions">
            <button type="submit" className="iwe-btn iwe-btn--primary">
              Apply Local Override
            </button>
            <button type="button" className="iwe-btn" onClick={handleGenerateCsv}>
              Preview Safe Audit CSV
            </button>
            {overriddenEntries.length > 0 && (
              <button type="button" className="iwe-btn iwe-btn--danger" onClick={onResetAllOverrides}>
                Reset All Overrides
              </button>
            )}
          </div>
        </form>

        {overriddenEntries.length > 0 && (
          <div className="iwe-subsection">
            <h3>Active Local Overrides ({overriddenEntries.length})</h3>
            <ul className="iwe-list">
              {overriddenEntries.map((src) => (
                <li key={src.id} className="iwe-list__item">
                  <div>
                    <SourceStatusBadge status={src.effectiveStatus} language={language} />{' '}
                    <strong>{src.id}</strong> — Verified {src.lastVerifiedDate}
                    <p className="iwe-note-line">{src.adminNote}</p>
                  </div>
                  <button
                    type="button"
                    className="iwe-btn iwe-btn--small"
                    onClick={() => onRevertOverride(src.id)}
                  >
                    Revert
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {csvPreview && (
          <div className="iwe-field iwe-subsection">
            <label htmlFor="iwe-csv-preview">OWASP CWE-1236 Formula-Safe Audit CSV Preview</label>
            <textarea
              id="iwe-csv-preview"
              readOnly
              rows={8}
              value={csvPreview}
              className="iwe-mono"
            />
          </div>
        )}
      </section>

      <section className="iwe-card" aria-labelledby="iwe-queue-heading">
        <h2 id="iwe-queue-heading">Citizen Gap-Report Review Queue ({(state.gapReports || []).length})</h2>
        {(state.gapReports || []).length === 0 ? (
          <EmptyState
            title="No gap reports queued"
            message="Reports submitted in tab 7 appear here for local triage simulation."
            compact
          />
        ) : (
          <ul className="iwe-list">
            {state.gapReports.map((report) => (
              <li key={report.id} className="iwe-list__item">
                <div>
                  <strong>{report.jurisdiction}</strong> · <span className="iwe-chip">{report.gapType}</span>
                  <p className="iwe-note-line">{report.summary}</p>
                  <div className="iwe-muted">Created {report.createdAt} · {report.transmissionStatus}</div>
                </div>
                <div className="iwe-field iwe-field--inline">
                  <label htmlFor={`gap-status-${report.id}`} className="sr-only">
                    Status for {report.id}
                  </label>
                  <select
                    id={`gap-status-${report.id}`}
                    value={report.status}
                    onChange={(e) => onUpdateGapStatus(report.id, e.target.value)}
                  >
                    {VALID_GAP_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="iwe-card" aria-labelledby="iwe-audit-heading">
        <h2 id="iwe-audit-heading">Local Maintenance Audit Log ({(state.adminAuditLog || []).length})</h2>
        {(state.adminAuditLog || []).length === 0 ? (
          <EmptyState
            title="No admin actions recorded"
            message="Override applications, reverts, and gap-report status updates are logged locally here."
            compact
          />
        ) : (
          <ul className="iwe-list">
            {state.adminAuditLog.map((entry) => (
              <li key={entry.id} className="iwe-list__item">
                <div>
                  <strong>{entry.action}</strong> · <code>{entry.targetId}</code> · {entry.timestamp}
                  <div className="iwe-muted">{entry.summary}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
