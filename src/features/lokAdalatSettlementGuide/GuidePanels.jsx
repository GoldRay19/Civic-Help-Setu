/**
 * @file GuidePanels.jsx
 * @description Accessible, modular panels for the Lok Adalat Settlement
 * Readiness and Post-Award Record Guide (#6947).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  PROCESS_STAGES,
  STATUS_DECODER,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterSources,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ code, label, tone = 'muted', isDemo = false }) {
  return (
    <span className="la-badge-group">
      <span className={`la-badge la-badge--${tone}`} title={label}>
        {code}
      </span>
      {isDemo && (
        <span className="la-badge la-badge--demo" title="Illustrative edge-case example">
          [DEMO]
        </span>
      )}
    </span>
  );
}

export function ProvenanceBox({ source, status, copy }) {
  const href = safeHttpUrl(source?.sourceUrl);
  return (
    <aside className="la-provenance" aria-label={copy.common.provenanceHeading}>
      <div className="la-provenance__header">
        <h3>{copy.common.provenanceHeading}</h3>
        <StatusBadge
          code={status.badgeCode}
          label={status.badgeLabel}
          tone={status.tone}
          isDemo={status.isDemo}
        />
      </div>
      <dl className="la-provenance__grid">
        <div>
          <dt>{copy.common.authority}</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>{copy.common.geography}</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>{copy.common.ruleVersion}</dt>
          <dd>
            <code>{source.ruleVersion}</code>
          </dd>
        </div>
        <div>
          <dt>{copy.common.lastVerified}</dt>
          <dd>
            {source.lastVerifiedAt}
            {typeof status.ageDays === 'number' ? ` (${status.ageDays}d ago)` : ''}
          </dd>
        </div>
      </dl>
      {source.note && <p className="la-provenance__note">{source.note}</p>}
      {href && (
        <p className="la-provenance__link-row">
          <a href={href} target="_blank" rel="noopener noreferrer" className="la-link">
            {copy.common.officialLink}: {source.title}
          </a>
          <span className="la-muted"> ({copy.common.notOfficialService})</span>
        </p>
      )}
    </aside>
  );
}

export function DocumentPrepPanel({ checklist, onToggleDoc, copy }) {
  return (
    <section className="la-panel" aria-labelledby="la-docs-heading">
      <div className="la-panel__header">
        <h2 id="la-docs-heading">Settlement Document Preparation Checklist</h2>
        <span className="la-counter" aria-live="polite">
          {checklist.checkedRequiredCount}/{checklist.requiredCount} required ready (
          {checklist.checkedCount}/{checklist.totalCount} total)
        </span>
      </div>
      <p className="la-muted">{copy.common.noUploads}</p>
      <ul className="la-checklist">
        {checklist.items.map((item) => (
          <li key={item.id} className="la-checklist__item">
            <label className="la-check-label">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onToggleDoc(item.id)}
              />
              <span>
                <strong>{item.title}</strong>{' '}
                <span className={`la-tag ${item.required ? 'la-tag--req' : 'la-tag--opt'}`}>
                  {item.required ? 'Required' : 'Optional'}
                </span>
                <span className="la-check-detail">{item.detail}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {checklist.allRequiredReady && (
        <p className="la-callout la-callout--ok" role="status">
          All listed required preparation items are checked off. Confirm any district-specific
          copies or forms on the official DLSA/TLSC notice before attending.
        </p>
      )}
    </section>
  );
}

export function PostAwardRecordPanel({
  checklist,
  onTogglePostAward,
  awardDate,
  onAwardDateChange,
  milestonesResult,
  copy,
}) {
  return (
    <section className="la-panel" aria-labelledby="la-post-award-heading">
      <div className="la-panel__header">
        <h2 id="la-post-award-heading">Post-Award Record, Copy, Refund &amp; Compliance Guide</h2>
        <span className="la-counter" aria-live="polite">
          {checklist.checkedCriticalCount}/{checklist.criticalCount} critical done
        </span>
      </div>
      <div className="la-callout la-callout--warn" role="note">
        <strong>Section 21 Finality:</strong> Every Lok Adalat Award is deemed a decree of a Civil
        Court. It is final and binding, and <strong>NO regular appeal lies</strong> under Section
        21(2) of the Legal Services Authorities Act, 1987.
      </div>

      <div className="la-field">
        <label htmlFor="la-award-date">{copy.controls.awardDate}</label>
        <input
          id="la-award-date"
          type="date"
          value={awardDate}
          onChange={(e) => onAwardDateChange(e.target.value)}
        />
      </div>

      {milestonesResult.status === 'invalid' && (
        <p className="la-callout la-callout--danger" role="alert">
          {milestonesResult.message}
        </p>
      )}
      {milestonesResult.status === 'empty' && (
        <p className="la-muted">{milestonesResult.message}</p>
      )}
      {milestonesResult.status === 'ready' && (
        <div className="la-milestones">
          <h3>Suggested Follow-Up Milestones (Non-Binding)</h3>
          <p className="la-muted">{milestonesResult.nonBindingNotice}</p>
          <ul className="la-milestone-list">
            {milestonesResult.milestones.map((m) => (
              <li key={m.label} className="la-milestone-item">
                <strong>{m.suggestedDate}</strong> — {m.label}
                <span className="la-check-detail">{m.note}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="la-checklist">
        {checklist.items.map((item) => (
          <li key={item.id} className="la-checklist__item">
            <label className="la-check-label">
              <input
                type="checkbox"
                checked={item.checked}
                onChange={() => onTogglePostAward(item.id)}
              />
              <span>
                <strong>{item.title}</strong>{' '}
                <span className={`la-tag ${item.critical ? 'la-tag--req' : 'la-tag--opt'}`}>
                  {item.critical ? 'Critical Record' : 'Situational'}
                </span>
                <span className="la-check-detail">{item.detail}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function StagesAndStatusPanel() {
  return (
    <section className="la-panel" aria-labelledby="la-stages-heading">
      <h2 id="la-stages-heading">Lok Adalat Process Stages</h2>
      <ol className="la-stage-list">
        {PROCESS_STAGES.map((item) => (
          <li key={item.stage} className="la-stage-item">
            <span className="la-stage-num" aria-hidden="true">
              {item.stage}
            </span>
            <div>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="la-subhead">Status Decoder</h2>
      <div className="la-table-wrap">
        <table className="la-table">
          <thead>
            <tr>
              <th scope="col">Status</th>
              <th scope="col">What It Means</th>
              <th scope="col">Recommended Next Action</th>
            </tr>
          </thead>
          <tbody>
            {STATUS_DECODER.map((row) => (
              <tr key={row.code}>
                <td>
                  <strong>{row.label}</strong>
                </td>
                <td>{row.meaning}</td>
                <td>{row.nextAction}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EscalationPanel({ routing }) {
  return (
    <section className="la-panel" aria-labelledby="la-escalation-heading">
      <h2 id="la-escalation-heading">Safe Escalation &amp; Post-Award Remedies</h2>
      <div className="la-callout la-callout--warn" role="note">
        <strong>Scope &amp; Emergency Notice:</strong> Civic Help Setu is not a legal
        determination tool or emergency dispatch system. For urgent personal safety emergencies in
        India, contact official emergency services directly. NALSA Helpline <strong>15100</strong>{' '}
        provides free legal-aid routing information only.
      </div>
      <p className="la-muted">
        <strong>Jurisdiction note ({routing.jurisdiction.name}):</strong>{' '}
        {routing.jurisdiction.helplineNote}
      </p>
      <ol className="la-escalation-list">
        {ESCALATION_LADDER.map((item) => {
          const href = safeHttpUrl(item.officialUrl);
          return (
            <li key={item.step} className="la-escalation-item">
              <h3>
                Step {item.step}: {item.title}
              </h3>
              <p>
                <strong>When to use:</strong> {item.when}
              </p>
              <p>{item.note}</p>
              {href && (
                <a href={href} target="_blank" rel="noopener noreferrer" className="la-link">
                  Official Reference Link
                </a>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function SourcesPanel({ copy }) {
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('all');
  const [freshness, setFreshness] = useState('all');
  const [includeDemo, setIncludeDemo] = useState(true);

  const health = useMemo(() => summarizeSourceHealth(), []);
  const filtered = useMemo(
    () => filterSources({ search, tier, freshness, includeDemo }),
    [search, tier, freshness, includeDemo]
  );

  const clearFilters = () => {
    setSearch('');
    setTier('all');
    setFreshness('all');
    setIncludeDemo(true);
  };

  return (
    <section className="la-panel" aria-labelledby="la-sources-heading">
      <h2 id="la-sources-heading">Official Sources &amp; Freshness Transparency</h2>
      <div className="la-stats-row" aria-label="Source health summary">
        <span>Total: <strong>{health.total}</strong></span>
        <span>[VERIFIED]: <strong>{health.verified}</strong></span>
        <span>[OUTDATED]: <strong>{health.outdated}</strong></span>
        <span>[CONFLICT]: <strong>{health.conflicting}</strong></span>
        <span>[INCOMPLETE]: <strong>{health.incomplete}</strong></span>
        <span>[UNAVAILABLE]: <strong>{health.unavailable}</strong></span>
        <span>[DEMO]: <strong>{health.demoCount}</strong></span>
      </div>

      <div className="la-filters">
        <div className="la-field">
          <label htmlFor="la-source-search">Search sources</label>
          <input
            id="la-source-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g., NALSA, Maharashtra, eCourts, refund"
          />
        </div>
        <div className="la-field">
          <label htmlFor="la-source-tier">Tier</label>
          <select id="la-source-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortLabel}
              </option>
            ))}
          </select>
        </div>
        <div className="la-field">
          <label htmlFor="la-source-freshness">Status</label>
          <select
            id="la-source-freshness"
            value={freshness}
            onChange={(e) => setFreshness(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
          </select>
        </div>
      </div>

      <label className="la-check-label la-inline-check">
        <input
          type="checkbox"
          checked={includeDemo}
          onChange={(e) => setIncludeDemo(e.target.checked)}
        />
        <span>Include illustrative edge-case examples ([DEMO])</span>
      </label>

      {filtered.length === 0 ? (
        <EmptyState
          title={copy.states.emptyTitle}
          message={copy.states.emptyMessage}
          actionLabel={copy.states.emptyAction}
          onAction={clearFilters}
          compact
        />
      ) : (
        <ul className="la-source-list">
          {filtered.map((source) => {
            const href = safeHttpUrl(source.sourceUrl);
            return (
              <li key={source.id} className="la-source-card">
                <div className="la-source-card__top">
                  <h3>{source.title}</h3>
                  <StatusBadge
                    code={source.status.badgeCode}
                    label={source.status.badgeLabel}
                    tone={source.status.tone}
                    isDemo={source.status.isDemo}
                  />
                </div>
                <p className="la-source-meta">
                  <strong>{copy.common.authority}:</strong> {source.authority} ·{' '}
                  <strong>{copy.common.geography}:</strong> {source.geography} ·{' '}
                  <strong>{copy.common.ruleVersion}:</strong> <code>{source.ruleVersion}</code> ·{' '}
                  <strong>{copy.common.lastVerified}:</strong> {source.lastVerifiedAt}
                </p>
                <p>{source.note}</p>
                {href && (
                  <a href={href} target="_blank" rel="noopener noreferrer" className="la-link">
                    {href}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    setResult(buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary }));
  };

  const handleReset = () => {
    setGeography('');
    setSourceUrl('');
    setSummary('');
    setResult(null);
  };

  return (
    <section className="la-panel" aria-labelledby="la-correction-heading">
      <h2 id="la-correction-heading">Report an Outdated or Conflicting Source (Local Draft Only)</h2>
      <p className="la-muted">
        This form does <strong>NOT</strong> transmit data over the network. It validates your input
        and creates a local JSON draft you can review and share via the repository issue tracker
        without any personal details.
      </p>

      <form className="la-form" onSubmit={handleSubmit} noValidate>
        <div className="la-field">
          <label htmlFor="la-corr-type">Issue type</label>
          <select
            id="la-corr-type"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            {CORRECTION_ISSUE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="la-field">
          <label htmlFor="la-corr-geo">Affected State / UT / District / Local Body</label>
          <input
            id="la-corr-geo"
            type="text"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="e.g., Pune District, Maharashtra"
            required
          />
        </div>

        <div className="la-field">
          <label htmlFor="la-corr-url">Official HTTPS .gov.in / .nic.in URL (optional)</label>
          <input
            id="la-corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://nalsa.gov.in/..."
          />
        </div>

        <div className="la-field">
          <label htmlFor="la-corr-summary">Concise description (min 15 chars, NO personal data)</label>
          <textarea
            id="la-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which link, circular, fee rule, or contact detail changed."
            required
          />
        </div>

        <div className="la-actions">
          <button type="submit" className="la-btn la-btn--primary">
            Generate Local Draft
          </button>
          <button type="button" className="la-btn" onClick={handleReset}>
            Reset
          </button>
        </div>
      </form>

      {result && !result.valid && (
        <div className="la-callout la-callout--danger" role="alert">
          <strong>Please fix the following before creating a draft:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.valid && (
        <div className="la-callout la-callout--ok" role="status">
          <strong>Local unsent correction draft generated:</strong>
          <pre className="la-code-block">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="la-panel" aria-labelledby="la-glossary-heading">
      <h2 id="la-glossary-heading">Plain-Language Legal Services Glossary</h2>
      <dl className="la-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="la-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
