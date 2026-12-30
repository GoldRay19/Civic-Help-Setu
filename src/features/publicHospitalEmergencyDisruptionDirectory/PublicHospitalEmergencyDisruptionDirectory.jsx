import { useMemo, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  DIRECTORY_META,
  DISRUPTION_NOTICES,
  DISRUPTION_TYPE_LABELS,
  ESCALATION_CHANNELS,
  FACILITY_TYPE_LABELS,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  RECORD_STATUS_META,
  STATE_PROFILES,
  VERIFICATION_STEPS,
} from './catalog.js';
import {
  buildAvailabilityGuardrail,
  buildDirectoryAudit,
  buildPrintableNoticeBrief,
  evaluateNoticeFreshness,
  evaluateSourceFreshness,
  filterNotices,
  formatReadableTimestamp,
  sortNotices,
} from './engine.js';
import { safeEmergencyTelHref, safeOfficialUrl } from './privacy.js';
import NoticeFlagForm from './NoticeFlagForm.jsx';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Notices & Filters' },
  { id: 'escalation', label: 'Emergency Escalation' },
  { id: 'sources', label: 'Official Sources' },
  { id: 'flag', label: 'Flag Notice (Local)' },
  { id: 'glossary', label: 'Glossary' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  districtId: 'all',
  facilityType: 'all',
  disruptionType: 'all',
  status: 'all',
  attention: 'all',
  hideSuperseded: false,
};

