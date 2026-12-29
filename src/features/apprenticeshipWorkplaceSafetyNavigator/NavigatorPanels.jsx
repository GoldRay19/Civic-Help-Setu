/**
 * @file NavigatorPanels.jsx
 * @description Accessible, modular tab panels for:
 * Issue #7500 — Apprenticeship workplace safety complaint and authority navigator.
 */

import { useState } from 'react';
import { JURISDICTION_LIST, PRACTICE_CASES } from './catalog.js';
import { detectSensitivePatterns, redactSensitiveText } from './privacy.js';
import {
  AMBIGUITY_SEVERITY,
  AMBIGUITY_STATUS,
  APPRENTICESHIP_SCHEMES,
  BOUNDARY_LABELS,
  CONTRACT_STATUSES,
  ESTABLISHMENT_TYPES,
  FOLLOWUP_MILESTONES,
  HAZARD_CATEGORIES,
  USER_ROLES,
  WORKFLOW_STAGES,
} from './schema.js';
import { evaluateStageTransition } from './engine.js';

function freshnessBadgeClass(status) {
  if (status === 'fresh') return 'awsn-badge awsn-badge--ok';
  if (status === 'aging') return 'awsn-badge awsn-badge--info';
  if (status === 'stale' || status === 'stale_conflict' || status === 'invalid_url') {
    return 'awsn-badge awsn-badge--danger';
  }
  return 'awsn-badge awsn-badge--warn';
}

