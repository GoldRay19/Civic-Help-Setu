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
  LANGUAGE_OPTIONS,
  OFFICIAL_SOURCES,
  PROVIDERS,
  RECORD_STATUS_META,
  REQUEST_PREP_CHECKLIST,
  STATE_PROFILES,
  SUPPORT_LEVEL_LABELS,
  TEXT_FIRST_GUIDE,
  TRANSPORT_MODE_LABELS,
} from './catalog.js';
import {
  buildChecklistSummary,
  buildDatasetAudit,
  buildPublicBarrierReportPacket,
  buildTextFirstBrief,
  evaluateFreshness,
  filterProviders,
  getProviderDataGaps,
  getProviderFreshness,
  sortProviders,
} from './engine.js';
import {
  detectPrivacyFlags,
  maskReferenceId,
  safeOfficialUrl,
} from './privacy.js';
import { validatePublicReportDraft } from './schema.js';
import './workspace.css';

const TABS = [
  { id: 'directory', label: 'Directory & Filters' },
  { id: 'checklist', label: 'Request-Prep Checklist' },
  { id: 'textfirst', label: 'Text-First & Languages' },
  { id: 'report', label: 'Public Barrier Draft' },
  { id: 'sources', label: 'Official Sources' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateId: 'all',
  transportMode: 'all',
  status: 'all',
  freshness: 'all',
  language: 'all',
  requireWheelchairRamp: false,
  requireCompanionSeat: false,
  requireTextFirst: false,
  hideUnavailable: false,
};

const EMPTY_DRAFT = {
  providerId: PROVIDERS[0]?.id || '',
  barrierCategory: '',
  generalArea: '',
  barrierNote: '',
  referenceCode: '',
  evidenceUrl: '',
  privacyConfirmed: false,
};

const BARRIER_CATEGORIES = [
  { id: 'ramp_access', label: 'Wheelchair ramp / boarding access gap' },
  { id: 'communication_access', label: 'Communication / text-first relay gap' },
  { id: 'language_access', label: 'Missing language or visual instruction' },
  { id: 'stale_listing', label: 'Outdated verification date or schedule' },
  { id: 'provider_unavailable', label: 'Provider or service unavailable' },
  { id: 'conflicting_notice', label: 'Conflicting official notices' },
];

function supportLabel(value) {
  return SUPPORT_LEVEL_LABELS[value] || SUPPORT_LEVEL_LABELS.unknown;
}

function languageLabel(id) {
  const match = LANGUAGE_OPTIONS.find((l) => l.id === id);
  return match ? match.label.split(' (')[0] : id.toUpperCase();
}

export default function AccessibleEmergencyTransportDirectory({
  initialProviders = PROVIDERS,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = DIRECTORY_META.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortBy, setSortBy] = useState('status_priority');
  const [feedMode, setFeedMode] = useState('ready'); // ready | loading | error | unavailable_source
  const [retryCount, setRetryCount] = useState(0);
  const [copiedId, setCopiedId] = useState('');
  const [checkedIds, setCheckedIds] = useState([]);
  const [preferredLang, setPreferredLang] = useState('en');
  const [templateCopied, setTemplateCopied] = useState(false);

  // Local in-memory public barrier report draft (never persisted or transmitted)
  const [draft, setDraft] = useState({
    ...EMPTY_DRAFT,
    providerId: initialProviders[0]?.id || '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [preparedReports, setPreparedReports] = useState([]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((s) => [s.id, s])),
    [initialSources],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialProviders, initialSources, referenceDate),
    [initialProviders, initialSources, referenceDate],
  );

  const filteredProviders = useMemo(() => {
    const matched = filterProviders(initialProviders, filters, {
      sources: initialSources,
      referenceDate,
    });
    return sortProviders(matched, sortBy, {
      sources: initialSources,
      referenceDate,
    });
  }, [initialProviders, initialSources, filters, sortBy, referenceDate]);

  const checklistSummary = useMemo(
    () => buildChecklistSummary(checkedIds, preferredLang),
    [checkedIds, preferredLang],
  );

  const notePrivacyFlags = useMemo(
    () => detectPrivacyFlags(draft.barrierNote, { max: 1000, multiline: true }),
    [draft.barrierNote],
  );
  const areaPrivacyFlags = useMemo(
    () => detectPrivacyFlags(draft.generalArea, { max: 140, multiline: false }),
    [draft.generalArea],
  );
  const maskedRef = useMemo(
    () => maskReferenceId(draft.referenceCode),
    [draft.referenceCode],
  );

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    setFilters(DEFAULT_FILTERS);
  }

  function handleTabKeyDown(event) {
    const idx = TABS.findIndex((t) => t.id === activeTab);
    if (idx === -1) return;
    let nextIdx = -1;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== -1) {
      event.preventDefault();
      const targetId = TABS[nextIdx].id;
      setActiveTab(targetId);
      const btn = document.getElementById(`aetd-tab-${targetId}`);
      if (btn) btn.focus();
    }
  }

  async function copyPlainText(text, markerId, isTemplate = false) {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Clipboard API may be blocked on low-trust or offline contexts.
    }
    if (isTemplate) {
      setTemplateCopied(true);
      setTimeout(() => setTemplateCopied(false), 2500);
    } else {
      setCopiedId(markerId);
      setTimeout(() => setCopiedId(''), 2500);
    }
  }

  function toggleChecklistItem(id) {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleRetryFeed() {
    setRetryCount((c) => c + 1);
    setFeedMode('ready');
  }

  function handleReportSubmit(event) {
    event.preventDefault();
    const validation = validatePublicReportDraft(draft);
    if (!validation.valid) {
      setFieldErrors(validation.fieldErrors);
      return;
    }
    setFieldErrors({});
    const packet = buildPublicBarrierReportPacket(draft, initialProviders);
    setPreparedReports((prev) => [packet, ...prev].slice(0, 5));
    setDraft({
      ...EMPTY_DRAFT,
      providerId: initialProviders[0]?.id || '',
    });
  }

  function deleteReport(checksum) {
    setPreparedReports((prev) => prev.filter((r) => r.checksum !== checksum));
  }

  const officialFallbackLinks = (
    <div className="aetd-fallback-links">
      <p>
        <strong>Official emergency fallbacks:</strong> Call{' '}
        <strong>112 (National ERSS)</strong> or open:
      </p>
      <ul>
        <li>
          <a
            href={safeOfficialUrl('https://sachet.ndma.gov.in/')}
            target="_blank"
            rel="noopener noreferrer"
          >
            SACHET — Official Emergency Alerts (sachet.ndma.gov.in)
          </a>
        </li>
        <li>
          <a
            href={safeOfficialUrl('https://ndma.gov.in/')}
            target="_blank"
            rel="noopener noreferrer"
          >
            NDMA — National Disaster Management Authority (ndma.gov.in)
          </a>
        </li>
        <li>
          <a
            href={safeOfficialUrl(
              'https://www.india.gov.in/official-website-states-and-union-territories',
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            National Portal of India — State &amp; UT Directory
          </a>
        </li>
      </ul>
    </div>
  );

  return (
    <main className="aetd-root">
      <div className="aetd-container">
        <StandardPageHeader
          eyebrow="Emergency Accessibility & Preparedness"
          badgeText={`Ref date: ${referenceDate}`}
          badgeType="accent"
          title="Accessible Emergency Transport & Evacuation Assistance Directory"
          subtitle="Plain-language reference of officially documented accessible transport, evacuation assistance, communication support, and request-preparation guidance. No vehicle dispatch or live tracking is performed here."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Accessible Emergency Transport Directory' },
          ]}
          align="left"
          maxWidth="880px"
        />

        <div className="aetd-callout aetd-callout--warning" role="note">
          <strong>Not a dispatch service:</strong> {DIRECTORY_META.disclaimer}
        </div>
        <div className="aetd-callout aetd-callout--info">
          <strong>Privacy &amp; uncertainty safeguard:</strong>{' '}
          {DIRECTORY_META.uncertaintyNote} Never include personal disability
          status, medical diagnoses, ID numbers, or precise home coordinates in
          public reports.
        </div>

        <section
          className="aetd-summary-strip"
          aria-label="Directory freshness and coverage summary"
        >
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">{audit.totalProviders}</span>
            <span className="aetd-stat-label">Sample listings shown</span>
          </div>
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">{audit.verified}</span>
            <span className="aetd-stat-label">Documented &amp; current</span>
          </div>
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">{audit.incomplete}</span>
            <span className="aetd-stat-label">Incomplete accessibility data</span>
          </div>
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">
              {audit.stale + audit.staleLinked}
            </span>
            <span className="aetd-stat-label">Stale record or linked source</span>
          </div>
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">{audit.unavailable}</span>
            <span className="aetd-stat-label">Unavailable providers</span>
          </div>
          <div className="aetd-stat-card">
            <span className="aetd-stat-value">{audit.totalSources}</span>
            <span className="aetd-stat-label">
              Official sources ({audit.staleSources} stale demo)
            </span>
          </div>
        </section>

        <div
          className="aetd-state-controls"
          role="group"
          aria-label="Directory feed state preview"
        >
          <span className="aetd-state-controls__label">Feed state:</span>
          <button
            type="button"
            className={`aetd-chip-btn${feedMode === 'ready' ? ' is-active' : ''}`}
            onClick={() => setFeedMode('ready')}
          >
            Ready
          </button>
          <button
            type="button"
            className={`aetd-chip-btn${feedMode === 'loading' ? ' is-active' : ''}`}
            onClick={() => setFeedMode('loading')}
          >
            Preview loading
          </button>
          <button
            type="button"
            className={`aetd-chip-btn${feedMode === 'unavailable_source' ? ' is-active' : ''}`}
            onClick={() => setFeedMode('unavailable_source')}
          >
            Preview unavailable source
          </button>
          <button
            type="button"
            className={`aetd-chip-btn${feedMode === 'error' ? ' is-active' : ''}`}
            onClick={() => setFeedMode('error')}
          >
            Preview error
          </button>
        </div>

        <div
          className="aetd-tablist"
          role="tablist"
          aria-label="Accessible emergency transport sections"
          onKeyDown={handleTabKeyDown}
        >
          {TABS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`aetd-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={`aetd-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`aetd-tab${selected ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'directory' && (
          <section
            id="aetd-panel-directory"
            role="tabpanel"
            aria-labelledby="aetd-tab-directory"
          >
            {feedMode === 'loading' && (
              <LoadingState
                title="Refreshing transport directory status"
                message="Checking documented accessibility details and official source verification dates. For urgent help, call 112."
              />
            )}

            {feedMode === 'unavailable_source' && (
              <ErrorState
                title="Official transport source unavailable"
                errorCode="SOURCE_UNAVAILABLE"
                message="The upstream agency notice feed could not be reached. Do not assume vehicles are available or cancelled — check official fallback portals directly."
                onRetry={handleRetryFeed}
                retryLabel="Retry loading directory"
                retryCount={retryCount}
                fallbackContent={officialFallbackLinks}
              />
            )}

            {feedMode === 'error' && (
              <ErrorState
                title="Unable to load transport records"
                errorCode="DIRECTORY_LOAD_ERROR"
                message="A temporary error prevented loading the directory snapshot. Use official emergency channels below or retry."
                onRetry={handleRetryFeed}
                retryLabel="Retry loading directory"
                retryCount={retryCount}
                fallbackContent={officialFallbackLinks}
              />
            )}

            {feedMode === 'ready' && (
              <>
                <div className="aetd-filter-panel">
                  <div className="aetd-filter-grid">
                    <label className="aetd-field">
                      <span>Search transport &amp; support</span>
                      <input
                        type="search"
                        value={filters.query}
                        onChange={(e) => updateFilter('query', e.target.value)}
                        placeholder="Search ramp, boat, SMS, district..."
                      />
                    </label>

                    <label className="aetd-field">
                      <span>Jurisdiction</span>
                      <select
                        value={filters.stateId}
                        onChange={(e) => updateFilter('stateId', e.target.value)}
                      >
                        <option value="all">All documented jurisdictions</option>
                        {STATE_PROFILES.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="aetd-field">
                      <span>Support type</span>
                      <select
                        value={filters.transportMode}
                        onChange={(e) =>
                          updateFilter('transportMode', e.target.value)
                        }
                      >
                        <option value="all">All transport &amp; helpdesk types</option>
                        {Object.entries(TRANSPORT_MODE_LABELS).map(([k, lbl]) => (
                          <option key={k} value={k}>
                            {lbl}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="aetd-field">
                      <span>Record status</span>
                      <select
                        value={filters.status}
                        onChange={(e) => updateFilter('status', e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        {Object.entries(RECORD_STATUS_META).map(([k, meta]) => (
                          <option key={k} value={k}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="aetd-field">
                      <span>Freshness</span>
                      <select
                        value={filters.freshness}
                        onChange={(e) => updateFilter('freshness', e.target.value)}
                      >
                        <option value="all">All verification dates</option>
                        <option value="fresh">Fresh (≤3 days)</option>
                        <option value="stale">Stale or date unavailable</option>
                        <option value="needs_confirmation">
                          Needs confirmation (any gap/warning)
                        </option>
                      </select>
                    </label>

                    <label className="aetd-field">
                      <span>Documented language</span>
                      <select
                        value={filters.language}
                        onChange={(e) => updateFilter('language', e.target.value)}
                      >
                        <option value="all">All languages</option>
                        {LANGUAGE_OPTIONS.map((lang) => (
                          <option key={lang.id} value={lang.id}>
                            {lang.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="aetd-field">
                      <span>Sort by</span>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                      >
                        <option value="status_priority">Status priority</option>
                        <option value="freshness">Most recently verified</option>
                        <option value="name">Name (A–Z)</option>
                      </select>
                    </label>
                  </div>

                  <div className="aetd-checkbox-row">
                    <label className="aetd-check">
                      <input
                        type="checkbox"
                        checked={filters.requireWheelchairRamp}
                        onChange={(e) =>
                          updateFilter('requireWheelchairRamp', e.target.checked)
                        }
                      />
                      <span>Ramp / low-floor documented</span>
                    </label>
                    <label className="aetd-check">
                      <input
                        type="checkbox"
                        checked={filters.requireCompanionSeat}
                        onChange={(e) =>
                          updateFilter('requireCompanionSeat', e.target.checked)
                        }
                      />
                      <span>Companion seat documented</span>
                    </label>
                    <label className="aetd-check">
                      <input
                        type="checkbox"
                        checked={filters.requireTextFirst}
                        onChange={(e) =>
                          updateFilter('requireTextFirst', e.target.checked)
                        }
                      />
                      <span>Text-first request option</span>
                    </label>
                    <label className="aetd-check">
                      <input
                        type="checkbox"
                        checked={filters.hideUnavailable}
                        onChange={(e) =>
                          updateFilter('hideUnavailable', e.target.checked)
                        }
                      />
                      <span>Hide unavailable providers</span>
                    </label>
                    <button
                      type="button"
                      className="aetd-btn aetd-btn--secondary"
                      onClick={resetFilters}
                    >
                      Clear all filters
                    </button>
                  </div>
                </div>

                <p className="aetd-results-meta" aria-live="polite">
                  Showing <strong>{filteredProviders.length}</strong> of{' '}
                  <strong>{initialProviders.length}</strong> records. All sample
                  provider entries are illustrative only — confirm live status
                  via official sources.
                </p>

                {filteredProviders.length === 0 ? (
                  <EmptyState
                    title="No transport records match your filters"
                    message="Try clearing one or more accessibility, language, or jurisdiction filters to review documented listings and official fallbacks."
                    actionLabel="Clear all filters"
                    onAction={resetFilters}
                    provenanceNote="Official fallback: SACHET (sachet.ndma.gov.in) · National Emergency Response 112."
                  />
                ) : (
                  <div className="aetd-card-list">
                    {filteredProviders.map((provider) => {
                      const statusMeta =
                        RECORD_STATUS_META[provider.status] ||
                        RECORD_STATUS_META.incomplete;
                      const freshness = getProviderFreshness(provider, {
                        sources: initialSources,
                        referenceDate,
                      });
                      const gaps = getProviderDataGaps(provider);
                      const linkedSources = (provider.sourceIds || [])
                        .map((id) => sourceMap.get(id))
                        .filter(Boolean);

                      return (
                        <article
                          key={provider.id}
                          className={`aetd-card aetd-card--${statusMeta.tone}`}
                        >
                          <header className="aetd-card__header">
                            <div>
                              <h2 className="aetd-card__title">
                                {provider.name}
                              </h2>
                              <p className="aetd-card__subtitle">
                                {provider.jurisdictionLabel} ·{' '}
                                {TRANSPORT_MODE_LABELS[provider.transportMode] ||
                                  provider.transportMode}
                              </p>
                            </div>
                            <div className="aetd-badges">
                              <span
                                className={`aetd-badge aetd-badge--${statusMeta.tone}`}
                              >
                                <span aria-hidden="true">
                                  {statusMeta.symbol}
                                </span>{' '}
                                {statusMeta.label}
                              </span>
                              <span className="aetd-badge aetd-badge--neutral">
                                {DATA_KIND_LABELS[provider.dataKind] ||
                                  provider.dataKind}
                              </span>
                            </div>
                          </header>

                          <div className="aetd-meta-row">
                            <span>
                              <strong>Last verified:</strong>{' '}
                              {provider.lastVerifiedAt || 'Unavailable'} (
                              {freshness.label})
                            </span>
                            <span>
                              <strong>Agency:</strong> {provider.operatingAgency}
                            </span>
                            <span>
                              <strong>Languages:</strong>{' '}
                              {(provider.languages || [])
                                .map(languageLabel)
                                .join(', ')}
                            </span>
                          </div>

                          {provider.status === 'unavailable' && (
                            <div className="aetd-callout aetd-callout--danger">
                              <strong>Provider unavailable:</strong>{' '}
                              {provider.unavailableReason}
                            </div>
                          )}

                          {provider.conflictSummary && (
                            <div className="aetd-callout aetd-callout--danger">
                              <strong>Source conflict detected:</strong>{' '}
                              {provider.conflictSummary}
                            </div>
                          )}

                          {freshness.staleSourceCount > 0 && (
                            <div className="aetd-callout aetd-callout--warning">
                              <strong>Stale linked source:</strong>{' '}
                              {freshness.staleSourceTitles.join(', ')} exceeded
                              its review window. Confirm guidance directly on
                              the official portal.
                            </div>
                          )}

                          {gaps.length > 0 && (
                            <div className="aetd-callout aetd-callout--warning">
                              <strong>
                                Incomplete accessibility data — not published:
                              </strong>{' '}
                              {gaps.join(', ')}. Do not assume these supports
                              are available without confirmation.
                            </div>
                          )}

                          <div className="aetd-detail-grid">
                            <div>
                              <h3>Wheelchair &amp; mobility access</h3>
                              <dl className="aetd-dl">
                                <dt>Ramp / low-floor entry</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess?.lowFloorOrRamp,
                                  )}
                                </dd>
                                <dt>Hydraulic lift</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess?.hydraulicLift,
                                  )}
                                </dd>
                                <dt>Tie-down / securement</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess?.securementPoints,
                                  )}
                                </dd>
                                <dt>Folding chair storage</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess
                                      ?.foldingChairStorage,
                                  )}
                                </dd>
                                <dt>Companion seat</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess?.companionSeat,
                                  )}
                                </dd>
                                <dt>Service / assistance animal</dt>
                                <dd>
                                  {supportLabel(
                                    provider.wheelchairAccess
                                      ?.serviceAnimalAllowed,
                                  )}
                                </dd>
                              </dl>
                              <p className="aetd-note">
                                {provider.wheelchairAccess?.notes}
                              </p>
                            </div>

                            <div>
                              <h3>Communication support</h3>
                              <dl className="aetd-dl">
                                <dt>Text-first option</dt>
                                <dd>
                                  {supportLabel(
                                    provider.communicationSupport
                                      ?.textFirstOption,
                                  )}
                                </dd>
                                <dt>SMS / relay confirmation</dt>
                                <dd>
                                  {supportLabel(
                                    provider.communicationSupport
                                      ?.relayOrSmsSupport,
                                  )}
                                </dd>
                                <dt>Caption / visual board</dt>
                                <dd>
                                  {supportLabel(
                                    provider.communicationSupport
                                      ?.captionOrVisualBoard,
                                  )}
                                </dd>
                                <dt>Sign language support</dt>
                                <dd>
                                  {supportLabel(
                                    provider.communicationSupport
                                      ?.signLanguageSupport,
                                  )}
                                </dd>
                                <dt>Plain-language steps</dt>
                                <dd>
                                  {supportLabel(
                                    provider.communicationSupport
                                      ?.plainLanguageInstructions,
                                  )}
                                </dd>
                              </dl>
                              <p className="aetd-note">
                                {provider.communicationSupport?.notes}
                              </p>
                            </div>
                          </div>

                          <div className="aetd-procedure">
                            <h3>How to request (no dispatch on this app)</h3>
                            <p className="aetd-note">
                              <strong>Official channel:</strong>{' '}
                              {provider.officialChannelLabel}
                            </p>
                            <ol>
                              {provider.requestProcedure.map((step, i) => (
                                <li key={`${provider.id}-step-${i}`}>{step}</li>
                              ))}
                            </ol>
                          </div>

                          <footer className="aetd-card__footer">
                            <div className="aetd-source-pills">
                              <strong>Sources:</strong>{' '}
                              {linkedSources.map((src) => {
                                const href = safeOfficialUrl(src.url);
                                if (!href) return null;
                                return (
                                  <a
                                    key={src.id}
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="aetd-source-link"
                                  >
                                    {src.title} ({src.jurisdiction},{' '}
                                    {src.lastVerifiedAt})
                                  </a>
                                );
                              })}
                            </div>
                            <button
                              type="button"
                              className="aetd-btn aetd-btn--secondary"
                              onClick={() =>
                                copyPlainText(
                                  buildTextFirstBrief(provider, initialSources),
                                  provider.id,
                                )
                              }
                            >
                              {copiedId === provider.id
                                ? 'Copied plain-text brief'
                                : 'Copy text-first brief'}
                            </button>
                          </footer>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'checklist' && (
          <section
            id="aetd-panel-checklist"
            role="tabpanel"
            aria-labelledby="aetd-tab-checklist"
            className="aetd-panel"
          >
            <h2>Minimal Request-Preparation Checklist</h2>
            <p className="aetd-note">
              Prepare only essential operational details before contacting an
              official emergency channel. Nothing you check here is saved
              online, sent anywhere, or used to dispatch transport.
            </p>

            <div className="aetd-checklist-meta">
              <span>
                Completed: <strong>{checklistSummary.completedCount}</strong> /{' '}
                {checklistSummary.total}
              </span>
              <label className="aetd-inline-field">
                <span>Preferred language:</span>
                <select
                  value={preferredLang}
                  onChange={(e) => setPreferredLang(e.target.value)}
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <ul className="aetd-checklist">
              {REQUEST_PREP_CHECKLIST.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <li key={item.id} className="aetd-checklist__item">
                    <label className="aetd-checklist__label">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <span>
                        <strong>{item.label}</strong>
                        <span className="aetd-checklist__detail">
                          {item.detail}
                        </span>
                        {item.sensitiveWarning && (
                          <span className="aetd-checklist__warn">
                            Privacy: {item.sensitiveWarning}
                          </span>
                        )}
                      </span>
                    </label>
                    <span className="aetd-badge aetd-badge--neutral">
                      {item.shareLevel === 'private_official_only'
                        ? 'Private official channel only'
                        : 'Safe general preference'}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="aetd-template-box">
              <h3>Text-first request message template (placeholders only)</h3>
              <pre className="aetd-pre">{checklistSummary.template}</pre>
              <div className="aetd-actions-row">
                <button
                  type="button"
                  className="aetd-btn"
                  onClick={() =>
                    copyPlainText(
                      checklistSummary.template,
                      'template',
                      true,
                    )
                  }
                >
                  {templateCopied
                    ? 'Copied template'
                    : 'Copy plain-text template'}
                </button>
                <button
                  type="button"
                  className="aetd-btn aetd-btn--secondary"
                  onClick={() => setCheckedIds([])}
                >
                  Reset checklist
                </button>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'textfirst' && (
          <section
            id="aetd-panel-textfirst"
            role="tabpanel"
            aria-labelledby="aetd-tab-textfirst"
            className="aetd-panel"
          >
            <h2>Text-First &amp; Low-Bandwidth Summary</h2>
            <p className="aetd-note">
              Designed for slow connections, battery-saving mode, and screen
              readers. No external images, maps, or auto-refresh polling are
              loaded by this directory.
            </p>

            <div className="aetd-guide-grid">
              {TEXT_FIRST_GUIDE.map((item) => (
                <article key={item.heading} className="aetd-mini-card">
                  <h3>{item.heading}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>

            <h3>Language support coverage</h3>
            <div className="aetd-table-wrap">
              <table className="aetd-table">
                <thead>
                  <tr>
                    <th scope="col">Language / mode</th>
                    <th scope="col">Script</th>
                    <th scope="col">Documented scope</th>
                  </tr>
                </thead>
                <tbody>
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <tr key={lang.id}>
                      <td>{lang.label}</td>
                      <td>{lang.script}</td>
                      <td>{lang.scope}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Plain-text snapshot of all listings</h3>
            <div className="aetd-plain-list">
              {initialProviders.map((provider) => (
                <pre key={`plain-${provider.id}`} className="aetd-pre">
                  {buildTextFirstBrief(provider, initialSources)}
                </pre>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'report' && (
          <section
            id="aetd-panel-report"
            role="tabpanel"
            aria-labelledby="aetd-tab-report"
            className="aetd-panel"
          >
            <h2>Public Barrier Report Draft (Privacy-Safe, Local Only)</h2>
            <div className="aetd-callout aetd-callout--info">
              <strong>Strict privacy rule:</strong> Do not submit disability
              status, medical diagnoses, personal phone numbers, IDs, or exact
              home locations. This draft stays in browser memory only (
              <code>NOT_SUBMITTED_LOCAL_ONLY</code>) and is automatically
              redacted before previewing.
            </div>

            <form
              className="aetd-form"
              onSubmit={handleReportSubmit}
              noValidate
            >
              <label className="aetd-field">
                <span>Related directory listing</span>
                <select
                  value={draft.providerId}
                  aria-invalid={Boolean(fieldErrors.providerId)}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, providerId: e.target.value }))
                  }
                >
                  <option value="">Select a listing</option>
                  {initialProviders.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.providerId && (
                  <span className="aetd-error" role="alert">
                    {fieldErrors.providerId}
                  </span>
                )}
              </label>

              <label className="aetd-field">
                <span>Barrier or update category</span>
                <select
                  value={draft.barrierCategory}
                  aria-invalid={Boolean(fieldErrors.barrierCategory)}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, barrierCategory: e.target.value }))
                  }
                >
                  <option value="">Choose category</option>
                  {BARRIER_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.barrierCategory && (
                  <span className="aetd-error" role="alert">
                    {fieldErrors.barrierCategory}
                  </span>
                )}
              </label>

              <label className="aetd-field">
                <span>Broad ward or public hub label (no exact address)</span>
                <input
                  type="text"
                  value={draft.generalArea}
                  aria-invalid={Boolean(fieldErrors.generalArea)}
                  aria-describedby={
                    fieldErrors.generalArea ? 'aetd-area-err' : undefined
                  }
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, generalArea: e.target.value }))
                  }
                  placeholder="e.g., Ward 4 transit junction"
                />
                {areaPrivacyFlags.hasPreciseLocation && (
                  <span className="aetd-warn-text">
                    Privacy redaction active: remove house/flat numbers,
                    pincodes, or GPS coordinates.
                  </span>
                )}
                {fieldErrors.generalArea && (
                  <span id="aetd-area-err" className="aetd-error" role="alert">
                    {fieldErrors.generalArea}
                  </span>
                )}
              </label>

              <label className="aetd-field">
                <span>Describe the infrastructure or notice gap</span>
                <textarea
                  rows={4}
                  value={draft.barrierNote}
                  aria-invalid={Boolean(fieldErrors.barrierNote)}
                  aria-describedby={
                    fieldErrors.barrierNote ? 'aetd-note-err' : undefined
                  }
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, barrierNote: e.target.value }))
                  }
                  placeholder="Describe the missing ramp, broken signage, outdated notice, or unavailable feed — never personal medical details."
                />
                {notePrivacyFlags.changed && (
                  <div className="aetd-callout aetd-callout--warning">
                    <strong>Privacy redaction active:</strong>{' '}
                    {notePrivacyFlags.hasDisabilityStatus
                      ? 'Personal disability-status text was detected and will be stripped. '
                      : ''}
                    {notePrivacyFlags.hasPreciseLocation
                      ? 'Precise location markers were detected and will be stripped. '
                      : ''}
                    Preview: <code>{notePrivacyFlags.redacted}</code>
                  </div>
                )}
                {fieldErrors.barrierNote && (
                  <span id="aetd-note-err" className="aetd-error" role="alert">
                    {fieldErrors.barrierNote}
                  </span>
                )}
              </label>

              <div className="aetd-filter-grid">
                <label className="aetd-field">
                  <span>Optional notice reference (masked)</span>
                  <input
                    type="text"
                    value={draft.referenceCode}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, referenceCode: e.target.value }))
                    }
                    placeholder="e.g., DDMA-2026-1234"
                  />
                  {maskedRef && (
                    <span className="aetd-note">
                      Stored in preview as: <code>{maskedRef}</code>
                    </span>
                  )}
                </label>

                <label className="aetd-field">
                  <span>Optional official notice URL (http/https only)</span>
                  <input
                    type="url"
                    value={draft.evidenceUrl}
                    aria-invalid={Boolean(fieldErrors.evidenceUrl)}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, evidenceUrl: e.target.value }))
                    }
                    placeholder="https://ndma.gov.in/"
                  />
                  {fieldErrors.evidenceUrl && (
                    <span className="aetd-error" role="alert">
                      {fieldErrors.evidenceUrl}
                    </span>
                  )}
                </label>
              </div>

              <label className="aetd-check">
                <input
                  type="checkbox"
                  checked={draft.privacyConfirmed}
                  aria-invalid={Boolean(fieldErrors.privacyConfirmed)}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      privacyConfirmed: e.target.checked,
                    }))
                  }
                />
                <span>
                  I confirm this public barrier note excludes personal
                  disability status, medical diagnoses, contact details, IDs,
                  and precise home locations.
                </span>
              </label>
              {fieldErrors.privacyConfirmed && (
                <span className="aetd-error" role="alert">
                  {fieldErrors.privacyConfirmed}
                </span>
              )}

              <div className="aetd-actions-row">
                <button type="submit" className="aetd-btn">
                  Prepare redacted local draft
                </button>
              </div>
            </form>

            <h3>Prepared local drafts ({preparedReports.length})</h3>
            {preparedReports.length === 0 ? (
              <p className="aetd-note">
                No drafts prepared in this session yet.
              </p>
            ) : (
              <div className="aetd-card-list">
                {preparedReports.map((item) => (
                  <article key={item.checksum} className="aetd-mini-card">
                    <p>
                      <strong>Status:</strong>{' '}
                      <code>{item.submissionState}</code> ·{' '}
                      <strong>Checksum:</strong> <code>{item.checksum}</code>
                    </p>
                    <p>
                      <strong>Area:</strong> {item.generalArea} |{' '}
                      <strong>Listing:</strong> {item.providerName}
                    </p>
                    <p>
                      <strong>Redacted note:</strong> {item.barrierNote}
                    </p>
                    {item.referenceMasked && (
                      <p>
                        <strong>Masked ref:</strong>{' '}
                        <code>{item.referenceMasked}</code>
                      </p>
                    )}
                    <button
                      type="button"
                      className="aetd-btn aetd-btn--secondary"
                      onClick={() => deleteReport(item.checksum)}
                    >
                      Delete draft
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="aetd-panel-sources"
            role="tabpanel"
            aria-labelledby="aetd-tab-sources"
            className="aetd-panel"
          >
            <h2>Authoritative Official Sources &amp; Verification Dates</h2>
            <p className="aetd-note">
              Every listing links back to official government or statutory
              portals with jurisdiction, source owner, and last-verified date.
              Intentionally outdated references remain labelled to demonstrate
              stale-source warnings.
            </p>

            <div className="aetd-state-grid">
              {STATE_PROFILES.map((st) => (
                <article key={st.id} className="aetd-mini-card">
                  <h3>{st.authorityName}</h3>
                  <p>{st.eocNote}</p>
                  <p className="aetd-note">{st.officialContactNote}</p>
                </article>
              ))}
            </div>

            <div className="aetd-table-wrap">
              <table className="aetd-table">
                <thead>
                  <tr>
                    <th scope="col">Source &amp; URL</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Owner</th>
                    <th scope="col">Last verified</th>
                    <th scope="col">Freshness</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const href = safeOfficialUrl(src.url);
                    const f = evaluateFreshness(src.lastVerifiedAt, {
                      referenceDate,
                      agingAfterDays: Math.floor(
                        (src.freshnessSlaDays || 180) / 2,
                      ),
                      staleAfterDays: src.freshnessSlaDays || 180,
                    });
                    return (
                      <tr key={src.id}>
                        <td>
                          <strong>{src.title}</strong>
                          <br />
                          {href ? (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {href}
                            </a>
                          ) : (
                            <span>Invalid URL</span>
                          )}
                          <br />
                          <span className="aetd-note">{src.summary}</span>
                        </td>
                        <td>{src.jurisdiction}</td>
                        <td>{src.owner}</td>
                        <td>{src.lastVerifiedAt}</td>
                        <td>
                          <span
                            className={`aetd-badge aetd-badge--${
                              f.state === 'stale' || f.state === 'unknown'
                                ? 'warning'
                                : 'success'
                            }`}
                          >
                            {f.label}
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
      </div>
    </main>
  );
}
