/**
 * @file EnginePanels.jsx
 * @description Accessible interactive panels for the Construction Worker Welfare
 * Benefit Portability & Renewal Engine (#7501).
 */

import { useState } from 'react';
import {
  BENEFIT_CATEGORIES,
  DEMO_CASES,
  JURISDICTION_LIST,
  ROLE_AUTHORITY_MATRIX,
} from './catalog.js';
import {
  canTransitionStage,
  isAmbiguityBlockingActive,
} from './engine.js';
import {
  PRIVACY_NOTICE_SUMMARY,
  detectSensitiveData,
  sanitizeUrl,
  validateNoSensitiveFieldsForExport,
} from './privacy.js';
import {
  AMBIGUITY_STATUSES,
  DECISION_BOUNDARIES,
  UNCERTAINTY_LEVELS,
  WORKFLOW_STAGES,
} from './schema.js';

function UncertaintyBadge({ level }) {
  const map = {
    confirmed_rule: { text: 'Confirmed Rule', cls: 'cwbp-badge-ok' },
    pending_verification: { text: 'Pending Verification', cls: 'cwbp-badge-warn' },
    ambiguous_source: { text: 'Ambiguous Source', cls: 'cwbp-badge-err' },
    conflicting_rules: { text: 'Conflicting Rules', cls: 'cwbp-badge-err' },
    stale_reference: { text: 'Stale Reference', cls: 'cwbp-badge-warn' },
    out_of_scope: { text: 'Out of Scope', cls: 'cwbp-badge-neutral' },
  };
  const info = map[level] || { text: level || 'Unknown', cls: 'cwbp-badge-neutral' };
  return <span className={`cwbp-badge ${info.cls}`}>{info.text}</span>;
}

function BoundaryBadge({ boundary }) {
  const isOfficial = boundary === DECISION_BOUNDARIES.OFFICIAL_AUTHORITY_DECISION;
  const labelMap = {
    [DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE]: 'Informational Guidance',
    [DECISION_BOUNDARIES.PREPARATION_CHECKLIST]: 'Preparation Checklist',
    [DECISION_BOUNDARIES.REVIEWER_TRIAGE_NOTE]: 'Reviewer Triage Note',
    [DECISION_BOUNDARIES.OFFICIAL_AUTHORITY_DECISION]: 'Official Authority Only (External)',
  };
  return (
    <span className={`cwbp-badge ${isOfficial ? 'cwbp-badge-err' : 'cwbp-badge-info'}`}>
      {labelMap[boundary] || boundary}
    </span>
  );
}

function FreshnessBadge({ status }) {
  const map = {
    fresh: { text: 'Fresh', cls: 'cwbp-badge-ok' },
    aging: { text: 'Aging', cls: 'cwbp-badge-warn' },
    stale: { text: 'Stale', cls: 'cwbp-badge-warn' },
    conflicting: { text: 'Conflict', cls: 'cwbp-badge-err' },
    unverified: { text: 'Unverified', cls: 'cwbp-badge-neutral' },
  };
  const info = map[status] || { text: status, cls: 'cwbp-badge-neutral' };
  return <span className={`cwbp-badge ${info.cls}`}>{info.text}</span>;
}

