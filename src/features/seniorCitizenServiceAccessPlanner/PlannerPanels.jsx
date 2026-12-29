/**
 * @file PlannerPanels.jsx
 * @description Accessible responsive tab panels for the Senior Citizen Service
 * Access Coordination and Escalation Planner (#7502).
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_STATUSES,
  GOVERNANCE_ROLES,
  JURISDICTION_TIERS,
  JURISDICTION_TIER_LABELS,
  POLICY_BOUNDS,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  SERVICE_DOMAINS,
  SERVICE_DOMAIN_LABELS,
  UNCERTAINTY_LABELS,
  UNCERTAINTY_STATES,
  WORKFLOW_STAGE_LABELS,
  WORKFLOW_STAGE_ORDER,
  getAllowedTransitionsForStage,
} from './schema.js';
import {
  RACI_MATRIX,
  RELATED_SENIOR_GUIDES,
  STATUTORY_AUTHORITIES,
} from './catalog.js';
import {
  buildJsonExport,
  buildPlainTextChecklist,
  checkSeparationOfDuties,
  computeEscalationTimeline,
  deriveRecordUncertainty,
  diffRecordVersions,
  evaluatePublishReadiness,
  exportAuditLogAsCsv,
  filterRecords,
} from './engine.js';
import { validateIntakePrivacy } from './privacy.js';

function UncertaintyBadge({ state }) {
  return (
    <span className={`sc-badge sc-badge--uncertainty-${state}`}>
      {UNCERTAINTY_LABELS[state] || state}
    </span>
  );
}

function StageBadge({ stage }) {
  return (
    <span className={`sc-badge sc-badge--stage-${stage}`}>
      {WORKFLOW_STAGE_LABELS[stage] || stage}
    </span>
  );
}

export function ServiceQueuePanel({
  store,
  selectedRecordId,
  onSelectRecord,
  asOfDate,
}) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [domainFilter, setDomainFilter] = useState('all');
  const [uncertaintyFilter, setUncertaintyFilter] = useState('all');
  const [timelineStart, setTimelineStart] = useState(asOfDate);

  const filtered = useMemo(
    () =>
      filterRecords(
        store.records,
        store.policies,
        {
          query,
          stage: stageFilter,
          tier: tierFilter,
          domain: domainFilter,
          uncertainty: uncertaintyFilter,
        },
        asOfDate,
      ),
    [store.records, store.policies, query, stageFilter, tierFilter, domainFilter, uncertaintyFilter, asOfDate],
  );

  const selected =
    store.records.find((r) => r.id === selectedRecordId) || filtered[0] || store.records[0];

  const selectedUncertainty = selected
    ? deriveRecordUncertainty(selected, store.policies[selected.jurisdictionTier], asOfDate)
    : null;
  const timeline = selected
    ? computeEscalationTimeline(selected.escalationSteps, timelineStart)
    : null;

  return (
    <div className="sc-panel" role="tabpanel" id="sc-panel-queue" aria-labelledby="sc-tab-queue">
      <div className="sc-filter-bar" aria-label="Filter service pathways">
        <div className="sc-field">
          <label htmlFor="sc-search">Search pathway or authority</label>
          <input
            id="sc-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. pension, 14567, tribunal..."
          />
        </div>
        <div className="sc-field">
          <label htmlFor="sc-filter-stage">Workflow Stage</label>
          <select id="sc-filter-stage" value={stageFilter} onChange={(e) => setStageFilter(e.target.value)}>
            <option value="all">All stages</option>
            {WORKFLOW_STAGE_ORDER.map((stage) => (
              <option key={stage} value={stage}>
                {WORKFLOW_STAGE_LABELS[stage]}
              </option>
            ))}
          </select>
        </div>
        <div className="sc-field">
          <label htmlFor="sc-filter-tier">Jurisdiction Tier</label>
          <select id="sc-filter-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All tiers</option>
            {Object.values(JURISDICTION_TIERS).map((tier) => (
              <option key={tier} value={tier}>
                {JURISDICTION_TIER_LABELS[tier]}
              </option>
            ))}
          </select>
        </div>
        <div className="sc-field">
          <label htmlFor="sc-filter-domain">Service Domain</label>
          <select id="sc-filter-domain" value={domainFilter} onChange={(e) => setDomainFilter(e.target.value)}>
            <option value="all">All domains</option>
            {Object.values(SERVICE_DOMAINS).map((domain) => (
              <option key={domain} value={domain}>
                {SERVICE_DOMAIN_LABELS[domain]}
              </option>
            ))}
          </select>
        </div>
        <div className="sc-field">
          <label htmlFor="sc-filter-uncertainty">Source Uncertainty</label>
          <select
            id="sc-filter-uncertainty"
            value={uncertaintyFilter}
            onChange={(e) => setUncertaintyFilter(e.target.value)}
          >
            <option value="all">All states</option>
            {Object.values(UNCERTAINTY_STATES).map((state) => (
              <option key={state} value={state}>
                {UNCERTAINTY_LABELS[state]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="sc-split-layout">
        <div className="sc-record-list" aria-label="Service coordination records">
          {filtered.length === 0 ? (
            <div className="sc-card sc-empty-inline">
              <p>No coordination pathways match your current filters.</p>
              <button
                type="button"
                className="sc-btn sc-btn--secondary"
                onClick={() => {
                  setQuery('');
                  setStageFilter('all');
                  setTierFilter('all');
                  setDomainFilter('all');
                  setUncertaintyFilter('all');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            filtered.map((record) => {
              const unc = deriveRecordUncertainty(
                record,
                store.policies[record.jurisdictionTier],
                asOfDate,
              );
              const isSelected = selected?.id === record.id;
              return (
                <button
                  key={record.id}
                  type="button"
                  className={`sc-record-card${isSelected ? ' sc-record-card--selected' : ''}`}
                  onClick={() => onSelectRecord(record.id)}
                  aria-pressed={isSelected}
                >
                  <div className="sc-record-card__top">
                    <span className="sc-record-id">{record.id}</span>
                    <StageBadge stage={record.stage} />
                  </div>
                  <h3 className="sc-record-card__title">{record.title}</h3>
                  <p className="sc-record-card__meta">
                    {JURISDICTION_TIER_LABELS[record.jurisdictionTier]} · {record.jurisdictionLabel}
                  </p>
                  <div className="sc-record-card__badges">
                    <UncertaintyBadge state={unc.state} />
                    {unc.openBlockingCount > 0 && (
                      <span className="sc-badge sc-badge--danger">
                        {unc.openBlockingCount} Blocking Flag
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {selected && selectedUncertainty && (
          <article className="sc-card sc-detail-pane" aria-label={`Details for ${selected.title}`}>
            <div className="sc-detail-header">
              <div>
                <span className="sc-record-id">{selected.id}</span>
                <h2>{selected.title}</h2>
                <p className="sc-muted">
                  {SERVICE_DOMAIN_LABELS[selected.serviceDomain]} · {selected.officialAuthority}
                </p>
              </div>
              <div className="sc-detail-badges">
                <StageBadge stage={selected.stage} />
                <UncertaintyBadge state={selectedUncertainty.state} />
              </div>
            </div>

            <p>{selected.summary}</p>

            <div className="sc-callout sc-callout--info">
              <strong>Informational Notice:</strong> {selected.informationalDisclaimer}
            </div>

            <div className="sc-callout sc-callout--offline">
              <strong>Phone / Offline Walk-In Fallback:</strong> {selected.offlineFallback}
            </div>

            <section className="sc-subsection">
              <h3>Official Sources, Dates & Uncertainty</h3>
              <ul className="sc-source-list">
                {selected.sources.map((source) => {
                  const evalItem = selectedUncertainty.evaluations.find(
                    (ev) => ev.sourceId === source.id,
                  );
                  return (
                    <li key={source.id} className="sc-source-item">
                      <div className="sc-source-item__top">
                        <a href={source.url} target="_blank" rel="noopener noreferrer">
                          {source.title}
                        </a>
                        {evalItem && <UncertaintyBadge state={evalItem.state} />}
                      </div>
                      <p className="sc-source-dates">
                        Published: <strong>{source.publishedDate || 'Missing'}</strong> · Effective:{' '}
                        <strong>{source.effectiveDate || 'Missing'}</strong> · Verified:{' '}
                        <strong>{source.verifiedDate || 'Missing'}</strong> · Availability:{' '}
                        <strong>{source.availability}</strong>
                      </p>
                      {evalItem?.reason && <p className="sc-muted">{evalItem.reason}</p>}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="sc-subsection">
              <div className="sc-subsection__header">
                <h3>Escalation Ladder (Non-Binding Planning Estimate)</h3>
                <div className="sc-field sc-field--inline">
                  <label htmlFor="sc-timeline-start">Reference start date</label>
                  <input
                    id="sc-timeline-start"
                    type="date"
                    value={timelineStart}
                    onChange={(e) => setTimelineStart(e.target.value)}
                  />
                </div>
              </div>
              <p className="sc-muted">{timeline.disclaimer}</p>
              <ol className="sc-escalation-list">
                {timeline.steps.map((step) => (
                  <li key={step.level} className="sc-escalation-step">
                    <div className="sc-escalation-step__head">
                      <strong>
                        Level {step.level}: {step.authority}
                      </strong>
                      <span className="sc-badge sc-badge--neutral">
                        {step.targetWindowDays !== null
                          ? `~${step.targetWindowDays} day(s)${step.estimatedDate ? ` · est. ${step.estimatedDate}` : ''}`
                          : 'Window TBD'}
                      </span>
                    </div>
                    <p className="sc-muted">
                      Channel: {step.channel}
                      {step.expectedOutput ? ` · Expected output: ${step.expectedOutput}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          </article>
        )}
      </div>
    </div>
  );
}

export function ReviewAmbiguityPanel({
  store,
  selectedRecordId,
  onSelectRecord,
  activeRole,
  actorHandle,
  asOfDate,
  onTransition,
  onRaiseAmbiguity,
  onResolveAmbiguity,
}) {
  const [note, setNote] = useState('');
  const [ambSummary, setAmbSummary] = useState('');
  const [ambSourceNote, setAmbSourceNote] = useState('');
  const [ambSeverity, setAmbSeverity] = useState(AMBIGUITY_SEVERITIES.BLOCKING);
  const [autoHold, setAutoHold] = useState(true);
  const [resNote, setResNote] = useState('');
  const [disclaimerAppend, setDisclaimerAppend] = useState('');

  const record = store.records.find((r) => r.id === selectedRecordId) || store.records[0];
  if (!record) return null;

  const policy = store.policies[record.jurisdictionTier];
  const readiness = evaluatePublishReadiness(record, policy, asOfDate);
  const transitions = getAllowedTransitionsForStage(record.stage);
  const roleDef = ROLE_DEFINITIONS[activeRole];

  return (
    <div className="sc-panel" role="tabpanel" id="sc-panel-review" aria-labelledby="sc-tab-review">
      <div className="sc-card sc-selector-bar">
        <div className="sc-field">
          <label htmlFor="sc-review-record">Select pathway to review</label>
          <select
            id="sc-review-record"
            value={record.id}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {store.records.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} — {item.title} ({WORKFLOW_STAGE_LABELS[item.stage]})
              </option>
            ))}
          </select>
        </div>
        <div>
          <StageBadge stage={record.stage} />{' '}
          <UncertaintyBadge state={readiness.uncertainty.state} />
        </div>
      </div>

      <div className="sc-grid-2">
        <section className="sc-card">
          <h2>Review Gates & Separation of Duties</h2>
          <p className="sc-muted">
            Drafter handle: <strong>{record.drafterHandle}</strong> · Required distinct reviewer
            quorum: <strong>{readiness.distinctReviewerCount}/{policy.minDistinctReviewers}</strong>
          </p>
          <div className="sc-gate-list">
            {REVIEW_GATES.map((gate) => {
              const entry = record.gates[gate.id];
              const sodCheck = checkSeparationOfDuties(record, actorHandle, gate.id);
              return (
                <div key={gate.id} className="sc-gate-item">
                  <div className="sc-gate-item__top">
                    <strong>{gate.label}</strong>
                    <span className={`sc-badge sc-badge--gate-${entry.status}`}>
                      {entry.status.toUpperCase()}
                    </span>
                  </div>
                  <p className="sc-muted">
                    Required role: {ROLE_DEFINITIONS[gate.requiredRole].shortLabel}
                    {entry.reviewerHandle ? ` · Reviewer: ${entry.reviewerHandle} (${entry.reviewedAt})` : ''}
                  </p>
                  {entry.note && <p className="sc-gate-note">{entry.note}</p>}
                  {!sodCheck.allowed && activeRole === gate.requiredRole && (
                    <p className="sc-inline-warning">{sodCheck.reason}</p>
                  )}
                </div>
              );
            })}
          </div>

          {!readiness.ready && (
            <div className="sc-callout sc-callout--warning">
              <strong>Publish blockers ({readiness.blockers.length}):</strong>
              <ul className="sc-compact-list">
                {readiness.blockers.map((blocker) => (
                  <li key={blocker}>{blocker}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="sc-field">
            <label htmlFor="sc-review-note">Review / transition note (no PII or case numbers)</label>
            <textarea
              id="sc-review-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Document source checks or rationale using non-sensitive notes..."
            />
          </div>

          <div className="sc-action-row">
            {transitions.length === 0 ? (
              <p className="sc-muted">No outbound transitions from {WORKFLOW_STAGE_LABELS[record.stage]}.</p>
            ) : (
              transitions.map((transition) => {
                const roleAllowed = transition.allowedRoles.includes(activeRole);
                const sodAllowed = transition.requiredGate
                  ? checkSeparationOfDuties(record, actorHandle, transition.requiredGate).allowed
                  : true;
                const disabled = !roleAllowed || !sodAllowed;
                return (
                  <button
                    key={`${transition.from}-${transition.to}`}
                    type="button"
                    className={`sc-btn ${transition.to === 'published' ? 'sc-btn--primary' : 'sc-btn--secondary'}`}
                    disabled={disabled}
                    onClick={() => {
                      const ok = onTransition({ recordId: record.id, toStage: transition.to, note });
                      if (ok) setNote('');
                    }}
                    title={
                      !roleAllowed
                        ? `Requires role: ${transition.allowedRoles.map((r) => ROLE_DEFINITIONS[r].shortLabel).join(', ')}`
                        : !sodAllowed
                          ? 'Blocked by separation of duties'
                          : transition.label
                    }
                  >
                    {transition.label}
                  </button>
                );
              })
            )}
          </div>
        </section>

        <section className="sc-card">
          <h2>Ambiguity Handling & Holds</h2>
          <p className="sc-muted">
            Flag conflicting state rules, broken .gov.in links, or unclear jurisdiction order.
            Blocking flags can automatically move records to <strong>Ambiguity Hold</strong>.
          </p>

          <form
            className="sc-form"
            onSubmit={(e) => {
              e.preventDefault();
              const ok = onRaiseAmbiguity({
                recordId: record.id,
                severity: ambSeverity,
                summary: ambSummary,
                sourceNote: ambSourceNote,
                autoHold,
              });
              if (ok) {
                setAmbSummary('');
                setAmbSourceNote('');
              }
            }}
          >
            <div className="sc-field">
              <label htmlFor="sc-amb-severity">Severity</label>
              <select
                id="sc-amb-severity"
                value={ambSeverity}
                onChange={(e) => setAmbSeverity(e.target.value)}
              >
                <option value={AMBIGUITY_SEVERITIES.BLOCKING}>Blocking (prevents publish)</option>
                <option value={AMBIGUITY_SEVERITIES.ADVISORY}>Advisory (non-blocking)</option>
              </select>
            </div>
            <div className="sc-field">
              <label htmlFor="sc-amb-summary">Ambiguity summary</label>
              <input
                id="sc-amb-summary"
                type="text"
                value={ambSummary}
                onChange={(e) => setAmbSummary(e.target.value)}
                placeholder="e.g. Conflicting filing window between two state circulars"
              />
            </div>
            <div className="sc-field">
              <label htmlFor="sc-amb-source">Source note (optional, no PII)</label>
              <input
                id="sc-amb-source"
                type="text"
                value={ambSourceNote}
                onChange={(e) => setAmbSourceNote(e.target.value)}
                placeholder="e.g. Compare state rules annex with central overview"
              />
            </div>
            <label className="sc-checkbox">
              <input
                type="checkbox"
                checked={autoHold}
                onChange={(e) => setAutoHold(e.target.checked)}
              />
              Auto-move record to Ambiguity Hold when severity is Blocking
            </label>
            <button
              type="submit"
              className="sc-btn sc-btn--warning"
              disabled={!roleDef.canRaiseAmbiguity}
            >
              Raise Ambiguity Flag
            </button>
          </form>

          <hr className="sc-divider" />

          <h3>Existing Flags ({record.ambiguities.length})</h3>
          {record.ambiguities.length === 0 ? (
            <p className="sc-muted">No ambiguity flags recorded on this pathway.</p>
          ) : (
            <div className="sc-flag-list">
              {record.ambiguities.map((flag) => (
                <div key={flag.id} className="sc-flag-item">
                  <div className="sc-flag-item__top">
                    <strong>{flag.id}</strong>
                    <span className={`sc-badge ${flag.status === AMBIGUITY_STATUSES.OPEN ? 'sc-badge--danger' : 'sc-badge--gate-approved'}`}>
                      {flag.severity.toUpperCase()} · {flag.status}
                    </span>
                  </div>
                  <p>{flag.summary}</p>
                  {flag.sourceNote && <p className="sc-muted">{flag.sourceNote}</p>}
                  <p className="sc-muted">
                    Raised by {flag.raisedBy} on {flag.raisedAt}
                    {flag.resolutionNote ? ` · Resolution: ${flag.resolutionNote}` : ''}
                  </p>
                  {flag.status === AMBIGUITY_STATUSES.OPEN && (
                    <div className="sc-flag-resolve">
                      <input
                        type="text"
                        aria-label={`Resolution rationale for ${flag.id}`}
                        value={resNote}
                        onChange={(e) => setResNote(e.target.value)}
                        placeholder="Resolution rationale (min 6 chars)"
                      />
                      <input
                        type="text"
                        aria-label={`Public disclaimer note for ${flag.id}`}
                        value={disclaimerAppend}
                        onChange={(e) => setDisclaimerAppend(e.target.value)}
                        placeholder="Optional public disclaimer addendum"
                      />
                      <div className="sc-action-row">
                        <button
                          type="button"
                          className="sc-btn sc-btn--secondary"
                          disabled={
                            ![
                              GOVERNANCE_ROLES.SOURCE_VERIFIER,
                              GOVERNANCE_ROLES.ESCALATION_REVIEWER,
                              GOVERNANCE_ROLES.PUBLISHING_APPROVER,
                            ].includes(activeRole)
                          }
                          onClick={() => {
                            const ok = onResolveAmbiguity({
                              recordId: record.id,
                              flagId: flag.id,
                              resolutionType: AMBIGUITY_STATUSES.RESOLVED,
                              resolutionNote: resNote,
                            });
                            if (ok) {
                              setResNote('');
                              setDisclaimerAppend('');
                            }
                          }}
                        >
                          Mark Resolved
                        </button>
                        <button
                          type="button"
                          className="sc-btn sc-btn--primary"
                          disabled={activeRole !== GOVERNANCE_ROLES.PUBLISHING_APPROVER}
                          onClick={() => {
                            const ok = onResolveAmbiguity({
                              recordId: record.id,
                              flagId: flag.id,
                              resolutionType: AMBIGUITY_STATUSES.ACCEPTED_WITH_DISCLAIMER,
                              resolutionNote: resNote,
                              publicDisclaimerAppend: disclaimerAppend,
                            });
                            if (ok) {
                              setResNote('');
                              setDisclaimerAppend('');
                            }
                          }}
                        >
                          Accept w/ Public Disclaimer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export function VersionsAuditPanel({
  store,
  selectedRecordId,
  onSelectRecord,
  activeRole,
  asOfDate,
  onRollbackDraft,
}) {
  const record = store.records.find((r) => r.id === selectedRecordId) || store.records[0];
  const [fromVer, setFromVer] = useState(1);
  const [toVer, setToVer] = useState(() => record?.versions?.at(-1)?.version || 1);
  const [exportFormat, setExportFormat] = useState('json');

  const safeToVer = record?.versions?.some((v) => v.version === Number(toVer))
    ? Number(toVer)
    : record?.versions?.at(-1)?.version || 1;
  const safeFromVer = record?.versions?.some((v) => v.version === Number(fromVer))
    ? Number(fromVer)
    : record?.versions?.[0]?.version || 1;

  const diff = useMemo(
    () => (record ? diffRecordVersions(record, safeFromVer, safeToVer) : { valid: false, changes: [] }),
    [record, safeFromVer, safeToVer],
  );

  const exportPreview = useMemo(() => {
    if (exportFormat === 'csv') return exportAuditLogAsCsv(store.auditLog);
    if (exportFormat === 'txt' && record) {
      return buildPlainTextChecklist(record, store.policies[record.jurisdictionTier], asOfDate);
    }
    return buildJsonExport(store);
  }, [exportFormat, store, record, asOfDate]);

  if (!record) return null;

  return (
    <div className="sc-panel" role="tabpanel" id="sc-panel-versions" aria-labelledby="sc-tab-versions">
      <div className="sc-card sc-selector-bar">
        <div className="sc-field">
          <label htmlFor="sc-version-record">Record version history</label>
          <select
            id="sc-version-record"
            value={record.id}
            onChange={(e) => onSelectRecord(e.target.value)}
          >
            {store.records.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} — {item.title} ({item.versions.length} versions)
              </option>
            ))}
          </select>
        </div>
        <div className="sc-action-row">
          <div className="sc-field sc-field--inline">
            <label htmlFor="sc-ver-from">Compare</label>
            <select id="sc-ver-from" value={safeFromVer} onChange={(e) => setFromVer(Number(e.target.value))}>
              {record.versions.map((v) => (
                <option key={v.version} value={v.version}>
                  v{v.version}
                </option>
              ))}
            </select>
          </div>
          <div className="sc-field sc-field--inline">
            <label htmlFor="sc-ver-to">vs</label>
            <select id="sc-ver-to" value={safeToVer} onChange={(e) => setToVer(Number(e.target.value))}>
              {record.versions.map((v) => (
                <option key={v.version} value={v.version}>
                  v{v.version}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="sc-btn sc-btn--secondary"
            disabled={![GOVERNANCE_ROLES.PUBLISHING_APPROVER, GOVERNANCE_ROLES.CASE_DRAFTER].includes(activeRole)}
            onClick={() => onRollbackDraft({ recordId: record.id, targetVersion: safeFromVer })}
          >
            Create Non-Destructive Rollback Draft from v{safeFromVer}
          </button>
        </div>
      </div>

      <div className="sc-grid-2">
        <section className="sc-card">
          <h2>Field Diff (v{safeFromVer} → v{safeToVer})</h2>
          {diff.changes.length === 0 ? (
            <p className="sc-muted">No field differences between the selected snapshots.</p>
          ) : (
            <div className="sc-diff-list">
              {diff.changes.map((change) => (
                <div key={change.field} className="sc-diff-item">
                  <strong>{change.field}</strong>
                  <p className="sc-diff-before">− {change.before || '(empty)'}</p>
                  <p className="sc-diff-after">+ {change.after || '(empty)'}</p>
                </div>
              ))}
            </div>
          )}

          <h3>Immutable Version Log</h3>
          <ol className="sc-version-list">
            {record.versions.map((ver) => (
              <li key={ver.version}>
                <strong>v{ver.version}</strong> · {ver.updatedAt} · {ver.actorHandle} — {ver.summary}
              </li>
            ))}
          </ol>
        </section>

        <section className="sc-card">
          <div className="sc-subsection__header">
            <h2>Safe Local Export Preview (transmitted: false)</h2>
            <div className="sc-action-row">
              {['json', 'csv', 'txt'].map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  className={`sc-btn ${exportFormat === fmt ? 'sc-btn--primary' : 'sc-btn--secondary'}`}
                  onClick={() => setExportFormat(fmt)}
                >
                  {fmt.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <p className="sc-muted">
            Exports are PII-redacted, CSV formula-neutralized (CWE-1236), and generated strictly in
            your browser memory. Nothing is transmitted to any server.
          </p>
          <pre className="sc-export-preview" aria-label="Export preview">
            {exportPreview}
          </pre>
        </section>
      </div>

      <section className="sc-card">
        <h2>Audit Trail ({store.auditLog.length} events)</h2>
        <div className="sc-table-wrap">
          <table className="sc-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>Actor Handle</th>
                <th>Role</th>
                <th>Record</th>
                <th>Action</th>
                <th>Detail</th>
              </tr>
            </thead>
            <tbody>
              {store.auditLog.slice(0, 25).map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.id}</td>
                  <td>{entry.at}</td>
                  <td>{entry.actorHandle}</td>
                  <td>{entry.role}</td>
                  <td>{entry.recordId}</td>
                  <td>{entry.action}</td>
                  <td>{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export function PolicyRolesPanel({
  store,
  activeRole,
  onUpdatePolicy,
}) {
  const [tier, setTier] = useState(JURISDICTION_TIERS.NATIONAL);
  const currentPolicy = store.policies[tier];
  const [cadence, setCadence] = useState(String(currentPolicy.reviewCadenceDays));
  const [quorum, setQuorum] = useState(String(currentPolicy.minDistinctReviewers));
  const [windowDays, setWindowDays] = useState(String(currentPolicy.defaultEscalationWindowDays));
  const [disclaimerText, setDisclaimerText] = useState(currentPolicy.disclaimerText);
  const [requireEmergencyCheck, setRequireEmergencyCheck] = useState(currentPolicy.requireEmergencyCheck);
  const [requireOfflineFallback, setRequireOfflineFallback] = useState(currentPolicy.requireOfflineFallback);

  const handleTierSwitch = (nextTier) => {
    setTier(nextTier);
    const next = store.policies[nextTier];
    setCadence(String(next.reviewCadenceDays));
    setQuorum(String(next.minDistinctReviewers));
    setWindowDays(String(next.defaultEscalationWindowDays));
    setDisclaimerText(next.disclaimerText);
    setRequireEmergencyCheck(next.requireEmergencyCheck);
    setRequireOfflineFallback(next.requireOfflineFallback);
  };

  return (
    <div className="sc-panel" role="tabpanel" id="sc-panel-policy" aria-labelledby="sc-tab-policy">
      <div className="sc-grid-2">
        <section className="sc-card">
          <h2>Jurisdiction-Specific Configuration</h2>
          <p className="sc-muted">
            Bounds: review cadence {POLICY_BOUNDS.MIN_CADENCE_DAYS}–{POLICY_BOUNDS.MAX_CADENCE_DAYS}{' '}
            days · quorum {POLICY_BOUNDS.MIN_QUORUM_REVIEWERS}–{POLICY_BOUNDS.MAX_QUORUM_REVIEWERS}{' '}
            distinct handles · escalation window {POLICY_BOUNDS.MIN_ESCALATION_DAYS}–{POLICY_BOUNDS.MAX_ESCALATION_DAYS}{' '}
            days.
          </p>
          <form
            className="sc-form"
            onSubmit={(e) => {
              e.preventDefault();
              onUpdatePolicy({
                tier,
                reviewCadenceDays: Number(cadence),
                minDistinctReviewers: Number(quorum),
                defaultEscalationWindowDays: Number(windowDays),
                requireEmergencyCheck,
                requireOfflineFallback,
                disclaimerText,
              });
            }}
          >
            <div className="sc-field">
              <label htmlFor="sc-policy-tier">Jurisdiction Tier</label>
              <select
                id="sc-policy-tier"
                value={tier}
                onChange={(e) => handleTierSwitch(e.target.value)}
              >
                {Object.values(JURISDICTION_TIERS).map((item) => (
                  <option key={item} value={item}>
                    {JURISDICTION_TIER_LABELS[item]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sc-form-row">
              <div className="sc-field">
                <label htmlFor="sc-policy-cadence">Review cadence (days)</label>
                <input
                  id="sc-policy-cadence"
                  type="number"
                  value={cadence}
                  onChange={(e) => setCadence(e.target.value)}
                />
              </div>
              <div className="sc-field">
                <label htmlFor="sc-policy-quorum">Min distinct reviewers</label>
                <input
                  id="sc-policy-quorum"
                  type="number"
                  value={quorum}
                  onChange={(e) => setQuorum(e.target.value)}
                />
              </div>
              <div className="sc-field">
                <label htmlFor="sc-policy-window">Default window (days)</label>
                <input
                  id="sc-policy-window"
                  type="number"
                  value={windowDays}
                  onChange={(e) => setWindowDays(e.target.value)}
                />
              </div>
            </div>
            <div className="sc-field">
              <label htmlFor="sc-policy-disclaimer">Mandatory jurisdiction disclaimer</label>
              <textarea
                id="sc-policy-disclaimer"
                rows={3}
                value={disclaimerText}
                onChange={(e) => setDisclaimerText(e.target.value)}
              />
            </div>
            <label className="sc-checkbox">
              <input
                type="checkbox"
                checked={requireEmergencyCheck}
                onChange={(e) => setRequireEmergencyCheck(e.target.checked)}
              />
              Require emergency routing check (14567 / 112)
            </label>
            <label className="sc-checkbox">
              <input
                type="checkbox"
                checked={requireOfflineFallback}
                onChange={(e) => setRequireOfflineFallback(e.target.checked)}
              />
              Require offline phone / walk-in counter fallback
            </label>
            <button
              type="submit"
              className="sc-btn sc-btn--primary"
              disabled={activeRole !== GOVERNANCE_ROLES.PUBLISHING_APPROVER}
            >
              Save Jurisdiction Policy
            </button>
          </form>
        </section>

        <section className="sc-card">
          <h2>Role Definitions & Authority Boundaries</h2>
          <ul className="sc-role-list">
            {Object.values(ROLE_DEFINITIONS).map((def) => (
              <li key={def.id} className={activeRole === def.id ? 'sc-role-item sc-role-item--active' : 'sc-role-item'}>
                <strong>{def.label}</strong>
                <span className="sc-record-id">{def.defaultHandle}</span>
                <p className="sc-muted">{def.authoritySummary}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="sc-card">
        <h2>Statutory Authority Relationships (Senior Citizens Act, 2007 & Allied Schemes)</h2>
        <div className="sc-table-wrap">
          <table className="sc-table">
            <thead>
              <tr>
                <th>Authority</th>
                <th>Tier</th>
                <th>Mandate & Legal Basis</th>
                <th>Escalation Relationship</th>
                <th>Official Link</th>
              </tr>
            </thead>
            <tbody>
              {STATUTORY_AUTHORITIES.map((auth) => (
                <tr key={auth.id}>
                  <td><strong>{auth.name}</strong></td>
                  <td>{JURISDICTION_TIER_LABELS[auth.tier]}</td>
                  <td>{auth.mandate} ({auth.statute})</td>
                  <td>{auth.escalationRole}</td>
                  <td>
                    <a href={auth.officialUrl} target="_blank" rel="noopener noreferrer">
                      Official portal
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sc-card">
        <h2>RACI Responsibility Matrix</h2>
        <div className="sc-table-wrap">
          <table className="sc-table">
            <thead>
              <tr>
                <th>Activity</th>
                {Object.values(ROLE_DEFINITIONS).map((def) => (
                  <th key={def.id}>{def.shortLabel}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {RACI_MATRIX.map((row) => (
                <tr key={row.activity}>
                  <td>{row.activity}</td>
                  {Object.values(ROLE_DEFINITIONS).map((def) => (
                    <td key={def.id}><strong>{row[def.id]}</strong></td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="sc-card">
        <h2>Related Civic Help Setu Senior Guides</h2>
        <ul className="sc-related-grid">
          {RELATED_SENIOR_GUIDES.map((guide) => (
            <li key={guide.path} className="sc-related-item">
              <Link to={guide.path}>{guide.title}</Link>
              <p className="sc-muted">{guide.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function IntakePrivacyPanel({
  store,
  activeRole,
  asOfDate,
  onCreateDraft,
  onSaveCorrectionDraft,
}) {
  const [form, setForm] = useState({
    title: '',
    summary: '',
    jurisdictionTier: JURISDICTION_TIERS.STATE,
    jurisdictionLabel: '',
    serviceDomain: SERVICE_DOMAINS.PENSION_SUBSISTENCE,
    officialAuthority: '',
    sourceTitle: '',
    sourceUrl: 'https://socialjustice.gov.in/',
    publishedDate: asOfDate,
    effectiveDate: asOfDate,
    verifiedDate: asOfDate,
    offlineFallback: '',
    level1Authority: '',
    level1Channel: 'In-person desk or toll-free helpline',
    level1Days: '15',
  });

  const [corrRecordId, setCorrRecordId] = useState(store.records[0]?.id || 'GENERAL');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');

  const livePrivacy = useMemo(() => validateIntakePrivacy(form), [form]);

  return (
    <div className="sc-panel" role="tabpanel" id="sc-panel-intake" aria-labelledby="sc-tab-intake">
      <div className="sc-grid-2">
        <section className="sc-card">
          <h2>New Service Coordination Draft (Privacy-Checked)</h2>
          <p className="sc-muted">
            Privacy-by-design: never request passwords, OTPs, PINs, Aadhaar/PAN, bank numbers,
            medical diagnoses, or beneficiary names. Only HTTPS <code>.gov.in</code> /{' '}
            <code>.nic.in</code> official URLs are accepted.
          </p>

          {!livePrivacy.allowed && (
            <div className="sc-callout sc-callout--danger" role="alert">
              <strong>Intake blocked:</strong>
              <ul className="sc-compact-list">
                {livePrivacy.errors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <form
            className="sc-form"
            onSubmit={(e) => {
              e.preventDefault();
              const ok = onCreateDraft(form);
              if (ok) {
                setForm((prev) => ({
                  ...prev,
                  title: '',
                  summary: '',
                  jurisdictionLabel: '',
                  officialAuthority: '',
                  sourceTitle: '',
                  offlineFallback: '',
                  level1Authority: '',
                }));
              }
            }}
          >
            <div className="sc-field">
              <label htmlFor="sc-new-title">Pathway Title</label>
              <input
                id="sc-new-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. District Pension Arrears Escalation Guide"
              />
            </div>
            <div className="sc-form-row">
              <div className="sc-field">
                <label htmlFor="sc-new-tier">Jurisdiction Tier</label>
                <select
                  id="sc-new-tier"
                  value={form.jurisdictionTier}
                  onChange={(e) => setForm({ ...form, jurisdictionTier: e.target.value })}
                >
                  {Object.values(JURISDICTION_TIERS).map((tier) => (
                    <option key={tier} value={tier}>
                      {JURISDICTION_TIER_LABELS[tier]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sc-field">
                <label htmlFor="sc-new-domain">Service Domain</label>
                <select
                  id="sc-new-domain"
                  value={form.serviceDomain}
                  onChange={(e) => setForm({ ...form, serviceDomain: e.target.value })}
                >
                  {Object.values(SERVICE_DOMAINS).map((domain) => (
                    <option key={domain} value={domain}>
                      {SERVICE_DOMAIN_LABELS[domain]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="sc-form-row">
              <div className="sc-field">
                <label htmlFor="sc-new-jurisdiction">Jurisdiction Label</label>
                <input
                  id="sc-new-jurisdiction"
                  type="text"
                  value={form.jurisdictionLabel}
                  onChange={(e) => setForm({ ...form, jurisdictionLabel: e.target.value })}
                  placeholder="e.g. State / District template"
                />
              </div>
              <div className="sc-field">
                <label htmlFor="sc-new-authority">Official Authority</label>
                <input
                  id="sc-new-authority"
                  type="text"
                  value={form.officialAuthority}
                  onChange={(e) => setForm({ ...form, officialAuthority: e.target.value })}
                  placeholder="e.g. District Social Welfare Officer"
                />
              </div>
            </div>
            <div className="sc-field">
              <label htmlFor="sc-new-summary">Non-sensitive summary</label>
              <textarea
                id="sc-new-summary"
                rows={2}
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Describe coordination steps without case numbers or personal data..."
              />
            </div>
            <div className="sc-field">
              <label htmlFor="sc-new-url">Official HTTPS Source URL (.gov.in / .nic.in)</label>
              <input
                id="sc-new-url"
                type="url"
                value={form.sourceUrl}
                onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                placeholder="https://socialjustice.gov.in/"
              />
            </div>
            <div className="sc-form-row">
              <div className="sc-field">
                <label htmlFor="sc-new-pub-date">Published Date</label>
                <input
                  id="sc-new-pub-date"
                  type="date"
                  value={form.publishedDate}
                  onChange={(e) => setForm({ ...form, publishedDate: e.target.value })}
                />
              </div>
              <div className="sc-field">
                <label htmlFor="sc-new-eff-date">Effective Date</label>
                <input
                  id="sc-new-eff-date"
                  type="date"
                  value={form.effectiveDate}
                  onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                />
              </div>
              <div className="sc-field">
                <label htmlFor="sc-new-ver-date">Verified Date</label>
                <input
                  id="sc-new-ver-date"
                  type="date"
                  value={form.verifiedDate}
                  onChange={(e) => setForm({ ...form, verifiedDate: e.target.value })}
                />
              </div>
            </div>
            <div className="sc-field">
              <label htmlFor="sc-new-offline">Offline / Phone Fallback (for accessibility)</label>
              <input
                id="sc-new-offline"
                type="text"
                value={form.offlineFallback}
                onChange={(e) => setForm({ ...form, offlineFallback: e.target.value })}
                placeholder="e.g. Call 14567 or visit DSWO counter with photocopy of receipt"
              />
            </div>
            <button
              type="submit"
              className="sc-btn sc-btn--primary"
              disabled={
                ![GOVERNANCE_ROLES.CASE_DRAFTER, GOVERNANCE_ROLES.PUBLISHING_APPROVER].includes(
                  activeRole,
                )
              }
            >
              Save Privacy-Checked Draft
            </button>
          </form>
        </section>

        <section className="sc-card">
          <h2>Local Source Correction Report Draft</h2>
          <p className="sc-muted">
            Citizens and caregivers can prepare a correction note for broken links or outdated
            rules. Saved strictly in local memory/storage (<code>transmitted: false</code>) — never
            submitted to any server.
          </p>
          <form
            className="sc-form"
            onSubmit={(e) => {
              e.preventDefault();
              const ok = onSaveCorrectionDraft({
                recordId: corrRecordId,
                issueSummary: corrSummary,
                proposedUrl: corrUrl,
              });
              if (ok) {
                setCorrSummary('');
                setCorrUrl('');
              }
            }}
          >
            <div className="sc-field">
              <label htmlFor="sc-corr-record">Related Record</label>
              <select
                id="sc-corr-record"
                value={corrRecordId}
                onChange={(e) => setCorrRecordId(e.target.value)}
              >
                <option value="GENERAL">General directory suggestion</option>
                {store.records.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.id} — {rec.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="sc-field">
              <label htmlFor="sc-corr-summary">What looks outdated or unclear?</label>
              <textarea
                id="sc-corr-summary"
                rows={3}
                value={corrSummary}
                onChange={(e) => setCorrSummary(e.target.value)}
                placeholder="Describe the link or policy wording issue without personal details..."
              />
            </div>
            <div className="sc-field">
              <label htmlFor="sc-corr-url">Proposed Official URL (optional)</label>
              <input
                id="sc-corr-url"
                type="url"
                value={corrUrl}
                onChange={(e) => setCorrUrl(e.target.value)}
                placeholder="https://nsap.nic.in/"
              />
            </div>
            <button type="submit" className="sc-btn sc-btn--secondary">
              Generate Local Correction Draft
            </button>
          </form>

          {store.correctionDrafts.length > 0 && (
            <div className="sc-subsection">
              <h3>Saved Local Correction Drafts ({store.correctionDrafts.length})</h3>
              <ul className="sc-flag-list">
                {store.correctionDrafts.map((draft) => (
                  <li key={draft.id} className="sc-flag-item">
                    <strong>{draft.id}</strong> · {draft.recordId} ·{' '}
                    <span className="sc-badge sc-badge--neutral">transmitted: false</span>
                    <p>{draft.summary}</p>
                    <p className="sc-muted">{draft.notice}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
