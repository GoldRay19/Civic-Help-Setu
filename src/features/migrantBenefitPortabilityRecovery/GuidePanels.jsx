/**
 * @file GuidePanels.jsx
 * @description Accessible panel components for Migrant Worker Inter-State Benefit
 * Portability and Document Recovery (#6943).
 */

import { useState } from 'react';
import {
  AUTHORITY_TIERS,
  WORKFLOW_GOALS,
  DOC_ISSUE_TYPES,
  BENEFIT_PROGRAMS,
  RECOVERY_DOCUMENTS,
  STATE_PROFILES,
  STATUS_EXPLANATIONS,
  SAFETY_GUARDRAILS,
} from './catalog.js';
import { CORRECTION_ISSUE_TYPES, isOfficialHttpsUrl } from './schema.js';
import { buildCorrectionReportDraft, getEvaluatedSources } from './engine.js';
import { detectSensitiveData, redactSensitiveText } from './privacy.js';

function SourceMetaBlock({ source }) {
  if (!source) {
    return (
      <p className="mbpr-meta-line">
        <span className="mbpr-badge mbpr-badge--unavailable">[UNAVAILABLE]</span> No source metadata attached.
      </p>
    );
  }

  const effectiveState = source.status?.effectiveState || source.freshnessState || 'unavailable';
  const badgeText = source.status?.badge || '[UNAVAILABLE]';
  const safeUrl = isOfficialHttpsUrl(source.sourceUrl) ? source.sourceUrl : '';

  return (
    <div className="mbpr-meta-line" data-testid={`source-meta-${source.id}`}>
      <div className="mbpr-badges">
        <span className={`mbpr-badge mbpr-badge--${effectiveState}`}>{badgeText}</span>
        <span className="mbpr-badge">Rule {source.ruleVersion}</span>
        {source.dataKind === 'illustrative_demo' && (
          <span className="mbpr-badge mbpr-badge--demo">[ILLUSTRATIVE DEMO]</span>
        )}
      </div>
      <div>
        <strong>Authority:</strong> {source.authority} · <strong>Geography:</strong> {source.geography} ·{' '}
        <strong>Last verified:</strong> {source.lastVerifiedAt}
      </div>
      {safeUrl && (
        <div>
          <strong>Official source:</strong>{' '}
          <a
            className="mbpr-link"
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            {source.title} ({safeUrl})
          </a>
        </div>
      )}
      {source.status?.warning && (
        <div className="mbpr-error" role="note">
          {source.status.warning}
        </div>
      )}
    </div>
  );
}

function toggleArrayItem(list, id) {
  const arr = Array.isArray(list) ? list : [];
  return arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];
}

