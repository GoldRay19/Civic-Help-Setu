/**
 * @file GuidePanels.jsx
 * @description Modular, accessible panels for the Government Service Delivery
 * Guarantee Deadline and Compensation Guide (#6949).
 */

import { useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  GLOSSARY_ITEMS,
  OFFICIAL_SOURCES,
  STATUS_EXPLANATIONS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterOfficialSources,
  summarizeDataHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

function badgeClassName(state) {
  switch (state) {
    case 'verified':
      return 'sdg-badge sdg-badge--verified';
    case 'outdated':
      return 'sdg-badge sdg-badge--outdated';
    case 'conflicting':
      return 'sdg-badge sdg-badge--conflicting';
    case 'unavailable':
      return 'sdg-badge sdg-badge--unavailable';
    default:
      return 'sdg-badge sdg-badge--incomplete';
  }
}

export function ProvenanceBox({ provenance, heading = 'Source & Rule Provenance' }) {
  if (!provenance) return null;
  const safePrimary = safeHttpUrl(provenance.sourceUrl);
  const safeSecondary = safeHttpUrl(provenance.secondaryUrl);

  return (
    <aside className="sdg-provenance" aria-label={heading}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
        <strong>{heading}</strong>
        <span className={badgeClassName(provenance.freshnessState)}>
          {provenance.badgeLabel}
        </span>
        {provenance.dataKind === 'illustrative_demo' && (
          <span className="sdg-badge">[ILLUSTRATIVE EXAMPLE]</span>
        )}
      </div>
      <dl>
        <div>
          <dt>Authority</dt>
          <dd>{provenance.authority}</dd>
        </div>
        <div>
          <dt>Geography</dt>
          <dd>{provenance.geography}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{provenance.lastVerifiedAt}</dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{provenance.ruleVersion}</dd>
        </div>
        <div>
          <dt>Official Source URL</dt>
          <dd>
            {safePrimary ? (
              <a href={safePrimary} target="_blank" rel="noopener noreferrer">
                {safePrimary}
              </a>
            ) : (
              'Not available'
            )}
            {safeSecondary && safeSecondary !== safePrimary && (
              <>
                {' • '}
                <a href={safeSecondary} target="_blank" rel="noopener noreferrer">
                  Secondary official portal
                </a>
              </>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function DocumentPrepPanel({
  checklist,
  checkedDocIds,
  onToggleDoc,
  serviceNote,
  onServiceNoteChange,
  notes,
  onNotesChange,
  draftIssues,
  pathway,
}) {
  return (
    <section className="sdg-panel" aria-labelledby="sdg-docs-heading">
      <h2 id="sdg-docs-heading">Document Preparation Checklist</h2>
      <p>
        Tailored to stage: <strong>{pathway.stage.label}</strong>. Nothing is uploaded here —
        keep original receipts and identity records strictly for the official government portal.
      </p>

      <div className="sdg-banner sdg-banner--privacy" role="note">
        <strong>Data minimization reminder:</strong> Do not paste Aadhaar, PAN, phone numbers,
        emails, live application/RTPS reference IDs, bank/UPI details, OTPs, passwords, or
        personal/officer names. No file uploads are accepted.
      </div>

      <ul className="sdg-checklist">
        {checklist.map((item) => {
          const isChecked = checkedDocIds.includes(item.id);
          const inputId = `sdg-check-${item.id}`;
          return (
            <li key={item.id} className="sdg-checklist-item">
              <input
                id={inputId}
                type="checkbox"
                checked={isChecked}
                onChange={() => onToggleDoc(item.id)}
              />
              <div>
                <label htmlFor={inputId}>
                  <strong>{item.required ? '[REQUIRED]' : '[OPTIONAL]'}</strong> {item.label}
                </label>
                <p className="sdg-muted" style={{ margin: '0.2rem 0 0' }}>
                  {item.privacyTip}
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="sdg-grid sdg-grid--two" style={{ marginTop: '1rem' }}>
        <div className="sdg-field">
          <label htmlFor="sdg-service-note">
            Generic service label (optional, no ID numbers)
          </label>
          <input
            id="sdg-service-note"
            className="sdg-input"
            type="text"
            value={serviceNote}
            onChange={(e) => onServiceNoteChange(e.target.value)}
            placeholder="e.g., Income certificate renewal"
            maxLength={120}
          />
        </div>
        <div className="sdg-field">
          <label htmlFor="sdg-notes">
            Questions to confirm with office (optional, redacted before saving/export)
          </label>
          <textarea
            id="sdg-notes"
            className="sdg-textarea"
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="e.g., Confirm whether Saturdays count as working days for this schedule"
            maxLength={400}
          />
        </div>
      </div>

      {draftIssues.length > 0 && (
        <div className="sdg-banner sdg-banner--error" role="alert" style={{ marginTop: '1rem' }}>
          <strong>Sensitive information detected — please remove before saving or exporting:</strong>
          <ul className="sdg-list">
            {draftIssues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      <ProvenanceBox provenance={pathway.provenance} />
    </section>
  );
}

export function StagesAndStatusPanel({ stages, pathway }) {
  return (
    <section className="sdg-panel" aria-labelledby="sdg-stages-heading">
      <h2 id="sdg-stages-heading">Process Stages & Data Status Meanings</h2>
      <p>
        Standard lifecycle from verifying notified coverage through appeal and penalty/compensation review.
        Only the official Appellate Authority or Commission can determine delay liability.
      </p>

      <ol className="sdg-list" style={{ paddingLeft: '1.3rem' }}>
        {stages.map((stage) => (
          <li key={stage.id} className="sdg-card" style={{ marginBottom: '0.75rem', listStyle: 'none' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
              <strong>
                {stage.order}. {stage.title}
              </strong>
              <span className="sdg-badge">{stage.statusBadge}</span>
              <span className={badgeClassName(pathway.provenance.freshnessState)}>
                {stage.badgeLabel}
              </span>
            </div>
            <p style={{ margin: '0.35rem 0 0.25rem' }}>{stage.detail}</p>
            <p className="sdg-muted" style={{ margin: 0 }}>
              Authority: {stage.authority} • Rule version: {stage.ruleVersion} • Last verified:{' '}
              {stage.lastVerifiedAt}
            </p>
          </li>
        ))}
      </ol>

      <h3 style={{ marginTop: '1.5rem' }}>How Source Freshness Badges Work</h3>
      <div className="sdg-grid sdg-grid--two">
        {STATUS_EXPLANATIONS.map((item) => (
          <div key={item.code} className="sdg-card">
            <span className={badgeClassName(item.code)}>{item.label}</span>
            <p style={{ margin: '0.4rem 0 0' }}>{item.meaning}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EscalationPanel({ routes, pathway }) {
  return (
    <section className="sdg-panel" aria-labelledby="sdg-escalation-heading">
      <h2 id="sdg-escalation-heading">Safe Escalation & Appeal Ladder</h2>
      <p>
        Ordered pathway for <strong>{pathway.profile.name}</strong> ({pathway.tier.label}).
        Escalating out of sequence or only filing on a general grievance portal may miss statutory RTPS appeal windows.
      </p>

      <div className="sdg-banner sdg-banner--warning" role="note">
        <strong>Penalty vs. Compensation distinction:</strong> {pathway.compensationNotice}
      </div>

      <div className="sdg-grid">
        {routes.map((route) => {
          const safeUrl = safeHttpUrl(route.officialUrl);
          return (
            <div key={`${route.step}-${route.level}`} className="sdg-card">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', alignItems: 'center' }}>
                <span className="sdg-badge">{route.level}</span>
                <strong>{route.action}</strong>
              </div>
              <p className="sdg-muted" style={{ margin: '0.35rem 0' }}>
                {route.note}
              </p>
              {safeUrl && (
                <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                  Open official portal ({safeUrl})
                </a>
              )}
            </div>
          );
        })}
      </div>

      <ProvenanceBox provenance={pathway.provenance} heading="Escalation Source Metadata" />
    </section>
  );
}

export function SourcesPanel({ sources = OFFICIAL_SOURCES }) {
  const [tierFilter, setTierFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [query, setQuery] = useState('');

  const health = summarizeDataHealth(sources);
  const filtered = filterOfficialSources(sources, {
    tier: tierFilter,
    stateFilter,
    query,
  });

  return (
    <section className="sdg-panel" aria-labelledby="sdg-sources-heading">
      <h2 id="sdg-sources-heading">Official Sources & Freshness Registry</h2>
      <p>
        Every official reference uses HTTPS <code>.gov.in</code> or <code>.nic.in</code> domains.
        Records older than 180 days are automatically promoted to <strong>[OUTDATED]</strong>.
        Illustrative edge-case records are explicitly labelled <strong>[ILLUSTRATIVE EXAMPLE]</strong>.
      </p>

      <div className="sdg-health-grid" aria-label="Source health summary">
        <div className="sdg-health-tile">
          <span className="sdg-health-num">{health.verified}</span>
          <span>[VERIFIED]</span>
        </div>
        <div className="sdg-health-tile">
          <span className="sdg-health-num">{health.outdated}</span>
          <span>[OUTDATED]</span>
        </div>
        <div className="sdg-health-tile">
          <span className="sdg-health-num">{health.conflicting}</span>
          <span>[CONFLICT]</span>
        </div>
        <div className="sdg-health-tile">
          <span className="sdg-health-num">{health.unavailable}</span>
          <span>[UNAVAILABLE]</span>
        </div>
        <div className="sdg-health-tile">
          <span className="sdg-health-num">{health.incomplete}</span>
          <span>[INCOMPLETE]</span>
        </div>
      </div>

      <div className="sdg-grid sdg-grid--two" style={{ marginBottom: '1rem' }}>
        <div className="sdg-field">
          <label htmlFor="sdg-source-tier">Filter by jurisdiction tier</label>
          <select
            id="sdg-source-tier"
            className="sdg-select"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central / Union</option>
            <option value="state">State / UT</option>
            <option value="district">District</option>
            <option value="local_body">Local Body</option>
          </select>
        </div>
        <div className="sdg-field">
          <label htmlFor="sdg-source-state">Filter by freshness status</label>
          <select
            id="sdg-source-state"
            className="sdg-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
            <option value="incomplete">[INCOMPLETE]</option>
          </select>
        </div>
      </div>

      <div className="sdg-field" style={{ marginBottom: '1rem' }}>
        <label htmlFor="sdg-source-query">Search sources</label>
        <input
          id="sdg-source-query"
          className="sdg-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by state, authority, portal, or rule version"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching sources"
          message="No source records matched your current filter combination."
          actionLabel="Reset filters"
          onAction={() => {
            setTierFilter('all');
            setStateFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="sdg-grid">
          {filtered.map((source) => {
            const safeUrl = safeHttpUrl(source.sourceUrl);
            return (
              <article key={source.id} className="sdg-card">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                  <span className={badgeClassName(source.status.effectiveState)}>
                    {source.status.badgeLabel}
                  </span>
                  <span className="sdg-badge">{source.tier.replace('_', ' ')}</span>
                  {source.dataKind === 'illustrative_demo' && (
                    <span className="sdg-badge">[ILLUSTRATIVE EXAMPLE]</span>
                  )}
                </div>
                <h3 style={{ margin: '0.45rem 0 0.25rem', fontSize: '1.05rem' }}>
                  {source.title}
                </h3>
                <p style={{ margin: '0 0 0.4rem' }}>{source.summary}</p>
                <p className="sdg-muted" style={{ margin: 0 }}>
                  <strong>Authority:</strong> {source.authority} • <strong>Geography:</strong>{' '}
                  {source.geography} • <strong>Rule version:</strong> {source.ruleVersion} •{' '}
                  <strong>Last verified:</strong> {source.lastVerifiedAt}
                </p>
                {safeUrl && (
                  <p style={{ margin: '0.35rem 0 0' }}>
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                      {safeUrl}
                    </a>
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('');
  const [geography, setGeography] = useState('');
  const [officialUrl, setOfficialUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  function handleSubmit(event) {
    event.preventDefault();
    const built = buildCorrectionReportDraft({
      issueType,
      geography,
      officialUrl,
      summary,
    });
    setResult(built);
  }

  return (
    <section className="sdg-panel" aria-labelledby="sdg-correction-heading">
      <h2 id="sdg-correction-heading">Report an Outdated or Incorrect Rule</h2>
      <p>
        Builds a <strong>local, unsent JSON draft</strong> for review — nothing is transmitted from
        this page. Submit verified corrections via a GitHub issue or pull request without personal data.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <div className="sdg-grid sdg-grid--two">
          <div className="sdg-field">
            <label htmlFor="sdg-corr-type">Issue type (required)</label>
            <select
              id="sdg-corr-type"
              className="sdg-select"
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
            >
              <option value="">Select issue type...</option>
              {CORRECTION_ISSUE_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            {result?.errors?.issueType && (
              <span className="sdg-error-text">{result.errors.issueType}</span>
            )}
          </div>

          <div className="sdg-field">
            <label htmlFor="sdg-corr-geo">State / district / local-body scope (required)</label>
            <input
              id="sdg-corr-geo"
              className="sdg-input"
              type="text"
              value={geography}
              onChange={(e) => setGeography(e.target.value)}
              placeholder="e.g., Maharashtra — Pune Municipal Corporation"
            />
            {result?.errors?.geography && (
              <span className="sdg-error-text">{result.errors.geography}</span>
            )}
          </div>
        </div>

        <div className="sdg-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="sdg-corr-url">Official HTTPS .gov.in / .nic.in link (optional)</label>
          <input
            id="sdg-corr-url"
            className="sdg-input"
            type="url"
            value={officialUrl}
            onChange={(e) => setOfficialUrl(e.target.value)}
            placeholder="https://example.gov.in/..."
          />
          {result?.errors?.officialUrl && (
            <span className="sdg-error-text">{result.errors.officialUrl}</span>
          )}
        </div>

        <div className="sdg-field" style={{ marginTop: '0.85rem' }}>
          <label htmlFor="sdg-corr-summary">
            Plain-language correction summary (required, min 15 chars, no personal data)
          </label>
          <textarea
            id="sdg-corr-summary"
            className="sdg-textarea"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe what changed and cite the Gazette or portal section without any applicant data."
          />
          {result?.errors?.summary && (
            <span className="sdg-error-text">{result.errors.summary}</span>
          )}
        </div>

        {result?.sensitiveIssues?.length > 0 && (
          <div className="sdg-banner sdg-banner--error" role="alert" style={{ marginTop: '0.85rem' }}>
            <strong>Sensitive information blocked:</strong>
            <ul className="sdg-list">
              {result.sensitiveIssues.map((msg) => (
                <li key={msg}>{msg}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="sdg-actions">
          <button type="submit" className="sdg-btn">
            Validate & Generate Local Draft
          </button>
          <button
            type="button"
            className="sdg-btn sdg-btn--secondary"
            onClick={() => {
              setIssueType('');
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

      {result?.ok && result.draft && (
        <div style={{ marginTop: '1rem' }} role="status" aria-live="polite">
          <h3>Local Unsent Correction Draft (Ready to Review)</h3>
          <pre className="sdg-code-preview">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section className="sdg-panel" aria-labelledby="sdg-glossary-heading">
      <h2 id="sdg-glossary-heading">Plain-Language Glossary</h2>
      <div className="sdg-grid sdg-grid--two">
        {GLOSSARY_ITEMS.map((item) => (
          <div key={item.term} className="sdg-card">
            <h3 style={{ margin: '0 0 0.35rem', fontSize: '1rem' }}>{item.term}</h3>
            <p style={{ margin: 0 }}>{item.definition}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
