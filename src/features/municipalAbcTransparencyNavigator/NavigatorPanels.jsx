/**
 * @file NavigatorPanels.jsx
 * @description Modular, accessible UI panels for the Municipal Animal Birth
 * Control Programme Transparency Navigator (#7328).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  AUTHORITY_TIERS,
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  OFFICIAL_SOURCES,
  OVERSIGHT_STAGES,
  STATUS_DECODER,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  estimateFollowUpMilestones,
  filterOfficialSources,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ status = 'incomplete', badge = '[INCOMPLETE]' }) {
  const safeStatus = ['verified', 'outdated', 'conflicting', 'incomplete', 'unavailable', 'offline'].includes(
    status
  )
    ? status
    : 'incomplete';
  return (
    <span className={`abc-nav-badge abc-nav-badge--${safeStatus}`}>
      {badge}
    </span>
  );
}

export function ExternalOfficialLink({ url, children }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span className="abc-nav-muted">Official URL unavailable</span>;
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="abc-nav-link"
    >
      {children || safe}
    </a>
  );
}

export function ProvenanceBox({ title, provenance }) {
  if (!provenance) return null;
  return (
    <section className="abc-nav-provenance" aria-label={title}>
      <div className="abc-nav-provenance__head">
        <h3>{title}</h3>
        <StatusBadge status={provenance.status} badge={provenance.badge} />
      </div>
      <dl className="abc-nav-dl">
        <div>
          <dt>Responsible Authority</dt>
          <dd>{provenance.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{provenance.geography}</dd>
        </div>
        <div>
          <dt>Rule / Notice Version</dt>
          <dd>{provenance.ruleVersion}</dd>
        </div>
        <div>
          <dt>Last Verified Date</dt>
          <dd>{provenance.lastVerifiedAt}</dd>
        </div>
        <div>
          <dt>Primary Official Portal</dt>
          <dd>
            <ExternalOfficialLink url={provenance.sourceUrl} />
          </dd>
        </div>
        {provenance.secondaryPortalUrl && (
          <div>
            <dt>Secondary Official Portal</dt>
            <dd>
              <ExternalOfficialLink url={provenance.secondaryPortalUrl} />
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export function EvidenceChecklistPanel({ checklist, checkedIds, onToggle, pathwayLabel }) {
  const completedCount = checklist.filter((item) => checkedIds.includes(item.id)).length;
  return (
    <section className="abc-nav-card" aria-labelledby="abc-checklist-heading">
      <div className="abc-nav-card__head">
        <div>
          <h2 id="abc-checklist-heading">Adaptive Evidence & Document Checklist</h2>
          <p className="abc-nav-muted">
            Tailored for: <strong>{pathwayLabel}</strong>. Keep all evidence aggregate and non-personal — never record feeder names, private addresses, or exact GPS coordinates.
          </p>
        </div>
        <span className="abc-nav-progress" role="status" aria-live="polite">
          {completedCount} / {checklist.length} reviewed
        </span>
      </div>

      {checklist.length === 0 ? (
        <EmptyState
          title="No checklist items"
          message="Select a citizen pathway to view applicable evidence checks."
          compact
        />
      ) : (
        <ul className="abc-nav-checklist">
          {checklist.map((item) => {
            const isChecked = checkedIds.includes(item.id);
            return (
              <li key={item.id} className={`abc-nav-checkitem${isChecked ? ' is-checked' : ''}`}>
                <label className="abc-nav-checklabel">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggle(item.id)}
                  />
                  <span>
                    <strong>{item.title}</strong>{' '}
                    {item.required ? (
                      <span className="abc-nav-tag abc-nav-tag--req">Core</span>
                    ) : (
                      <span className="abc-nav-tag">Optional</span>
                    )}
                    <span className="abc-nav-checkdetail">{item.detail}</span>
                    <span className="abc-nav-checksource">
                      Source: <ExternalOfficialLink url={item.sourceUrl} />
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function OversightStagesPanel() {
  return (
    <section className="abc-nav-card" aria-labelledby="abc-oversight-heading">
      <h2 id="abc-oversight-heading">Sterilisation & Vaccination Oversight Stages (ABC Rules, 2023)</h2>
      <p className="abc-nav-muted">
        Plain-language summary of how authorised municipal ABC programmes are structured under the Prevention of Cruelty to Animals Act, 1960 and ABC Rules, 2023. Citizens observe and verify public disclosures only — never perform untrained capture or treatment.
      </p>
      <ol className="abc-nav-stages">
        {OVERSIGHT_STAGES.map((stage) => (
          <li key={stage.id} className="abc-nav-stage">
            <h3>{stage.title}</h3>
            <p>{stage.summary}</p>
            <p className="abc-nav-stage__safeguard">
              <strong>Safeguard:</strong> {stage.safeguard}
            </p>
            <p className="abc-nav-small">
              Official reference: <ExternalOfficialLink url={stage.sourceUrl} />
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function FollowUpAndStatusPanel({ filingDate, onFilingDateChange, copy }) {
  const milestones = useMemo(() => estimateFollowUpMilestones(filingDate), [filingDate]);

  return (
    <div className="abc-nav-stack">
      <section className="abc-nav-card" aria-labelledby="abc-followup-heading">
        <h2 id="abc-followup-heading">Non-Binding Grievance Follow-Up Planner</h2>
        <div className="abc-nav-field">
          <label htmlFor="abc-filing-date">{copy.filingDateLabel}</label>
          <input
            id="abc-filing-date"
            type="date"
            value={filingDate}
            onChange={(e) => onFilingDateChange(e.target.value)}
            aria-describedby="abc-filing-date-hint"
          />
          <p id="abc-filing-date-hint" className="abc-nav-small">
            {copy.filingDateHint}
          </p>
        </div>

        {milestones.status === 'invalid' && (
          <div className="abc-nav-alert abc-nav-alert--error" role="alert">
            {milestones.error}
          </div>
        )}

        {milestones.status === 'empty' && (
          <p className="abc-nav-muted">{milestones.note}</p>
        )}

        {milestones.status === 'ready' && (
          <div>
            <div className="abc-nav-alert abc-nav-alert--info" role="status" aria-live="polite">
              {milestones.note}
            </div>
            <ul className="abc-nav-milestones">
              {milestones.items.map((item) => (
                <li key={item.id}>
                  <span className="abc-nav-milestone-date">{item.targetDate}</span>
                  <div>
                    <strong>{item.title}</strong> ({item.offsetLabel})
                    <p className="abc-nav-small">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="abc-nav-card" aria-labelledby="abc-status-decoder-heading">
        <h2 id="abc-status-decoder-heading">Transparency Status Badges Explained</h2>
        <p className="abc-nav-muted">
          Status labels are always written in text (not color alone) so screen readers and printouts preserve exact verification state.
        </p>
        <ul className="abc-nav-decoder">
          {STATUS_DECODER.map((item) => (
            <li key={item.code}>
              <StatusBadge status={item.code} badge={item.badge} />
              <span>{item.meaning}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function EscalationPanel() {
  return (
    <section className="abc-nav-card" aria-labelledby="abc-escalation-heading">
      <h2 id="abc-escalation-heading">Safe Escalation Ladder</h2>
      <p className="abc-nav-muted">
        Escalate sequentially through official institutions. Do not confront handlers physically, pay intermediaries, or publish personal/feeder identifiers.
      </p>
      <ol className="abc-nav-ladder">
        {ESCALATION_LADDER.map((rung) => (
          <li key={String(rung.step)} className={rung.step === 'Emergency' ? 'is-emergency' : ''}>
            <div className="abc-nav-ladder__head">
              <span className="abc-nav-step-pill">
                {rung.step === 'Emergency' ? 'Emergency' : `Step ${rung.step}`}
              </span>
              <h3>{rung.level}</h3>
            </div>
            <p>
              <strong>When to use:</strong> {rung.whenToUse}
            </p>
            <p>
              <strong>What to share:</strong> {rung.whatToShare}
            </p>
            <p className="abc-nav-small">
              Official link: <ExternalOfficialLink url={rung.officialUrl} />
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel({ emptyTitle, emptyMessage }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeDemo, setIncludeDemo] = useState(true);

  const health = useMemo(() => summarizeSourceHealth(OFFICIAL_SOURCES), []);
  const filtered = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        tier: tierFilter,
        freshness: freshnessFilter,
        query: searchQuery,
        includeDemo,
      }),
    [tierFilter, freshnessFilter, searchQuery, includeDemo]
  );

  const resetFilters = () => {
    setTierFilter('all');
    setFreshnessFilter('all');
    setSearchQuery('');
    setIncludeDemo(true);
  };

  return (
    <section className="abc-nav-card" aria-labelledby="abc-sources-heading">
      <h2 id="abc-sources-heading">Official Sources & Freshness Registry</h2>
      <p className="abc-nav-muted">
        Every statutory reference links to an HTTPS `.gov.in` / `.nic.in` domain and shows its last-verified date. Entries older than 180 days are automatically promoted to <code>[OUTDATED]</code>.
      </p>

      <div className="abc-nav-summary-grid" role="status" aria-live="polite">
        <div className="abc-nav-stat"><span>Total</span><strong>{health.total}</strong></div>
        <div className="abc-nav-stat"><span>[VERIFIED]</span><strong>{health.verified}</strong></div>
        <div className="abc-nav-stat"><span>[OUTDATED]</span><strong>{health.outdated}</strong></div>
        <div className="abc-nav-stat"><span>[CONFLICT]</span><strong>{health.conflicting}</strong></div>
        <div className="abc-nav-stat"><span>[INCOMPLETE]</span><strong>{health.incomplete}</strong></div>
        <div className="abc-nav-stat"><span>[UNAVAILABLE]</span><strong>{health.unavailable}</strong></div>
      </div>

      <div className="abc-nav-filters">
        <div className="abc-nav-field">
          <label htmlFor="abc-src-search">Search sources</label>
          <input
            id="abc-src-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="e.g., AWBI, Maharashtra, MCD, Kerala"
          />
        </div>
        <div className="abc-nav-field">
          <label htmlFor="abc-src-tier">Tier</label>
          <select id="abc-src-tier" value={tierFilter} onChange={(e) => setTierFilter(e.target.value)}>
            <option value="all">All tiers</option>
            {AUTHORITY_TIERS.map((t) => (
              <option key={t.id} value={t.id}>{t.shortLabel}</option>
            ))}
          </select>
        </div>
        <div className="abc-nav-field">
          <label htmlFor="abc-src-fresh">Freshness</label>
          <select id="abc-src-fresh" value={freshnessFilter} onChange={(e) => setFreshnessFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
          </select>
        </div>
        <label className="abc-nav-checkbox-inline">
          <input
            type="checkbox"
            checked={includeDemo}
            onChange={(e) => setIncludeDemo(e.target.checked)}
          />
          <span>Include illustrative demo edge cases</span>
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          message={emptyMessage}
          actionLabel="Reset Source Filters"
          onAction={resetFilters}
          compact
        />
      ) : (
        <ul className="abc-nav-sources">
          {filtered.map((src) => (
            <li key={src.id} className="abc-nav-source-item">
              <div className="abc-nav-source-item__head">
                <h3>{src.title}</h3>
                <div className="abc-nav-badges-inline">
                  <StatusBadge status={src.evaluated.status} badge={src.evaluated.badge} />
                  {src.dataKind === 'illustrative_demo' && (
                    <span className="abc-nav-tag abc-nav-tag--demo">Illustrative Demo</span>
                  )}
                </div>
              </div>
              <p className="abc-nav-small">
                <strong>Authority:</strong> {src.authority} · <strong>Geography:</strong> {src.geography} · <strong>Last Verified:</strong> {src.lastVerifiedAt}
              </p>
              <p>{src.note}</p>
              <p className="abc-nav-small">
                URL: <ExternalOfficialLink url={src.sourceUrl} />
              </p>
            </li>
          ))}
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
  const [errors, setErrors] = useState([]);
  const [draft, setDraft] = useState(null);

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = buildCorrectionReportDraft({
      issueType,
      geography,
      sourceUrl,
      summary,
    });
    if (!result.ok) {
      setErrors(result.errors);
      setDraft(null);
      return;
    }
    setErrors([]);
    setDraft(result.draft);
  };

  const handleReset = () => {
    setGeography('');
    setSourceUrl('');
    setSummary('');
    setErrors([]);
    setDraft(null);
  };

  return (
    <section className="abc-nav-card" aria-labelledby="abc-correction-heading">
      <h2 id="abc-correction-heading">Report Outdated, Conflicting, or Missing Information</h2>
      <p className="abc-nav-muted">
        This form creates a <strong>local, unsent JSON draft</strong> inside your browser only. Do not enter personal identifiers, feeder addresses, phone numbers, or grievance IDs. Contributors submit verified updates via GitHub issues or pull requests.
      </p>

      <form className="abc-nav-form" onSubmit={handleSubmit} noValidate>
        <div className="abc-nav-field">
          <label htmlFor="abc-corr-type">Issue type</label>
          <select id="abc-corr-type" value={issueType} onChange={(e) => setIssueType(e.target.value)}>
            {CORRECTION_ISSUE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>

        <div className="abc-nav-field">
          <label htmlFor="abc-corr-geo">Affected State / UT / District / Local Body</label>
          <input
            id="abc-corr-geo"
            type="text"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="e.g., Maharashtra — Pune Municipal Corporation"
          />
        </div>

        <div className="abc-nav-field">
          <label htmlFor="abc-corr-url">Official HTTPS .gov.in / .nic.in reference URL (optional)</label>
          <input
            id="abc-corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://awbi.gov.in/"
          />
        </div>

        <div className="abc-nav-field">
          <label htmlFor="abc-corr-summary">Summary of correction (minimum 15 characters, zero personal data)</label>
          <textarea
            id="abc-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which portal link, notice date, or rule wording needs verification."
          />
        </div>

        {errors.length > 0 && (
          <div className="abc-nav-alert abc-nav-alert--error" role="alert">
            <ul>
              {errors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="abc-nav-actions">
          <button type="submit" className="abc-nav-btn abc-nav-btn--primary">
            Generate Local Correction Draft
          </button>
          <button type="button" className="abc-nav-btn" onClick={handleReset}>
            Clear Form
          </button>
        </div>
      </form>

      {draft && (
        <div className="abc-nav-alert abc-nav-alert--success" role="status" aria-live="polite">
          <strong>Local draft generated (not transmitted).</strong>
          <pre className="abc-nav-pre">{JSON.stringify(draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="abc-nav-card" aria-labelledby="abc-glossary-heading">
      <h2 id="abc-glossary-heading">Plain-Language ABC Glossary</h2>
      <dl className="abc-nav-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="abc-nav-glossary-item">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