export function TriagePanel({ state, errors, onChange, lang }) {
  const isHi = lang === 'hi';

  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-triage-heading">
      <h2 id="mbpr-triage-heading">
        {isHi ? 'निर्णय चयन (व्यक्तिगत पहचान संख्या के बिना)' : 'Decision Triage (No Personal IDs Required)'}
      </h2>
      <p>
        {isHi
          ? 'सही मूल राज्य, कार्य राज्य और आवश्यक लाभ/दस्तावेज़ चुनें। यह टूल कोई सरकारी आवेदन नहीं भेजता।'
          : 'Select your origin (home) state, destination (current work) state, authority level, and goals. Do not enter Aadhaar, PAN, phone numbers, OTPs, or bank details.'}
      </p>

      <div className="mbpr-grid">
        <div className="mbpr-field">
          <label htmlFor="mbpr-origin-state">
            {isHi ? 'मूल (गृह) राज्य / केंद्रशासित प्रदेश' : 'Origin (Home) State / UT'}
          </label>
          <select
            id="mbpr-origin-state"
            className="mbpr-select"
            value={state.originStateId}
            onChange={(e) => onChange({ originStateId: e.target.value })}
            aria-invalid={Boolean(errors.originStateId)}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.originStateId && <span className="mbpr-error">{errors.originStateId}</span>}
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-destination-state">
            {isHi ? 'वर्तमान (कार्य) राज्य / केंद्रशासित प्रदेश' : 'Destination (Current Work) State / UT'}
          </label>
          <select
            id="mbpr-destination-state"
            className="mbpr-select"
            value={state.destinationStateId}
            onChange={(e) => onChange({ destinationStateId: e.target.value })}
            aria-invalid={Boolean(errors.destinationStateId)}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          {errors.destinationStateId && <span className="mbpr-error">{errors.destinationStateId}</span>}
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-tier">
            {isHi ? 'प्राथमिकता प्राधिकरण स्तर' : 'Preferred Authority Tier'}
          </label>
          <select
            id="mbpr-tier"
            className="mbpr-select"
            value={state.tierId}
            onChange={(e) => onChange({ tierId: e.target.value })}
          >
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {isHi ? t.labelHi : t.label}
              </option>
            ))}
          </select>
          {errors.tierId && <span className="mbpr-error">{errors.tierId}</span>}
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-area">{isHi ? 'स्थानीय क्षेत्र' : 'Local Area Type'}</label>
          <select
            id="mbpr-area"
            className="mbpr-select"
            value={state.areaType}
            onChange={(e) => onChange({ areaType: e.target.value })}
          >
            <option value="urban">{isHi ? 'शहरी (नगर निकाय / वार्ड)' : 'Urban (ULB / Municipal Ward)'}</option>
            <option value="rural">{isHi ? 'ग्रामीण (ग्राम पंचायत / ब्लॉक)' : 'Rural (Gram Panchayat / Block)'}</option>
          </select>
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-goal">{isHi ? 'आपका मुख्य उद्देश्य' : 'Workflow Goal'}</label>
          <select
            id="mbpr-goal"
            className="mbpr-select"
            value={state.workflowGoalId}
            onChange={(e) => onChange({ workflowGoalId: e.target.value })}
          >
            {WORKFLOW_GOALS.map((g) => (
              <option key={g.id} value={g.id}>
                {isHi ? g.labelHi : g.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-doc-issue">
            {isHi ? 'दस्तावेज़ समस्या प्रकार' : 'Document Issue Type'}
          </label>
          <select
            id="mbpr-doc-issue"
            className="mbpr-select"
            value={state.docIssueType}
            onChange={(e) => onChange({ docIssueType: e.target.value })}
          >
            {DOC_ISSUE_TYPES.map((d) => (
              <option key={d.id} value={d.id}>
                {isHi ? d.labelHi : d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-months">
            {isHi ? 'गंतव्य राज्य में बिताए महीने (वैकल्पिक)' : 'Months at Destination (optional)'}
          </label>
          <input
            id="mbpr-months"
            type="number"
            min="0"
            max="600"
            className="mbpr-input"
            value={state.monthsAtDestination}
            onChange={(e) => onChange({ monthsAtDestination: e.target.value })}
            aria-invalid={Boolean(errors.monthsAtDestination)}
          />
          {errors.monthsAtDestination && (
            <span className="mbpr-error">{errors.monthsAtDestination}</span>
          )}
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-last-update">
            {isHi ? 'अंतिम पोर्टल अपडेट तिथि (वैकल्पिक)' : 'Last Known Record Update Date (YYYY-MM-DD)'}
          </label>
          <input
            id="mbpr-last-update"
            type="text"
            placeholder="YYYY-MM-DD"
            className="mbpr-input"
            value={state.lastKnownUpdateDate}
            onChange={(e) => onChange({ lastKnownUpdateDate: e.target.value })}
            aria-invalid={Boolean(errors.lastKnownUpdateDate)}
          />
          {errors.lastKnownUpdateDate && (
            <span className="mbpr-error">{errors.lastKnownUpdateDate}</span>
          )}
        </div>
      </div>

      <fieldset className="mbpr-card" style={{ marginTop: '1rem' }}>
        <legend>
          <strong>{isHi ? 'कौन से लाभ जाँचने हैं?' : 'Benefits to Check for Portability'}</strong>
        </legend>
        <div className="mbpr-grid">
          {BENEFIT_PROGRAMS.map((b) => (
            <label key={b.id} className="mbpr-check-row">
              <input
                type="checkbox"
                checked={state.selectedBenefitIds.includes(b.id)}
                onChange={() =>
                  onChange({ selectedBenefitIds: toggleArrayItem(state.selectedBenefitIds, b.id) })
                }
              />
              <span>{isHi ? b.titleHi : b.title}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mbpr-card" style={{ marginTop: '1rem' }}>
        <legend>
          <strong>{isHi ? 'कौन से दस्तावेज़ पुनर्प्राप्त करने हैं?' : 'Documents to Recover or Update'}</strong>
        </legend>
        <div className="mbpr-grid">
          {RECOVERY_DOCUMENTS.map((d) => (
            <label key={d.id} className="mbpr-check-row">
              <input
                type="checkbox"
                checked={state.selectedRecoveryDocIds.includes(d.id)}
                onChange={() =>
                  onChange({
                    selectedRecoveryDocIds: toggleArrayItem(state.selectedRecoveryDocIds, d.id),
                  })
                }
              />
              <span>{isHi ? d.titleHi : d.title}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mbpr-card" style={{ marginTop: '1rem' }}>
        <legend>
          <strong>{isHi ? 'सुरक्षा एवं जोखिम जाँच' : 'Safety & Risk Checkpoints'}</strong>
        </legend>
        <div className="mbpr-stack">
          <label className="mbpr-check-row">
            <input
              type="checkbox"
              checked={state.documentWithheld}
              onChange={(e) => onChange({ documentWithheld: e.target.checked })}
            />
            <span>
              {isHi
                ? 'नियोक्ता / ठेकेदार ने मूल दस्तावेज़ रोक रखे हैं'
                : 'An employer or contractor is withholding original identity documents'}
            </span>
          </label>
          <label className="mbpr-check-row">
            <input
              type="checkbox"
              checked={state.agentFeeDemanded}
              onChange={(e) => onChange({ agentFeeDemanded: e.target.checked })}
            />
            <span>
              {isHi
                ? 'किसी एजेंट/बिचौलिए ने अवैध शुल्क या OTP माँगा है'
                : 'A middleman demanded unlawful fees, OTPs, or blank signed forms'}
            </span>
          </label>
          <label className="mbpr-check-row">
            <input
              type="checkbox"
              checked={state.emergencyIncident}
              onChange={(e) => onChange({ emergencyIncident: e.target.checked })}
            />
            <span>
              {isHi
                ? 'तत्काल सुरक्षा, चिकित्सा या आपातकालीन खतरा है'
                : 'Immediate physical danger, medical emergency, or missing child/person'}
            </span>
          </label>
        </div>
      </fieldset>
    </section>
  );
}

export function AuthorityPanel({ plan, lang }) {
  const isHi = lang === 'hi';

  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-authority-heading">
      <h2 id="mbpr-authority-heading">
        {isHi ? 'केंद्र, राज्य, जिला एवं स्थानीय प्राधिकरण' : 'Authorities & Benefit Portability Matrix'}
      </h2>
      <p>
        {isHi
          ? `चयनित मार्ग: ${plan.originState.name} -> ${plan.destinationState.name}`
          : `Selected corridor: ${plan.originState.name} -> ${plan.destinationState.name} (${plan.areaType}). Central records follow national rules; state welfare boards and domicile pensions do NOT automatically transfer.`}
      </p>

      {plan.dataWarnings.length > 0 && (
        <div className="mbpr-banner mbpr-banner--warning" role="alert">
          <strong>Transparent Data Quality Warnings:</strong>
          <ul>
            {plan.dataWarnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <h3>Four-Tier Authority Responsibilities</h3>
      <div className="mbpr-grid">
        {plan.tierDetails.map((tier) => (
          <article
            key={tier.id}
            className={`mbpr-card${tier.isSelected ? ' mbpr-card--active' : ''}`}
          >
            <h4>{isHi ? tier.labelHi : tier.label}</h4>
            <p>{tier.localNote}</p>
          </article>
        ))}
      </div>

      <h3 style={{ marginTop: '1.25rem' }}>Origin vs. Destination State Portals</h3>
      <div className="mbpr-grid">
        <article className="mbpr-card">
          <h4>Origin State: {plan.originState.name}</h4>
          <p>{plan.originState.portabilityNote}</p>
          <p className="mbpr-meta-line">
            <a className="mbpr-link" href={plan.originState.pdsUrl} target="_blank" rel="noopener noreferrer">
              {plan.originState.pdsPortalName}
            </a>{' '}
            ·{' '}
            <a className="mbpr-link" href={plan.originState.labourUrl} target="_blank" rel="noopener noreferrer">
              {plan.originState.labourPortalName}
            </a>{' '}
            ·{' '}
            <a className="mbpr-link" href={plan.originState.boardUrl} target="_blank" rel="noopener noreferrer">
              {plan.originState.boardPortalName}
            </a>
          </p>
          <SourceMetaBlock source={plan.originSource} />
        </article>

        <article className="mbpr-card">
          <h4>Destination State: {plan.destinationState.name}</h4>
          <p>{plan.destinationState.portabilityNote}</p>
          <p className="mbpr-meta-line">
            <a className="mbpr-link" href={plan.destinationState.pdsUrl} target="_blank" rel="noopener noreferrer">
              {plan.destinationState.pdsPortalName}
            </a>{' '}
            ·{' '}
            <a className="mbpr-link" href={plan.destinationState.labourUrl} target="_blank" rel="noopener noreferrer">
              {plan.destinationState.labourPortalName}
            </a>{' '}
            ·{' '}
            <a className="mbpr-link" href={plan.destinationState.boardUrl} target="_blank" rel="noopener noreferrer">
              {plan.destinationState.boardPortalName}
            </a>
          </p>
          <SourceMetaBlock source={plan.destinationSource} />
        </article>
      </div>

      <h3 style={{ marginTop: '1.25rem' }}>Benefit-by-Benefit Portability Rules</h3>
      <div className="mbpr-stack">
        {plan.benefitPlans.map((benefit) => (
          <article key={benefit.id} className="mbpr-card">
            <h4>{isHi ? benefit.titleHi : benefit.title}</h4>
            <div className="mbpr-badges">
              <span className="mbpr-badge">{benefit.portabilityBadge}</span>
              <span className="mbpr-badge">Tier: {benefit.authorityTier}</span>
            </div>
            <p>{benefit.routeSummary}</p>
            <p className="mbpr-meta-line">
              <strong>Important caveat:</strong> {benefit.caveat}
            </p>
            <SourceMetaBlock source={benefit.source} />
          </article>
        ))}
      </div>
    </section>
  );
}

export function DocumentsPanel({ plan, state, onChange, lang }) {
  const isHi = lang === 'hi';
  const noteCheck = detectSensitiveData(state.notes);

  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-docs-heading">
      <h2 id="mbpr-docs-heading">
        {isHi ? 'दस्तावेज़ तैयारी एवं पुनर्प्राप्ति मार्गदर्शन' : 'Document Recovery & Preparation Checklist'}
      </h2>
      <p>
        Zero file uploads are accepted here. Use official issuer portals directly, keep acknowledgements privately, and never share OTPs or full identity numbers.
      </p>

      <h3>Selected Document Recovery Pathways ({plan.docIssueType})</h3>
      <div className="mbpr-stack">
        {plan.recoveryPlans.map((doc) => (
          <article key={doc.id} className="mbpr-card">
            <h4>{isHi ? doc.titleHi : doc.title}</h4>
            <p>
              <strong>Digital channel:</strong> {doc.digitalChannel}
            </p>
            <p>
              <strong>Offline / local channel:</strong> {doc.offlineChannel}
            </p>
            <p className="mbpr-meta-line">
              <strong>Issue guidance:</strong> {doc.issueSpecificTip}
            </p>
            <SourceMetaBlock source={doc.source} />
          </article>
        ))}
      </div>

      <h3 style={{ marginTop: '1.25rem' }}>Preparation Checklist</h3>
      <div className="mbpr-stack">
        {plan.checklist.map((item) => (
          <label key={item.id} className="mbpr-check-row">
            <input
              type="checkbox"
              checked={state.checkedDocIds.includes(item.id)}
              onChange={() =>
                onChange({ checkedDocIds: toggleArrayItem(state.checkedDocIds, item.id) })
              }
            />
            <span>
              <strong>{item.required ? '[Required] ' : '[Optional] '}</strong>
              {item.label}
            </span>
          </label>
        ))}
      </div>

      <div className="mbpr-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="mbpr-notes">
          Personal Preparation Notes (auto-redacted before save/export — do not enter IDs or secrets)
        </label>
        <textarea
          id="mbpr-notes"
          className="mbpr-textarea"
          value={state.notes}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Example: Ask origin block RTPS counter about member correction hours."
        />
        {noteCheck.hasSensitive && (
          <p className="mbpr-error" role="alert">
            Sensitive pattern detected ({noteCheck.categories.join(', ')}). It will be redacted on save/export — please remove it.
          </p>
        )}
        {state.notes && (
          <p className="mbpr-meta-line">
            <strong>Redacted preview:</strong> {redactSensitiveText(state.notes)}
          </p>
        )}
      </div>
    </section>
  );
}

export function ProcessStatusPanel({ plan, state, errors, onChange }) {
  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-process-heading">
      <h2 id="mbpr-process-heading">Process Stages & Status Explanations</h2>

      <h3>Five-Stage Civic Workflow</h3>
      <div className="mbpr-stack">
        {plan.stages.map((stage) => (
          <label key={stage.id} className="mbpr-check-row">
            <input
              type="checkbox"
              checked={state.completedStageIds.includes(stage.id)}
              onChange={() =>
                onChange({
                  completedStageIds: toggleArrayItem(state.completedStageIds, stage.id),
                })
              }
            />
            <span>
              <strong>
                Stage {stage.order}: {stage.title}
              </strong>
              <br />
              {stage.description}
            </span>
          </label>
        ))}
      </div>

      <div className="mbpr-grid" style={{ marginTop: '1.25rem' }}>
        <div className="mbpr-field">
          <label htmlFor="mbpr-status-code">Current Application / Portal Status</label>
          <select
            id="mbpr-status-code"
            className="mbpr-select"
            value={state.currentStatusCode}
            onChange={(e) => onChange({ currentStatusCode: e.target.value })}
          >
            {STATUS_EXPLANATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-grievance-date">
            Grievance Submitted Date (optional, YYYY-MM-DD)
          </label>
          <input
            id="mbpr-grievance-date"
            type="text"
            placeholder="YYYY-MM-DD"
            className="mbpr-input"
            value={state.grievanceSubmittedDate}
            onChange={(e) => onChange({ grievanceSubmittedDate: e.target.value })}
            aria-invalid={Boolean(errors.grievanceSubmittedDate)}
          />
          {errors.grievanceSubmittedDate && (
            <span className="mbpr-error">{errors.grievanceSubmittedDate}</span>
          )}
        </div>
      </div>

      <article className="mbpr-card mbpr-card--active" style={{ marginTop: '1rem' }}>
        <h3>{plan.activeStatus.label}</h3>
        <p>
          <strong>What it means:</strong> {plan.activeStatus.meaning}
        </p>
        <p>
          <strong>Suggested safe next step:</strong> {plan.activeStatus.nextStep}
        </p>
        {plan.grievanceAgeDays !== null && (
          <p className="mbpr-meta-line">
            Days since recorded grievance date (relative to {plan.meta.referenceDate}):{' '}
            <strong>{plan.grievanceAgeDays}</strong>
          </p>
        )}
      </article>
    </section>
  );
}

export function EscalationPanel({ plan }) {
  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-escalation-heading">
      <h2 id="mbpr-escalation-heading">Safe Escalation Options & Guardrails</h2>

      {plan.safetyAlerts.map((alert) => (
        <div key={alert.id} className="mbpr-banner mbpr-banner--danger" role="alert">
          <strong>{alert.title}:</strong> {alert.message}
        </div>
      ))}

      <div className="mbpr-banner mbpr-banner--warning">
        <strong>{SAFETY_GUARDRAILS.emergency.title}:</strong> {SAFETY_GUARDRAILS.emergency.message}
      </div>

      <h3>Official Escalation Ladder</h3>
      <div className="mbpr-stack">
        {plan.escalations.map((step) => (
          <article key={step.level} className="mbpr-card">
            <h4>{step.level}</h4>
            <p>
              <strong>Authority:</strong> {step.authority}
            </p>
            <p>{step.action}</p>
            <SourceMetaBlock source={step.source} />
          </article>
        ))}
      </div>

      <div className="mbpr-banner mbpr-banner--privacy" style={{ marginTop: '1rem' }}>
        <strong>Anti-Fraud Note:</strong> {SAFETY_GUARDRAILS.agentFraud.message}
      </div>
    </section>
  );
}

export function SourcesPanel({ referenceDate }) {
  const [filterState, setFilterState] = useState('all');
  const sources = getEvaluatedSources(referenceDate).filter((s) =>
    filterState === 'all' ? true : s.status.effectiveState === filterState,
  );

  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-sources-heading">
      <h2 id="mbpr-sources-heading">Official Sources & Freshness Registry</h2>
      <p>
        Every verified snapshot older than 180 days relative to <strong>{referenceDate}</strong> is
        automatically marked <code>[OUTDATED]</code>. Conflicting, incomplete, unavailable, and
        illustrative demo entries are labeled explicitly.
      </p>

      <div className="mbpr-field" style={{ maxWidth: '280px', marginBottom: '1rem' }}>
        <label htmlFor="mbpr-source-filter">Filter by freshness state</label>
        <select
          id="mbpr-source-filter"
          className="mbpr-select"
          value={filterState}
          onChange={(e) => setFilterState(e.target.value)}
        >
          <option value="all">All sources</option>
          <option value="verified">Verified</option>
          <option value="outdated">Outdated (&gt;180 days)</option>
          <option value="conflicting">Conflicting</option>
          <option value="incomplete">Incomplete</option>
          <option value="unavailable">Unavailable</option>
        </select>
      </div>

      <ul className="mbpr-list">
        {sources.map((source) => (
          <li key={source.id} className="mbpr-card">
            <h4>{source.title}</h4>
            <SourceMetaBlock source={source} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CorrectionPanel() {
  const [form, setForm] = useState({
    issueType: 'outdated_url',
    geography: '',
    sourceUrl: '',
    summary: '',
  });
  const [result, setResult] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    setResult(buildCorrectionReportDraft(form));
  }

  return (
    <section className="mbpr-panel" aria-labelledby="mbpr-correction-heading">
      <h2 id="mbpr-correction-heading">Report a Source or Rule Correction (Local Draft Only)</h2>
      <p>
        Generates an unsent local JSON draft you can attach to a GitHub issue or pull request.
        Sensitive personal data is rejected automatically without echoing it back.
      </p>

      <form onSubmit={handleSubmit} className="mbpr-stack" noValidate>
        <div className="mbpr-grid">
          <div className="mbpr-field">
            <label htmlFor="mbpr-corr-type">Issue Type</label>
            <select
              id="mbpr-corr-type"
              className="mbpr-select"
              value={form.issueType}
              onChange={(e) => setForm({ ...form, issueType: e.target.value })}
            >
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="mbpr-field">
            <label htmlFor="mbpr-corr-geo">Affected Geography</label>
            <input
              id="mbpr-corr-geo"
              type="text"
              className="mbpr-input"
              placeholder="e.g., Delhi (NCT) or All India"
              value={form.geography}
              onChange={(e) => setForm({ ...form, geography: e.target.value })}
            />
          </div>
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-corr-url">Optional Official HTTPS URL</label>
          <input
            id="mbpr-corr-url"
            type="url"
            className="mbpr-input"
            placeholder="https://labour.delhi.gov.in/"
            value={form.sourceUrl}
            onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
          />
        </div>

        <div className="mbpr-field">
          <label htmlFor="mbpr-corr-summary">
            Issue Summary (minimum 15 chars, zero personal data)
          </label>
          <textarea
            id="mbpr-corr-summary"
            className="mbpr-textarea"
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            placeholder="Describe which rule version, authority, or portal URL needs updating."
          />
        </div>

        <div>
          <button type="submit" className="mbpr-btn mbpr-btn--primary">
            Generate local correction draft
          </button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="mbpr-banner mbpr-banner--danger" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Draft blocked — please fix:</strong>
          <ul>
            {result.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && (
        <div style={{ marginTop: '1rem' }} data-testid="correction-draft-output">
          <p className="mbpr-notice">
            Unsent local draft ready (nothing was transmitted from this browser).
          </p>
          <pre className="mbpr-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
