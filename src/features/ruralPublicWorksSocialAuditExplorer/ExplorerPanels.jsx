import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DOCUMENT_TYPES,
  ESCALATION_LINKS,
  GLOSSARY_TERMS,
  JURISDICTIONS,
  SCHEMES,
} from './catalog.js';
import { exportCommunityReportsToCsv } from './engine.js';
import { isAllowedOfficialUrl, redactSensitiveText } from './privacy.js';
import {
  COMMUNITY_OBSERVATION_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  DATA_QUALITY_LABELS,
  GOVERNANCE_TIER_LABELS,
  PROVENANCE_LABELS,
  REVIEW_STATES,
  REVIEW_STATE_LABELS,
  WORK_TYPES,
} from './schema.js';

const STATUS_SYMBOLS = Object.freeze({
  verified: '✓',
  aging: '◷',
  stale: '⚠',
  incomplete: '◐',
  conflicting: '⇄',
  unavailable: '⊘',
});

function formatInr(amount) {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Unavailable';
  return `₹${amount.toLocaleString('en-IN')}`;
}

function StatusBadge({ status }) {
  const safe = DATA_QUALITY_LABELS[status] ? status : 'incomplete';
  return (
    <span className={`rpwsa-badge rpwsa-badge--${safe}`}>
      <span aria-hidden="true">{STATUS_SYMBOLS[safe]}</span> {DATA_QUALITY_LABELS[safe]}
    </span>
  );
}

function ReviewBadge({ reviewState }) {
  const label = REVIEW_STATE_LABELS[reviewState] || REVIEW_STATE_LABELS.needs_verification;
  return (
    <span className={`rpwsa-review-badge rpwsa-review-badge--${reviewState}`}>
      {label}
    </span>
  );
}

function OfficialLink({ url, label }) {
  if (!url || !isAllowedOfficialUrl(url)) {
    return <span className="rpwsa-muted">No verified HTTPS official link available</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="rpwsa-ext-link"
    >
      {label || url} <span aria-hidden="true">↗</span>
    </a>
  );
}

