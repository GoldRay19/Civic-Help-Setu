/**
 * @file PlannerPanels.jsx
 * @description Accessible tab panels for:
 * Issue #6940 — Government Recruitment Application Correction and Document Verification Planner.
 *
 * Displays authority, official HTTPS URL, last-verified date, geography, rule
 * version, and freshness badges inline at the point of use.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AsyncStateContainer } from '../../components/common/AsyncStatePanel.jsx';
import {
  TIERS,
  PATHWAYS,
  ISSUE_TYPES,
  WINDOW_STATES,
  STATUS_EXPLANATIONS,
  STATE_PROFILES,
  CORRECTION_ISSUE_TYPES,
  GUIDE_META,
} from './catalog.js';
import { buildCorrectionReportDraft } from './engine.js';
import { safeHttpUrl } from '../../utils/safeContent.js';

function badgeClass(status) {
  const safe = String(status || 'unavailable').replace(/[^a-z_]/gi, '').toLowerCase();
  return `grdv-badge grdv-badge--${safe}`;
}

function badgeStatusFromText(badgeText = '') {
  if (badgeText.includes('OUTDATED')) return 'outdated';
  if (badgeText.includes('CONFLICT')) return 'conflict';
  if (badgeText.includes('INCOMPLETE')) return 'incomplete';
  if (badgeText.includes('UNAVAILABLE')) return 'unavailable';
  if (badgeText.includes('AGING')) return 'aging';
  if (badgeText.includes('DEMO')) return 'illustrative_demo';
  return 'verified';
}

function SourceChip({ source, isOffline }) {
  if (!source) return null;
  const href = safeHttpUrl(source.sourceUrl);
  const status = source.evaluation?.status || 'verified';
  const badge = source.evaluation?.badge || '[VERIFIED]';

  return (
    <div className="grdv-source-meta">
      <div className="grdv-inline-meta">
        <span className={badgeClass(status)}>{badge}</span>
        <strong>{source.authority}</strong>
      </div>
      <span>
        Geography: {source.geography} · Rule version: <code>{source.ruleVersion}</code> · Last
        verified: <code>{source.lastVerifiedAt}</code>
      </span>
      {href && (
        <a
          className="grdv-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
        >
          {href} {isOffline ? '(requires internet)' : ''}
        </a>
      )}
      {source.evaluation?.warning && (
        <span>
          <strong>Notice:</strong> {source.evaluation.warning}
        </span>
      )}
    </div>
  );
}

export function TriagePanel({ plan, onChange, isOffline }) {
  const { state, windowInfo, issueType, pathway, degradedAlerts, crossLinkPhotoGuide } = plan;

  return (
    <section
      id="panel-triage"
      role="tabpanel"
      aria-labelledby="tab-triage"
      className="grdv-panel"
    >
      <h2>1. Decision Points — Identify Your Jurisdiction & Situation</h2>
      <p className="grdv-hint">
        Do not enter roll numbers, application IDs, Aadhaar, PAN, phone numbers, DOBs, or names.
        Select only general categories below to tailor your checklist and authority routing.
      </p>

      <div className="grdv-grid">
        <div className="grdv-field">
          <label htmlFor="grdv-state">State / Union Territory</label>
          <select
            id="grdv-state"
            className="grdv-select"
            value={state.stateId}
            onChange={(e) => onChange({ stateId: e.target.value })}
          >
            {STATE_PROFILES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
                {s.mappingStatus === 'incomplete'
                  ? ' [Partial]'
                  : s.mappingStatus === 'unavailable'
                    ? ' [Fallback]'
                    : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-area">Local Area Type</label>
          <select
            id="grdv-area"
            className="grdv-select"
            value={state.areaType}
            onChange={(e) => onChange({ areaType: e.target.value })}
          >
            <option value="urban">Urban (Municipal Corporation / Council)</option>
            <option value="rural">Rural (Gram Panchayat / Block / CSC)</option>
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-pathway">Recruitment Pathway</label>
          <select
            id="grdv-pathway"
            className="grdv-select"
            value={state.pathwayId}
            onChange={(e) => {
              const nextPathway = PATHWAYS.find((p) => p.id === e.target.value);
              onChange({
                pathwayId: e.target.value,
                tierId: nextPathway ? nextPathway.defaultTier : state.tierId,
              });
            }}
          >
            {PATHWAYS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-tier">Primary Jurisdiction Focus</label>
          <select
            id="grdv-tier"
            className="grdv-select"
            value={state.tierId}
            onChange={(e) => onChange({ tierId: e.target.value })}
          >
            {TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-issue">Correction / DV Issue Type</label>
          <select
            id="grdv-issue"
            className="grdv-select"
            value={state.issueTypeId}
            onChange={(e) => onChange({ issueTypeId: e.target.value })}
          >
            {ISSUE_TYPES.map((i) => (
              <option key={i.id} value={i.id}>
                {i.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-window">Correction / DV Window Stage</label>
          <select
            id="grdv-window"
            className="grdv-select"
            value={state.windowStateId}
            onChange={(e) => onChange({ windowStateId: e.target.value })}
          >
            {WINDOW_STATES.map((w) => (
              <option key={w.id} value={w.id}>
                {w.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <h3>Safety & Anti-Fraud Flags</h3>
      <div className="grdv-grid">
        <label className="grdv-checkbox-row grdv-card">
          <input
            type="checkbox"
            checked={state.suspectedFraudOrBribery}
            onChange={(e) => onChange({ suspectedFraudOrBribery: e.target.checked })}
          />
          <span>
            <strong>Suspected scam, fake DV letter, or bribe demand</strong>
            <br />
            <span className="grdv-hint">
              Bypasses the local desk and highlights Cyber Crime Helpline 1930.
            </span>
          </span>
        </label>

        <label className="grdv-checkbox-row grdv-card">
          <input
            type="checkbox"
            checked={state.needsAnonymousOrRetaliationSafe}
            onChange={(e) => onChange({ needsAnonymousOrRetaliationSafe: e.target.checked })}
          />
          <span>
            <strong>Concerned about retaliation or unfair treatment</strong>
            <br />
            <span className="grdv-hint">
              Bypasses the local desk and highlights NALSA Legal Aid 15100.
            </span>
          </span>
        </label>
      </div>

      <div className="grdv-grid">
        <article className="grdv-card grdv-card--highlight">
          <h3>Recommended Immediate Planning Guidance</h3>
          <p>
            <strong>{windowInfo.label}:</strong> {windowInfo.guidance}
          </p>
          <p>
            <strong>Selected issue:</strong> {issueType.editableHint}
          </p>
          <p>
            <strong>Pathway rule note:</strong> {pathway.correctionPolicy}
          </p>
          {crossLinkPhotoGuide && (
            <p>
              Related guide:{' '}
              <Link className="grdv-link" to={GUIDE_META.relatedPhotoSignatureRoute}>
                Open Government Exam Photo & Signature Defect Correction Guide
              </Link>
            </p>
          )}
          <SourceChip source={plan.primaryAuthority.sources[0]} isOffline={isOffline} />
        </article>

        {degradedAlerts.length > 0 && (
          <article className="grdv-card grdv-card--alert" role="note">
            <h3>Data Transparency Alerts ({degradedAlerts.length})</h3>
            <ul className="grdv-alerts-list">
              {degradedAlerts.slice(0, 5).map((alert) => (
                <li key={alert.id}>
                  <span className={badgeClass(alert.level)}>{alert.badge}</span> {alert.message}
                </li>
              ))}
            </ul>
          </article>
        )}
      </div>
    </section>
  );
}

export function AuthorityPanel({ plan, isOffline }) {
  const { authorityMatrix, primaryAuthority, stateProfile } = plan;

  return (
    <section
      id="panel-authority"
      role="tabpanel"
      aria-labelledby="tab-authority"
      className="grdv-panel"
    >
      <h2>2. Four-Tier Authority Matrix ({stateProfile.label})</h2>
      <p className="grdv-hint">
        Recruitment corrections and underlying certificate reissues sit with different offices.
        {stateProfile.localRuleNote}
      </p>

      <article className="grdv-card grdv-card--highlight" style={{ marginTop: '0.75rem' }}>
        <div className="grdv-inline-meta">
          <span className={badgeClass(badgeStatusFromText(primaryAuthority.mappingBadge))}>
            {primaryAuthority.mappingBadge}
          </span>
          <strong>Current Focus: {primaryAuthority.tierLabel}</strong>
        </div>
        <p style={{ margin: '0.25rem 0' }}>{primaryAuthority.authority}</p>
        <p className="grdv-hint">{primaryAuthority.role}</p>
      </article>

      <div className="grdv-grid">
        {authorityMatrix.map((row) => (
          <article key={row.tier} className="grdv-card">
            <div className="grdv-inline-meta">
              <span className={badgeClass(badgeStatusFromText(row.mappingBadge))}>
                {row.mappingBadge}
              </span>
              <strong>{row.tierLabel}</strong>
            </div>
            <h3>{row.authority}</h3>
            <p>{row.role}</p>
            <p className="grdv-hint">Geography: {row.geography}</p>
            {row.sources[0] && <SourceChip source={row.sources[0]} isOffline={isOffline} />}
          </article>
        ))}
      </div>
    </section>
  );
}

export function DocumentsPanel({ plan, onToggleDoc, isOffline }) {
  const { documentChecklist, issueType, crossLinkPhotoGuide } = plan;
  const done = documentChecklist.filter((d) => d.checked).length;
  const total = documentChecklist.length || 1;
  const pct = Math.round((done / total) * 100);

  return (
    <section
      id="panel-documents"
      role="tabpanel"
      aria-labelledby="tab-documents"
      className="grdv-panel"
    >
      <h2>3. Offline Document Preparation Checklist</h2>
      <p className="grdv-hint">
        Tailored for: <strong>{issueType.label}</strong>. Zero files are uploaded — use this list
        to organize your physical originals and self-attested copies at home.
      </p>

      <div aria-live="polite">
        <strong>
          Progress: {done} of {documentChecklist.length} prepared ({pct}%)
        </strong>
        <div className="grdv-progress-bar" aria-hidden="true">
          <div className="grdv-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {crossLinkPhotoGuide && (
        <div className="grdv-card grdv-card--highlight" style={{ marginTop: '0.75rem' }}>
          For pixel/KB size checks and signature background defect rules, open the{' '}
          <Link className="grdv-link" to={GUIDE_META.relatedPhotoSignatureRoute}>
            Government Exam Photo & Signature Defect Correction Guide
          </Link>
          .
        </div>
      )}

      <ul className="grdv-checklist">
        {documentChecklist.map((doc) => (
          <li key={doc.id} className="grdv-checklist-item">
            <label className="grdv-checkbox-row">
              <input
                type="checkbox"
                checked={doc.checked}
                onChange={() => onToggleDoc(doc.id)}
              />
              <span>
                <strong>{doc.title}</strong>{' '}
                <span className="grdv-badge grdv-badge--illustrative_demo">
                  {doc.requirement === 'mandatory' ? 'MANDATORY' : 'CONDITIONAL'}
                </span>
                <br />
                <span className="grdv-hint">
                  <strong>Format:</strong> {doc.format}
                </span>
                <br />
                <span className="grdv-hint">{doc.note}</span>
              </span>
            </label>
            {doc.sources[0] && <SourceChip source={doc.sources[0]} isOffline={isOffline} />}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProcessStatusPanel({ plan, onChange, isOffline }) {
  const { processStages, statusInfo, state } = plan;

  return (
    <section
      id="panel-process"
      role="tabpanel"
      aria-labelledby="tab-process"
      className="grdv-panel"
    >
      <h2>4. Process Stages & Application Status Explanations</h2>

      <div className="grdv-field" style={{ maxWidth: '520px', marginBottom: '1rem' }}>
        <label htmlFor="grdv-status-select">Explain my current portal status label</label>
        <select
          id="grdv-status-select"
          className="grdv-select"
          value={state.currentStatusId}
          onChange={(e) => onChange({ currentStatusId: e.target.value })}
        >
          {STATUS_EXPLANATIONS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <article className="grdv-card grdv-card--highlight">
        <h3>{statusInfo.label}</h3>
        <p>
          <strong>What it means:</strong> {statusInfo.meaning}
        </p>
        <p>
          <strong>Next safe action:</strong> {statusInfo.nextAction}
        </p>
        <p className="grdv-hint">
          <strong>Common misconception:</strong> {statusInfo.misconception}
        </p>
      </article>

      <h3>Typical Six-Stage Workflow</h3>
      <div className="grdv-grid">
        {processStages.map((stage) => (
          <article key={stage.step} className="grdv-card">
            <div className="grdv-inline-meta">
              <span className="grdv-badge grdv-badge--verified">STAGE {stage.step}</span>
              <span className="grdv-hint">Focus: {stage.tierFocus}</span>
            </div>
            <h3>{stage.title}</h3>
            <p>{stage.summary}</p>
            {stage.sources[0] && <SourceChip source={stage.sources[0]} isOffline={isOffline} />}
          </article>
        ))}
      </div>
    </section>
  );
}

export function EscalationPanel({ plan, isOffline }) {
  const { escalationLadder, priorityHelplines } = plan;

  return (
    <section
      id="panel-escalation"
      role="tabpanel"
      aria-labelledby="tab-escalation"
      className="grdv-panel"
    >
      <h2>5. Safe Escalation Ladder & Urgent Helplines</h2>
      <p className="grdv-hint">
        Civic Help Setu never files complaints on your behalf. Use official channels in order — or
        bypass the local desk immediately if fraud, bribery, or retaliation risk exists.
      </p>

      <div className="grdv-grid">
        {priorityHelplines.map((hl) => (
          <article
            key={hl.id}
            className={`grdv-card ${hl.highlighted ? 'grdv-card--danger' : ''}`}
          >
            <h3>
              {hl.number} — {hl.label}
            </h3>
            <p>{hl.whenToUse}</p>
            {hl.source && <SourceChip source={hl.source} isOffline={isOffline} />}
          </article>
        ))}
      </div>

      <h3>Step-by-Step Official Escalation Path</h3>
      <div className="grdv-grid">
        {escalationLadder.map((step) => (
          <article
            key={step.id}
            className={`grdv-card ${step.bypassed ? 'grdv-card--alert' : ''}`}
          >
            <div className="grdv-inline-meta">
              <span
                className={badgeClass(step.bypassed ? 'conflict' : 'verified')}
              >
                {step.bypassed ? '[BYPASSED]' : `STEP ${step.step}`}
              </span>
              <strong>{step.label}</strong>
            </div>
            <p>{step.bypassed ? step.bypassReason : step.whenToUse}</p>
            <p className="grdv-hint">
              <strong>Safe practice:</strong> {step.safePractice}
            </p>
            {step.source && <SourceChip source={step.source} isOffline={isOffline} />}
          </article>
        ))}
      </div>
    </section>
  );
}

export function SourcesPanel({ sources, copy, isOffline }) {
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');

  const filtered = sources.filter((source) => {
    const matchFreshness =
      freshnessFilter === 'all' || source.evaluation?.status === freshnessFilter;
    const matchTier = tierFilter === 'all' || source.tier === tierFilter;
    return matchFreshness && matchTier;
  });

  return (
    <section
      id="panel-sources"
      role="tabpanel"
      aria-labelledby="tab-sources"
      className="grdv-panel"
    >
      <h2>6. Official Sources, Freshness & Rule Provenance</h2>
      <p className="grdv-hint">
        Reference date: <code>{GUIDE_META.referenceDate}</code>. Verified records older than 90
        days show <code>[AGING]</code>; older than 180 days automatically show{' '}
        <code>[OUTDATED]</code>.
      </p>

      <div className="grdv-grid" style={{ maxWidth: '640px', marginBottom: '1rem' }}>
        <div className="grdv-field">
          <label htmlFor="grdv-src-freshness">Filter by freshness / data state</label>
          <select
            id="grdv-src-freshness"
            className="grdv-select"
            value={freshnessFilter}
            onChange={(e) => setFreshnessFilter(e.target.value)}
          >
            <option value="all">All states ({sources.length})</option>
            <option value="verified">[VERIFIED]</option>
            <option value="aging">[AGING] (91–180 days)</option>
            <option value="outdated">[OUTDATED] (&gt;180 days)</option>
            <option value="conflict">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="illustrative_demo">[ILLUSTRATIVE DEMO]</option>
          </select>
        </div>

        <div className="grdv-field">
          <label htmlFor="grdv-src-tier">Filter by jurisdiction tier</label>
          <select
            id="grdv-src-tier"
            className="grdv-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            {TIERS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <AsyncStateContainer
        status={filtered.length === 0 ? 'empty' : 'ready'}
        emptyProps={{
          title: copy.emptyTitle,
          message: copy.emptyMsg,
          actionLabel: 'Reset filters',
          onAction: () => {
            setFreshnessFilter('all');
            setTierFilter('all');
          },
        }}
      >
        <div className="grdv-grid">
          {filtered.map((source) => (
            <article key={source.id} className="grdv-card">
              <h3>{source.title}</h3>
              <p className="grdv-hint">{source.notes}</p>
              <SourceChip source={source} isOffline={isOffline} />
            </article>
          ))}
        </div>
      </AsyncStateContainer>
    </section>
  );
}

export function CorrectionPanel() {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [affectedScope, setAffectedScope] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const draftResult = buildCorrectionReportDraft({
      issueType,
      affectedScope,
      sourceUrl,
      summary,
    });
    setResult(draftResult);
  };

  return (
    <section
      id="panel-correction"
      role="tabpanel"
      aria-labelledby="tab-correction"
      className="grdv-panel"
    >
      <h2>7. Report a Source or Rule Correction (Local Draft Only)</h2>
      <p className="grdv-hint">
        Generate an <strong>unsent local JSON draft</strong> to share in a GitHub issue or PR.
        Nothing leaves your browser. Personal data and recruitment IDs are blocked without echoing
        raw values.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="grdv-grid">
          <div className="grdv-field">
            <label htmlFor="grdv-corr-type">Issue Type</label>
            <select
              id="grdv-corr-type"
              className="grdv-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((type) => (
                <option key={type.id} value={type.id}>
                  {type.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grdv-field">
            <label htmlFor="grdv-corr-scope">Affected State / UT, Pathway, or Authority</label>
            <input
              id="grdv-corr-scope"
              type="text"
              className="grdv-input"
              value={affectedScope}
              onChange={(e) => setAffectedScope(e.target.value)}
              placeholder="e.g., Maharashtra — MPSC DV instructions"
            />
          </div>
        </div>

        <div className="grdv-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="grdv-corr-url">Official HTTPS URL (optional, .gov.in / .nic.in)</label>
          <input
            id="grdv-corr-url"
            type="url"
            className="grdv-input"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.gov.in/"
          />
        </div>

        <div className="grdv-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="grdv-corr-summary">Factual Summary (15–1200 chars, no personal data)</label>
          <textarea
            id="grdv-corr-summary"
            className="grdv-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what link, rule version, or timeline needs updating."
          />
        </div>

        <div style={{ marginTop: '0.9rem' }}>
          <button type="submit" className="grdv-btn grdv-btn--primary">
            Generate Unsent Local JSON Draft
          </button>
        </div>
      </form>

      {result && !result.ok && (
        <div
          className="grdv-card grdv-card--danger"
          role="alert"
          style={{ marginTop: '1rem' }}
        >
          <strong>
            {result.blockedForPrivacy
              ? 'Blocked for Privacy Protection'
              : 'Please fix the following validation issues:'}
          </strong>
          <ul className="grdv-error-list">
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div
          className="grdv-card grdv-card--highlight"
          role="status"
          style={{ marginTop: '1rem' }}
        >
          <strong>Unsent Local JSON Draft Ready (Not Transmitted)</strong>
          <pre className="grdv-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}
