/**
 * Accessible, modular UI panels for the Fisheries Beneficiary Scheme Application
 * and Pond Lease Notice Navigator (#6451).
 *
 * Security & privacy invariants:
 * - Zero dangerouslySetInnerHTML or raw HTML insertion.
 * - All external links are strictly HTTPS and suppressed when unavailable.
 * - All user-entered text passes through redactFisheriesText / maskReferenceId.
 */

import { useMemo, useState } from 'react';
import { EmptyState, ErrorState } from '../../components/common/AsyncStatePanel.jsx';
import {
  APPLICATION_STAGES,
  BENEFICIARY_TYPE_LABELS,
  BENEFICIARY_TYPES,
  CASE_RECORD_STATUS_LABELS,
  DEPARTMENT_TRACK_LABELS,
  DEPARTMENT_TRACKS,
  LEASE_NOTICE_STATUS_LABELS,
  LEASE_NOTICE_STATUSES,
  LOCALITY_TIER_LABELS,
  LOCALITY_TIERS,
  SCHEME_CATEGORY_LABELS,
  SCHEME_CATEGORIES,
  SERVICE_VARIATION_LABELS,
  SOURCE_DATA_STATUSES,
  WATERBODY_TYPE_LABELS,
  WATERBODY_TYPES,
  validateDraftCaseInput,
} from './schema.js';
import {
  APPEAL_PATHWAYS,
  APPLICATION_STAGE_DETAILS,
  FISHERIES_SCHEMES,
  OFFICIAL_SOURCES,
  SAMPLE_LEASE_NOTICES,
  STATE_PROFILES,
} from './catalog.js';
import {
  appendCaseTimelineEvent,
  buildDistrictChecklist,
  computeCaseStageProgress,
  computeChecklistProgress,
  createDraftCase,
  evaluateNoticeTimeline,
  evaluateSourceFreshness,
  exportCaseAsJson,
  exportCaseAsText,
  exportCasesAsCsv,
  filterLeaseNotices,
  filterSchemes,
  getSourcesByIds,
} from './engine.js';
import { detectSensitiveInput } from './privacy.js';

function statusBadgeClass(status) {
  if (status === SOURCE_DATA_STATUSES.ACTIVE) return 'fsln-badge fsln-badge--active';
  if (status === SOURCE_DATA_STATUSES.STALE || status === SOURCE_DATA_STATUSES.INCOMPLETE) {
    return 'fsln-badge fsln-badge--stale';
  }
  if (status === SOURCE_DATA_STATUSES.UNAVAILABLE || status === SOURCE_DATA_STATUSES.CONFLICTING) {
    return 'fsln-badge fsln-badge--unavailable';
  }
  return 'fsln-badge';
}

