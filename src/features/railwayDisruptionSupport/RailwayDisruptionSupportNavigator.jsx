import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  GLOSSARY_TERMS,
  NAVIGATOR_META,
  OFFLINE_CARDS,
  OFFICIAL_SOURCES,
  STATION_ADVISORIES,
  SUPPORT_CHANNELS,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildOfflineReferenceText,
  deduplicateNotices,
  evaluateRecordFreshness,
  evaluateSourceFreshness,
  filterAdvisories,
  resolveStationSupport,
  validateLocalNote,
} from './engine.js';
import { SUPPORTED_LANGUAGES, getMessages } from './i18n.js';
import { safeHelplineHref, safeOfficialUrl } from './privacy.js';
import {
  clearStoredNote,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import './navigator.css';

const TAB_KEYS = ['finder', 'channels', 'offline', 'sources', 'glossary'];

const DEFAULT_FILTERS = Object.freeze({
  query: '',
  state: 'all',
  district: 'all',
  stationCode: 'all',
  serviceStatus: 'all',
  category: 'all',
  freshness: 'all',
  accessibilityOnly: false,
  groupDuplicates: true,
});

const STATE_MODE_OPTIONS = [
  'ready',
  'loading',
  'empty',
  'stale',
  'error',
  'unavailable_source',
];

function statusBadgeClass(status) {
  if (status === 'current') return 'rdsn-badge rdsn-badge--current';
  if (status === 'stale') return 'rdsn-badge rdsn-badge--stale';
  if (status === 'unavailable' || status === 'cancelled') {
    return 'rdsn-badge rdsn-badge--unavailable';
  }
  return 'rdsn-badge';
}

export default function RailwayDisruptionSupportNavigator({
  initialAdvisories = STATION_ADVISORIES,
  initialSources = OFFICIAL_SOURCES,
  referenceDate = NAVIGATOR_META.referenceDate,
  initialViewState = 'ready',
}) {
  const initialPersisted = useMemo(() => loadNavigatorState(), []);
  const [language, setLanguage] = useState(initialPersisted.language);
  const [lowBandwidth, setLowBandwidth] = useState(initialPersisted.lowBandwidth);
  const [savedCardIds, setSavedCardIds] = useState(initialPersisted.savedCardIds);
  const [noteDraft, setNoteDraft] = useState(initialPersisted.localNote);
  const [savedNote, setSavedNote] = useState(initialPersisted.localNote);
  const [noteError, setNoteError] = useState('');
  const [noteStatus, setNoteStatus] = useState('');

  const [activeTab, setActiveTab] = useState('finder');
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [copyFeedback, setCopyFeedback] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );

  const tabRefs = useRef([]);
  const t = useMemo(() => getMessages(language), [language]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveNavigatorState({
      savedCardIds,
      localNote: savedNote,
      language,
      lowBandwidth,
    });
  }, [savedCardIds, savedNote, language, lowBandwidth]);

  const sourceMap = useMemo(
    () => new Map(initialSources.map((src) => [src.id, src])),
    [initialSources],
  );

  const audit = useMemo(
    () => buildDatasetAudit(initialAdvisories, initialSources, referenceDate),
    [initialAdvisories, initialSources, referenceDate],
  );

  const effectiveAdvisories = useMemo(() => {
    if (viewState === 'empty') return [];
    if (viewState === 'stale') {
      return initialAdvisories.filter(
        (rec) => evaluateRecordFreshness(rec, sourceMap, referenceDate).status === 'stale',
      );
    }
    if (viewState === 'unavailable_source') {
      return initialAdvisories.filter(
        (rec) => evaluateRecordFreshness(rec, sourceMap, referenceDate).status === 'unavailable',
      );
    }
    return initialAdvisories;
  }, [initialAdvisories, viewState, sourceMap, referenceDate]);

  const dedupResult = useMemo(
    () => deduplicateNotices(effectiveAdvisories),
    [effectiveAdvisories],
  );

  const recordsForFilter = filters.groupDuplicates
    ? dedupResult.records
    : effectiveAdvisories.map((r) => ({ ...r, duplicateCount: 0, duplicateNoticeIds: [] }));

  const statesList = useMemo(
    () => Array.from(new Set(initialAdvisories.map((r) => r.state))).sort(),
    [initialAdvisories],
  );

  const districtsList = useMemo(() => {
    const base =
      filters.state === 'all'
        ? initialAdvisories
        : initialAdvisories.filter((r) => r.state === filters.state);
    return Array.from(new Set(base.map((r) => r.district))).sort();
  }, [initialAdvisories, filters.state]);

  const stationsList = useMemo(() => {
    const base = initialAdvisories.filter((r) => {
      if (filters.state !== 'all' && r.state !== filters.state) return false;
      if (filters.district !== 'all' && r.district !== filters.district) return false;
      return true;
    });
    const map = new Map();
    for (const r of base) {
      map.set(r.stationCode, `${r.stationCode} — ${r.stationName}`);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [initialAdvisories, filters.state, filters.district]);

  const filteredAdvisories = useMemo(
    () => filterAdvisories(recordsForFilter, filters, { sourceMap, referenceDate }),
    [recordsForFilter, filters, sourceMap, referenceDate],
  );

  const offlineBundleText = useMemo(() => {
    const chosen =
      savedCardIds.length > 0
        ? OFFLINE_CARDS.filter((c) => savedCardIds.includes(c.id))
        : OFFLINE_CARDS;
    return buildOfflineReferenceText(chosen, initialSources, {
      referenceDate,
      localNote: savedNote,
    });
  }, [savedCardIds, initialSources, referenceDate, savedNote]);

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function updateFilter(patch) {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if (Object.prototype.hasOwnProperty.call(patch, 'state')) {
        next.district = 'all';
        next.stationCode = 'all';
      } else if (Object.prototype.hasOwnProperty.call(patch, 'district')) {
        next.stationCode = 'all';
      }
      return next;
    });
  }

  function toggleSavedCard(cardId) {
    setSavedCardIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId],
    );
  }

  async function handleCopyText(text, keyLabel) {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setCopyFeedback(`${t.labels.copied}: ${keyLabel}`);
      } else {
        setCopyFeedback(t.labels.copyFailed);
      }
    } catch {
      setCopyFeedback(t.labels.copyFailed);
    }
  }

  function handleDownloadOfflineBundle() {
    const blob = new Blob([offlineBundleText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `railway-disruption-offline-cards-${referenceDate}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function handleSaveNote(event) {
    event.preventDefault();
    const result = validateLocalNote(noteDraft);
    if (!result.ok) {
      setNoteError(result.error);
      setNoteStatus('');
      return;
    }
    setNoteError('');
    setSavedNote(result.sanitized);
    setNoteDraft(result.sanitized);
    setNoteStatus(
      result.redacted
        ? 'Note saved locally after automatically redacting sensitive personal/rail IDs.'
        : 'Note saved locally in this browser only.',
    );
  }

  function handleClearNote() {
    clearStoredNote();
    setNoteDraft('');
    setSavedNote('');
    setNoteError('');
    setNoteStatus('Local note cleared.');
  }

  function renderAdvisoryCard(record) {
    const src = sourceMap.get(record.sourceId);
    const freshness = evaluateRecordFreshness(record, sourceMap, referenceDate);
    const support = resolveStationSupport(record, sourceMap);
    const isCancelled = record.serviceStatus === 'cancelled';
    const cardMod = isCancelled
      ? 'rdsn-card rdsn-card--cancelled'
      : freshness.status === 'unavailable'
        ? 'rdsn-card rdsn-card--unavailable'
        : freshness.status === 'stale'
          ? 'rdsn-card rdsn-card--stale'
          : 'rdsn-card';

    return (
      <article key={record.id} className={cardMod} data-testid={`advisory-${record.id}`}>
        <div className="rdsn-card-header">
          <div>
            <h3 className="rdsn-card-title">{record.title}</h3>
            <p className="rdsn-card-subtitle">
              {record.stationCode} · {record.stationName} ({record.district}, {record.state}) · {record.zone}
            </p>
          </div>
          <div className="rdsn-badges">
            <span className="rdsn-badge">{t.labels.illustrativeBadge}</span>
            {isCancelled && (
              <span className="rdsn-badge rdsn-badge--cancelled">{t.labels.cancelledBadge}</span>
            )}
            <span className={statusBadgeClass(freshness.status)}>
              Freshness: {freshness.status}
            </span>
            {record.duplicateCount > 0 && (
              <span className="rdsn-badge rdsn-badge--duplicate">
                {t.labels.duplicateBadge} (+{record.duplicateCount} grouped)
              </span>
            )}
          </div>
        </div>

        <p style={{ margin: 0, lineHeight: 1.5 }}>{record.summary}</p>

        <dl className="rdsn-meta-list">
          <div>
            <dt>{t.labels.jurisdiction}</dt>
            <dd>{src?.jurisdiction || record.zone}</dd>
          </div>
          <div>
            <dt>{t.labels.lastVerified}</dt>
            <dd>
              {record.lastVerified}
              {freshness.ageDays !== null ? ` (${freshness.ageDays}d ago)` : ''}
            </dd>
          </div>
          <div>
            <dt>{t.labels.owner}</dt>
            <dd>{src?.owner || 'Unverified source owner'}</dd>
          </div>
          <div>
            <dt>{t.labels.sourceUrl}</dt>
            <dd>
              {support.verifiedSourceUrl ? (
                <a
                  className="rdsn-link"
                  href={support.verifiedSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {support.verifiedSourceUrl}
                </a>
              ) : (
                <span>Unavailable</span>
              )}
            </dd>
          </div>
        </dl>

        {!support.contactAvailable ? (
          <div className="rdsn-subbox rdsn-subbox--warning" role="note">
            <h4>{t.labels.unavailableContactTitle}</h4>
            <p style={{ margin: '0 0 0.35rem' }}>{t.labels.unavailableContactBody}</p>
            <ul className="rdsn-list">
              {support.fallbackChannels.map((ch) => (
                <li key={ch.label}>
                  <strong>{ch.label}:</strong>{' '}
                  {ch.kind === 'phone' ? (
                    <a className="rdsn-link" href={safeHelplineHref(ch.value)}>
                      {ch.value}
                    </a>
                  ) : (
                    <a
                      className="rdsn-link"
                      href={safeOfficialUrl(ch.value)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {ch.value}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="rdsn-subbox">
            <h4>Station assistance desk</h4>
            <p style={{ margin: 0 }}>{support.deskLabel}</p>
          </div>
        )}

        <div className="rdsn-subbox">
          <h4>{t.labels.refundTitle}</h4>
          <p style={{ margin: 0 }}>{record.refundGuidance}</p>
        </div>

        <div className="rdsn-subbox">
          <h4>{t.labels.accessibilityTitle}</h4>
          <p style={{ margin: 0 }}>{record.accessibilitySupport}</p>
        </div>

        {record.duplicateCount > 0 && (
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--rdsn-muted)' }}>
            Duplicate IDs grouped into this card: {record.duplicateNoticeIds.join(', ')}
          </p>
        )}

        <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--rdsn-muted)' }}>
          <strong>{t.labels.uncertaintyPrefix}</strong> {record.uncertaintyNote}
        </p>
      </article>
    );
  }

  return (
    <main
      className={`rdsn-root${lowBandwidth ? ' rdsn-low-bw' : ''}`}
      lang={language}
      data-low-bandwidth={lowBandwidth ? 'true' : 'false'}
    >
      <a className="rdsn-skip-link" href="#rdsn-main-content">
        Skip to railway disruption guidance
      </a>
      <div className="rdsn-container">
        <StandardPageHeader
          align="left"
          eyebrow={t.eyebrow}
          badgeText="No live feed · Official links only"
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Railway Disruption Support Navigator' },
          ]}
          title={t.title}
          subtitle={t.subtitle}
        />

        <div className="rdsn-controls-bar" role="region" aria-label="Display and accessibility controls">
          <div className="rdsn-control-group">
            <label className="rdsn-inline-field" htmlFor="rdsn-lang">
              <span>{t.languageLabel}</span>
              <select
                id="rdsn-lang"
                className="rdsn-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className={`rdsn-btn${lowBandwidth ? ' rdsn-btn--active' : ''}`}
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? t.lowBandwidthOn : t.lowBandwidthOff}
            </button>
          </div>

          <div className="rdsn-control-group">
            <label className="rdsn-inline-field" htmlFor="rdsn-view-state">
              <span>{t.stateLabel}</span>
              <select
                id="rdsn-view-state"
                className="rdsn-select"
                value={viewState}
                onChange={(e) => setViewState(e.target.value)}
              >
                {STATE_MODE_OPTIONS.map((mode) => (
                  <option key={mode} value={mode}>
                    {t.stateOptions[mode]}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {!isOnline && (
          <div className="rdsn-callout rdsn-callout--warning" role="status" aria-live="polite">
            {t.offlineBanner}
          </div>
        )}

        <div className="rdsn-callout rdsn-callout--danger" role="note">
          <strong>{t.noLiveFeedTitle}:</strong> {t.noLiveFeedBody}
        </div>

        <div className="rdsn-callout rdsn-callout--info" role="note">
          {t.privacyBanner}
        </div>

        <section className="rdsn-summary-strip" aria-label="Snapshot summary">
          <div className="rdsn-stat-card">
            <span className="rdsn-stat-value">{audit.uniqueRecords}</span>
            <span className="rdsn-stat-label">{t.stats.advisories}</span>
          </div>
          <div className="rdsn-stat-card">
            <span className="rdsn-stat-value">{audit.cancelledCount}</span>
            <span className="rdsn-stat-label">{t.stats.cancelled}</span>
          </div>
          <div className="rdsn-stat-card">
            <span className="rdsn-stat-value">{audit.duplicateRecordsCount}</span>
            <span className="rdsn-stat-label">{t.stats.duplicates}</span>
          </div>
          <div className="rdsn-stat-card">
            <span className="rdsn-stat-value">{audit.unavailableContactsCount}</span>
            <span className="rdsn-stat-label">{t.stats.unavailableContacts}</span>
          </div>
          <div className="rdsn-stat-card">
            <span className="rdsn-stat-value">
              {audit.staleSourcesCount + audit.unavailableSourcesCount}
            </span>
            <span className="rdsn-stat-label">{t.stats.staleOrUnavailable}</span>
          </div>
        </section>

        <div
          id="rdsn-main-content"
          className="rdsn-tablist"
          role="tablist"
          aria-label="Railway disruption support sections"
        >
          {TAB_KEYS.map((key, idx) => (
            <button
              key={key}
              id={`rdsn-tab-${key}`}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === key}
              aria-controls={`rdsn-panel-${key}`}
              tabIndex={activeTab === key ? 0 : -1}
              className="rdsn-tab"
              onClick={() => setActiveTab(key)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t.tabs[key]}
            </button>
          ))}
        </div>

        {activeTab === 'finder' && (
          <section
            id="rdsn-panel-finder"
            role="tabpanel"
            aria-labelledby="rdsn-tab-finder"
          >
            {viewState === 'stale' && (
              <div className="rdsn-callout rdsn-callout--warning" role="status">
                <strong>{t.staleBannerTitle}:</strong> {t.staleBannerBody}
              </div>
            )}

            {viewState === 'unavailable_source' && (
              <div className="rdsn-callout rdsn-callout--danger" role="alert">
                <strong>{t.unavailableSourceBannerTitle}:</strong> {t.unavailableSourceBannerBody}
              </div>
            )}

            {viewState === 'loading' ? (
              <LoadingState
                title={t.loadingState.title}
                message={t.loadingState.message}
              />
            ) : viewState === 'error' ? (
              <ErrorState
                title={t.errorState.title}
                message={t.errorState.message}
                errorCode="FEED_UNAVAILABLE"
                retryLabel={t.labels.retry}
                retryCount={retryCount}
                onRetry={() => {
                  setRetryCount((c) => c + 1);
                  setViewState('ready');
                }}
                fallbackContent={
                  <div className="rdsn-subbox" style={{ marginTop: '0.75rem' }}>
                    <h4>Verified offline fallback channels</h4>
                    <p style={{ margin: 0 }}>
                      Call <strong>139</strong> (RailMadad / Indian Railways) or{' '}
                      <strong>112</strong> (ERSS life-safety emergency). Open the{' '}
                      <em>Offline Reference Cards</em> tab to view or download bundled cards.
                    </p>
                  </div>
                }
              />
            ) : (
              <>
                <div className="rdsn-filter-panel">
                  <div className="rdsn-filter-grid">
                    <label className="rdsn-field rdsn-field--wide" htmlFor="rdsn-search">
                      <span>{t.filters.searchLabel}</span>
                      <input
                        id="rdsn-search"
                        type="search"
                        className="rdsn-input"
                        value={filters.query}
                        placeholder={t.filters.searchPlaceholder}
                        onChange={(e) => updateFilter({ query: e.target.value })}
                      />
                    </label>

                    <label className="rdsn-field" htmlFor="rdsn-state">
                      <span>{t.filters.stateLabel}</span>
                      <select
                        id="rdsn-state"
                        className="rdsn-select"
                        value={filters.state}
                        onChange={(e) => updateFilter({ state: e.target.value })}
                      >
                        <option value="all">{t.filters.allOption}</option>
                        {statesList.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="rdsn-field" htmlFor="rdsn-district">
                      <span>{t.filters.districtLabel}</span>
                      <select
                        id="rdsn-district"
                        className="rdsn-select"
                        value={filters.district}
                        onChange={(e) => updateFilter({ district: e.target.value })}
                      >
                        <option value="all">{t.filters.allOption}</option>
                        {districtsList.map((dist) => (
                          <option key={dist} value={dist}>
                            {dist}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="rdsn-field" htmlFor="rdsn-station">
                      <span>{t.filters.stationLabel}</span>
                      <select
                        id="rdsn-station"
                        className="rdsn-select"
                        value={filters.stationCode}
                        onChange={(e) => updateFilter({ stationCode: e.target.value })}
                      >
                        <option value="all">{t.filters.allOption}</option>
                        {stationsList.map(([code, label]) => (
                          <option key={code} value={code}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="rdsn-field" htmlFor="rdsn-service-status">
                      <span>{t.filters.serviceStatusLabel}</span>
                      <select
                        id="rdsn-service-status"
                        className="rdsn-select"
                        value={filters.serviceStatus}
                        onChange={(e) => updateFilter({ serviceStatus: e.target.value })}
                      >
                        <option value="all">{t.filters.allOption}</option>
                        <option value="cancelled">Cancelled service</option>
                        <option value="delayed">Delayed</option>
                        <option value="diverted">Diverted</option>
                        <option value="unknown">Status unknown / unavailable</option>
                      </select>
                    </label>

                    <label className="rdsn-field" htmlFor="rdsn-freshness">
                      <span>{t.filters.freshnessLabel}</span>
                      <select
                        id="rdsn-freshness"
                        className="rdsn-select"
                        value={filters.freshness}
                        onChange={(e) => updateFilter({ freshness: e.target.value })}
                      >
                        <option value="all">{t.filters.allOption}</option>
                        <option value="current">Current</option>
                        <option value="stale">Stale (&gt;7 days)</option>
                        <option value="unavailable">Unavailable source</option>
                      </select>
                    </label>
                  </div>

                  <div className="rdsn-filter-toggles">
                    <label className="rdsn-checkbox" htmlFor="rdsn-group-dups">
                      <input
                        id="rdsn-group-dups"
                        type="checkbox"
                        checked={filters.groupDuplicates}
                        onChange={(e) => updateFilter({ groupDuplicates: e.target.checked })}
                      />
                      <span>{t.filters.groupDuplicates}</span>
                    </label>

                    <label className="rdsn-checkbox" htmlFor="rdsn-a11y-only">
                      <input
                        id="rdsn-a11y-only"
                        type="checkbox"
                        checked={filters.accessibilityOnly}
                        onChange={(e) => updateFilter({ accessibilityOnly: e.target.checked })}
                      />
                      <span>{t.filters.accessibilityOnly}</span>
                    </label>

                    <button
                      type="button"
                      className="rdsn-btn"
                      onClick={() => {
                        setFilters(DEFAULT_FILTERS);
                        if (viewState === 'empty') setViewState('ready');
                      }}
                    >
                      {t.filters.resetButton}
                    </button>
                  </div>
                </div>

                {filteredAdvisories.length === 0 ? (
                  <EmptyState
                    title={t.emptyState.title}
                    message={t.emptyState.message}
                    actionLabel={t.filters.resetButton}
                    onAction={() => {
                      setFilters(DEFAULT_FILTERS);
                      if (viewState !== 'ready') setViewState('ready');
                    }}
                    provenanceNote={`Snapshot review date: ${referenceDate}. Helpline 139 remains available for live enquiries.`}
                  />
                ) : (
                  <div className="rdsn-card-grid">
                    {filteredAdvisories.map((rec) => renderAdvisoryCard(rec))}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'channels' && (
          <section
            id="rdsn-panel-channels"
            role="tabpanel"
            aria-labelledby="rdsn-tab-channels"
          >
            <div className="rdsn-card-grid">
              {SUPPORT_CHANNELS.map((ch) => {
                const src = sourceMap.get(ch.sourceId);
                const href = safeOfficialUrl(src?.url);
                const tel = safeHelplineHref(ch.phone || '');
                return (
                  <article key={ch.id} className="rdsn-card">
                    <div className="rdsn-card-header">
                      <div>
                        <h3 className="rdsn-card-title">{ch.title}</h3>
                        <p className="rdsn-card-subtitle">{ch.jurisdiction}</p>
                      </div>
                      <span className="rdsn-badge">{ch.category}</span>
                    </div>
                    <p style={{ margin: 0, lineHeight: 1.5 }}>{ch.summary}</p>
                    <dl className="rdsn-meta-list">
                      <div>
                        <dt>Helpline</dt>
                        <dd>
                          {tel ? (
                            <a className="rdsn-link" href={tel}>
                              {ch.phone}
                            </a>
                          ) : (
                            <span>Online / portal only</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>{t.labels.lastVerified}</dt>
                        <dd>{src?.lastVerified || 'Unverified'}</dd>
                      </div>
                      <div>
                        <dt>{t.labels.sourceUrl}</dt>
                        <dd>
                          {href ? (
                            <a
                              className="rdsn-link"
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {href}
                            </a>
                          ) : (
                            <span>Unavailable</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Availability note</dt>
                        <dd>{ch.availabilityNote}</dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'offline' && (
          <section
            id="rdsn-panel-offline"
            role="tabpanel"
            aria-labelledby="rdsn-tab-offline"
          >
            <div className="rdsn-controls-bar rdsn-no-print">
              <div className="rdsn-control-group">
                <button
                  type="button"
                  className="rdsn-btn rdsn-btn--primary"
                  onClick={handleDownloadOfflineBundle}
                >
                  {t.labels.downloadCards}
                </button>
                <button
                  type="button"
                  className="rdsn-btn"
                  onClick={() => handleCopyText(offlineBundleText, 'Offline card bundle')}
                >
                  {t.labels.copyCard}
                </button>
                <button
                  type="button"
                  className="rdsn-btn"
                  onClick={() => window.print()}
                >
                  {t.labels.printCards}
                </button>
              </div>
              {copyFeedback && (
                <span role="status" aria-live="polite" style={{ fontSize: '0.86rem' }}>
                  {copyFeedback}
                </span>
              )}
            </div>

            <div className="rdsn-card-grid">
              {OFFLINE_CARDS.map((card) => {
                const src = sourceMap.get(card.sourceId);
                const href = safeOfficialUrl(src?.url);
                const isSaved = savedCardIds.includes(card.id);
                return (
                  <article key={card.id} className="rdsn-card">
                    <div className="rdsn-card-header">
                      <div>
                        <h3 className="rdsn-card-title">{card.title}</h3>
                        <p className="rdsn-card-subtitle">
                          {card.audience} · {card.jurisdiction}
                        </p>
                      </div>
                      {isSaved && (
                        <span className="rdsn-badge rdsn-badge--current">
                          {t.labels.savedCard}
                        </span>
                      )}
                    </div>
                    <ul className="rdsn-list">
                      {card.bullets.map((bullet) => (
                        <li key={bullet}>{bullet}</li>
                      ))}
                    </ul>
                    <dl className="rdsn-meta-list">
                      <div>
                        <dt>{t.labels.lastVerified}</dt>
                        <dd>{card.lastVerified}</dd>
                      </div>
                      <div>
                        <dt>{t.labels.sourceUrl}</dt>
                        <dd>
                          {href ? (
                            <a
                              className="rdsn-link"
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {href}
                            </a>
                          ) : (
                            <span>Unavailable</span>
                          )}
                        </dd>
                      </div>
                    </dl>
                    <div className="rdsn-control-group rdsn-no-print">
                      <button
                        type="button"
                        className="rdsn-btn"
                        aria-pressed={isSaved}
                        onClick={() => toggleSavedCard(card.id)}
                      >
                        {isSaved ? t.labels.removeCard : t.labels.saveCard}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <form className="rdsn-note-form rdsn-no-print" onSubmit={handleSaveNote} noValidate>
              <label className="rdsn-field" htmlFor="rdsn-local-note">
                <span>{t.labels.localNoteTitle}</span>
                <span style={{ fontWeight: 400, color: 'var(--rdsn-muted)' }}>
                  {t.labels.localNoteHint}
                </span>
                <textarea
                  id="rdsn-local-note"
                  className="rdsn-textarea"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  aria-invalid={noteError ? 'true' : 'false'}
                  aria-describedby={noteError ? 'rdsn-note-error' : undefined}
                  placeholder="Example: Check NTES before leaving; confirm lift at Station Master desk."
                />
              </label>
              {noteError && (
                <p id="rdsn-note-error" className="rdsn-error-text" role="alert">
                  {noteError}
                </p>
              )}
              {noteStatus && (
                <p role="status" aria-live="polite" style={{ margin: 0, fontSize: '0.88rem' }}>
                  {noteStatus}
                </p>
              )}
              <div className="rdsn-control-group">
                <button type="submit" className="rdsn-btn rdsn-btn--primary">
                  {t.labels.saveNote}
                </button>
                <button type="button" className="rdsn-btn" onClick={handleClearNote}>
                  {t.labels.clearNote}
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'sources' && (
          <section
            id="rdsn-panel-sources"
            role="tabpanel"
            aria-labelledby="rdsn-tab-sources"
          >
            <div className="rdsn-table-wrap">
              <table className="rdsn-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">{t.labels.owner}</th>
                    <th scope="col">{t.labels.jurisdiction}</th>
                    <th scope="col">{t.labels.lastVerified}</th>
                    <th scope="col">Status</th>
                    <th scope="col">URL &amp; Uncertainty Note</th>
                  </tr>
                </thead>
                <tbody>
                  {initialSources.map((src) => {
                    const freshness = evaluateSourceFreshness(src, referenceDate);
                    const href = safeOfficialUrl(src.url);
                    return (
                      <tr key={src.id}>
                        <td><strong>{src.name}</strong></td>
                        <td>{src.owner}</td>
                        <td>{src.jurisdiction}</td>
                        <td>
                          {src.lastVerified}
                          {freshness.ageDays !== null ? ` (${freshness.ageDays}d)` : ''}
                        </td>
                        <td>
                          <span className={statusBadgeClass(freshness.status)}>
                            {freshness.status}
                          </span>
                        </td>
                        <td>
                          {href ? (
                            <a
                              className="rdsn-link"
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {href}
                            </a>
                          ) : (
                            <span>Unavailable</span>
                          )}
                          <div style={{ marginTop: '0.25rem', color: 'var(--rdsn-muted)' }}>
                            {src.uncertaintyNote}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'glossary' && (
          <section
            id="rdsn-panel-glossary"
            role="tabpanel"
            aria-labelledby="rdsn-tab-glossary"
          >
            <div className="rdsn-card-grid">
              {GLOSSARY_TERMS.map((item) => {
                const src = sourceMap.get(item.sourceId);
                const href = safeOfficialUrl(src?.url);
                return (
                  <article key={item.key} className="rdsn-card">
                    <h3 className="rdsn-card-title">{item.term}</h3>
                    <p style={{ margin: 0, lineHeight: 1.5 }}>{item.meaning}</p>
                    <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--rdsn-muted)' }}>
                      {t.labels.jurisdiction}: {src?.jurisdiction || 'National'} ·{' '}
                      {t.labels.lastVerified}: {src?.lastVerified || 'Unverified'}
                      {href ? (
                        <>
                          {' · '}
                          <a
                            className="rdsn-link"
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {href}
                          </a>
                        </>
                      ) : null}
                    </p>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
