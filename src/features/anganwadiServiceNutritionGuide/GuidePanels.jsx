/**
 * @file GuidePanels.jsx
 * @description Modular accessible UI panels for the Anganwadi Service Access
 * and Nutrition Entitlement Grievance Guide (#7331).
 * All external links are validated via safeHttpUrl and open with noopener noreferrer.
 */

import { useMemo, useState } from 'react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CORE_ICDS_SERVICES,
  CORRECTION_ISSUE_TYPES,
  ESCALATION_LADDER,
  GLOSSARY_TERMS,
  GUIDE_META,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  STATUS_DECODER,
} from './catalog.js';
import {
  buildCorrectionReportDraft,
  filterOfficialSources,
  summarizeSourceHealth,
} from './engine.js';
import { safeHttpUrl } from './privacy.js';

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));

export function StatusBadge({ status = 'unavailable', label }) {
  const normalized = ['verified', 'outdated', 'conflicting', 'incomplete', 'unavailable'].includes(status)
    ? status
    : 'unavailable';
  const defaultLabels = {
    verified: '[VERIFIED]',
    outdated: '[OUTDATED]',
    conflicting: '[CONFLICT]',
    incomplete: '[INCOMPLETE]',
    unavailable: '[UNAVAILABLE]',
  };
  return (
    <span className={`asng-badge asng-badge--${normalized}`}>
      {label || defaultLabels[normalized]}
    </span>
  );
}

export function ProvenanceBox({ provenance, copy }) {
  const safeUrl = safeHttpUrl(provenance?.sourceUrl);
  return (
    <aside className="asng-provenance" aria-label={copy.sections.provenance}>
      <div className="asng-provenance__head">
        <strong>{copy.sections.provenance}</strong>
        <StatusBadge status={provenance?.freshnessStatus} label={provenance?.freshnessBadge} />
      </div>
      <dl className="asng-dl">
        <div>
          <dt>Authority</dt>
          <dd>{provenance?.authority || 'Verify directly with official portal'}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{provenance?.geography || 'All India'}</dd>
        </div>
        <div>
          <dt>Rule Version</dt>
          <dd>{provenance?.ruleVersion || '—'}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{provenance?.lastVerifiedAt || 'Unknown'}</dd>
        </div>
        <div>
          <dt>Official Source</dt>
          <dd>
            {safeUrl ? (
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="asng-link">
                {safeUrl}
              </a>
            ) : (
              'Source link unavailable'
            )}
          </dd>
        </div>
      </dl>
    </aside>
  );
}

