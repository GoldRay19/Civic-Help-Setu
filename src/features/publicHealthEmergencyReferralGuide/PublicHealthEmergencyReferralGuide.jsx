import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  DATA_KIND_LABELS,
  GUIDANCE_RECORDS,
  GUIDE_META,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SERVICE_CATEGORIES,
  STATE_PROFILES,
  VERIFIED_OFFLINE_HELPLINES,
} from './catalog.js';
import {
  buildAdvisoryChangeLog,
  buildLocalNoticeCheckPacket,
  buildOfflineContactSheetText,
  buildSummaryMetrics,
  evaluateJurisdictionMatch,
  evaluateRecordFreshness,
  evaluateSourceFreshness,
  filterGuidanceRecords,
  sortGuidanceRecords,
  validateLocalNoticeCheck,
} from './engine.js';
import {
  detectHealthDataEntry,
  safeHelplineHref,
  safeOfficialUrl,
} from './privacy.js';
import './workspace.css';

const TABS = [
  { id: 'navigator', label: 'Service Navigator' },
  { id: 'offline', label: 'Offline Contacts' },
  { id: 'sources', label: 'Sources & Changes' },
  { id: 'check', label: 'Flag Outdated Notice' },
];

const DEFAULT_FILTERS = {
  query: '',
  category: 'all',
  stateId: 'all',
  districtId: 'all',
  freshness: 'all',
  includeArchived: false,
  showOtherJurisdictions: true,
};

const INITIAL_NOTE_DRAFT = {
  recordId: '',
  issueType: '',
  note: '',
  confirmedNoSensitiveHealthData: false,
};

const CATEGORY_LABEL_MAP = new Map(SERVICE_CATEGORIES.map((c) => [c.id, c.label]));
const STATE_MAP = new Map(STATE_PROFILES.map((s) => [s.id, s]));

function statusTone(status) {
  if (status === 'fresh') return 'success';
  if (status === 'stale') return 'warning';
  if (status === 'unavailable') return 'danger';
  return 'muted';
}

