/**
 * Modular, accessible UI panels for Fire Safety Certificate Verification and
 * Building Inspection Complaint Guide (#6960).
 *
 * Security: Renders all dynamic/catalog strings strictly as plain React text.
 * External links are validated through `safeHttpUrl` and open with `noopener noreferrer`.
 */

import { useState } from 'react';
import {
  BUILDING_CATEGORIES,
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_TERMS,
  JURISDICTIONS,
  JURISDICTION_TIERS,
  PORTAL_RECORD_STATES,
  STATUS_EXPLANATIONS,
  USER_ROLES,
  WORKFLOW_GOALS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function SafeOfficialLink({ href, label }) {
  const safe = safeHttpUrl(href);
  if (!safe) {
    return <span className="fsc-missing-link">Official link unavailable — verify locally</span>;
  }
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className="fsc-official-link">
      {label || safe}
    </a>
  );
}

export function ProvenanceCard({ provenance, title = 'Source Provenance & Freshness' }) {
  const { freshness } = provenance;
  return (
    <aside className="fsc-provenance" aria-label={title}>
      <div className="fsc-provenance__header">
        <strong>{title}</strong>
        <span className={`fsc-badge ${freshness.badge.cssClass}`}>
          {freshness.badge.code} {freshness.badge.label}
        </span>
      </div>
      <dl className="fsc-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{provenance.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{provenance.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{provenance.lastVerifiedAt}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd>{provenance.ruleVersion}</dd>
        </div>
        <div className="fsc-meta-grid__full">
          <dt>Official source URL</dt>
          <dd>
            <SafeOfficialLink href={provenance.sourceUrl} label={provenance.sourceUrl} />
          </dd>
        </div>
      </dl>
      {freshness.reason && <p className="fsc-provenance__note">{freshness.reason}</p>}
    </aside>
  );
}