export function SafetyIntakePanel({
  caseInput,
  evaluation,
  onCaseChange,
  onLoadPracticeCase,
  onResetCase,
}) {
  const noteCheck = detectSensitivePatterns(caseInput.notes || '');

  return (
    <section aria-labelledby="awsn-intake-heading">
      <h2 id="awsn-intake-heading">1. Safety Triage &amp; Non-Sensitive Case Facts</h2>
      <p className="awsn-muted">
        Enter general workplace facts only. Never enter passwords, OTPs, Aadhaar, PAN, phone numbers,
        bank details, contract IDs, or personal names.
      </p>

      <div className="awsn-card awsn-card--alt" style={{ marginBottom: '1rem' }}>
        <strong>Load an invented practice case</strong>
        <div className="awsn-btn-row">
          {PRACTICE_CASES.map((pc) => (
            <button
              key={pc.id}
              type="button"
              className="awsn-btn"
              onClick={() => onLoadPracticeCase(pc)}
            >
              {pc.title}
            </button>
          ))}
          <button type="button" className="awsn-btn" onClick={onResetCase}>
            Reset defaults
          </button>
        </div>
      </div>

      {evaluation.validation.errors.length > 0 && (
        <div className="awsn-banner awsn-banner--danger" role="alert">
          <strong>Validation issues — please correct:</strong>
          <ul style={{ margin: '0.25rem 0 0 1.2rem' }}>
            {evaluation.validation.errors.map((err, idx) => (
              <li key={`${err.field}-${idx}`}>{err.message}</li>
            ))}
          </ul>
        </div>
      )}

      {evaluation.validation.warnings.length > 0 && (
        <div className="awsn-banner awsn-banner--warn" role="status">
          <strong>Safety &amp; rule alerts:</strong>
          <ul style={{ margin: '0.25rem 0 0 1.2rem' }}>
            {evaluation.validation.warnings.map((w, idx) => (
              <li key={`${w.field}-${idx}`}>{w.message}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="awsn-grid">
        <div className="awsn-field">
          <label htmlFor="awsn-jurisdiction">State / UT Jurisdiction</label>
          <select
            id="awsn-jurisdiction"
            value={caseInput.jurisdictionId}
            onChange={(e) => onCaseChange('jurisdictionId', e.target.value)}
          >
            {JURISDICTION_LIST.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.id})
              </option>
            ))}
            <option value="XX">Unconfigured State / UT (fallback demo)</option>
          </select>
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-establishment">Establishment Category</label>
          <select
            id="awsn-establishment"
            value={caseInput.establishmentType}
            onChange={(e) => onCaseChange('establishmentType', e.target.value)}
          >
            {ESTABLISHMENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-scheme">Apprenticeship Scheme</label>
          <select
            id="awsn-scheme"
            value={caseInput.scheme}
            onChange={(e) => onCaseChange('scheme', e.target.value)}
          >
            {APPRENTICESHIP_SCHEMES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-hazard">Primary Workplace Safety Issue</label>
          <select
            id="awsn-hazard"
            value={caseInput.hazardCategory}
            onChange={(e) => onCaseChange('hazardCategory', e.target.value)}
          >
            {HAZARD_CATEGORIES.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-contract">Contract Registration Status</label>
          <select
            id="awsn-contract"
            value={caseInput.contractStatus}
            onChange={(e) => onCaseChange('contractStatus', e.target.value)}
          >
            {CONTRACT_STATUSES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-incident-date">Approximate Incident Date</label>
          <input
            id="awsn-incident-date"
            type="date"
            value={caseInput.incidentDate}
            onChange={(e) => onCaseChange('incidentDate', e.target.value)}
          />
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-days-internal">Days Since Internal Notice</label>
          <input
            id="awsn-days-internal"
            type="number"
            min="0"
            max="3650"
            value={caseInput.daysSinceInternalReport}
            onChange={(e) => onCaseChange('daysSinceInternalReport', Number(e.target.value))}
          />
        </div>

        <div className="awsn-field">
          <label htmlFor="awsn-days-external">Days Since Official External Filing</label>
          <input
            id="awsn-days-external"
            type="number"
            min="0"
            max="3650"
            value={caseInput.daysSinceExternalFiling}
            onChange={(e) => onCaseChange('daysSinceExternalFiling', Number(e.target.value))}
          />
        </div>
      </div>

      <div className="awsn-checkbox-grid">
        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.immediateDanger)}
            onChange={(e) => onCaseChange('immediateDanger', e.target.checked)}
          />
          <span>Active immediate danger to life or safety (emergency banner)</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.injuryOccurred)}
            onChange={(e) => onCaseChange('injuryOccurred', e.target.checked)}
          />
          <span>Workplace injury occurred or medical care denied</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.minorApprentice)}
            onChange={(e) => onCaseChange('minorApprentice', e.target.checked)}
          />
          <span>Apprentice is under 18 years old (safeguarding rules)</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.retaliationRisk)}
            onChange={(e) => onCaseChange('retaliationRisk', e.target.checked)}
          />
          <span>Retaliation or termination threat after raising safety issue</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.multiStateEstablishment)}
            onChange={(e) => onCaseChange('multiStateEstablishment', e.target.checked)}
          />
          <span>Multi-state establishment (Central vs State sphere check)</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.internalReportAttempted)}
            onChange={(e) => onCaseChange('internalReportAttempted', e.target.checked)}
          />
          <span>Already reported internally (only if safe)</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.externalPortalFiled)}
            onChange={(e) => onCaseChange('externalPortalFiled', e.target.checked)}
          />
          <span>Already submitted directly on an official government portal</span>
        </label>

        <label className="awsn-check">
          <input
            type="checkbox"
            checked={Boolean(caseInput.guidanceBoundaryConfirmed)}
            onChange={(e) => onCaseChange('guidanceBoundaryConfirmed', e.target.checked)}
          />
          <span>
            <strong>I understand this is informational guidance only</strong> — not an official complaint submission or decision.
          </span>
        </label>
      </div>

      <div className="awsn-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="awsn-notes">Non-sensitive working notes (optional, local only)</label>
        <textarea
          id="awsn-notes"
          rows={3}
          maxLength={800}
          placeholder="Example: Workshop ventilation issue observed during morning shift. Avoid names, IDs, or phone numbers."
          value={caseInput.notes}
          onChange={(e) => onCaseChange('notes', e.target.value)}
        />
        <span className="awsn-field-hint">
          No credentials, IDs, phone numbers, or file uploads are accepted. Free text is automatically
          scanned and redacted before saving or exporting.
        </span>
      </div>

      {noteCheck.hasSensitive && (
        <div className="awsn-banner awsn-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
          <strong>Privacy warning — sensitive pattern detected ({noteCheck.findings.join(', ')})</strong>
          <p style={{ margin: '0.2rem 0 0.5rem' }}>
            Please remove personal IDs, contact details, or credentials. Values will be redacted before saving or exporting.
          </p>
          <button
            type="button"
            className="awsn-btn awsn-btn--danger"
            onClick={() => onCaseChange('notes', redactSensitiveText(caseInput.notes, { max: 800 }))}
          >
            Redact sensitive text now
          </button>
        </div>
      )}
    </section>
  );
}

