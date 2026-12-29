/**
 * @file GuidePanels.jsx
 * @description Modular, accessible panels for the Public School Midday Meal
 * Quality and Grievance Workflow (#7330).
 */

import { useState } from 'react';
import {
  CHILD_SAFETY_GUIDELINES,
  CORRECTION_ISSUE_TYPES,
  FOLLOW_UP_STEPS,
  GLOSSARY_TERMS,
  OFFICIAL_SOURCES,
  STATUS_META,
  WORKFLOW_META,
} from './catalog.js';
import { filterSources, summarizeSourceHealth } from './engine.js';
import { safeHttpUrl } from './privacy.js';
import { validateCorrectionDraft } from './schema.js';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';

export function StatusBadge({ status = 'incomplete' }) {
  const meta = STATUS_META[status] || STATUS_META.incomplete;
  return (
    <span
      className={`psmm-badge psmm-badge--${meta.code}`}
      title={meta.description}
    >
      {meta.badge} {meta.label}
    </span>
  );
}

export function RoutingWarnings({ warnings = [] }) {
  if (!warnings.length) return null;
  return (
    <div className="psmm-warning-stack" aria-label="Important routing caveats">
      {warnings.map((w) => (
        <div
          key={w.code}
          className={`psmm-alert psmm-alert--${w.level}`}
          role={w.level === 'emergency' ? 'alert' : 'note'}
        >
          <strong>{w.title}:</strong> {w.detail}
        </div>
      ))}
    </div>
  );
}

