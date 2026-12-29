/**
 * @file GuidePanels.jsx
 * @description Modular, accessible UI panels for the Disaster Relief Household
 * Damage Assessment and Claim Guide (#7322).
 */

import { useMemo, useState } from 'react';
import {
  CORRECTION_CATEGORIES,
  FRESHNESS_LABELS,
  GLOSSARY_TERMS,
  TIER_OPTIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  computeCatalogHealth,
  filterSources,
  getSourceById,
} from './engine.js';
import { safeStrippedUrl } from './privacy.js';
import { isValidOfficialSourceUrl } from './schema.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status = 'unavailable' }) {
  const info = FRESHNESS_LABELS[status] || FRESHNESS_LABELS.unavailable;
  return (
    <span className={`dhdc-badge dhdc-badge--${status}`}>
      {info.code}
    </span>
  );
}

export function SafeOfficialLink({ url, label }) {
  const clean = safeStrippedUrl(url);
  if (!clean || !isValidOfficialSourceUrl(clean)) {
    return (
      <span className="dhdc-muted">
        [UNAVAILABLE] Official URL not verified
      </span>
    );
  }
  return (
    <a
      className="dhdc-link"
      href={clean}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || clean}
      <span className="dhdc-sr-only"> (opens official external website in new tab)</span>
    </a>
  );
}