export function EntitlementVsAvailabilityCard({ routing, copy, lang }) {
  const { entitlement, availability, beneficiary } = routing;
  const safeUrl = safeHttpUrl(entitlement.sourceUrl);
  return (
    <section
      className="asng-split-card"
      aria-labelledby="asng-eva-heading"
    >
      <h3 id="asng-eva-heading" className="asng-subheading">
        {copy.sections.entitlementVsAvailability}
      </h3>
      <div className="asng-split-grid">
        <div className="asng-card asng-card--entitlement">
          <div className="asng-card__header">
            <strong>{copy.sections.entitlementHeading}</strong>
            <StatusBadge status="verified" label="[ENTITLEMENT]" />
          </div>
          <p className="asng-meta">
            {lang === 'hi' ? beneficiary.labelHi : beneficiary.labelEn} — {entitlement.statutoryBasis}
          </p>
          <dl className="asng-dl">
            <div>
              <dt>Feeding Type</dt>
              <dd>{entitlement.feedingType}</dd>
            </div>
            <div>
              <dt>Calories</dt>
              <dd>{entitlement.caloriesKcal}</dd>
            </div>
            <div>
              <dt>Protein</dt>
              <dd>{entitlement.proteinGrams}</dd>
            </div>
            <div>
              <dt>Schedule Norm</dt>
              <dd>{entitlement.benchmarkDays}</dd>
            </div>
            <div>
              <dt>Additional Entitlements</dt>
              <dd>{entitlement.additionalEntitlement}</dd>
            </div>
          </dl>
          {entitlement.aspirationalNote && (
            <p className="asng-callout asng-callout--warning" role="note">
              {entitlement.aspirationalNote}
            </p>
          )}
          <p className="asng-small">{entitlement.specialNote}</p>
          {safeUrl && (
            <p className="asng-small">
              Source:{' '}
              <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="asng-link">
                {safeUrl}
              </a>{' '}
              (verified {entitlement.lastVerifiedAt})
            </p>
          )}
        </div>

        <div className="asng-card asng-card--availability">
          <div className="asng-card__header">
            <strong>{copy.sections.availabilityHeading}</strong>
            <StatusBadge status={availability.status} label={availability.badge} />
          </div>
          <p className="asng-strong-note">{copy.sections.availabilityStatus}</p>
          <p>{availability.message}</p>
          <ul className="asng-list">
            <li>Today’s centre opening hours: <strong>Not verified live</strong></li>
            <li>Take-Home Ration (THR) stock: <strong>Not verified live</strong></li>
            <li>Daily Hot Cooked Meal menu: <strong>Check centre noticeboard</strong></li>
            <li>Immunization / VHSND day: <strong>Confirm with AWW / ANM / ASHA</strong></li>
          </ul>
          <p className="asng-small">
            Official monitoring portal (for departmental reference):{' '}
            <a
              href="https://www.poshantracker.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="asng-link"
            >
              https://www.poshantracker.in/
            </a>
          </p>
        </div>
      </div>

      <div className="asng-services-strip">
        <h4>{copy.sections.sixServices}</h4>
        <div className="asng-services-grid">
          {CORE_ICDS_SERVICES.map((svc) => {
            const src = SOURCE_BY_ID.get(svc.sourceId);
            const svcUrl = safeHttpUrl(src?.sourceUrl);
            return (
              <div key={svc.id} className="asng-mini-card">
                <strong>{lang === 'hi' ? svc.titleHi : svc.titleEn}</strong>
                <p className="asng-small">{svc.summaryEn}</p>
                <p className="asng-tiny">
                  {svc.basis}
                  {svcUrl ? (
                    <>
                      {' '}
                      •{' '}
                      <a href={svcUrl} target="_blank" rel="noopener noreferrer" className="asng-link">
                        Official source
                      </a>
                    </>
                  ) : null}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function EvidenceChecklistPanel({
  checklist,
  checkedDocIds,
  onToggleDoc,
  copy,
}) {
  const checkedSet = new Set(checkedDocIds);
  const completedCount = checklist.filter((item) => checkedSet.has(item.id)).length;
  const requiredCount = checklist.filter((item) => item.required).length;
  const requiredDone = checklist.filter((item) => item.required && checkedSet.has(item.id)).length;

  return (
    <section className="asng-panel" aria-labelledby="asng-checklist-heading">
      <h2 id="asng-checklist-heading">{copy.sections.checklistHeading}</h2>
      <p className="asng-meta">
        Progress: <strong>{completedCount}</strong> / {checklist.length} items ready (
        <strong>{requiredDone}</strong> / {requiredCount} required). Stored in memory unless you enable
        consent-gated local saving.
      </p>
      <p className="asng-callout asng-callout--privacy" role="note">
        <strong>Child &amp; Family Data Protection:</strong> Never upload photos of children, MCP cards,
        Aadhaar, ration cards, or medical records. This checklist tracks readiness only.
      </p>
      <ul className="asng-checklist">
        {checklist.map((item) => {
          const isChecked = checkedSet.has(item.id);
          return (
            <li key={item.id} className={`asng-checklist__item${isChecked ? ' is-checked' : ''}`}>
              <label className="asng-checkbox-label">
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={() => onToggleDoc(item.id)}
                />
                <span>
                  <strong>{item.label}</strong>{' '}
                  <span className="asng-tag">{item.required ? 'Required' : 'Optional'}</span>
                  <span className="asng-small asng-block">{item.privacyTip}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function FollowUpTrackerPanel({
  serviceDate,
  onChangeServiceDate,
  milestoneResult,
  copy,
}) {
  return (
    <section className="asng-panel" aria-labelledby="asng-followup-heading">
      <h2 id="asng-followup-heading">{copy.sections.followUpHeading}</h2>
      <p className="asng-meta">
        Calculate optional preparation reminders from the date of a missed service, centre closure, or
        written representation. All dates are <strong>non-binding prompts</strong> — actual statutory
        deadlines come from your State/UT NFSA Grievance Redressal Rules.
      </p>
      <div className="asng-field">
        <label htmlFor="asng-service-date">{copy.controls.serviceDate}</label>
        <input
          id="asng-service-date"
          type="date"
          value={serviceDate}
          onChange={(e) => onChangeServiceDate(e.target.value)}
        />
      </div>

      {milestoneResult.status === 'invalid' && (
        <p className="asng-callout asng-callout--error" role="alert">
          {milestoneResult.message}
        </p>
      )}

      {milestoneResult.status === 'empty' && (
        <p className="asng-callout" role="status">
          {milestoneResult.message}
        </p>
      )}

      {milestoneResult.status === 'ok' && (
        <>
          <p className="asng-callout asng-callout--warning" role="note">
            {milestoneResult.disclaimer}
          </p>
          <ol className="asng-timeline">
            {milestoneResult.milestones.map((m) => (
              <li key={`${m.offsetDays}-${m.suggestedDate}`} className="asng-timeline__item">
                <div className="asng-timeline__date">
                  <strong>{m.suggestedDate}</strong> <span>(+{m.offsetDays} days)</span>
                </div>
                <p>{m.label}</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

export function StagesAndStatusPanel({ copy }) {
  return (
    <section className="asng-panel" aria-labelledby="asng-stages-heading">
      <h2 id="asng-stages-heading">{copy.sections.stagesHeading}</h2>
      <ol className="asng-stages">
        {PROCESS_STAGES.map((stage) => (
          <li key={stage.id} className="asng-stage-card">
            <span className="asng-stage-num" aria-hidden="true">{stage.step}</span>
            <div>
              <strong>{stage.title}</strong>
              <p>{stage.summary}</p>
              <span className="asng-tiny">Basis: {stage.officialRef}</span>
            </div>
          </li>
        ))}
      </ol>

      <h3 className="asng-subheading">{copy.sections.statusDecoderHeading}</h3>
      <div className="asng-table-wrap">
        <table className="asng-table">
          <thead>
            <tr>
              <th scope="col">Label</th>
              <th scope="col">What it means</th>
              <th scope="col">Recommended action</th>
            </tr>
          </thead>
          <tbody>
            {STATUS_DECODER.map((row) => (
              <tr key={row.badge}>
                <td><strong>{row.badge}</strong></td>
                <td>{row.meaning}</td>
                <td>{row.nextStep}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EscalationPanel({ routing, copy }) {
  return (
    <section className="asng-panel" aria-labelledby="asng-esc-heading">
      <h2 id="asng-esc-heading">{copy.sections.escalationHeading}</h2>
      <p className="asng-meta">
        Current selected jurisdiction: <strong>{routing.jurisdiction.name}</strong>.{' '}
        <strong>{GUIDE_META.officialFeeNotice}</strong>
      </p>
      {routing.foodAllowanceNotice && (
        <p className="asng-callout asng-callout--warning" role="note">
          {routing.foodAllowanceNotice}
        </p>
      )}
      <ol className="asng-ladder">
        {ESCALATION_LADDER.map((step) => {
          const safeUrl = safeHttpUrl(step.officialUrl);
          return (
            <li key={step.level} className="asng-ladder__item">
              <div className="asng-ladder__head">
                <strong>Level {step.level}: {step.authority}</strong>
                <span className="asng-tag">{step.feeNote}</span>
              </div>
              <p>{step.scope}</p>
              <p className="asng-small"><strong>Channel:</strong> {step.channel}</p>
              {safeUrl && (
                <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="asng-link asng-small">
                  Open official reference ({safeUrl})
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
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [tierFilter, setTierFilter] = useState('all');

  const health = useMemo(() => summarizeSourceHealth(), []);
  const filtered = useMemo(
    () => filterOfficialSources({ query, status: statusFilter, tier: tierFilter }),
    [query, statusFilter, tierFilter]
  );

  return (
    <section className="asng-panel" aria-labelledby="asng-sources-heading">
      <h2 id="asng-sources-heading">{copy.sections.sourcesHeading}</h2>
      <p className="asng-meta">
        Reference date: <strong>{GUIDE_META.referenceDate}</strong> • Stale threshold:{' '}
        <strong>{GUIDE_META.staleThresholdDays} days</strong> •{' '}
        Total: {health.total} ({health.verified} verified, {health.outdated} outdated,{' '}
        {health.conflicting} conflict, {health.incomplete} incomplete, {health.unavailable} unavailable / demo).
      </p>

      <div className="asng-filters">
        <div className="asng-field">
          <label htmlFor="asng-source-search">Search sources</label>
          <input
            id="asng-source-search"
            type="search"
            value={query}
            placeholder="Search state, authority, NFSA, Poshan..."
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="asng-field">
          <label htmlFor="asng-status-filter">Freshness status</label>
          <select
            id="asng-status-filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="verified">[VERIFIED]</option>
            <option value="outdated">[OUTDATED]</option>
            <option value="conflicting">[CONFLICT]</option>
            <option value="incomplete">[INCOMPLETE]</option>
            <option value="unavailable">[UNAVAILABLE]</option>
          </select>
        </div>
        <div className="asng-field">
          <label htmlFor="asng-tier-filter">Tier</label>
          <select
            id="asng-tier-filter"
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
          >
            <option value="all">All tiers</option>
            <option value="central">Central</option>
            <option value="state">State / UT</option>
            <option value="local_body">Local / Illustrative</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={copy.states.emptyTitle}
          message={copy.states.emptyMessage}
          actionLabel="Clear filters"
          onAction={() => {
            setQuery('');
            setStatusFilter('all');
            setTierFilter('all');
          }}
        />
      ) : (
        <ul className="asng-source-list">
          {filtered.map((src) => {
            const safeUrl = safeHttpUrl(src.sourceUrl);
            return (
              <li key={src.id} className="asng-source-card">
                <div className="asng-card__header">
                  <strong>{src.title}</strong>
                  <span className="asng-badge-group">
                    <StatusBadge status={src.evaluation.status} label={src.evaluation.badge} />
                    {src.evaluation.isIllustrative && (
                      <span className="asng-tag">Illustrative Demo</span>
                    )}
                  </span>
                </div>
                <p className="asng-small">{src.summary}</p>
                <p className="asng-tiny">
                  Authority: {src.authority} • Geography: {src.geography} • Version: {src.ruleVersion} •
                  Last verified: {src.lastVerifiedAt}
                </p>
                {safeUrl && (
                  <a href={safeUrl} target="_blank" rel="noopener noreferrer" className="asng-link asng-small">
                    {safeUrl}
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

export function CorrectionReportPanel({ copy }) {
  const [issueType, setIssueType] = useState(CORRECTION_ISSUE_TYPES[0].id);
  const [geography, setGeography] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [result, setResult] = useState(null);

  const handleSubmit = (event) => {
    event.preventDefault();
    const built = buildCorrectionReportDraft({ issueType, geography, sourceUrl, summary });
    setResult(built);
  };

  return (
    <section className="asng-panel" aria-labelledby="asng-correction-heading">
      <h2 id="asng-correction-heading">{copy.sections.correctionHeading}</h2>
      <p className="asng-meta">
        Help keep official links and norms accurate. This form validates locally and generates an{' '}
        <strong>unsent JSON draft</strong> — nothing leaves your browser.
      </p>
      <form className="asng-form" onSubmit={handleSubmit} noValidate>
        <div className="asng-field">
          <label htmlFor="asng-corr-type">Issue type</label>
          <select
            id="asng-corr-type"
            value={issueType}
            onChange={(e) => setIssueType(e.target.value)}
          >
            {CORRECTION_ISSUE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </select>
        </div>
        <div className="asng-field">
          <label htmlFor="asng-corr-geo">Affected State / UT / District / Block</label>
          <input
            id="asng-corr-geo"
            type="text"
            value={geography}
            onChange={(e) => setGeography(e.target.value)}
            placeholder="e.g., Maharashtra — Pune District"
          />
        </div>
        <div className="asng-field">
          <label htmlFor="asng-corr-url">Official HTTPS URL (optional: .gov.in, .nic.in, poshantracker.in)</label>
          <input
            id="asng-corr-url"
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="https://wcd.gov.in/"
          />
        </div>
        <div className="asng-field">
          <label htmlFor="asng-corr-summary">Summary (min 15 chars — NO child names, Aadhaar, DOB, phone, or IDs)</label>
          <textarea
            id="asng-corr-summary"
            rows={4}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Describe the outdated link, circular mismatch, or accessibility concern..."
          />
        </div>
        <button type="submit" className="asng-btn asng-btn--primary">
          {copy.actions.generateCorrection}
        </button>
      </form>

      {result && !result.ok && (
        <div className="asng-callout asng-callout--error" role="alert">
          <strong>Please fix before generating draft:</strong>
          <ul>
            {result.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {result && result.ok && (
        <div className="asng-callout asng-callout--success" role="status">
          <strong>Local unsent correction draft generated successfully.</strong>
          <pre className="asng-pre">{JSON.stringify(result.draft, null, 2)}</pre>
        </div>
      )}
    </section>
  );
}

export function GlossaryPanel({ copy }) {
  return (
    <section className="asng-panel" aria-labelledby="asng-glossary-heading">
      <h2 id="asng-glossary-heading">{copy.sections.glossaryHeading}</h2>
      <dl className="asng-glossary">
        {GLOSSARY_TERMS.map((entry) => (
          <div key={entry.term} className="asng-glossary__item">
            <dt>{entry.term}</dt>
            <dd>{entry.definition}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