export function OversightTiersGrid({ tiers = [], sources = [] }) {
  const sourceMap = new Map(sources.map((s) => [s.id, s]));
  return (
    <div className="psmm-grid">
      {tiers.map((tier) => {
        const src = sourceMap.get(tier.sourceId);
        const href = src ? safeHttpUrl(src.url) : '';
        return (
          <article key={tier.id} className="psmm-card">
            <div className="psmm-card__header">
              <h3 className="psmm-card__title">{tier.label}</h3>
              {src && <StatusBadge status={src.evaluation?.status || src.verificationStatus} />}
            </div>
            <p className="psmm-card__meta"><strong>Authority:</strong> {tier.authorityRole}</p>
            <p>{tier.responsibility}</p>
            <dl className="psmm-dl">
              <div>
                <dt>Fee</dt>
                <dd>{tier.fee}</dd>
              </div>
              <div>
                <dt>Deadline</dt>
                <dd>{tier.deadline}</dd>
              </div>
              {src && (
                <div>
                  <dt>Verified</dt>
                  <dd>{src.lastVerifiedAt} · {src.jurisdiction}</dd>
                </div>
              )}
            </dl>
            {href && (
              <a
                className="psmm-link"
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open official source (leaves Civic Help Setu)
              </a>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function EvidenceChecklistPanel({
  items = [],
  checkedIds = [],
  onToggle,
}) {
  const completedCount = items.filter((i) => checkedIds.includes(i.id)).length;
  return (
    <section aria-labelledby="psmm-checklist-heading">
      <div className="psmm-section-head">
        <h2 id="psmm-checklist-heading">Privacy-safe evidence &amp; document checklist</h2>
        <span className="psmm-pill" aria-live="polite">
          {completedCount} / {items.length} checked
        </span>
      </div>
      <p className="psmm-muted">
        Recommended items for your selected concern appear first. No files or photos are uploaded to Civic Help Setu.
      </p>
      <ul className="psmm-checklist">
        {items.map((item) => {
          const checked = checkedIds.includes(item.id);
          const inputId = `psmm-chk-${item.id}`;
          return (
            <li key={item.id} className={`psmm-checklist__item${item.recommended ? ' is-recommended' : ''}`}>
              <label htmlFor={inputId} className="psmm-checklist__label">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <span className="psmm-checklist__title">
                    {item.label}{' '}
                    {item.recommended && (
                      <span className="psmm-tag">Recommended</span>
                    )}
                  </span>
                  <span className="psmm-checklist__tip">{item.tip}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function SourcesExplorerPanel({
  referenceDate = WORKFLOW_META.referenceDate,
  emptyTitle,
  emptyMessage,
  emptyAction,
}) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [status, setStatus] = useState('all');

  const health = summarizeSourceHealth(OFFICIAL_SOURCES, referenceDate);
  const filtered = filterSources(OFFICIAL_SOURCES, {
    query,
    tier,
    status,
    referenceDate,
  });

  const resetFilters = () => {
    setQuery('');
    setTier('all');
    setStatus('all');
  };

  return (
    <section aria-labelledby="psmm-sources-heading">
      <div className="psmm-section-head">
        <h2 id="psmm-sources-heading">Official sources &amp; provenance ledger</h2>
        <span className="psmm-pill">
          Catalog {WORKFLOW_META.catalogVersion} · ref {referenceDate}
        </span>
      </div>
      <div className="psmm-health-bar" role="status" aria-live="polite">
        <span>Total: <strong>{health.total}</strong></span>
        <span>[VERIFIED]: <strong>{health.verified}</strong></span>
        <span>[PARTIAL]: <strong>{health.partial}</strong></span>
        <span>[OUTDATED]: <strong>{health.outdated}</strong></span>
        <span>[CONFLICT]: <strong>{health.conflicting}</strong></span>
        <span>[INCOMPLETE]: <strong>{health.incomplete}</strong></span>
        <span>[UNAVAILABLE]: <strong>{health.unavailable}</strong></span>
        <span>[OUT-OF-SCOPE]: <strong>{health.unsupported}</strong></span>
      </div>

      <div className="psmm-filters">
        <div className="psmm-field">
          <label htmlFor="psmm-src-search">Search official sources</label>
          <input
            id="psmm-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., Delhi, FSSAI, CPGRAMS, hygiene…"
          />
        </div>
        <div className="psmm-field">
          <label htmlFor="psmm-src-tier">Authority tier</label>
          <select id="psmm-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
            <option value="all">All tiers</option>
            <option value="school">School &amp; SMC</option>
            <option value="local">Local / Block / District</option>
            <option value="state">State / UT</option>
            <option value="central">Central &amp; Statutory</option>
          </select>
        </div>
        <div className="psmm-field">
          <label htmlFor="psmm-src-status">Verification status</label>
          <select id="psmm-src-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="partial">[PARTIAL]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
            <option value="unsupported">[OUT-OF-SCOPE]</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={emptyTitle}
          message={emptyMessage}
          actionLabel={emptyAction}
          onAction={resetFilters}
          compact
        />
      ) : (
        <div className="psmm-grid">
          {filtered.map((src) => {
            const href = safeHttpUrl(src.url);
            return (
              <article key={src.id} className="psmm-card">
                <div className="psmm-card__header">
                  <h3 className="psmm-card__title">{src.title}</h3>
                  <StatusBadge status={src.evaluation.status} />
                </div>
                <p className="psmm-card__meta">
                  {src.authority} · <strong>{src.jurisdiction}</strong>
                </p>
                <p>{src.coversRule}</p>
                <p className="psmm-muted"><strong>Caveat:</strong> {src.limitation}</p>
                <dl className="psmm-dl">
                  <div>
                    <dt>Rule version</dt>
                    <dd>{src.ruleVersion}</dd>
                  </div>
                  <div>
                    <dt>Published</dt>
                    <dd>{src.publicationDate || 'Not confirmed'}</dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{src.lastVerifiedAt}</dd>
                  </div>
                  <div>
                    <dt>Record type</dt>
                    <dd>{src.dataKind === 'illustrative_demo' ? 'Illustrative demo (non-live)' : 'Official reference'}</dd>
                  </div>
                </dl>
                {src.evaluation.status === 'outdated' && (
                  <p className="psmm-alert psmm-alert--partial">{src.evaluation.reason}</p>
                )}
                {href && (
                  <a className="psmm-link" href={href} target="_blank" rel="noopener noreferrer">
                    Open official source (leaves Civic Help Setu)
                  </a>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function FollowUpRoadmap() {
  return (
    <div className="psmm-roadmap">
      <h3>Step-by-step follow-up ladder</h3>
      <ol className="psmm-steps">
        {FOLLOW_UP_STEPS.map((step) => (
          <li key={step.id} className="psmm-step">
            <span className="psmm-step__num" aria-hidden="true">{step.order}</span>
            <div>
              <h4>{step.title}</h4>
              <p>{step.detail}</p>
              <small className="psmm-muted">{step.officialCheck}</small>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ChildSafetyPanel() {
  return (
    <section aria-labelledby="psmm-safety-heading">
      <h2 id="psmm-safety-heading">Protecting children’s identities &amp; safety</h2>
      <p className="psmm-muted">
        Civic Help Setu is designed around data minimization so parents, teachers, SMC members, and community monitors can prepare complaints safely without exposing minors.
      </p>
      <ul className="psmm-safety-list">
        {CHILD_SAFETY_GUIDELINES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
      <div className="psmm-alert psmm-alert--scope">
        <strong>Independent platform boundary:</strong> Civic Help Setu does not verify school identities, submit complaints to authorities, investigate allegations, or guarantee remedies. Do not use this tool to store sensitive medical or disciplinary records.
      </div>
    </section>
  );
}

export function GlossaryPanel() {
  return (
    <section aria-labelledby="psmm-glossary-heading">
      <h2 id="psmm-glossary-heading">Plain-language civic glossary</h2>
      <dl className="psmm-glossary">
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} className="psmm-card">
            <dt className="psmm-card__title">{entry.term}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function CorrectionReportPanel() {
  const [issueType, setIssueType] = useState('broken_or_moved_url');
  const [suggestedUrl, setSuggestedUrl] = useState('');
  const [detail, setDetail] = useState('');
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    const result = validateCorrectionDraft({ issueType, suggestedUrl, detail });
    if (!result.valid) {
      setErrors(result.errors);
      setSubmitted(false);
      return;
    }
    setErrors({});
    setSubmitted(true);
  };

  return (
    <section aria-labelledby="psmm-correction-heading">
      <h2 id="psmm-correction-heading">Flag an outdated, broken, or missing official source</h2>
      <p className="psmm-muted">
        Prepares a local, unsent correction summary only — nothing is transmitted from this page. Do not include student names or personal data.
      </p>
      <form className="psmm-form" onSubmit={handleSubmit} noValidate>
        <div className="psmm-field">
          <label htmlFor="psmm-corr-type">Issue type</label>
          <select
            id="psmm-corr-type"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            {CORRECTION_ISSUE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
          {errors.issueType && <p className="psmm-error" role="alert">{errors.issueType}</p>}
        </div>
        <div className="psmm-field">
          <label htmlFor="psmm-corr-url">Official HTTPS URL (optional, .gov.in / .nic.in only)</label>
          <input
            id="psmm-corr-url"
            type="url"
            value={suggestedUrl}
            onChange={(e) => setSuggestedUrl(e.target.value)}
            placeholder="https://example.gov.in/"
            aria-invalid={Boolean(errors.suggestedUrl)}
          />
          {errors.suggestedUrl && <p className="psmm-error" role="alert">{errors.suggestedUrl}</p>}
        </div>
        <div className="psmm-field">
          <label htmlFor="psmm-corr-detail">What needs updating?</label>
          <textarea
            id="psmm-corr-detail"
            rows={4}
            value={detail}
            onChange={(e) => setDetail(e.target.value)}
            placeholder="Describe which portal link, circular date, or state authority changed (no child identifiers)."
            aria-invalid={Boolean(errors.detail)}
          />
          {errors.detail && <p className="psmm-error" role="alert">{errors.detail}</p>}
        </div>
        <div className="psmm-actions">
          <button type="submit" className="psmm-btn psmm-btn--primary">
            Validate unsent correction note
          </button>
        </div>
      </form>
      {submitted && (
        <div className="psmm-alert psmm-alert--success" role="status" aria-live="polite">
          <strong>Correction note validated (not sent):</strong> Keep this note to report via the repository issue tracker. Civic Help Setu does not transmit form contents automatically.
        </div>
      )}
    </section>
  );
}
