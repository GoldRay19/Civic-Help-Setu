/**
 * @file WorkflowPanels.jsx
 * @description Accessible, responsive panel components for Issue #7509:
 * 1. QueuePanel — filterable overview with KPI strip and provenance badges
 * 2. WorkbenchPanel — stage stepper, source cards, multi-review sign-off, SoD
 *    enforcement, transitions, and ambiguity raise/resolve workflow
 * 3. HistoryAuditPanel — version comparison diff, non-destructive rollback
 *    draft creation, and filterable audit trail with redacted exports
 * 4. PolicyOwnershipPanel — roles, authority/RACI matrix, editable jurisdiction
 *    configuration profiles, and state-machine transition reference
 * 5. IntakePrivacyPanel — new draft intake with real-time URL/PII/credential
 *    validation plus non-transmitted source/ownership correction draft builder
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AMBIGUITY_SEVERITIES,
  AMBIGUITY_TYPES,
  CORRECTION_ISSUE_TYPES,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  REVIEW_GATES,
  ROLE_DEFINITIONS,
  WORKFLOW_ROLES,
  WORKFLOW_STAGES,
  WORKFLOW_STAGE_META,
  WORKFLOW_TRANSITIONS,
  validateJurisdictionConfig,
} from './schema.js';
import { RACI_MATRIX, RELATED_ROUTES, STATE_PROFILES } from './catalog.js';
import { ALLOWED_OFFICIAL_HOSTS, safeHttpsUrl, scanSensitiveText } from './privacy.js';
import {
  buildCorrectionDraft,
  buildGovernanceSummary,
  buildVersionDiff,
  evaluateRecordReadiness,
  evaluateSourceFreshness,
  exportAuditLogAsCsv,
  exportRecordBriefAsText,
  exportRecordsAsJson,
  filterRecords,
  getAvailableTransitions,
  getJurisdictionConfigForTier,
  getRecordUncertaintyState,
} from './engine.js';

const CORE_STEPPER_STAGES = [
  'draft',
  'in_source_review',
  'in_domain_review',
  'in_accessibility_legal_review',
  'ready_for_publish',
  'published',
];

function toneBadgeClass(tone) {
  switch (tone) {
    case 'success':
      return 'ccow-badge ccow-badge--success';
    case 'info':
      return 'ccow-badge ccow-badge--info';
    case 'accent':
      return 'ccow-badge ccow-badge--accent';
    case 'warning':
      return 'ccow-badge ccow-badge--warning';
    case 'danger':
      return 'ccow-badge ccow-badge--danger';
    default:
      return 'ccow-badge';
  }
}

function uncertaintyTone(state) {
  if (state === 'verified') return 'success';
  if (state === 'aging' || state === 'conflicting' || state === 'incomplete') return 'warning';
  if (state === 'stale' || state === 'unavailable') return 'danger';
  return 'neutral';
}

function uncertaintyLabel(state) {
  switch (state) {
    case 'verified':
      return 'Source Verified';
    case 'aging':
      return 'Source Aging (>90d)';
    case 'stale':
      return 'Stale (>180d)';
    case 'incomplete':
      return 'Dates Incomplete';
    case 'conflicting':
      return 'Conflicting Sources';
    case 'unavailable':
      return 'Source Unavailable';
    default:
      return state;
  }
}

function SourceProvenanceCard({ source, referenceDate }) {
  const freshness = evaluateSourceFreshness(source, referenceDate);
  const safeUrl = safeHttpsUrl(source.sourceUrl);
  return (
    <article className="ccow-card" aria-label={`Official source: ${source.title}`}>
      <div className="ccow-badge-row">
        <span className={toneBadgeClass(freshness.tone)}>{freshness.label}</span>
        <span className="ccow-badge">{GOVERNANCE_TIER_LABELS[source.tier] || source.tier}</span>
        <span className="ccow-badge">Rule: {source.ruleVersion}</span>
      </div>
      <h4>{source.title}</h4>
      <p><strong>Authority:</strong> {source.authority}</p>
      <ul className="ccow-meta-list">
        <li><strong>Geography:</strong> {source.geography}</li>
        <li><strong>Published:</strong> {source.publishedDate || 'Pending'} | <strong>Effective:</strong> {source.effectiveDate || 'Pending'}</li>
        <li><strong>Last verified:</strong> {source.lastVerifiedDate || 'Pending'}</li>
        <li><strong>Offline fallback:</strong> {source.fallbackChannel}</li>
      </ul>
      {freshness.caution && (
        <div className={`ccow-banner ccow-banner--${freshness.tone === 'danger' ? 'danger' : 'warning'}`} role="note">
          <p>{freshness.caution}</p>
        </div>
      )}
      {safeUrl ? (
        <p>
          <a href={safeUrl} target="_blank" rel="noopener noreferrer">
            Open official source ({safeUrl})
          </a>
        </p>
      ) : (
        <p className="ccow-error-list">Blocked non-allowlisted or non-HTTPS URL.</p>
      )}
    </article>
  );
}

export function QueuePanel({
  records,
  selectedRecordId,
  onSelectRecord,
  referenceDate,
}) {
  const [stageFilter, setStageFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');
  const [uncertaintyFilter, setUncertaintyFilter] = useState('all');
  const [query, setQuery] = useState('');

  const summary = useMemo(() => buildGovernanceSummary(records, referenceDate), [records, referenceDate]);
  const filtered = useMemo(
    () =>
      filterRecords(
        records,
        { stage: stageFilter, tier: tierFilter, uncertainty: uncertaintyFilter, query },
        referenceDate,
      ),
    [records, stageFilter, tierFilter, uncertaintyFilter, query, referenceDate],
  );

  return (
    <section aria-label="Content workflow queue">
      <div className="ccow-kpi-grid" role="region" aria-label="Governance summary metrics">
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.total}</div>
          <div className="ccow-kpi-label">Total Service Records</div>
        </div>
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.published}</div>
          <div className="ccow-kpi-label">Published (Informational)</div>
        </div>
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.inReview}</div>
          <div className="ccow-kpi-label">In Multi-Review</div>
        </div>
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.readyForPublish}</div>
          <div className="ccow-kpi-label">Ready for Publish</div>
        </div>
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.ambiguityHold}</div>
          <div className="ccow-kpi-label">On Ambiguity Hold</div>
        </div>
        <div className="ccow-kpi-card">
          <div className="ccow-kpi-value">{summary.suspendedOrStale}</div>
          <div className="ccow-kpi-label">Suspended / Stale</div>
        </div>
      </div>

      <div className="ccow-panel">
        <div className="ccow-filter-row">
          <div className="ccow-field">
            <label htmlFor="ccow-search">Search service, code, or owner unit</label>
            <input
              id="ccow-search"
              className="ccow-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. CPGRAMS, NFSA, MUN-CRS-512"
            />
          </div>
          <div className="ccow-field">
            <label htmlFor="ccow-filter-stage">Workflow stage</label>
            <select
              id="ccow-filter-stage"
              className="ccow-select"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="all">All stages</option>
              {WORKFLOW_STAGES.map((st) => (
                <option key={st} value={st}>{WORKFLOW_STAGE_META[st].label}</option>
              ))}
            </select>
          </div>
          <div className="ccow-field">
            <label htmlFor="ccow-filter-tier">Jurisdiction tier</label>
            <select
              id="ccow-filter-tier"
              className="ccow-select"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
            >
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((tier) => (
                <option key={tier} value={tier}>{GOVERNANCE_TIER_LABELS[tier]}</option>
              ))}
            </select>
          </div>
          <div className="ccow-field">
            <label htmlFor="ccow-filter-uncertainty">Source / uncertainty state</label>
            <select
              id="ccow-filter-uncertainty"
              className="ccow-select"
              value={uncertaintyFilter}
              onChange={(e) => setUncertaintyFilter(e.target.value)}
            >
              <option value="all">All states</option>
              <option value="verified">Verified</option>
              <option value="aging">Aging (&gt;90d)</option>
              <option value="stale">Stale (&gt;180d)</option>
              <option value="incomplete">Incomplete</option>
              <option value="conflicting">Conflicting</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p role="status">No service records match the selected filters.</p>
        ) : (
          <div className="ccow-card-grid">
            {filtered.map((rec) => {
              const stageMeta = WORKFLOW_STAGE_META[rec.stage];
              const uncertainty = getRecordUncertaintyState(rec, referenceDate);
              const primarySource = rec.sources?.[0];
              const safeUrl = primarySource ? safeHttpsUrl(primarySource.sourceUrl) : null;
              const openBlocking = (rec.ambiguities || []).filter(
                (a) => a.status === 'open' && a.severity === 'blocking',
              ).length;
              const isSelected = rec.id === selectedRecordId;

              return (
                <article
                  key={rec.id}
                  className={`ccow-card${isSelected ? ' ccow-card--selected' : ''}`}
                >
                  <div className="ccow-badge-row">
                    <span className={toneBadgeClass(stageMeta?.tone)}>{stageMeta?.label || rec.stage}</span>
                    <span className={toneBadgeClass(uncertaintyTone(uncertainty))}>
                      {uncertaintyLabel(uncertainty)}
                    </span>
                    <span className="ccow-badge">v{rec.version}</span>
                    {openBlocking > 0 && (
                      <span className="ccow-badge ccow-badge--danger">
                        {openBlocking} Blocking Ambiguity
                      </span>
                    )}
                  </div>
                  <h3>
                    {rec.serviceCode}: {rec.title}
                  </h3>
                  <p>{rec.summary}</p>
                  <ul className="ccow-meta-list">
                    <li><strong>Owner Unit:</strong> {rec.ownerUnit} (Author: {rec.authorHandle})</li>
                    <li><strong>Tier / State:</strong> {GOVERNANCE_TIER_LABELS[rec.jurisdictionTier]} · {rec.stateCode}</li>
                    <li><strong>Effective:</strong> {rec.effectiveFrom || 'Pending'} | <strong>Next Review Due:</strong> {rec.nextReviewDue || 'Pending'}</li>
                    <li>
                      <strong>Official Source:</strong>{' '}
                      {safeUrl ? (
                        <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                          {primarySource.title}
                        </a>
                      ) : (
                        'Pending allowlisted source'
                      )}{' '}
                      (verified: {primarySource?.lastVerifiedDate || 'pending'})
                    </li>
                  </ul>
                  <div className="ccow-badge-row ccow-no-print">
                    <button
                      type="button"
                      className="ccow-btn ccow-btn--primary"
                      onClick={() => onSelectRecord(rec.id, 'workbench')}
                    >
                      Open in Review Workbench
                    </button>
                    <button
                      type="button"
                      className="ccow-btn"
                      onClick={() => onSelectRecord(rec.id, 'history')}
                    >
                      Versions ({(rec.versionHistory || []).length})
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export function WorkbenchPanel({
  record,
  jurisdictionConfigs,
  activeRole,
  activeActorHandle,
  referenceDate,
  onGateReview,
  onTransition,
  onRaiseAmbiguity,
  onResolveAmbiguity,
}) {
  const [gateNote, setGateNote] = useState('');
  const [transitionRationale, setTransitionRationale] = useState('');
  const [ambType, setAmbType] = useState('conflicting_circular');
  const [ambSeverity, setAmbSeverity] = useState('blocking');
  const [ambSourceRef, setAmbSourceRef] = useState('');
  const [ambSummary, setAmbSummary] = useState('');
  const [ambPlaceOnHold, setAmbPlaceOnHold] = useState(true);
  const [resolutionNotes, setResolutionNotes] = useState({});
  const [feedback, setFeedback] = useState(null);

  if (!record) {
    return <p>Select a service record from the Workflow Queue to inspect reviews and provenance.</p>;
  }

  const config = getJurisdictionConfigForTier(jurisdictionConfigs, record.jurisdictionTier);
  const readiness = evaluateRecordReadiness(record, config, referenceDate);
  const uncertainty = getRecordUncertaintyState(record, referenceDate);
  const stageMeta = WORKFLOW_STAGE_META[record.stage];
  const transitions = getAvailableTransitions(record, activeRole, activeActorHandle, config, referenceDate);
  const activeStepIdx = CORE_STEPPER_STAGES.indexOf(record.stage);

  const handleGateClick = (gateId, decision) => {
    const res = onGateReview(record.id, { gateId, decision, note: gateNote });
    if (res.ok) {
      setGateNote('');
      setFeedback({ type: 'success', text: `Recorded "${decision}" for ${gateId}.` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  const handleTransitionClick = (toStage) => {
    const res = onTransition(record.id, { toStage, rationale: transitionRationale });
    if (res.ok) {
      setTransitionRationale('');
      setFeedback({ type: 'success', text: `Moved ${record.serviceCode} to ${WORKFLOW_STAGE_META[toStage]?.label || toStage}.` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  const handleRaiseSubmit = (e) => {
    e.preventDefault();
    const res = onRaiseAmbiguity(record.id, {
      type: ambType,
      severity: ambSeverity,
      sourceRef: ambSourceRef,
      summary: ambSummary,
      placeOnHold: ambPlaceOnHold,
    });
    if (res.ok) {
      setAmbSummary('');
      setAmbSourceRef('');
      setFeedback({ type: 'warning', text: 'Ambiguity flag logged and audit trail updated.' });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  const handleResolveClick = (ambId, status) => {
    const note = resolutionNotes[ambId] || '';
    const res = onResolveAmbiguity(record.id, {
      ambiguityId: ambId,
      resolutionStatus: status,
      resolutionNote: note,
    });
    if (res.ok) {
      setResolutionNotes((prev) => ({ ...prev, [ambId]: '' }));
      setFeedback({ type: 'success', text: `Ambiguity marked "${status}".` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  return (
    <section aria-label="Review workbench and ambiguity handling">
      {feedback && (
        <div className={`ccow-banner ccow-banner--${feedback.type}`} role="alert">
          <p>{feedback.text}</p>
        </div>
      )}

      <div className="ccow-panel">
        <div className="ccow-badge-row">
          <span className={toneBadgeClass(stageMeta?.tone)}>{stageMeta?.label}</span>
          <span className={toneBadgeClass(uncertaintyTone(uncertainty))}>
            {uncertaintyLabel(uncertainty)}
          </span>
          <span className="ccow-badge">v{record.version}</span>
          <span className="ccow-badge">Informational Only</span>
          <span className="ccow-badge">{record.provenance}</span>
        </div>
        <h2>{record.serviceCode}: {record.title}</h2>
        <p>{record.summary}</p>
        <div className="ccow-banner ccow-banner--disclaimer" role="note">
          <h3>Public Non-Official Disclaimer</h3>
          <p>{record.publicDisclaimer}</p>
        </div>
        <ul className="ccow-meta-list">
          <li><strong>Owner Unit:</strong> {record.ownerUnit} ({record.ownerHandle}) | <strong>Backup:</strong> {record.backupOwnerUnit}</li>
          <li><strong>Author Handle:</strong> {record.authorHandle} (blocked from self-approving under SoD)</li>
          <li><strong>Jurisdiction Config:</strong> {GOVERNANCE_TIER_LABELS[record.jurisdictionTier]} · {record.stateCode} · Review cadence {record.reviewCadenceDays} days (min {config?.minIndependentReviewers || 2} distinct reviewers)</li>
        </ul>

        <ol className="ccow-stepper" aria-label="Publishing workflow progress">
          {CORE_STEPPER_STAGES.map((st, idx) => {
            const isActive = st === record.stage;
            const isDone = activeStepIdx >= 0 && idx < activeStepIdx;
            return (
              <li
                key={st}
                className={`ccow-step${isActive ? ' ccow-step--active' : ''}${isDone ? ' ccow-step--done' : ''}`}
                aria-current={isActive ? 'step' : undefined}
              >
                {idx + 1}. {WORKFLOW_STAGE_META[st].label}
              </li>
            );
          })}
        </ol>
      </div>

      {(readiness.blockers.length > 0 || readiness.warnings.length > 0) && (
        <div className="ccow-panel">
          <h3>Publication Readiness Checks</h3>
          {readiness.blockers.length > 0 && (
            <div className="ccow-banner ccow-banner--danger" role="alert">
              <h4>Blocking Issues ({readiness.blockers.length})</h4>
              <ul className="ccow-error-list">
                {readiness.blockers.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          )}
          {readiness.warnings.length > 0 && (
            <div className="ccow-banner ccow-banner--warning" role="note">
              <h4>Caution Notices ({readiness.warnings.length})</h4>
              <ul>
                {readiness.warnings.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="ccow-panel">
        <h3>Official-Source Provenance ({(record.sources || []).length})</h3>
        <div className="ccow-card-grid">
          {(record.sources || []).map((src) => (
            <SourceProvenanceCard key={src.id} source={src} referenceDate={referenceDate} />
          ))}
        </div>
      </div>

      <div className="ccow-panel">
        <h3>Multi-Review Gate Sign-Offs</h3>
        <p className="ccow-skip-note">
          Acting as <strong>{ROLE_DEFINITIONS[activeRole]?.label}</strong> ({activeActorHandle}). Switch roles in the bar above to test role guards and separation-of-duties (SoD) rules.
        </p>
        <div className="ccow-field ccow-no-print" style={{ marginBottom: '0.85rem' }}>
          <label htmlFor="ccow-gate-note">Review rationale (required, min 12 chars — sensitive IDs auto-redacted)</label>
          <textarea
            id="ccow-gate-note"
            className="ccow-textarea"
            value={gateNote}
            onChange={(e) => setGateNote(e.target.value)}
            placeholder="Record factual verification findings, source dates checked, or revision reason..."
          />
        </div>
        <div className="ccow-table-wrap">
          <table className="ccow-table">
            <thead>
              <tr>
                <th>Review Gate</th>
                <th>Required Role</th>
                <th>Decision &amp; Reviewer</th>
                <th>Notes</th>
                <th className="ccow-no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              {REVIEW_GATES.map((gate) => {
                const entry = record.reviews?.[gate.id] || { decision: 'pending' };
                const canAct = activeRole === gate.requiredRole;
                return (
                  <tr key={gate.id}>
                    <td><strong>{gate.label}</strong></td>
                    <td>{ROLE_DEFINITIONS[gate.requiredRole]?.shortLabel}</td>
                    <td>
                      <span className={toneBadgeClass(entry.decision === 'approved' ? 'success' : entry.decision === 'pending' ? 'neutral' : 'warning')}>
                        {entry.decision}
                      </span>
                      {entry.reviewerHandle && <div><small>{entry.reviewerHandle} · {entry.date}</small></div>}
                    </td>
                    <td>{entry.note || '—'}</td>
                    <td className="ccow-no-print">
                      <div className="ccow-badge-row">
                        <button
                          type="button"
                          className="ccow-btn ccow-btn--primary"
                          disabled={!canAct}
                          onClick={() => handleGateClick(gate.id, 'approved')}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="ccow-btn"
                          disabled={!canAct}
                          onClick={() => handleGateClick(gate.id, 'changes_requested')}
                        >
                          Request Changes
                        </button>
                      </div>
                      {!canAct && <small>Switch to {ROLE_DEFINITIONS[gate.requiredRole]?.shortLabel}</small>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ccow-panel ccow-no-print">
        <h3>Stage Transitions</h3>
        <div className="ccow-field" style={{ marginBottom: '0.75rem' }}>
          <label htmlFor="ccow-transition-rationale">Transition rationale (required, min 12 chars)</label>
          <input
            id="ccow-transition-rationale"
            className="ccow-input"
            type="text"
            value={transitionRationale}
            onChange={(e) => setTransitionRationale(e.target.value)}
            placeholder="Explain why this record is advancing, held, suspended, or archived..."
          />
        </div>
        {transitions.length === 0 ? (
          <p>This record is in a terminal state ({stageMeta?.label}); create a new draft to revise guidance.</p>
        ) : (
          <div className="ccow-card-grid">
            {transitions.map((opt) => (
              <div key={opt.to} className="ccow-card">
                <strong>{opt.label}</strong>
                {opt.reasons.length > 0 && (
                  <ul className="ccow-error-list">
                    {opt.reasons.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                )}
                <button
                  type="button"
                  className={opt.to === 'published' ? 'ccow-btn ccow-btn--primary' : opt.to === 'suspended_stale' ? 'ccow-btn ccow-btn--danger' : 'ccow-btn'}
                  disabled={!opt.enabled}
                  onClick={() => handleTransitionClick(opt.to)}
                >
                  Move to {WORKFLOW_STAGE_META[opt.to]?.label || opt.to}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="ccow-panel">
        <h3>Ambiguity &amp; Conflict Handling ({(record.ambiguities || []).length})</h3>
        <div className="ccow-two-col">
          <form onSubmit={handleRaiseSubmit} className="ccow-card ccow-no-print">
            <h4>Raise Ambiguity Flag</h4>
            <div className="ccow-field">
              <label htmlFor="ccow-amb-type">Ambiguity type</label>
              <select id="ccow-amb-type" className="ccow-select" value={ambType} onChange={(e) => setAmbType(e.target.value)}>
                {AMBIGUITY_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-amb-sev">Severity</label>
              <select id="ccow-amb-sev" className="ccow-select" value={ambSeverity} onChange={(e) => setAmbSeverity(e.target.value)}>
                {AMBIGUITY_SEVERITIES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-amb-ref">Cited source ID / circular reference</label>
              <input id="ccow-amb-ref" className="ccow-input" type="text" value={ambSourceRef} onChange={(e) => setAmbSourceRef(e.target.value)} placeholder="e.g. src-nfsa-central" />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-amb-summary">Factual description of ambiguity</label>
              <textarea id="ccow-amb-summary" className="ccow-textarea" value={ambSummary} onChange={(e) => setAmbSummary(e.target.value)} placeholder="Describe what differs between official sources or what date is missing..." />
            </div>
            <label className="ccow-control-group">
              <input type="checkbox" checked={ambPlaceOnHold} onChange={(e) => setAmbPlaceOnHold(e.target.checked)} />
              Automatically place record on Ambiguity Hold if blocking
            </label>
            <button type="submit" className="ccow-btn ccow-btn--primary">Log Ambiguity Flag</button>
          </form>

          <div>
            {(record.ambiguities || []).length === 0 ? (
              <p>No ambiguity flags recorded for this service.</p>
            ) : (
              record.ambiguities.map((amb) => (
                <article key={amb.id} className="ccow-card" style={{ marginBottom: '0.75rem' }}>
                  <div className="ccow-badge-row">
                    <span className={toneBadgeClass(amb.severity === 'blocking' ? 'danger' : amb.severity === 'caution' ? 'warning' : 'info')}>
                      {amb.severity}
                    </span>
                    <span className={toneBadgeClass(amb.status === 'open' ? 'warning' : 'success')}>
                      {amb.status}
                    </span>
                    <span className="ccow-badge">{amb.type}</span>
                  </div>
                  <p>{amb.summary}</p>
                  <small>Source ref: {amb.sourceRef || '—'} · Raised by {amb.raisedByHandle} on {amb.raisedDate}</small>
                  {amb.resolutionNote && <p><strong>Resolution:</strong> {amb.resolutionNote} ({amb.resolvedByHandle})</p>}
                  {amb.status === 'open' && (
                    <div className="ccow-no-print">
                      <input
                        className="ccow-input"
                        type="text"
                        aria-label={`Resolution note for ${amb.id}`}
                        placeholder="Resolution rationale (min 12 chars)..."
                        value={resolutionNotes[amb.id] || ''}
                        onChange={(e) => setResolutionNotes((prev) => ({ ...prev, [amb.id]: e.target.value }))}
                      />
                      <div className="ccow-badge-row" style={{ marginTop: '0.45rem' }}>
                        <button type="button" className="ccow-btn ccow-btn--primary" onClick={() => handleResolveClick(amb.id, 'resolved')}>
                          Mark Resolved
                        </button>
                        <button type="button" className="ccow-btn" onClick={() => handleResolveClick(amb.id, 'accepted_with_disclaimer')}>
                          Accept w/ Public Disclaimer (Approver)
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HistoryAuditPanel({
  records,
  selectedRecord,
  activeRole,
  referenceDate,
  onRollbackDraft,
}) {
  const history = useMemo(() => selectedRecord?.versionHistory || [], [selectedRecord]);
  const [fromVersion, setFromVersion] = useState(history[0]?.version || '');
  const [toVersion, setToVersion] = useState(history[history.length - 1]?.version || '');
  const [rollbackRationale, setRollbackRationale] = useState('');
  const [auditFilter, setAuditFilter] = useState('selected');
  const [exportPreview, setExportPreview] = useState('');
  const [exportLabel, setExportLabel] = useState('');
  const [feedback, setFeedback] = useState(null);

  const effectiveFrom = history.some((h) => h.version === fromVersion) ? fromVersion : history[0]?.version || '';
  const effectiveTo = history.some((h) => h.version === toVersion) ? toVersion : history[history.length - 1]?.version || '';

  const diffRows = useMemo(() => {
    const left = history.find((h) => h.version === effectiveFrom);
    const right = history.find((h) => h.version === effectiveTo);
    return buildVersionDiff(left, right);
  }, [history, effectiveFrom, effectiveTo]);

  const auditEntries = useMemo(() => {
    if (auditFilter === 'all') {
      return records
        .flatMap((rec) => (rec.auditLog || []).map((a) => ({ ...a, serviceCode: rec.serviceCode })))
        .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    }
    return (selectedRecord?.auditLog || []).map((a) => ({ ...a, serviceCode: selectedRecord.serviceCode }));
  }, [records, selectedRecord, auditFilter]);

  const handleRollback = () => {
    if (!selectedRecord) return;
    const res = onRollbackDraft(selectedRecord.id, {
      targetVersion: effectiveFrom,
      rationale: rollbackRationale,
    });
    if (res.ok) {
      setRollbackRationale('');
      setFeedback({ type: 'success', text: `Created rollback draft from v${effectiveFrom} without erasing history.` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  return (
    <section aria-label="Version history and governance audit trail">
      {feedback && (
        <div className={`ccow-banner ccow-banner--${feedback.type}`} role="alert">
          <p>{feedback.text}</p>
        </div>
      )}

      {selectedRecord && (
        <div className="ccow-panel">
          <h2>Version History &amp; Diff — {selectedRecord.serviceCode}</h2>
          <div className="ccow-filter-row">
            <div className="ccow-field">
              <label htmlFor="ccow-diff-from">Compare from version</label>
              <select id="ccow-diff-from" className="ccow-select" value={effectiveFrom} onChange={(e) => setFromVersion(e.target.value)}>
                {history.map((h) => (
                  <option key={`${h.version}-${h.date}`} value={h.version}>v{h.version} ({h.date} · {h.stageAtChange})</option>
                ))}
              </select>
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-diff-to">Compare to version</label>
              <select id="ccow-diff-to" className="ccow-select" value={effectiveTo} onChange={(e) => setToVersion(e.target.value)}>
                {history.map((h) => (
                  <option key={`${h.version}-${h.date}`} value={h.version}>v{h.version} ({h.date} · {h.stageAtChange})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="ccow-table-wrap">
            <table className="ccow-table">
              <thead>
                <tr>
                  <th>Field</th>
                  <th>v{effectiveFrom || '—'}</th>
                  <th>v{effectiveTo || '—'}</th>
                  <th>Changed?</th>
                </tr>
              </thead>
              <tbody>
                {diffRows.map((row) => (
                  <tr key={row.key}>
                    <td><strong>{row.label}</strong></td>
                    <td>{row.before}</td>
                    <td>{row.after}</td>
                    <td>
                      <span className={toneBadgeClass(row.changed ? 'warning' : 'success')}>
                        {row.changed ? 'Changed' : 'Unchanged'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ccow-card ccow-no-print" style={{ marginTop: '1rem' }}>
            <h4>Non-Destructive Rollback Draft</h4>
            <p>Restores v{effectiveFrom || '—'} snapshot fields into a new draft version requiring fresh multi-review approval. Current role: <strong>{ROLE_DEFINITIONS[activeRole]?.shortLabel}</strong>.</p>
            <div className="ccow-field">
              <label htmlFor="ccow-rollback-note">Rollback rationale (min 12 chars)</label>
              <input id="ccow-rollback-note" className="ccow-input" type="text" value={rollbackRationale} onChange={(e) => setRollbackRationale(e.target.value)} placeholder="Explain why rolling back to the earlier snapshot..." />
            </div>
            <button type="button" className="ccow-btn" onClick={handleRollback}>
              Create Rollback Draft from v{effectiveFrom || '—'}
            </button>
          </div>
        </div>
      )}

      <div className="ccow-panel">
        <div className="ccow-badge-row" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <h3 style={{ margin: 0 }}>Append-Only Governance Audit Trail</h3>
          <select aria-label="Audit trail scope" className="ccow-select" style={{ width: 'auto' }} value={auditFilter} onChange={(e) => setAuditFilter(e.target.value)}>
            <option value="selected">Selected record only</option>
            <option value="all">All workflow records</option>
          </select>
        </div>
        <div className="ccow-table-wrap">
          <table className="ccow-table">
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Service</th>
                <th>Actor (Role)</th>
                <th>Action</th>
                <th>Transition</th>
                <th>Rationale</th>
              </tr>
            </thead>
            <tbody>
              {auditEntries.map((entry) => (
                <tr key={entry.id}>
                  <td>{entry.timestamp}</td>
                  <td>{entry.serviceCode}</td>
                  <td>{entry.actorHandle} ({entry.actorRole})</td>
                  <td>{entry.action}</td>
                  <td>{entry.fromStage || '—'} → {entry.toStage}</td>
                  <td>{entry.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ccow-panel ccow-no-print">
        <h3>Privacy-Redacted Exports (Local Preview Only)</h3>
        <p className="ccow-skip-note">CSV output neutralizes spreadsheet formula prefixes (=, +, -, @). Nothing is transmitted off-device.</p>
        <div className="ccow-badge-row">
          <button
            type="button"
            className="ccow-btn"
            onClick={() => {
              setExportLabel('JSON Registry Snapshot');
              setExportPreview(exportRecordsAsJson(records, referenceDate));
            }}
          >
            Preview Redacted JSON
          </button>
          <button
            type="button"
            className="ccow-btn"
            onClick={() => {
              setExportLabel('CSV Audit Log (Formula-Safe)');
              setExportPreview(exportAuditLogAsCsv(records));
            }}
          >
            Preview Safe CSV Audit Log
          </button>
          {selectedRecord && (
            <button
              type="button"
              className="ccow-btn"
              onClick={() => {
                setExportLabel(`Text Brief (${selectedRecord.serviceCode})`);
                setExportPreview(exportRecordBriefAsText(selectedRecord, referenceDate));
              }}
            >
              Preview Record Brief (TXT)
            </button>
          )}
        </div>
        {exportPreview && (
          <div style={{ marginTop: '0.75rem' }}>
            <strong>{exportLabel}</strong>
            <pre className="ccow-pre" aria-label={exportLabel}>{exportPreview}</pre>
          </div>
        )}
      </div>
    </section>
  );
}

export function PolicyOwnershipPanel({
  jurisdictionConfigs,
  onUpdateJurisdictionConfig,
}) {
  const [configNotice, setConfigNotice] = useState(null);

  const handleFieldChange = (tier, patch) => {
    const existing = jurisdictionConfigs.find((c) => c.tier === tier);
    if (!existing) return;
    const next = { ...existing, ...patch };
    const check = validateJurisdictionConfig(next);
    if (!check.valid) {
      setConfigNotice({ type: 'danger', text: check.errors.join(' ') });
      return;
    }
    onUpdateJurisdictionConfig(tier, next);
    setConfigNotice({ type: 'success', text: `Updated local configuration preview for ${next.label}.` });
  };

  return (
    <section aria-label="Ownership roles, authority relationships, and jurisdiction configuration">
      <div className="ccow-panel">
        <h2>Governance Roles &amp; Separation-of-Duties (SoD)</h2>
        <div className="ccow-card-grid">
          {WORKFLOW_ROLES.map((roleId) => {
            const role = ROLE_DEFINITIONS[roleId];
            return (
              <article key={roleId} className="ccow-card">
                <div className="ccow-badge-row">
                  <span className="ccow-badge ccow-badge--info">Level {role.authorityLevel}</span>
                  <span className="ccow-badge">Handle: {role.defaultHandle}</span>
                </div>
                <h3>{role.label}</h3>
                <p>{role.scope}</p>
                <ul className="ccow-meta-list">
                  {role.cannotDo.map((rule) => <li key={rule}><strong>Guard:</strong> {rule}</li>)}
                </ul>
              </article>
            );
          })}
        </div>
      </div>

      <div className="ccow-panel">
        <h3>RACI Authority Matrix</h3>
        <div className="ccow-table-wrap">
          <table className="ccow-table">
            <thead>
              <tr>
                <th>Governance Activity</th>
                <th>Drafter</th>
                <th>Owner</th>
                <th>Source Verifier</th>
                <th>Domain Reviewer</th>
                <th>A11y / Legal</th>
                <th>Approver</th>
              </tr>
            </thead>
            <tbody>
              {RACI_MATRIX.map((row) => (
                <tr key={row.activity}>
                  <td>{row.activity}</td>
                  <td>{row.drafter}</td>
                  <td>{row.owner}</td>
                  <td>{row.source}</td>
                  <td>{row.domain}</td>
                  <td>{row.a11y}</td>
                  <td>{row.approver}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="ccow-skip-note">Legend: R = Responsible, A = Accountable, C = Consulted, I = Informed.</p>
      </div>

      <div className="ccow-panel">
        <h3>Jurisdiction-Specific Configuration Profiles</h3>
        {configNotice && (
          <div className={`ccow-banner ccow-banner--${configNotice.type}`} role="status">
            <p>{configNotice.text}</p>
          </div>
        )}
        <div className="ccow-card-grid">
          {jurisdictionConfigs.map((cfg) => (
            <article key={cfg.tier} className="ccow-card">
              <h4>{cfg.label}</h4>
              <p>{cfg.notes}</p>
              <div className="ccow-field">
                <label htmlFor={`cadence-${cfg.tier}`}>Review cadence (14–365 days)</label>
                <input
                  id={`cadence-${cfg.tier}`}
                  className="ccow-input"
                  type="number"
                  min={14}
                  max={365}
                  value={cfg.reviewCadenceDays}
                  onChange={(e) => handleFieldChange(cfg.tier, { reviewCadenceDays: Number(e.target.value) })}
                />
              </div>
              <div className="ccow-field">
                <label htmlFor={`reviewers-${cfg.tier}`}>Min distinct reviewers (2–4)</label>
                <input
                  id={`reviewers-${cfg.tier}`}
                  className="ccow-input"
                  type="number"
                  min={2}
                  max={4}
                  value={cfg.minIndependentReviewers}
                  onChange={(e) => handleFieldChange(cfg.tier, { minIndependentReviewers: Number(e.target.value) })}
                />
              </div>
              <label className="ccow-control-group">
                <input
                  type="checkbox"
                  checked={cfg.requireBilingualCheck}
                  onChange={(e) => handleFieldChange(cfg.tier, { requireBilingualCheck: e.target.checked })}
                />
                Require bilingual (EN/HI) legal-meaning check
              </label>
              <label className="ccow-control-group">
                <input
                  type="checkbox"
                  checked={cfg.requireOfflineFallback}
                  onChange={(e) => handleFieldChange(cfg.tier, { requireOfflineFallback: e.target.checked })}
                />
                Require offline/physical fallback channel
              </label>
              <small><strong>Escalation:</strong> {cfg.escalationAuthority}</small>
            </article>
          ))}
        </div>
      </div>

      <div className="ccow-panel">
        <h3>Allowed Workflow State Transitions</h3>
        <div className="ccow-table-wrap">
          <table className="ccow-table">
            <thead>
              <tr>
                <th>From Stage</th>
                <th>Allowed Next Stages &amp; Required Roles</th>
              </tr>
            </thead>
            <tbody>
              {WORKFLOW_STAGES.map((stage) => {
                const rules = WORKFLOW_TRANSITIONS[stage] || [];
                return (
                  <tr key={stage}>
                    <td><strong>{WORKFLOW_STAGE_META[stage].label}</strong></td>
                    <td>
                      {rules.length === 0 ? (
                        'Terminal state (create a new revision draft to update)'
                      ) : (
                        rules.map((r) => (
                          <div key={`${stage}-${r.to}`}>
                            → <strong>{WORKFLOW_STAGE_META[r.to].label}</strong> ({r.allowedRoles.join(', ')})
                            {r.enforceSoD ? ' [SoD enforced]' : ''}
                            {r.requireZeroBlockingAmbiguities ? ' [0 blocking ambiguities]' : ''}
                          </div>
                        ))
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="ccow-panel">
        <h3>Related Civic Help Setu Workflows</h3>
        <ul className="ccow-footer-links">
          {RELATED_ROUTES.map((item) => (
            <li key={item.path}>
              <Link to={item.path}><strong>{item.title}</strong></Link>
              <p className="ccow-skip-note">{item.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function IntakePrivacyPanel({
  records,
  onCreateDraft,
}) {
  const [serviceCode, setServiceCode] = useState('STA-MH-801');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [jurisdictionTier, setJurisdictionTier] = useState('state');
  const [stateCode, setStateCode] = useState('MH');
  const [ownerUnit, setOwnerUnit] = useState('State Citizen Guidance Cell');
  const [authorHandle, setAuthorHandle] = useState('DRAFT-90');
  const [ownerHandle, setOwnerHandle] = useState('OWN-90');
  const [sourceTitle, setSourceTitle] = useState('');
  const [authority, setAuthority] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [publishedDate, setPublishedDate] = useState('');
  const [effectiveDate, setEffectiveDate] = useState('');
  const [lastVerifiedDate, setLastVerifiedDate] = useState('');
  const [fallbackChannel, setFallbackChannel] = useState('District Facilitation Centre / CSC counter.');
  const [includeHindi, setIncludeHindi] = useState(true);
  const [draftErrors, setDraftErrors] = useState([]);
  const [draftNotice, setDraftNotice] = useState('');

  const [corrServiceCode, setCorrServiceCode] = useState(records[0]?.serviceCode || 'CEN-CPG-101');
  const [corrIssueType, setCorrIssueType] = useState('rule_update');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDesc, setCorrDesc] = useState('');
  const [corrOutput, setCorrOutput] = useState(null);
  const [corrErrors, setCorrErrors] = useState([]);

  const liveFindings = useMemo(() => scanSensitiveText(`${title} ${summary}`), [title, summary]);

  const handleDraftSubmit = (e) => {
    e.preventDefault();
    const res = onCreateDraft({
      serviceCode,
      title,
      summary,
      jurisdictionTier,
      stateCode,
      ownerUnit,
      authorHandle,
      ownerHandle,
      sourceTitle,
      authority,
      sourceUrl,
      publishedDate,
      effectiveDate,
      lastVerifiedDate,
      fallbackChannel,
      includeHindi,
    });
    if (!res.ok) {
      setDraftErrors(res.errors || ['Could not create draft.']);
      setDraftNotice('');
      return;
    }
    setDraftErrors([]);
    setTitle('');
    setSummary('');
    setSourceTitle('');
    setAuthority('');
    setSourceUrl('');
    setDraftNotice(
      res.redactions?.length > 0
        ? `Created local draft ${res.record.serviceCode} and auto-redacted ${res.redactions.length} sensitive pattern(s).`
        : `Created local draft ${res.record.serviceCode}. Open Review Workbench to run multi-review checks.`,
    );
  };

  const handleCorrectionSubmit = (e) => {
    e.preventDefault();
    const res = buildCorrectionDraft({
      serviceCode: corrServiceCode,
      issueType: corrIssueType,
      replacementUrl: corrUrl,
      description: corrDesc,
    });
    if (!res.ok) {
      setCorrErrors(res.errors || []);
      setCorrOutput(null);
      return;
    }
    setCorrErrors([]);
    setCorrOutput(res.draft);
  };

  return (
    <section aria-label="New draft intake and privacy safeguards">
      <div className="ccow-banner ccow-banner--disclaimer" role="note">
        <h3>Privacy-by-Design Rules</h3>
        <p>
          Never enter passwords, OTPs, API keys, Aadhaar/PAN, phone numbers, email addresses, bank accounts, or real citizen case files.
          All official URLs must use HTTPS and belong to the allowlisted hosts (for example <code>{ALLOWED_OFFICIAL_HOSTS.slice(0, 4).join(', ')}</code>).
        </p>
      </div>

      <div className="ccow-two-col">
        <form onSubmit={handleDraftSubmit} className="ccow-panel">
          <h2>Create Local Practice Draft</h2>
          {draftErrors.length > 0 && (
            <div className="ccow-banner ccow-banner--danger" role="alert">
              <ul className="ccow-error-list">
                {draftErrors.map((err) => <li key={err}>{err}</li>)}
              </ul>
            </div>
          )}
          {draftNotice && (
            <div className="ccow-banner ccow-banner--success" role="status">
              <p>{draftNotice}</p>
            </div>
          )}
          {liveFindings.length > 0 && (
            <div className="ccow-banner ccow-banner--warning" role="status">
              <p>
                Sensitive data detected (will be redacted on save):{' '}
                {liveFindings.map((f) => f.label).join(', ')}
              </p>
            </div>
          )}
          <div className="ccow-filter-row">
            <div className="ccow-field">
              <label htmlFor="ccow-new-code">Service code</label>
              <input id="ccow-new-code" className="ccow-input" value={serviceCode} onChange={(e) => setServiceCode(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-tier">Jurisdiction tier</label>
              <select id="ccow-new-tier" className="ccow-select" value={jurisdictionTier} onChange={(e) => setJurisdictionTier(e.target.value)}>
                {GOVERNANCE_TIERS.map((t) => <option key={t} value={t}>{GOVERNANCE_TIER_LABELS[t]}</option>)}
              </select>
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-state">State / Scope</label>
              <select id="ccow-new-state" className="ccow-select" value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
                {STATE_PROFILES.map((s) => <option key={s.code} value={s.code}>{s.label}</option>)}
              </select>
            </div>
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-new-title">Guidance title</label>
            <input id="ccow-new-title" className="ccow-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. State Domicile Certificate Checklist" />
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-new-summary">Plain-language summary</label>
            <textarea id="ccow-new-summary" className="ccow-textarea" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Summarize scope without implying official submission or requesting credentials..." />
          </div>
          <div className="ccow-filter-row">
            <div className="ccow-field">
              <label htmlFor="ccow-new-owner-unit">Owner unit</label>
              <input id="ccow-new-owner-unit" className="ccow-input" value={ownerUnit} onChange={(e) => setOwnerUnit(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-author-handle">Author handle (masked)</label>
              <input id="ccow-new-author-handle" className="ccow-input" value={authorHandle} onChange={(e) => setAuthorHandle(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-owner-handle">Owner handle (masked)</label>
              <input id="ccow-new-owner-handle" className="ccow-input" value={ownerHandle} onChange={(e) => setOwnerHandle(e.target.value)} />
            </div>
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-new-url">Official HTTPS source URL (allowlisted)</label>
            <input id="ccow-new-url" className="ccow-input" type="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="https://aaplesarkar.mahaonline.gov.in/" />
          </div>
          <div className="ccow-filter-row">
            <div className="ccow-field">
              <label htmlFor="ccow-new-src-title">Source title</label>
              <input id="ccow-new-src-title" className="ccow-input" value={sourceTitle} onChange={(e) => setSourceTitle(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-authority">Issuing authority</label>
              <input id="ccow-new-authority" className="ccow-input" value={authority} onChange={(e) => setAuthority(e.target.value)} />
            </div>
          </div>
          <div className="ccow-filter-row">
            <div className="ccow-field">
              <label htmlFor="ccow-new-pub-date">Published date</label>
              <input id="ccow-new-pub-date" className="ccow-input" type="date" value={publishedDate} onChange={(e) => setPublishedDate(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-eff-date">Effective date</label>
              <input id="ccow-new-eff-date" className="ccow-input" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
            </div>
            <div className="ccow-field">
              <label htmlFor="ccow-new-ver-date">Last verified date</label>
              <input id="ccow-new-ver-date" className="ccow-input" type="date" value={lastVerifiedDate} onChange={(e) => setLastVerifiedDate(e.target.value)} />
            </div>
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-new-fallback">Offline / physical fallback channel</label>
            <input id="ccow-new-fallback" className="ccow-input" value={fallbackChannel} onChange={(e) => setFallbackChannel(e.target.value)} />
          </div>
          <label className="ccow-control-group" style={{ marginBottom: '0.85rem' }}>
            <input type="checkbox" checked={includeHindi} onChange={(e) => setIncludeHindi(e.target.checked)} />
            Include Hindi legal-meaning check scope
          </label>
          <button type="submit" className="ccow-btn ccow-btn--primary">Save Local Draft</button>
        </form>

        <form onSubmit={handleCorrectionSubmit} className="ccow-panel">
          <h2>Source / Ownership Correction Draft</h2>
          <p className="ccow-skip-note">Generates a redacted JSON draft with <code>transmitted: false</code> for manual maintainer review.</p>
          {corrErrors.length > 0 && (
            <div className="ccow-banner ccow-banner--danger" role="alert">
              <ul className="ccow-error-list">
                {corrErrors.map((err) => <li key={err}>{err}</li>)}
              </ul>
            </div>
          )}
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-corr-code">Service record</label>
            <select id="ccow-corr-code" className="ccow-select" value={corrServiceCode} onChange={(e) => setCorrServiceCode(e.target.value)}>
              {records.map((rec) => <option key={rec.serviceCode} value={rec.serviceCode}>{rec.serviceCode} — {rec.title}</option>)}
            </select>
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-corr-type">Issue type</label>
            <select id="ccow-corr-type" className="ccow-select" value={corrIssueType} onChange={(e) => setCorrIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.65rem' }}>
            <label htmlFor="ccow-corr-url">Optional replacement official HTTPS URL</label>
            <input id="ccow-corr-url" className="ccow-input" type="url" value={corrUrl} onChange={(e) => setCorrUrl(e.target.value)} placeholder="https://pgportal.gov.in/" />
          </div>
          <div className="ccow-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="ccow-corr-desc">Factual correction description</label>
            <textarea id="ccow-corr-desc" className="ccow-textarea" value={corrDesc} onChange={(e) => setCorrDesc(e.target.value)} placeholder="Describe the updated circular, broken URL, or owner-unit change..." />
          </div>
          <button type="submit" className="ccow-btn ccow-btn--primary">Prepare Redacted Correction Draft</button>
          {corrOutput && (
            <pre className="ccow-pre" style={{ marginTop: '0.75rem' }}>
              {JSON.stringify(corrOutput, null, 2)}
            </pre>
          )}
        </form>
      </div>
    </section>
  );
}
