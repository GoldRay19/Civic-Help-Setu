/**
 * @file WorkflowPanels.jsx
 * @description Reusable, WCAG-accessible workflow panels for Issue #7318:
 * - SourceEvidenceCard
 * - AuthorityRoutingPanel
 * - AuthoritativeMapsAndSourcesPanel
 * - EvidenceDocumentationPanel
 * - FollowUpLogPanel
 * - ProcedureAndGlossaryPanel
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_QUALITY_STATUSES,
  DEFAULT_REFERENCE_DATE,
  GOVERNANCE_TIERS,
  GOVERNANCE_TIER_LABELS,
  MAP_CERTAINTY_LEVELS,
  NOTIFICATION_STATUSES,
  REPORT_STAGES,
  REPORT_STAGE_LABELS,
  SOURCE_KINDS,
  URGENCY_LEVELS,
} from './schema.js';
import {
  CATALOG_METADATA,
  EMERGENCY_CALLOUT,
  ENCROACHMENT_TYPES,
  ESCALATION_LADDER,
  ILLUSTRATIVE_SAMPLES,
  OFFICIAL_SOURCES,
  PROCESS_STAGES,
  RELATED_INTERNAL_LINKS,
  STATE_PROFILES,
  WATERBODY_TYPES,
} from './catalog.js';
import {
  buildComplaintSummaryDraft,
  buildLinkedRulesFeesDeadlines,
  createSanitizedReportEntry,
  exportEntriesAsCsv,
  exportEntriesAsJson,
  exportEntriesAsText,
  filterOfficialSources,
  filterReportEntries,
  isFollowUpOverdue,
  summarizeSourceHealth,
} from './engine.js';
import { safeOfficialHttpsUrl } from './privacy.js';
import { GLOSSARY_TERMS } from './translations.js';

const NOTIFICATION_LABELS = Object.freeze({
  ramsar_or_notified: 'Ramsar site or formally Gazette-notified wetland',
  brief_doc_draft: 'Draft Brief Document / pending notification',
  mapped_only_unnotified: 'Visible on atlas/map only (not confirmed notified)',
  unknown_uncertain: 'Unknown / uncertain (verify official record first)',
  conflicting_records: 'Conflicting official maps or records',
});

const MAP_CERTAINTY_LABELS = Object.freeze({
  clear_overlap: 'Clear match with public map & landmarks',
  partial_or_buffer_uncertain: 'Partial overlap / buffer width uncertain',
  map_outdated_or_scale_mismatch: 'Map capture date outdated or scale mismatch',
  no_public_map_found: 'No public map found for this waterbody',
});

const URGENCY_LABELS = Object.freeze({
  active_emergency: 'Active flooding, breach, or toxic spill (Emergency)',
  ongoing_alteration: 'Ongoing filling, clearing, or discharge',
  historical_or_suspected: 'Historical / suspected boundary issue',
});

const SOURCE_KIND_LABELS = Object.freeze({
  map_portal: 'Authoritative Map / Atlas',
  statute_gazette: 'Statute / Gazette',
  authority_portal: 'Authority Portal',
  grievance_portal: 'Grievance Portal',
  transparency_rti: 'RTI / Records',
  tribunal: 'Tribunal (NGT)',
  pollution_board: 'Pollution Control Board',
});

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function SourceEvidenceCard({ source, isOffline = false }) {
  const verifiedUrl = source.safeUrl ?? (source.sourceUrl ? safeOfficialHttpsUrl(source.sourceUrl) : null);
  const freshness = source.freshness;

  return (
    <article
      className={`wwer-source-card wwer-source-card--${freshness.status}`}
      aria-label={`${source.title} source card`}
    >
      <div className="wwer-source-card__header">
        <div>
          <span className="wwer-pill">
            {GOVERNANCE_TIER_LABELS[source.tier] || source.tier} ·{' '}
            {SOURCE_KIND_LABELS[source.kind] || source.kind}
          </span>
          <h3 className="wwer-source-card__title">{source.title}</h3>
        </div>
        <span className={`wwer-status-badge wwer-status-badge--${freshness.status}`}>
          {freshness.label}
        </span>
      </div>

      <dl className="wwer-meta-grid">
        <div>
          <dt>Authority</dt>
          <dd>{source.authority}</dd>
        </div>
        <div>
          <dt>Jurisdiction</dt>
          <dd>{source.geography}</dd>
        </div>
        <div>
          <dt>Last verified</dt>
          <dd>{source.lastVerifiedDate || 'Not recorded (unverified)'}</dd>
        </div>
        <div>
          <dt>Rule / check version</dt>
          <dd>
            <code>{source.ruleVersion}</code>
          </dd>
        </div>
      </dl>

      {freshness.needsCaution && (
        <p className="wwer-inline-caution" role="note">
          <strong>Uncertainty / freshness note:</strong> {freshness.summary}
        </p>
      )}

      <p className="wwer-source-card__caveat">{source.caveat}</p>
      <p className="wwer-source-card__fallback">
        <strong>Offline / office fallback:</strong> {source.fallbackChannel}
      </p>

      <div className="wwer-source-card__actions">
        {verifiedUrl ? (
          <a
            href={verifiedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="wwer-official-link"
          >
            {isOffline ? 'Official HTTPS link (internet required)' : 'Open official source'}
            <span className="wwer-visually-hidden"> (opens in a new tab)</span>
          </a>
        ) : (
          <span className="wwer-muted">
            {source.sourceUrl ? 'URL blocked by domain/HTTPS check' : 'No verified URL available'}
          </span>
        )}
        {source.sourceUrl && (
          <span className="wwer-url-preview" title={source.sourceUrl}>
            {source.sourceUrl}
          </span>
        )}
      </div>
    </article>
  );
}

export function AuthorityRoutingPanel({
  routingPlan,
  stateCode,
  onStateChange,
  districtId,
  onDistrictChange,
  waterbodyTypeId,
  onWaterbodyChange,
  encroachmentTypeId,
  onEncroachmentChange,
  notificationStatus,
  onNotificationChange,
  mapCertainty,
  onMapCertaintyChange,
  urgencyLevel,
  onUrgencyChange,
  isOffline,
  referenceDate,
  onJumpToTab,
}) {
  const linkedRules = useMemo(
    () => buildLinkedRulesFeesDeadlines(referenceDate, OFFICIAL_SOURCES),
    [referenceDate],
  );

  return (
    <div className="wwer-panel-stack">
      <section className="wwer-card" aria-labelledby="wwer-router-heading">
        <h2 id="wwer-router-heading" className="wwer-section-title">
          Identify the Right Wetland / Waterbody Authority
        </h2>
        <p className="wwer-section-intro">
          Select what you know — keep uncertain options marked as <strong>uncertain</strong> rather
          than guessing. Every authority detail, rule, fee, and deadline below is linked to its
          official source status and verification date.
        </p>

        <div className="wwer-form-grid">
          <div className="wwer-field">
            <label htmlFor="wwer-state">State / Union Territory</label>
            <select
              id="wwer-state"
              value={stateCode}
              onChange={(e) => onStateChange(e.target.value)}
            >
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-district">District / local area (illustrative list)</label>
            <select
              id="wwer-district"
              value={districtId}
              onChange={(e) => onDistrictChange(e.target.value)}
            >
              {routingPlan.stateProfile.districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-waterbody">Waterbody / wetland type</label>
            <select
              id="wwer-waterbody"
              value={waterbodyTypeId}
              onChange={(e) => onWaterbodyChange(e.target.value)}
            >
              {WATERBODY_TYPES.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-encroachment">Observed issue type</label>
            <select
              id="wwer-encroachment"
              value={encroachmentTypeId}
              onChange={(e) => onEncroachmentChange(e.target.value)}
            >
              {ENCROACHMENT_TYPES.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-notification">Legal / notification status</label>
            <select
              id="wwer-notification"
              value={notificationStatus}
              onChange={(e) => onNotificationChange(e.target.value)}
            >
              {NOTIFICATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {NOTIFICATION_LABELS[status]}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-map-certainty">Authoritative map match</label>
            <select
              id="wwer-map-certainty"
              value={mapCertainty}
              onChange={(e) => onMapCertaintyChange(e.target.value)}
            >
              {MAP_CERTAINTY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {MAP_CERTAINTY_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>

          <div className="wwer-field">
            <label htmlFor="wwer-urgency">Urgency</label>
            <select
              id="wwer-urgency"
              value={urgencyLevel}
              onChange={(e) => onUrgencyChange(e.target.value)}
            >
              {URGENCY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {URGENCY_LABELS[lvl]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {routingPlan.emergencyCallout && (
        <section className="wwer-alert wwer-alert--danger" role="alert">
          <h3>{EMERGENCY_CALLOUT.title}</h3>
          <p>{EMERGENCY_CALLOUT.note}</p>
          <ul>
            {EMERGENCY_CALLOUT.channels.map((ch) => (
              <li key={ch}>{ch}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="wwer-card wwer-result-card" aria-labelledby="wwer-plan-heading">
        <div className="wwer-result-header">
          <h2 id="wwer-plan-heading" className="wwer-section-title">
            Routing Guidance ({routingPlan.stateProfile.name})
          </h2>
          <span
            className={`wwer-mode-badge wwer-mode-badge--${routingPlan.routeMode}`}
          >
            {routingPlan.routeMode === 'verify_records_first'
              ? 'Verify records first (high uncertainty)'
              : 'Standard official complaint pathway'}
          </span>
        </div>

        <dl className="wwer-summary-grid">
          <div>
            <dt>Primary office(s)</dt>
            <dd>{routingPlan.primaryAuthority}</dd>
          </div>
          <div>
            <dt>Secondary / escalation office</dt>
            <dd>{routingPlan.secondaryAuthority}</dd>
          </div>
          <div>
            <dt>District note ({routingPlan.district.name})</dt>
            <dd>{routingPlan.district.note}</dd>
          </div>
          <div>
            <dt>Applicable statutory basis</dt>
            <dd>{routingPlan.waterbody.primaryStatute}</dd>
          </div>
          <div>
            <dt>Live status integration</dt>
            <dd>Not available — check directly with the official portal or office.</dd>
          </div>
          <div>
            <dt>Reference date used for checks</dt>
            <dd>{routingPlan.referenceDate}</dd>
          </div>
        </dl>

        <div className="wwer-plain-box">
          <h3>Plain-language explanation</h3>
          <p>{routingPlan.waterbody.plainExplanation}</p>
          <p>
            <strong>Issue note:</strong> {routingPlan.encroachment.plainExplanation}{' '}
            {routingPlan.encroachment.riskNote}
          </p>
        </div>

        {routingPlan.uncertaintyFlags.length > 0 && (
          <div className="wwer-uncertainty-box" role="note" aria-label="Uncertainty disclosures">
            <h3>Uncertainty & jurisdiction cautions ({routingPlan.uncertaintyFlags.length})</h3>
            <ul>
              {routingPlan.uncertaintyFlags.map((flag) => (
                <li key={flag.code} className={`wwer-flag wwer-flag--${flag.level}`}>
                  {flag.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <h3>Recommended next steps</h3>
          <ol className="wwer-step-list">
            {routingPlan.recommendedSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="wwer-inline-actions">
          <button
            type="button"
            className="wwer-btn wwer-btn--primary"
            onClick={() => onJumpToTab('evidence')}
          >
            Open tailored evidence checklist ({routingPlan.checklist.filter((i) => i.isPriority).length} priority items)
          </button>
          <button
            type="button"
            className="wwer-btn"
            onClick={() => onJumpToTab('log')}
          >
            Log observation locally
          </button>
        </div>
      </section>

      <section className="wwer-card" aria-labelledby="wwer-rfd-heading">
        <h2 id="wwer-rfd-heading" className="wwer-section-title">
          Rules, Fees & Deadlines Linked to Official Sources
        </h2>
        <p className="wwer-section-intro">
          Values that vary by state/municipality or could not be verified nationwide are marked
          explicitly instead of inventing fees or SLA numbers.
        </p>

        <div className="wwer-table-wrap">
          <table className="wwer-table">
            <caption className="wwer-visually-hidden">
              Rules, fees, deadlines, jurisdiction, verification date, and official source links
            </caption>
            <thead>
              <tr>
                <th scope="col">Rule / Channel</th>
                <th scope="col">Fee</th>
                <th scope="col">Deadline / Timeline</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last verified & Status</th>
                <th scope="col">Official source</th>
              </tr>
            </thead>
            <tbody>
              {linkedRules.map((row) => (
                <tr key={row.id}>
                  <th scope="row">
                    <div>{row.topic}</div>
                    <small className="wwer-muted">{row.valueText}</small>
                  </th>
                  <td>{row.feeText}</td>
                  <td>{row.deadlineText}</td>
                  <td>{row.jurisdiction}</td>
                  <td>
                    <span className={`wwer-status-badge wwer-status-badge--${row.effectiveStatus}`}>
                      {row.effectiveStatus}
                    </span>
                    <div className="wwer-muted wwer-small">
                      {row.lastVerifiedDate || 'Not recorded'}
                    </div>
                  </td>
                  <td>
                    {row.safeUrl ? (
                      <a href={row.safeUrl} target="_blank" rel="noopener noreferrer">
                        {isOffline ? 'Official link (offline)' : row.source?.title || 'Official portal'}
                      </a>
                    ) : (
                      <span className="wwer-muted">Fallback office required</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="wwer-card" aria-labelledby="wwer-linked-sources-heading">
        <h2 id="wwer-linked-sources-heading" className="wwer-section-title">
          Linked Official Sources for This Selection
        </h2>
        <div className="wwer-card-grid">
          {routingPlan.linkedSources.map((src) => (
            <SourceEvidenceCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      </section>
    </div>
  );
}

export function AuthoritativeMapsAndSourcesPanel({
  referenceDate = DEFAULT_REFERENCE_DATE,
  isOffline = false,
}) {
  const [query, setQuery] = useState('');
  const [tier, setTier] = useState('all');
  const [kind, setKind] = useState('all');
  const [stateCode, setStateCode] = useState('all');
  const [status, setStatus] = useState('all');

  const health = useMemo(
    () => summarizeSourceHealth(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  const filtered = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        query,
        tier,
        kind,
        stateCode,
        status,
        referenceDate,
      }),
    [query, tier, kind, stateCode, status, referenceDate],
  );

  const resetFilters = () => {
    setQuery('');
    setTier('all');
    setKind('all');
    setStateCode('all');
    setStatus('all');
  };

  return (
    <div className="wwer-panel-stack">
      <section className="wwer-card" aria-labelledby="wwer-maps-heading">
        <h2 id="wwer-maps-heading" className="wwer-section-title">
          Authoritative Maps, Portals & Source Freshness Directory
        </h2>
        <p className="wwer-section-intro">
          Compare official satellite/wetland atlases alongside Gazette notifications and revenue
          records. Missing, conflicting, stale, expired, and unavailable sources stay visible so
          uncertainty is never hidden.
        </p>

        <div className="wwer-health-strip" aria-label="Source verification health summary">
          <div className="wwer-stat">
            <span className="wwer-stat__num">{health.total}</span>
            <span className="wwer-stat__label">Total entries</span>
          </div>
          <div className="wwer-stat wwer-stat--verified">
            <span className="wwer-stat__num">{health.verified}</span>
            <span className="wwer-stat__label">Verified (&le;90d)</span>
          </div>
          <div className="wwer-stat wwer-stat--aging">
            <span className="wwer-stat__num">{health.aging}</span>
            <span className="wwer-stat__label">Aging</span>
          </div>
          <div className="wwer-stat wwer-stat--stale">
            <span className="wwer-stat__num">{health.stale + health.expired}</span>
            <span className="wwer-stat__label">Stale / Expired</span>
          </div>
          <div className="wwer-stat wwer-stat--missing">
            <span className="wwer-stat__num">
              {health.conflicting + health.missing + health.unavailable}
            </span>
            <span className="wwer-stat__label">Conflicting / Missing / Unavailable</span>
          </div>
        </div>

        <div className="wwer-form-grid">
          <div className="wwer-field">
            <label htmlFor="wwer-src-query">Search sources</label>
            <input
              id="wwer-src-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Bhuvan, VEDAS, RTI, Gazette, NGT"
            />
          </div>
          <div className="wwer-field">
            <label htmlFor="wwer-src-tier">Governance tier</label>
            <select id="wwer-src-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
              <option value="all">All tiers</option>
              {GOVERNANCE_TIERS.map((t) => (
                <option key={t} value={t}>
                  {GOVERNANCE_TIER_LABELS[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="wwer-field">
            <label htmlFor="wwer-src-kind">Source type</label>
            <select id="wwer-src-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
              <option value="all">All types</option>
              {SOURCE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {SOURCE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="wwer-field">
            <label htmlFor="wwer-src-state">State / UT</label>
            <select
              id="wwer-src-state"
              value={stateCode}
              onChange={(e) => setStateCode(e.target.value)}
            >
              <option value="all">All states & national</option>
              {STATE_PROFILES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="wwer-field">
            <label htmlFor="wwer-src-status">Freshness / quality</label>
            <select
              id="wwer-src-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="all">All statuses</option>
              {DATA_QUALITY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {(query || tier !== 'all' || kind !== 'all' || stateCode !== 'all' || status !== 'all') && (
          <div className="wwer-inline-actions">
            <button type="button" className="wwer-btn" onClick={resetFilters}>
              Clear source filters
            </button>
          </div>
        )}
      </section>

      {filtered.length === 0 ? (
        <EmptyState
          title="No official sources match your filters"
          message="Try broadening your search or clearing the status/tier filters to see national fallback offices."
          actionLabel="Reset filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="wwer-card-grid">
          {filtered.map((src) => (
            <SourceEvidenceCard key={src.id} source={src} isOffline={isOffline} />
          ))}
        </div>
      )}
    </div>
  );
}

export function EvidenceDocumentationPanel({
  routingPlan,
  checkedEvidence,
  onToggleEvidence,
}) {
  const priorityCount = routingPlan.checklist.filter((i) => i.isPriority).length;
  const checkedSet = new Set(checkedEvidence);
  const completedCount = routingPlan.checklist.filter((i) => checkedSet.has(i.id)).length;

  return (
    <div className="wwer-panel-stack">
      <section className="wwer-card" aria-labelledby="wwer-evidence-heading">
        <h2 id="wwer-evidence-heading" className="wwer-section-title">
          Evidence & Documentation Checklist ({completedCount}/{routingPlan.checklist.length} ready)
        </h2>
        <p className="wwer-section-intro">
          Tailored for <strong>{routingPlan.waterbody.label}</strong> ·{' '}
          <strong>{routingPlan.encroachment.label}</strong> ({priorityCount} priority items marked).
          Progress is stored only in your browser.
        </p>

        <div className="wwer-alert wwer-alert--info" role="note">
          <strong>Safety & privacy safeguards:</strong> Capture observations only from safe public
          vantage points. Do not trespass, confront occupants, sample suspected chemicals bare-handed,
          or upload Aadhaar numbers, personal phone numbers, or exact home coordinates to public tools.
        </div>

        <ul className="wwer-checklist">
          {routingPlan.checklist.map((item) => {
            const isChecked = checkedSet.has(item.id);
            return (
              <li
                key={item.id}
                className={`wwer-checklist-item${item.isPriority ? ' wwer-checklist-item--priority' : ''}`}
              >
                <label className="wwer-checkbox-row">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => onToggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>{' '}
                    <span className="wwer-pill">{item.category}</span>{' '}
                    {item.isPriority && <span className="wwer-pill wwer-pill--priority">Priority</span>}
                  </span>
                </label>
                <p className="wwer-checklist-tip">{item.plainTip}</p>
                <p className="wwer-checklist-uncertainty">
                  <strong>Uncertainty preserved:</strong> {item.uncertaintyNote}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

export function FollowUpLogPanel({
  entries,
  defaultStateCode,
  defaultWaterbodyTypeId,
  defaultEncroachmentTypeId,
  defaultNotificationStatus,
  defaultMapCertainty,
  referenceDate,
  storageMode,
  onAddEntry,
  onUpdateStage,
  onDeleteEntry,
  onLoadSamples,
  onClearAll,
}) {
  const [maskedRef, setMaskedRef] = useState('');
  const [stateCode, setStateCode] = useState(defaultStateCode);
  const [districtLabel, setDistrictLabel] = useState('');
  const [waterbodyLabel, setWaterbodyLabel] = useState('');
  const [waterbodyTypeId, setWaterbodyTypeId] = useState(defaultWaterbodyTypeId);
  const [encroachmentTypeId, setEncroachmentTypeId] = useState(defaultEncroachmentTypeId);
  const [notificationStatus, setNotificationStatus] = useState(defaultNotificationStatus);
  const [mapCertainty, setMapCertainty] = useState(defaultMapCertainty);
  const [observedDate, setObservedDate] = useState(referenceDate);
  const [followUpDueDate, setFollowUpDueDate] = useState('');
  const [approxCoords, setApproxCoords] = useState('');
  const [observationNotes, setObservationNotes] = useState('');
  const [stageId, setStageId] = useState('map_check');

  const [formErrors, setFormErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [draftEntryId, setDraftEntryId] = useState(null);

  const [filterQuery, setFilterQuery] = useState('');
  const [filterState, setFilterState] = useState('all');
  const [filterStage, setFilterStage] = useState('all');

  const visibleEntries = useMemo(
    () =>
      filterReportEntries(entries, {
        query: filterQuery,
        stateCode: filterState,
        stageId: filterStage,
      }),
    [entries, filterQuery, filterState, filterStage],
  );

  const draftEntry = entries.find((e) => e.id === draftEntryId) || null;
  const draftText = draftEntry ? buildComplaintSummaryDraft(draftEntry, referenceDate) : '';

  const handleSubmit = (event) => {
    event.preventDefault();
    const result = createSanitizedReportEntry({
      maskedRef,
      stateCode,
      districtLabel,
      waterbodyLabel,
      waterbodyTypeId,
      encroachmentTypeId,
      notificationStatus,
      mapCertainty,
      stageId,
      observedDate,
      followUpDueDate,
      approxCoords,
      observationNotes,
    });

    if (!result.ok) {
      setFormErrors(result.errors);
      setFeedback({
        type: 'error',
        message: 'Please fix the highlighted validation issues before saving locally.',
      });
      return;
    }

    setFormErrors({});
    onAddEntry(result.entry);
    setMaskedRef('');
    setDistrictLabel('');
    setWaterbodyLabel('');
    setApproxCoords('');
    setObservationNotes('');
    setFollowUpDueDate('');

    const redactionNote =
      result.redactedFindings.length > 0
        ? ` Auto-redacted ${result.redactedFindings.length} sensitive pattern(s) before storing.`
        : '';
    setFeedback({
      type: 'success',
      message: `Saved local note ${result.entry.maskedRef} (${storageMode} only — NOT submitted to any government portal).${redactionNote}`,
    });
  };

  return (
    <div className="wwer-panel-stack">
      <section className="wwer-card" aria-labelledby="wwer-log-form-heading">
        <h2 id="wwer-log-form-heading" className="wwer-section-title">
          Add a Local, Privacy-Safe Observation & Follow-Up Note
        </h2>
        <p className="wwer-section-intro">
          Notes stay strictly inside this browser ({storageMode}). Do not enter private names,
          phone numbers, Aadhaar/PAN, or exact home coordinates — sensitive patterns are
          automatically redacted.
        </p>

        {feedback && (
          <div
            className={`wwer-alert wwer-alert--${feedback.type === 'error' ? 'danger' : 'success'}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
          >
            {feedback.message}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="wwer-form-grid">
            <div className="wwer-field">
              <label htmlFor="wwer-masked-ref">Masked reference *</label>
              <input
                id="wwer-masked-ref"
                type="text"
                value={maskedRef}
                onChange={(e) => setMaskedRef(e.target.value)}
                placeholder="e.g., WB-KL-2026-01"
                aria-invalid={Boolean(formErrors.maskedRef)}
                aria-describedby={formErrors.maskedRef ? 'wwer-masked-ref-err' : undefined}
              />
              {formErrors.maskedRef && (
                <p id="wwer-masked-ref-err" className="wwer-error-text" role="alert">
                  {formErrors.maskedRef}
                </p>
              )}
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-state">State / UT *</label>
              <select
                id="wwer-log-state"
                value={stateCode}
                onChange={(e) => setStateCode(e.target.value)}
              >
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-district">District / ward (public label)</label>
              <input
                id="wwer-log-district"
                type="text"
                value={districtLabel}
                onChange={(e) => setDistrictLabel(e.target.value)}
                placeholder="e.g., Kollam East"
              />
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-wb-label">Public waterbody / landmark label *</label>
              <input
                id="wwer-log-wb-label"
                type="text"
                value={waterbodyLabel}
                onChange={(e) => setWaterbodyLabel(e.target.value)}
                placeholder="e.g., North Feeder Channel near Old Culvert"
                aria-invalid={Boolean(formErrors.waterbodyLabel)}
                aria-describedby={formErrors.waterbodyLabel ? 'wwer-wb-label-err' : undefined}
              />
              {formErrors.waterbodyLabel && (
                <p id="wwer-wb-label-err" className="wwer-error-text" role="alert">
                  {formErrors.waterbodyLabel}
                </p>
              )}
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-wb-type">Waterbody type *</label>
              <select
                id="wwer-log-wb-type"
                value={waterbodyTypeId}
                onChange={(e) => setWaterbodyTypeId(e.target.value)}
              >
                {WATERBODY_TYPES.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-enc">Issue category *</label>
              <select
                id="wwer-log-enc"
                value={encroachmentTypeId}
                onChange={(e) => setEncroachmentTypeId(e.target.value)}
              >
                {ENCROACHMENT_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-notif">Notification status</label>
              <select
                id="wwer-log-notif"
                value={notificationStatus}
                onChange={(e) => setNotificationStatus(e.target.value)}
              >
                {NOTIFICATION_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {NOTIFICATION_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-map">Map match certainty</label>
              <select
                id="wwer-log-map"
                value={mapCertainty}
                onChange={(e) => setMapCertainty(e.target.value)}
              >
                {MAP_CERTAINTY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {MAP_CERTAINTY_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-stage">Workflow stage</label>
              <select
                id="wwer-log-stage"
                value={stageId}
                onChange={(e) => setStageId(e.target.value)}
              >
                {REPORT_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {REPORT_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-date">Date observed *</label>
              <input
                id="wwer-log-date"
                type="date"
                value={observedDate}
                onChange={(e) => setObservedDate(e.target.value)}
                aria-invalid={Boolean(formErrors.observedDate)}
                aria-describedby={formErrors.observedDate ? 'wwer-log-date-err' : undefined}
              />
              {formErrors.observedDate && (
                <p id="wwer-log-date-err" className="wwer-error-text" role="alert">
                  {formErrors.observedDate}
                </p>
              )}
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-due">Personal follow-up reminder (optional)</label>
              <input
                id="wwer-log-due"
                type="date"
                value={followUpDueDate}
                onChange={(e) => setFollowUpDueDate(e.target.value)}
                aria-invalid={Boolean(formErrors.followUpDueDate)}
              />
              {formErrors.followUpDueDate && (
                <p className="wwer-error-text" role="alert">
                  {formErrors.followUpDueDate}
                </p>
              )}
            </div>

            <div className="wwer-field">
              <label htmlFor="wwer-log-coords">Approx. rounded coords (max 3 decimals, optional)</label>
              <input
                id="wwer-log-coords"
                type="text"
                value={approxCoords}
                onChange={(e) => setApproxCoords(e.target.value)}
                placeholder="e.g., 12.97, 77.59"
                aria-invalid={Boolean(formErrors.approxCoords)}
                aria-describedby={formErrors.approxCoords ? 'wwer-coords-err' : undefined}
              />
              {formErrors.approxCoords && (
                <p id="wwer-coords-err" className="wwer-error-text" role="alert">
                  {formErrors.approxCoords}
                </p>
              )}
            </div>
          </div>

          <div className="wwer-field wwer-field--full">
            <label htmlFor="wwer-log-notes">Factual observation notes (auto-redacted)</label>
            <textarea
              id="wwer-log-notes"
              rows={3}
              value={observationNotes}
              onChange={(e) => setObservationNotes(e.target.value)}
              placeholder="Describe visible facts, map comparison dates, and uncertainties. Avoid naming private persons."
            />
          </div>

          <div className="wwer-inline-actions">
            <button type="submit" className="wwer-btn wwer-btn--primary">
              Save local note
            </button>
            <button
              type="button"
              className="wwer-btn"
              onClick={() => onLoadSamples(ILLUSTRATIVE_SAMPLES)}
            >
              Load illustrative demo entries
            </button>
            {entries.length > 0 && (
              <>
                <button
                  type="button"
                  className="wwer-btn"
                  onClick={() =>
                    downloadTextFile(
                      'wetland-waterbody-notes.json',
                      exportEntriesAsJson(entries),
                      'application/json',
                    )
                  }
                >
                  Export JSON
                </button>
                <button
                  type="button"
                  className="wwer-btn"
                  onClick={() =>
                    downloadTextFile(
                      'wetland-waterbody-notes.csv',
                      exportEntriesAsCsv(entries),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  className="wwer-btn"
                  onClick={() =>
                    downloadTextFile(
                      'wetland-waterbody-drafts.txt',
                      exportEntriesAsText(entries, referenceDate),
                      'text/plain;charset=utf-8',
                    )
                  }
                >
                  Export TXT drafts
                </button>
                <button type="button" className="wwer-btn wwer-btn--danger" onClick={onClearAll}>
                  Clear local data
                </button>
              </>
            )}
          </div>
        </form>
      </section>

      {entries.length > 0 && (
        <section className="wwer-card" aria-label="Filter saved entries">
          <div className="wwer-form-grid">
            <div className="wwer-field">
              <label htmlFor="wwer-filter-query">Search saved notes</label>
              <input
                id="wwer-filter-query"
                type="search"
                value={filterQuery}
                onChange={(e) => setFilterQuery(e.target.value)}
                placeholder="Search reference, waterbody, or note"
              />
            </div>
            <div className="wwer-field">
              <label htmlFor="wwer-filter-state">Filter by state</label>
              <select
                id="wwer-filter-state"
                value={filterState}
                onChange={(e) => setFilterState(e.target.value)}
              >
                <option value="all">All states</option>
                {STATE_PROFILES.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="wwer-field">
              <label htmlFor="wwer-filter-stage">Filter by stage</label>
              <select
                id="wwer-filter-stage"
                value={filterStage}
                onChange={(e) => setFilterStage(e.target.value)}
              >
                <option value="all">All stages</option>
                {REPORT_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {REPORT_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>
      )}

      {visibleEntries.length === 0 ? (
        <EmptyState
          title={entries.length === 0 ? 'No local follow-up notes yet' : 'No saved notes match filters'}
          message={
            entries.length === 0
              ? 'Save your first privacy-safe observation above or load synthetic illustrative demo entries to preview the workflow.'
              : 'Clear your search or stage filter to see all saved notes.'
          }
          provenanceNote="Local browser storage only — zero automatic transmission."
        />
      ) : (
        <div className="wwer-entry-list">
          {visibleEntries.map((entry) => {
            const overdue = isFollowUpOverdue(entry, referenceDate);
            return (
              <article key={entry.id} className="wwer-card wwer-entry-card">
                <div className="wwer-source-card__header">
                  <div>
                    <span className="wwer-pill">
                      {entry.maskedRef} · {entry.stateCode}
                    </span>{' '}
                    {entry.isIllustrativeSample && (
                      <span className="wwer-status-badge wwer-status-badge--aging">
                        Illustrative sample
                      </span>
                    )}{' '}
                    {overdue && (
                      <span className="wwer-status-badge wwer-status-badge--expired">
                        Reminder past due
                      </span>
                    )}
                    <h3 className="wwer-source-card__title">{entry.waterbodyLabel}</h3>
                  </div>
                  <span className="wwer-status-badge wwer-status-badge--missing">
                    Not officially confirmed
                  </span>
                </div>

                <dl className="wwer-meta-grid">
                  <div>
                    <dt>Observed date</dt>
                    <dd>{entry.observedDate}</dd>
                  </div>
                  <div>
                    <dt>Notification status</dt>
                    <dd>{NOTIFICATION_LABELS[entry.notificationStatus]}</dd>
                  </div>
                  <div>
                    <dt>Map certainty</dt>
                    <dd>{MAP_CERTAINTY_LABELS[entry.mapCertainty]}</dd>
                  </div>
                  <div>
                    <dt>Approx. coords</dt>
                    <dd>{entry.approxCoords || 'Omitted'}</dd>
                  </div>
                </dl>

                {entry.observationNotes && <p>{entry.observationNotes}</p>}

                <div className="wwer-inline-actions">
                  <label className="wwer-inline-select">
                    <span className="wwer-small">Stage:</span>
                    <select
                      value={entry.stageId}
                      aria-label={`Update workflow stage for ${entry.maskedRef}`}
                      onChange={(e) => onUpdateStage(entry.id, e.target.value)}
                    >
                      {REPORT_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {REPORT_STAGE_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    className="wwer-btn"
                    onClick={() => setDraftEntryId(entry.id === draftEntryId ? null : entry.id)}
                  >
                    {entry.id === draftEntryId ? 'Hide redacted draft' : 'Preview redacted draft'}
                  </button>
                  <button
                    type="button"
                    className="wwer-btn wwer-btn--danger"
                    onClick={() => {
                      if (draftEntryId === entry.id) setDraftEntryId(null);
                      onDeleteEntry(entry.id);
                    }}
                  >
                    Remove note
                  </button>
                </div>

                {entry.id === draftEntryId && (
                  <pre className="wwer-draft-preview" aria-label="Redacted draft summary">
                    {draftText}
                  </pre>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ProcedureAndGlossaryPanel() {
  return (
    <div className="wwer-panel-stack">
      <section className="wwer-card" aria-labelledby="wwer-steps-heading">
        <h2 id="wwer-steps-heading" className="wwer-section-title">
          Step-by-Step Official Reporting Procedure
        </h2>
        <ol className="wwer-stage-grid">
          {PROCESS_STAGES.map((st) => (
            <li key={st.step} className="wwer-stage-card">
              <span className="wwer-pill">Step {st.step}</span>
              <h3>{st.title}</h3>
              <p>{st.summary}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="wwer-card" aria-labelledby="wwer-escalation-heading">
        <h2 id="wwer-escalation-heading" className="wwer-section-title">
          Escalation Ladder
        </h2>
        <div className="wwer-card-grid">
          {ESCALATION_LADDER.map((tier) => (
            <article key={tier.level} className="wwer-source-card">
              <h3 className="wwer-source-card__title">{tier.level}</h3>
              <p>
                <strong>Bodies:</strong> {tier.bodies}
              </p>
              <p>
                <strong>When to use:</strong> {tier.whenToUse}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="wwer-card" aria-labelledby="wwer-glossary-heading">
        <h2 id="wwer-glossary-heading" className="wwer-section-title">
          Plain-Language Glossary
        </h2>
        <dl className="wwer-glossary">
          {GLOSSARY_TERMS.map((item) => (
            <div key={item.term} className="wwer-glossary__item">
              <dt>{item.term}</dt>
              <dd>{item.plainMeaning}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="wwer-card" aria-labelledby="wwer-related-heading">
        <h2 id="wwer-related-heading" className="wwer-section-title">
          Companion Guides & Source Update Process
        </h2>
        <ul className="wwer-related-list">
          {RELATED_INTERNAL_LINKS.map((link) => (
            <li key={link.to}>
              <Link to={link.to}>{link.label}</Link> — <span className="wwer-muted">{link.note}</span>
            </li>
          ))}
        </ul>
        <p className="wwer-update-note">
          <strong>Update process ({CATALOG_METADATA.ruleVersion}):</strong>{' '}
          {CATALOG_METADATA.updateProcess}
        </p>
      </section>
    </div>
  );
}