export function AuthorityPanel({
  selections,
  onChange,
  pathway,
}) {
  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-decisions-heading">
        <h2 id="fsc-decisions-heading">Decision Points</h2>
        <p className="fsc-muted">
          Choose your state/territory, building type, goal, and what you observed online to identify the right government tier and official link.
        </p>

        <div className="fsc-form-grid">
          <label className="fsc-field">
            <span>State, UT, or special jurisdiction</span>
            <select
              value={selections.jurisdictionId}
              onChange={(e) => onChange({ jurisdictionId: e.target.value })}
            >
              {JURISDICTIONS.map((j) => (
                <option key={j.id} value={j.id}>{j.name}</option>
              ))}
            </select>
          </label>

          <label className="fsc-field">
            <span>What are you trying to do?</span>
            <select
              value={selections.goalId}
              onChange={(e) => onChange({ goalId: e.target.value })}
            >
              {WORKFLOW_GOALS.map((g) => (
                <option key={g.id} value={g.id}>{g.shortLabel} — {g.label}</option>
              ))}
            </select>
          </label>

          <label className="fsc-field">
            <span>Your role</span>
            <select
              value={selections.roleId}
              onChange={(e) => onChange({ roleId: e.target.value })}
            >
              {USER_ROLES.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </select>
          </label>

          <label className="fsc-field">
            <span>Building category</span>
            <select
              value={selections.buildingCategoryId}
              onChange={(e) => onChange({ buildingCategoryId: e.target.value })}
            >
              {BUILDING_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label} ({c.nbcGroup})</option>
              ))}
            </select>
          </label>

          <label className="fsc-field fsc-field--full">
            <span>What does the official portal currently show?</span>
            <select
              value={selections.recordStateId}
              onChange={(e) => onChange({ recordStateId: e.target.value })}
            >
              {PORTAL_RECORD_STATES.map((s) => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))}
            </select>
          </label>
        </div>
      </section>

      <section className="fsc-card" aria-labelledby="fsc-route-result-heading">
        <h2 id="fsc-route-result-heading">Recommended Official Pathway</h2>
        <p className="fsc-lead">
          <strong>Primary tier:</strong> {pathway.tierMeta.label} — <strong>{pathway.primaryAuthorityName}</strong>
        </p>
        <p>{pathway.recommendedAction}</p>
        <p className="fsc-muted">
          <strong>Statutory framework:</strong> {pathway.jurisdiction.statutoryFramework}
        </p>
        <p className="fsc-muted">
          <strong>Building focus ({pathway.buildingCategory.nbcGroup}):</strong> {pathway.buildingCategory.focus}
        </p>

        {pathway.advisories.length > 0 && (
          <ul className="fsc-advisory-list" aria-label="Data freshness and uncertainty advisories">
            {pathway.advisories.map((adv, idx) => (
              <li key={`${adv.badge}-${idx}`} className={`fsc-advisory fsc-advisory--${adv.severity}`}>
                <strong>{adv.badge}</strong> {adv.text}
              </li>
            ))}
          </ul>
        )}

        <div className="fsc-separation-box">
          <strong>Jurisdiction boundary:</strong> {pathway.jurisdiction.separationNote}
        </div>

        <ProvenanceCard provenance={pathway.provenance} />
      </section>

      <section className="fsc-card" aria-labelledby="fsc-tiers-heading">
        <h2 id="fsc-tiers-heading">Central, State, District &amp; Local-Body Differences</h2>
        <div className="fsc-tier-grid">
          {pathway.fourTierBreakdown.map((entry) => (
            <article key={entry.tier} className="fsc-tier-card">
              <h3>{entry.label}</h3>
              <p>{entry.authority}</p>
              <SafeOfficialLink href={entry.url} label="Visit official portal" />
            </article>
          ))}
        </div>

        <h3>Key Rules for {pathway.jurisdiction.name}</h3>
        <ul className="fsc-list">
          {pathway.jurisdiction.jurisdictionNuances.map((note, idx) => (
            <li key={idx}>{note}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function DocumentPrepPanel({
  checklist,
  checkedIds,
  onToggleItem,
  notes,
  onNotesChange,
  observationCheck,
  provenance,
}) {
  const completedCount = checklist.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-doc-heading">
        <div className="fsc-section-row">
          <h2 id="fsc-doc-heading">Document &amp; Fact Preparation Checklist</h2>
          <span className="fsc-badge fsc-badge--neutral">
            {completedCount} / {checklist.length} ready
          </span>
        </div>
        <p className="fsc-muted">
          Prepare objective, non-personal facts before opening an official portal. Do <strong>not</strong> upload files or enter Aadhaar, PAN, phone numbers, email addresses, certificate serials, complaint tickets, passwords, OTPs, or payment details.
        </p>

        <ul className="fsc-checklist">
          {checklist.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <li key={item.id} className="fsc-checklist__item">
                <label className="fsc-checklist__label">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>{' '}
                    {item.required ? <span className="fsc-tag">[REQUIRED]</span> : <span className="fsc-tag fsc-tag--opt">[OPTIONAL]</span>}
                  </span>
                </label>
                <p className="fsc-checklist__note">{item.note}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="fsc-card" aria-labelledby="fsc-notes-heading">
        <h2 id="fsc-notes-heading">Optional Non-Personal Observation Notes</h2>
        <label className="fsc-field fsc-field--full">
          <span>Draft factual questions or dated observations (no names, flat numbers, phone numbers, or ticket IDs)</span>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="Example: 28 Dec 2026 — Ground-floor stairwell exit door found locked during business hours at public commercial block near Main Chowk."
          />
        </label>

        {observationCheck.hasSensitive && (
          <div className="fsc-advisory fsc-advisory--warning" role="alert">
            <strong>[PRIVACY CHECK]</strong> Sensitive details detected and will be automatically redacted before saving locally or exporting:{' '}
            {observationCheck.findings.map((f) => f.label).join(', ')}.
          </div>
        )}
      </section>

      <ProvenanceCard provenance={provenance} title="Checklist Rule Provenance" />
    </div>
  );
}

export function StagesStatusPanel({ stages, matchedStatus, provenance }) {
  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-stages-heading">
        <h2 id="fsc-stages-heading">Five-Stage Verification &amp; Complaint Process</h2>
        <ol className="fsc-stage-list">
          {stages.map((stage) => (
            <li key={stage.id} className="fsc-stage-card">
              <div className="fsc-stage-card__head">
                <span className="fsc-step-num">Stage {stage.step}</span>
                <h3>{stage.title}</h3>
              </div>
              <p>{stage.summary}</p>
              <p className="fsc-muted"><strong>Expected output:</strong> {stage.keyOutput}</p>
              <p className="fsc-muted"><strong>Local context:</strong> {stage.jurisdictionContext}</p>
              <p className="fsc-pitfall"><strong>Common pitfall:</strong> {stage.commonPitfall}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="fsc-card" aria-labelledby="fsc-statuses-heading">
        <h2 id="fsc-statuses-heading">What Official Certificate &amp; Complaint Statuses Mean</h2>
        {matchedStatus && (
          <div className="fsc-advisory fsc-advisory--info">
            <strong>[YOUR SELECTION]</strong> {matchedStatus.label}: {matchedStatus.meaning}
          </div>
        )}
        <div className="fsc-status-grid">
          {STATUS_EXPLANATIONS.map((st) => (
            <article key={st.id} className="fsc-status-card">
              <span className="fsc-badge fsc-badge--neutral">{st.badge}</span>
              <h3>{st.label}</h3>
              <p>{st.meaning}</p>
              <p className="fsc-muted"><strong>Recommended next step:</strong> {st.nextAction}</p>
            </article>
          ))}
        </div>
      </section>

      <ProvenanceCard provenance={provenance} title="Process & Status Provenance" />
    </div>
  );
}

export function EscalationPanel({ ladder, provenance }) {
  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-escalation-heading">
        <h2 id="fsc-escalation-heading">Safe Step-by-Step Escalation Ladder</h2>
        <p className="fsc-muted">
          Always escalate in sequence where safe. For active smoke, fire, or imminent danger, bypass all complaint channels and call <strong>101</strong> or <strong>112</strong>.
        </p>

        <ol className="fsc-stage-list">
          {ladder.map((step) => (
            <li key={step.level} className="fsc-stage-card">
              <div className="fsc-stage-card__head">
                <span className="fsc-step-num">Level {step.level}</span>
                <h3>{step.title}</h3>
              </div>
              <p><strong>Authority for your area:</strong> {step.authorityHint}</p>
              <p><strong>When to use:</strong> {step.whenToUse}</p>
              <p className="fsc-muted"><strong>Bring / prepare:</strong> {step.docsNeeded}</p>
              <p className="fsc-pitfall"><strong>Safety &amp; scope note:</strong> {step.safetyNote}</p>
              <SafeOfficialLink href={step.portalUrl} label={`Official link: ${step.portalUrl}`} />
            </li>
          ))}
        </ol>
      </section>

      <ProvenanceCard provenance={provenance} title="Escalation Authority Provenance" />
    </div>
  );
}

export function SourcesPanel() {
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [dataKindFilter, setDataKindFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = summarizeSourceHealth();
  const filtered = filterSources({
    tier: tierFilter,
    freshness: freshnessFilter,
    dataKind: dataKindFilter,
    query,
  });

  const resetFilters = () => {
    setTierFilter('all');
    setFreshnessFilter('all');
    setDataKindFilter('all');
    setQuery('');
  };

  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-sources-heading">
        <h2 id="fsc-sources-heading">Official Sources, Rule Versions &amp; Data Freshness</h2>
        <div className="fsc-kpi-row" aria-label="Source catalog health summary">
          <div className="fsc-kpi"><span>{health.total}</span><small>Total entries</small></div>
          <div className="fsc-kpi"><span>{health.verified}</span><small>Verified (&le;180d)</small></div>
          <div className="fsc-kpi"><span>{health.outdated}</span><small>Outdated (&gt;180d)</small></div>
          <div className="fsc-kpi"><span>{health.conflicting}</span><small>Conflicting</small></div>
          <div className="fsc-kpi"><span>{health.incomplete + health.unavailable}</span><small>Incomplete / Unavail.</small></div>
        </div>

        <div className="fsc-form-grid">
          <label className="fsc-field">
            <span>Search sources</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by state, authority, or act..."
            />
          </label>
          <label className="fsc-field">
            <span>Government tier</span>
            <select value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
              <option value="all">All tiers</option>
              {JURISDICTION_TIERS.map((t) => (
                <option key={t.id} value={t.id}>{t.shortLabel}</option>
              ))}
            </select>
          </label>
          <label className="fsc-field">
            <span>Freshness state</span>
            <select value={freshnessFilter} onChange={(e) => setFreshnessFilter(e.target.value)}>
              <option value="all">All freshness states</option>
              <option value="verified">Verified</option>
              <option value="outdated">Outdated (&gt;180 days)</option>
              <option value="conflicting">Conflicting</option>
              <option value="incomplete">Incomplete</option>
              <option value="unavailable">Unavailable</option>
            </select>
          </label>
          <label className="fsc-field">
            <span>Record type</span>
            <select value={dataKindFilter} onChange={(e) => setDataKindFilter(e.target.value)}>
              <option value="all">All records</option>
              <option value="official_reference">Official references</option>
              <option value="illustrative_demo">Illustrative examples</option>
            </select>
          </label>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching sources"
            message="No source records matched your current search or filter settings."
            actionLabel="Reset source filters"
            onAction={resetFilters}
            compact
          />
        ) : (
          <ul className="fsc-source-list">
            {filtered.map((source) => (
              <li key={source.id} className="fsc-source-card">
                <div className="fsc-source-card__head">
                  <h3>{source.title}</h3>
                  <div className="fsc-badge-row">
                    <span className={`fsc-badge ${source.evaluatedFreshness.badge.cssClass}`}>
                      {source.evaluatedFreshness.badge.code}
                    </span>
                    <span className="fsc-tag">
                      {source.dataKind === 'illustrative_demo' ? '[DEMO EXAMPLE]' : '[OFFICIAL REF]'}
                    </span>
                  </div>
                </div>
                <p>{source.summary}</p>
                <dl className="fsc-meta-grid">
                  <div><dt>Authority</dt><dd>{source.authority}</dd></div>
                  <div><dt>Geography</dt><dd>{source.geography}</dd></div>
                  <div><dt>Last verified</dt><dd>{source.lastVerifiedAt}</dd></div>
                  <div><dt>Rule version</dt><dd>{source.ruleVersion}</dd></div>
                  <div className="fsc-meta-grid__full">
                    <dt>Official URL</dt>
                    <dd><SafeOfficialLink href={source.sourceUrl} label={source.sourceUrl} /></dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function CorrectionReportPanel({ onAnnounce }) {
  const [issueType, setIssueType] = useState('outdated_url');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildCorrectionReportDraft({ issueType, geography, officialUrl, summary });
    setResult(built);
    if (built.ok) {
      onAnnounce('Local redacted correction report draft generated. Nothing was transmitted.');
    } else {
      onAnnounce('Correction report has validation errors. Please review the highlighted fields.');
    }
  };

  return (
    <div className="fsc-panel-stack">
      <section className="fsc-card" aria-labelledby="fsc-correction-heading">
        <h2 id="fsc-correction-heading">Report an Outdated Link, Rule Change, or Conflict</h2>
        <p className="fsc-muted">
          This generates a <strong>local, unsent JSON draft</strong> with personal identifiers redacted. Review it before filing a GitHub issue or pull request against the catalog. Do not include personal or complaint data.
        </p>

        <form onSubmit={handleSubmit} className="fsc-form-grid" noValidate>
          <label className="fsc-field">
            <span>Issue category</span>
            <select value={issueType} onChange={(e) => setIssueType(e.target.value)}>
              {CORRECTION_ISSUE_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            {result?.errors?.issueType && <span className="fsc-error-text" role="alert">{result.errors.issueType}</span>}
          </label>

          <label className="fsc-field">
            <span>Affected state / district / local body</span>
            <input
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Pune Municipal Corporation, Maharashtra"
            />
            {result?.errors?.geography && <span className="fsc-error-text" role="alert">{result.errors.geography}</span>}
          </label>

          <label className="fsc-field fsc-field--full">
            <span>Official HTTPS .gov.in / .nic.in source URL (optional)</span>
            <input
              type="url"
              value={officialUrl}
              onChange={(e) => setOfficialUrl(e.target.value)}
              placeholder="https://example.gov.in/"
            />
            {result?.errors?.officialUrl && <span className="fsc-error-text" role="alert">{result.errors.officialUrl}</span>}
          </label>

          <label className="fsc-field fsc-field--full">
            <span>Factual summary of correction (minimum 15 characters, no personal data)</span>
            <textarea
              rows={4}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Describe the outdated rule, broken official URL, or jurisdiction handoff change..."
            />
            {result?.errors?.summary && <span className="fsc-error-text" role="alert">{result.errors.summary}</span>}
          </label>

          <div className="fsc-field--full">
            <button type="submit" className="fsc-btn fsc-btn--primary">
              Generate Local Redacted Draft
            </button>
          </div>
        </form>

        {result?.ok && result.draft && (
          <div className="fsc-draft-preview" role="region" aria-label="Generated local correction draft">
            <h3>Local Unsent Correction Draft</h3>
            {result.sensitiveFindings.length > 0 && (
              <p className="fsc-advisory fsc-advisory--warning">
                <strong>[REDACTED]</strong> Sensitive data was stripped: {result.sensitiveFindings.map((f) => f.label).join(', ')}.
              </p>
            )}
            <pre className="fsc-code-block">{JSON.stringify(result.draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <section className="fsc-card" aria-labelledby="fsc-glossary-heading">
      <h2 id="fsc-glossary-heading">Plain-Language Fire Safety &amp; Inspection Glossary</h2>
      <dl className="fsc-glossary-list">
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} className="fsc-glossary-item">
            <dt>{entry.term}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