export function CaseSetupPanel({
  caseInput,
  evaluation,
  onFieldChange,
  onToggleBenefit,
  onLoadDemo,
}) {
  const { validation } = evaluation;
  const noteCheck = detectSensitiveData(caseInput.notes);

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-setup">
      <h2 id="cwbp-panel-setup">1. Case Setup, Jurisdiction & Portability Corridor</h2>
      <p className="cwbp-muted">
        Enter non-sensitive planning facts only. Do NOT enter Aadhaar, PAN, phone numbers, bank
        details, passwords, OTPs, or BOCW/e-Shram card numbers.
      </p>

      <div className="cwbp-card" style={{ marginBottom: '0.9rem' }}>
        <strong>Load invented practice case (no real people):</strong>
        <div className="cwbp-btn-row">
          {DEMO_CASES.map((demo) => (
            <button
              key={demo.id}
              type="button"
              className="cwbp-btn cwbp-btn-secondary"
              onClick={() => onLoadDemo(demo)}
            >
              {demo.label.split(':')[0]}
            </button>
          ))}
        </div>
      </div>

      {caseInput.worksiteEmergency && (
        <div className="cwbp-banner cwbp-banner-err" role="alert">
          <strong>Immediate Worksite Safety or Medical Emergency</strong>
          Seek emergency medical help (108 / 112) and notify the local District Labour Office
          immediately. Do not delay urgent care waiting for registration renewal or portability.
        </div>
      )}

      {caseInput.moneyDemanded && (
        <div className="cwbp-banner cwbp-banner-warn" role="alert">
          <strong>Possible Unauthorized Fee / Bribe Demand Flagged</strong>
          Do not pay informal fees to intermediaries. Statutory BOCW renewal fees are published
          only on official state board portals. This flag creates a blocking integrity review item
          in the Ambiguity Queue.
        </div>
      )}

      <div className="cwbp-grid-2">
        <div className="cwbp-field">
          <label htmlFor="cwbp-origin">Origin State / UT Welfare Board</label>
          <select
            id="cwbp-origin"
            className="cwbp-select"
            value={caseInput.originJurisdictionId}
            onChange={(e) => onFieldChange('originJurisdictionId', e.target.value)}
          >
            {JURISDICTION_LIST.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.boardShortName})
              </option>
            ))}
          </select>
          {validation.errors.originJurisdictionId && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.originJurisdictionId}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-destination">Destination State / UT Welfare Board</label>
          <select
            id="cwbp-destination"
            className="cwbp-select"
            disabled={!caseInput.isInterStateMove}
            value={caseInput.destinationJurisdictionId}
            onChange={(e) => onFieldChange('destinationJurisdictionId', e.target.value)}
          >
            {JURISDICTION_LIST.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.boardShortName})
              </option>
            ))}
          </select>
          {validation.errors.destinationJurisdictionId && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.destinationJurisdictionId}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-age">Worker Age (years)</label>
          <input
            id="cwbp-age"
            type="number"
            className="cwbp-input"
            value={caseInput.workerAge}
            onChange={(e) => onFieldChange('workerAge', e.target.value)}
            min={14}
            max={100}
            aria-invalid={Boolean(validation.errors.workerAge)}
          />
          {validation.errors.workerAge && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.workerAge}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-work-days">Construction Work Days (last 12 months)</label>
          <input
            id="cwbp-work-days"
            type="number"
            className="cwbp-input"
            value={caseInput.workedDaysLast12Months}
            onChange={(e) => onFieldChange('workedDaysLast12Months', e.target.value)}
            min={0}
            max={366}
            aria-invalid={Boolean(validation.errors.workedDaysLast12Months)}
          />
          {validation.errors.workedDaysLast12Months && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.workedDaysLast12Months}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-reg-status">Origin Registration Status</label>
          <select
            id="cwbp-reg-status"
            className="cwbp-select"
            value={caseInput.registrationStatus}
            onChange={(e) => onFieldChange('registrationStatus', e.target.value)}
          >
            <option value="active">Active</option>
            <option value="grace">Expired — Grace Period</option>
            <option value="lapsed">Lapsed</option>
            <option value="unregistered">Unregistered</option>
            <option value="unknown">Unknown / Needs Check</option>
          </select>
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-expiry-date">Card Expiry Date (YYYY-MM-DD)</label>
          <input
            id="cwbp-expiry-date"
            type="date"
            className="cwbp-input"
            value={caseInput.expiryDate}
            onChange={(e) => onFieldChange('expiryDate', e.target.value)}
            aria-invalid={Boolean(validation.errors.expiryDate)}
          />
          {validation.errors.expiryDate && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.expiryDate}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-last-renewal">Last Renewal Date (YYYY-MM-DD, optional)</label>
          <input
            id="cwbp-last-renewal"
            type="date"
            className="cwbp-input"
            value={caseInput.lastRenewalDate}
            onChange={(e) => onFieldChange('lastRenewalDate', e.target.value)}
          />
          {validation.errors.lastRenewalDate && (
            <span className="cwbp-field-error" role="alert">
              {validation.errors.lastRenewalDate}
            </span>
          )}
        </div>

        <div className="cwbp-field">
          <label htmlFor="cwbp-case-label">Non-Sensitive Case Label</label>
          <input
            id="cwbp-case-label"
            type="text"
            className="cwbp-input"
            value={caseInput.caseLabel}
            onChange={(e) => onFieldChange('caseLabel', e.target.value)}
            maxLength={140}
          />
        </div>
      </div>

      {validation.warnings.length > 0 && (
        <div className="cwbp-banner cwbp-banner-warn" role="status">
          <strong>Guidance Warning</strong>
          {validation.warnings.join(' ')}
        </div>
      )}

      <h3>Case Flags</h3>
      <div className="cwbp-grid-2">
        <div>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.isInterStateMove}
              onChange={(e) => onFieldChange('isInterStateMove', e.target.checked)}
            />
            <span>Inter-state move (evaluate portability between origin & destination boards)</span>
          </label>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.hasWorkCertificate}
              onChange={(e) => onFieldChange('hasWorkCertificate', e.target.checked)}
            />
            <span>90-day construction work certificate readiness confirmed offline</span>
          </label>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.hasActiveDestinationRegistration}
              onChange={(e) => onFieldChange('hasActiveDestinationRegistration', e.target.checked)}
            />
            <span>Worker already holds an active registration in destination state</span>
          </label>
        </div>
        <div>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.hasPendingClaimInOrigin}
              onChange={(e) => onFieldChange('hasPendingClaimInOrigin', e.target.checked)}
            />
            <span>Pending benefit claim exists in origin state board</span>
          </label>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.moneyDemanded}
              onChange={(e) => onFieldChange('moneyDemanded', e.target.checked)}
            />
            <span>Informal intermediary fee or bribe was demanded</span>
          </label>
          <label className="cwbp-checkbox-row">
            <input
              type="checkbox"
              checked={caseInput.worksiteEmergency}
              onChange={(e) => onFieldChange('worksiteEmergency', e.target.checked)}
            />
            <span>Active worksite injury or urgent medical emergency</span>
          </label>
        </div>
      </div>

      <h3>Benefit Categories to Check for Continuity</h3>
      <div className="cwbp-grid">
        {BENEFIT_CATEGORIES.map((benefit) => (
          <label key={benefit.id} className="cwbp-card cwbp-checkbox-row" style={{ margin: 0 }}>
            <input
              type="checkbox"
              checked={caseInput.requestedBenefitIds.includes(benefit.id)}
              onChange={() => onToggleBenefit(benefit.id)}
            />
            <span>
              <strong>{benefit.label}</strong>
              <br />
              <span className="cwbp-muted">Continuity risk: {benefit.continuityRisk}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="cwbp-field" style={{ marginTop: '0.9rem' }}>
        <label htmlFor="cwbp-notes">Optional Non-Sensitive Preparation Notes</label>
        <textarea
          id="cwbp-notes"
          className="cwbp-textarea"
          value={caseInput.notes}
          onChange={(e) => onFieldChange('notes', e.target.value)}
          placeholder="Example: Ask district office whether 2025 work days count toward renewal."
        />
        {noteCheck.hasSensitiveData && (
          <div className="cwbp-banner cwbp-banner-err" role="alert" style={{ marginTop: '0.45rem' }}>
            <strong>Privacy Redaction Active:</strong> Detected sensitive categories ({noteCheck.categories.join(', ')}).
            Remove personal identifiers, credentials, or card numbers before saving or exporting.
          </div>
        )}
      </div>
    </section>
  );
}

export function AssessmentPanel({ evaluation, checkedEvidenceLabels, onToggleEvidence }) {
  const { renewal, portability, origin, destination, sources } = evaluation;
  const officialOriginSource = sources.find((s) => s.id === origin.config.officialPortalSourceId);
  const officialDestSource = sources.find((s) => s.id === destination.config.officialPortalSourceId);

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-assessment">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
        <h2 id="cwbp-panel-assessment">2. Renewal & Portability Assessment</h2>
        <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
          <BoundaryBadge boundary={DECISION_BOUNDARIES.INFORMATIONAL_GUIDANCE} />
          <UncertaintyBadge level={evaluation.overallUncertainty} />
        </div>
      </div>
      <p className="cwbp-muted">
        Evaluated deterministically as of <strong>{evaluation.asOfDate}</strong>. This assessment is
        informational guidance only — not an official approval, rejection, or eligibility order.
      </p>

      <div className="cwbp-grid-2">
        <div className="cwbp-card-white">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <strong>Renewal Status ({origin.config.boardShortName})</strong>
            <UncertaintyBadge level={renewal.uncertainty} />
          </div>
          <h3 style={{ marginTop: '0.4rem' }}>{renewal.label}</h3>
          <p className="cwbp-muted" style={{ margin: '0.2rem 0' }}>
            Age Eligible: <strong>{renewal.ageEligible ? 'Yes' : 'No'}</strong> · 90-Day Threshold Met:{' '}
            <strong>{renewal.meetsWorkDaysThreshold ? 'Yes' : 'No'}</strong>
          </p>
          {renewal.daysToExpiry !== null && (
            <p className="cwbp-muted" style={{ margin: '0.2rem 0' }}>
              {renewal.daysToExpiry >= 0
                ? `${renewal.daysToExpiry} day(s) until expiry`
                : `${renewal.daysPastExpiry} day(s) past expiry (reference grace remaining: ${renewal.graceDaysRemaining} day(s))`}
            </p>
          )}
          <ul className="cwbp-list">
            {renewal.notes.map((n, idx) => (
              <li key={idx}>{n}</li>
            ))}
          </ul>
          <strong>Suggested Preparation Steps:</strong>
          <ul className="cwbp-list">
            {renewal.nextSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ul>
          {officialOriginSource && sanitizeUrl(officialOriginSource.url) && (
            <p style={{ marginBottom: 0 }}>
              <a
                href={sanitizeUrl(officialOriginSource.url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official {origin.config.boardShortName} portal
              </a>{' '}
              <span className="cwbp-muted">(verified {officialOriginSource.lastVerifiedDate})</span>
            </p>
          )}
        </div>

        <div className="cwbp-card-white">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
            <strong>Portability Status</strong>
            <UncertaintyBadge level={portability.uncertainty} />
          </div>
          <h3 style={{ marginTop: '0.4rem' }}>{portability.label}</h3>
          <p>{portability.summary}</p>
          <div className="cwbp-btn-row" style={{ marginTop: '0.35rem' }}>
            <span className={`cwbp-badge ${portability.dualRegistrationRisk ? 'cwbp-badge-err' : 'cwbp-badge-ok'}`}>
              Dual-Registration Risk: {portability.dualRegistrationRisk ? 'HIGH' : 'Low'}
            </span>
            <span className={`cwbp-badge ${portability.nocRequired ? 'cwbp-badge-warn' : 'cwbp-badge-info'}`}>
              NOC / Manual Check: {portability.nocRequired ? 'Expected' : 'Not Flagged'}
            </span>
            <span className={`cwbp-badge ${portability.cycleMismatch ? 'cwbp-badge-warn' : 'cwbp-badge-neutral'}`}>
              Cycle Mismatch: {portability.cycleMismatch ? 'Yes' : 'No'}
            </span>
          </div>
          {officialDestSource && sanitizeUrl(officialDestSource.url) && (
            <p style={{ marginBottom: 0, marginTop: '0.75rem' }}>
              <a
                href={sanitizeUrl(officialDestSource.url)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official {destination.config.boardShortName} portal
              </a>{' '}
              <span className="cwbp-muted">(verified {officialDestSource.lastVerifiedDate})</span>
            </p>
          )}
        </div>
      </div>

      <h3>Benefit-by-Benefit Continuity Matrix</h3>
      {portability.benefitMatrix.length === 0 ? (
        <p className="cwbp-muted">Select at least one benefit category in Step 1 to see continuity guidance.</p>
      ) : (
        <div className="cwbp-table-wrap">
          <table className="cwbp-table">
            <thead>
              <tr>
                <th>Benefit</th>
                <th>Risk</th>
                <th>Continuity Guidance</th>
                <th>Evidence Readiness (Local Checklist — No Uploads)</th>
              </tr>
            </thead>
            <tbody>
              {portability.benefitMatrix.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.label}</strong>
                  </td>
                  <td>
                    <span
                      className={`cwbp-badge ${
                        row.riskLevel === 'high'
                          ? 'cwbp-badge-err'
                          : row.riskLevel === 'medium'
                            ? 'cwbp-badge-warn'
                            : 'cwbp-badge-ok'
                      }`}
                    >
                      {row.riskLevel.toUpperCase()}
                    </span>
                  </td>
                  <td>{row.assessment}</td>
                  <td>
                    {row.requiredEvidenceLabels.map((lbl) => (
                      <label key={lbl} className="cwbp-checkbox-row" style={{ margin: '0.2rem 0' }}>
                        <input
                          type="checkbox"
                          checked={checkedEvidenceLabels.includes(lbl)}
                          onChange={() => onToggleEvidence(lbl)}
                        />
                        <span>{lbl}</span>
                      </label>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function WorkflowPanel({ evaluation, onTransitionStage, transitionMessage }) {
  const [rationale, setRationale] = useState('');
  const currentStage = evaluation.sanitizedInput.currentStage;
  const actorRole = evaluation.sanitizedInput.actorRole;
  const currentOrder = WORKFLOW_STAGES.find((s) => s.id === currentStage)?.order || 1;
  const blockingCount = evaluation.blockingAmbiguityCount;

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-workflow">
      <h2 id="cwbp-panel-workflow">3. Workflow Stages & Authority-Guarded Transitions</h2>
      <p className="cwbp-muted">
        Active role: <strong>{evaluation.roleMeta.label}</strong> · Blocking unresolved ambiguities:{' '}
        <strong>{blockingCount}</strong>. Transitions into Official Portal Handoff require zero
        blocking ambiguities.
      </p>

      {transitionMessage && (
        <div
          className={`cwbp-banner ${transitionMessage.ok ? 'cwbp-banner-ok' : 'cwbp-banner-err'}`}
          role={transitionMessage.ok ? 'status' : 'alert'}
        >
          {transitionMessage.text}
        </div>
      )}

      <ol className="cwbp-stepper">
        {WORKFLOW_STAGES.map((stage) => {
          const isCurrent = stage.id === currentStage;
          const isDone = stage.order < currentOrder;
          const check = canTransitionStage({
            currentStage,
            targetStage: stage.id,
            actorRole,
            openBlockingAmbiguities: blockingCount,
          });
          return (
            <li
              key={stage.id}
              className={`cwbp-step ${isCurrent ? 'cwbp-step-active' : ''} ${isDone ? 'cwbp-step-done' : ''}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.35rem', flexWrap: 'wrap' }}>
                <strong>
                  {stage.order}. {stage.label}
                </strong>
                {isCurrent && <span className="cwbp-badge cwbp-badge-info">Current</span>}
              </div>
              <p className="cwbp-muted" style={{ margin: '0.3rem 0' }}>
                {stage.description}
              </p>
              <div style={{ marginBottom: '0.45rem' }}>
                <BoundaryBadge boundary={stage.decisionBoundary} />
              </div>
              {!isCurrent && (
                <button
                  type="button"
                  className="cwbp-btn cwbp-btn-secondary"
                  disabled={!check.allowed}
                  title={check.reason}
                  onClick={() => {
                    onTransitionStage(stage.id, rationale);
                    setRationale('');
                  }}
                >
                  Move here
                </button>
              )}
              {!isCurrent && !check.allowed && (
                <p className="cwbp-muted" style={{ fontSize: '0.76rem', margin: '0.25rem 0 0' }}>
                  {check.reason}
                </p>
              )}
            </li>
          );
        })}
      </ol>

      <div className="cwbp-field">
        <label htmlFor="cwbp-stage-rationale">Transition Note (logged in version history, no personal data)</label>
        <input
          id="cwbp-stage-rationale"
          type="text"
          className="cwbp-input"
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
          placeholder="Example: Reviewed 90-day certificate readiness before ambiguity check."
          maxLength={240}
        />
      </div>
    </section>
  );
}

export function GovernancePanel({ evaluation, onApplyOverride, configMessage }) {
  const { origin, destination, roleMeta } = evaluation;
  const [targetId, setTargetId] = useState(destination.config.id);
  const [graceDays, setGraceDays] = useState(String(destination.config.gracePeriodDays));
  const [cycleMonths, setCycleMonths] = useState(String(destination.config.renewalCycleMonths));
  const [workDays, setWorkDays] = useState(String(destination.config.workDaysRequired));
  const [nocRequired, setNocRequired] = useState(Boolean(destination.config.interStateNocRequired));
  const [overrideRationale, setOverrideRationale] = useState('');

  const handleSelectTarget = (nextId) => {
    setTargetId(nextId);
    const chosen = JURISDICTION_LIST.find((j) => j.id === nextId);
    if (chosen) {
      setGraceDays(String(chosen.gracePeriodDays));
      setCycleMonths(String(chosen.renewalCycleMonths));
      setWorkDays(String(chosen.workDaysRequired));
      setNocRequired(Boolean(chosen.interStateNocRequired));
    }
  };

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-governance">
      <h2 id="cwbp-panel-governance">4. User Roles, Authority Matrix & Jurisdiction Configuration</h2>
      <p className="cwbp-muted">
        Explicitly distinguishes informational aid roles from statutory public authorities that hold
        official decision-making power.
      </p>

      <div className="cwbp-table-wrap">
        <table className="cwbp-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Scope Type</th>
              <th>Can Resolve Ambiguity</th>
              <th>Can Edit Config</th>
              <th>Official Decision Power</th>
              <th>Authority Boundary & Reporting</th>
            </tr>
          </thead>
          <tbody>
            {ROLE_AUTHORITY_MATRIX.map((role) => (
              <tr key={role.id}>
                <td>
                  <strong>{role.label}</strong>
                </td>
                <td>
                  <span
                    className={`cwbp-badge ${
                      role.scopeType === 'official_authority' ? 'cwbp-badge-err' : 'cwbp-badge-info'
                    }`}
                  >
                    {role.scopeType === 'official_authority' ? 'External Official' : 'Informational Aid'}
                  </span>
                </td>
                <td>{role.canResolveAmbiguity ? 'Yes' : 'No'}</td>
                <td>{role.canOverrideConfig ? 'Yes' : 'No'}</td>
                <td>{role.canClaimOfficialDecision ? 'Statutory Only (External)' : 'No'}</td>
                <td>
                  {role.authorityBoundary}
                  <div className="cwbp-muted" style={{ fontSize: '0.8rem' }}>
                    Reports to: {role.reportsTo}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Origin vs Destination Jurisdiction Rules</h3>
      <div className="cwbp-table-wrap">
        <table className="cwbp-table">
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Origin: {origin.config.boardShortName} ({origin.config.configVersion})</th>
              <th>Destination: {destination.config.boardShortName} ({destination.config.configVersion})</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Effective From</td>
              <td>{origin.config.effectiveFrom}</td>
              <td>{destination.config.effectiveFrom}</td>
            </tr>
            <tr>
              <td>Age Window</td>
              <td>{origin.config.ageMin}–{origin.config.ageMax} yrs</td>
              <td>{destination.config.ageMin}–{destination.config.ageMax} yrs</td>
            </tr>
            <tr>
              <td>Work Days Required</td>
              <td>{origin.config.workDaysRequired} days / {origin.config.workDaysWindowMonths} mo</td>
              <td>{destination.config.workDaysRequired} days / {destination.config.workDaysWindowMonths} mo</td>
            </tr>
            <tr>
              <td>Renewal Cycle</td>
              <td>{origin.config.renewalCycleMonths} months</td>
              <td>{destination.config.renewalCycleMonths} months</td>
            </tr>
            <tr>
              <td>Reference Grace Period</td>
              <td>{origin.config.gracePeriodDays} days</td>
              <td>{destination.config.gracePeriodDays} days</td>
            </tr>
            <tr>
              <td>Inter-State NOC / Manual Check</td>
              <td>{origin.config.interStateNocRequired ? 'Yes' : 'No'}</td>
              <td>{destination.config.interStateNocRequired ? 'Yes' : 'No'}</td>
            </tr>
            <tr>
              <td>Escalation Pathway</td>
              <td>{origin.config.escalationTierLabel}</td>
              <td>{destination.config.escalationTierLabel}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Local Jurisdiction Configuration Preview (Authorized Roles Only)</h3>
      <p className="cwbp-muted">
        Current role: <strong>{roleMeta.label}</strong>. Only Policy / Source Steward or State Board
        Nodal Officer can apply validated local rule overrides, and every override is recorded in
        Version History.
      </p>

      {configMessage && (
        <div
          className={`cwbp-banner ${configMessage.ok ? 'cwbp-banner-ok' : 'cwbp-banner-err'}`}
          role={configMessage.ok ? 'status' : 'alert'}
        >
          {configMessage.text}
        </div>
      )}

      <div className="cwbp-card">
        <div className="cwbp-grid">
          <div className="cwbp-field">
            <label htmlFor="cwbp-cfg-jurisdiction">Target Board</label>
            <select
              id="cwbp-cfg-jurisdiction"
              className="cwbp-select"
              value={targetId}
              onChange={(e) => handleSelectTarget(e.target.value)}
            >
              {JURISDICTION_LIST.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name} ({j.boardShortName})
                </option>
              ))}
            </select>
          </div>
          <div className="cwbp-field">
            <label htmlFor="cwbp-cfg-grace">Grace Period (days)</label>
            <input
              id="cwbp-cfg-grace"
              type="number"
              className="cwbp-input"
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
            />
          </div>
          <div className="cwbp-field">
            <label htmlFor="cwbp-cfg-cycle">Renewal Cycle (months)</label>
            <input
              id="cwbp-cfg-cycle"
              type="number"
              className="cwbp-input"
              value={cycleMonths}
              onChange={(e) => setCycleMonths(e.target.value)}
            />
          </div>
          <div className="cwbp-field">
            <label htmlFor="cwbp-cfg-workdays">Work Days Required</label>
            <input
              id="cwbp-cfg-workdays"
              type="number"
              className="cwbp-input"
              value={workDays}
              onChange={(e) => setWorkDays(e.target.value)}
            />
          </div>
        </div>
        <label className="cwbp-checkbox-row">
          <input
            type="checkbox"
            checked={nocRequired}
            onChange={(e) => setNocRequired(e.target.checked)}
          />
          <span>Require inter-state NOC / manual reconciliation flag</span>
        </label>
        <div className="cwbp-field" style={{ marginTop: '0.5rem' }}>
          <label htmlFor="cwbp-cfg-rationale">Official Circular / Override Rationale</label>
          <input
            id="cwbp-cfg-rationale"
            type="text"
            className="cwbp-input"
            value={overrideRationale}
            onChange={(e) => setOverrideRationale(e.target.value)}
            placeholder="Cite official circular date or verification note (no personal data)."
          />
        </div>
        <div className="cwbp-btn-row">
          <button
            type="button"
            className="cwbp-btn"
            onClick={() => {
              onApplyOverride(
                targetId,
                {
                  gracePeriodDays: Number(graceDays),
                  renewalCycleMonths: Number(cycleMonths),
                  workDaysRequired: Number(workDays),
                  interStateNocRequired: nocRequired,
                },
                overrideRationale,
              );
              setOverrideRationale('');
            }}
          >
            Validate & apply config override
          </button>
        </div>
      </div>
    </section>
  );
}

export function AmbiguityQueuePanel({ evaluation, onResolveAmbiguity, ambiguityMessage }) {
  const [filter, setFilter] = useState('all');
  const [draftRationales, setDraftRationales] = useState({});
  const [draftStatuses, setDraftStatuses] = useState({});
  const [draftOverrides, setDraftOverrides] = useState({});

  const filtered = evaluation.ambiguities.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'blocking') return isAmbiguityBlockingActive(item);
    return item.status === filter;
  });

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-ambiguity">
      <h2 id="cwbp-panel-ambiguity">5. Reviewer Ambiguity Queue</h2>
      <p className="cwbp-muted">
        Auto-detected rule conflicts, stale references, lapse edge cases, and dual-board overlap.
        Resolutions are recorded as <strong>reviewer triage notes</strong> (not official orders).
      </p>

      {ambiguityMessage && (
        <div
          className={`cwbp-banner ${ambiguityMessage.ok ? 'cwbp-banner-ok' : 'cwbp-banner-err'}`}
          role={ambiguityMessage.ok ? 'status' : 'alert'}
        >
          {ambiguityMessage.text}
        </div>
      )}

      <div className="cwbp-control-group" style={{ maxWidth: 260, marginBottom: '0.85rem' }}>
        <label htmlFor="cwbp-amb-filter">Filter ambiguity items</label>
        <select
          id="cwbp-amb-filter"
          className="cwbp-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All ({evaluation.ambiguities.length})</option>
          <option value="blocking">Blocking Active ({evaluation.blockingAmbiguityCount})</option>
          <option value={AMBIGUITY_STATUSES.OPEN}>Open</option>
          <option value={AMBIGUITY_STATUSES.RESOLVED_GUIDANCE}>Resolved Guidance</option>
          <option value={AMBIGUITY_STATUSES.ESCALATED_OFFICIAL}>Escalated to Official Authority</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="cwbp-card">
          <strong>No ambiguity items match this filter.</strong>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
          {filtered.map((item) => (
            <article key={item.id} className="cwbp-card-white">
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.45rem' }}>
                <strong>
                  {item.code}: {item.title}
                </strong>
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                  <span
                    className={`cwbp-badge ${
                      item.severity === 'blocking' || item.severity === 'high'
                        ? 'cwbp-badge-err'
                        : item.severity === 'medium'
                          ? 'cwbp-badge-warn'
                          : 'cwbp-badge-neutral'
                    }`}
                  >
                    Severity: {item.severity.toUpperCase()}
                  </span>
                  <span className="cwbp-badge cwbp-badge-info">Status: {item.status}</span>
                </div>
              </div>
              <p style={{ margin: '0.4rem 0' }}>{item.detail}</p>
              <p className="cwbp-muted" style={{ margin: '0.2rem 0 0.6rem' }}>
                Recommended action: {item.recommendedAction}
              </p>

              {item.resolutionRationale && (
                <div className="cwbp-banner cwbp-banner-ok" style={{ marginBottom: '0.6rem' }}>
                  <strong>Latest Reviewer Note ({item.resolvedByRole} · {item.updatedAt})</strong>
                  {item.resolutionRationale}
                  {item.uncertaintyOverride && ` [Uncertainty tag: ${item.uncertaintyOverride}]`}
                </div>
              )}

              <div className="cwbp-grid">
                <div className="cwbp-field">
                  <label htmlFor={`cwbp-amb-status-${item.id}`}>Reviewer Action</label>
                  <select
                    id={`cwbp-amb-status-${item.id}`}
                    className="cwbp-select"
                    value={draftStatuses[item.id] || AMBIGUITY_STATUSES.RESOLVED_GUIDANCE}
                    onChange={(e) =>
                      setDraftStatuses((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                  >
                    <option value={AMBIGUITY_STATUSES.UNDER_REVIEW}>Mark Under Review</option>
                    <option value={AMBIGUITY_STATUSES.RESOLVED_GUIDANCE}>Resolved (Guidance Note)</option>
                    <option value={AMBIGUITY_STATUSES.ESCALATED_OFFICIAL}>Escalate to Official Authority</option>
                    <option value={AMBIGUITY_STATUSES.DISMISSED_WITH_REASON}>Dismiss with Reason</option>
                  </select>
                </div>
                <div className="cwbp-field">
                  <label htmlFor={`cwbp-amb-unc-${item.id}`}>Uncertainty Override (Optional)</label>
                  <select
                    id={`cwbp-amb-unc-${item.id}`}
                    className="cwbp-select"
                    value={draftOverrides[item.id] || ''}
                    onChange={(e) =>
                      setDraftOverrides((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                  >
                    <option value="">No override</option>
                    {Object.values(UNCERTAINTY_LEVELS).map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="cwbp-field" style={{ marginTop: '0.5rem' }}>
                <label htmlFor={`cwbp-amb-rat-${item.id}`}>Reviewer Rationale (min 10 chars, non-sensitive)</label>
                <input
                  id={`cwbp-amb-rat-${item.id}`}
                  type="text"
                  className="cwbp-input"
                  value={draftRationales[item.id] || ''}
                  onChange={(e) =>
                    setDraftRationales((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder="Document circular reference or escalation guidance."
                />
              </div>

              <div className="cwbp-btn-row">
                <button
                  type="button"
                  className="cwbp-btn"
                  onClick={() => {
                    onResolveAmbiguity(
                      item.id,
                      draftStatuses[item.id] || AMBIGUITY_STATUSES.RESOLVED_GUIDANCE,
                      draftRationales[item.id] || '',
                      draftOverrides[item.id] || '',
                    );
                    setDraftRationales((prev) => ({ ...prev, [item.id]: '' }));
                  }}
                >
                  Record reviewer note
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
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-sources">
      <h2 id="cwbp-panel-sources">6. Official-Source Provenance & Version History</h2>
      <p className="cwbp-muted">
        Every rule links to an official public source with published date, last verification date,
        freshness status, and uncertainty classification.
      </p>

      <div className="cwbp-table-wrap">
        <table className="cwbp-table">
          <thead>
            <tr>
              <th>Official Source</th>
              <th>Published / Verified</th>
              <th>Freshness & Uncertainty</th>
              <th>Boundary & Status Note</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.sources.map((src) => {
              const safeHref = sanitizeUrl(src.url);
              return (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="cwbp-muted">{src.authority}</div>
                    {safeHref && (
                      <a href={safeHref} target="_blank" rel="noopener noreferrer">
                        Open official source
                      </a>
                    )}
                  </td>
                  <td>
                    <div>Published: {src.publishedDate}</div>
                    <div>Verified: {src.lastVerifiedDate}</div>
                    <div className="cwbp-muted">Window: {src.freshnessWindowDays} days</div>
                  </td>
                  <td>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', alignItems: 'flex-start' }}>
                      <FreshnessBadge status={src.freshnessStatus} />
                      <UncertaintyBadge level={src.uncertainty} />
                    </div>
                  </td>
                  <td>
                    <div style={{ marginBottom: '0.25rem' }}>
                      <BoundaryBadge boundary={src.decisionBoundary} />
                    </div>
                    <div>{src.warning || src.statusNote}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>Immutable Version History Ledger ({versionHistory.length} entries)</h3>
      <div className="cwbp-table-wrap">
        <table className="cwbp-table">
          <thead>
            <tr>
              <th>Timestamp</th>
              <th>Actor Role</th>
              <th>Action</th>
              <th>Summary & Rationale</th>
              <th>Boundary</th>
            </tr>
          </thead>
          <tbody>
            {versionHistory.map((entry) => (
              <tr key={entry.id}>
                <td>{entry.timestamp}</td>
                <td>{entry.actorRole}</td>
                <td>
                  <code>{entry.action}</code>
                </td>
                <td>
                  <strong>{entry.summary}</strong>
                  {entry.rationale && <div className="cwbp-muted">{entry.rationale}</div>}
                </td>
                <td>
                  <BoundaryBadge boundary={entry.boundary} />
                </td>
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
  exportSummary,
  consentGiven,
  onConsentChange,
  onSaveDraft,
  onClearDraft,
  storageMessage,
}) {
  const exportCheck = validateNoSensitiveFieldsForExport(exportSummary);
  const redactedFields = evaluation.redactedFields || [];

  return (
    <section className="cwbp-panel" aria-labelledby="cwbp-panel-privacy">
      <h2 id="cwbp-panel-privacy">7. Privacy-by-Design Inspector & Sanitized Export</h2>
      <div className="cwbp-banner">
        <strong>Privacy Guarantee</strong>
        {PRIVACY_NOTICE_SUMMARY.statement}
      </div>

      <div className="cwbp-grid">
        <div className="cwbp-card">
          <strong>Credentials Requested</strong>
          <div className="cwbp-badge cwbp-badge-ok" style={{ marginTop: '0.35rem' }}>
            ZERO (Never collected)
          </div>
        </div>
        <div className="cwbp-card">
          <strong>File Uploads Allowed</strong>
          <div className="cwbp-badge cwbp-badge-ok" style={{ marginTop: '0.35rem' }}>
            DISABLED (Checklists only)
          </div>
        </div>
        <div className="cwbp-card">
          <strong>Redacted Fields This Session</strong>
          <div style={{ marginTop: '0.35rem' }}>
            {redactedFields.length === 0 ? 'None' : redactedFields.join(', ')}
          </div>
        </div>
        <div className="cwbp-card">
          <strong>Export Safety Scan</strong>
          <div
            className={`cwbp-badge ${exportCheck.safe ? 'cwbp-badge-ok' : 'cwbp-badge-err'}`}
            style={{ marginTop: '0.35rem' }}
          >
            {exportCheck.safe ? 'PASS — No Sensitive Tokens' : `FLAGGED: ${exportCheck.categories.join(', ')}`}
          </div>
        </div>
      </div>

      <h3>Consent-Gated Local Browser Persistence</h3>
      <label className="cwbp-checkbox-row">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => onConsentChange(e.target.checked)}
        />
        <span>I consent to save this redacted, non-sensitive case locally in my browser only.</span>
      </label>
      <div className="cwbp-btn-row">
        <button type="button" className="cwbp-btn" onClick={onSaveDraft}>
          Save local draft
        </button>
        <button type="button" className="cwbp-btn cwbp-btn-danger" onClick={onClearDraft}>
          Clear saved data
        </button>
      </div>
      {storageMessage && (
        <div
          className={`cwbp-banner ${storageMessage.ok ? 'cwbp-banner-ok' : 'cwbp-banner-warn'}`}
          role="status"
          style={{ marginTop: '0.75rem' }}
        >
          {storageMessage.text}
        </div>
      )}

      <h3>Sanitized JSON Summary Preview</h3>
      <pre className="cwbp-code-box" tabIndex={0} aria-label="Sanitized export JSON summary">
        {JSON.stringify(exportSummary, null, 2)}
      </pre>
    </section>
  );
}
