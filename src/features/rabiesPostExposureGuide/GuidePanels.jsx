/**
 * @file GuidePanels.jsx
 * @description Accessible modular UI panels for the Rabies Post-Exposure Public
 * Health Referral and Vaccine Availability Guide (#7329).
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GUIDE_META,
  REGIMEN_REFERENCES,
  URGENT_FIRST_STEPS,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildFollowUpPrompts,
  filterFacilityTiers,
  filterOfficialSources,
  getSourceById,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

export function StatusBadge({ status = 'unavailable', label }) {
  const map = {
    verified: { text: '[VERIFIED]', cls: 'rpe-badge--verified' },
    outdated: { text: '[OUTDATED]', cls: 'rpe-badge--outdated' },
    conflicting: { text: '[CONFLICT]', cls: 'rpe-badge--conflicting' },
    incomplete: { text: '[INCOMPLETE]', cls: 'rpe-badge--incomplete' },
    unavailable: { text: '[UNAVAILABLE]', cls: 'rpe-badge--unavailable' },
    offline: { text: '[OFFLINE]', cls: 'rpe-badge--offline' },
    demo: { text: '[DEMO]', cls: 'rpe-badge--demo' },
  };
  const info = map[status] || map.unavailable;
  return <span className={`rpe-badge ${info.cls}`}>{label || info.text}</span>;
}

export function ProvenanceBox({ provenance, copy }) {
  if (!provenance) return null;
  const safeUrl = safeHttpUrl(provenance.sourceUrl);
  return (
    <aside className="rpe-provenance" aria-label={copy.routing.provenanceHeading}>
      <div className="rpe-provenance__head">
        <strong>{copy.routing.provenanceHeading}</strong>
        <StatusBadge status={provenance.freshnessStatus} label={provenance.freshnessBadge} />
      </div>
      <dl className="rpe-provenance__grid">
        <div>
          <dt>{copy.routing.authorityLabel}</dt>
          <dd>{provenance.authority}</dd>
        </div>
        <div>
          <dt>{copy.routing.geographyLabel}</dt>
          <dd>{provenance.geography}</dd>
        </div>
        <div>
          <dt>{copy.routing.verifiedLabel}</dt>
          <dd>{provenance.lastVerifiedAt || 'Not populated'}</dd>
        </div>
        <div>
          <dt>{copy.routing.versionLabel}</dt>
          <dd>{provenance.ruleVersion}</dd>
        </div>
        <div className="rpe-provenance__full">
          <dt>{copy.routing.sourceLabel}</dt>
          <dd>
            {safeUrl ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                {safeUrl}
              </a>
            ) : (
              <span>Unavailable</span>
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function UrgentStepsPanel({ copy }) {
  return (
    <section className="rpe-card" aria-labelledby="rpe-urgent-steps-heading">
      <h3 id="rpe-urgent-steps-heading">{copy.routing.firstStepsHeading}</h3>
      <ol className="rpe-step-list">
        {URGENT_FIRST_STEPS.map((step) => {
          const src = step.sourceRefId ? getSourceById(step.sourceRefId) : null;
          const safeUrl = src ? safeHttpUrl(src.sourceUrl) : null;
          return (
            <li key={step.id} className="rpe-step-item">
              <div className="rpe-step-item__head">
                <span className="rpe-step-num" aria-hidden="true">
                  {step.order}
                </span>
                <strong>{step.title}</strong>
                <span className="rpe-kind-pill">
                  {step.kind === 'official_referral' ? 'Official Referral' : 'General Guidance'}
                </span>
              </div>
              <p>{step.detail}</p>
              {safeUrl && (
                <p className="rpe-muted">
                  Source:{' '}
                  <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                    {src.title}
                  </a>{' '}
                  (verified {src.lastVerifiedAt})
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function FacilityDiscoveryPanel() {
  const [query, setQuery] = useState('');
  const tiers = useMemo(() => filterFacilityTiers(query), [query]);

  return (
    <section className="rpe-card" aria-labelledby="rpe-facilities-heading">
      <h2 id="rpe-facilities-heading">Public Facility Discovery &amp; Pre-Visit Checks</h2>
      <div className="rpe-callout rpe-callout--warning" role="note">
        <StatusBadge status="unavailable" /> <span>{GUIDE_META.liveStockNotice}</span>
      </div>
      <div className="rpe-field">
        <label htmlFor="rpe-facility-search">Filter facility tiers by keyword</label>
        <input
          id="rpe-facility-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Example: RIG, District Hospital, CHC, 24x7..."
        />
      </div>
      {tiers.length === 0 ? (
        <EmptyState
          compact
          title="No facility tiers matched"
          message="Clear the search filter to review all public health facility levels."
          actionLabel="Clear Search"
          onAction={() => setQuery('')}
        />
      ) : (
        <div className="rpe-grid-cards">
          {tiers.map((tier) => (
            <article key={tier.id} className="rpe-subcard">
              <div className="rpe-subcard__head">
                <h3>{tier.name}</h3>
                <StatusBadge status="unavailable" label="[LIVE STOCK UNAVAILABLE]" />
              </div>
              <p>{tier.typicalCapability}</p>
              <p className="rpe-muted">
                <strong>Ask directly before non-emergency visits:</strong> {tier.preVisitQuestion}
              </p>
            </article>
          ))}
        </div>
      )}
      <p className="rpe-muted">
        Official hospital directory:{' '}
        <a href="https://ors.gov.in/" target="_blank" rel="noopener noreferrer">
          https://ors.gov.in/
        </a>{' '}
        (not all CHCs/PHCs participate; never wait for online booking during urgent exposure).
      </p>
    </section>
  );
}

export function DocumentPrepPanel({ checklist, checkedIds, onToggle }) {
  const requiredItems = checklist.filter((item) => item.required);
  const completedCount = checklist.filter((item) => checkedIds.includes(item.id)).length;
  const requiredCompleted = requiredItems.filter((item) => checkedIds.includes(item.id)).length;

  return (
    <section className="rpe-card" aria-labelledby="rpe-docs-heading">
      <div className="rpe-card__head-row">
        <h2 id="rpe-docs-heading">Document &amp; Evidence Preparation Checklist</h2>
        <span className="rpe-progress-pill" aria-live="polite">
          {completedCount}/{checklist.length} checked ({requiredCompleted}/{requiredItems.length} core)
        </span>
      </div>
      <p className="rpe-muted">
        Do NOT delay urgent Day 0 medical assessment to gather paperwork. File uploads are disabled for privacy.
      </p>
      <ul className="rpe-checklist">
        {checklist.map((item) => {
          const checked = checkedIds.includes(item.id);
          return (
            <li key={item.id} className="rpe-checklist__item">
              <label htmlFor={`rpe-chk-${item.id}`}>
                <input
                  id={`rpe-chk-${item.id}`}
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>
                  {item.required && <span className="rpe-req-tag"> (Core)</span>}
                  <span className="rpe-checklist__hint">{item.hint}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FollowUpPanel({ dayZeroDate, regimenId, onDayZeroChange, onRegimenChange }) {
  const result = useMemo(
    () => buildFollowUpPrompts({ dayZeroDate, regimenId }),
    [dayZeroDate, regimenId]
  );

  return (
    <section className="rpe-card" aria-labelledby="rpe-followup-heading">
      <h2 id="rpe-followup-heading">Follow-Up Dose Prompts (Non-Binding Reference)</h2>
      <p className="rpe-muted">
        Only your treating clinician determines the actual vaccine regimen and dates. Record dates strictly from your written hospital ARV card.
      </p>
      <div className="rpe-form-grid">
        <div className="rpe-field">
          <label htmlFor="rpe-day-zero-date">Optional Day 0 visit date (YYYY-MM-DD)</label>
          <input
            id="rpe-day-zero-date"
            type="date"
            value={dayZeroDate}
            onChange={(e) => onDayZeroChange(e.target.value)}
          />
        </div>
        <div className="rpe-field">
          <label htmlFor="rpe-regimen-select">Reference regimen (match your ARV card)</label>
          <select
            id="rpe-regimen-select"
            value={regimenId}
            onChange={(e) => onRegimenChange(e.target.value)}
          >
            {REGIMEN_REFERENCES.map((reg) => (
              <option key={reg.id} value={reg.id}>
                {reg.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="rpe-callout rpe-callout--info" role="note">
        <strong>{result.regimen.routeNote}</strong>
        <p>{result.regimen.note}</p>
      </div>
      {!result.valid ? (
        <div className="rpe-callout rpe-callout--danger" role="alert">
          {result.message}
        </div>
      ) : result.prompts.length > 0 ? (
        <>
          <ol className="rpe-prompt-list">
            {result.prompts.map((prompt) => (
              <li key={prompt.label} className="rpe-prompt-item">
                <div>
                  <strong>{prompt.label}</strong>
                  <span className="rpe-date-pill">{prompt.suggestedDate}</span>
                </div>
                <p className="rpe-muted">{prompt.note}</p>
              </li>
            ))}
          </ol>
          <p className="rpe-muted">{result.message}</p>
        </>
      ) : (
        <p className="rpe-muted">{result.message}</p>
      )}
    </section>
  );
}

export function EscalationPanel({ grievanceSource }) {
  const safeGrievanceUrl = grievanceSource ? safeHttpUrl(grievanceSource.sourceUrl) : null;
  return (
    <section className="rpe-card" aria-labelledby="rpe-escalation-heading">
      <h2 id="rpe-escalation-heading">Safe Escalation Ladder When ARV/RIG Is Unavailable</h2>
      <div className="rpe-callout rpe-callout--warning" role="note">
        <strong>Important:</strong> Never delay Day 0 wound care or travel to an alternate stocked public hospital while waiting for a grievance reply. Civic Help Setu cannot file complaints or dispatch ambulances.
      </div>
      <ol className="rpe-step-list">
        {ESCALATION_LADDER.map((step) => {
          const src = getSourceById(step.sourceRefId);
          const safeUrl = src ? safeHttpUrl(src.sourceUrl) : null;
          return (
            <li key={step.level} className="rpe-step-item">
              <div className="rpe-step-item__head">
                <span className="rpe-step-num" aria-hidden="true">
                  {step.level}
                </span>
                <strong>{step.authority}</strong>
              </div>
              <p>{step.action}</p>
              <p className="rpe-muted">
                <strong>Expected result:</strong> {step.expectedOutcome}
              </p>
              {safeUrl && (
                <p className="rpe-muted">
                  Official link:{' '}
                  <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                    {src.title}
                  </a>
                </p>
              )}
            </li>
          );
        })}
      </ol>
      {safeGrievanceUrl && (
        <p className="rpe-muted">
          Selected jurisdiction grievance/feedback portal:{' '}
          <a href={safeGrievanceUrl} target="_blank" rel="noopener noreferrer">
            {grievanceSource.title}
          </a>
        </p>
      )}
    </section>
  );
}

export function SourcesPanel({ copy }) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [dataKind, setDataKind] = useState('all');

  const health = useMemo(() => summarizeSourceHealth(), []);
  const records = useMemo(
    () => filterOfficialSources({ query, status, dataKind }),
    [query, status, dataKind]
  );

  const resetFilters = () => {
    setQuery('');
    setStatus('all');
    setDataKind('all');
  };

  return (
    <section className="rpe-card" aria-labelledby="rpe-sources-heading">
      <h2 id="rpe-sources-heading">{copy.sources.heading}</h2>
      <div className="rpe-health-summary" aria-label="Source verification summary">
        <span className="rpe-badge rpe-badge--verified">Verified: {health.verified}</span>
        <span className="rpe-badge rpe-badge--outdated">Outdated: {health.outdated}</span>
        <span className="rpe-badge rpe-badge--conflicting">Conflict: {health.conflicting}</span>
        <span className="rpe-badge rpe-badge--incomplete">Incomplete: {health.incomplete}</span>
        <span className="rpe-badge rpe-badge--unavailable">Unavailable: {health.unavailable}</span>
        <span className="rpe-badge rpe-badge--demo">Demo: {health.demoCount}</span>
      </div>
      <div className="rpe-form-grid rpe-form-grid--3">
        <div className="rpe-field">
          <label htmlFor="rpe-src-search">{copy.sources.searchLabel}</label>
          <input
            id="rpe-src-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="NRCP, ORS, Delhi, DVDMS..."
          />
        </div>
        <div className="rpe-field">
          <label htmlFor="rpe-src-status">{copy.sources.statusLabel}</label>
          <select
            id="rpe-src-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="all">{copy.sources.allOption}</option>
            <option value="verified">Verified</option>
            <option value="outdated">Outdated (&gt;180 days)</option>
            <option value="conflicting">Conflicting</option>
            <option value="incomplete">Incomplete</option>
            <option value="unavailable">Unavailable</option>
          </select>
        </div>
        <div className="rpe-field">
          <label htmlFor="rpe-src-kind">{copy.sources.dataKindLabel}</label>
          <select
            id="rpe-src-kind"
            value={dataKind}
            onChange={(e) => setDataKind(e.target.value)}
          >
            <option value="all">{copy.sources.allOption}</option>
            <option value="official_reference">Official Reference</option>
            <option value="illustrative_demo">Illustrative Demo</option>
          </select>
        </div>
      </div>

      {records.length === 0 ? (
        <EmptyState
          compact
          title={copy.states.emptyTitle}
          message={copy.states.emptyMsg}
          actionLabel={copy.states.resetAction}
          onAction={resetFilters}
        />
      ) : (
        <div className="rpe-source-list">
          {records.map((rec) => {
            const safeUrl = safeHttpUrl(rec.sourceUrl);
            return (
              <article key={rec.id} className="rpe-subcard">
                <div className="rpe-subcard__head">
                  <h3>{rec.title}</h3>
                  <div className="rpe-badge-row">
                    <StatusBadge
                      status={rec.evaluation.status}
                      label={rec.evaluation.badge}
                    />
                    {rec.dataKind === 'illustrative_demo' && (
                      <StatusBadge status="demo" label={copy.sources.demoBadge} />
                    )}
                  </div>
                </div>
                <p>{rec.summary}</p>
                <p className="rpe-muted">
                  <strong>Authority:</strong> {rec.authority} · <strong>Jurisdiction:</strong>{' '}
                  {rec.geography} · <strong>Last verified:</strong> {rec.lastVerifiedAt} ·{' '}
                  <strong>Version:</strong> {rec.ruleVersion}
                </p>
                <p className="rpe-muted">
                  <strong>Limitation:</strong> {rec.limitation}
                </p>
                {safeUrl && (
                  <p>
                    <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                      {copy.sources.openExternal}: {safeUrl}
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

export function CorrectionReportPanel({ copy, onDownloadJson }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [errors, setErrors] = useState([]);
  const [draft, setDraft] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary });
    if (!result.ok) {
      setErrors(result.errors);
      setDraft(null);
      return;
    }
    setErrors([]);
    setDraft(result.draft);
  };

  return (
    <section className="rpe-card" aria-labelledby="rpe-correction-heading">
      <h2 id="rpe-correction-heading">{copy.correction.heading}</h2>
      <p className="rpe-muted">{copy.correction.intro}</p>
      <form className="rpe-form" onSubmit={handleSubmit} noValidate>
        <div className="rpe-field">
          <label htmlFor="rpe-corr-type">{copy.correction.issueTypeLabel}</label>
          <select
            id="rpe-corr-type"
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
        <div className="rpe-field">
          <label htmlFor="rpe-corr-geo">{copy.correction.geographyLabel}</label>
          <input
            id="rpe-corr-geo"
            type="text"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="Example: Pune District, Maharashtra"
          />
        </div>
        <div className="rpe-field">
          <label htmlFor="rpe-corr-url">{copy.correction.sourceUrlLabel}</label>
          <input
            id="rpe-corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://example.gov.in/notice"
          />
        </div>
        <div className="rpe-field">
          <label htmlFor="rpe-corr-summary">{copy.correction.summaryLabel}</label>
          <textarea
            id="rpe-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the outdated link, conflicting policy, or accessibility issue without personal identifiers."
          />
        </div>
        <button type="submit" className="rpe-btn rpe-btn--primary">
          {copy.correction.submitBtn}
        </button>
      </form>

      {errors.length > 0 && (
        <div className="rpe-callout rpe-callout--danger" role="alert">
          <ul>
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {draft && (
        <div className="rpe-callout rpe-callout--success" role="status" aria-live="polite">
          <strong>{copy.correction.successTitle}</strong>
          <pre className="rpe-pre">{JSON.stringify(draft, null, 2)}</pre>
          <button
            type="button"
            className="rpe-btn"
            onClick={() =>
              onDownloadJson(
                'rabies-guide-correction-draft.json',
                JSON.stringify(draft, null, 2),
                'application/json'
              )
            }
          >
            {copy.correction.downloadBtn}
          </button>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel({ copy }) {
  return (
    <section className="rpe-card" aria-labelledby="rpe-glossary-heading">
      <h2 id="rpe-glossary-heading">{copy.glossary.heading}</h2>
      <dl className="rpe-glossary">
        {GLOSSARY_TERMS.map((item) => (
          <div key={item.term} className="rpe-glossary__item">
            <dt>{item.term}</dt>
            <dd>{item.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
