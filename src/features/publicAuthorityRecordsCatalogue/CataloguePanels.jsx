/**
 * @file CataloguePanels.jsx
 * @description Modular accessible UI panels for Public Authority Records
 * Request and Disclosure Catalogue (#7508).
 * All dynamic content renders strictly as escaped plain text.
 * External official links pass through normalizeOfficialUrl() and open with
 * rel="noopener noreferrer".
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_RELATIONSHIP_MODEL,
  CATALOGUE_META,
  GLOSSARY_ITEMS,
  GUIDANCE_VS_DECISION_MATRIX,
  LEGAL_AID_REFERENCE_URL,
  RELATED_CIVIC_ROUTES,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildRedactedRequestDraft,
  buildRequestPrepChecklist,
  buildVersionDiff,
  computeCatalogueHealth,
  deriveRecordUncertainty,
  evaluateRecordReadiness,
  evaluateSeparationOfDuties,
  exportAuditLogAsCsv,
  exportRecordsAsJson,
  exportRequestDraftAsText,
  filterCatalogueRecords,
  getAvailableTransitions,
} from './engine.js';
import { inspectPrivacyRisks, normalizeOfficialUrl } from './privacy.js';
import {
  AMBIGUITY_TYPE_LABELS,
  AMBIGUITY_TYPES,
  CORRECTION_ISSUE_TYPES,
  DISCLOSURE_CLASS_META,
  DISCLOSURE_CLASSES,
  FRESHNESS_STATES,
  GATE_META,
  JURISDICTION_TIER_LIST,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  ROLE_LIST,
  ROLES,
  WORKFLOW_STAGE_LIST,
  WORKFLOW_STAGE_META,
} from './schema.js';

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Download APIs may be unavailable in test/SSR environments.
  }
}

export function StatusBadge({ label, tone = 'neutral' }) {
  return <span className={`parc-badge parc-badge--${tone}`}>{label}</span>;
}

function uncertaintyTone(state) {
  if (state === FRESHNESS_STATES.VERIFIED) return 'success';
  if (state === FRESHNESS_STATES.OUTDATED) return 'warning';
  if (state === FRESHNESS_STATES.CONFLICTING || state === FRESHNESS_STATES.UNAVAILABLE) return 'danger';
  return 'warning';
}

export function ProvenanceCard({ source, evaluation }) {
  const safeUrl = normalizeOfficialUrl(source.sourceUrl);
  return (
    <article className="parc-source-card">
      <div className="parc-source-card__top">
        <strong>{source.title}</strong>
        <div className="parc-badge-row">
          <StatusBadge label={evaluation.badge} tone={uncertaintyTone(evaluation.effectiveState)} />
          {source.dataKind === 'illustrative_demo' && <StatusBadge label="[DEMO]" tone="info" />}
        </div>
      </div>
      <dl className="parc-meta-grid">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Source Date</dt>
          <dd>{source.sourceDate}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {source.lastVerifiedAt}
            {evaluation.ageDays !== null ? ` (${evaluation.ageDays}d ago)` : ''}
          </dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{source.ruleVersion}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Data Kind</dt>
          <dd>{source.dataKind === 'illustrative_demo' ? 'Illustrative demo record' : 'Official reference'}</dd>
        </div>
      </dl>
      {safeUrl ? (
        <a
          className="parc-official-link"
          href={safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Official Source ({safeUrl})
        </a>
      ) : (
        <p className="parc-inline-alert parc-inline-alert--danger">
          Official URL rejected by allowlist — only HTTPS .gov.in / .nic.in links are rendered.
        </p>
      )}
    </article>
  );
}

export function CatalogueExplorerPanel({
  records,
  configs,
  selectedRecordId,
  onSelectRecord,
  onOpenWorkbench,
  filters,
  onFiltersChange,
}) {
  const health = computeCatalogueHealth(records, configs, CATALOGUE_META.referenceDate);
  const filtered = filterCatalogueRecords(records, filters, configs, CATALOGUE_META.referenceDate);

  const handleExportAll = () => {
    const json = exportRecordsAsJson(records, configs, CATALOGUE_META.referenceDate);
    triggerDownload('public-authority-records-catalogue.json', json, 'application/json');
  };

  return (
    <section className="parc-section" aria-label="Disclosure Catalogue Explorer">
      <div className="parc-metrics-grid" role="list" aria-label="Catalogue summary metrics">
        <div className="parc-metric-card" role="listitem">
          <span className="parc-metric-card__value">{health.total}</span>
          <span className="parc-metric-card__label">Total Catalogue Entries</span>
        </div>
        <div className="parc-metric-card" role="listitem">
          <span className="parc-metric-card__value">{health.published}</span>
          <span className="parc-metric-card__label">Published (Informational)</span>
        </div>
        <div className="parc-metric-card" role="listitem">
          <span className="parc-metric-card__value">{health.ambiguityHold}</span>
          <span className="parc-metric-card__label">On Ambiguity Hold</span>
        </div>
        <div className="parc-metric-card" role="listitem">
          <span className="parc-metric-card__value">{health.outdatedOrUnavailable}</span>
          <span className="parc-metric-card__label">Flagged Uncertain / Stale</span>
        </div>
      </div>

      <div className="parc-filter-bar">
        <div className="parc-field">
          <label htmlFor="parc-search">Search catalogue</label>
          <input
            id="parc-search"
            type="search"
            placeholder="Authority, ID, disclosure type..."
            value={filters.query}
            onChange={(e) => onFiltersChange({ ...filters, query: e.target.value })}
          />
        </div>
        <div className="parc-field">
          <label htmlFor="parc-tier">Jurisdiction tier</label>
          <select
            id="parc-tier"
            value={filters.tier}
            onChange={(e) => onFiltersChange({ ...filters, tier: e.target.value })}
          >
            <option value="all">All tiers</option>
            {JURISDICTION_TIER_LIST.map((tierId) => (
              <option key={tierId} value={tierId}>
                {configs[tierId]?.label || tierId}
              </option>
            ))}
          </select>
        </div>
        <div className="parc-field">
          <label htmlFor="parc-class">Disclosure class</label>
          <select
            id="parc-class"
            value={filters.disclosureClass}
            onChange={(e) => onFiltersChange({ ...filters, disclosureClass: e.target.value })}
          >
            <option value="all">All classes</option>
            {Object.values(DISCLOSURE_CLASSES).map((cls) => (
              <option key={cls} value={cls}>
                {DISCLOSURE_CLASS_META[cls].shortLabel}
              </option>
            ))}
          </select>
        </div>
        <div className="parc-field">
          <label htmlFor="parc-stage">Workflow stage</label>
          <select
            id="parc-stage"
            value={filters.stage}
            onChange={(e) => onFiltersChange({ ...filters, stage: e.target.value })}
          >
            <option value="all">All stages</option>
            {WORKFLOW_STAGE_LIST.map((stage) => (
              <option key={stage} value={stage}>
                {WORKFLOW_STAGE_META[stage].label}
              </option>
            ))}
          </select>
        </div>
        <div className="parc-field">
          <label htmlFor="parc-uncertainty">Source / uncertainty state</label>
          <select
            id="parc-uncertainty"
            value={filters.uncertainty}
            onChange={(e) => onFiltersChange({ ...filters, uncertainty: e.target.value })}
          >
            <option value="all">All states</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
            <option value="ambiguous">[AMBIGUOUS]</option>
          </select>
        </div>
      </div>

      <div className="parc-toolbar-row">
        <p className="parc-muted">
          Showing <strong>{filtered.length}</strong> of <strong>{records.length}</strong> entries.
          Reference date: <code>{CATALOGUE_META.referenceDate}</code>.
        </p>
        <div className="parc-btn-group">
          <button
            type="button"
            className="parc-btn parc-btn--secondary"
            onClick={() =>
              onFiltersChange({ query: '', tier: 'all', disclosureClass: 'all', stage: 'all', uncertainty: 'all' })
            }
          >
            Clear Filters
          </button>
          <button type="button" className="parc-btn parc-btn--secondary" onClick={handleExportAll}>
            Export Redacted JSON
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="parc-empty-box" role="status">
          <h3>No matching catalogue entries</h3>
          <p>Try clearing filters or broadening your search query. Nothing leaves your browser.</p>
        </div>
      ) : (
        <div className="parc-card-grid">
          {filtered.map((record) => {
            const cfg = configs[record.jurisdictionTier];
            const uncertainty = deriveRecordUncertainty(record, cfg, CATALOGUE_META.referenceDate);
            const stageMeta = WORKFLOW_STAGE_META[record.stage];
            const classMeta = DISCLOSURE_CLASS_META[record.disclosureClass];
            const isSelected = record.id === selectedRecordId;
            return (
              <article
                key={record.id}
                className={`parc-record-card${isSelected ? ' parc-record-card--selected' : ''}`}
              >
                <div className="parc-badge-row">
                  <StatusBadge label={`[${stageMeta.code}]`} tone={stageMeta.tone} />
                  <StatusBadge label={classMeta.badge} tone="accent" />
                  <StatusBadge
                    label={uncertainty.primaryBadge}
                    tone={uncertaintyTone(uncertainty.state)}
                  />
                  {uncertainty.hasOpenAmbiguity && <StatusBadge label="[AMBIGUOUS]" tone="warning" />}
                  {uncertainty.hasDemoSource && <StatusBadge label="[DEMO]" tone="info" />}
                </div>
                <h3>{record.title}</h3>
                <p className="parc-record-card__id">
                  <code>{record.id}</code> · v{record.version} · {cfg?.label || record.jurisdictionTier}
                </p>
                <p>{record.summary}</p>
                <p className="parc-record-card__authority">
                  <strong>Holding Authority:</strong> {record.authority.holdingAuthority}
                </p>
                <div className="parc-btn-group">
                  <button
                    type="button"
                    className="parc-btn parc-btn--primary"
                    onClick={() => {
                      onSelectRecord(record.id);
                      onOpenWorkbench();
                    }}
                  >
                    Inspect Authority &amp; Review
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function RecordDetailAndGovernancePanel({
  record,
  configs,
  activeRole,
  onApproveGate,
  onTransition,
  onRaiseAmbiguity,
  onResolveAmbiguity,
  statusFeedback,
}) {
  const [gateNote, setGateNote] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [allowCaveatPub, setAllowCaveatPub] = useState(false);
  const [ambiguityType, setAmbiguityType] = useState(AMBIGUITY_TYPES.CONFLICTING_CIRCULAR);
  const [ambiguitySummary, setAmbiguitySummary] = useState('');
  const [resolutionText, setResolutionText] = useState('');
  const [caveatText, setCaveatText] = useState('');
  const [purposeSummary, setPurposeSummary] = useState('');
  const [recordPeriod, setRecordPeriod] = useState('');
  const [formatPref, setFormatPref] = useState('digital_copy');
  const [prepDraftResult, setPrepDraftResult] = useState(null);
  const [prepDraftError, setPrepDraftError] = useState('');

  if (!record) {
    return (
      <div className="parc-empty-box" role="status">
        <h3>No catalogue record selected</h3>
        <p>Select a record from the Disclosure Catalogue tab to inspect authority relationships and governance gates.</p>
      </div>
    );
  }

  const cfg = configs[record.jurisdictionTier];
  const roleDef = ROLE_DEFINITIONS[activeRole];
  const uncertainty = deriveRecordUncertainty(record, cfg, CATALOGUE_META.referenceDate);
  const readiness = evaluateRecordReadiness(record, cfg, CATALOGUE_META.referenceDate);
  const sodCheck = evaluateSeparationOfDuties(record, activeRole, roleDef.handle);
  const transitions = getAvailableTransitions(record, activeRole);
  const checklist = buildRequestPrepChecklist(record, cfg);
  const privacyWarnings = inspectPrivacyRisks(purposeSummary);

  const handleBuildPrepDraft = (e) => {
    e.preventDefault();
    const res = buildRedactedRequestDraft(
      record,
      { purposeSummary, recordPeriod, formatPreference: formatPref },
      cfg,
    );
    if (!res.ok) {
      setPrepDraftError(res.error);
      setPrepDraftResult(null);
    } else {
      setPrepDraftError('');
      setPrepDraftResult(res.draft);
    }
  };

  return (
    <section className="parc-section" aria-label="Authority Relationships and Review Workbench">
      <div className="parc-detail-header">
        <div className="parc-badge-row">
          <StatusBadge
            label={`[${WORKFLOW_STAGE_META[record.stage].code}]`}
            tone={WORKFLOW_STAGE_META[record.stage].tone}
          />
          {uncertainty.badges.map((badge) => (
            <StatusBadge key={badge} label={badge} tone={uncertaintyTone(uncertainty.state)} />
          ))}
          <StatusBadge label={DISCLOSURE_CLASS_META[record.disclosureClass].shortLabel} tone="accent" />
        </div>
        <h2>{record.title}</h2>
        <p className="parc-muted">
          <code>{record.id}</code> · Version <strong>v{record.version}</strong> · Author:{' '}
          <code>{record.authorHandle}</code> · Steward: <code>{record.ownerHandle}</code>
        </p>
        <p>{record.summary}</p>
        {record.approvedCaveat && (
          <div className="parc-inline-alert parc-inline-alert--warning" role="note">
            <strong>Disclosed Caveat:</strong> {record.approvedCaveat}
          </div>
        )}
        {statusFeedback && (
          <div
            className={`parc-inline-alert parc-inline-alert--${statusFeedback.ok ? 'success' : 'danger'}`}
            role={statusFeedback.ok ? 'status' : 'alert'}
          >
            {statusFeedback.message}
          </div>
        )}
      </div>

      <div className="parc-two-col">
        <div className="parc-panel">
          <h3>Authority Relationship Chain</h3>
          <ol className="parc-authority-chain">
            <li>
              <span className="parc-step-tag">1. Holding Authority</span>
              <strong>{record.authority.holdingAuthority}</strong>
            </li>
            <li>
              <span className="parc-step-tag">2. Nodal PIO / Records Desk</span>
              <strong>{record.authority.nodalOffice}</strong>
            </li>
            <li>
              <span className="parc-step-tag">3. First Appellate Authority</span>
              <strong>{record.authority.firstAppellateAuthority}</strong>
            </li>
            <li>
              <span className="parc-step-tag">4. Oversight Commission / Archive</span>
              <strong>{record.authority.oversightCommission}</strong>
            </li>
          </ol>
          <p className="parc-muted">
            <strong>Retention note:</strong> {record.retentionNote}
          </p>
          <p className="parc-muted">
            <strong>Exemption boundary:</strong> {record.exemptionNote}
          </p>
          <p className="parc-muted">
            <strong>Offline fallback ({cfg?.label}):</strong> {cfg?.offlineChannelNote}
          </p>
        </div>

        <div className="parc-panel">
          <h3>Informational Guidance vs. Official Decision</h3>
          <table className="parc-table">
            <thead>
              <tr>
                <th scope="col">Aspect</th>
                <th scope="col">This Catalogue (Guidance)</th>
                <th scope="col">Official Authority Action</th>
              </tr>
            </thead>
            <tbody>
              {GUIDANCE_VS_DECISION_MATRIX.map((row) => (
                <tr key={row.dimension}>
                  <th scope="row">{row.dimension}</th>
                  <td>{row.informational}</td>
                  <td>{row.official}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="parc-panel">
        <h3>Official Sources &amp; Provenance Metadata</h3>
        <div className="parc-source-grid">
          {uncertainty.evaluatedSources.map((src) => (
            <ProvenanceCard key={src.id} source={src} evaluation={src.evaluation} />
          ))}
        </div>
      </div>

      <div className="parc-panel">
        <h3>
          Governance Gates &amp; Separation of Duties (Active: {roleDef.label} ·{' '}
          <code>{roleDef.handle}</code>)
        </h3>
        {!sodCheck.allowed && (
          <div className="parc-inline-alert parc-inline-alert--warning" role="alert">
            {sodCheck.reason}
          </div>
        )}
        <div className="parc-field">
          <label htmlFor="parc-gate-note">Review / transition note (plain text, no credentials or PII)</label>
          <input
            id="parc-gate-note"
            type="text"
            placeholder="Optional short verification rationale..."
            value={gateNote}
            onChange={(e) => setGateNote(e.target.value)}
          />
        </div>
        <div className="parc-gates-grid">
          {Object.values(REVIEW_GATES).map((gateId) => {
            const meta = GATE_META[gateId];
            const state = record.gateApprovals?.[gateId];
            const canApprove =
              (roleDef.canApproveGates.includes(gateId) || activeRole === ROLES.CATALOGUE_PUBLISHER) &&
              sodCheck.allowed;
            return (
              <div key={gateId} className="parc-gate-card">
                <div className="parc-badge-row">
                  <StatusBadge
                    label={state?.approved ? '[APPROVED]' : '[PENDING]'}
                    tone={state?.approved ? 'success' : 'neutral'}
                  />
                </div>
                <strong>{meta.label}</strong>
                {state?.approved ? (
                  <p className="parc-muted">
                    By <code>{state.byHandle}</code> on {state.at}: {state.note}
                  </p>
                ) : (
                  <p className="parc-muted">Required role: {ROLE_DEFINITIONS[meta.requiredRole].label}</p>
                )}
                {!state?.approved && (
                  <button
                    type="button"
                    className="parc-btn parc-btn--secondary"
                    disabled={!canApprove}
                    onClick={() => {
                      onApproveGate(record.id, gateId, gateNote);
                      setGateNote('');
                    }}
                  >
                    Approve Gate
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="parc-readiness-box">
          <h4>Stage Transitions &amp; Publication Readiness</h4>
          {readiness.blockers.length > 0 && (
            <ul className="parc-blocker-list">
              {readiness.blockers.map((blocker) => (
                <li key={blocker}>[BLOCKED] {blocker}</li>
              ))}
            </ul>
          )}
          {readiness.warnings.length > 0 && (
            <ul className="parc-warning-list">
              {readiness.warnings.map((w) => (
                <li key={w}>[WARNING] {w}</li>
              ))}
            </ul>
          )}
          <div className="parc-field">
            <label htmlFor="parc-transition-note">Transition audit note</label>
            <input
              id="parc-transition-note"
              type="text"
              placeholder="Reason for stage change..."
              value={transitionNote}
              onChange={(e) => setTransitionNote(e.target.value)}
            />
          </div>
          {readiness.canPublishWithCaveat && activeRole === ROLES.CATALOGUE_PUBLISHER && (
            <label className="parc-checkbox">
              <input
                type="checkbox"
                checked={allowCaveatPub}
                onChange={(e) => setAllowCaveatPub(e.target.checked)}
              />
              Publish with visible public caveat notice
            </label>
          )}
          <div className="parc-btn-group">
            {transitions.length === 0 ? (
              <p className="parc-muted">No stage transitions permitted for {roleDef.label} from this stage.</p>
            ) : (
              transitions.map((t) => (
                <button
                  key={t.to}
                  type="button"
                  className="parc-btn parc-btn--primary"
                  onClick={() => {
                    onTransition(record.id, t.to, transitionNote, allowCaveatPub);
                    setTransitionNote('');
                  }}
                >
                  {t.label}
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="parc-two-col">
        <div className="parc-panel">
          <h3>Ambiguity Handling Workbench</h3>
          {(record.ambiguities || []).length === 0 ? (
            <p className="parc-muted">No ambiguity items logged on this entry.</p>
          ) : (
            <ul className="parc-ambiguity-list">
              {record.ambiguities.map((item) => (
                <li key={item.id} className="parc-ambiguity-item">
                  <div className="parc-badge-row">
                    <StatusBadge
                      label={item.status === 'open' ? '[OPEN_AMBIGUITY]' : '[RESOLVED]'}
                      tone={item.status === 'open' ? 'warning' : 'success'}
                    />
                    <code>{item.id}</code>
                  </div>
                  <strong>{AMBIGUITY_TYPE_LABELS[item.type] || item.type}</strong>
                  <p>{item.summary}</p>
                  <p className="parc-muted">
                    Raised by <code>{item.raisedByHandle}</code> on {item.raisedAt}
                  </p>
                  {item.status === 'resolved' ? (
                    <p className="parc-muted">
                      <strong>Resolution ({item.resolvedByHandle}, {item.resolvedAt}):</strong>{' '}
                      {item.resolution}
                    </p>
                  ) : (
                    roleDef.canResolveAmbiguity && (
                      <div className="parc-stack">
                        <label htmlFor={`res-${item.id}`}>Resolution rationale (min 12 chars)</label>
                        <input
                          id={`res-${item.id}`}
                          type="text"
                          value={resolutionText}
                          onChange={(e) => setResolutionText(e.target.value)}
                          placeholder="Document how conflict/uncertainty was resolved..."
                        />
                        <label htmlFor={`cav-${item.id}`}>Optional public caveat notice</label>
                        <input
                          id={`cav-${item.id}`}
                          type="text"
                          value={caveatText}
                          onChange={(e) => setCaveatText(e.target.value)}
                          placeholder="Caveat displayed to citizens if needed..."
                        />
                        <button
                          type="button"
                          className="parc-btn parc-btn--secondary"
                          onClick={() => {
                            onResolveAmbiguity(record.id, item.id, resolutionText, caveatText);
                            setResolutionText('');
                            setCaveatText('');
                          }}
                        >
                          Resolve Ambiguity Item
                        </button>
                      </div>
                    )
                  )}
                </li>
              ))}
            </ul>
          )}

          <form
            className="parc-stack"
            onSubmit={(e) => {
              e.preventDefault();
              onRaiseAmbiguity(record.id, ambiguityType, ambiguitySummary);
              setAmbiguitySummary('');
            }}
          >
            <h4>Raise Ambiguity Hold</h4>
            <label htmlFor="parc-amb-type">Ambiguity type</label>
            <select
              id="parc-amb-type"
              value={ambiguityType}
              onChange={(e) => setAmbiguityType(e.target.value)}
            >
              {Object.entries(AMBIGUITY_TYPE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <label htmlFor="parc-amb-summary">Describe the conflict or uncertainty (no PII/credentials)</label>
            <textarea
              id="parc-amb-summary"
              rows={2}
              value={ambiguitySummary}
              onChange={(e) => setAmbiguitySummary(e.target.value)}
              placeholder="Explain what source conflicts, is missing, or needs exemption review..."
            />
            <button type="submit" className="parc-btn parc-btn--secondary">
              Place on Ambiguity Hold
            </button>
          </form>
        </div>

        <div className="parc-panel">
          <h3>Non-Binding Request Preparation Aid</h3>
          <p className="parc-muted">
            Checklist &amp; local redacted draft only — <strong>never submitted</strong> to any authority.
          </p>
          <ul className="parc-checklist">
            {checklist.map((item) => (
              <li key={item.id}>
                <code>{item.id}</code> — {item.label}
              </li>
            ))}
          </ul>
          <form className="parc-stack" onSubmit={handleBuildPrepDraft}>
            <label htmlFor="parc-prep-period">Record period / year range (optional)</label>
            <input
              id="parc-prep-period"
              type="text"
              placeholder="e.g., 2024–2026"
              value={recordPeriod}
              onChange={(e) => setRecordPeriod(e.target.value)}
            />
            <label htmlFor="parc-prep-format">Preferred access format</label>
            <select
              id="parc-prep-format"
              value={formatPref}
              onChange={(e) => setFormatPref(e.target.value)}
            >
              <option value="digital_copy">Digital / soft copy (if held electronically)</option>
              <option value="certified_hard_copy">Certified / hard copy</option>
              <option value="inspection">Inspection of registers/files</option>
            </select>
            <label htmlFor="parc-prep-summary">Describe the public record needed (do not enter Aadhaar, PAN, OTP, or personal names)</label>
            <textarea
              id="parc-prep-summary"
              rows={3}
              value={purposeSummary}
              onChange={(e) => setPurposeSummary(e.target.value)}
              placeholder="Example: Copies of ward-level road repair completion register summaries..."
            />
            {!privacyWarnings.clean && (
              <ul className="parc-warning-list" role="alert">
                {privacyWarnings.findings.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
            {prepDraftError && (
              <p className="parc-inline-alert parc-inline-alert--danger" role="alert">
                {prepDraftError}
              </p>
            )}
            <button type="submit" className="parc-btn parc-btn--primary">
              Build Local Redacted Draft
            </button>
          </form>
          {prepDraftResult && (
            <div className="parc-draft-preview" role="region" aria-label="Generated redacted draft">
              <pre>{exportRequestDraftAsText(prepDraftResult)}</pre>
              <button
                type="button"
                className="parc-btn parc-btn--secondary"
                onClick={() =>
                  triggerDownload(
                    `${record.id.toLowerCase()}-redacted-draft.txt`,
                    exportRequestDraftAsText(prepDraftResult),
                    'text/plain',
                  )
                }
              >
                Download .txt Draft
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function VersionHistoryPanel({ record, activeRole, onRollback }) {
  if (!record) {
    return (
      <div className="parc-empty-box" role="status">
        <h3>Select a record to inspect version history</h3>
      </div>
    );
  }
  const history = record.versionHistory || [];
  const isPublisher = activeRole === ROLES.CATALOGUE_PUBLISHER;

  return (
    <section className="parc-section" aria-label="Immutable Version History and Audit Trail">
      <div className="parc-toolbar-row">
        <div>
          <h2>Version History: {record.title}</h2>
          <p className="parc-muted">
            <code>{record.id}</code> · {history.length} immutable audit entry(ies). Rollbacks open a new draft version non-destructively.
          </p>
        </div>
        <button
          type="button"
          className="parc-btn parc-btn--secondary"
          onClick={() =>
            triggerDownload(
              `${record.id.toLowerCase()}-audit-log.csv`,
              exportAuditLogAsCsv(record),
              'text/csv',
            )
          }
        >
          Export Safe CSV Audit Log
        </button>
      </div>

      <ol className="parc-timeline">
        {history.map((entry, idx) => {
          const prev = idx > 0 ? history[idx - 1] : null;
          const diff = prev ? buildVersionDiff(prev.snapshot, entry.snapshot) : [];
          return (
            <li key={`${entry.version}-${entry.at}-${idx}`} className="parc-timeline__item">
              <div className="parc-badge-row">
                <StatusBadge label={`v${entry.version}`} tone="accent" />
                <StatusBadge
                  label={`[${WORKFLOW_STAGE_META[entry.stage]?.code || entry.stage}]`}
                  tone={WORKFLOW_STAGE_META[entry.stage]?.tone || 'neutral'}
                />
                <span className="parc-muted">
                  {entry.at} · Role handle <code>{entry.byHandle}</code>
                </span>
              </div>
              <p>{entry.summary}</p>
              {diff.length > 0 && (
                <ul className="parc-diff-list" aria-label={`Field changes in version ${entry.version}`}>
                  {diff.map((change) => (
                    <li key={change.field}>
                      <code>{change.field}</code>: <del>{String(change.before)}</del> →{' '}
                      <ins>{String(change.after)}</ins>
                    </li>
                  ))}
                </ul>
              )}
              {isPublisher && entry.version < record.version && (
                <button
                  type="button"
                  className="parc-btn parc-btn--secondary"
                  onClick={() => onRollback(record.id, entry.version)}
                >
                  Open Non-Destructive Rollback Draft from v{entry.version}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function JurisdictionAndRolesPanel({
  configs,
  activeRole,
  onUpdateConfig,
  onResetConfigs,
  configFeedback,
}) {
  const [editingTier, setEditingTier] = useState(JURISDICTION_TIER_LIST[0]);
  const current = configs[editingTier];
  const [freshnessDays, setFreshnessDays] = useState(String(current?.maxFreshnessDays || 180));
  const [responseDays, setResponseDays] = useState(String(current?.referenceResponseDays || 30));
  const [oversightBody, setOversightBody] = useState(current?.oversightBody || '');
  const [offlineNote, setOfflineNote] = useState(current?.offlineChannelNote || '');

  const selectTier = (tierId) => {
    setEditingTier(tierId);
    const next = configs[tierId];
    setFreshnessDays(String(next.maxFreshnessDays));
    setResponseDays(String(next.referenceResponseDays));
    setOversightBody(next.oversightBody);
    setOfflineNote(next.offlineChannelNote);
  };

  const canEdit = ROLE_DEFINITIONS[activeRole]?.canEditConfig;

  return (
    <section className="parc-section" aria-label="Jurisdiction Configuration and Role Matrix">
      <div className="parc-panel">
        <div className="parc-toolbar-row">
          <div>
            <h2>Jurisdiction-Specific Configuration</h2>
            <p className="parc-muted">
              Only <strong>Catalogue Publishing Steward</strong> can save policy edits. Non-publisher roles can inspect read-only profiles.
            </p>
          </div>
          {canEdit && (
            <button type="button" className="parc-btn parc-btn--secondary" onClick={onResetConfigs}>
              Reset Default Policies
            </button>
          )}
        </div>

        {configFeedback && (
          <div
            className={`parc-inline-alert parc-inline-alert--${configFeedback.ok ? 'success' : 'danger'}`}
            role={configFeedback.ok ? 'status' : 'alert'}
          >
            {configFeedback.message}
          </div>
        )}

        <div className="parc-card-grid">
          {JURISDICTION_TIER_LIST.map((tierId) => {
            const cfg = configs[tierId];
            return (
              <article
                key={tierId}
                className={`parc-record-card${editingTier === tierId ? ' parc-record-card--selected' : ''}`}
              >
                <div className="parc-badge-row">
                  <StatusBadge label={tierId.toUpperCase()} tone="accent" />
                  <StatusBadge label={`${cfg.maxFreshnessDays}d freshness`} tone="neutral" />
                </div>
                <h3>{cfg.label}</h3>
                <p className="parc-muted">{cfg.geography}</p>
                <p><strong>Statute note:</strong> {cfg.statuteNote}</p>
                <p><strong>Oversight:</strong> {cfg.oversightBody}</p>
                <p className="parc-muted"><strong>Variation notice:</strong> {cfg.variationWarning}</p>
                <button
                  type="button"
                  className="parc-btn parc-btn--secondary"
                  onClick={() => selectTier(tierId)}
                >
                  Select Profile
                </button>
              </article>
            );
          })}
        </div>

        <form
          className="parc-config-form"
          onSubmit={(e) => {
            e.preventDefault();
            onUpdateConfig(editingTier, {
              maxFreshnessDays: Number(freshnessDays),
              referenceResponseDays: Number(responseDays),
              oversightBody,
              offlineChannelNote: offlineNote,
            });
          }}
        >
          <h3>Edit Selected Profile: {current?.label}</h3>
          <div className="parc-filter-bar">
            <div className="parc-field">
              <label htmlFor="cfg-freshness">Max freshness window (30–365 days)</label>
              <input
                id="cfg-freshness"
                type="number"
                min={30}
                max={365}
                disabled={!canEdit}
                value={freshnessDays}
                onChange={(e) => setFreshnessDays(e.target.value)}
              />
            </div>
            <div className="parc-field">
              <label htmlFor="cfg-response">Non-binding response reference (1–90 days)</label>
              <input
                id="cfg-response"
                type="number"
                min={1}
                max={90}
                disabled={!canEdit}
                value={responseDays}
                onChange={(e) => setResponseDays(e.target.value)}
              />
            </div>
            <div className="parc-field">
              <label htmlFor="cfg-oversight">Oversight commission / archive body</label>
              <input
                id="cfg-oversight"
                type="text"
                disabled={!canEdit}
                value={oversightBody}
                onChange={(e) => setOversightBody(e.target.value)}
              />
            </div>
          </div>
          <div className="parc-field">
            <label htmlFor="cfg-offline">Offline fallback channel note</label>
            <textarea
              id="cfg-offline"
              rows={2}
              disabled={!canEdit}
              value={offlineNote}
              onChange={(e) => setOfflineNote(e.target.value)}
            />
          </div>
          <button type="submit" className="parc-btn parc-btn--primary" disabled={!canEdit}>
            Save Jurisdiction Policy
          </button>
        </form>
      </div>

      <div className="parc-panel">
        <h3>Roles &amp; Separation-of-Duties Matrix (Masked Role Handles Only)</h3>
        <table className="parc-table">
          <thead>
            <tr>
              <th scope="col">Role</th>
              <th scope="col">Handle</th>
              <th scope="col">Level</th>
              <th scope="col">Responsibilities &amp; Limits</th>
            </tr>
          </thead>
          <tbody>
            {ROLE_LIST.map((role) => (
              <tr key={role.id}>
                <th scope="row">{role.label}</th>
                <td><code>{role.handle}</code></td>
                <td>L{role.level}</td>
                <td>{role.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="parc-two-col">
        <div className="parc-panel">
          <h3>Authority Hierarchy Model</h3>
          <ul className="parc-simple-list">
            {AUTHORITY_RELATIONSHIP_MODEL.map((item) => (
              <li key={item.layer}>
                <strong>{item.layer}:</strong> {item.description} <em>({item.exampleRole})</em>
              </li>
            ))}
          </ul>
        </div>
        <div className="parc-panel">
          <h3>Related Civic Help Setu Workflows</h3>
          <ul className="parc-simple-list">
            {RELATED_CIVIC_ROUTES.map((route) => (
              <li key={route.path}>
                <Link to={route.path}>{route.title}</Link> — {route.reason}
              </li>
            ))}
          </ul>
          <p className="parc-muted">
            Free legal assistance reference:{' '}
            <a href={LEGAL_AID_REFERENCE_URL} target="_blank" rel="noopener noreferrer">
              National Legal Services Authority (NALSA)
            </a>
          </p>
        </div>
      </div>
    </section>
  );
}

export function NewEntryAndCorrectionPanel({ onCreateDraft, draftFeedback, records }) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [jurisdictionTier, setJurisdictionTier] = useState(JURISDICTION_TIER_LIST[0]);
  const [disclosureClass, setDisclosureClass] = useState(DISCLOSURE_CLASSES.PROACTIVE_SECTION_4);
  const [holdingAuthority, setHoldingAuthority] = useState('');
  const [nodalOffice, setNodalOffice] = useState('');
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceDate, setSourceDate] = useState(CATALOGUE_META.referenceDate);
  const [ruleVersion, setRuleVersion] = useState('');
  const [dataKind, setDataKind] = useState('official_reference');

  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0]);
  const [geography, setGeography] = useState('');
  const [recordId, setRecordId] = useState('general');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrResult, setCorrResult] = useState(null);
  const [corrError, setCorrError] = useState('');

  const handleDraftSubmit = (e) => {
    e.preventDefault();
    onCreateDraft({
      title,
      summary,
      jurisdictionTier,
      disclosureClass,
      holdingAuthority,
      nodalOffice,
      sourceTitle,
      sourceUrl,
      sourceDate,
      ruleVersion,
      dataKind,
    });
  };

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    const res = buildCorrectionReportDraft({
      issueType,
      geography,
      recordId,
      officialUrl: corrUrl,
      summary: corrSummary,
    });
    if (!res.ok) {
      setCorrError(res.error);
      setCorrResult(null);
    } else {
      setCorrError('');
      setCorrResult(res.report);
    }
  };

  return (
    <section className="parc-section" aria-label="Add Draft Entry and Correction Reports">
      <div className="parc-two-col">
        <div className="parc-panel">
          <h2>Add Candidate Catalogue Entry</h2>
          <p className="parc-muted">
            Local draft only. Official source URL must be HTTPS <code>.gov.in</code> or <code>.nic.in</code>.
            No file uploads, credentials, or personal data are accepted.
          </p>
          {draftFeedback && (
            <div
              className={`parc-inline-alert parc-inline-alert--${draftFeedback.ok ? 'success' : 'danger'}`}
              role={draftFeedback.ok ? 'status' : 'alert'}
            >
              {draftFeedback.message}
            </div>
          )}
          <form className="parc-stack" onSubmit={handleDraftSubmit}>
            <label htmlFor="draft-title">Entry title</label>
            <input id="draft-title" type="text" required value={title} onChange={(e) => setTitle(e.target.value)} />
            <label htmlFor="draft-summary">Plain-language summary</label>
            <textarea id="draft-summary" rows={2} required value={summary} onChange={(e) => setSummary(e.target.value)} />
            <div className="parc-filter-bar">
              <div className="parc-field">
                <label htmlFor="draft-tier">Jurisdiction tier</label>
                <select id="draft-tier" value={jurisdictionTier} onChange={(e) => setJurisdictionTier(e.target.value)}>
                  {JURISDICTION_TIER_LIST.map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="parc-field">
                <label htmlFor="draft-class">Disclosure class</label>
                <select id="draft-class" value={disclosureClass} onChange={(e) => setDisclosureClass(e.target.value)}>
                  {Object.values(DISCLOSURE_CLASSES).map((c) => (
                    <option key={c} value={c}>{DISCLOSURE_CLASS_META[c].shortLabel}</option>
                  ))}
                </select>
              </div>
            </div>
            <label htmlFor="draft-authority">Holding public authority</label>
            <input id="draft-authority" type="text" required value={holdingAuthority} onChange={(e) => setHoldingAuthority(e.target.value)} />
            <label htmlFor="draft-nodal">Nodal PIO / records office role title</label>
            <input id="draft-nodal" type="text" value={nodalOffice} onChange={(e) => setNodalOffice(e.target.value)} placeholder="Designated PIO Desk" />
            <label htmlFor="draft-src-title">Official source title</label>
            <input id="draft-src-title" type="text" value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} />
            <label htmlFor="draft-src-url">Official HTTPS URL (.gov.in / .nic.in)</label>
            <input id="draft-src-url" type="url" required placeholder="https://cic.gov.in/" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />
            <div className="parc-filter-bar">
              <div className="parc-field">
                <label htmlFor="draft-src-date">Source date (YYYY-MM-DD)</label>
                <input id="draft-src-date" type="date" value={sourceDate} onChange={(e) => setSourceDate(e.target.value)} />
              </div>
              <div className="parc-field">
                <label htmlFor="draft-rule-ver">Rule version</label>
                <input id="draft-rule-ver" type="text" placeholder="e.g., RTI-Act-2005" value={ruleVersion} onChange={(e) => setRuleVersion(e.target.value)} />
              </div>
              <div className="parc-field">
                <label htmlFor="draft-kind">Data kind</label>
                <select id="draft-kind" value={dataKind} onChange={(e) => setDataKind(e.target.value)}>
                  <option value="official_reference">Official reference</option>
                  <option value="illustrative_demo">Illustrative demo</option>
                </select>
              </div>
            </div>
            <button type="submit" className="parc-btn parc-btn--primary">Create Draft Catalogue Entry</button>
          </form>
        </div>

        <div className="parc-panel">
          <h2>Report Source Correction (Local Unsent Draft)</h2>
          <p className="parc-muted">
            Generates a sanitized JSON report draft locally so maintainers can review outdated URLs, rule changes, or ambiguity issues.
          </p>
          <form className="parc-stack" onSubmit={handleCorrectionSubmit}>
            <label htmlFor="corr-type">Issue type</label>
            <select id="corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>
              ))}
            </select>
            <label htmlFor="corr-rec">Related catalogue record</label>
            <select id="corr-rec" value={recordId} onChange={(e) => setRecordId(e.target.value)}>
              <option value="general">General catalogue</option>
              {records.map((r) => (
                <option key={r.id} value={r.id}>{r.id} — {r.title}</option>
              ))}
            </select>
            <label htmlFor="corr-geo">Geography / Jurisdiction</label>
            <input id="corr-geo" type="text" value={geography} onChange={(e) => setGeography(e.target.value)} placeholder="e.g., Maharashtra / Central" />
            <label htmlFor="corr-url">Optional official HTTPS URL (.gov.in / .nic.in)</label>
            <input id="corr-url" type="url" value={corrUrl} onChange={(e) => setCorrUrl(e.target.value)} placeholder="https://rtionline.gov.in/" />
            <label htmlFor="corr-summary">Summary (min 15 chars, no PII)</label>
            <textarea id="corr-summary" rows={3} value={corrSummary} onChange={(e) => setCorrSummary(e.target.value)} placeholder="Describe the outdated link, circular change, or ambiguity..." />
            {corrError && (
              <p className="parc-inline-alert parc-inline-alert--danger" role="alert">{corrError}</p>
            )}
            <button type="submit" className="parc-btn parc-btn--secondary">Generate Unsent Correction Draft</button>
          </form>
          {corrResult && (
            <div className="parc-draft-preview" role="region" aria-label="Correction report draft">
              <pre>{JSON.stringify(corrResult, null, 2)}</pre>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="parc-section" aria-label="Plain-language Civic Glossary">
      <h2>Plain-Language Glossary</h2>
      <div className="parc-card-grid">
        {GLOSSARY_ITEMS.map((item) => (
          <article key={item.term} className="parc-record-card">
            <h3>{item.term}</h3>
            <p>{item.definition}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
