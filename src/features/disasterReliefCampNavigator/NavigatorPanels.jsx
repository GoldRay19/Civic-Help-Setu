import { useState } from 'react';
import {
  CORRECTION_CATEGORIES,
  FRESHNESS_META,
  GLOSSARY,
  NAVIGATOR_META,
} from './catalog.js';
import { buildCorrectionDraft } from './engine.js';
import { inspectSensitiveInput, safeOfficialUrl } from './privacy.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status = 'verified' }) {
  const meta = FRESHNESS_META[status] || FRESHNESS_META.unavailable;
  return (
    <span className={`drcn-badge drcn-badge--${meta.tone}`}>
      <span aria-hidden="true">{meta.symbol}</span> {meta.label}
    </span>
  );
}

export function OfficialLink({ url, label }) {
  const safeUrl = safeOfficialUrl(url);
  if (!safeUrl) {
    return <span className="drcn-muted">Official URL unavailable</span>;
  }
  return (
    <a
      className="drcn-link"
      href={safeUrl}
      target="_blank"
      rel="noopener noreferrer"
    >
      {label || safeUrl}
    </a>
  );
}

export function SourceMetaLine({ source }) {
  if (!source) return null;
  return (
    <p className="drcn-meta">
      <strong>Jurisdiction:</strong> {source.jurisdiction} ·{' '}
      <strong>Last verified:</strong> {source.lastVerifiedAt} ·{' '}
      <OfficialLink url={source.safeUrl || source.sourceUrl} label="Official source" />
    </p>
  );
}

export function StagesPanel({ stages }) {
  if (!stages.length) {
    return (
      <EmptyState
        title="No stages selected"
        message="Choose at least one pathway on the Guidance tab to see application stages."
        compact
      />
    );
  }
  return (
    <div className="drcn-panel">
      <h2 className="drcn-section-title">Application stages explained</h2>
      <p className="drcn-lead">
        Stages below explain the usual administrative sequence without promising
        approval or inventing processing timelines.
      </p>
      <ol className="drcn-stage-list">
        {stages.map((stage) => (
          <li key={stage.id} className="drcn-card">
            <h3>{stage.title}</h3>
            <p className="drcn-meta">
              <strong>Administering authority:</strong> {stage.authority}
            </p>
            <p>{stage.whatHappens}</p>
            <p className="drcn-note-line">
              <strong>Timeline note:</strong> {stage.timelineNote}
            </p>
            <SourceMetaLine source={stage.source} />
          </li>
        ))}
      </ol>
    </div>
  );
}

