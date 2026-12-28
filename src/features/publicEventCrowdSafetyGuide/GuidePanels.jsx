/**
 * @file GuidePanels.jsx
 * @description Modular, accessible panels for Public Event Crowd Safety
 * Permission and Complaint Guide (#7325).
 */

import { useMemo, useState } from 'react';
import {
  CORRECTION_ISSUE_TYPES,
  EMERGENCY_CONTACTS,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  PROCESS_STAGES,
  STATUS_DECODER,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ state = 'incomplete', text = '' }) {
  const normalized = ['verified', 'outdated', 'conflicting', 'incomplete', 'unavailable'].includes(state)
    ? state
    : 'incomplete';
  const label = text || `[${normalized.toUpperCase()}]`;
  return (
    <span className={`csg-badge csg-badge--${normalized}`} aria-label={`Status: ${normalized}`}>
      {label}
    </span>
  );
}

export function ProvenanceBox({ provenance }) {
  if (!provenance) return null;
  const href = safeHttpUrl(provenance.sourceUrl);
  return (
    <section className="csg-provenance" aria-label="Source provenance and verification details">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <strong>Source Provenance</strong>
        <StatusBadge
          state={
            provenance.badge === '[VERIFIED]'
              ? 'verified'
              : provenance.badge === '[OUTDATED]'
                ? 'outdated'
                : provenance.badge === '[CONFLICT]'
                  ? 'conflicting'
                  : 'incomplete'
          }
          text={provenance.badge}
        />
      </div>
      <p style={{ margin: '0.45rem 0 0' }}>
        <strong>Authority:</strong> {provenance.authority}
        <br />
        <strong>Jurisdiction:</strong> {provenance.geography} · <strong>Rule Version:</strong>{' '}
        {provenance.ruleVersion}
        <br />
        <strong>Last Verified:</strong> {provenance.lastVerifiedAt}
        <br />
        {href && (
          <>
            <strong>Official Portal:</strong>{' '}
            <a href={href} target="_blank" rel="noopener noreferrer">
              {href}
            </a>
          </>
        )}
      </p>
    </section>
  );
}

export function EmergencyBanner({ title, text, active = false }) {
  return (
    <section
      className={`csg-emergency-banner${active ? ' csg-emergency-banner--active' : ''}`}
      role={active ? 'alert' : 'region'}
      aria-live={active ? 'assertive' : 'off'}
      aria-label={title}
    >
      <strong>{title}</strong>
      <p style={{ margin: '0.25rem 0 0' }}>{text}</p>
      <div className="csg-emergency-links">
        {EMERGENCY_CONTACTS.map((contact) => (
          <a
            key={contact.number}
            className="csg-emergency-chip"
            href={`tel:${contact.number}`}
            aria-label={`Call ${contact.number} for ${contact.label}`}
          >
            Call {contact.number} ({contact.label.split('(')[0].trim()})
          </a>
        ))}
      </div>
    </section>
  );
}