export function AuthoritiesPanel({ evaluation }) {
  return (
    <section aria-labelledby="awsn-authorities-heading">
      <h2 id="awsn-authorities-heading">2. Routed Authorities &amp; Relationship Map</h2>
      <p className="awsn-muted">
        Authority routing reflects <strong>{evaluation.jurisdiction.config.name}</strong> (config v
        {evaluation.jurisdiction.config.configVersion}) — informational mapping only. Official
        submissions occur strictly outside this tool on verified government HTTPS portals.
      </p>

      <div className="awsn-banner awsn-banner--info" role="note">
        <strong>Indicative timeline guidance: {evaluation.escalation.label}</strong>
        <span>
          {evaluation.escalation.explanation} {evaluation.escalation.nextStep}
        </span>
      </div>

      {evaluation.jurisdiction.fallbackUsed && (
        <div className="awsn-banner awsn-banner--warn" role="status">
          <strong>Jurisdiction fallback active:</strong> No local overlay exists for this state/UT, so
          Central baseline rules ({evaluation.jurisdiction.resolvedFrom}) are shown. Confirm state
          inspectorate details before filing.
        </div>
      )}

      {evaluation.authorities.hasUncertaintyOrStale && (
        <div className="awsn-banner awsn-banner--warn" role="status">
          <strong>Source uncertainty / freshness alert:</strong> One or more routed authorities have an
          active statutory transition note or verification date past its freshness window.
        </div>
      )}

      <div className="awsn-card-list">
        {evaluation.authorities.nodes.map((auth) => (
          <article key={auth.id} className="awsn-card">
            <div className="awsn-card-head">
              <strong>{auth.name}</strong>
              <div className="awsn-badge-row">
                <span className="awsn-badge awsn-badge--info">{auth.relationshipLabel}</span>
                <span className="awsn-badge">{auth.jurisdictionLevel}</span>
                <span className={freshnessBadgeClass(auth.freshnessStatus)}>
                  {auth.freshnessLabel}
                </span>
              </div>
            </div>
            <p style={{ margin: '0.25rem 0' }}>{auth.roleSummary}</p>
            {auth.relationshipNote && (
              <p className="awsn-muted" style={{ margin: '0.2rem 0' }}>
                <strong>Relationship note:</strong> {auth.relationshipNote}
              </p>
            )}
            {auth.conflictNote && (
              <p style={{ margin: '0.25rem 0', color: '#92400e', fontSize: '0.88rem' }}>
                <strong>Uncertainty / transition note:</strong> {auth.conflictNote}
              </p>
            )}
            <div className="awsn-muted" style={{ marginTop: '0.4rem', fontSize: '0.82rem' }}>
              {auth.publishedDate && <span>Published: {auth.publishedDate} · </span>}
              {auth.lastVerifiedDate && <span>Last verified: {auth.lastVerifiedDate} · </span>}
              {auth.safeUrl ? (
                <a href={auth.safeUrl} target="_blank" rel="noopener noreferrer">
                  {auth.portalLabel} (official HTTPS)
                </a>
              ) : (
                <span>{auth.portalLabel}</span>
              )}
            </div>
          </article>
        ))}
      </div>

      <h3>Explicit Authority Relationships</h3>
      <div className="awsn-table-wrap">
        <table className="awsn-table">
          <thead>
            <tr>
              <th>From Authority</th>
              <th>Relationship Type</th>
              <th>To Authority</th>
              <th>Governance Note</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.authorities.edges.map((edge, idx) => (
              <tr key={`${edge.from}-${edge.to}-${idx}`}>
                <td>{edge.from}</td>
                <td>{edge.relation}</td>
                <td>{edge.to}</td>
                <td>{edge.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function WorkflowPanel({
  evaluation,
  currentStageId,
  milestoneIds,
  onTransitionStage,
  onToggleMilestone,
}) {
  const [transitionError, setTransitionError] = useState('');

  const handleMove = (targetStageId) => {
    const check = evaluateStageTransition({
      currentStageId,
      targetStageId,
      roleId: evaluation.role.id,
      ambiguitySummary: evaluation.ambiguities,
      guidanceBoundaryConfirmed: evaluation.caseData.guidanceBoundaryConfirmed,
    });
    if (!check.allowed) {
      setTransitionError(check.reason);
      return;
    }
    setTransitionError('');
    onTransitionStage(targetStageId);
  };

  return (
    <section aria-labelledby="awsn-workflow-heading">
      <h2 id="awsn-workflow-heading">3. Governed Workflow Stages</h2>
      <p className="awsn-muted">
        Active role: <strong>{evaluation.role.label}</strong> · Current boundary:{' '}
        <span className="awsn-badge awsn-badge--info">{evaluation.stageBoundary.label}</span>
      </p>

      {transitionError && (
        <div className="awsn-banner awsn-banner--danger" role="alert">
          <strong>Transition blocked:</strong> {transitionError}
        </div>
      )}

      {!evaluation.ambiguities.canProceedToOfficialHandoff && (
        <div className="awsn-banner awsn-banner--warn" role="status">
          <strong>Official Handoff Gate Active:</strong>{' '}
          {evaluation.ambiguities.blockingOpenCount} blocking ambiguit
          {evaluation.ambiguities.blockingOpenCount === 1 ? 'y' : 'ies'} must be resolved or escalated
          by a reviewer in Tab 5 before advancing to External Official Portal Handoff.
        </div>
      )}

      <div className="awsn-card-list">
        {WORKFLOW_STAGES.map((stage) => {
          const isCurrent = stage.id === currentStageId;
          const boundary = BOUNDARY_LABELS[stage.boundary];
          const check = evaluateStageTransition({
            currentStageId,
            targetStageId: stage.id,
            roleId: evaluation.role.id,
            ambiguitySummary: evaluation.ambiguities,
            guidanceBoundaryConfirmed: evaluation.caseData.guidanceBoundaryConfirmed,
          });
          return (
            <div
              key={stage.id}
              className={`awsn-stage-step ${isCurrent ? 'awsn-stage-step--active' : ''}`}
            >
              <div className="awsn-card-head">
                <strong>
                  Stage {stage.order}: {stage.title}
                </strong>
                <div className="awsn-badge-row">
                  <span className="awsn-badge awsn-badge--info">{boundary.label}</span>
                  {stage.requiresNoBlockingAmbiguities && (
                    <span className="awsn-badge awsn-badge--warn">Blocking-ambiguity gate</span>
                  )}
                  {isCurrent && <span className="awsn-badge awsn-badge--ok">Current Stage</span>}
                </div>
              </div>
              <p style={{ margin: '0.2rem 0' }}>{stage.description}</p>
              <p className="awsn-muted" style={{ margin: '0.15rem 0 0.45rem', fontSize: '0.82rem' }}>
                {boundary.description}
              </p>
              {!isCurrent && (
                <button
                  type="button"
                  className={`awsn-btn ${check.allowed ? 'awsn-btn--primary' : ''}`}
                  onClick={() => handleMove(stage.id)}
                >
                  {check.allowed ? `Move to ${stage.shortTitle}` : `Check gate: ${stage.shortTitle}`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      <h3>Non-Sensitive Follow-Up Milestones</h3>
      <div className="awsn-checkbox-grid">
        {FOLLOWUP_MILESTONES.map((m) => (
          <label key={m.id} className="awsn-check">
            <input
              type="checkbox"
              checked={milestoneIds.includes(m.id)}
              onChange={() => onToggleMilestone(m.id)}
            />
            <span>{m.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
}

export function GovernanceConfigPanel({
  evaluation,
  roleId,
  onRoleChange,
  onApplyOverride,
}) {
  const cfg = evaluation.jurisdiction.config;
  const [configVersion, setConfigVersion] = useState('1.3.0');
  const [effectiveFrom, setEffectiveFrom] = useState('2026-12-29');
  const [internalDays, setInternalDays] = useState(cfg.internalResponseIndicativeDays);
  const [externalDays, setExternalDays] = useState(cfg.externalFollowupIndicativeDays);
  const [escalationDays, setEscalationDays] = useState(cfg.escalationThresholdDays);
  const [feedback, setFeedback] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = onApplyOverride({
      jurisdictionId: cfg.id,
      patch: {
        configVersion,
        effectiveFrom,
        internalResponseIndicativeDays: Number(internalDays),
        externalFollowupIndicativeDays: Number(externalDays),
        escalationThresholdDays: Number(escalationDays),
      },
    });
    if (res.ok) {
      setFeedback({ type: 'ok', text: `Applied validated ${cfg.id} config override v${configVersion} and logged to Version History.` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  return (
    <section aria-labelledby="awsn-governance-heading">
      <h2 id="awsn-governance-heading">4. User Roles &amp; Jurisdiction Configuration</h2>
      <p className="awsn-muted">
        Informational-aid roles operate inside this workspace. External statutory authority roles are
        displayed strictly to model real-world jurisdiction boundaries.
      </p>

      <div className="awsn-field" style={{ maxWidth: 420, marginBottom: '1rem' }}>
        <label htmlFor="awsn-role-select">Active Workspace Role</label>
        <select
          id="awsn-role-select"
          value={roleId}
          onChange={(e) => onRoleChange(e.target.value)}
        >
          {USER_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} ({r.scope === 'external_statutory_authority' ? 'External Model' : 'In-App'})
            </option>
          ))}
        </select>
      </div>

      <div className="awsn-table-wrap">
        <table className="awsn-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Scope</th>
              <th>Resolve Ambiguity</th>
              <th>Modify Config</th>
              <th>Official Decision</th>
            </tr>
          </thead>
          <tbody>
            {USER_ROLES.map((r) => (
              <tr key={r.id}>
                <td>
                  <strong>{r.label}</strong>
                  <div className="awsn-muted" style={{ fontSize: '0.8rem' }}>{r.description}</div>
                </td>
                <td>{r.scope === 'external_statutory_authority' ? 'External Statutory' : 'Informational Aid'}</td>
                <td>{r.canResolveAmbiguity ? 'Yes' : 'No'}</td>
                <td>{r.canModifyConfig ? 'Yes' : 'No'}</td>
                <td>{r.canSubmitOfficialDecision ? 'External Only' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Active Jurisdiction Configuration: {cfg.name}</h3>
      <div className="awsn-card awsn-card--alt">
        <p style={{ margin: '0 0 0.35rem' }}>
          <strong>Version:</strong> {cfg.configVersion} · <strong>Effective from:</strong>{' '}
          {cfg.effectiveFrom}{' '}
          {evaluation.jurisdiction.isOverridden && (
            <span className="awsn-badge awsn-badge--warn">Local Steward Override Active</span>
          )}
        </p>
        <p style={{ margin: '0 0 0.3rem' }}>
          <strong>State Adviser:</strong> {cfg.stateAdviserBody}
        </p>
        <p style={{ margin: '0 0 0.3rem' }}>
          <strong>Safety Inspectorate:</strong> {cfg.safetyInspectorateName}
        </p>
        <p style={{ margin: '0 0 0.3rem' }}>
          <strong>Statutory Notes:</strong> {cfg.statutoryNotes}
        </p>
        {cfg.uncertaintyFlags?.length > 0 && (
          <ul style={{ margin: '0.35rem 0 0 1.2rem' }}>
            {cfg.uncertaintyFlags.map((flag, i) => (
              <li key={i} className="awsn-muted">{flag}</li>
            ))}
          </ul>
        )}
      </div>

      <h3>Apply Validated Config Override (Source Steward Only)</h3>
      {feedback && (
        <div className={`awsn-banner awsn-banner--${feedback.type}`} role={feedback.type === 'danger' ? 'alert' : 'status'}>
          {feedback.text}
        </div>
      )}
      <form onSubmit={handleSubmit} className="awsn-grid" noValidate>
        <div className="awsn-field">
          <label htmlFor="awsn-cfg-version">Config Version (semver)</label>
          <input
            id="awsn-cfg-version"
            type="text"
            value={configVersion}
            onChange={(e) => setConfigVersion(e.target.value)}
          />
        </div>
        <div className="awsn-field">
          <label htmlFor="awsn-cfg-effective">Effective From (YYYY-MM-DD)</label>
          <input
            id="awsn-cfg-effective"
            type="date"
            value={effectiveFrom}
            onChange={(e) => setEffectiveFrom(e.target.value)}
          />
        </div>
        <div className="awsn-field">
          <label htmlFor="awsn-cfg-internal">Internal Response Days (1–60)</label>
          <input
            id="awsn-cfg-internal"
            type="number"
            min="1"
            max="60"
            value={internalDays}
            onChange={(e) => setInternalDays(e.target.value)}
          />
        </div>
        <div className="awsn-field">
          <label htmlFor="awsn-cfg-external">External Follow-Up Days (3–120)</label>
          <input
            id="awsn-cfg-external"
            type="number"
            min="3"
            max="120"
            value={externalDays}
            onChange={(e) => setExternalDays(e.target.value)}
          />
        </div>
        <div className="awsn-field">
          <label htmlFor="awsn-cfg-escalation">Escalation Threshold Days</label>
          <input
            id="awsn-cfg-escalation"
            type="number"
            min="3"
            max="180"
            value={escalationDays}
            onChange={(e) => setEscalationDays(e.target.value)}
          />
        </div>
        <div className="awsn-field" style={{ justifyContent: 'flex-end' }}>
          <button type="submit" className="awsn-btn awsn-btn--primary">
            Apply config override
          </button>
        </div>
      </form>
    </section>
  );
}

export function AmbiguityQueuePanel({ evaluation, onAmbiguityAction }) {
  const [rationales, setRationales] = useState({});
  const [feedback, setFeedback] = useState(null);

  const runAction = (itemId, action) => {
    const rationale = rationales[itemId] || '';
    const res = onAmbiguityAction({ itemId, action, rationale });
    if (res.ok) {
      setFeedback({ type: 'ok', text: `Updated ${itemId} (${action}) and recorded audit entry.` });
    } else {
      setFeedback({ type: 'danger', text: res.error });
    }
  };

  return (
    <section aria-labelledby="awsn-ambiguity-heading">
      <h2 id="awsn-ambiguity-heading">5. Reviewer Ambiguity Queue</h2>
      <p className="awsn-muted">
        Active role: <strong>{evaluation.role.label}</strong> · Blocking open:{' '}
        <strong>{evaluation.ambiguities.blockingOpenCount}</strong> · Advisory open:{' '}
        <strong>{evaluation.ambiguities.advisoryOpenCount}</strong>
      </p>

      {feedback && (
        <div className={`awsn-banner awsn-banner--${feedback.type}`} role={feedback.type === 'danger' ? 'alert' : 'status'}>
          {feedback.text}
        </div>
      )}

      {evaluation.ambiguities.items.length === 0 ? (
        <div className="awsn-banner awsn-banner--ok">
          No active ambiguities detected for this configuration.
        </div>
      ) : (
        <div className="awsn-card-list">
          {evaluation.ambiguities.items.map((item) => (
            <article key={item.id} className="awsn-card">
              <div className="awsn-card-head">
                <strong>
                  {item.id}: {item.title}
                </strong>
                <div className="awsn-badge-row">
                  <span
                    className={
                      item.severity === AMBIGUITY_SEVERITY.BLOCKING
                        ? 'awsn-badge awsn-badge--danger'
                        : 'awsn-badge awsn-badge--warn'
                    }
                  >
                    {item.severity}
                  </span>
                  <span
                    className={
                      item.status === AMBIGUITY_STATUS.RESOLVED
                        ? 'awsn-badge awsn-badge--ok'
                        : 'awsn-badge'
                    }
                  >
                    {item.status}
                  </span>
                </div>
              </div>
              <p style={{ margin: '0.25rem 0' }}>{item.description}</p>
              {item.rationale && (
                <p className="awsn-muted" style={{ margin: '0.2rem 0' }}>
                  <strong>Recorded rationale ({item.reviewerRole}):</strong> {item.rationale}
                </p>
              )}
              <div className="awsn-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor={`awsn-rat-${item.id}`}>
                  Non-sensitive reviewer rationale (required ≥ 10 chars to resolve/escalate)
                </label>
                <input
                  id={`awsn-rat-${item.id}`}
                  type="text"
                  value={rationales[item.id] || ''}
                  placeholder="Document source check or routing decision (no personal data)"
                  onChange={(e) =>
                    setRationales((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                />
              </div>
              <div className="awsn-btn-row">
                <button
                  type="button"
                  className="awsn-btn"
                  onClick={() => runAction(item.id, 'start_review')}
                >
                  Mark under review
                </button>
                <button
                  type="button"
                  className="awsn-btn awsn-btn--primary"
                  onClick={() => runAction(item.id, 'resolve')}
                >
                  Resolve ambiguity
                </button>
                <button
                  type="button"
                  className="awsn-btn"
                  onClick={() => runAction(item.id, 'escalate')}
                >
                  Escalate to authority
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function SourcesHistoryPanel({ evaluation, versionHistory }) {
  return (
    <section aria-labelledby="awsn-sources-heading">
      <h2 id="awsn-sources-heading">6. Official-Source Provenance &amp; Version History</h2>
      <p className="awsn-muted">
        Reference evaluation date: <strong>{evaluation.referenceDate}</strong>. All links are
        verified HTTPS official sources with query strings stripped.
      </p>

      <h3>Official Source Registry ({evaluation.sources.length} records)</h3>
      <div className="awsn-table-wrap">
        <table className="awsn-table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Scope</th>
              <th>Published / Verified</th>
              <th>Freshness &amp; Uncertainty</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.sources.map((src) => (
              <tr key={src.id}>
                <td>
                  {src.freshness.safeUrl ? (
                    <a href={src.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                      {src.title}
                    </a>
                  ) : (
                    <span>{src.title}</span>
                  )}
                  <div className="awsn-muted" style={{ fontSize: '0.8rem' }}>{src.publisher}</div>
                </td>
                <td>{src.jurisdictionScope}</td>
                <td>
                  <div>Published: {src.publishedDate}</div>
                  <div>Verified: {src.lastVerifiedDate}</div>
                </td>
                <td>
                  <span className={freshnessBadgeClass(src.freshness.status)}>
                    {src.freshness.label}
                  </span>
                  {src.conflictNote && (
                    <div className="awsn-muted" style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>
                      {src.conflictNote}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Immutable Version History ({versionHistory.length} entries)</h3>
      <div className="awsn-table-wrap">
        <table className="awsn-table">
          <thead>
            <tr>
              <th>Version ID</th>
              <th>Actor Role</th>
              <th>Change Type</th>
              <th>Summary &amp; Diff</th>
              <th>Timestamp</th>
            </tr>
          </thead>
          <tbody>
            {[...versionHistory].reverse().map((entry) => (
              <tr key={entry.versionId}>
                <td><code>{entry.versionId}</code></td>
                <td>{entry.actorRole}</td>
                <td>{entry.changeType}</td>
                <td>
                  <div>{entry.summary}</div>
                  {entry.diffSummary && (
                    <div className="awsn-muted" style={{ fontSize: '0.8rem' }}>{entry.diffSummary}</div>
                  )}
                </td>
                <td>{entry.timestamp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function PrivacyExportPanel({
  evaluation,
  checkedItemIds,
  onToggleChecklist,
  consent,
  onConsentChange,
  storageStatus,
  onSaveLocal,
  onLoadLocal,
  onClearLocal,
  exportBundle,
}) {
  const [copyStatus, setCopyStatus] = useState('');

  const handleCopyJson = async () => {
    try {
      const text = JSON.stringify(exportBundle.payload, null, 2);
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyStatus('Copied sanitized JSON summary to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable — select and copy from the preview below.');
      }
    } catch {
      setCopyStatus('Copy blocked — select and copy from the preview below.');
    }
  };

  return (
    <section aria-labelledby="awsn-privacy-heading">
      <h2 id="awsn-privacy-heading">7. Privacy-Safe Readiness, Local Storage &amp; Export</h2>
      <p className="awsn-muted">
        Zero file uploads, zero passwords/OTPs, and zero server transmissions. Persistence is
        strictly opt-in and stored locally in your browser only.
      </p>

      <h3>Offline Evidence Readiness Checklist (no uploads)</h3>
      <div className="awsn-checkbox-grid">
        {evaluation.checklist.map((item) => (
          <label key={item.id} className="awsn-check">
            <input
              type="checkbox"
              checked={checkedItemIds.includes(item.id)}
              onChange={() => onToggleChecklist(item.id)}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>

      <h3>Consent-Gated Browser Storage</h3>
      <div className="awsn-card awsn-card--alt">
        <label className="awsn-check" style={{ background: '#ffffff' }}>
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => onConsentChange(e.target.checked)}
          />
          <span>
            I consent to store redacted, non-sensitive workspace state in this browser’s{' '}
            <code>localStorage</code>. I can clear it anytime.
          </span>
        </label>
        <div className="awsn-btn-row">
          <button type="button" className="awsn-btn awsn-btn--primary" onClick={onSaveLocal}>
            Save locally
          </button>
          <button type="button" className="awsn-btn" onClick={onLoadLocal}>
            Load saved
          </button>
          <button type="button" className="awsn-btn awsn-btn--danger" onClick={onClearLocal}>
            Clear saved data
          </button>
        </div>
        {storageStatus && (
          <p className="awsn-muted" role="status" style={{ marginTop: '0.5rem' }}>
            {storageStatus}
          </p>
        )}
      </div>

      <h3>Sanitized JSON Summary Preview</h3>
      <div
        className={`awsn-banner ${exportBundle.safetyAudit.safe ? 'awsn-banner--ok' : 'awsn-banner--danger'}`}
        role="status"
      >
        <strong>
          Privacy safety scan: {exportBundle.safetyAudit.safe ? 'PASS — zero sensitive patterns detected' : 'WARNING — review flagged patterns'}
        </strong>
        {!exportBundle.safetyAudit.safe && (
          <span>Findings: {exportBundle.safetyAudit.findings.join(', ')}</span>
        )}
      </div>
      <div className="awsn-btn-row" style={{ marginBottom: '0.6rem' }}>
        <button type="button" className="awsn-btn" onClick={handleCopyJson}>
          Copy sanitized summary
        </button>
        {copyStatus && <span className="awsn-muted">{copyStatus}</span>}
      </div>
      <pre className="awsn-pre">{JSON.stringify(exportBundle.payload, null, 2)}</pre>
    </section>
  );
}