export default function PublicHealthEmergencyReferralGuide({
  initialRecords = GUIDANCE_RECORDS,
  initialSources = OFFICIAL_SOURCES,
  initialFeedMode = 'ready',
  referenceDate = GUIDE_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('navigator');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [feedMode, setFeedMode] = useState(initialFeedMode); // ready | loading | error | unavailable
  const [retryCount, setRetryCount] = useState(0);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [noteDraft, setNoteDraft] = useState({
    ...INITIAL_NOTE_DRAFT,
    recordId: initialRecords[0]?.id || '',
  });
  const [noteErrors, setNoteErrors] = useState({});
  const [preparedPacket, setPreparedPacket] = useState(null);
  const tabRefs = useRef([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );
  const recordById = useMemo(
    () => new Map(initialRecords.map((r) => [r.id, r])),
    [initialRecords],
  );

  const selectedState = filters.stateId !== 'all' ? STATE_MAP.get(filters.stateId) : null;
  const availableDistricts = useMemo(
    () => (selectedState ? selectedState.districts : []),
    [selectedState],
  );
  const selectedDistrict =
    selectedState && filters.districtId !== 'all'
      ? availableDistricts.find((d) => d.id === filters.districtId) || null
      : null;

  const selectedStatePortal = selectedState
    ? sourceMap.get(selectedState.officialPortalSourceId) || null
    : sourceMap.get('mohfw') || null;

  const metrics = useMemo(
    () =>
      buildSummaryMetrics(
        initialRecords,
        initialSources,
        filters.stateId,
        filters.districtId,
        referenceDate,
      ),
    [initialRecords, initialSources, filters.stateId, filters.districtId, referenceDate],
  );

  const filteredRecords = useMemo(() => {
    const matched = filterGuidanceRecords(initialRecords, filters, {
      sources: initialSources,
      referenceDate,
    });
    return sortGuidanceRecords(matched, sourceMap, referenceDate);
  }, [initialRecords, filters, initialSources, sourceMap, referenceDate]);

  const changeLog = useMemo(() => buildAdvisoryChangeLog(initialRecords), [initialRecords]);

  const queryHasHealthData = useMemo(
    () => detectHealthDataEntry(filters.query),
    [filters.query],
  );

  const offlineSheetText = useMemo(
    () =>
      buildOfflineContactSheetText({
        selectedStateName: selectedState?.name || 'All India',
        selectedDistrictName: selectedDistrict?.name || '',
        helplines: VERIFIED_OFFLINE_HELPLINES,
        officialPortalUrl: selectedStatePortal?.url || 'https://mohfw.gov.in/',
        referenceDate,
      }),
    [selectedState, selectedDistrict, selectedStatePortal, referenceDate],
  );

  const handleStateChange = (nextStateId) => {
    setFilters((prev) => ({
      ...prev,
      stateId: nextStateId,
      districtId: 'all',
    }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((count) => count + 1);
    setFeedMode('ready');
  };

  const handleCopyOfflineSheet = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(offlineSheetText);
        setCopyFeedback('Offline contact sheet copied in plain text.');
      } else {
        setCopyFeedback('Copy unavailable in this browser. Select the text box below or print.');
      }
    } catch {
      setCopyFeedback('Could not copy automatically. Select the text box below or use Print.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleNoteSubmit = (event) => {
    event.preventDefault();
    const result = validateLocalNoticeCheck(noteDraft);
    setNoteErrors(result.errors);
    if (!result.valid) {
      setPreparedPacket(null);
      return;
    }
    const packet = buildLocalNoticeCheckPacket(noteDraft, initialRecords, initialSources);
    setPreparedPacket(packet);
  };

  const liveRedactionCheck = useMemo(
    () => validateLocalNoticeCheck({ ...noteDraft, confirmedNoSensitiveHealthData: true }),
    [noteDraft],
  );

  const noteHasHealthData = useMemo(
    () => detectHealthDataEntry(noteDraft.note),
    [noteDraft.note],
  );

  const fallbackLinks = (
    <div className="pherg-fallback-links">
      <p className="pherg-small">
        While external advisory feeds are unavailable, use verified official portals or toll-free
        statutory helplines:
      </p>
      <ul>
        <li>
          <a href={safeOfficialUrl('https://mohfw.gov.in/')} target="_blank" rel="noopener noreferrer">
            MoHFW Official Portal (mohfw.gov.in)
          </a>{' '}
          — National Health Helpline:{' '}
          <a href={safeHelplineHref('1075')}>1075</a>
        </li>
        <li>
          <a href={safeOfficialUrl('https://sachet.ndma.gov.in/')} target="_blank" rel="noopener noreferrer">
            SACHET National Disaster Alert Portal (sachet.ndma.gov.in)
          </a>{' '}
          — Emergency Response:{' '}
          <a href={safeHelplineHref('112')}>112</a>
        </li>
        <li>
          <a href={safeOfficialUrl('https://telemanas.mohfw.gov.in/')} target="_blank" rel="noopener noreferrer">
            Tele-MANAS Mental Health (telemanas.mohfw.gov.in)
          </a>{' '}
          — Toll-free:{' '}
          <a href={safeHelplineHref('14416')}>14416</a>
        </li>
      </ul>
    </div>
  );

  return (
    <div className="pherg-root">
      <div className="pherg-container">
        <StandardPageHeader
          eyebrow="Public Health Emergency Support"
          badgeText="Official Sources • Low-Bandwidth"
          badgeType="accent"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Public Health Emergency Referral Guide' },
          ]}
          title="Public Health Emergency Essential Service Referral Guide"
          subtitle="Plain-language directory of official government information channels, essential supply assistance, public facility referral portals, and social welfare support. Scoped by state/district and dated so you can tell current notices apart from archived or stale ones."
        />

        <section
          className="pherg-callout pherg-callout--danger"
          aria-label="Important safety and privacy notice"
        >
          <p>
            <strong>Not medical advice or diagnosis:</strong> This guide only points to official
            public-service channels. It does not diagnose illness, triage symptoms, or recommend
            treatment. In a life-threatening emergency, call{' '}
            <a href={safeHelplineHref('112')}>112</a> or go to the nearest government hospital.
          </p>
          <p>
            <strong>Do not enter symptoms or test results:</strong> This page minimizes personal
            data and does not collect symptoms, lab results, medical histories, or ID documents.
            District phone numbers, stock levels, and wait times are not invented here.
          </p>
        </section>

        <section className="pherg-summary-strip" aria-label="Guidance freshness summary">
          <div className="pherg-stat-card">
            <span className="pherg-stat-value">{metrics.current}</span>
            <span className="pherg-stat-label">Current official notices</span>
          </div>
          <div className="pherg-stat-card">
            <span className="pherg-stat-value">{metrics.stale}</span>
            <span className="pherg-stat-label">Stale verification</span>
          </div>
          <div className="pherg-stat-card">
            <span className="pherg-stat-value">{metrics.archived}</span>
            <span className="pherg-stat-label">Archived / superseded</span>
          </div>
          <div className="pherg-stat-card">
            <span className="pherg-stat-value">{metrics.unavailable}</span>
            <span className="pherg-stat-label">Unavailable sources</span>
          </div>
          <div className="pherg-stat-card">
            <span className="pherg-stat-value">{metrics.mismatches}</span>
            <span className="pherg-stat-label">Jurisdiction mismatches</span>
          </div>
        </section>

        <div className="pherg-tablist" role="tablist" aria-label="Referral guide sections">
          {TABS.map((tab, index) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`pherg-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`pherg-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                className={`pherg-tab${active ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'navigator' && (
          <section
            id="pherg-panel-navigator"
            role="tabpanel"
            aria-labelledby="pherg-tab-navigator"
            className="pherg-panel"
          >
            <div className="pherg-toolbar-row">
              <div>
                <h2 className="pherg-section-title">Find official support channels</h2>
                <p className="pherg-lead">
                  Reference date: <strong>{referenceDate}</strong>. Always confirm local rules and
                  timings directly on your state or district official portal.
                </p>
              </div>
              <div className="pherg-state-preview" role="group" aria-label="Feed state preview">
                <span className="pherg-meta">State check:</span>
                <button
                  type="button"
                  className="pherg-btn pherg-btn--secondary"
                  onClick={() => setFeedMode('ready')}
                  aria-pressed={feedMode === 'ready'}
                >
                  Live view
                </button>
                <button
                  type="button"
                  className="pherg-btn pherg-btn--secondary"
                  onClick={() => setFeedMode('loading')}
                  aria-pressed={feedMode === 'loading'}
                >
                  Preview loading
                </button>
                <button
                  type="button"
                  className="pherg-btn pherg-btn--secondary"
                  onClick={() => setFeedMode('error')}
                  aria-pressed={feedMode === 'error'}
                >
                  Preview error
                </button>
                <button
                  type="button"
                  className="pherg-btn pherg-btn--secondary"
                  onClick={() => setFeedMode('unavailable')}
                  aria-pressed={feedMode === 'unavailable'}
                >
                  Preview unavailable source
                </button>
              </div>
            </div>

            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing public health referral notices"
                message="Checking official portal links, verification dates, and jurisdiction scope..."
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Unable to reach advisory feed"
                errorCode="FEED_ERROR"
                message="Official update feed could not be loaded right now. Do not assume previously cached instructions are still current."
                onRetry={handleRetry}
                retryLabel="Retry loading guide"
                retryCount={retryCount}
                fallbackContent={fallbackLinks}
              />
            )}

            {feedMode === 'unavailable' && (
              <ErrorState
                title="Official advisory source unavailable"
                errorCode="SOURCE_UNAVAILABLE"
                message="The upstream government advisory feed is disconnected or temporarily offline. Civic Help Setu will not invent local contacts, supply availability, or referral timelines."
                onRetry={handleRetry}
                retryLabel="Check feed again"
                retryCount={retryCount}
                fallbackContent={fallbackLinks}
              />
            )}

            {feedMode === 'ready' && (
              <>
                <div className="pherg-filters">
                  <div className="pherg-filter-grid">
                    <div className="pherg-field">
                      <label htmlFor="pherg-state">Your state</label>
                      <select
                        id="pherg-state"
                        value={filters.stateId}
                        onChange={(e) => handleStateChange(e.target.value)}
                      >
                        <option value="all">All India (national overview)</option>
                        {STATE_PROFILES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="pherg-field">
                      <label htmlFor="pherg-district">Your district</label>
                      <select
                        id="pherg-district"
                        value={filters.districtId}
                        disabled={!selectedState}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, districtId: e.target.value }))
                        }
                      >
                        <option value="all">
                          {selectedState ? 'All districts in state' : 'Select a state first'}
                        </option>
                        {availableDistricts.map((dist) => (
                          <option key={dist.id} value={dist.id}>
                            {dist.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="pherg-field">
                      <label htmlFor="pherg-category">Support category</label>
                      <select
                        id="pherg-category"
                        value={filters.category}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, category: e.target.value }))
                        }
                      >
                        <option value="all">All 4 support categories</option>
                        {SERVICE_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="pherg-field">
                      <label htmlFor="pherg-freshness">Verification status</label>
                      <select
                        id="pherg-freshness"
                        value={filters.freshness}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, freshness: e.target.value }))
                        }
                      >
                        <option value="all">All statuses</option>
                        <option value="fresh">Current &amp; verified</option>
                        <option value="stale">Stale verification</option>
                        <option value="unavailable">Source unavailable</option>
                        <option value="archived">Archived notices</option>
                      </select>
                    </div>

                    <div className="pherg-field pherg-field--wide">
                      <label htmlFor="pherg-search">Search notices (no symptoms or IDs)</label>
                      <input
                        id="pherg-search"
                        type="search"
                        placeholder="e.g. ration, hospital referral, Tele-MANAS, Kerala"
                        value={filters.query}
                        onChange={(e) =>
                          setFilters((prev) => ({ ...prev, query: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  {queryHasHealthData && (
                    <div className="pherg-callout pherg-callout--warning" role="alert">
                      <strong>Privacy reminder:</strong> Please do not enter symptoms, diagnoses,
                      or test results in search. This guide cannot assess medical conditions. Call{' '}
                      <a href={safeHelplineHref('1075')}>1075</a> or visit a qualified clinician.
                    </div>
                  )}

                  <div className="pherg-toggle-row">
                    <label className="pherg-check-label">
                      <input
                        type="checkbox"
                        checked={filters.includeArchived}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            includeArchived: e.target.checked,
                          }))
                        }
                      />
                      <span>Show archived / superseded notices (for history only)</span>
                    </label>

                    <label className="pherg-check-label">
                      <input
                        type="checkbox"
                        checked={filters.showOtherJurisdictions}
                        onChange={(e) =>
                          setFilters((prev) => ({
                            ...prev,
                            showOtherJurisdictions: e.target.checked,
                          }))
                        }
                      />
                      <span>
                        Show notices from other states/districts (with mismatch warning)
                      </span>
                    </label>

                    <button
                      type="button"
                      className="pherg-link-btn"
                      onClick={resetFilters}
                    >
                      Clear all filters
                    </button>
                  </div>
                </div>

                {selectedState && (
                  <div className="pherg-callout pherg-callout--info">
                    <strong>Active scope:</strong>{' '}
                    {selectedDistrict
                      ? `${selectedDistrict.name}, ${selectedState.name}`
                      : selectedState.name}
                    . {selectedState.localVerificationNote}{' '}
                    {selectedStatePortal && safeOfficialUrl(selectedStatePortal.url) && (
                      <a
                        href={safeOfficialUrl(selectedStatePortal.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open {selectedStatePortal.title}
                      </a>
                    )}
                  </div>
                )}

                <p className="pherg-meta" aria-live="polite">
                  Showing <strong>{filteredRecords.length}</strong> notice
                  {filteredRecords.length === 1 ? '' : 's'}
                  {!filters.includeArchived ? ' (archived notices hidden by default)' : ''}.
                </p>

                {filteredRecords.length === 0 ? (
                  <EmptyState
                    title="No referral notices match your filters"
                    message="Try clearing filters, enabling archived notices, or selecting All India to view national official channels."
                    actionLabel="Clear all filters"
                    onAction={resetFilters}
                    provenanceNote="No results never mean emergency support has ended. Check official portals or call 112 / 1075."
                  />
                ) : (
                  <div className="pherg-card-list">
                    {filteredRecords.map((record) => {
                      const source = sourceMap.get(record.sourceId);
                      const fresh = evaluateRecordFreshness(record, sourceMap, referenceDate);
                      const jurisdiction = evaluateJurisdictionMatch(
                        record,
                        filters.stateId,
                        filters.districtId,
                      );
                      const safeUrl = safeOfficialUrl(source?.url || '');
                      const supersededBy = record.supersededById
                        ? recordById.get(record.supersededById)
                        : null;
                      const supersedes = record.supersedesId
                        ? recordById.get(record.supersedesId)
                        : null;

                      return (
                        <article
                          key={record.id}
                          className={`pherg-card pherg-card--${statusTone(fresh.status)}${
                            jurisdiction.isMismatch ? ' pherg-card--mismatch' : ''
                          }`}
                        >
                          <div className="pherg-card-header">
                            <div>
                              <div className="pherg-badge-row">
                                <span className={`pherg-badge pherg-badge--${statusTone(fresh.status)}`}>
                                  {fresh.label}
                                </span>
                                <span className="pherg-badge pherg-badge--neutral">
                                  {CATEGORY_LABEL_MAP.get(record.category) || record.category}
                                </span>
                                <span className="pherg-badge pherg-badge--neutral">
                                  Version {record.advisoryVersion}
                                </span>
                                {record.noticeStatus === 'archived' && (
                                  <span className="pherg-badge pherg-badge--muted">
                                    Archived — not current
                                  </span>
                                )}
                                {record.dataKind === 'illustrative_notice_state' && (
                                  <span className="pherg-badge pherg-badge--warning">
                                    Illustrative state example
                                  </span>
                                )}
                              </div>
                              <h3 className="pherg-card-title">{record.title}</h3>
                              <p className="pherg-meta">
                                <strong>Jurisdiction:</strong> {record.jurisdictionLabel} •{' '}
                                <strong>Effective:</strong> {record.effectiveDate} •{' '}
                                <strong>Last verified:</strong> {record.lastVerifiedDate || 'Unknown'}
                                {record.archivedDate ? ` • Archived: ${record.archivedDate}` : ''}
                              </p>
                            </div>

                            <div className="pherg-source-box">
                              <span className="pherg-small">
                                <strong>Source:</strong> {source?.title || 'Missing source metadata'}
                              </span>
                              {safeUrl ? (
                                <a
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="pherg-source-link"
                                >
                                  {safeUrl}
                                </a>
                              ) : (
                                <span className="pherg-small">Official URL unavailable</span>
                              )}
                              <span className="pherg-meta">
                                {DATA_KIND_LABELS[record.dataKind] || record.dataKind}
                              </span>
                            </div>
                          </div>

                          {jurisdiction.isMismatch && (
                            <div className="pherg-callout pherg-callout--warning" role="alert">
                              <strong>Jurisdiction mismatch:</strong> {jurisdiction.warning}{' '}
                              {selectedStatePortal && safeOfficialUrl(selectedStatePortal.url) && (
                                <a
                                  href={safeOfficialUrl(selectedStatePortal.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Go to {selectedState?.name || 'National'} official portal
                                </a>
                              )}
                            </div>
                          )}

                          {supersededBy && (
                            <div className="pherg-callout pherg-callout--warning">
                              <strong>Advisory changed:</strong> This notice was superseded by{' '}
                              <strong>{supersededBy.title}</strong> ({supersededBy.advisoryVersion},
                              effective {supersededBy.effectiveDate}). Do not follow this archived
                              version as current guidance.
                            </div>
                          )}

                          {!supersededBy && supersedes && (
                            <div className="pherg-callout pherg-callout--info">
                              <strong>Updated advisory:</strong> {record.changeSummary} (replaces{' '}
                              {supersedes.advisoryVersion}).
                            </div>
                          )}

                          <p className="pherg-body">{record.summary}</p>

                          <div className="pherg-detail-grid">
                            <div className="pherg-detail-box">
                              <h4>Plain-language next steps</h4>
                              <ul>
                                {record.plainActionSteps.map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="pherg-detail-box">
                              <h4>Uncertainty &amp; offline access</h4>
                              <p className="pherg-small">
                                <strong>Scope limit:</strong> {record.uncertaintyNote}
                              </p>
                              <p className="pherg-small">
                                <strong>Offline option:</strong> {record.offlineNote}
                              </p>
                              <p className="pherg-meta">
                                Freshness check: {fresh.reason}
                              </p>
                            </div>
                          </div>

                          <div className="pherg-actions">
                            <button
                              type="button"
                              className="pherg-btn pherg-btn--secondary"
                              onClick={() => {
                                setNoteDraft((prev) => ({ ...prev, recordId: record.id }));
                                setActiveTab('check');
                              }}
                            >
                              Flag outdated info (local only)
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'offline' && (
          <section
            id="pherg-panel-offline"
            role="tabpanel"
            aria-labelledby="pherg-tab-offline"
            className="pherg-panel"
          >
            <h2 className="pherg-section-title">Offline &amp; low-bandwidth contact sheet</h2>
            <p className="pherg-lead">
              Keep these verified national statutory numbers handy when internet access is slow or
              unavailable. District control room numbers are intentionally NOT hardcoded so we never
              publish stale or invented contacts.
            </p>

            <div className="pherg-table-wrap">
              <table className="pherg-table">
                <thead>
                  <tr>
                    <th scope="col">Support service</th>
                    <th scope="col">Toll-free number</th>
                    <th scope="col">Scope &amp; hours</th>
                    <th scope="col">Official source</th>
                  </tr>
                </thead>
                <tbody>
                  {VERIFIED_OFFLINE_HELPLINES.map((item) => {
                    const source = sourceMap.get(item.sourceId);
                    const url = safeOfficialUrl(source?.url || '');
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.label}</strong>
                          <p className="pherg-meta">{item.caveat}</p>
                        </td>
                        <td>
                          <a href={safeHelplineHref(item.number)} className="pherg-number-link">
                            {item.number}
                          </a>
                          {item.altNumber && (
                            <div className="pherg-small">
                              Alt:{' '}
                              <a href={safeHelplineHref(item.altNumber)}>{item.altNumber}</a>
                            </div>
                          )}
                        </td>
                        <td>
                          {item.scope}
                          <div className="pherg-meta">{item.hours}</div>
                        </td>
                        <td>
                          {url ? (
                            <a href={url} target="_blank" rel="noopener noreferrer">
                              {source?.title || url}
                            </a>
                          ) : (
                            'See official portal'
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pherg-actions">
              <button
                type="button"
                className="pherg-btn pherg-btn--primary"
                onClick={handleCopyOfflineSheet}
              >
                Copy plain-text sheet
              </button>
              <button
                type="button"
                className="pherg-btn pherg-btn--secondary"
                onClick={handlePrint}
              >
                Print offline card
              </button>
            </div>
            {copyFeedback && (
              <p className="pherg-feedback" role="status" aria-live="polite">
                {copyFeedback}
              </p>
            )}

            <div className="pherg-field pherg-mt">
              <label htmlFor="pherg-offline-text">Plain-text offline summary</label>
              <textarea
                id="pherg-offline-text"
                readOnly
                rows={12}
                value={offlineSheetText}
                className="pherg-code-area"
              />
            </div>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="pherg-panel-sources"
            role="tabpanel"
            aria-labelledby="pherg-tab-sources"
            className="pherg-panel"
          >
            <h2 className="pherg-section-title">Official source registry &amp; advisory change log</h2>
            <p className="pherg-lead">
              Every active notice cites an official portal URL, owning authority, jurisdiction, and
              last-verified date. Active advisories are flagged stale after{' '}
              {GUIDE_META.activeAdvisorySlaDays} days; statutory references after{' '}
              {GUIDE_META.statutoryReferenceSlaDays} days.
            </p>

            <div className="pherg-table-wrap">
              <table className="pherg-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; owner</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Official URL</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const fresh = evaluateSourceFreshness(src, referenceDate);
                    const safeUrl = safeOfficialUrl(src.url);
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <div className="pherg-meta">{src.owner}</div>
                          <div className="pherg-small">{src.notes}</div>
                        </td>
                        <td>{src.jurisdictionLabel}</td>
                        <td>
                          {safeUrl ? (
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              {safeUrl}
                            </a>
                          ) : (
                            'Invalid URL blocked'
                          )}
                        </td>
                        <td>{src.lastVerifiedDate || 'Unknown'}</td>
                        <td>
                          <span className={`pherg-badge pherg-badge--${statusTone(fresh.status)}`}>
                            {fresh.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pherg-subsection">
              <h3>Advisory change history (changing notices)</h3>
              {changeLog.length === 0 ? (
                <p className="pherg-meta">No superseded notice transitions recorded.</p>
              ) : (
                <ul className="pherg-change-list">
                  {changeLog.map((entry) => (
                    <li key={entry.id} className="pherg-detail-box">
                      <strong>
                        {entry.previousVersion} → {entry.currentVersion}: {entry.currentTitle}
                      </strong>
                      <p className="pherg-meta">
                        Replaced: {entry.previousTitle} (archived {entry.previousArchivedDate}) •
                        Effective {entry.currentDate}
                      </p>
                      <p className="pherg-small">{entry.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pherg-subsection">
              <h3>Plain-language glossary</h3>
              <dl className="pherg-glossary-grid">
                {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                  <div key={item.term} className="pherg-detail-box">
                    <dt>
                      <strong>{item.term}</strong>
                    </dt>
                    <dd className="pherg-small">{item.meaning}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}

        {activeTab === 'check' && (
          <section
            id="pherg-panel-check"
            role="tabpanel"
            aria-labelledby="pherg-tab-check"
            className="pherg-panel"
          >
            <h2 className="pherg-section-title">Flag an outdated or mismatched notice (local only)</h2>
            <p className="pherg-lead">
              Prepares a redacted reminder on your device only. Nothing is sent to a server, and no
              symptoms, test results, phone numbers, or ID numbers are accepted or stored.
            </p>

            <form className="pherg-form" onSubmit={handleNoteSubmit} noValidate>
              <div className="pherg-form-grid">
                <div className="pherg-field">
                  <label htmlFor="pherg-note-record">Notice to check</label>
                  <select
                    id="pherg-note-record"
                    value={noteDraft.recordId}
                    aria-invalid={Boolean(noteErrors.recordId)}
                    aria-describedby={noteErrors.recordId ? 'pherg-note-record-err' : undefined}
                    onChange={(e) =>
                      setNoteDraft((prev) => ({ ...prev, recordId: e.target.value }))
                    }
                  >
                    <option value="">Choose a notice</option>
                    {initialRecords.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.title} ({rec.jurisdictionLabel})
                      </option>
                    ))}
                  </select>
                  {noteErrors.recordId && (
                    <p id="pherg-note-record-err" className="pherg-field-error">
                      {noteErrors.recordId}
                    </p>
                  )}
                </div>

                <div className="pherg-field">
                  <label htmlFor="pherg-note-type">What needs checking?</label>
                  <select
                    id="pherg-note-type"
                    value={noteDraft.issueType}
                    aria-invalid={Boolean(noteErrors.issueType)}
                    aria-describedby={noteErrors.issueType ? 'pherg-note-type-err' : undefined}
                    onChange={(e) =>
                      setNoteDraft((prev) => ({ ...prev, issueType: e.target.value }))
                    }
                  >
                    <option value="">Select issue type</option>
                    <option value="broken_link">Broken or moved official URL</option>
                    <option value="outdated_date">Newer official notice replaces this one</option>
                    <option value="wrong_jurisdiction">State or district scope looks wrong</option>
                    <option value="unclear_language">Plain-language wording needs improvement</option>
                  </select>
                  {noteErrors.issueType && (
                    <p id="pherg-note-type-err" className="pherg-field-error">
                      {noteErrors.issueType}
                    </p>
                  )}
                </div>
              </div>

              <div className="pherg-field">
                <label htmlFor="pherg-note-text">
                  Plain-language discrepancy note (NO symptoms, test results, or personal IDs)
                </label>
                <textarea
                  id="pherg-note-text"
                  rows={4}
                  value={noteDraft.note}
                  aria-invalid={Boolean(noteErrors.note)}
                  aria-describedby={noteErrors.note ? 'pherg-note-text-err' : 'pherg-note-hint'}
                  onChange={(e) => setNoteDraft((prev) => ({ ...prev, note: e.target.value }))}
                  placeholder="Example: Official state portal updated its circular date after the listed verification date."
                />
                <p id="pherg-note-hint" className="pherg-meta">
                  Personal phone numbers, emails, Aadhaar/PAN, and health card IDs are automatically
                  redacted.
                </p>
                {noteErrors.note && (
                  <p id="pherg-note-text-err" className="pherg-field-error">
                    {noteErrors.note}
                  </p>
                )}
              </div>

              {noteHasHealthData && (
                <div className="pherg-callout pherg-callout--danger" role="alert">
                  <strong>Health data blocked:</strong> Remove symptoms, diagnoses, or test results.
                  This form is only for checking outdated public notice metadata.
                </div>
              )}

              {liveRedactionCheck.redaction.changed && (
                <div className="pherg-callout pherg-callout--warning">
                  <strong>Privacy redaction preview:</strong>{' '}
                  {liveRedactionCheck.redaction.redacted}
                </div>
              )}

              <label className="pherg-check-label">
                <input
                  type="checkbox"
                  checked={noteDraft.confirmedNoSensitiveHealthData}
                  aria-invalid={Boolean(noteErrors.confirmedNoSensitiveHealthData)}
                  onChange={(e) =>
                    setNoteDraft((prev) => ({
                      ...prev,
                      confirmedNoSensitiveHealthData: e.target.checked,
                    }))
                  }
                />
                <span>
                  I confirm this note contains no symptoms, test results, patient names, or personal
                  ID numbers.
                </span>
              </label>
              {noteErrors.confirmedNoSensitiveHealthData && (
                <p className="pherg-field-error">{noteErrors.confirmedNoSensitiveHealthData}</p>
              )}

              <div className="pherg-actions">
                <button type="submit" className="pherg-btn pherg-btn--primary">
                  Prepare redacted local check note
                </button>
              </div>
            </form>

            {preparedPacket && (
              <div className="pherg-callout pherg-callout--info pherg-mt" role="status">
                <h3>Prepared local check note (NOT SUBMITTED)</h3>
                <p className="pherg-small">
                  <strong>Notice:</strong> {preparedPacket.noticeTitle} (
                  {preparedPacket.jurisdictionLabel})
                </p>
                <p className="pherg-small">
                  <strong>Issue type:</strong> {preparedPacket.issueType}
                </p>
                <p className="pherg-small">
                  <strong>Redacted note:</strong> {preparedPacket.redactedNote}
                </p>
                <p className="pherg-small">{preparedPacket.disclaimer}</p>
                {preparedPacket.verifyAtOfficialUrl && (
                  <p className="pherg-small">
                    Verify directly at:{' '}
                    <a
                      href={preparedPacket.verifyAtOfficialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {preparedPacket.verifyAtOfficialUrl}
                    </a>
                  </p>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