export function ProvenanceMeta({ source, compact = false }) {
  if (!source) return null;
  return (
    <div className={`dhdc-provenance${compact ? ' dhdc-provenance--compact' : ''}`}>
      <div className="dhdc-provenance__row">
        <StatusBadge status={source.effectiveStatus} />
        <span className="dhdc-provenance__title">{source.authority}</span>
      </div>
      <dl className="dhdc-provenance__meta">
        <div>
          <dt>Geography</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedAt || 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Rule version</dt>
          <dd>{source.ruleVersion || 'Unavailable'}</dd>
        </div>
        <div>
          <dt>Official source</dt>
          <dd>
            <SafeOfficialLink url={source.sourceUrl} label={source.title} />
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function EvidenceChecklistPanel({
  items,
  checkedIds,
  onToggleItem,
  onResetTicks,
}) {
  const checkedSet = new Set(checkedIds);
  const completedCount = items.filter((item) => checkedSet.has(item.id)).length;

  return (
    <section aria-labelledby="dhdc-checklist-heading" className="dhdc-card">
      <div className="dhdc-card__header">
        <div>
          <h2 id="dhdc-checklist-heading">Evidence & Document Checklist</h2>
          <p className="dhdc-muted">
            Tailored to your selected hazard, property type, and workflow focus.
            Do <strong>not</strong> upload files or enter identity numbers in this guide.
          </p>
        </div>
        <div className="dhdc-progress" role="status" aria-live="polite">
          {completedCount} / {items.length} checked
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState
          compact
          title="No checklist items match this combination"
          message="Try selecting a broader workflow focus or reset filters to view standard evidence guidance."
        />
      ) : (
        <ul className="dhdc-checklist">
          {items.map((item) => {
            const isChecked = checkedSet.has(item.id);
            const inputId = `dhdc-check-${item.id}`;
            return (
              <li key={item.id} className="dhdc-checklist__item">
                <div className="dhdc-checklist__main">
                  <input
                    id={inputId}
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleItem(item.id)}
                  />
                  <label htmlFor={inputId} className="dhdc-checklist__label">
                    <span className="dhdc-req-tag">[{item.requirement.toUpperCase()}]</span>{' '}
                    <strong>{item.label}</strong>
                    <span className="dhdc-checklist__note">{item.note}</span>
                  </label>
                </div>
                <ProvenanceMeta source={item.source} compact />
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && completedCount > 0 && (
        <div className="dhdc-actions">
          <button
            type="button"
            className="dhdc-btn dhdc-btn--secondary"
            onClick={onResetTicks}
          >
            Uncheck all items
          </button>
        </div>
      )}
    </section>
  );
}

export function AssessmentStagesPanel({ stages }) {
  return (
    <section aria-labelledby="dhdc-stages-heading" className="dhdc-card">
      <h2 id="dhdc-stages-heading">Assessment Visit & Claim Stages</h2>
      <p className="dhdc-muted">
        Clear separation between urgent emergency help (Stage 1) and formal damage
        assessment/claims (Stages 2–6). No static day limits are invented — verify
        event-specific dates from your active district circular.
      </p>

      <ol className="dhdc-stage-list">
        {stages.map((stage) => (
          <li
            key={stage.id}
            className={`dhdc-stage${stage.isEmergencyOnly ? ' dhdc-stage--emergency' : ''}`}
          >
            <div className="dhdc-stage__header">
              <span className="dhdc-stage__num">Stage {stage.step}</span>
              <h3>{stage.title}</h3>
              {stage.isEmergencyOnly && (
                <span className="dhdc-badge dhdc-badge--emergency">[EMERGENCY ONLY]</span>
              )}
            </div>
            <p>{stage.description}</p>
            <p className="dhdc-muted">
              <strong>Timing note:</strong> {stage.timingNote}
            </p>
            <ProvenanceMeta source={stage.source} compact />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function EscalationPanel({ steps, outcome, outcomeSource }) {
  return (
    <section aria-labelledby="dhdc-escalation-heading" className="dhdc-card">
      <h2 id="dhdc-escalation-heading">Rejection, Under-Assessment & Appeal Ladder</h2>
      <div className="dhdc-callout dhdc-callout--info">
        <strong>Current selected stage:</strong> {outcome.label}
        <p>{outcome.recommendedAction}</p>
        <ProvenanceMeta source={outcomeSource} compact />
      </div>

      <p className="dhdc-muted">
        Escalate step by step and keep dated copies of every written objection or receipt
        outside this website. Submitting an appeal does <strong>not</strong> guarantee reversal or payout.
      </p>

      <ol className="dhdc-stage-list">
        {steps.map((step) => (
          <li
            key={step.level}
            className={`dhdc-stage${step.recommendedForOutcome ? ' dhdc-stage--highlighted' : ''}`}
          >
            <div className="dhdc-stage__header">
              <span className="dhdc-stage__num">Level {step.level}</span>
              <h3>{step.title}</h3>
              {step.recommendedForOutcome && (
                <span className="dhdc-badge dhdc-badge--verified">[RELEVANT NOW]</span>
              )}
            </div>
            <p>
              <strong>When to use:</strong> {step.whenToUse}
            </p>
            <p>
              <strong>Suggested action:</strong> {step.action}
            </p>
            <ProvenanceMeta source={step.source} compact />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function SourcesPanel() {
  const [tier, setTier] = useState('all');
  const [freshnessState, setFreshnessState] = useState('all');
  const [dataKind, setDataKind] = useState('all');
  const [query, setQuery] = useState('');

  const health = useMemo(() => computeCatalogHealth(), []);
  const results = useMemo(
    () => filterSources({ tier, freshnessState, dataKind, query }),
    [tier, freshnessState, dataKind, query],
  );

  const resetFilters = () => {
    setTier('all');
    setFreshnessState('all');
    setDataKind('all');
    setQuery('');
  };

  return (
    <section aria-labelledby="dhdc-sources-heading" className="dhdc-card">
      <h2 id="dhdc-sources-heading">Official Sources & Verification Status</h2>
      <p className="dhdc-muted">
        Sources older than 180 days are automatically promoted to <code>[OUTDATED]</code>.
        Non-live example notes are tagged <code>illustrative_demo</code>.
      </p>

      <div className="dhdc-health-grid" aria-label="Source health summary">
        <div className="dhdc-stat">
          <span className="dhdc-stat__value">{health.total}</span>
          <span className="dhdc-stat__label">Total records</span>
        </div>
        <div className="dhdc-stat">
          <span className="dhdc-stat__value">{health.verified}</span>
          <span className="dhdc-stat__label">[VERIFIED]</span>
        </div>
        <div className="dhdc-stat">
          <span className="dhdc-stat__value">{health.outdated}</span>
          <span className="dhdc-stat__label">[OUTDATED]</span>
        </div>
        <div className="dhdc-stat">
          <span className="dhdc-stat__value">{health.conflicting}</span>
          <span className="dhdc-stat__label">[CONFLICT]</span>
        </div>
        <div className="dhdc-stat">
          <span className="dhdc-stat__value">{health.incomplete + health.unavailable}</span>
          <span className="dhdc-stat__label">[INCOMPLETE/UNAVAILABLE]</span>
        </div>
      </div>

      <div className="dhdc-filters">
        <div className="dhdc-field">
          <label htmlFor="dhdc-src-query">Search sources</label>
          <input
            id="dhdc-src-query"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search authority, state, portal..."
          />
        </div>
        <div className="dhdc-field">
          <label htmlFor="dhdc-src-tier">Authority tier</label>
          <select id="dhdc-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            {TIER_OPTIONS.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="dhdc-field">
          <label htmlFor="dhdc-src-status">Freshness status</label>
          <select
            id="dhdc-src-status"
            value={freshnessState}
            onChange={(e) => setFreshnessState(e.target.value)}
          >
            <option value="all">All statuses</option>
            {Object.entries(FRESHNESS_LABELS).map(([key, info]) => (
              <option key={key} value={key}>{info.code} {info.label}</option>
            ))}
          </select>
        </div>
        <div className="dhdc-field">
          <label htmlFor="dhdc-src-kind">Record type</label>
          <select id="dhdc-src-kind" value={dataKind} onChange={(e) => setDataKind(e.target.value)}>
            <option value="all">All records</option>
            <option value="official_reference">Official references</option>
            <option value="illustrative_demo">Illustrative demo notes</option>
          </select>
        </div>
      </div>

      {results.length === 0 ? (
        <EmptyState
          compact
          title="No matching sources found"
          message="No bundled source records match your current filters."
          actionLabel="Reset source filters"
          onAction={resetFilters}
        />
      ) : (
        <ul className="dhdc-source-list">
          {results.map((source) => (
            <li key={source.id} className="dhdc-source-item">
              <div className="dhdc-source-item__top">
                <h3>{source.title}</h3>
                <div className="dhdc-badges">
                  <StatusBadge status={source.effectiveStatus} />
                  {source.dataKind === 'illustrative_demo' && (
                    <span className="dhdc-badge dhdc-badge--demo">[ILLUSTRATIVE_DEMO]</span>
                  )}
                </div>
              </div>
              <p>{source.coverageNote}</p>
              <ProvenanceMeta source={source} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [category, setCategory] = useState(CORRECTION_CATEGORIES[0].id);
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const draftResult = buildCorrectionReportDraft({
      category,
      geography,
      officialUrl,
      summary,
    });
    setResult(draftResult);
  };

  const errors = result && !result.ok ? result.errors : {};

  return (
    <section aria-labelledby="dhdc-correction-heading" className="dhdc-card">
      <h2 id="dhdc-correction-heading">Report a Source Correction (Local Draft Only)</h2>
      <p className="dhdc-muted">
        Generates an <strong>unsent local JSON draft</strong> (<code>transmitted: false</code>) so
        you can verify outdated URLs, conflicting circulars, or accessibility issues without
        submitting personal data or files.
      </p>

      <form onSubmit={handleSubmit} noValidate className="dhdc-form">
        <div className="dhdc-field">
          <label htmlFor="dhdc-corr-category">Issue category</label>
          <select
            id="dhdc-corr-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-invalid={Boolean(errors.category)}
          >
            {CORRECTION_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
          {errors.category && (
            <p className="dhdc-error-text" role="alert">{errors.category}</p>
          )}
        </div>

        <div className="dhdc-field">
          <label htmlFor="dhdc-corr-geo">Affected State / UT / District</label>
          <input
            id="dhdc-corr-geo"
            type="text"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="Example: Kerala — Ernakulam District"
            aria-invalid={Boolean(errors.geography)}
            aria-describedby={errors.geography ? 'dhdc-corr-geo-err' : undefined}
          />
          {errors.geography && (
            <p id="dhdc-corr-geo-err" className="dhdc-error-text" role="alert">
              {errors.geography}
            </p>
          )}
        </div>

        <div className="dhdc-field">
          <label htmlFor="dhdc-corr-url">
            Optional official HTTPS .gov.in / .nic.in link
          </label>
          <input
            id="dhdc-corr-url"
            type="url"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.gov.in/"
            aria-invalid={Boolean(errors.officialUrl)}
            aria-describedby={errors.officialUrl ? 'dhdc-corr-url-err' : undefined}
          />
          {errors.officialUrl && (
            <p id="dhdc-corr-url-err" className="dhdc-error-text" role="alert">
              {errors.officialUrl}
            </p>
          )}
        </div>

        <div className="dhdc-field">
          <label htmlFor="dhdc-corr-summary">
            Factual correction summary (min 15 characters; no personal/bank/claim data)
          </label>
          <textarea
            id="dhdc-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe which link, rule version, or authority detail changed."
            aria-invalid={Boolean(errors.summary)}
            aria-describedby={errors.summary ? 'dhdc-corr-summary-err' : undefined}
          />
          {errors.summary && (
            <p id="dhdc-corr-summary-err" className="dhdc-error-text" role="alert">
              {errors.summary}
            </p>
          )}
        </div>

        <div className="dhdc-actions">
          <button type="submit" className="dhdc-btn dhdc-btn--primary">
            Generate Unsent Local Draft
          </button>
          <button
            type="button"
            className="dhdc-btn dhdc-btn--secondary"
            onClick={() => {
              setGeography('');
              setOfficialUrl('');
              setSummary('');
              setResult(null);
            }}
          >
            Reset Form
          </button>
        </div>
      </form>

      {result && result.ok && (
        <div className="dhdc-callout dhdc-callout--success" role="status" aria-live="polite">
          <h3>[SUCCESS] Local unsent correction draft ready</h3>
          <p>
            Nothing was sent over the network. Review the redacted JSON below before sharing in a
            GitHub issue or pull request.
          </p>
          {result.sensitiveFlags.length > 0 && (
            <p className="dhdc-warning-inline">
              Sensitive content was automatically redacted ({result.sensitiveFlags.join(', ')}).
            </p>
          )}
          <pre className="dhdc-code">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section aria-labelledby="dhdc-glossary-heading" className="dhdc-card">
      <h2 id="dhdc-glossary-heading">Plain-Language Disaster Relief Glossary</h2>
      <dl className="dhdc-glossary">
        {GLOSSARY_TERMS.map((entry) => {
          const source = getSourceById(entry.sourceId);
          return (
            <div key={entry.term} className="dhdc-glossary__item">
              <dt>{entry.term}</dt>
              <dd>
                <p>{entry.meaning}</p>
                <ProvenanceMeta source={source} compact />
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
