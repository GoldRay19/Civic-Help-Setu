/**
 * @file LandslideAdvisoryTracker.jsx
 * @description Main accessible, responsive, low-bandwidth workspace for Issue #8032:
 * Landslide Advisory and Road Closure Public Information Tracker.
 *
 * - Reuses StandardPageHeader and AsyncStatePanel (Loading, Empty, Error/Retry).
 * - Consolidates official landslide advisories, public road closures, district
 *   control-room contacts, and relief information without inventing contacts or ETAs.
 * - Never generates hazard predictions or recommends routes from unverified data.
 * - Supports time-bounded local authority demo notices and privacy-safe resident flags.
 * - Covers loading, empty, stale-data, error, and unavailable-source states.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CONTROL_ROOM_AND_RELIEF_RECORDS,
  INITIAL_NOTICES,
  SAFETY_AND_SCOPE_RULES,
} from './catalog.js';
import {
  CATALOG_VERSION,
  DEFAULT_AS_OF_DATE,
  DEFAULT_AS_OF_ISO,
  VIEW_TABS,
  normalizeAsOfDate,
  normalizeAsOfIso,
} from './schema.js';
import {
  buildAccessibleAlertSummary,
  buildCsvExport,
  buildJsonExport,
  buildLowBandwidthTextSummary,
  createResidentFlag,
  detectConflictingNotices,
  evaluateNoticeFreshness,
  filterNotices,
  formatIstTimestamp,
  publishTimeBoundedNotice,
} from './trackerEngine.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import {
  AuthorityPublishPanel,
  ControlRoomsAndReliefPanel,
  ResidentFlagsPanel,
  SourcesAndOwnershipPanel,
  AdvisoriesAndClosuresPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const QUICK_DIAL_ITEMS = Object.freeze([
  Object.freeze({ number: '112', label: 'Rescue / Police / Fire / Ambulance' }),
  Object.freeze({ number: '1070', label: 'State Disaster Control Room (SDMA)' }),
  Object.freeze({ number: '1077', label: 'District Disaster Control Room (DDMA)' }),
  Object.freeze({ number: '108', label: 'Ambulance Transport' }),
  Object.freeze({ number: '101', label: 'Fire & Rescue' }),
]);

export default function LandslideAdvisoryTracker({
  asOfIso = DEFAULT_AS_OF_ISO,
  asOfDate = DEFAULT_AS_OF_DATE,
  initialStatus = 'ready',
  initialErrorMessage = '',
  initialNotices = INITIAL_NOTICES,
  initialControlRelief = CONTROL_ROOM_AND_RELIEF_RECORDS,
  initialFlags,
  loadTracker = null,
}) {
  const safeAsOfIso = normalizeAsOfIso(asOfIso);
  const safeAsOfDate = normalizeAsOfDate(asOfDate);
  const stored = useMemo(() => loadTrackerState(), []);

  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialErrorMessage);
  const [retryCount, setRetryCount] = useState(0);
  const [activeTab, setActiveTab] = useState('advisories');
  const [lowBandwidthMode, setLowBandwidthMode] = useState(stored.state.lowBandwidthMode);
  const [consentToStore, setConsentToStore] = useState(stored.state.consentToStoreLocally);
  const [storageNotice, setStorageNotice] = useState(stored.storageNotice);
  const [filters, setFilters] = useState(stored.state.filters);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  const [notices, setNotices] = useState(() => {
    const localDrafts = stored.state.localAuthorityNotices || [];
    return localDrafts.length > 0 ? [...localDrafts, ...initialNotices] : initialNotices;
  });
  const [controlRelief, setControlRelief] = useState(initialControlRelief);
  const [localFlags, setLocalFlags] = useState(() =>
    Array.isArray(initialFlags) ? initialFlags : stored.state.localFlags,
  );

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const persistIfConsented = useCallback(
    (nextConsent, nextLowBw, nextFilters, nextFlags, nextNotices) => {
      const localAuthorityNotices = nextNotices.filter(
        (item) => item.dataKind === 'authority_local_draft',
      );
      const res = saveTrackerState({
        consentToStoreLocally: nextConsent,
        lowBandwidthMode: nextLowBw,
        filters: nextFilters,
        localFlags: nextFlags,
        localAuthorityNotices,
      });
      setStorageNotice(res.storageNotice);
    },
    [],
  );

  const conflictInfo = useMemo(() => detectConflictingNotices(notices), [notices]);

  const alertSummary = useMemo(
    () =>
      buildAccessibleAlertSummary(notices, conflictInfo, {
        district: filters.district,
        asOfIso: safeAsOfIso,
      }),
    [notices, conflictInfo, filters.district, safeAsOfIso],
  );

  const filteredNotices = useMemo(
    () => filterNotices(notices, filters, conflictInfo.conflictsByNoticeId, safeAsOfIso),
    [notices, filters, conflictInfo.conflictsByNoticeId, safeAsOfIso],
  );

  const staleRecordCount = useMemo(
    () =>
      notices.filter((item) => {
        const freshness = evaluateNoticeFreshness(item, safeAsOfIso);
        return freshness.state === 'stale' || freshness.state === 'expired';
      }).length,
    [notices, safeAsOfIso],
  );

  const txtExport = useMemo(
    () =>
      buildLowBandwidthTextSummary({
        notices,
        controlRelief,
        conflictInfo,
        district: filters.district,
        asOfIso: safeAsOfIso,
      }),
    [notices, controlRelief, conflictInfo, filters.district, safeAsOfIso],
  );

  const csvExport = useMemo(
    () => buildCsvExport(notices, conflictInfo.conflictsByNoticeId, safeAsOfIso),
    [notices, conflictInfo.conflictsByNoticeId, safeAsOfIso],
  );

  const jsonExport = useMemo(
    () =>
      buildJsonExport({
        notices,
        controlRelief,
        conflictInfo,
        asOfIso: safeAsOfIso,
      }),
    [notices, controlRelief, conflictInfo, safeAsOfIso],
  );

  function handleFilterChange(patch) {
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      persistIfConsented(consentToStore, lowBandwidthMode, next, localFlags, notices);
      return next;
    });
  }

  function handleClearFilters() {
    const cleared = {
      query: '',
      state: 'all',
      district: 'all',
      recordType: 'all',
      status: 'all',
      freshness: 'all',
    };
    setFilters(cleared);
    persistIfConsented(consentToStore, lowBandwidthMode, cleared, localFlags, notices);
    setLiveAnnouncement('All notice filters reset.');
  }

  function handleToggleLowBandwidth() {
    setLowBandwidthMode((prev) => {
      const next = !prev;
      persistIfConsented(consentToStore, next, filters, localFlags, notices);
      setLiveAnnouncement(next ? 'Low-bandwidth mode enabled.' : 'Standard layout enabled.');
      return next;
    });
  }

  function handlePublishNotice(draft) {
    const result = publishTimeBoundedNotice(notices, draft, { asOfIso: safeAsOfIso });
    if (result.ok) {
      setNotices(result.notices);
      persistIfConsented(
        consentToStore,
        lowBandwidthMode,
        filters,
        localFlags,
        result.notices,
      );
      setLiveAnnouncement(`Published local demo notice ${result.publishedNotice.noticeCode}.`);
    }
    return result;
  }

  function handleAddFlag(draft) {
    const result = createResidentFlag(localFlags, draft, { asOfIso: safeAsOfIso });
    if (result.ok) {
      setLocalFlags(result.flags);
      persistIfConsented(consentToStore, lowBandwidthMode, filters, result.flags, notices);
      setLiveAnnouncement('Unverified resident flag saved locally. Official status unchanged.');
    }
    return result;
  }

  function handleRemoveFlag(id) {
    setLocalFlags((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistIfConsented(consentToStore, lowBandwidthMode, filters, next, notices);
      return next;
    });
    setLiveAnnouncement('Local resident flag removed.');
  }

  function handleToggleConsent(checked) {
    setConsentToStore(checked);
    persistIfConsented(checked, lowBandwidthMode, filters, localFlags, notices);
    setLiveAnnouncement(
      checked
        ? 'Opt-in browser storage enabled for non-sensitive filters and redacted notes.'
        : 'Browser storage disabled and saved browser data cleared.',
    );
  }

  function handleClearLocalData() {
    clearTrackerState();
    const clearedFilters = {
      query: '',
      state: 'all',
      district: 'all',
      recordType: 'all',
      status: 'all',
      freshness: 'all',
    };
    setConsentToStore(false);
    setLowBandwidthMode(false);
    setFilters(clearedFilters);
    setLocalFlags([]);
    setNotices((prev) => prev.filter((item) => item.dataKind !== 'authority_local_draft'));
    setStorageNotice('');
    setLiveAnnouncement('All local flags, drafts, and saved browser preferences cleared.');
  }

  const handleRefresh = useCallback(async () => {
    if (typeof loadTracker !== 'function') {
      setStatus('ready');
      setErrorMessage('');
      setLiveAnnouncement('Loaded local reference catalog snapshot.');
      return;
    }

    setStatus('loading');
    setErrorMessage('');
    try {
      const response = await loadTracker();
      if (response?.status === 'unavailable') {
        setStatus('unavailable');
        setErrorMessage(
          response.message || 'Official upstream notice feeds are currently unavailable.',
        );
        return;
      }
      if (Array.isArray(response?.notices)) setNotices(response.notices);
      if (Array.isArray(response?.controlRelief)) setControlRelief(response.controlRelief);
      setStatus('ready');
      setLiveAnnouncement('Tracker data refreshed.');
    } catch {
      setRetryCount((prev) => prev + 1);
      setStatus('error');
      setErrorMessage(
        'Could not reach the notice source. Emergency shortcodes 112, 1070, and 1077 remain usable.',
      );
    }
  }, [loadTracker]);

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % VIEW_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + VIEW_TABS.length) % VIEW_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = VIEW_TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(VIEW_TABS[nextIndex].key);
    tabRefs.current[nextIndex]?.focus();
  }

  return (
    <main className={`lat-page${lowBandwidthMode ? ' lat-page--low-bw' : ''}`}>
      <a href="#lat-workspace" className="lat-skip-link">
        Skip to tracker workspace
      </a>

      <StandardPageHeader
        eyebrow="District Public Information Tracker"
        badgeText="No Live Feed Connected"
        badgeType="warning"
        align="left"
        title="Landslide Advisory & Road Closure Public Information Tracker"
        subtitle="District-level public reference consolidating sourced landslide advisories, road closures, control-room shortcodes, and relief guidance — with stale-closure warnings, conflict checks, and zero hazard predictions or unverified route suggestions."
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Landslide Advisory & Road Closure Tracker' },
        ]}
      >
        <button
          type="button"
          className="lat-btn lat-btn--secondary"
          aria-pressed={lowBandwidthMode}
          onClick={handleToggleLowBandwidth}
        >
          {lowBandwidthMode ? 'Exit Low-Bandwidth Mode' : 'Low-Bandwidth Compact Mode'}
        </button>
        {typeof loadTracker === 'function' && (
          <button type="button" className="lat-btn lat-btn--ghost" onClick={handleRefresh}>
            Refresh Sources
          </button>
        )}
      </StandardPageHeader>

      <section className="lat-quick-dial" aria-label="Emergency and disaster control room quick dial">
        <p className="lat-quick-dial__title">
          Not a Government Service · Dial directly for life-safety rescue or active road verification
        </p>
        {QUICK_DIAL_ITEMS.map((item) => (
          <a key={item.number} href={`tel:${item.number}`} className="lat-quick-dial__item">
            <strong>{item.number}</strong>
            <span>{item.label}</span>
          </a>
        ))}
      </section>

      <section
        className="lat-summary-banner"
        role="region"
        aria-label="Accessible alert summary"
      >
        <p className="lat-summary-banner__text">{alertSummary.summaryText}</p>
        <div className="lat-badges">
          <span className="lat-chip">Reference clock: {formatIstTimestamp(safeAsOfIso)}</span>
          <span className="lat-chip">Catalog: {CATALOG_VERSION}</span>
          <span className="lat-chip">Live feeds: Not connected</span>
        </div>
      </section>

      <div className="lat-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {!isOnline && (
        <div className="lat-callout lat-callout--warning" role="alert">
          You appear to be offline. Local controls and downloaded summaries stay readable, but
          official government portals cannot be checked right now.
        </div>
      )}

      {staleRecordCount > 0 && status === 'ready' && (
        <div className="lat-callout lat-callout--warning" role="status">
          <strong>Stale or expired data present:</strong> {staleRecordCount} notice
          {staleRecordCount === 1 ? ' is' : 's are'} past the freshness window or validUntil expiry
          and must be re-verified on the linked official portal or via 1077 before travelling.
        </div>
      )}

      <section className="lat-rules" aria-label="Scope, safety, and privacy guardrails">
        {SAFETY_AND_SCOPE_RULES.map((rule) => (
          <article key={rule.id} className="lat-rule">
            <strong>{rule.title}</strong>
            <p>{rule.detail}</p>
          </article>
        ))}
      </section>

      <div id="lat-workspace">
        {status === 'loading' && (
          <LoadingState
            title="Loading district advisories and road closures"
            message="Checking official reference records, freshness windows, and conflict status..."
          />
        )}

        {status === 'error' && (
          <ErrorState
            title="Unable to load upstream notice sources"
            message={errorMessage || 'Notice feed failed to respond.'}
            errorCode="SOURCE_LOAD_ERROR"
            retryCount={retryCount}
            maxRetries={3}
            onRetry={handleRefresh}
            fallbackContent={
              <p className="lat-muted">
                Emergency fallback: call 112 (all-in-one), 1070 (State SDMA), or 1077 (District
                DDMA).
              </p>
            }
          />
        )}

        {status === 'unavailable' && (
          <section className="lat-card lat-notice--flagged" role="status">
            <h2 className="lat-h2">Official Sources Currently Unavailable</h2>
            <p>
              {errorMessage ||
                'No live official landslide advisory or district road-closure feed is reachable right now. Civic Help Setu does not invent status, reopening timelines, or detour suggestions.'}
            </p>
            <div className="lat-actions">
              <button type="button" className="lat-btn lat-btn--primary" onClick={handleRefresh}>
                Check Again
              </button>
              <a href="tel:1077" className="lat-btn lat-btn--secondary">
                Call District DDMA (1077)
              </a>
              <a href="tel:112" className="lat-btn lat-btn--ghost">
                Call Emergency (112)
              </a>
            </div>
          </section>
        )}

        {status === 'ready' && (
          <>
            <div className="lat-tablist" role="tablist" aria-label="Tracker sections">
              {VIEW_TABS.map((tab, index) => {
                const selected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`lat-tab-${tab.key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`lat-panel-${tab.key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`lat-tab${selected ? ' lat-tab--active' : ''}`}
                    onClick={() => setActiveTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeTab === 'advisories' && (
              <div
                id="lat-panel-advisories"
                role="tabpanel"
                aria-labelledby="lat-tab-advisories"
              >
                <AdvisoriesAndClosuresPanel
                  notices={notices}
                  filteredNotices={filteredNotices}
                  conflictsByNoticeId={conflictInfo.conflictsByNoticeId}
                  conflictGroups={conflictInfo.conflictGroups}
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  onClearFilters={handleClearFilters}
                  lowBandwidthMode={lowBandwidthMode}
                  asOfIso={safeAsOfIso}
                />
              </div>
            )}

            {activeTab === 'control_relief' && (
              <div
                id="lat-panel-control_relief"
                role="tabpanel"
                aria-labelledby="lat-tab-control_relief"
              >
                <ControlRoomsAndReliefPanel
                  records={controlRelief}
                  asOfDate={safeAsOfDate}
                />
              </div>
            )}

            {activeTab === 'publish' && (
              <div id="lat-panel-publish" role="tabpanel" aria-labelledby="lat-tab-publish">
                <AuthorityPublishPanel
                  notices={notices}
                  onPublishNotice={handlePublishNotice}
                  asOfIso={safeAsOfIso}
                />
              </div>
            )}

            {activeTab === 'flags' && (
              <div id="lat-panel-flags" role="tabpanel" aria-labelledby="lat-tab-flags">
                <ResidentFlagsPanel
                  localFlags={localFlags}
                  onAddFlag={handleAddFlag}
                  onRemoveFlag={handleRemoveFlag}
                  consentToStore={consentToStore}
                  onToggleConsent={handleToggleConsent}
                  onClearLocalData={handleClearLocalData}
                  storageNotice={storageNotice}
                />
              </div>
            )}

            {activeTab === 'sources' && (
              <div id="lat-panel-sources" role="tabpanel" aria-labelledby="lat-tab-sources">
                <SourcesAndOwnershipPanel
                  asOfDate={safeAsOfDate}
                  txtExport={txtExport}
                  csvExport={csvExport}
                  jsonExport={jsonExport}
                />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
