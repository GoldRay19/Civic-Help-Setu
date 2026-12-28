/**
 * @file TrackerPanels.jsx
 * @description Accessible, modular tab panels for Construction Worker Welfare
 * Board Registration and Benefit Claim Tracker (#6944).
 * Zero file uploads, zero raw HTML injection, strict HTTPS official links.
 */

import { useState } from 'react';
import {
  TIERS,
  JURISDICTIONS,
  WORKER_TRADES,
  WORKFLOW_TASKS,
  BENEFIT_CATEGORIES,
  STATUS_EXPLANATIONS,
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import { CORRECTION_ISSUE_TYPES, isOfficialUrl } from './schema.js';
import { filterSources, buildCorrectionReportDraft } from './engine.js';
import { detectSensitiveData } from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

function FreshnessBadge({ state, copy }) {
  const safeState = ['verified', 'conflicting', 'incomplete', 'unavailable', 'outdated'].includes(state)
    ? state
    : 'unavailable';
  const label = copy.freshnessLabels[safeState] || `[${safeState.toUpperCase()}]`;
  return <span className={`cwb-badge cwb-badge--${safeState}`}>{label}</span>;
}

function OfficialSourceLink({ url, label }) {
  if (!url || !isOfficialUrl(url)) {
    return <span className="cwb-meta">Official URL unavailable — confirm with your District Labour Office.</span>;
  }
  return (
    <a className="cwb-link" href={url} target="_blank" rel="noopener noreferrer">
      {label || url}
    </a>
  );
}

export function TriagePanel({ state, updateState, plan, validationErrors }) {
  const renewalInputError = validationErrors.length > 0;
  return (
    <section className="cwb-panel" aria-labelledby="cwb-triage-heading">
      <h2 id="cwb-triage-heading">1. Scope, Jurisdiction &amp; Decision Triage</h2>
      <p className="cwb-meta">
        Answer non-sensitive questions below to route to the right authority tier, document checklist,
        and source freshness warnings. Do not enter Aadhaar, PAN, phone, bank details, or real names.
      </p>

      <div className="cwb-grid">
        <div className="cwb-field">
          <label htmlFor="cwb-jurisdiction">State / Union Territory (Workplace)</label>
          <select
            id="cwb-jurisdiction"
            className="cwb-select"
            value={state.jurisdictionId}
            onChange={(e) => updateState({ jurisdictionId: e.target.value })}
          >
            {JURISDICTIONS.map((j) => (
              <option key={j.id} value={j.id}>
                {j.name} ({j.shortCode})
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-tier">Primary Level to Inspect</label>
          <select
            id="cwb-tier"
            className="cwb-select"
            value={state.tierId}
            onChange={(e) => updateState({ tierId: e.target.value })}
          >
            {TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-area">Area Type</label>
          <select
            id="cwb-area"
            className="cwb-select"
            value={state.areaType}
            onChange={(e) => updateState({ areaType: e.target.value })}
          >
            <option value="urban">Urban (Municipal Corporation / ULB / Ward)</option>
            <option value="rural">Rural (Gram Panchayat / Block)</option>
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-trade">Construction Trade / Occupation</label>
          <select
            id="cwb-trade"
            className="cwb-select"
            value={state.tradeId}
            onChange={(e) => updateState({ tradeId: e.target.value })}
          >
            {WORKER_TRADES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-workflow">Workflow Goal</label>
          <select
            id="cwb-workflow"
            className="cwb-select"
            value={state.workflowId}
            onChange={(e) => updateState({ workflowId: e.target.value })}
          >
            {WORKFLOW_TASKS.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-benefit">Benefit Category (if claiming)</label>
          <select
            id="cwb-benefit"
            className="cwb-select"
            value={state.benefitCategoryId}
            onChange={(e) => updateState({ benefitCategoryId: e.target.value })}
          >
            {BENEFIT_CATEGORIES.map((b) => (
              <option key={b.id} value={b.id}>
                {b.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-age">Worker Age (optional, 14–100)</label>
          <input
            id="cwb-age"
            type="number"
            min="14"
            max="100"
            className="cwb-input"
            value={state.workerAge}
            onChange={(e) => updateState({ workerAge: e.target.value })}
            placeholder="e.g., 32"
          />
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-days">Construction Work Days in Last 12 Months (optional)</label>
          <input
            id="cwb-days"
            type="number"
            min="0"
            max="366"
            className="cwb-input"
            value={state.workedDaysLast12Months}
            onChange={(e) => updateState({ workedDaysLast12Months: e.target.value })}
            placeholder="e.g., 90"
          />
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-last-renewal">Last Registration / Renewal Date (optional)</label>
          <input
            id="cwb-last-renewal"
            type="date"
            className="cwb-input"
            value={state.lastRenewalDate}
            onChange={(e) => updateState({ lastRenewalDate: e.target.value })}
          />
        </div>
      </div>

      {renewalInputError && (
        <div className="cwb-banner cwb-banner--warning" role="alert" style={{ marginTop: '0.9rem' }}>
          <h3>Input Validation</h3>
          <ul className="cwb-list">
            {validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <h3>Key Decision Points</h3>
      <div className="cwb-grid">
        <label className="cwb-check-row">
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={state.hasActiveCard}
            onChange={(e) => updateState({ hasActiveCard: e.target.checked })}
          />
          <span>I already hold a State BOCW Labour Card</span>
        </label>

        <label className="cwb-check-row">
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={state.hasWorkCert}
            onChange={(e) => updateState({ hasWorkCert: e.target.checked })}
          />
          <span>I have a 90-day construction work certificate</span>
        </label>

        <label className="cwb-check-row">
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={state.interStateMigration}
            onChange={(e) => updateState({ interStateMigration: e.target.checked })}
          />
          <span>Moving or worked across different states</span>
        </label>

        <label className="cwb-check-row">
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={state.moneyDemanded}
            onChange={(e) => updateState({ moneyDemanded: e.target.checked })}
          />
          <span>Unofficial cash fee / bribe demanded or OTP requested</span>
        </label>

        <label className="cwb-check-row">
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={state.emergencyIncident}
            onChange={(e) => updateState({ emergencyIncident: e.target.checked })}
          />
          <span>Active worksite injury or urgent medical emergency</span>
        </label>
      </div>

      <div className="cwb-card cwb-card--highlight" style={{ marginTop: '1rem' }}>
        <h3>Renewal Window Comparison (Informational Only)</h3>
        <p>{plan.renewalWindow.message}</p>
        <p className="cwb-meta">
          Published rule note: {plan.jurisdiction.workDaysRule}
        </p>
      </div>

      {plan.advisoryFlags.length > 0 && (
        <div style={{ marginTop: '1rem' }}>
          <h3>Decision Advisories</h3>
          {plan.advisoryFlags.map((flag) => (
            <div
              key={flag.code}
              className={`cwb-banner ${
                flag.severity === 'critical'
                  ? 'cwb-banner--critical'
                  : flag.severity === 'warning'
                    ? 'cwb-banner--warning'
                    : ''
              }`}
              role={flag.severity === 'critical' ? 'alert' : 'status'}
            >
              <p>{flag.message}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function AuthorityPanel({ state, plan, copy }) {
  const { jurisdiction } = plan;
  return (
    <section className="cwb-panel" aria-labelledby="cwb-authority-heading">
      <h2 id="cwb-authority-heading">2. Central, State, District &amp; Local-Body Authority Map</h2>
      <p>
        Selected workplace jurisdiction: <strong>{jurisdiction.name}</strong> ({state.areaType === 'rural' ? 'Rural / Gram Panchayat' : 'Urban / Municipal ULB'}).
      </p>

      <div className="cwb-card cwb-card--highlight" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
          <h3 style={{ margin: 0 }}>{jurisdiction.boardName}</h3>
          <FreshnessBadge state={jurisdiction.dataStatus} copy={copy} />
        </div>
        <p><strong>Portal / Channel:</strong> {jurisdiction.portalLabel}</p>
        <p><strong>Renewal Cycle:</strong> {jurisdiction.renewalCycleMonths ? `${jurisdiction.renewalCycleMonths} months` : 'Unavailable — confirm locally'}</p>
        <p><strong>Grace Period:</strong> {jurisdiction.gracePeriodDays !== null ? `${jurisdiction.gracePeriodDays} days` : 'Not confirmed — verify with District Labour Office'}</p>
        <p><strong>Fee Summary:</strong> {jurisdiction.feeSummary}</p>
        <p><strong>First Officer:</strong> {jurisdiction.firstOfficer}</p>
        <p><strong>Appellate Officer:</strong> {jurisdiction.appellateOfficer}</p>
        <p className="cwb-meta"><strong>Statutory Basis:</strong> {jurisdiction.statutoryBasis}</p>
        <p className="cwb-meta">{jurisdiction.statusNote}</p>
      </div>

      <h3>Four-Tier Role Breakdown</h3>
      <div className="cwb-grid">
        {TIERS.map((tier) => (
          <article
            key={tier.id}
            className={`cwb-card ${state.tierId === tier.id ? 'cwb-card--highlight' : ''}`}
          >
            <h3>{tier.label}</h3>
            <p className="cwb-meta">{tier.scope}</p>
            <p>{tier.summary}</p>
            {tier.id === 'local_body' && (
              <p className="cwb-meta">
                Local focus: {state.areaType === 'rural' ? 'Gram Pradhan / Gram Panchayat & rural CSC' : 'Municipal Ward Officer / ULB & urban CSC'}.
              </p>
            )}
          </article>
        ))}
      </div>

      <h3>Official Point-of-Use Sources for {jurisdiction.name}</h3>
      <div className="cwb-grid">
        {plan.sources.map((src) => (
          <article key={src.id} className="cwb-card">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '0.35rem' }}>
              <FreshnessBadge state={src.evaluation.effectiveState} copy={copy} />
              {src.dataKind === 'illustrative_demo' && (
                <span className="cwb-badge cwb-badge--demo">DEMO EXAMPLE</span>
              )}
            </div>
            <h3>{src.title}</h3>
            <p className="cwb-meta">
              {src.authority} · {src.geography} · Rule: {src.ruleVersion} · Verified: {src.lastVerifiedAt}
            </p>
            <p>{src.summary}</p>
            {src.evaluation.warning && (
              <p className="cwb-meta"><strong>Notice:</strong> {src.evaluation.warning}</p>
            )}
            <OfficialSourceLink url={src.sourceUrl} label="Open official portal" />
          </article>
        ))}
      </div>
    </section>
  );
}

export function DocumentsPanel({ state, updateState, plan }) {
  const { checklist } = plan;
  const pct =
    checklist.requiredCount > 0
      ? Math.round((checklist.requiredChecked / checklist.requiredCount) * 100)
      : 0;
  const noteSensitive = detectSensitiveData(state.notes || '');

  function toggleDoc(docId) {
    const current = new Set(state.checkedDocIds || []);
    if (current.has(docId)) {
      current.delete(docId);
    } else {
      current.add(docId);
    }
    updateState({ checkedDocIds: Array.from(current) });
  }

  return (
    <section className="cwb-panel" aria-labelledby="cwb-docs-heading">
      <h2 id="cwb-docs-heading">3. Document Preparation Checklist (Zero Uploads)</h2>
      <p className="cwb-meta">
        Tailored for <strong>{plan.workflow.label}</strong> in <strong>{plan.jurisdiction.name}</strong>.
        Keep original documents offline and submit them only on the official portal or at an authorized office.
      </p>

      <div className="cwb-progress-wrap" aria-live="polite">
        <p style={{ margin: '0 0 0.35rem', fontWeight: 600 }}>
          Required items prepared: {checklist.requiredChecked} / {checklist.requiredCount} ({pct}%)
        </p>
        <div
          className="cwb-progress-bar"
          role="progressbar"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Document preparation progress"
        >
          <div className="cwb-progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="cwb-meta">{checklist.readinessNote}</p>
      </div>

      <div style={{ display: 'grid', gap: '0.65rem' }}>
        {checklist.items.map((item) => (
          <div key={item.id} className="cwb-card">
            <label className="cwb-check-row" style={{ border: 'none', padding: 0, background: 'transparent' }}>
              <input
                type="checkbox"
                className="cwb-checkbox"
                checked={item.checked}
                onChange={() => toggleDoc(item.id)}
              />
              <span>
                <strong>{item.title}</strong>{' '}
                <span className="cwb-meta">({item.optional ? 'Optional' : 'Required'})</span>
              </span>
            </label>
            <p style={{ marginLeft: '1.9rem' }}>{item.detail}</p>
            {item.acceptedIssuers && (
              <div style={{ marginLeft: '1.9rem', marginTop: '0.35rem' }}>
                <p className="cwb-meta"><strong>Accepted issuers documented for {plan.jurisdiction.name}:</strong></p>
                <ul className="cwb-list">
                  {item.acceptedIssuers.map((issuer) => (
                    <li key={issuer.id} className="cwb-meta">
                      <strong>{issuer.label}:</strong> {issuer.note}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="cwb-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="cwb-prep-notes">Personal Preparation Notes (local only — auto-redacted on save/export)</label>
        <textarea
          id="cwb-prep-notes"
          className="cwb-textarea"
          value={state.notes}
          onChange={(e) => updateState({ notes: e.target.value })}
          placeholder="Example: Ask district office whether 2025 fee waiver covers renewal subscription."
        />
        {noteSensitive.hasSensitiveData && (
          <p className="cwb-meta" role="alert" style={{ color: '#9a3412', fontWeight: 600 }}>
            Privacy warning: detected {noteSensitive.categories.join(', ')}. It will be redacted automatically before saving or exporting. Please remove sensitive identifiers.
          </p>
        )}
      </div>
    </section>
  );
}

export function ProcessTrackerPanel({ state, updateState, plan }) {
  const [stageId, setStageId] = useState(plan.processStages[0].id);
  const [milestoneDate, setMilestoneDate] = useState(GUIDE_META.referenceDate);
  const [milestoneNote, setMilestoneNote] = useState('');
  const [milestoneMsg, setMilestoneMsg] = useState('');

  function addMilestone(e) {
    e.preventDefault();
    if (!milestoneDate) {
      setMilestoneMsg('Choose a valid date to record a local milestone.');
      return;
    }
    const next = [
      ...(state.claimMilestones || []),
      {
        stageId,
        recordedDate: milestoneDate,
        statusCode: state.currentStatusCode,
        note: milestoneNote.trim(),
      },
    ];
    updateState({ claimMilestones: next });
    setMilestoneNote('');
    setMilestoneMsg('Milestone added locally in this session (use Save local draft below if consented).');
  }

  function removeMilestone(index) {
    const next = (state.claimMilestones || []).filter((_, i) => i !== index);
    updateState({ claimMilestones: next });
  }

  return (
    <section className="cwb-panel" aria-labelledby="cwb-tracker-heading">
      <h2 id="cwb-tracker-heading">4. Process Stages &amp; Benefit Claim Status Tracker</h2>
      <p className="cwb-meta">
        Track non-sensitive dates and understand common portal statuses. This does NOT query live government servers.
      </p>

      <div className="cwb-grid">
        <div className="cwb-field">
          <label htmlFor="cwb-status-code">Current Application / Claim Status</label>
          <select
            id="cwb-status-code"
            className="cwb-select"
            value={state.currentStatusCode}
            onChange={(e) => updateState({ currentStatusCode: e.target.value })}
          >
            {STATUS_EXPLANATIONS.map((st) => (
              <option key={st.code} value={st.code}>
                {st.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-claim-date">Claim Submitted Date (optional)</label>
          <input
            id="cwb-claim-date"
            type="date"
            className="cwb-input"
            value={state.claimSubmittedDate}
            onChange={(e) => updateState({ claimSubmittedDate: e.target.value })}
          />
        </div>
      </div>

      <div className="cwb-card cwb-card--highlight" style={{ marginTop: '0.9rem' }}>
        <h3>Status Explanation: {plan.statusInfo.label}</h3>
        <p><strong>What this means:</strong> {plan.statusInfo.meaning}</p>
        <p><strong>Recommended next step:</strong> {plan.statusInfo.nextStep}</p>
        {plan.claimElapsedDays !== null && plan.claimElapsedDays >= 0 && (
          <p className="cwb-meta">
            Days elapsed since recorded submission date ({state.claimSubmittedDate}): {plan.claimElapsedDays} days.
          </p>
        )}
      </div>

      <h3>End-to-End Stage Map</h3>
      <ol className="cwb-stage-list">
        {plan.processStages.map((stage) => (
          <li key={stage.id} className="cwb-stage-item">
            <strong>
              Stage {stage.order}: {stage.title}
            </strong>{' '}
            <span className="cwb-meta">({stage.authorityTier.replace('_', ' ')})</span>
            <p style={{ margin: '0.25rem 0 0' }}>{stage.detail}</p>
          </li>
        ))}
      </ol>

      <h3>Local Milestone Log (Non-Sensitive Only)</h3>
      <form onSubmit={addMilestone} className="cwb-grid" style={{ alignItems: 'end' }}>
        <div className="cwb-field">
          <label htmlFor="cwb-ms-stage">Stage</label>
          <select
            id="cwb-ms-stage"
            className="cwb-select"
            value={stageId}
            onChange={(e) => setStageId(e.target.value)}
          >
            {plan.processStages.map((stage) => (
              <option key={stage.id} value={stage.id}>
                Stage {stage.order}: {stage.title}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-ms-date">Date</label>
          <input
            id="cwb-ms-date"
            type="date"
            className="cwb-input"
            value={milestoneDate}
            onChange={(e) => setMilestoneDate(e.target.value)}
          />
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-ms-note">Short Note (no IDs/names)</label>
          <input
            id="cwb-ms-note"
            type="text"
            className="cwb-input"
            value={milestoneNote}
            onChange={(e) => setMilestoneNote(e.target.value)}
            placeholder="e.g., Submitted renewal receipt at WFC"
          />
        </div>

        <button type="submit" className="cwb-btn cwb-btn--primary">
          Add milestone
        </button>
      </form>
      {milestoneMsg && <p className="cwb-meta" role="status">{milestoneMsg}</p>}

      {(state.claimMilestones || []).length === 0 ? (
        <p className="cwb-meta" style={{ marginTop: '0.65rem' }}>No local milestones recorded yet.</p>
      ) : (
        state.claimMilestones.map((ms, idx) => {
          const st = plan.processStages.find((s) => s.id === ms.stageId);
          return (
            <div key={`${ms.stageId}-${ms.recordedDate}-${idx}`} className="cwb-milestone-row">
              <div>
                <strong>{ms.recordedDate}</strong> — {st ? `Stage ${st.order}: ${st.title}` : ms.stageId}
                {ms.note && <div className="cwb-meta">{ms.note}</div>}
              </div>
              <button
                type="button"
                className="cwb-btn cwb-btn--danger"
                onClick={() => removeMilestone(idx)}
              >
                Remove
              </button>
            </div>
          );
        })
      )}

      <div className="cwb-field" style={{ marginTop: '1rem' }}>
        <label htmlFor="cwb-followup-note">Follow-Up Questions for District Office (local only)</label>
        <textarea
          id="cwb-followup-note"
          className="cwb-textarea"
          value={state.followUpNote}
          onChange={(e) => updateState({ followUpNote: e.target.value })}
          placeholder="Example: Request written rejection reason and appellate authority timeline."
        />
      </div>
    </section>
  );
}

export function EscalationPanel({ plan, copy }) {
  return (
    <section className="cwb-panel" aria-labelledby="cwb-escalation-heading">
      <h2 id="cwb-escalation-heading">5. Safe Escalation &amp; Redressal Ladder</h2>
      <p>
        Follow written, receipt-backed escalation steps for <strong>{plan.jurisdiction.name}</strong>.
        Never hand over OTPs, bank credentials, or unofficial cash fees.
      </p>

      <div className="cwb-banner cwb-banner--critical">
        <h3>{copy.emergencyAlertTitle}</h3>
        <p>{copy.emergencyAlertBody}</p>
      </div>

      <ol className="cwb-stage-list">
        {plan.escalationLadder.map((step) => {
          const linkedSource = step.sourceId
            ? OFFICIAL_SOURCES.find((s) => s.id === step.sourceId)
            : null;
          return (
            <li key={step.level} className="cwb-stage-item">
              <strong>
                Level {step.level}: {step.title}
              </strong>{' '}
              <span className="cwb-meta">({step.tier.replace('_', ' ')})</span>
              <p><strong>When to use:</strong> {step.whenToUse}</p>
              <p className="cwb-meta"><strong>What to prepare:</strong> {step.prepare}</p>
              {linkedSource && (
                <p style={{ margin: '0.35rem 0 0' }}>
                  <OfficialSourceLink url={linkedSource.sourceUrl} label={`Open ${linkedSource.title}`} />
                  <span className="cwb-meta"> · Verified: {linkedSource.lastVerifiedAt}</span>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function SourcesPanel({ copy }) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [includeDemo, setIncludeDemo] = useState(true);

  const filtered = filterSources({ query, tier, freshness, includeDemo });

  function resetFilters() {
    setQuery('');
    setTier('all');
    setFreshness('all');
    setIncludeDemo(true);
  }

  return (
    <section className="cwb-panel" aria-labelledby="cwb-sources-heading">
      <h2 id="cwb-sources-heading">6. Official Sources, Rule Versions &amp; Freshness Audit</h2>
      <p className="cwb-meta">
        Reference date: <strong>{GUIDE_META.referenceDate}</strong>. Verified records older than{' '}
        <strong>{GUIDE_META.staleThresholdDays} days</strong> are automatically promoted to [OUTDATED].
      </p>

      <div className="cwb-grid" style={{ marginBottom: '1rem' }}>
        <div className="cwb-field">
          <label htmlFor="cwb-src-query">Search sources</label>
          <input
            id="cwb-src-query"
            type="search"
            className="cwb-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Maharashtra, renewal, CPGRAMS"
          />
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-src-tier">Filter by tier</label>
          <select
            id="cwb-src-tier"
            className="cwb-select"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="all">All tiers</option>
            {TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-src-freshness">Filter by freshness</label>
          <select
            id="cwb-src-freshness"
            className="cwb-select"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="verified">Verified</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
            <option value="outdated">Outdated</option>
          </select>
        </div>

        <label className="cwb-check-row" style={{ alignSelf: 'end' }}>
          <input
            type="checkbox"
            className="cwb-checkbox"
            checked={includeDemo}
            onChange={(e) => setIncludeDemo(e.target.checked)}
          />
          <span>Show illustrative demo entries</span>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={copy.emptyTitle}
          message={copy.emptyMessage}
          actionLabel={copy.emptyAction}
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="cwb-grid">
          {filtered.map((src) => (
            <article key={src.id} className="cwb-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', marginBottom: '0.35rem' }}>
                <FreshnessBadge state={src.evaluation.effectiveState} copy={copy} />
                {src.dataKind === 'illustrative_demo' && (
                  <span className="cwb-badge cwb-badge--demo">ILLUSTRATIVE DEMO</span>
                )}
              </div>
              <h3>{src.title}</h3>
              <p className="cwb-meta">
                <strong>Authority:</strong> {src.authority}
              </p>
              <p className="cwb-meta">
                <strong>Geography:</strong> {src.geography} · <strong>Tier:</strong> {src.tier.replace('_', ' ')}
              </p>
              <p className="cwb-meta">
                <strong>Rule Version:</strong> {src.ruleVersion} · <strong>Last Verified:</strong> {src.lastVerifiedAt}
              </p>
              <p>{src.summary}</p>
              {src.evaluation.warning && (
                <p className="cwb-meta" style={{ color: '#9a3412', fontWeight: 600 }}>
                  {src.evaluation.warning}
                </p>
              )}
              <OfficialSourceLink url={src.sourceUrl} label={src.sourceUrl ? 'Visit official source' : ''} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function CorrectionPanel({ plan }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0]);
  const [sourceId, setSourceId] = useState(plan.sources[0]?.id || '');
  const [geography, setGeography] = useState(plan.jurisdiction.name);
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  function handleGenerate(e) {
    e.preventDefault();
    const res = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
      sourceId,
    });
    setResult(res);
  }

  return (
    <section className="cwb-panel" aria-labelledby="cwb-correction-heading">
      <h2 id="cwb-correction-heading">7. Report a Source or Rule Correction (Local Draft)</h2>
      <p className="cwb-meta">
        Generates an unsent local JSON draft for maintainers. Do NOT include personal names, Aadhaar,
        phone numbers, emails, bank details, or claim reference numbers. Sensitive values are blocked
        without echoing them back.
      </p>

      <form onSubmit={handleGenerate} style={{ display: 'grid', gap: '0.85rem' }}>
        <div className="cwb-grid">
          <div className="cwb-field">
            <label htmlFor="cwb-corr-type">Issue Type</label>
            <select
              id="cwb-corr-type"
              className="cwb-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </div>

          <div className="cwb-field">
            <label htmlFor="cwb-corr-source">Affected Source Record (optional)</label>
            <select
              id="cwb-corr-source"
              className="cwb-select"
              value={sourceId}
              onChange={(e) => setSourceId(e.target.value)}
            >
              <option value="">General / not listed</option>
              {OFFICIAL_SOURCES.map((src) => (
                <option key={src.id} value={src.id}>
                  {src.id} — {src.title}
                </option>
              ))}
            </select>
          </div>

          <div className="cwb-field">
            <label htmlFor="cwb-corr-geo">Affected Geography</label>
            <input
              id="cwb-corr-geo"
              type="text"
              className="cwb-input"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Maharashtra / Pune District"
            />
          </div>

          <div className="cwb-field">
            <label htmlFor="cwb-corr-url">Official Replacement URL (optional HTTPS)</label>
            <input
              id="cwb-corr-url"
              type="url"
              className="cwb-input"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://example.gov.in/..."
            />
          </div>
        </div>

        <div className="cwb-field">
          <label htmlFor="cwb-corr-summary">Correction Summary (min 15 characters, no personal data)</label>
          <textarea
            id="cwb-corr-summary"
            className="cwb-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which link, fee circular, renewal cycle, or authority name changed."
          />
        </div>

        <div>
          <button type="submit" className="cwb-btn cwb-btn--primary">
            Generate local correction draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div className="cwb-banner cwb-banner--warning" role="alert" style={{ marginTop: '0.9rem' }}>
          <h3>{result.blockedForPrivacy ? 'Blocked for Privacy Protection' : 'Please Check Form Inputs'}</h3>
          <ul className="cwb-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div style={{ marginTop: '0.9rem' }} role="status">
          <h3>Local Unsent Correction Draft (JSON)</h3>
          <pre className="cwb-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