export function OverlapAndChangesPanel({ ruleChanges, overlaps }) {
  return (
    <div className="drcn-panel">
      <h2 className="drcn-section-title">Changed rules & overlapping schemes</h2>
      <p className="drcn-lead">
        Disaster rules change across circulars and disasters. Overlapping
        programmes may require separate records or prior-assistance disclosures.
      </p>

      <section aria-labelledby="drcn-changes-heading" className="drcn-subsection">
        <h3 id="drcn-changes-heading">Changed, stale, or conflicting rules</h3>
        {ruleChanges.length === 0 ? (
          <EmptyState
            title="No changed-rule alerts for this selection"
            message="No superseded or stale rule flags are recorded for this jurisdiction in the current catalog. Always check the latest active circular before acting."
            compact
          />
        ) : (
          <ul className="drcn-list">
            {ruleChanges.map((item) => (
              <li key={item.id} className="drcn-card drcn-card--warning">
                <h4>{item.title}</h4>
                <p>{item.summary}</p>
                <p className="drcn-meta">
                  <strong>Action:</strong> {item.effectiveNote}
                </p>
                {item.newSource && (
                  <p className="drcn-meta">
                    <strong>Check active reference:</strong>{' '}
                    <OfficialLink
                      url={item.newSource.sourceUrl}
                      label={item.newSource.title}
                    />{' '}
                    ({item.newSource.lastVerifiedAt})
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="drcn-overlaps-heading" className="drcn-subsection">
        <h3 id="drcn-overlaps-heading">Overlapping schemes to keep separate</h3>
        {overlaps.length === 0 ? (
          <EmptyState
            title="No overlapping pathways selected"
            message="Select two or more assistance pathways (or mark external insurance / sector aid) on the Guidance tab to inspect overlap warnings."
            compact
          />
        ) : (
          <ul className="drcn-list">
            {overlaps.map((item) => (
              <li
                key={item.id}
                className={`drcn-card drcn-card--${item.riskLevel === 'warning' ? 'warning' : 'info'}`}
              >
                <h4>{item.title}</h4>
                <p>{item.explanation}</p>
                <p className="drcn-meta">
                  <strong>What to verify:</strong> {item.residentAction}
                </p>
                <SourceMetaLine source={item.source} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function SourcesPanel({
  sources,
  jurisdictions,
  filters,
  onFilterChange,
  onResetFilters,
}) {
  return (
    <div className="drcn-panel">
      <h2 className="drcn-section-title">Official sources & freshness</h2>
      <p className="drcn-lead">
        Every linked URL is checked against HTTPS <code>.gov.in</code> or{' '}
        <code>.nic.in</code> domains. Snapshot reference date:{' '}
        <strong>{NAVIGATOR_META.referenceDate}</strong>.
      </p>

      <div className="drcn-filter-grid">
        <div className="drcn-field">
          <label htmlFor="drcn-source-query">Search sources</label>
          <input
            id="drcn-source-query"
            type="search"
            value={filters.query}
            onChange={(e) => onFilterChange({ query: e.target.value })}
            placeholder="Search authority, state, or portal"
          />
        </div>
        <div className="drcn-field">
          <label htmlFor="drcn-source-jurisdiction">Jurisdiction</label>
          <select
            id="drcn-source-jurisdiction"
            value={filters.jurisdictionId}
            onChange={(e) => onFilterChange({ jurisdictionId: e.target.value })}
          >
            <option value="all">All jurisdictions</option>
            {jurisdictions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <div className="drcn-field">
          <label htmlFor="drcn-source-freshness">Status</label>
          <select
            id="drcn-source-freshness"
            value={filters.freshness}
            onChange={(e) => onFilterChange({ freshness: e.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="stale">Stale (&gt;180 days)</option>
            <option value="superseded">Superseded</option>
            <option value="conflict">Conflicting</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
      </div>

      {sources.length === 0 ? (
        <div className="drcn-mt">
          <EmptyState
            title="No matching official sources"
            message="No source records match the active search or status filter."
            actionLabel="Reset filters"
            onAction={onResetFilters}
            compact
          />
        </div>
      ) : (
        <ul className="drcn-list drcn-mt">
          {sources.map((src) => (
            <li key={src.id} className="drcn-card">
              <div className="drcn-card-head">
                <h3>{src.title}</h3>
                <StatusBadge status={src.freshness.status} />
              </div>
              <p className="drcn-meta">
                <strong>Authority:</strong> {src.authority} ·{' '}
                <strong>Jurisdiction:</strong> {src.jurisdiction}
              </p>
              <p className="drcn-meta">
                <strong>Rule version:</strong> {src.ruleVersion} ·{' '}
                <strong>Last verified:</strong> {src.lastVerifiedAt}
              </p>
              <p>{src.notes}</p>
              <p className="drcn-meta">
                <OfficialLink url={src.safeUrl} label={src.safeUrl} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AppealAndCorrectionPanel({ jurisdiction, appealSources }) {
  const [form, setForm] = useState({
    category: 'changed_rule',
    jurisdiction: jurisdiction.name,
    officialUrl: '',
    summary: '',
  });
  const [result, setResult] = useState(null);

  const sensitivity = inspectSensitiveInput(form.summary);

  function handleSubmit(event) {
    event.preventDefault();
    setResult(buildCorrectionDraft(form));
  }

  return (
    <div className="drcn-panel">
      <h2 className="drcn-section-title">Reference organisations, appeals & corrections</h2>
      <p className="drcn-lead">
        Civic Help Setu cannot file grievances or appeals. Use only the official
        competent authority or state public grievance portal below.
      </p>

      <section className="drcn-subsection" aria-labelledby="drcn-appeal-links">
        <h3 id="drcn-appeal-links">Official appeal & reference links ({jurisdiction.name})</h3>
        {appealSources.length === 0 ? (
          <EmptyState
            title="No local appeal link verified"
            message="Use the National Portal States & UTs Directory to locate the official grievance portal for your State/UT."
            compact
          />
        ) : (
          <ul className="drcn-list">
            {appealSources.map((src) => (
              <li key={src.id} className="drcn-card">
                <div className="drcn-card-head">
                  <h4>{src.title}</h4>
                  <StatusBadge status={src.freshness.status} />
                </div>
                <p>{src.notes}</p>
                <SourceMetaLine source={src} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="drcn-subsection" aria-labelledby="drcn-corr-heading">
        <h3 id="drcn-corr-heading">Prepare an unsent source correction draft</h3>
        <p className="drcn-meta">
          Drafts stay local on your device and are automatically redacted. Never
          enter identity numbers, bank details, phone numbers, or document copies.
        </p>
        <form onSubmit={handleSubmit} className="drcn-form" noValidate>
          <div className="drcn-filter-grid">
            <div className="drcn-field">
              <label htmlFor="drcn-corr-category">Correction type</label>
              <select
                id="drcn-corr-category"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {CORRECTION_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="drcn-field">
              <label htmlFor="drcn-corr-jurisdiction">State / UT / district</label>
              <input
                id="drcn-corr-jurisdiction"
                type="text"
                value={form.jurisdiction}
                onChange={(e) => setForm((f) => ({ ...f, jurisdiction: e.target.value }))}
                aria-invalid={Boolean(result?.errors?.jurisdiction)}
              />
              {result?.errors?.jurisdiction && (
                <p className="drcn-field-error" role="alert">
                  {result.errors.jurisdiction}
                </p>
              )}
            </div>
          </div>

          <div className="drcn-field">
            <label htmlFor="drcn-corr-url">Optional official URL (.gov.in / .nic.in)</label>
            <input
              id="drcn-corr-url"
              type="url"
              value={form.officialUrl}
              onChange={(e) => setForm((f) => ({ ...f, officialUrl: e.target.value }))}
              placeholder="https://example.gov.in/"
              aria-invalid={Boolean(result?.errors?.officialUrl)}
            />
            {result?.errors?.officialUrl && (
              <p className="drcn-field-error" role="alert">
                {result.errors.officialUrl}
              </p>
            )}
          </div>

          <div className="drcn-field">
            <label htmlFor="drcn-corr-summary">Factual update summary (no personal data)</label>
            <textarea
              id="drcn-corr-summary"
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              aria-invalid={Boolean(result?.errors?.summary)}
            />
            {sensitivity.hasSensitiveData && (
              <p className="drcn-callout drcn-callout--warning" role="status">
                <strong>Privacy guard:</strong> Sensitive details were detected and will be redacted from any draft. Remove ID numbers, bank details, and contact information.
              </p>
            )}
            {result?.errors?.summary && (
              <p className="drcn-field-error" role="alert">
                {result.errors.summary}
              </p>
            )}
          </div>

          <button type="submit" className="drcn-btn drcn-btn--primary">
            Generate unsent draft
          </button>
        </form>

        {result?.valid && result.draft && (
          <div className="drcn-callout drcn-callout--info drcn-mt" role="status">
            <strong>Unsent redacted draft ready (not transmitted):</strong>
            <pre className="drcn-pre">{JSON.stringify(result.draft, null, 2)}</pre>
          </div>
        )}
      </section>
    </div>
  );
}

export function GlossaryPanel() {
  return (
    <div className="drcn-panel">
      <h2 className="drcn-section-title">Plain-language glossary</h2>
      <dl className="drcn-glossary">
        {GLOSSARY.map((item) => (
          <div key={item.term} className="drcn-card">
            <dt className="drcn-term">{item.term}</dt>
            <dd className="drcn-def">{item.definition}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