function SourceLinksList({ sourceIds, referenceDate }) {
  const sources = getSourcesByIds(sourceIds, OFFICIAL_SOURCES);
  if (sources.length === 0) {
    return <p className="fsln-field-hint">No official source link attached yet. Verify with District Fisheries Office.</p>;
  }
  return (
    <ul className="fsln-source-list" aria-label="Official source references">
      {sources.map((src) => {
        const freshness = evaluateSourceFreshness(src, referenceDate);
        return (
          <li key={src.id} className="fsln-source-item">
            <div className="fsln-badge-row">
              <span className={statusBadgeClass(freshness.status)}>{freshness.badge}</span>
              <span>
                <strong>{src.title}</strong> ({src.jurisdiction})
              </span>
            </div>
            <div>
              <span>Authority: {src.authority}</span>
              {' · '}
              <span>
                Last verified:{' '}
                <strong>{src.lastVerifiedDate ? src.lastVerifiedDate : 'Missing date'}</strong>
              </span>
              {freshness.daysSinceVerified !== null && (
                <span> ({freshness.daysSinceVerified}d ago)</span>
              )}
            </div>
            {freshness.clickable ? (
              <div>
                <a href={freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                  {freshness.safeUrl}
                </a>
              </div>
            ) : (
              <div className="fsln-field-error" role="status">
                Link suppressed (unavailable or invalid HTTPS URL).
              </div>
            )}
            {freshness.warning && (
              <div className="fsln-field-hint">
                <strong>Note:</strong> {freshness.warning}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function AuthorityContextPanel({
  context,
  onChangeContext,
  workflow,
  referenceDate,
}) {
  return (
    <section className="fsln-context-panel" aria-labelledby="fsln-context-heading">
      <h2 id="fsln-context-heading">1. Identify Your Jurisdiction, Department &amp; Service Track</h2>
      <div className="fsln-grid-form">
        <div className="fsln-field">
          <label htmlFor="fsln-state">State / Union Territory</label>
          <select
            id="fsln-state"
            value={context.stateId}
            onChange={(e) => onChangeContext({ stateId: e.target.value })}
          >
            {STATE_PROFILES.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-locality">District / Locality Tier</label>
          <select
            id="fsln-locality"
            value={context.localityTier}
            onChange={(e) => onChangeContext({ localityTier: e.target.value })}
          >
            {Object.entries(LOCALITY_TIER_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-department">Department Track</label>
          <select
            id="fsln-department"
            value={context.departmentTrack}
            onChange={(e) => onChangeContext({ departmentTrack: e.target.value })}
          >
            {Object.entries(DEPARTMENT_TRACK_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-service">Service Variation</label>
          <select
            id="fsln-service"
            value={context.serviceVariation}
            onChange={(e) => onChangeContext({ serviceVariation: e.target.value })}
          >
            {Object.entries(SERVICE_VARIATION_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-beneficiary">Beneficiary Category</label>
          <select
            id="fsln-beneficiary"
            value={context.beneficiaryType}
            onChange={(e) => onChangeContext({ beneficiaryType: e.target.value })}
          >
            {Object.entries(BENEFICIARY_TYPE_LABELS)
              .filter(([val]) => val !== BENEFICIARY_TYPES.ALL)
              .map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-waterbody">Waterbody Type</label>
          <select
            id="fsln-waterbody"
            value={context.waterbodyType}
            onChange={(e) => onChangeContext({ waterbodyType: e.target.value })}
          >
            {Object.entries(WATERBODY_TYPE_LABELS)
              .filter(([val]) => val !== WATERBODY_TYPES.ALL)
              .map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="fsln-authority-summary" aria-live="polite">
        <div>
          <strong>Lead Department:</strong> {workflow.stateProfile.departmentName}
        </div>
        <div>
          <strong>District Contact Desk:</strong> {workflow.stateProfile.districtOfficeTitle}
        </div>
        <div>
          <strong>Pond Custody Rule (verify locally):</strong> {workflow.stateProfile.pondCustodianRule}
        </div>
        <div>
          <strong>Priority / Reservation Check:</strong> {workflow.stateProfile.priorityNote}
        </div>
        <div>
          <strong>Appeal Authority:</strong> {workflow.stateProfile.appealAuthority}
        </div>
        <div>
          <strong>Reference Date for Freshness Checks:</strong> {referenceDate}
        </div>
      </div>

      {workflow.cautions.length > 0 && (
        <div className="fsln-callout" role="note" aria-label="Jurisdiction and source cautions">
          <strong>Important Cautions for This Selection:</strong>
          <ul className="fsln-doc-list">
            {workflow.cautions.map((caution, idx) => (
              <li key={idx}>{caution}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function SchemesPanel({ context, referenceDate, onStartDraftFromScheme }) {
  const [category, setCategory] = useState(SCHEME_CATEGORIES.ALL);
  const [beneficiaryFilter, setBeneficiaryFilter] = useState(BENEFICIARY_TYPES.ALL);
  const [query, setQuery] = useState('');

  const schemes = useMemo(
    () =>
      filterSchemes(FISHERIES_SCHEMES, {
        category,
        beneficiaryType: beneficiaryFilter,
        query,
      }),
    [category, beneficiaryFilter, query],
  );

  const resetFilters = () => {
    setCategory(SCHEME_CATEGORIES.ALL);
    setBeneficiaryFilter(BENEFICIARY_TYPES.ALL);
    setQuery('');
  };

  return (
    <div>
      <h2>Fisheries Beneficiary Schemes &amp; Indicative Rules</h2>
      <p className="fsln-panel-lead">
        Plain-language guides to major central and state-aligned fisheries schemes. Eligibility notes are{' '}
        <strong>informational only</strong> — final eligibility and subsidy amounts are decided solely by the
        sanctioning government authority.
      </p>

      <div className="fsln-filters">
        <div className="fsln-field">
          <label htmlFor="fsln-sch-category">Scheme Category</label>
          <select id="fsln-sch-category" value={category} onChange={(e) => setCategory(e.target.value)}>
            {Object.entries(SCHEME_CATEGORY_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-sch-beneficiary">Filter by Beneficiary</label>
          <select
            id="fsln-sch-beneficiary"
            value={beneficiaryFilter}
            onChange={(e) => setBeneficiaryFilter(e.target.value)}
          >
            {Object.entries(BENEFICIARY_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-sch-search">Search Schemes</label>
          <input
            id="fsln-sch-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., pond, seed, KCC, SHG, NFDP"
          />
        </div>

        <div className="fsln-field" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="fsln-btn" onClick={resetFilters}>
            Reset Scheme Filters
          </button>
        </div>
      </div>

      {schemes.length === 0 ? (
        <EmptyState
          title="No matching fisheries schemes"
          message="No schemes matched your current category, beneficiary, or search keyword filters."
          actionLabel="Clear Filters"
          onAction={resetFilters}
          provenanceNote="Official portals remain available in the Official Sources tab."
        />
      ) : (
        <div className="fsln-card-grid">
          {schemes.map((scheme) => (
            <article key={scheme.id} className="fsln-card">
              <div className="fsln-badge-row">
                <span className="fsln-badge fsln-badge--info">{scheme.code}</span>
                <span className="fsln-badge">Verified: {scheme.lastVerifiedDate}</span>
              </div>
              <h3>{scheme.title}</h3>
              <p>{scheme.plainSummary}</p>
              <div className="fsln-callout fsln-callout--info">
                <strong>Not an eligibility verdict:</strong> {scheme.indicativeEligibilityNote}
              </div>
              <div>
                <strong>Typical Document Checklist:</strong>
                <ul className="fsln-doc-list">
                  {scheme.typicalDocuments.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              </div>
              <p className="fsln-field-hint">
                <strong>Official Submission Route:</strong> {scheme.submissionMode}
              </p>
              <SourceLinksList sourceIds={scheme.sourceIds} referenceDate={referenceDate} />
              <div className="fsln-btn-row">
                <button
                  type="button"
                  className="fsln-btn fsln-btn--primary"
                  onClick={() => onStartDraftFromScheme(scheme, context)}
                >
                  Prepare Local Draft Checklist
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export function LeaseNoticesPanel({ context, referenceDate, onTrackNoticeDraft }) {
  const [stateFilter, setStateFilter] = useState('all');
  const [waterbodyFilter, setWaterbodyFilter] = useState(WATERBODY_TYPES.ALL);
  const [statusFilter, setStatusFilter] = useState(LEASE_NOTICE_STATUSES.ALL);
  const [query, setQuery] = useState('');

  const notices = useMemo(
    () =>
      filterLeaseNotices(SAMPLE_LEASE_NOTICES, {
        stateId: stateFilter,
        waterbodyType: waterbodyFilter,
        status: statusFilter,
        query,
      }),
    [stateFilter, waterbodyFilter, statusFilter, query],
  );

  const resetFilters = () => {
    setStateFilter('all');
    setWaterbodyFilter(WATERBODY_TYPES.ALL);
    setStatusFilter(LEASE_NOTICE_STATUSES.ALL);
    setQuery('');
  };

  return (
    <div>
      <h2>Pond &amp; Waterbody Lease Notices (Illustrative Samples)</h2>
      <div className="fsln-callout" role="note">
        <strong>Synthetic Training Data Notice:</strong> All lease notice records below are{' '}
        <strong>illustrative, non-PII examples</strong> showing how to read notice statuses, deadlines,
        custody checks, and official links. They are <strong>not live tenders</strong>. Always verify
        live notices on the issuing office&apos;s official `.gov.in` portal or signed notice board.
      </div>

      <div className="fsln-filters" style={{ marginTop: '1rem' }}>
        <div className="fsln-field">
          <label htmlFor="fsln-notice-state">Filter by State</label>
          <select id="fsln-notice-state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
            <option value="all">All States</option>
            {STATE_PROFILES.filter((s) => s.id !== 'other_state_ut').map((st) => (
              <option key={st.id} value={st.id}>
                {st.name}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-notice-waterbody">Waterbody Type</label>
          <select
            id="fsln-notice-waterbody"
            value={waterbodyFilter}
            onChange={(e) => setWaterbodyFilter(e.target.value)}
          >
            {Object.entries(WATERBODY_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-notice-status">Notice Status</label>
          <select
            id="fsln-notice-status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {Object.entries(LEASE_NOTICE_STATUS_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="fsln-field">
          <label htmlFor="fsln-notice-search">Search Notices</label>
          <input
            id="fsln-notice-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., reservoir, beel, SHG"
          />
        </div>
      </div>

      <div className="fsln-btn-row" style={{ marginBottom: '1rem' }}>
        <button type="button" className="fsln-btn" onClick={resetFilters}>
          Reset Notice Filters
        </button>
      </div>

      {notices.length === 0 ? (
        <EmptyState
          title="No illustrative lease notices match"
          message="Try clearing filters to view all illustrative pond and waterbody lease notice examples."
          actionLabel="Reset Notice Filters"
          onAction={resetFilters}
        />
      ) : (
        <div className="fsln-card-grid">
          {notices.map((notice) => {
            const timeline = evaluateNoticeTimeline(notice, referenceDate);
            const stateObj = STATE_PROFILES.find((s) => s.id === notice.stateId);
            const timelineClass =
              timeline.urgency === 'closed'
                ? 'fsln-badge fsln-badge--closed'
                : timeline.urgency === 'urgent'
                  ? 'fsln-badge fsln-badge--urgent'
                  : 'fsln-badge fsln-badge--active';
            return (
              <article key={notice.id} className="fsln-card">
                <div className="fsln-badge-row">
                  <span className="fsln-badge fsln-badge--info">[ILLUSTRATIVE]</span>
                  <span className="fsln-badge">{notice.noticeRef}</span>
                  <span className={timelineClass}>{timeline.label}</span>
                  {!notice.custodyVerified && (
                    <span className="fsln-badge fsln-badge--unavailable">[VERIFY CUSTODY]</span>
                  )}
                </div>
                <h3>{notice.title}</h3>
                <p>
                  <strong>State:</strong> {stateObj ? stateObj.name : notice.stateId} ·{' '}
                  <strong>District:</strong> {notice.districtLabel}
                </p>
                <p>
                  <strong>Waterbody:</strong> {WATERBODY_TYPE_LABELS[notice.waterbodyType]} ·{' '}
                  <strong>Area:</strong> {notice.areaHectares} ha · <strong>Tenure:</strong>{' '}
                  {notice.tenureYears} yrs
                </p>
                <p>
                  <strong>Authority:</strong> {notice.issuingAuthority}
                </p>
                <p>
                  <strong>Status:</strong> {LEASE_NOTICE_STATUS_LABELS[notice.status]} ·{' '}
                  <strong>Published:</strong> {notice.publishedDate} · <strong>Closes:</strong>{' '}
                  {notice.closingDate}
                </p>
                <p>{notice.priorityNote}</p>
                <div className="fsln-callout fsln-callout--ok">
                  <strong>Deposit Safety:</strong> {notice.depositRuleNote}
                </div>
                <SourceLinksList sourceIds={notice.sourceIds} referenceDate={referenceDate} />
                <div className="fsln-btn-row">
                  <button
                    type="button"
                    className="fsln-btn fsln-btn--primary"
                    onClick={() => onTrackNoticeDraft(notice, context)}
                  >
                    Copy to Local Practice Draft
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ChecklistStagesPanel({
  context,
  checklistStatus,
  onToggleChecklist,
  currentStage,
  onSelectStage,
}) {
  const items = useMemo(
    () =>
      buildDistrictChecklist({
        serviceVariation: context.serviceVariation,
        beneficiaryType: context.beneficiaryType,
        localityTier: context.localityTier,
        waterbodyType: context.waterbodyType,
      }),
    [context],
  );

  const progress = computeChecklistProgress(items, checklistStatus);
  const stageProgress = computeCaseStageProgress(currentStage);

  return (
    <div>
      <h2>District-Specific Checklist &amp; Application Stages</h2>
      <p className="fsln-panel-lead">
        Tailored for <strong>{SERVICE_VARIATION_LABELS[context.serviceVariation]}</strong>,{' '}
        <strong>{BENEFICIARY_TYPE_LABELS[context.beneficiaryType]}</strong>, and{' '}
        <strong>{LOCALITY_TIER_LABELS[context.localityTier]}</strong>.
      </p>

      <div aria-live="polite">
        <strong>
          Document Readiness: {progress.completed} of {progress.total} checks marked ({progress.percent}%)
        </strong>
      </div>
      <div
        className="fsln-progress"
        role="progressbar"
        aria-label="Document readiness progress"
        aria-valuenow={progress.percent}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="fsln-progress-bar" style={{ width: `${progress.percent}%` }} />
      </div>

      <ul className="fsln-checklist">
        {items.map((item) => {
          const checked = Boolean(checklistStatus[item.id]);
          const checkboxId = `fsln-chk-${item.id}`;
          return (
            <li key={item.id} className="fsln-checklist-item">
              <input
                id={checkboxId}
                type="checkbox"
                checked={checked}
                onChange={() => onToggleChecklist(item.id)}
              />
              <div>
                <label htmlFor={checkboxId} style={{ fontWeight: 700, cursor: 'pointer' }}>
                  {item.label}
                </label>
                <div className="fsln-badge-row" style={{ marginTop: '0.25rem' }}>
                  <span className="fsln-badge">{item.category}</span>
                  <span className="fsln-badge fsln-badge--info">{item.mandatoryHint}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <h3 style={{ marginTop: '1.5rem' }}>
        Application Lifecycle (Step {stageProgress.stepNumber} of {stageProgress.totalSteps})
      </h3>
      <p className="fsln-field-hint" style={{ marginBottom: '0.75rem' }}>
        Select a stage below to preview what to verify before moving forward. Actual submissions happen ONLY on official government portals or counters.
      </p>

      <ol className="fsln-stage-list">
        {APPLICATION_STAGE_DETAILS.map((stage) => {
          const isCurrent = stage.id === currentStage;
          return (
            <li
              key={stage.id}
              className={`fsln-stage-item${isCurrent ? ' fsln-stage-item--current' : ''}`}
            >
              <div className="fsln-badge-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <span className="fsln-badge fsln-badge--info">Stage {stage.stepNumber}</span>{' '}
                  <strong>{stage.title}</strong>
                  {isCurrent && (
                    <>
                      {' '}
                      <span className="fsln-badge fsln-badge--active">[SELECTED]</span>
                    </>
                  )}
                </div>
                <button
                  type="button"
                  className="fsln-btn"
                  aria-pressed={isCurrent}
                  onClick={() => onSelectStage(stage.id)}
                >
                  {isCurrent ? 'Current Stage' : 'Focus Stage'}
                </button>
              </div>
              <p style={{ marginTop: '0.45rem' }}>{stage.plainSummary}</p>
              <p className="fsln-field-hint">
                <strong>Verify before moving on:</strong> {stage.verifyBeforeMoving}
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AppealPathwaysPanel({ workflow, referenceDate }) {
  return (
    <div>
      <h2>Correction, Objection &amp; Appeal Pathways</h2>
      <p className="fsln-panel-lead">
        Transparent 4-tier ladder when facing a clerical mismatch, missing document query, contested pond
        lease allotment, custody dispute, or delayed refund. Always confirm statutory deadlines printed on
        your written order or state citizen charter.
      </p>

      <div className="fsln-callout fsln-callout--info" style={{ marginBottom: '1rem' }}>
        <strong>State-Specific Escalation Check ({workflow.stateProfile.name}):</strong>{' '}
        {workflow.stateProfile.appealAuthority}. {workflow.stateProfile.grievancePortalNote}
      </div>

      <div className="fsln-card-grid">
        {APPEAL_PATHWAYS.map((tier) => (
          <article key={tier.tier} className="fsln-card">
            <div className="fsln-badge-row">
              <span className="fsln-badge fsln-badge--info">Tier {tier.tier}</span>
            </div>
            <h3>{tier.title}</h3>
            <p>
              <strong>When to use:</strong> {tier.whenToUse}
            </p>
            <p>
              <strong>Recommended step:</strong> {tier.typicalAction}
            </p>
            <div>
              <strong>Helpful records to attach (keep copies):</strong>
              <ul className="fsln-doc-list">
                {tier.documentHints.map((hint) => (
                  <li key={hint}>{hint}</li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>

      <h3 style={{ marginTop: '1.5rem' }}>Central Grievance &amp; Statutory Reference Links</h3>
      <SourceLinksList
        sourceIds={['src-cpgrams', 'src-indiacode', 'src-services-india', 'src-igod']}
        referenceDate={referenceDate}
      />
    </div>
  );
}

export function SourcesAuditPanel({ referenceDate, sourceHealth }) {
  const [statusFilter, setStatusFilter] = useState('all');

  const rows = useMemo(() => {
    return OFFICIAL_SOURCES.map((src) => ({
      ...src,
      freshness: evaluateSourceFreshness(src, referenceDate),
    })).filter((item) => statusFilter === 'all' || item.freshness.status === statusFilter);
  }, [referenceDate, statusFilter]);

  return (
    <div>
      <h2>Official Sources &amp; Verification Audit</h2>
      <p className="fsln-panel-lead">
        Every time-sensitive rule, portal, and contact reference in this guide carries a jurisdiction,
        authority, rule version, and last-verified date (reference date: <strong>{referenceDate}</strong>;
        stale threshold: <strong>180 days</strong>). Sources needing attention:{' '}
        <strong>{sourceHealth.needsAttention}</strong> of <strong>{sourceHealth.total}</strong>.
      </p>

      <div className="fsln-filters">
        <div className="fsln-field">
          <label htmlFor="fsln-src-filter">Filter by Source Health</label>
          <select id="fsln-src-filter" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Sources ({sourceHealth.total})</option>
            <option value={SOURCE_DATA_STATUSES.ACTIVE}>Verified Active ({sourceHealth.active})</option>
            <option value={SOURCE_DATA_STATUSES.STALE}>Stale &gt;180 Days ({sourceHealth.stale})</option>
            <option value={SOURCE_DATA_STATUSES.CONFLICTING}>Conflicting Custody ({sourceHealth.conflicting})</option>
            <option value={SOURCE_DATA_STATUSES.UNAVAILABLE}>Unavailable ({sourceHealth.unavailable})</option>
            <option value={SOURCE_DATA_STATUSES.INCOMPLETE}>Missing Date ({sourceHealth.incomplete})</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No sources in this health status"
          message="Select All Sources to view the complete dated official source register."
          actionLabel="Show All Sources"
          onAction={() => setStatusFilter('all')}
        />
      ) : (
        <div className="fsln-table-wrap">
          <table className="fsln-table">
            <thead>
              <tr>
                <th scope="col">Status</th>
                <th scope="col">Source &amp; Authority</th>
                <th scope="col">Jurisdiction</th>
                <th scope="col">Last Verified</th>
                <th scope="col">URL / Fallback Guidance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td>
                    <span className={statusBadgeClass(row.freshness.status)}>
                      {row.freshness.badge}
                    </span>
                  </td>
                  <td>
                    <strong>{row.title}</strong>
                    <div className="fsln-field-hint">{row.authority}</div>
                    <div className="fsln-field-hint">Version: {row.ruleVersion}</div>
                  </td>
                  <td>{row.jurisdiction}</td>
                  <td>
                    {row.lastVerifiedDate || 'Missing'}
                    {row.freshness.daysSinceVerified !== null && (
                      <div className="fsln-field-hint">{row.freshness.daysSinceVerified} days ago</div>
                    )}
                  </td>
                  <td>
                    {row.freshness.clickable ? (
                      <a href={row.freshness.safeUrl} target="_blank" rel="noopener noreferrer">
                        {row.freshness.safeUrl}
                      </a>
                    ) : (
                      <span className="fsln-field-error">Unavailable — link disabled</span>
                    )}
                    {row.freshness.warning && (
                      <div className="fsln-field-hint">{row.freshness.warning}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function triggerDownload(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export function LocalDraftsPanel({
  cases,
  context,
  referenceDate,
  storageWarning,
  onSaveCase,
  onDeleteCase,
  onResetSamples,
  onAnnounce,
}) {
  const [formState, setFormState] = useState(() => ({
    title: '',
    districtLabel: '',
    maskedRef: '',
    areaHectares: '',
    leaseYears: '',
    targetDeadline: '',
    notes: '',
  }));
  const [formErrors, setFormErrors] = useState({});
  const [eventNoteDrafts, setEventNoteDrafts] = useState({});
  const [exportPreview, setExportPreview] = useState('');

  const sensitiveDetected =
    detectSensitiveInput(formState.notes) ||
    detectSensitiveInput(formState.title) ||
    detectSensitiveInput(formState.districtLabel);

  const handleCreateDraft = (event) => {
    event.preventDefault();
    const validation = validateDraftCaseInput(
      {
        ...formState,
        stateId: context.stateId,
        localityTier: context.localityTier,
        departmentTrack: context.departmentTrack,
        serviceVariation: context.serviceVariation,
        beneficiaryType: context.beneficiaryType,
        waterbodyType: context.waterbodyType,
      },
      STATE_PROFILES.map((s) => s.id),
    );
    if (!validation.valid) {
      setFormErrors(validation.errors);
      onAnnounce('Please fix the highlighted validation errors before saving your local draft.');
      return;
    }
    setFormErrors({});
    const created = createDraftCase(
      {
        ...formState,
        stateId: context.stateId,
        localityTier: context.localityTier,
        departmentTrack: context.departmentTrack,
        serviceVariation: context.serviceVariation,
        beneficiaryType: context.beneficiaryType,
        waterbodyType: context.waterbodyType,
        areaHectares: validation.normalizedAreaHectares,
        leaseYears: validation.normalizedLeaseYears,
      },
      referenceDate,
    );
    onSaveCase(created);
    setFormState({
      title: '',
      districtLabel: '',
      maskedRef: '',
      areaHectares: '',
      leaseYears: '',
      targetDeadline: '',
      notes: '',
    });
    onAnnounce('Saved privacy-redacted local practice draft inside your browser.');
  };

  const handleAddEvent = (record) => {
    const note = eventNoteDrafts[record.id] || '';
    if (!note.trim()) return;
    const updated = appendCaseTimelineEvent(
      record,
      { date: referenceDate, stage: record.currentStage, note },
      referenceDate,
    );
    onSaveCase(updated);
    setEventNoteDrafts((prev) => ({ ...prev, [record.id]: '' }));
    onAnnounce('Added chronology note to local draft.');
  };

  return (
    <div>
      <h2>My Local Practice Drafts &amp; Masked Exports</h2>
      <p className="fsln-panel-lead">
        Drafts stay strictly in this browser (<code>localStorage</code>) and are never sent to any server
        or government portal. Phone numbers, emails, Aadhaar, PAN, IFSC, UPI, OTPs, bank accounts, and
        labeled reference IDs are automatically redacted or masked before saving and exporting.
      </p>

      {storageWarning && (
        <ErrorState
          compact
          title="Local storage notice"
          message={storageWarning}
          errorCode="LOCAL_STORAGE"
        />
      )}

      <form
        onSubmit={handleCreateDraft}
        className="fsln-context-panel"
        aria-labelledby="fsln-draft-form-heading"
        noValidate
      >
        <h3 id="fsln-draft-form-heading" style={{ marginTop: 0 }}>
          Add Local Practice Draft (Using Context Above)
        </h3>
        {sensitiveDetected && (
          <div className="fsln-callout fsln-callout--bad" role="alert">
            <strong>Privacy protection triggered:</strong> Sensitive data pattern detected (such as phone,
            email, Aadhaar, PAN, IFSC, UPI, OTP, bank account, or reference ID). It will be automatically
            redacted before saving locally.
          </div>
        )}

        <div className="fsln-grid-form" style={{ marginTop: '0.75rem' }}>
          <div className="fsln-field">
            <label htmlFor="fsln-draft-title">Draft Title (no personal names) *</label>
            <input
              id="fsln-draft-title"
              type="text"
              value={formState.title}
              aria-invalid={Boolean(formErrors.title)}
              aria-describedby={formErrors.title ? 'fsln-err-title' : undefined}
              onChange={(e) => setFormState((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="e.g., Block pond lease notice checklist"
            />
            {formErrors.title && (
              <p id="fsln-err-title" className="fsln-field-error" role="alert">
                {formErrors.title}
              </p>
            )}
          </div>

          <div className="fsln-field">
            <label htmlFor="fsln-draft-district">District / Block Label</label>
            <input
              id="fsln-draft-district"
              type="text"
              value={formState.districtLabel}
              onChange={(e) => setFormState((prev) => ({ ...prev, districtLabel: e.target.value }))}
              placeholder="e.g., Sample North Block"
            />
          </div>

          <div className="fsln-field">
            <label htmlFor="fsln-draft-ref">Notice / App Reference (auto-masked)</label>
            <input
              id="fsln-draft-ref"
              type="text"
              value={formState.maskedRef}
              onChange={(e) => setFormState((prev) => ({ ...prev, maskedRef: e.target.value }))}
              placeholder="Stored as [MASKED_REF:**XX]"
            />
          </div>

          <div className="fsln-field">
            <label htmlFor="fsln-draft-area">Waterbody Area (hectares)</label>
            <input
              id="fsln-draft-area"
              type="number"
              step="0.01"
              value={formState.areaHectares}
              aria-invalid={Boolean(formErrors.areaHectares)}
              aria-describedby={formErrors.areaHectares ? 'fsln-err-area' : undefined}
              onChange={(e) => setFormState((prev) => ({ ...prev, areaHectares: e.target.value }))}
              placeholder="e.g., 1.5"
            />
            {formErrors.areaHectares && (
              <p id="fsln-err-area" className="fsln-field-error" role="alert">
                {formErrors.areaHectares}
              </p>
            )}
          </div>

          <div className="fsln-field">
            <label htmlFor="fsln-draft-tenure">Lease Tenure (years)</label>
            <input
              id="fsln-draft-tenure"
              type="number"
              step="1"
              value={formState.leaseYears}
              aria-invalid={Boolean(formErrors.leaseYears)}
              aria-describedby={formErrors.leaseYears ? 'fsln-err-tenure' : undefined}
              onChange={(e) => setFormState((prev) => ({ ...prev, leaseYears: e.target.value }))}
              placeholder="1 to 30"
            />
            {formErrors.leaseYears && (
              <p id="fsln-err-tenure" className="fsln-field-error" role="alert">
                {formErrors.leaseYears}
              </p>
            )}
          </div>

          <div className="fsln-field">
            <label htmlFor="fsln-draft-deadline">Target Deadline (YYYY-MM-DD)</label>
            <input
              id="fsln-draft-deadline"
              type="date"
              value={formState.targetDeadline}
              aria-invalid={Boolean(formErrors.targetDeadline)}
              aria-describedby={formErrors.targetDeadline ? 'fsln-err-deadline' : undefined}
              onChange={(e) => setFormState((prev) => ({ ...prev, targetDeadline: e.target.value }))}
            />
            {formErrors.targetDeadline && (
              <p id="fsln-err-deadline" className="fsln-field-error" role="alert">
                {formErrors.targetDeadline}
              </p>
            )}
          </div>
        </div>

        <div className="fsln-field" style={{ marginTop: '0.75rem' }}>
          <label htmlFor="fsln-draft-notes">Preparation Notes (auto-redacted)</label>
          <textarea
            id="fsln-draft-notes"
            value={formState.notes}
            onChange={(e) => setFormState((prev) => ({ ...prev, notes: e.target.value }))}
            placeholder="Track questions for the District Fisheries Office. Do NOT enter Aadhaar, bank, or phone numbers."
          />
        </div>

        <div className="fsln-btn-row" style={{ marginTop: '0.85rem' }}>
          <button type="submit" className="fsln-btn fsln-btn--primary">
            Save Redacted Local Draft
          </button>
          <button
            type="button"
            className="fsln-btn"
            onClick={() => {
              const csv = exportCasesAsCsv(cases);
              const ok = triggerDownload('fisheries-practice-drafts-masked.csv', csv, 'text/csv;charset=utf-8');
              if (!ok) setExportPreview(csv);
              onAnnounce('Prepared masked CSV export.');
            }}
            disabled={cases.length === 0}
          >
            Export All as Masked CSV
          </button>
          <button type="button" className="fsln-btn fsln-btn--danger" onClick={onResetSamples}>
            Clear &amp; Restore Synthetic Samples
          </button>
        </div>
      </form>

      {exportPreview && (
        <div className="fsln-context-panel">
          <h3>Export Preview (Privacy-Redacted)</h3>
          <pre style={{ overflowX: 'auto', fontSize: '0.82rem', margin: 0 }}>{exportPreview}</pre>
          <button
            type="button"
            className="fsln-btn"
            style={{ marginTop: '0.5rem' }}
            onClick={() => setExportPreview('')}
          >
            Close Preview
          </button>
        </div>
      )}

      {cases.length === 0 ? (
        <EmptyState
          title="No local practice drafts yet"
          message="Create a draft above or restore the synthetic non-PII sample records to explore the workflow."
          actionLabel="Restore Synthetic Samples"
          onAction={onResetSamples}
        />
      ) : (
        <div className="fsln-card-grid">
          {cases.map((rec) => {
            const stateObj = STATE_PROFILES.find((s) => s.id === rec.stateId);
            const stageProg = computeCaseStageProgress(rec.currentStage);
            return (
              <article key={rec.id} className="fsln-card">
                <div className="fsln-badge-row">
                  {rec.isSyntheticSample && (
                    <span className="fsln-badge fsln-badge--info">[SYNTHETIC SAMPLE]</span>
                  )}
                  <span className="fsln-badge">
                    Stage {stageProg.stepNumber}/{stageProg.totalSteps}
                  </span>
                  {rec.maskedRef && <span className="fsln-badge">{rec.maskedRef}</span>}
                </div>
                <h3>{rec.title}</h3>
                <p>
                  <strong>State:</strong> {stateObj ? stateObj.name : rec.stateId} ·{' '}
                  <strong>Status:</strong> {CASE_RECORD_STATUS_LABELS[rec.status] || rec.status}
                </p>
                <p>
                  <strong>Service:</strong> {SERVICE_VARIATION_LABELS[rec.serviceVariation]} ·{' '}
                  <strong>Area:</strong> {rec.areaHectares ?? '—'} ha · <strong>Tenure:</strong>{' '}
                  {rec.leaseYears ?? '—'} yrs
                </p>
                {rec.targetDeadline && (
                  <p>
                    <strong>Target Deadline:</strong> {rec.targetDeadline}
                  </p>
                )}
                {rec.notes && <p>{rec.notes}</p>}

                <div>
                  <strong>Chronology ({rec.timeline.length}):</strong>
                  <ul className="fsln-doc-list">
                    {rec.timeline.map((evt) => (
                      <li key={evt.id}>
                        <strong>[{evt.date}]</strong> ({evt.stage}): {evt.note}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="fsln-field">
                  <label htmlFor={`fsln-evt-${rec.id}`}>Add Chronology Note (auto-redacted)</label>
                  <div className="fsln-btn-row">
                    <input
                      id={`fsln-evt-${rec.id}`}
                      type="text"
                      style={{ flex: '1 1 200px' }}
                      value={eventNoteDrafts[rec.id] || ''}
                      onChange={(e) =>
                        setEventNoteDrafts((prev) => ({ ...prev, [rec.id]: e.target.value }))
                      }
                      placeholder="e.g., Requested signed notice copy"
                    />
                    <button
                      type="button"
                      className="fsln-btn"
                      onClick={() => handleAddEvent(rec)}
                    >
                      Add Note
                    </button>
                  </div>
                </div>

                <div className="fsln-btn-row">
                  <button
                    type="button"
                    className="fsln-btn"
                    onClick={() => {
                      const text = exportCaseAsText(rec);
                      setExportPreview(text);
                      triggerDownload(`${rec.id}-summary.txt`, text, 'text/plain;charset=utf-8');
                    }}
                  >
                    Export Text
                  </button>
                  <button
                    type="button"
                    className="fsln-btn"
                    onClick={() => {
                      const json = exportCaseAsJson(rec);
                      setExportPreview(json);
                      triggerDownload(`${rec.id}-masked.json`, json, 'application/json;charset=utf-8');
                    }}
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    className="fsln-btn fsln-btn--danger"
                    onClick={() => onDeleteCase(rec.id)}
                  >
                    Delete Draft
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export { APPLICATION_STAGES, DEPARTMENT_TRACKS, LOCALITY_TIERS };