export function SafetyAssessmentPanel({
  assessment,
  checkedSafetyIds,
  onToggleSafety,
}) {
  if (!assessment) return null;
  const noiseHref = safeHttpUrl(assessment.noiseCheck?.sourceUrl);
  return (
    <div className="csg-panel">
      <h2>Crowd Safety &amp; Emergency Access Readiness</h2>
      <p>
        <strong>Estimated Risk Tier:</strong> {assessment.riskLabel}
      </p>
      <p className="csg-muted">{assessment.leadTimeNote}</p>

      {assessment.structureWarning && (
        <div className="csg-warning-box" role="note">
          <strong>Temporary Structure Check:</strong> {assessment.structureWarning}
        </div>
      )}

      <div className="csg-card" style={{ marginBottom: '0.9rem' }}>
        <h3 style={{ marginBottom: '0.35rem' }}>
          Noise &amp; Loudspeaker Rule Check{' '}
          <StatusBadge
            state={
              assessment.noiseCheck?.status === 'night_restriction_warning'
                ? 'outdated'
                : assessment.noiseCheck?.status === 'invalid'
                  ? 'conflicting'
                  : 'verified'
            }
            text={assessment.noiseCheck?.badge}
          />
        </h3>
        <p style={{ margin: 0 }}>{assessment.noiseCheck?.message}</p>
        {noiseHref && (
          <p style={{ margin: '0.35rem 0 0' }}>
            Source:{' '}
            <a href={noiseHref} target="_blank" rel="noopener noreferrer">
              {noiseHref}
            </a>
          </p>
        )}
      </div>

      <h3>Key Planning Prompts (Non-Binding)</h3>
      <ul className="csg-list">
        {assessment.planningPrompts.map((prompt) => (
          <li key={prompt} className="csg-card">
            {prompt}
          </li>
        ))}
      </ul>

      <h3 style={{ marginTop: '1.1rem' }}>On-Site Safety &amp; Emergency Access Checklist</h3>
      <p className="csg-muted">
        Completed {checkedSafetyIds.length} of {assessment.readinessChecks.length} checks locally.
      </p>
      <div className="csg-list">
        {assessment.readinessChecks.map((item) => (
          <label key={item.id} className="csg-checkbox-row" htmlFor={item.id}>
            <input
              id={item.id}
              type="checkbox"
              checked={checkedSafetyIds.includes(item.id)}
              onChange={() => onToggleSafety(item.id)}
            />
            <span>
              <strong>{item.category}:</strong> {item.label}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export function DocumentEvidencePanel({
  checklist,
  checkedDocIds,
  onToggleDoc,
  pathwayLabel,
}) {
  return (
    <div className="csg-panel">
      <h2>Documents &amp; Evidence Checklist</h2>
      <p className="csg-muted">
        Tailored to <strong>{pathwayLabel}</strong>. No files are uploaded here — use this list to
        prepare documents for the official authority portal or local desk.
      </p>
      <p>
        <strong>Progress:</strong> {checkedDocIds.filter((id) => checklist.some((c) => c.id === id)).length}{' '}
        of {checklist.length} items checked.
      </p>
      {checklist.length === 0 ? (
        <p className="csg-muted">No checklist items apply to this selection.</p>
      ) : (
        <div className="csg-list">
          {checklist.map((item) => (
            <label key={item.id} className="csg-checkbox-row" htmlFor={item.id}>
              <input
                id={item.id}
                type="checkbox"
                checked={checkedDocIds.includes(item.id)}
                onChange={() => onToggleDoc(item.id)}
              />
              <span>
                <strong>{item.label}</strong>
                <br />
                <span className="csg-muted">{item.whyItMatters}</span>
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

export function StagesAndStatusPanel() {
  return (
    <div className="csg-panel">
      <h2>Permission &amp; Safety Workflow Stages</h2>
      <ol className="csg-list">
        {PROCESS_STAGES.map((stage) => (
          <li key={stage.stage} className="csg-card">
            <strong>
              Stage {stage.stage}: {stage.title}
            </strong>
            <p style={{ margin: '0.25rem 0 0' }}>{stage.detail}</p>
          </li>
        ))}
      </ol>

      <h3 style={{ marginTop: '1.25rem' }}>Verification &amp; Status Label Meaning</h3>
      <p className="csg-muted">
        Civic Help Setu shows transparent labels when official information is stale, conflicting,
        missing, or offline.
      </p>
      <ul className="csg-list">
        {STATUS_DECODER.map((item) => (
          <li key={item.code} className="csg-card">
            <StatusBadge
              state={
                item.code === 'VERIFIED'
                  ? 'verified'
                  : item.code === 'OUTDATED'
                    ? 'outdated'
                    : item.code === 'CONFLICT'
                      ? 'conflicting'
                      : item.code === 'UNAVAILABLE'
                        ? 'unavailable'
                        : 'incomplete'
              }
              text={item.badge}
            />{' '}
            <span>{item.meaning}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function EscalationPanel({ concernTriage }) {
  return (
    <div className="csg-panel">
      <h2>Complaints, Safety Concerns &amp; Escalation Ladder</h2>
      {concernTriage && (
        <div
          className={`csg-card ${concernTriage.isImmediateEmergency ? 'csg-emergency-banner--active' : ''}`}
          style={{ marginBottom: '1rem' }}
          role={concernTriage.isImmediateEmergency ? 'alert' : 'status'}
        >
          <strong>Triage Result: {concernTriage.urgencyLabel}</strong>
          <p style={{ margin: '0.25rem 0 0' }}>{concernTriage.concern.actionNote}</p>
          <div className="csg-emergency-links">
            {concernTriage.contacts.map((contact) => (
              <a
                key={contact.number}
                className="csg-emergency-chip"
                href={`tel:${contact.number}`}
              >
                {contact.number} — {contact.label.split('(')[0].trim()}
              </a>
            ))}
          </div>
        </div>
      )}

      <ol className="csg-list">
        {ESCALATION_LADDER.map((entry) => {
          const href = safeHttpUrl(entry.sourceUrl);
          return (
            <li key={entry.step} className="csg-card">
              <strong>
                Step {entry.step}: {entry.level}
              </strong>
              <p style={{ margin: '0.25rem 0 0' }}>
                <strong>Channel:</strong> {entry.channel}
                <br />
                <strong>When to use:</strong> {entry.when}
                <br />
                <span className="csg-muted">{entry.warning}</span>
              </p>
              {href && (
                <p style={{ margin: '0.35rem 0 0' }}>
                  Official Portal:{' '}
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {href}
                  </a>
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function SourcesPanel() {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [includeDemo, setIncludeDemo] = useState(true);

  const health = useMemo(() => summarizeSourceHealth(), []);
  const sources = useMemo(
    () => filterSources({ query, tier, state: stateFilter, includeDemo }),
    [query, tier, stateFilter, includeDemo]
  );

  return (
    <div className="csg-panel">
      <h2>Official Sources &amp; Freshness Register</h2>
      <p className="csg-muted">
        Total: {health.total} ({health.official} official references, {health.illustrativeDemo}{' '}
        illustrative edge-case examples) · Verified: {health.verified} · Outdated (&gt;180 days):{' '}
        {health.outdated} · Conflicting: {health.conflicting} · Unavailable: {health.unavailable}.
      </p>

      <div className="csg-grid csg-grid--three" style={{ marginBottom: '0.9rem' }}>
        <div className="csg-field">
          <label htmlFor="csg-source-search">Search sources</label>
          <input
            id="csg-source-search"
            className="csg-input"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., NDMA, Maharashtra, fire, noise"
          />
        </div>

        <div className="csg-field">
          <label htmlFor="csg-source-tier">Filter by tier</label>
          <select
            id="csg-source-tier"
            className="csg-select"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="district">District / Police</option>
            <option value="local_body">Local Body / Municipal</option>
          </select>
        </div>

        <div className="csg-field">
          <label htmlFor="csg-source-state">Filter by freshness</label>
          <select
            id="csg-source-state"
            className="csg-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All states</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      <label className="csg-checkbox-row" htmlFor="csg-include-demo" style={{ marginBottom: '0.9rem' }}>
        <input
          id="csg-include-demo"
          type="checkbox"
          checked={includeDemo}
          onChange={(e) => setIncludeDemo(e.target.checked)}
        />
        <span>Include illustrative edge-case fixtures (labeled non-official)</span>
      </label>

      {sources.length === 0 ? (
        <div className="csg-card" role="status">
          <strong>No matching sources found.</strong> Try clearing your search or filters.
        </div>
      ) : (
        <ul className="csg-list">
          {sources.map((src) => {
            const href = safeHttpUrl(src.sourceUrl);
            return (
              <li key={src.id} className="csg-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                  <strong>{src.title}</strong>
                  <StatusBadge state={src.effectiveState} text={src.badge} />
                  {src.dataKind === 'illustrative_demo' && (
                    <StatusBadge state="unavailable" text="[ILLUSTRATIVE DEMO]" />
                  )}
                </div>
                <p style={{ margin: '0.3rem 0 0' }}>
                  <strong>Authority:</strong> {src.authority} · <strong>Geography:</strong>{' '}
                  {src.geography}
                  <br />
                  <strong>Last Verified:</strong> {src.lastVerifiedAt} · <strong>Rule Version:</strong>{' '}
                  {src.ruleVersion}
                  <br />
                  {src.coverageNote}
                </p>
                {href && (
                  <p style={{ margin: '0.3rem 0 0' }}>
                    <a href={href} target="_blank" rel="noopener noreferrer">
                      {href}
                    </a>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleGenerate = (event) => {
    event.preventDefault();
    setResult(buildCorrectionReportDraft({ issueType, geography, officialUrl, summary }));
  };

  return (
    <div className="csg-panel">
      <h2>Report Outdated or Conflicting Information</h2>
      <p className="csg-muted">
        This form creates a <strong>local, unsent JSON draft</strong> only — nothing leaves your
        browser. Do not include personal names, phone numbers, Aadhaar/PAN, or live complaint IDs.
      </p>

      <form onSubmit={handleGenerate} noValidate>
        <div className="csg-grid csg-grid--two">
          <div className="csg-field">
            <label htmlFor="csg-corr-type">Issue type</label>
            <select
              id="csg-corr-type"
              className="csg-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              {CORRECTION_ISSUE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="csg-field">
            <label htmlFor="csg-corr-geo">Affected State / UT / District</label>
            <input
              id="csg-corr-geo"
              className="csg-input"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Pune District, Maharashtra"
              required
            />
          </div>
        </div>

        <div className="csg-field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="csg-corr-url">Official HTTPS .gov.in / .nic.in URL (optional)</label>
          <input
            id="csg-corr-url"
            className="csg-input"
            type="url"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.gov.in/"
          />
        </div>

        <div className="csg-field" style={{ marginTop: '0.8rem' }}>
          <label htmlFor="csg-corr-summary">Factual correction summary (min 15 characters)</label>
          <textarea
            id="csg-corr-summary"
            className="csg-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what changed on the official portal without adding personal data."
            required
          />
        </div>

        <button type="submit" className="csg-btn csg-btn--primary" style={{ marginTop: '0.9rem' }}>
          Generate Local Correction Draft
        </button>
      </form>

      {result && !result.valid && (
        <div className="csg-warning-box" role="alert" style={{ marginTop: '0.9rem' }}>
          <strong>Please fix the following:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && (
        <div className="csg-success-box" role="status" style={{ marginTop: '0.9rem' }}>
          <strong>Local unsent correction draft ready.</strong> Nothing was transmitted.
          <pre className="csg-code" style={{ marginTop: '0.5rem' }}>
            {JSON.stringify(result.draft, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <div className="csg-panel">
      <h2>Plain-Language Glossary</h2>
      <dl className="csg-list">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="csg-card">
            <dt>
              <strong>{item.term}</strong>
            </dt>
            <dd style={{ margin: '0.25rem 0 0' }}>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
