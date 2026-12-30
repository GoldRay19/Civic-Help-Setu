/**
 * @file AdvisoryPanels.jsx
 * @description Modular, accessible, low-bandwidth panels for the Public Drinking
 * Water Contamination Advisory & Testing Authority Navigator (#8094).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  ADVISORY_GLOSSARY,
  AUTHORITATIVE_UPDATE_STEPS,
  COMPLAINT_PROCEDURES,
  COMPANION_TOOLS,
  GUIDE_META,
  PUBLIC_LAB_PATHWAYS,
  STATE_AUTHORITIES,
} from './catalog.js';
import {
  buildAdvisoryCsv,
  buildDiscrepancyReport,
  detectAdvisoryConflicts,
  evaluateSourceFreshness,
  filterAdvisories,
  filterSources,
  resolveJurisdictionContacts,
} from './engine.js';
import { REPORT_REASONS, SUPPLY_SETTINGS } from './schema.js';

const REASON_LABELS = Object.freeze({
  outdated_source: 'Outdated source or verification date',
  broken_or_unavailable_link: 'Broken or unavailable official link',
  conflicting_advisories: 'Conflicting advisories for same area',
  missing_locality: 'Missing ward / locality boundary',
  withdrawn_still_shown: 'Withdrawn notice shown without retraction label',
  wrong_jurisdiction: 'Wrong authority or boundary mapped',
  unsupported_health_claim: 'Unsupported health or water-treatment claim',
  accessibility_issue: 'Accessibility, keyboard, or readability issue',
});

const SUPPLY_SETTING_LABELS = Object.freeze({
  urban_piped: 'Urban piped municipal supply',
  rural_jjm: 'Rural piped / handpump (JJM)',
  public_tanker: 'Public water tanker',
  borewell_or_well: 'Borewell or open well',
  school_or_anganwadi: 'School or Anganwadi water point',
  private_society: 'Private housing society supply',
});

function formatTimestamp(ts) {
  if (!ts) return 'Not published — verify directly with issuing authority';
  return `${ts} (ISO timestamp with timezone)`;
}

export function StatusBadge({ symbol, label, tone = 'neutral' }) {
  return (
    <span className={`dwca-badge dwca-badge--${tone}`}>
      <span aria-hidden="true" className="dwca-badge__symbol">
        {symbol}
      </span>
      <span>{label}</span>
    </span>
  );
}

export function SourceLinkOrFallback({ freshness, fallbackText }) {
  if (freshness.allowLink && freshness.safeUrl) {
    return (
      <div className="dwca-source-link-wrap">
        <a
          className="dwca-ext-link"
          href={freshness.safeUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {freshness.safeUrl}
          <span className="sr-only"> (opens official source in a new tab)</span>
        </a>
        {freshness.needsVerification && (
          <p className="dwca-meta-warning">{freshness.reason}</p>
        )}
      </div>
    );
  }
  return (
    <div className="dwca-unavailable-box" role="note">
      <strong>Link withheld ({freshness.label}):</strong>{' '}
      {fallbackText || freshness.reason}{' '}
      Use official fallback gateways such as{' '}
      <a href="https://www.india.gov.in/" target="_blank" rel="noopener noreferrer" className="dwca-ext-link">
        https://www.india.gov.in/
      </a>{' '}
      or your confirmed local authority.
    </div>
  );
}

export function AdvisoriesPanel({ advisories, referenceDate, onAnnounce }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [includeWithdrawn, setIncludeWithdrawn] = useState(true);
  const [exportNote, setExportNote] = useState('');

  const conflictGroups = detectAdvisoryConflicts(advisories);
  const filtered = filterAdvisories(advisories, {
    query,
    statusFilter,
    includeWithdrawn,
    referenceDate,
  });

  const advisoryById = new Map(advisories.map((a) => [a.id, a]));

  const resetFilters = () => {
    setQuery('');
    setStatusFilter('all');
    setIncludeWithdrawn(true);
    onAnnounce?.('Advisory filters reset. Showing all scenario records including withdrawn notices.');
  };

  const handleExportCsv = () => {
    try {
      const csv = buildAdvisoryCsv(filtered, referenceDate);
      if (typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `water-advisory-scenarios-${referenceDate}.csv`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        setExportNote(`Prepared sanitized CSV export with ${filtered.length} row(s).`);
        onAnnounce?.(`CSV export prepared with ${filtered.length} row(s).`);
      } else {
        setExportNote('Browser download unavailable in this environment.');
      }
    } catch {
      setExportNote('Could not generate CSV export in this browser context.');
    }
  };

  return (
    <section className="dwca-panel" aria-labelledby="dwca-advisories-heading">
      <div className="dwca-section-head">
        <h2 id="dwca-advisories-heading">Advisory Status, Revisions & Edge-Case Explorer</h2>
        <p className="dwca-lead">
          Each record displays affected jurisdiction, locality boundary, issuing authority,
          publication timestamp, revision status, and verification date. Withdrawn notices remain
          visible by default so old screenshots are not mistaken for active alerts.
        </p>
      </div>

      <div className="dwca-callout dwca-callout--warning" role="note">
        <strong>Illustrative Scenario Records — NOT Live Public-Health Advisories:</strong>{' '}
        Civic Help Setu does not ingest live municipal boil-water alerts. The records below
        demonstrate how this navigator flags <em>active</em>, <em>revised/superseded</em>,{' '}
        <em>conflicting</em>, <em>withdrawn</em>, <em>missing-locality</em>, <em>stale</em>, and{' '}
        <em>unavailable-source</em> states. Always confirm current status directly with your
        local water-supply authority or District Health Officer.
      </div>

      {conflictGroups.length > 0 && (
        <div className="dwca-callout dwca-callout--conflict" role="alert">
          <h3>
            <span aria-hidden="true">⚠ </span>
            {conflictGroups.length} overlapping conflict group(s) detected
          </h3>
          {conflictGroups.map((group) => (
            <div key={group.groupKey} className="dwca-conflict-group">
              <p>
                <strong>{group.jurisdiction}:</strong>{' '}
                {group.reasons.join(' ')}{' '}
                Civic Help Setu never silently chooses between conflicting notices.
              </p>
              <ul className="dwca-inline-list">
                {group.advisoryIds.map((id) => {
                  const rec = advisoryById.get(id);
                  return (
                    <li key={id}>
                      <strong>{rec?.title || id}</strong> ({rec?.revisionLabel || 'unlabelled'})
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}

      <fieldset className="dwca-filter-bar">
        <legend className="dwca-legend">Filter advisory records</legend>
        <div className="dwca-filter-grid">
          <div className="dwca-field">
            <label htmlFor="dwca-adv-search">Search area, authority, or title</label>
            <input
              id="dwca-adv-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Rajasthan, withdrawn, missing locality"
            />
          </div>
          <div className="dwca-field">
            <label htmlFor="dwca-adv-status">Revision / verification status</label>
            <select
              id="dwca-adv-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="active">Active (verify live)</option>
              <option value="revised">Revised (verify live)</option>
              <option value="superseded">Superseded (older revision)</option>
              <option value="conflicting">Conflicting advisories</option>
              <option value="withdrawn">Withdrawn notices</option>
              <option value="missing_locality">Missing locality data</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="unavailable">Source unavailable</option>
            </select>
          </div>
          <div className="dwca-field dwca-field--checkbox">
            <label htmlFor="dwca-include-withdrawn">
              <input
                id="dwca-include-withdrawn"
                type="checkbox"
                checked={includeWithdrawn}
                onChange={(e) => setIncludeWithdrawn(e.target.checked)}
              />
              <span>Keep withdrawn notices visible (recommended)</span>
            </label>
          </div>
        </div>
        <div className="dwca-filter-actions">
          <button type="button" className="dwca-btn dwca-btn--secondary" onClick={resetFilters}>
            Reset filters
          </button>
          <button
            type="button"
            className="dwca-btn dwca-btn--secondary"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
          >
            Export visible rows (CSV)
          </button>
          <span className="dwca-count" role="status" aria-live="polite">
            Showing {filtered.length} of {advisories.length} record(s)
          </span>
        </div>
        {exportNote && (
          <p className="dwca-helper-text" role="status">
            {exportNote}
          </p>
        )}
      </fieldset>

      {filtered.length === 0 ? (
        <EmptyState
          title="No matching advisory records"
          message="No illustrative records match your current search or filter settings. Try clearing filters or enabling withdrawn notices."
          actionLabel="Reset filters"
          onAction={resetFilters}
          provenanceNote="Missing or empty results do NOT indicate that local water is free of contamination."
        />
      ) : (
        <div className="dwca-card-list">
          {filtered.map((item) => {
            const ev = item.evaluation;
            const supersedes = item.supersedesId ? advisoryById.get(item.supersedesId) : null;
            const supersededBy = item.supersededById ? advisoryById.get(item.supersededById) : null;
            return (
              <article
                key={item.id}
                className={`dwca-card dwca-card--${ev.tone}`}
                aria-labelledby={`adv-title-${item.id}`}
              >
                <div className="dwca-card__head">
                  <div className="dwca-badges">
                    <StatusBadge symbol={ev.symbol} label={ev.label} tone={ev.tone} />
                    <StatusBadge symbol="◇" label="Illustrative scenario" tone="neutral" />
                    {ev.isMissingLocality && (
                      <StatusBadge symbol="?" label="Incomplete boundary" tone="warning" />
                    )}
                    {ev.isStale && (
                      <StatusBadge symbol="◷" label="Stale check" tone="warning" />
                    )}
                    {ev.isConflicting && (
                      <StatusBadge symbol="⇄" label="Conflict — do not guess" tone="warning" />
                    )}
                  </div>
                  <span className="dwca-rev-tag">{item.revisionLabel}</span>
                </div>

                <h3 id={`adv-title-${item.id}`} className="dwca-card__title">
                  {item.title}
                </h3>

                <dl className="dwca-meta-grid">
                  <div>
                    <dt>Affected jurisdiction</dt>
                    <dd>{item.jurisdiction}</dd>
                  </div>
                  <div>
                    <dt>Locality boundary</dt>
                    <dd>
                      {ev.isMissingLocality
                        ? 'Missing — do not assume unaffected or city-wide coverage'
                        : item.localityBoundary}
                    </dd>
                  </div>
                  <div>
                    <dt>Issuing authority</dt>
                    <dd>{item.issuingAuthority}</dd>
                  </div>
                  <div>
                    <dt>Publication time</dt>
                    <dd>{formatTimestamp(item.publishedAt)}</dd>
                  </div>
                  <div>
                    <dt>Last updated</dt>
                    <dd>{formatTimestamp(item.updatedAt)}</dd>
                  </div>
                  <div>
                    <dt>Last verified by maintainer</dt>
                    <dd>
                      {item.lastVerifiedDate
                        ? `${item.lastVerifiedDate}${ev.ageDays !== null ? ` (${ev.ageDays} day(s) ago)` : ''}`
                        : 'Missing — verify directly'}
                    </dd>
                  </div>
                </dl>

                <p className="dwca-card__body">{item.summary}</p>

                {ev.isWithdrawn && (
                  <div className="dwca-inline-alert dwca-inline-alert--danger" role="note">
                    <strong>Withdrawn notice:</strong>{' '}
                    {item.withdrawalReason || 'Retracted by issuing authority.'}{' '}
                    {item.withdrawnAt ? `Withdrawn at: ${item.withdrawnAt}. ` : ''}
                    Do not circulate the earlier version without this retraction note.
                  </div>
                )}

                {supersedes && (
                  <p className="dwca-revision-link">
                    <strong>Replaces earlier record:</strong> {supersedes.title} ({supersedes.revisionLabel})
                  </p>
                )}
                {supersededBy && (
                  <p className="dwca-revision-link">
                    <strong>Replaced by newer record:</strong> {supersededBy.title} ({supersededBy.revisionLabel})
                  </p>
                )}

                <p className="dwca-uncertainty">
                  <strong>Uncertainty &amp; scope note:</strong> {item.uncertaintyNote}
                </p>
                <p className="dwca-boundary-note">{item.officialActionNote}</p>

                <div className="dwca-card__source">
                  <span className="dwca-source-label">Verification portal: </span>
                  {ev.allowSourceLink ? (
                    <a
                      href={ev.safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dwca-ext-link"
                    >
                      {ev.safeUrl}
                      <span className="sr-only"> (opens official portal in a new tab)</span>
                    </a>
                  ) : (
                    <span className="dwca-withheld-text">
                      Link withheld — source unavailable or unverified. Confirm via{' '}
                      <a
                        href="https://www.india.gov.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dwca-ext-link"
                      >
                        https://www.india.gov.in/
                      </a>
                      .
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function TestingLabsPanel({ sources, referenceDate }) {
  const sourceById = new Map(sources.map((src) => [src.id, src]));

  return (
    <section className="dwca-panel" aria-labelledby="dwca-labs-heading">
      <div className="dwca-section-head">
        <h2 id="dwca-labs-heading">Public Laboratory &amp; Testing Authority Pathways</h2>
        <p className="dwca-lead">
          Use official testing directories and public-utility laboratories to verify accreditation,
          parameter scope, sample-submission rules, and current charges. No fees or turnaround
          timelines are invented here.
        </p>
      </div>

      <div className="dwca-card-list">
        {PUBLIC_LAB_PATHWAYS.map((pathway) => (
          <article key={pathway.id} className="dwca-card">
            <h3 className="dwca-card__title">{pathway.title}</h3>
            <dl className="dwca-meta-grid">
              <div>
                <dt>Best suited for</dt>
                <dd>{pathway.bestFor}</dd>
              </div>
              <div>
                <dt>Who to contact</dt>
                <dd>{pathway.whoToAsk}</dd>
              </div>
              <div>
                <dt>Testing fee</dt>
                <dd>{pathway.feeNote}</dd>
              </div>
              <div>
                <dt>Report turnaround</dt>
                <dd>{pathway.turnaroundNote}</dd>
              </div>
            </dl>
            <p className="dwca-card__body">
              <strong>How to verify:</strong> {pathway.howToVerify}
            </p>
            <ul className="dwca-source-bullets">
              {pathway.sourceIds.map((id) => {
                const src = sourceById.get(id);
                if (!src) return null;
                const freshness = evaluateSourceFreshness(src, referenceDate);
                return (
                  <li key={id}>
                    <strong>{src.title}</strong> ({src.jurisdiction}) — Last verified:{' '}
                    {src.lastVerifiedDate || 'missing'}{' '}
                    <StatusBadge
                      symbol={freshness.symbol}
                      label={freshness.label}
                      tone={freshness.badgeTone}
                    />
                    <SourceLinkOrFallback freshness={freshness} />
                  </li>
                );
              })}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}

export function AuthoritiesAndComplaintsPanel({ sources, referenceDate }) {
  const [stateId, setStateId] = useState('other');
  const [supplySetting, setSupplySetting] = useState('urban_piped');
  const [confirmedBoundary, setConfirmedBoundary] = useState(false);

  const routing = resolveJurisdictionContacts({
    stateId,
    supplySetting,
    confirmedLocalBoundary: confirmedBoundary,
    authorities: STATE_AUTHORITIES,
    sources,
    referenceDate,
  });

  const sourceById = new Map(sources.map((src) => [src.id, src]));

  return (
    <section className="dwca-panel" aria-labelledby="dwca-authorities-heading">
      <div className="dwca-section-head">
        <h2 id="dwca-authorities-heading">Water-Supply Authority Contacts &amp; Complaint Procedures</h2>
        <p className="dwca-lead">
          Water-supply authority boundaries vary by city, ward, and rural scheme. Select your
          state/UT and supply setting below — Civic Help Setu never substitutes one city&apos;s
          helpline for another locality.
        </p>
      </div>

      <fieldset className="dwca-filter-bar">
        <legend className="dwca-legend">Scope your local water authority</legend>
        <div className="dwca-filter-grid">
          <div className="dwca-field">
            <label htmlFor="dwca-state-select">State / Union Territory</label>
            <select
              id="dwca-state-select"
              value={stateId}
              onChange={(e) => {
                setStateId(e.target.value);
                setConfirmedBoundary(false);
              }}
            >
              {STATE_AUTHORITIES.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.label}
                </option>
              ))}
            </select>
          </div>
          <div className="dwca-field">
            <label htmlFor="dwca-supply-select">Water supply setting</label>
            <select
              id="dwca-supply-select"
              value={supplySetting}
              onChange={(e) => setSupplySetting(e.target.value)}
            >
              {SUPPLY_SETTINGS.map((setting) => (
                <option key={setting} value={setting}>
                  {SUPPLY_SETTING_LABELS[setting]}
                </option>
              ))}
            </select>
          </div>
          <div className="dwca-field dwca-field--checkbox">
            <label htmlFor="dwca-confirm-boundary">
              <input
                id="dwca-confirm-boundary"
                type="checkbox"
                checked={confirmedBoundary}
                onChange={(e) => setConfirmedBoundary(e.target.checked)}
              />
              <span>I confirmed my ward/colony is inside the named city utility boundary</span>
            </label>
          </div>
        </div>
      </fieldset>

      {routing.authority && (
        <article className={`dwca-card dwca-card--${routing.routingStatus === 'unavailable' ? 'danger' : routing.routingStatus === 'stale' ? 'warning' : 'accent'}`}>
          <div className="dwca-card__head">
            <h3 className="dwca-card__title">{routing.authority.authorityName}</h3>
            <StatusBadge
              symbol={routing.routingStatus === 'unavailable' ? '×' : routing.routingStatus === 'stale' ? '◷' : '✓'}
              label={
                routing.routingStatus === 'unavailable'
                  ? 'Local authority unlisted'
                  : routing.routingStatus === 'stale'
                    ? 'Stale — re-verify'
                    : 'Scoped reference'
              }
              tone={
                routing.routingStatus === 'unavailable'
                  ? 'danger'
                  : routing.routingStatus === 'stale'
                    ? 'warning'
                    : 'success'
              }
            />
          </div>
          <p className="dwca-uncertainty">
            <strong>Boundary caution:</strong> {routing.boundaryNote}
          </p>
          <dl className="dwca-meta-grid">
            <div>
              <dt>Helpline status</dt>
              <dd>{routing.helplineDisplay}</dd>
            </div>
            <div>
              <dt>Fees &amp; resolution timelines</dt>
              <dd>{routing.authority.feeAndSlaNote}</dd>
            </div>
          </dl>

          <h4>Primary official links for this selection</h4>
          <ul className="dwca-source-bullets">
            {routing.primarySources.map((src) => (
              <li key={src.id}>
                <strong>{src.title}</strong> ({src.jurisdiction}) — Last verified:{' '}
                {src.lastVerifiedDate || 'missing'}{' '}
                <StatusBadge
                  symbol={src.freshness.symbol}
                  label={src.freshness.label}
                  tone={src.freshness.badgeTone}
                />
                <SourceLinkOrFallback freshness={src.freshness} />
              </li>
            ))}
          </ul>

          {routing.routingStatus === 'unavailable' && (
            <div className="dwca-inline-alert dwca-inline-alert--warning" role="note">
              <strong>No local board substituted:</strong> Use the national fallback gateways below
              to locate your exact state department, district collector office, or rural laboratory.
            </div>
          )}
        </article>
      )}

      <div className="dwca-sub-section">
        <h3>Step-by-step official complaint &amp; escalation procedure</h3>
        <ol className="dwca-steps">
          {COMPLAINT_PROCEDURES.map((item) => (
            <li key={item.step} className="dwca-step-card">
              <h4>
                Step {item.step}: {item.level}
              </h4>
              <p>
                <strong>When to use:</strong> {item.when}
              </p>
              <p>{item.action}</p>
              <p className="dwca-privacy-pill">
                <strong>Privacy reminder:</strong> {item.keepPrivate}
              </p>
              <ul className="dwca-inline-links">
                {item.sourceIds.map((id) => {
                  const src = sourceById.get(id);
                  if (!src) return null;
                  const freshness = evaluateSourceFreshness(src, referenceDate);
                  return freshness.allowLink ? (
                    <li key={id}>
                      <a
                        href={freshness.safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="dwca-ext-link"
                      >
                        {src.title}
                      </a>
                    </li>
                  ) : (
                    <li key={id}>{src.title} (link withheld)</li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function AuthoritativeUpdatesAndGlossaryPanel() {
  return (
    <section className="dwca-panel" aria-labelledby="dwca-updates-heading">
      <div className="dwca-section-head">
        <h2 id="dwca-updates-heading">How to Locate Authoritative Updates &amp; Plain-Language Glossary</h2>
        <p className="dwca-lead">
          Use this checklist to verify any drinking-water notice before acting on or sharing it.
          Civic Help Setu deliberately omits unsupported health advice or water-treatment recipes.
        </p>
      </div>

      <div className="dwca-callout dwca-callout--warning" role="note">
        <strong>No Unsupported Health or Treatment Instructions:</strong>{' '}
        Different contaminants require different official public-health interventions. Do not rely
        on unverified home-remedy posts, bleach ratios, boiling-duration claims, or filter promises.
        Follow only the current official notice from your water-supply authority or District Health
        Officer. For acute illness in India, call <strong>112</strong> or <strong>108</strong>.
      </div>

      <ol className="dwca-steps">
        {AUTHORITATIVE_UPDATE_STEPS.map((step, index) => (
          <li key={step.id} className="dwca-step-card">
            <h3>
              {index + 1}. {step.title}
            </h3>
            <p>{step.detail}</p>
          </li>
        ))}
      </ol>

      <div className="dwca-sub-section">
        <h3>Plain-language glossary</h3>
        <dl className="dwca-glossary">
          {ADVISORY_GLOSSARY.map((item) => (
            <div key={item.term} className="dwca-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.definition}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="dwca-sub-section">
        <h3>Related Civic Help Setu tools</h3>
        <ul className="dwca-companion-list">
          {COMPANION_TOOLS.map((tool) => (
            <li key={tool.to}>
              <Link to={tool.to} className="dwca-internal-link">
                {tool.label}
              </Link>
              <p>{tool.note}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function SourcesAndReportPanel({ sources, advisories, referenceDate, onAnnounce }) {
  const [sourceQuery, setSourceQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');

  const [targetId, setTargetId] = useState(sources[0]?.id || '');
  const [reason, setReason] = useState('outdated_source');
  const [jurisdictionNote, setJurisdictionNote] = useState('');
  const [officialReferenceUrl, setOfficialReferenceUrl] = useState('');
  const [details, setDetails] = useState('');
  const [noPersonalDataConfirmed, setNoPersonalDataConfirmed] = useState(false);

  const [draftResult, setDraftResult] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const filteredSources = filterSources(sources, {
    query: sourceQuery,
    category: categoryFilter,
    freshnessFilter,
    referenceDate,
  });

  const handleGenerateDraft = (event) => {
    event.preventDefault();
    const result = buildDiscrepancyReport(
      {
        targetId,
        reason,
        jurisdictionNote,
        officialReferenceUrl,
        details,
        noPersonalDataConfirmed,
      },
      referenceDate,
    );
    setDraftResult(result);
    setCopyStatus('');
    if (result.ok) {
      onAnnounce?.(
        result.redactedWarnings.length > 0
          ? 'Redacted discrepancy draft prepared with sensitive patterns removed.'
          : 'Privacy-safe discrepancy draft prepared locally in session memory.',
      );
    } else {
      onAnnounce?.('Please fix the highlighted report validation errors.');
    }
  };

  const handleCopyDraft = async () => {
    if (!draftResult?.reportText) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(draftResult.reportText);
        setCopyStatus('Copied redacted draft to clipboard.');
        onAnnounce?.('Redacted draft copied to clipboard.');
        return;
      } catch {
        // Fall through to manual copy instruction
      }
    }
    setCopyStatus('Clipboard unavailable — select the text inside the preview box below and copy manually.');
  };

  const handleResetSources = () => {
    setSourceQuery('');
    setCategoryFilter('all');
    setFreshnessFilter('all');
  };

  return (
    <section className="dwca-panel" aria-labelledby="dwca-sources-heading">
      <div className="dwca-section-head">
        <h2 id="dwca-sources-heading">Source Freshness Registry &amp; Accessible Discrepancy Report</h2>
        <p className="dwca-lead">
          Owner: <strong>{GUIDE_META.owner}</strong> · Review cadence:{' '}
          <strong>{GUIDE_META.reviewCadence}</strong> · Reference date:{' '}
          <strong>{referenceDate}</strong>.
        </p>
      </div>

      <fieldset className="dwca-filter-bar">
        <legend className="dwca-legend">Filter official sources</legend>
        <div className="dwca-filter-grid">
          <div className="dwca-field">
            <label htmlFor="dwca-src-search">Search authority, title, or jurisdiction</label>
            <input
              id="dwca-src-search"
              type="search"
              value={sourceQuery}
              onChange={(e) => setSourceQuery(e.target.value)}
              placeholder="e.g. NABL, WQMIS, UP, unavailable"
            />
          </div>
          <div className="dwca-field">
            <label htmlFor="dwca-src-category">Category</label>
            <select
              id="dwca-src-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="testing">Testing &amp; labs</option>
              <option value="authority">Authorities</option>
              <option value="advisory">Advisories &amp; framework</option>
              <option value="standards">Standards</option>
              <option value="complaint">Complaints &amp; escalation</option>
              <option value="health">Public health</option>
            </select>
          </div>
          <div className="dwca-field">
            <label htmlFor="dwca-src-freshness">Freshness status</label>
            <select
              id="dwca-src-freshness"
              value={freshnessFilter}
              onChange={(e) => setFreshnessFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="needs_review">Needs re-verification (stale / unavailable)</option>
              <option value="verified">Verified recently</option>
              <option value="stale">Stale (&gt;180 days)</option>
              <option value="unavailable">Unavailable source</option>
            </select>
          </div>
        </div>
        <div className="dwca-filter-actions">
          <button type="button" className="dwca-btn dwca-btn--secondary" onClick={handleResetSources}>
            Reset source filters
          </button>
          <span className="dwca-count" role="status" aria-live="polite">
            Showing {filteredSources.length} of {sources.length} source(s)
          </span>
        </div>
      </fieldset>

      {filteredSources.length === 0 ? (
        <EmptyState
          title="No matching sources found"
          message="Try clearing your source search or freshness filters."
          actionLabel="Reset source filters"
          onAction={handleResetSources}
        />
      ) : (
        <div
          className="dwca-table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Official source freshness table (scroll horizontally if needed)"
        >
          <table className="dwca-table">
            <caption>
              Authoritative sources, jurisdictions, freshness indicators, and verified HTTPS URLs
            </caption>
            <thead>
              <tr>
                <th scope="col">Source &amp; Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Status</th>
                <th scope="col">Published</th>
                <th scope="col">Last Verified</th>
                <th scope="col">Official URL</th>
              </tr>
            </thead>
            <tbody>
              {filteredSources.map((src) => (
                <tr key={src.id}>
                  <td>
                    <strong>{src.title}</strong>
                    <div className="dwca-table-sub">{src.authority}</div>
                    {src.dataKind === 'illustrative_scenario' && (
                      <div className="dwca-table-sub">Illustrative unavailable-source example</div>
                    )}
                  </td>
                  <td>{src.jurisdiction}</td>
                  <td>
                    <StatusBadge
                      symbol={src.freshness.symbol}
                      label={src.freshness.label}
                      tone={src.freshness.badgeTone}
                    />
                    <div className="dwca-table-sub">{src.freshness.reason}</div>
                  </td>
                  <td>{src.publishedDate || 'Not published'}</td>
                  <td>{src.lastVerifiedDate || 'Missing'}</td>
                  <td>
                    <SourceLinkOrFallback freshness={src.freshness} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="dwca-sub-section" aria-labelledby="dwca-report-heading">
        <h3 id="dwca-report-heading">Prepare a Privacy-Safe Source / Advisory Discrepancy Report</h3>
        <p className="dwca-lead">
          Drafts stay strictly in your browser session memory — nothing is saved to disk or
          transmitted externally. Personal identifiers, phone numbers, Aadhaar/PAN, complaint IDs,
          and house/flat numbers are automatically redacted.
        </p>

        <form className="dwca-form" onSubmit={handleGenerateDraft} noValidate>
          <div className="dwca-filter-grid">
            <div className="dwca-field">
              <label htmlFor="dwca-report-target">Affected record or source</label>
              <select
                id="dwca-report-target"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <optgroup label="Official sources">
                  {sources.map((src) => (
                    <option key={src.id} value={src.id}>
                      {src.title}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Illustrative advisory scenarios">
                  {advisories.map((adv) => (
                    <option key={adv.id} value={adv.id}>
                      {adv.title}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div className="dwca-field">
              <label htmlFor="dwca-report-reason">Issue category</label>
              <select
                id="dwca-report-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              >
                {REPORT_REASONS.map((key) => (
                  <option key={key} value={key}>
                    {REASON_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div className="dwca-field">
              <label htmlFor="dwca-report-area">General state, district, or ward</label>
              <input
                id="dwca-report-area"
                type="text"
                value={jurisdictionNote}
                onChange={(e) => setJurisdictionNote(e.target.value)}
                placeholder="e.g. Jaipur District (no house/flat number)"
              />
            </div>

            <div className="dwca-field">
              <label htmlFor="dwca-report-url">Official HTTPS URL (optional)</label>
              <input
                id="dwca-report-url"
                type="url"
                value={officialReferenceUrl}
                onChange={(e) => setOfficialReferenceUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div className="dwca-field">
            <label htmlFor="dwca-report-details">
              Describe what looks outdated, conflicting, missing, or inaccessible
            </label>
            <textarea
              id="dwca-report-details"
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain the broken link, conflicting revision date, missing locality boundary, or unsupported claim. Exclude names, phone numbers, and IDs."
            />
          </div>

          <div className="dwca-field dwca-field--checkbox">
            <label htmlFor="dwca-report-consent">
              <input
                id="dwca-report-consent"
                type="checkbox"
                checked={noPersonalDataConfirmed}
                onChange={(e) => setNoPersonalDataConfirmed(e.target.checked)}
              />
              <span>
                I confirm this report excludes personal names, phone numbers, emails, Aadhaar/PAN,
                complaint receipts, and private street/flat addresses.
              </span>
            </label>
          </div>

          <div className="dwca-filter-actions">
            <button type="submit" className="dwca-btn dwca-btn--primary">
              Generate redacted draft
            </button>
          </div>
        </form>

        {draftResult && !draftResult.ok && (
          <div className="dwca-inline-alert dwca-inline-alert--danger" role="alert">
            <strong>Please review the form:</strong>
            <ul>
              {draftResult.errors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        {draftResult?.ok && (
          <div className="dwca-draft-output" role="region" aria-label="Generated redacted draft">
            {draftResult.redactedWarnings.length > 0 && (
              <div className="dwca-inline-alert dwca-inline-alert--warning" role="status">
                <strong>Sensitive data auto-redacted:</strong> Removed{' '}
                {draftResult.redactedWarnings.join(', ')}. Review the preview before copying.
              </div>
            )}
            {draftResult.unsupportedAdviceWarnings.length > 0 && (
              <div className="dwca-inline-alert dwca-inline-alert--warning" role="status">
                <strong>Health/treatment wording detected:</strong>{' '}
                {draftResult.unsupportedAdviceWarnings.join(', ')}. Ensure only verified official
                authority statements are referenced.
              </div>
            )}
            <label htmlFor="dwca-draft-preview" className="dwca-draft-label">
              Redacted draft preview (session-only, never transmitted automatically)
            </label>
            <textarea
              id="dwca-draft-preview"
              readOnly
              rows={10}
              value={draftResult.reportText}
              className="dwca-draft-textarea"
            />
            <div className="dwca-filter-actions">
              <button
                type="button"
                className="dwca-btn dwca-btn--secondary"
                onClick={handleCopyDraft}
              >
                Copy redacted draft
              </button>
              {copyStatus && (
                <span role="status" aria-live="polite" className="dwca-helper-text">
                  {copyStatus}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