export default function PublicHospitalEmergencyDisruptionDirectory({
  initialNotices = DISRUPTION_NOTICES,
  initialSources = OFFICIAL_SOURCES,
  initialFeedMode = 'ready',
  referenceDate = DIRECTORY_META.referenceDate,
  referenceTimestamp = DIRECTORY_META.referenceTimestamp,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('severity_priority');
  const [feedMode, setFeedMode] = useState(initialFeedMode); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [flagNoticeId, setFlagNoticeId] = useState(initialNotices[0]?.id || '');
  const [copiedId, setCopiedId] = useState('');

  const freshnessOptions = useMemo(
    () => ({
      sources: initialSources,
      referenceDate,
      referenceTimestamp,
    }),
    [initialSources, referenceDate, referenceTimestamp],
  );

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const stateMap = useMemo(
    () => new Map(STATE_PROFILES.map((s) => [s.id, s])),
    [],
  );

  const availabilityGuardrail = useMemo(() => buildAvailabilityGuardrail(), []);

  const audit = useMemo(
    () => buildDirectoryAudit(initialNotices, initialSources, freshnessOptions),
    [initialNotices, initialSources, freshnessOptions],
  );

  const districtOptions = useMemo(() => {
    if (filters.stateId === 'all') {
      return STATE_PROFILES.flatMap((s) =>
        s.districts.map((d) => ({ ...d, stateName: s.name })),
      );
    }
    const state = stateMap.get(filters.stateId);
    return state ? state.districts.map((d) => ({ ...d, stateName: state.name })) : [];
  }, [filters.stateId, stateMap]);

  const filteredNotices = useMemo(() => {
    const matched = filterNotices(initialNotices, filters, freshnessOptions);
    return sortNotices(matched, sortBy, freshnessOptions);
  }, [initialNotices, filters, freshnessOptions, sortBy]);

  function updateFilter(key, value) {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'stateId') next.districtId = 'all';
      return next;
    });
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
    setSortBy('severity_priority');
    setFeedMode('ready');
  }

  function handleRetry() {
    setRetryCount((count) => count + 1);
    setFeedMode('ready');
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (e.key === 'Home') nextIndex = 0;
    if (e.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      e.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      document.getElementById(`phed-tab-${targetTab.id}`)?.focus();
    }
  }

  function openFlagForm(noticeId) {
    setFlagNoticeId(noticeId);
    setActiveTab('flag');
  }

  function jumpToNotice(noticeId) {
    setFilters(DEFAULT_FILTERS);
    setFeedMode('ready');
    setActiveTab('directory');
    setTimeout(() => {
      const el = document.getElementById(`phed-notice-${noticeId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.focus();
    }, 0);
  }

  function handleCopyBrief(notice) {
    const text = buildPrintableNoticeBrief(notice, initialSources, freshnessOptions);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => setCopiedId(notice.id))
        .catch(() => setCopiedId(''));
    } else {
      setCopiedId(notice.id);
    }
  }

  return (
    <div className="phed-root">
      <div className="phed-container">
        <StandardPageHeader
          eyebrow="Public Health & Emergency Continuity"
          badgeText="Illustrative Notices + Official Links"
          badgeType="warning"
          align="left"
          maxWidth="880px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Hospital Emergency Disruption Directory' },
          ]}
          title="Public Hospital Emergency Service Disruption & Alternate Facility Notice Directory"
          subtitle="Check public notices on emergency department interruptions, temporary closures, referral arrangements, and officially designated alternate facilities with issuing authority, timestamps, and source health checks."
        />

        <div
          className="phed-callout phed-callout--danger"
          role="region"
          aria-label="Emergency escalation and availability notice"
        >
          <p className="phed-emergency-line">
            <strong>Immediate emergency?</strong> Call{' '}
            <a className="phed-tel-pill" href={safeEmergencyTelHref('112')}>
              112 (ERSS)
            </a>{' '}
            or{' '}
            <a className="phed-tel-pill" href={safeEmergencyTelHref('108')}>
              108 (Ambulance where active)
            </a>{' '}
            immediately. Do not delay urgent care while checking online notices.
          </p>
          <p className="phed-small">
            <strong>Strict non-inference rule:</strong> {DIRECTORY_META.disclaimer}
          </p>
          <p className="phed-meta">
            Reference timestamp: <strong>{formatReadableTimestamp(referenceTimestamp)}</strong> ·
            Emergency notice freshness SLA:{' '}
            <strong>{DIRECTORY_META.noticeStaleAfterHours} hours</strong> · Parent source SLA:{' '}
            <strong>{DIRECTORY_META.sourceStaleAfterDays} days</strong>
          </p>
        </div>

        <section
          className="phed-summary-strip"
          aria-label="Directory notice health and freshness summary"
        >
          <div className="phed-stat-card">
            <span className="phed-stat-value">{audit.totalSources}</span>
            <span className="phed-stat-label">Official source entries</span>
          </div>
          <div className="phed-stat-card">
            <span className="phed-stat-value">{audit.statusCounts.current}</span>
            <span className="phed-stat-label">✓ Current notices</span>
          </div>
          <div className="phed-stat-card">
            <span className="phed-stat-value">{audit.statusCounts.stale}</span>
            <span className="phed-stat-label">⏱ Stale notices ({audit.staleClosures} closure)</span>
          </div>
          <div className="phed-stat-card">
            <span className="phed-stat-value">{audit.statusCounts.conflicting}</span>
            <span className="phed-stat-label">! Conflicting referrals</span>
          </div>
          <div className="phed-stat-card">
            <span className="phed-stat-value">{audit.brokenOrUnavailableLinks}</span>
            <span className="phed-stat-label">⊘ Broken / unavailable links</span>
          </div>
        </section>

        <div className="phed-guardrail-bar" role="note" aria-label="Unverified live resources">
          <strong>Never inferred by this directory:</strong>
          <ul>
            {availabilityGuardrail.items.map((item) => (
              <li key={item.key}>
                {item.label}: <span>{item.status}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="phed-tablist" role="tablist" aria-label="Directory sections">
          {TABS.map((tab, idx) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`phed-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`phed-tabpanel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`phed-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'directory' && (
          <div
            id="phed-tabpanel-directory"
            role="tabpanel"
            aria-labelledby="phed-tab-directory"
            className="phed-panel"
          >
            <div className="phed-filters" role="search" aria-label="Filter emergency disruption notices">
              <div className="phed-filter-grid">
                <div className="phed-field">
                  <label htmlFor="phed-filter-query">Search hospital, authority, or service</label>
                  <input
                    id="phed-filter-query"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g. Pune, triage, imaging, Balasore"
                  />
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-filter-state">State / UT</label>
                  <select
                    id="phed-filter-state"
                    value={filters.stateId}
                    onChange={(e) => updateFilter('stateId', e.target.value)}
                  >
                    <option value="all">All states / UTs</option>
                    {STATE_PROFILES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-filter-district">District</label>
                  <select
                    id="phed-filter-district"
                    value={filters.districtId}
                    onChange={(e) => updateFilter('districtId', e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {districtOptions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {filters.stateId === 'all' ? `${d.name} (${d.stateName})` : d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-filter-facility">Facility type</label>
                  <select
                    id="phed-filter-facility"
                    value={filters.facilityType}
                    onChange={(e) => updateFilter('facilityType', e.target.value)}
                  >
                    <option value="all">All facility types</option>
                    {Object.entries(FACILITY_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-filter-disruption">Disruption type</label>
                  <select
                    id="phed-filter-disruption"
                    value={filters.disruptionType}
                    onChange={(e) => updateFilter('disruptionType', e.target.value)}
                  >
                    <option value="all">All notice types</option>
                    {Object.entries(DISRUPTION_TYPE_LABELS).map(([key, label]) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-filter-attention">Freshness & risk filter</label>
                  <select
                    id="phed-filter-attention"
                    value={filters.attention}
                    onChange={(e) => updateFilter('attention', e.target.value)}
                  >
                    <option value="all">All notices</option>
                    <option value="current">Current & verified only</option>
                    <option value="needs_attention">Needs attention (stale / conflict / link)</option>
                    <option value="stale">Stale closures / notices (&gt;48h)</option>
                    <option value="conflicting">Conflicting referrals</option>
                    <option value="broken_link">Broken or unavailable official links</option>
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-sort-by">Sort order</label>
                  <select
                    id="phed-sort-by"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                  >
                    <option value="severity_priority">High-risk warnings first</option>
                    <option value="newest">Most recently verified</option>
                    <option value="facility_name">Facility name (A–Z)</option>
                  </select>
                </div>

                <div className="phed-field">
                  <label htmlFor="phed-feed-mode">Source feed display state</label>
                  <select
                    id="phed-feed-mode"
                    value={feedMode}
                    onChange={(e) => setFeedMode(e.target.value)}
                  >
                    <option value="ready">Normal directory view</option>
                    <option value="loading">Preview loading state</option>
                    <option value="error">Preview error state</option>
                    <option value="unavailable">Preview unavailable-source state</option>
                  </select>
                </div>
              </div>

              <div className="phed-toolbar-row">
                <label className="phed-chip-check" htmlFor="phed-hide-superseded">
                  <input
                    id="phed-hide-superseded"
                    type="checkbox"
                    checked={filters.hideSuperseded}
                    onChange={(e) => updateFilter('hideSuperseded', e.target.checked)}
                  />
                  <span>Hide superseded notices</span>
                </label>
                <div className="phed-actions-inline">
                  <span className="phed-meta" aria-live="polite">
                    Showing <strong>{filteredNotices.length}</strong> of {initialNotices.length} notices
                  </span>
                  <button
                    type="button"
                    className="phed-btn phed-btn--secondary"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                </div>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Loading official disruption notices"
                message="Checking notice timestamps, issuing authorities, and link health. For urgent emergencies call 112 or 108 now."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Could not refresh disruption notices"
                errorCode="FEED_ERROR"
                message="Notice refresh failed. Do not assume hospitals are open or closed. Call 112 or 108 for emergencies or open your state health portal directly."
                onRetry={handleRetry}
                retryLabel="Retry loading notices"
                retryCount={retryCount}
                fallbackContent={(
                  <p className="phed-small">
                    Fallback official portal:{' '}
                    <a
                      href={safeOfficialUrl('https://mohfw.gov.in/')}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Ministry of Health & Family Welfare (mohfw.gov.in)
                    </a>
                  </p>
                )}
              />
            )}

            {feedMode === 'unavailable' && (
              <div className="phed-callout phed-callout--danger" role="alert" aria-live="assertive">
                <h2 className="phed-section-title">Official notice source temporarily unavailable</h2>
                <p className="phed-small">
                  The upstream government disruption bulletin could not be reached. Civic Help Setu
                  will not invent closures, reopenings, alternate facilities, or live availability.
                </p>
                <p className="phed-small">
                  For immediate emergencies call{' '}
                  <a href={safeEmergencyTelHref('112')}>112</a> or{' '}
                  <a href={safeEmergencyTelHref('108')}>108</a>. You can also check official state
                  portals in the{' '}
                  <button
                    type="button"
                    className="phed-link-btn"
                    onClick={() => setActiveTab('sources')}
                  >
                    Official Sources tab
                  </button>
                  .
                </p>
                <div className="phed-actions">
                  <button
                    type="button"
                    className="phed-btn phed-btn--primary"
                    onClick={handleRetry}
                  >
                    Return to cached illustrative notices
                  </button>
                </div>
              </div>
            )}

            {feedMode === 'ready' && filteredNotices.length === 0 && (
              <EmptyState
                title="No disruption notices match your filters"
                message="No matching sample notice does NOT confirm an emergency department is open or has capacity. Confirm with the hospital or call 112 / 108 in an emergency."
                actionLabel="Reset filters"
                onAction={resetFilters}
                provenanceNote="This directory holds illustrative sample notices plus verified official portal links."
              />
            )}

            {feedMode === 'ready' && filteredNotices.length > 0 && (
              <div className="phed-card-list">
                {filteredNotices.map((notice) => {
                  const statusMeta = RECORD_STATUS_META[notice.status] || RECORD_STATUS_META.incomplete;
                  const freshness = evaluateNoticeFreshness(notice, freshnessOptions);

                  return (
                    <article
                      key={notice.id}
                      id={`phed-notice-${notice.id}`}
                      tabIndex={-1}
                      className={`phed-notice-card phed-notice-card--${statusMeta.tone}`}
                    >
                      <div className="phed-card-header">
                        <div>
                          <div className="phed-badge-row">
                            <span className={`phed-badge phed-badge--${statusMeta.tone}`}>
                              <span aria-hidden="true">{statusMeta.symbol}</span> {statusMeta.label}
                            </span>
                            <span className="phed-badge phed-badge--neutral">
                              {DISRUPTION_TYPE_LABELS[notice.disruptionType] || notice.disruptionType}
                            </span>
                            <span className="phed-badge phed-badge--muted">
                              {DATA_KIND_LABELS[notice.dataKind] || notice.dataKind}
                            </span>
                          </div>
                          <h2 className="phed-card-title">{notice.facilityName}</h2>
                          <p className="phed-notice-subtitle">{notice.title}</p>
                          <p className="phed-meta">
                            <strong>Jurisdiction:</strong> {notice.jurisdiction} ·{' '}
                            <strong>Facility type:</strong>{' '}
                            {FACILITY_TYPE_LABELS[notice.facilityType] || notice.facilityType}
                          </p>
                          <p className="phed-meta">
                            <strong>Issuing authority:</strong> {notice.issuingAuthority} ·{' '}
                            <strong>Notice ID:</strong> {notice.noticeCode || 'Unnumbered'}
                          </p>
                        </div>

                        <div className="phed-freshness-box">
                          <span>
                            <strong>Published:</strong> {formatReadableTimestamp(notice.publishedAt)}
                          </span>
                          <span>
                            <strong>Last verified:</strong>{' '}
                            {formatReadableTimestamp(notice.lastVerifiedAt)}
                          </span>
                          <span className={`phed-freshness-tag phed-freshness-tag--${freshness.state}`}>
                            {freshness.label}
                          </span>
                        </div>
                      </div>

                      {freshness.isStaleClosure && (
                        <div className="phed-callout phed-callout--warning" role="alert">
                          <strong>Stale closure notice:</strong> Last verified more than{' '}
                          {DIRECTORY_META.noticeStaleAfterHours} hours ago. Do NOT assume this
                          emergency department is still closed or has reopened. Verify via 112 / 108
                          or the issuing district health authority.
                        </div>
                      )}

                      {freshness.hasConflictingReferrals && (
                        <div className="phed-callout phed-callout--danger" role="alert">
                          <strong>Conflicting referral directives detected:</strong> Two published
                          notices disagree on the alternate facility. Call 112 / 108 or verify
                          directly with the District Health Office before travel.
                          <div className="phed-conflict-grid">
                            {(notice.referralConflicts || []).map((conflict, cIdx) => (
                              <div key={`${notice.id}-conflict-${cIdx}`} className="phed-conflict-item">
                                <p className="phed-small">
                                  <strong>{conflict.authority}</strong>
                                </p>
                                <p className="phed-meta">
                                  Timestamp: {formatReadableTimestamp(conflict.timestamp)}
                                </p>
                                <p className="phed-small">
                                  <strong>Named alternate:</strong> {conflict.designatedAlternate}
                                </p>
                                <p className="phed-small">{conflict.claim}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {!freshness.linkHealth.usable && (
                        <div className="phed-callout phed-callout--danger" role="alert">
                          <strong>
                            {freshness.linkHealth.state === 'broken'
                              ? 'Broken official notice link:'
                              : freshness.linkHealth.state === 'unavailable'
                                ? 'Official source feed unavailable:'
                                : 'Direct notice link suppressed:'}
                          </strong>{' '}
                          {notice.linkErrorReason || freshness.linkHealth.message}
                          {freshness.linkHealth.fallback && (
                            <p className="phed-small">
                              Verified fallback portal:{' '}
                              <a
                                href={freshness.linkHealth.fallback.href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {freshness.linkHealth.fallback.title}
                              </a>{' '}
                              ({freshness.linkHealth.fallback.jurisdiction}, last verified{' '}
                              {freshness.linkHealth.fallback.lastVerifiedAt})
                            </p>
                          )}
                        </div>
                      )}

                      {freshness.staleSourceTitles.length > 0 && (
                        <p className="phed-gap-line phed-small">
                          <strong>Linked source needs re-verification:</strong>{' '}
                          {freshness.staleSourceTitles.join(', ')}
                        </p>
                      )}

                      <p className="phed-small">{notice.summary}</p>

                      <div className="phed-detail-grid">
                        <div className="phed-detail-box">
                          <h3>Affected service & review window</h3>
                          <p className="phed-small">
                            <strong>Disrupted:</strong> {notice.affectedService}
                          </p>
                          <p className="phed-small">
                            <strong>Listed as open:</strong> {notice.stillOpenServices}
                          </p>
                          <p className="phed-small">
                            <strong>Review window:</strong> {notice.expectedReviewWindow}
                          </p>
                        </div>

                        <div className="phed-detail-box">
                          <h3>Referral arrangement & alternate facility</h3>
                          <p className="phed-small">{notice.referralArrangement}</p>
                          {(notice.alternateFacilities || []).length > 0 ? (
                            <ul>
                              {notice.alternateFacilities.map((alt, aIdx) => (
                                <li key={`${notice.id}-alt-${aIdx}`}>
                                  <strong>{alt.name}</strong> — {alt.scope} ({alt.accessibilityNote}{' '}
                                  {alt.contactScope})
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="phed-meta">
                              No single reconciled alternate facility is confirmed on this card.
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="phed-non-inference-strip">
                        <strong>Live resources NOT tracked here:</strong> Beds: Not tracked ·
                        Doctors: Not tracked · Medicines: Not tracked · Ambulances: Not tracked (call
                        112 / 108).
                      </div>

                      <p className="phed-small">
                        <strong>Uncertainty note:</strong> {notice.uncertaintyNote}
                      </p>

                      <div className="phed-sources-row">
                        <strong>Official sources:</strong>
                        <ul>
                          {freshness.linkHealth.usable && (
                            <li>
                              Direct notice link:{' '}
                              <a
                                href={freshness.linkHealth.href}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {freshness.linkHealth.href}
                              </a>
                            </li>
                          )}
                          {(notice.sourceIds || []).map((sid) => {
                            const src = sourceMap.get(sid);
                            if (!src) return null;
                            const safeHref = safeOfficialUrl(src.url);
                            return (
                              <li key={sid}>
                                {safeHref ? (
                                  <a href={safeHref} target="_blank" rel="noopener noreferrer">
                                    {src.title}
                                  </a>
                                ) : (
                                  <span>{src.title} (URL suppressed)</span>
                                )}{' '}
                                — {src.jurisdiction} (last verified {src.lastVerifiedAt})
                              </li>
                            );
                          })}
                        </ul>
                      </div>

                      <div className="phed-actions">
                        <button
                          type="button"
                          className="phed-btn phed-btn--secondary"
                          onClick={() => handleCopyBrief(notice)}
                        >
                          {copiedId === notice.id ? 'Copied plain-text brief' : 'Copy plain-text brief'}
                        </button>
                        <button
                          type="button"
                          className="phed-btn phed-btn--ghost"
                          onClick={() => openFlagForm(notice.id)}
                        >
                          Flag outdated or conflicting notice
                        </button>
                        {notice.supersededById && (
                          <button
                            type="button"
                            className="phed-btn phed-btn--primary"
                            onClick={() => jumpToNotice(notice.supersededById)}
                          >
                            View newer notice
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'escalation' && (
          <section
            id="phed-tabpanel-escalation"
            role="tabpanel"
            aria-labelledby="phed-tab-escalation"
            className="phed-panel"
          >
            <h2 className="phed-section-title">Emergency Escalation & Accessible Contacts</h2>
            <p className="phed-lead">
              Civic Help Setu stores only verified national/statutory emergency numbers and
              government portals. It never invents local hospital phone numbers, emails, or
              ambulance arrival times.
            </p>

            <div className="phed-table-wrap">
              <table className="phed-table">
                <thead>
                  <tr>
                    <th scope="col">Number</th>
                    <th scope="col">Service</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Scope & limitation</th>
                  </tr>
                </thead>
                <tbody>
                  {ESCALATION_CHANNELS.map((ch) => (
                    <tr key={ch.id}>
                      <td>
                        <a className="phed-tel-pill" href={safeEmergencyTelHref(ch.number)}>
                          Call {ch.number}
                        </a>
                      </td>
                      <td><strong>{ch.title}</strong></td>
                      <td>{ch.jurisdiction}</td>
                      <td>
                        <p className="phed-small">{ch.scope}</p>
                        <p className="phed-meta">{ch.note}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3 className="phed-subsection-title">How to verify a disruption notice safely</h3>
            <ol className="phed-steps-list">
              {VERIFICATION_STEPS.map((item) => (
                <li key={item.step} className="phed-step-card">
                  <h4>
                    Step {item.step}: {item.title}
                  </h4>
                  <p className="phed-small">{item.detail}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="phed-tabpanel-sources"
            role="tabpanel"
            aria-labelledby="phed-tab-sources"
            className="phed-panel"
          >
            <h2 className="phed-section-title">Official Government Sources & Link Health</h2>
            <p className="phed-lead">
              Every authoritative portal link shows its owning authority, jurisdiction, official
              URL, last-verified date, and freshness status against its review SLA.
            </p>

            <div className="phed-table-wrap">
              <table className="phed-table">
                <thead>
                  <tr>
                    <th scope="col">Source & owner</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Official URL</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Freshness</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const sf = evaluateSourceFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      agingAfterDays: Math.floor((src.freshnessSlaDays || 90) / 2),
                      staleAfterDays: src.freshnessSlaDays || 90,
                    });
                    const safeHref = safeOfficialUrl(src.url);
                    const isStale = sf.state === 'stale' || src.linkStatus === 'stale';
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <p className="phed-meta">Owner: {src.owner}</p>
                          <p className="phed-small">{src.summary}</p>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>
                          {safeHref ? (
                            <a href={safeHref} target="_blank" rel="noopener noreferrer">
                              {safeHref}
                            </a>
                          ) : (
                            <span>URL suppressed (invalid or unsafe)</span>
                          )}
                        </td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span
                            className={`phed-badge phed-badge--${isStale ? 'warning' : 'success'}`}
                          >
                            {isStale ? '⏱ ' : '✓ '}
                            {sf.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'flag' && (
          <div id="phed-tabpanel-flag" role="tabpanel" aria-labelledby="phed-tab-flag">
            <NoticeFlagForm
              notices={initialNotices}
              sources={initialSources}
              initialNoticeId={flagNoticeId}
            />
          </div>
        )}

        {activeTab === 'glossary' && (
          <section
            id="phed-tabpanel-glossary"
            role="tabpanel"
            aria-labelledby="phed-tab-glossary"
            className="phed-panel"
          >
            <h2 className="phed-section-title">Plain-Language Glossary</h2>
            <p className="phed-lead">
              Short definitions written for patients, caregivers, and community volunteers using
              mobile or low-bandwidth devices.
            </p>
            <dl className="phed-glossary-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <div key={item.term} className="phed-detail-box">
                  <dt><strong>{item.term}</strong></dt>
                  <dd className="phed-small">{item.meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  );
}