function triggerTextDownload(filename, content, mimeType) {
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

export function DocumentExplorerPanel({
  queryResult,
  filters,
  onFilterChange,
  onResetFilters,
  onInspectWorkflow,
  communityCount,
}) {
  const [expandedId, setExpandedId] = useState(
    queryResult.items[0] ? queryResult.items[0].id : null,
  );

  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-explorer-heading">
      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-explorer-heading">Social Audit Document Explorer</h2>
          <p className="rpwsa-muted">
            {queryResult.provenanceNote} Showing{' '}
            <strong>{queryResult.items.length}</strong> of{' '}
            <strong>{queryResult.totalCatalogCount}</strong> illustrative sample packets.
          </p>
        </div>
        {communityCount > 0 && (
          <div className="rpwsa-segregation-chip" role="status">
            {communityCount} unverified community note(s) kept separate (excluded from official counts)
          </div>
        )}
      </div>

      <div className="rpwsa-kpi-grid" role="region" aria-label="Catalog summary metrics">
        <div className="rpwsa-kpi-card">
          <span className="rpwsa-kpi-label">Illustrative Packets</span>
          <span className="rpwsa-kpi-value">{queryResult.totalCatalogCount}</span>
          <span className="rpwsa-kpi-note">Not live government totals</span>
        </div>
        <div className="rpwsa-kpi-card rpwsa-kpi-card--warn">
          <span className="rpwsa-kpi-label">With Discrepancies</span>
          <span className="rpwsa-kpi-value">{queryResult.conflictPacketCount}</span>
          <span className="rpwsa-kpi-note">Flagged for review, not verdicts</span>
        </div>
        <div className="rpwsa-kpi-card rpwsa-kpi-card--muted">
          <span className="rpwsa-kpi-label">Unavailable / Unconfirmed</span>
          <span className="rpwsa-kpi-value">{queryResult.unavailablePacketCount}</span>
          <span className="rpwsa-kpi-note">Pending state or portal confirmation</span>
        </div>
      </div>

      <div className="rpwsa-filter-bar" role="search" aria-label="Filter document packets">
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-search">Search packets or documents</label>
          <input
            id="rpwsa-search"
            type="search"
            value={filters.search}
            placeholder="e.g. culvert, MB, muster, TN-RD..."
            onChange={(e) => onFilterChange({ search: e.target.value })}
          />
        </div>
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-filter-state">State / UT</label>
          <select
            id="rpwsa-filter-state"
            value={filters.stateCode}
            onChange={(e) => onFilterChange({ stateCode: e.target.value })}
          >
            <option value="ALL">All States / UTs</option>
            {JURISDICTIONS.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name}
              </option>
            ))}
          </select>
        </div>
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-filter-scheme">Scheme</label>
          <select
            id="rpwsa-filter-scheme"
            value={filters.schemeId}
            onChange={(e) => onFilterChange({ schemeId: e.target.value })}
          >
            <option value="ALL">All Schemes</option>
            {SCHEMES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName}
              </option>
            ))}
          </select>
        </div>
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-filter-work">Work Type</label>
          <select
            id="rpwsa-filter-work"
            value={filters.workType}
            onChange={(e) => onFilterChange({ workType: e.target.value })}
          >
            <option value="ALL">All Work Types</option>
            {WORK_TYPES.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-filter-review">Review State</label>
          <select
            id="rpwsa-filter-review"
            value={filters.reviewState}
            onChange={(e) => onFilterChange({ reviewState: e.target.value })}
          >
            <option value="ALL">All Review States</option>
            {REVIEW_STATES.filter((r) => r !== 'unverified_community_report').map((r) => (
              <option key={r} value={r}>
                {REVIEW_STATE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <div className="rpwsa-field rpwsa-field--checkbox">
          <label htmlFor="rpwsa-filter-conflicts">
            <input
              id="rpwsa-filter-conflicts"
              type="checkbox"
              checked={filters.conflictsOnly}
              onChange={(e) => onFilterChange({ conflictsOnly: e.target.checked })}
            />{' '}
            Discrepancies only
          </label>
        </div>
        <button type="button" className="rpwsa-btn rpwsa-btn--ghost" onClick={onResetFilters}>
          Reset filters
        </button>
      </div>

      {queryResult.items.length === 0 ? (
        <div className="rpwsa-empty" role="status">
          <h3>No matching document packets</h3>
          <p>Try clearing one or more filters to view the illustrative catalog packets.</p>
          <button type="button" className="rpwsa-btn" onClick={onResetFilters}>
            Show all packets
          </button>
        </div>
      ) : (
        <div className="rpwsa-packet-list">
          {queryResult.items.map((pkt) => {
            const isExpanded = expandedId === pkt.id;
            return (
              <article key={pkt.id} className="rpwsa-card">
                <div className="rpwsa-card-top">
                  <div className="rpwsa-tag-row">
                    <span className="rpwsa-provenance-tag">
                      {PROVENANCE_LABELS[pkt.provenance]}
                    </span>
                    <ReviewBadge reviewState={pkt.reviewState} />
                    <StatusBadge status={pkt.sourceFreshness.status} />
                  </div>
                  <code className="rpwsa-ref-code">{pkt.maskedWorkRef}</code>
                </div>

                <h3 className="rpwsa-card-title">{pkt.title}</h3>
                <p className="rpwsa-card-meta">
                  <strong>{pkt.jurisdiction.name}</strong> · {pkt.districtLabel} ·{' '}
                  {pkt.scheme ? pkt.scheme.shortName : pkt.schemeId} · Window:{' '}
                  {pkt.sanctionedWindow.start} to {pkt.sanctionedWindow.end}
                </p>
                <p>{pkt.summary}</p>

                <div className="rpwsa-recon-grid" aria-label="Financial summary comparison">
                  <div>
                    <span className="rpwsa-recon-label">Sanctioned Estimate</span>
                    <strong>{formatInr(pkt.financials.sanctionedInr)}</strong>
                  </div>
                  <div>
                    <span className="rpwsa-recon-label">MB Extract Value</span>
                    <strong>{formatInr(pkt.financials.measuredInr)}</strong>
                  </div>
                  <div>
                    <span className="rpwsa-recon-label">Billed / Expenditure</span>
                    <strong>{formatInr(pkt.financials.billedInr)}</strong>
                  </div>
                  <div>
                    <span className="rpwsa-recon-label">Documents Published</span>
                    <strong>
                      {pkt.completenessSummary.availableCount} / {pkt.completenessSummary.totalDocs}
                    </strong>
                  </div>
                </div>

                {pkt.conflicts.length > 0 && (
                  <div className="rpwsa-conflict-box" role="note">
                    <strong>Review Flags ({pkt.conflicts.length})</strong>
                    <ul>
                      {pkt.conflicts.map((c) => (
                        <li key={c.id} className={`rpwsa-conflict-item--${c.severity}`}>
                          <strong>[{c.severity.toUpperCase()}] {c.title}:</strong> {c.detail}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rpwsa-card-actions">
                  <button
                    type="button"
                    className="rpwsa-btn"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : pkt.id)}
                  >
                    {isExpanded ? 'Hide document trail' : `Inspect documents (${pkt.documents.length})`}
                  </button>
                  <button
                    type="button"
                    className="rpwsa-btn rpwsa-btn--ghost"
                    onClick={() => onInspectWorkflow(pkt.stateCode, pkt.schemeId)}
                  >
                    View {pkt.jurisdiction.name} workflow &amp; authorities
                  </button>
                  {pkt.source && (
                    <OfficialLink
                      url={pkt.source.sourceUrl}
                      label={`Portal: ${pkt.source.title}`}
                    />
                  )}
                </div>

                {isExpanded && (
                  <div className="rpwsa-doc-trail">
                    <h4>Document Provenance &amp; Inspection Checks</h4>
                    <div className="rpwsa-table-wrap">
                      <table className="rpwsa-table">
                        <thead>
                          <tr>
                            <th>Document Type</th>
                            <th>Availability</th>
                            <th>Freshness</th>
                            <th>Updated</th>
                            <th>Amount</th>
                            <th>Citizen Check &amp; Privacy Note</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pkt.documents.map((doc) => (
                            <tr key={doc.docTypeId}>
                              <td><strong>{doc.title}</strong></td>
                              <td>{doc.availability}</td>
                              <td><StatusBadge status={doc.freshnessStatus} /></td>
                              <td>{doc.lastUpdatedDate || 'Unavailable'}</td>
                              <td>{doc.amountInr !== null && doc.amountInr !== undefined ? formatInr(doc.amountInr) : '—'}</td>
                              <td>
                                <p>{doc.note}</p>
                                {doc.privacyNote && (
                                  <small className="rpwsa-muted">Privacy: {doc.privacyNote}</small>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function WorkflowAuthorityPanel({
  plan,
  stateCode,
  schemeId,
  onStateChange,
  onSchemeChange,
}) {
  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-workflow-heading">
      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-workflow-heading">Configurable Audit Workflow &amp; Authority Map</h2>
          <p className="rpwsa-muted">
            Select a State/UT and rural works scheme to see document requirements, oversight tiers, and jurisdiction uncertainty notices.
          </p>
        </div>
      </div>

      <div className="rpwsa-filter-bar">
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-wf-state">State / UT Jurisdiction</label>
          <select
            id="rpwsa-wf-state"
            value={stateCode}
            onChange={(e) => onStateChange(e.target.value)}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.code} value={j.code}>
                {j.name}
              </option>
            ))}
          </select>
        </div>
        <div className="rpwsa-field">
          <label htmlFor="rpwsa-wf-scheme">Public Works Scheme</label>
          <select
            id="rpwsa-wf-scheme"
            value={schemeId}
            onChange={(e) => onSchemeChange(e.target.value)}
          >
            {SCHEMES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <article className="rpwsa-card">
        <div className="rpwsa-tag-row">
          <StatusBadge status={plan.jurisdiction.freshnessStatus} />
          <span className="rpwsa-provenance-tag">
            {plan.jurisdiction.isFallback ? 'Unverified Fallback' : 'State/UT Reference'}
          </span>
        </div>
        <h3>{plan.jurisdiction.name} — {plan.jurisdiction.sauName}</h3>
        <p>{plan.jurisdiction.auditCadenceNote}</p>
        <p><strong>RTI / Records Note:</strong> {plan.jurisdiction.rtiNote}</p>
        <p className="rpwsa-muted">
          <strong>Uncertainty Note:</strong> {plan.jurisdiction.uncertaintyNote}
        </p>
        <OfficialLink
          url={plan.jurisdiction.officialUrl}
          label={`Official reference (${plan.jurisdiction.portalHostLabel})`}
        />
      </article>

      {plan.warnings.length > 0 && (
        <div className="rpwsa-alert rpwsa-alert--warning" role="alert">
          <strong>Verification Alerts</strong>
          <ul>
            {plan.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <h3 className="rpwsa-subheading">5-Stage Document Verification Workflow ({plan.scheme.shortName})</h3>
      <ol className="rpwsa-stage-list">
        {plan.stages.map((stage) => (
          <li key={stage.id} className="rpwsa-card">
            <div className="rpwsa-card-top">
              <strong>{stage.title}</strong>
              <span className="rpwsa-provenance-tag">
                {GOVERNANCE_TIER_LABELS[stage.responsibleTier]}
              </span>
            </div>
            <p>{stage.purpose}</p>
            <ul>
              {stage.citizenActions.map((act) => (
                <li key={act}>{act}</li>
              ))}
            </ul>
            {stage.documents.length > 0 && (
              <p className="rpwsa-muted">
                <strong>Expected documents at this stage:</strong>{' '}
                {stage.documents.map((d) => d.title).join(' · ')}
              </p>
            )}
          </li>
        ))}
      </ol>

      <h3 className="rpwsa-subheading">Authority Responsibility Matrix</h3>
      <div className="rpwsa-table-wrap">
        <table className="rpwsa-table">
          <thead>
            <tr>
              <th>Tier</th>
              <th>Authority</th>
              <th>Documents Owned</th>
              <th>Escalation Note</th>
              <th>Portal</th>
            </tr>
          </thead>
          <tbody>
            {plan.authorities.map((auth) => (
              <tr key={auth.tier}>
                <td><strong>{GOVERNANCE_TIER_LABELS[auth.tier]}</strong></td>
                <td>{auth.office}<br /><small className="rpwsa-muted">{auth.mandate}</small></td>
                <td>{auth.documentsOwned.join(', ')}</td>
                <td>{auth.escalationNote}</td>
                <td><OfficialLink url={auth.officialUrl} label="Visit portal" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function ChecklistPrintPanel({
  checkedDocTypes,
  onToggleDocType,
  onClearChecklist,
  compactPrint,
  onToggleCompactPrint,
}) {
  const checkedSet = new Set(checkedDocTypes);
  const pct = Math.round((checkedSet.size / DOCUMENT_TYPES.length) * 100);

  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-checklist-heading">
      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-checklist-heading">Citizen Inspection Checklist &amp; Print Sheet</h2>
          <p className="rpwsa-muted">
            Saved locally on this device only. Tracks which document types you have reviewed without collecting personal identifiers.
          </p>
        </div>
        <div className="rpwsa-btn-row">
          <button type="button" className="rpwsa-btn rpwsa-btn--ghost" onClick={onToggleCompactPrint}>
            {compactPrint ? 'Standard View' : 'Compact Print View'}
          </button>
          <button
            type="button"
            className="rpwsa-btn"
            onClick={() => {
              if (typeof window !== 'undefined' && typeof window.print === 'function') {
                window.print();
              }
            }}
          >
            Print sheet
          </button>
          <button type="button" className="rpwsa-btn rpwsa-btn--ghost" onClick={onClearChecklist}>
            Clear ticks
          </button>
        </div>
      </div>

      <div className="rpwsa-progress-wrap" aria-label={`Checklist progress: ${pct}%`}>
        <div className="rpwsa-progress-label">
          <span>Documents inspected: {checkedSet.size} / {DOCUMENT_TYPES.length}</span>
          <span>{pct}%</span>
        </div>
        <div className="rpwsa-progress-bar">
          <div className="rpwsa-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ul className="rpwsa-checklist">
        {DOCUMENT_TYPES.map((dt) => {
          const isChecked = checkedSet.has(dt.id);
          return (
            <li key={dt.id} className={`rpwsa-card ${isChecked ? 'rpwsa-card--checked' : ''}`}>
              <label className="rpwsa-check-row" htmlFor={`rpwsa-doc-${dt.id}`}>
                <input
                  id={`rpwsa-doc-${dt.id}`}
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDocType(dt.id)}
                />
                <span>
                  <strong>{dt.title}</strong>
                  <span className="rpwsa-provenance-tag rpwsa-ml">
                    {dt.mandatoryFor.join(', ')}
                  </span>
                </span>
              </label>
              <ul className="rpwsa-check-points">
                {dt.whatToCheck.map((pt) => (
                  <li key={pt}>{pt}</li>
                ))}
              </ul>
              <p className="rpwsa-muted"><small>Privacy reminder: {dt.privacyNote}</small></p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SourcesFreshnessPanel({
  integrityReport,
  correctionDrafts,
  onAddCorrectionDraft,
  onDeleteCorrectionDraft,
}) {
  const [sourceId, setSourceId] = useState(integrityReport.sources[0]?.id || 'general');
  const [issueType, setIssueType] = useState('broken_url');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [description, setDescription] = useState('');
  const [formErrors, setFormErrors] = useState([]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onAddCorrectionDraft({
      sourceId,
      issueType,
      suggestedUrl,
      description,
    });
    if (!res.valid) {
      setFormErrors(res.errors);
      return;
    }
    setFormErrors([]);
    setSuggestedUrl('');
    setDescription('');
  };

  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-sources-heading">
      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-sources-heading">Official Sources &amp; Freshness Tracking</h2>
          <p className="rpwsa-muted">
            Verified HTTPS .gov.in / .nic.in allowlist checks, age thresholds (&gt;90 days aging, &gt;180 days stale), and explicit conflict/unavailable notices.
          </p>
        </div>
      </div>

      <div className="rpwsa-status-grid">
        {Object.entries(integrityReport.statusCounts).map(([key, count]) => (
          <div key={key} className="rpwsa-kpi-card">
            <StatusBadge status={key} />
            <span className="rpwsa-kpi-value">{count}</span>
          </div>
        ))}
      </div>

      <div className="rpwsa-table-wrap">
        <table className="rpwsa-table">
          <thead>
            <tr>
              <th>Official Source</th>
              <th>Authority / Geography</th>
              <th>Status</th>
              <th>Rule Ver.</th>
              <th>Verified On</th>
              <th>Link</th>
            </tr>
          </thead>
          <tbody>
            {integrityReport.sources.map((src) => (
              <tr key={src.id}>
                <td>
                  <strong>{src.title}</strong>
                  <br />
                  <small className="rpwsa-muted">{src.freshness.reason}</small>
                </td>
                <td>
                  {src.authority}
                  <br />
                  <small className="rpwsa-muted">{src.geography}</small>
                </td>
                <td><StatusBadge status={src.freshness.status} /></td>
                <td><code>{src.ruleVersion}</code></td>
                <td>{src.lastVerifiedDate || 'Unavailable'}</td>
                <td><OfficialLink url={src.sourceUrl} label="Open portal" /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="rpwsa-card rpwsa-mt">
        <h3>Source Correction Report Draft (Local Only)</h3>
        <p className="rpwsa-muted">
          Draft updates when a government URL breaks, a rule changes, or portals conflict. Saved locally — nothing is sent to a server.
        </p>
        <form onSubmit={handleSubmit} className="rpwsa-form" noValidate>
          <div className="rpwsa-form-grid">
            <div className="rpwsa-field">
              <label htmlFor="rpwsa-cor-source">Source Entry</label>
              <select
                id="rpwsa-cor-source"
                value={sourceId}
                onChange={(e) => setSourceId(e.target.value)}
              >
                {integrityReport.sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
                <option value="other_state">Other / New State Source</option>
              </select>
            </div>
            <div className="rpwsa-field">
              <label htmlFor="rpwsa-cor-type">Issue Type</label>
              <select
                id="rpwsa-cor-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value)}
              >
                {CORRECTION_ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cor-url">Suggested Official HTTPS URL (optional)</label>
            <input
              id="rpwsa-cor-url"
              type="url"
              placeholder="https://egramswaraj.gov.in/"
              value={suggestedUrl}
              onChange={(e) => setSuggestedUrl(e.target.value)}
            />
          </div>
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cor-desc">Description (non-personal)</label>
            <textarea
              id="rpwsa-cor-desc"
              rows={3}
              value={description}
              placeholder="Describe the outdated link, missing state circular, or conflicting status..."
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          {formErrors.length > 0 && (
            <div className="rpwsa-alert rpwsa-alert--error" role="alert">
              {formErrors.map((err) => (
                <p key={err}>{err}</p>
              ))}
            </div>
          )}
          <button type="submit" className="rpwsa-btn">Save Correction Draft</button>
        </form>

        {correctionDrafts.length > 0 && (
          <ul className="rpwsa-draft-list">
            {correctionDrafts.map((d) => (
              <li key={d.id} className="rpwsa-draft-item">
                <div>
                  <strong>{d.issueType}</strong> · <code>{d.sourceId}</code>
                  <p>{d.description}</p>
                  {d.hadRedactions && (
                    <small className="rpwsa-muted">Sensitive text was automatically redacted.</small>
                  )}
                </div>
                <button
                  type="button"
                  className="rpwsa-btn rpwsa-btn--ghost"
                  onClick={() => onDeleteCorrectionDraft(d.id)}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export function CommunityReportsPanel({
  reports,
  onAddReport,
  onDeleteReport,
}) {
  const [stateCode, setStateCode] = useState('TN');
  const [categoryId, setCategoryId] = useState('missing_display_board');
  const [maskedWorkRef, setMaskedWorkRef] = useState('');
  const [observedDate, setObservedDate] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);

  const liveRedaction = summary ? redactSensitiveText(summary, 500) : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onAddReport({
      stateCode,
      categoryId,
      maskedWorkRef,
      observedDate: observedDate || null,
      summary,
    });
    if (!res.valid) {
      setErrors(res.errors);
      return;
    }
    setErrors([]);
    setMaskedWorkRef('');
    setObservedDate('');
    setSummary('');
  };

  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-community-heading">
      <div className="rpwsa-alert rpwsa-alert--warning" role="note">
        <strong>Strictly Separated Lane — Unverified Community Observations</strong>
        <p>
          Entries saved below are <strong>never</strong> merged into official catalog totals, audit findings, or verified facts.
          All text is scanned locally to redact Aadhaar, PAN, phone, email, UPI, bank/IFSC, job card IDs, 5+ decimal GPS coordinates, and labeled personal names.
        </p>
      </div>

      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-community-heading">Community Reports (Unverified, Local Only)</h2>
          <p className="rpwsa-muted">
            Log local observations about missing boards, unreadable notices, or broken links while minimising personal data.
          </p>
        </div>
        {reports.length > 0 && (
          <button
            type="button"
            className="rpwsa-btn rpwsa-btn--ghost"
            onClick={() =>
              triggerTextDownload(
                'unverified-community-observations.csv',
                exportCommunityReportsToCsv(reports),
                'text/csv;charset=utf-8',
              )
            }
          >
            Export Unverified CSV
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="rpwsa-card rpwsa-form" noValidate>
        <div className="rpwsa-form-grid">
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cr-state">State / UT</label>
            <select
              id="rpwsa-cr-state"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.code} value={j.code}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cr-cat">Observation Category</label>
            <select
              id="rpwsa-cr-cat"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {COMMUNITY_OBSERVATION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cr-ref">Masked Work Reference (optional)</label>
            <input
              id="rpwsa-cr-ref"
              type="text"
              placeholder="e.g. TN-RD-2026-***14"
              value={maskedWorkRef}
              onChange={(e) => setMaskedWorkRef(e.target.value)}
            />
          </div>
          <div className="rpwsa-field">
            <label htmlFor="rpwsa-cr-date">Observed Date (optional)</label>
            <input
              id="rpwsa-cr-date"
              type="date"
              value={observedDate}
              onChange={(e) => setObservedDate(e.target.value)}
            />
          </div>
        </div>

        <div className="rpwsa-field">
          <label htmlFor="rpwsa-cr-summary">Non-personal observation summary</label>
          <textarea
            id="rpwsa-cr-summary"
            rows={3}
            placeholder="Example: Work-site citizen information board missing near culvert; MB extract link returned 404."
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
          {liveRedaction && liveRedaction.hadRedactions && (
            <p className="rpwsa-redaction-preview" role="status">
              <strong>Auto-redaction active:</strong> Will strip{' '}
              {liveRedaction.detectedTypes.join(', ')}.
            </p>
          )}
        </div>

        {errors.length > 0 && (
          <div className="rpwsa-alert rpwsa-alert--error" role="alert">
            {errors.map((err) => (
              <p key={err}>{err}</p>
            ))}
          </div>
        )}

        <button type="submit" className="rpwsa-btn">
          Save Unverified Note Locally
        </button>
      </form>

      <h3 className="rpwsa-subheading">Saved Unverified Observations ({reports.length})</h3>
      {reports.length === 0 ? (
        <div className="rpwsa-empty">
          <p>No unverified community observations saved on this device.</p>
        </div>
      ) : (
        <ul className="rpwsa-packet-list">
          {reports.map((r) => (
            <li key={r.id} className="rpwsa-card rpwsa-card--unverified">
              <div className="rpwsa-card-top">
                <div className="rpwsa-tag-row">
                  <span className="rpwsa-badge rpwsa-badge--conflicting">
                    UNVERIFIED COMMUNITY REPORT
                  </span>
                  <span className="rpwsa-provenance-tag">Not an official fact</span>
                </div>
                <code className="rpwsa-ref-code">{r.maskedWorkRef}</code>
              </div>
              <p className="rpwsa-card-meta">
                <strong>{r.stateCode}</strong> · {r.categoryId}
                {r.observedDate ? ` · Observed: ${r.observedDate}` : ''}
              </p>
              <p>{r.summary}</p>
              {r.hadRedactions && (
                <p className="rpwsa-muted">
                  <small>
                    Redacted on save: {(r.detectedRedactionTypes || []).join(', ')}
                  </small>
                </p>
              )}
              <button
                type="button"
                className="rpwsa-btn rpwsa-btn--ghost"
                onClick={() => onDeleteReport(r.id)}
              >
                Delete note
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function EscalationGlossaryPanel() {
  return (
    <section className="rpwsa-panel" aria-labelledby="rpwsa-escalation-heading">
      <div className="rpwsa-panel-header">
        <div>
          <h2 id="rpwsa-escalation-heading">Escalation Pathways &amp; Social Audit Glossary</h2>
          <p className="rpwsa-muted">
            Safe navigation to related Civic Help Setu workflows and official government portals.
          </p>
        </div>
      </div>

      <div className="rpwsa-link-grid">
        {ESCALATION_LINKS.map((item) => (
          <article key={item.id} className="rpwsa-card">
            <span className="rpwsa-provenance-tag">
              {item.kind === 'internal' ? 'Civic Help Setu Tool' : 'Official External Portal'}
            </span>
            <h3>
              {item.kind === 'internal' ? (
                <Link to={item.href}>{item.title}</Link>
              ) : (
                <OfficialLink url={item.href} label={item.title} />
              )}
            </h3>
            <p>{item.description}</p>
          </article>
        ))}
      </div>

      <h3 className="rpwsa-subheading">Plain-Language Glossary</h3>
      <dl className="rpwsa-glossary">
        {GLOSSARY_TERMS.map((g) => (
          <div key={g.term} className="rpwsa-card">
            <dt><strong>{g.term}</strong></dt>
            <dd>{g.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
