/**
 * Dam Release & Downstream Flood Warning Public Information Hub (#8096).
 *
 * Standalone Learn route auto-discovered at `/learn/dam-release-flood-warning-hub`.
 * Integrates cleanly with Civic Help Setu's LanguageContext (when mounted inside
 * the app shell), SourceCard, safeContent/dataMinimization helpers, and CSS tokens.
 *
 * Defaults to a strict zero-fabrication official view (no live feed connected).
 * Illustrative scenario records can be loaded explicitly for testing/demo of
 * expiry, revisions, staleness, overlapping jurisdictions, contradictions,
 * unavailable sources, and redaction.
 */

import { Component, useCallback, useContext, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import {
  EvacuationPanel,
  NoticesPanel,
  OfflineExportPanel,
  ReportDraftPanel,
  SourcesPanel,
  StatusBanners,
} from './HubPanels.jsx';
import {
  buildHubSummaryMetrics,
  buildOfflinePlainTextExport,
  detectNoticeConflicts,
  detectOverlappingJurisdictions,
  fetchOfficialNoticesFeed,
  filterNoticesForDistrict,
  filterPubliclyApprovedNotices,
  getBasinOptions,
  resolveDistrictContext,
} from './noticeEngine.js';
import { buildRedactedCorrectionDraft } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  FRESHNESS_THRESHOLDS_DAYS,
  validateCorrectionDraftInput,
  validateDistrictSelection,
} from './schema.js';
import {
  ILLUSTRATIVE_SCENARIO_NOTICES,
  OFFICIAL_NATIONAL_SOURCES,
  STATE_PROFILES,
} from './sources.js';
import { clearOfflineSnapshot, loadOfflineSnapshot, saveOfflineSnapshot } from './storage.js';
import { HUB_LANGUAGES, getHubCopy } from './translations.js';
import './workspace.css';

const TAB_ORDER = ['notices', 'sources', 'evacuation', 'offline', 'report'];

function subscribeOnlineStatus(callback) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getOnlineSnapshot() {
  if (typeof navigator === 'undefined' || typeof navigator.onLine !== 'boolean') return true;
  return navigator.onLine;
}

function getServerOnlineSnapshot() {
  return true;
}

class HubErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message ? String(error.message) : 'Unexpected error',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="drfw-page" role="alert">
          <div className="drfw-state-card drfw-state-card--error">
            <h1>Dam Release &amp; Downstream Flood Warning Hub</h1>
            <p>Unable to render this view ({this.state.message}). No personal data left your browser.</p>
            <button
              type="button"
              className="drfw-btn drfw-btn--primary"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (this.props.onReset) this.props.onReset();
              }}
            >
              Reset hub
            </button>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

function HubInner({
  initialNotices = [],
  initialDatasetMode = 'official',
  initialLanguage,
  initialPlainLanguage,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  initialError = null,
  staleThresholds = FRESHNESS_THRESHOLDS_DAYS,
  loadNoticesFn = fetchOfficialNoticesFeed,
  storage,
}) {
  const langCtx = useContext(LanguageContext);
  const [loadedOffline] = useState(() => loadOfflineSnapshot(storage));

  const [language, setLanguage] = useState(
    () => initialLanguage || langCtx?.language || 'en',
  );
  const [isPlainLanguage, setIsPlainLanguage] = useState(
    () => (initialPlainLanguage !== undefined ? initialPlainLanguage : Boolean(langCtx?.isPlainLanguage)),
  );
  const [lowBandwidth, setLowBandwidth] = useState(() => loadedOffline.state.lowBandwidth);
  const [referenceDate] = useState(initialReferenceDate);

  const [datasetMode, setDatasetMode] = useState(
    () => (initialNotices.length > 0 ? initialDatasetMode : 'official'),
  );
  const [rawNotices, setRawNotices] = useState(() => initialNotices);
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);

  const [filters, setFilters] = useState(() => {
    const valid = validateDistrictSelection(
      {
        stateCode: loadedOffline.state.selectedState,
        district: loadedOffline.state.selectedDistrict,
      },
      STATE_PROFILES,
    );
    return {
      stateCode: valid.stateCode,
      district: valid.district,
      basin: 'ALL',
      noticeType: 'ALL',
      query: '',
      includeHistory: true,
      staleOnly: false,
    };
  });

  const [activeTab, setActiveTab] = useState('notices');
  const [selectedNoticeId, setSelectedNoticeId] = useState(null);
  const [offlineSnapshot, setOfflineSnapshot] = useState(() =>
    loadedOffline.state.savedAt ? loadedOffline.state : null,
  );
  const [storageNotice, setStorageNotice] = useState(loadedOffline.notice);

  const [draftForm, setDraftForm] = useState({
    sourceId: OFFICIAL_NATIONAL_SOURCES[0].id,
    reason: 'stale_notice',
    observedDate: '',
    proposedUrl: '',
    summary: '',
  });
  const [draftErrors, setDraftErrors] = useState({});
  const [generatedDraft, setGeneratedDraft] = useState(null);
  const [copyStatus, setCopyStatus] = useState('');

  const tabRefs = useRef([]);
  const isOnline = useSyncExternalStore(
    subscribeOnlineStatus,
    getOnlineSnapshot,
    getServerOnlineSnapshot,
  );

  const copy = useMemo(() => getHubCopy(language), [language]);

  const approvedBundle = useMemo(
    () => filterPubliclyApprovedNotices(rawNotices),
    [rawNotices],
  );
  const approvedNotices = approvedBundle.notices;

  const selectedStateProfile = useMemo(
    () => STATE_PROFILES.find((p) => p.code === filters.stateCode) || null,
    [filters.stateCode],
  );

  const basinOptions = useMemo(
    () => getBasinOptions(approvedNotices),
    [approvedNotices],
  );

  const filteredNotices = useMemo(
    () =>
      filterNoticesForDistrict(approvedNotices, filters, {
        referenceDate,
        thresholds: staleThresholds,
      }),
    [approvedNotices, filters, referenceDate, staleThresholds],
  );

  const conflicts = useMemo(
    () => detectNoticeConflicts(filteredNotices, referenceDate, staleThresholds),
    [filteredNotices, referenceDate, staleThresholds],
  );

  const overlaps = useMemo(
    () => detectOverlappingJurisdictions(filteredNotices),
    [filteredNotices],
  );

  const metrics = useMemo(
    () =>
      buildHubSummaryMetrics(filteredNotices, approvedNotices, {
        referenceDate,
        thresholds: staleThresholds,
        conflicts,
        excludedCount: approvedBundle.excludedCount,
        redactedCount: approvedBundle.redactedCount,
      }),
    [
      filteredNotices,
      approvedNotices,
      referenceDate,
      staleThresholds,
      conflicts,
      approvedBundle.excludedCount,
      approvedBundle.redactedCount,
    ],
  );

  const districtContext = useMemo(
    () => resolveDistrictContext(filters.stateCode, filters.district, referenceDate),
    [filters.stateCode, filters.district, referenceDate],
  );

  const sourceOptions = useMemo(() => {
    const portalOpts = [
      ...districtContext.nationalSources.map((s) => ({ id: s.id, label: `Portal: ${s.name}` })),
      ...districtContext.stateSources.map((s) => ({ id: s.id, label: `State: ${s.name}` })),
    ];
    const noticeOpts = approvedNotices.map((n) => ({
      id: n.id,
      label: `Notice: ${n.id} (${n.damId})`,
    }));
    return [...portalOpts, ...noticeOpts];
  }, [districtContext, approvedNotices]);

  const handleFilterChange = useCallback((patch) => {
    setFilters((prev) => {
      const merged = { ...prev, ...patch };
      if (patch.stateCode !== undefined && patch.district === undefined) {
        merged.district = 'ALL';
      }
      return merged;
    });
  }, []);

  const handleResetFilters = useCallback(() => {
    setFilters({
      stateCode: 'ALL',
      district: 'ALL',
      basin: 'ALL',
      noticeType: 'ALL',
      query: '',
      includeHistory: true,
      staleOnly: false,
    });
  }, []);

  const handleLoadDemo = useCallback(() => {
    setDatasetMode('illustrative');
    setLoadError(null);
    setRawNotices(ILLUSTRATIVE_SCENARIO_NOTICES);
    setSelectedNoticeId(null);
  }, []);

  const handleReturnOfficial = useCallback(() => {
    setDatasetMode('official');
    setLoadError(null);
    setRawNotices([]);
    setSelectedNoticeId(null);
  }, []);

  const handleRetry = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const next = await loadNoticesFn();
      setRawNotices(Array.isArray(next) ? next : []);
    } catch (err) {
      setLoadError(err?.message || 'Feed unavailable');
    } finally {
      setIsLoading(false);
    }
  }, [loadNoticesFn]);

  const handleTabKeyDown = useCallback((event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TAB_ORDER[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextIndex]?.focus();
  }, []);

  const handleSaveSnapshot = useCallback(() => {
    const result = saveOfflineSnapshot(
      {
        selectedState: filters.stateCode,
        selectedDistrict: filters.district,
        lowBandwidth,
        datasetMode,
        notices: filteredNotices,
      },
      storage,
    );
    if (result.saved) setOfflineSnapshot(result.snapshot);
    setStorageNotice(result.notice);
  }, [filters.stateCode, filters.district, lowBandwidth, datasetMode, filteredNotices, storage]);

  const handleClearSnapshot = useCallback(() => {
    const result = clearOfflineSnapshot(storage);
    if (result.cleared) setOfflineSnapshot(null);
    setStorageNotice(result.notice);
  }, [storage]);

  const handlePrint = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }, []);

  const handleDownloadText = useCallback(() => {
    const text = buildOfflinePlainTextExport({
      context: districtContext,
      notices: filteredNotices,
      referenceDate,
      datasetMode,
      language,
    });
    if (typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
      setStorageNotice('Download unavailable in this browser environment.');
      return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dam-release-flood-hub-${referenceDate}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStorageNotice('Plain-text offline summary downloaded.');
  }, [districtContext, filteredNotices, referenceDate, datasetMode, language]);

  const handleDraftSubmit = useCallback(
    (event) => {
      event.preventDefault();
      const validation = validateCorrectionDraftInput(draftForm);
      if (!validation.valid) {
        setDraftErrors(validation.errors);
        setGeneratedDraft(null);
        return;
      }
      setDraftErrors({});
      setCopyStatus('');
      setGeneratedDraft(
        buildRedactedCorrectionDraft({
          ...draftForm,
          generatedAt: referenceDate,
        }),
      );
    },
    [draftForm, referenceDate],
  );

  const handleCopyDraft = useCallback(async () => {
    if (!generatedDraft) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(generatedDraft, null, 2));
      setCopyStatus('Draft copied to clipboard.');
    } catch {
      setCopyStatus('Clipboard unavailable — select and copy the JSON text below.');
    }
  }, [generatedDraft]);

  return (
    <div
      className={`drfw-page${lowBandwidth ? ' drfw-page--low-bandwidth' : ''}`}
      lang={language}
    >
      <a href="#drfw-main-content" className="drfw-skip-link">
        Skip to main content
      </a>

      <nav className="drfw-breadcrumb drfw-no-print" aria-label="Breadcrumb">
        <Link to="/learn">{copy.backToLearn}</Link>
      </nav>

      <header className="drfw-header">
        <div className="drfw-header__text">
          <p className="drfw-eyebrow">{copy.eyebrow}</p>
          <h1>{copy.title}</h1>
          <p className="drfw-lead">{isPlainLanguage ? copy.plainLead : copy.lead}</p>
          <p className="drfw-small drfw-muted">
            Reference date: {referenceDate} · Scope:{' '}
            {selectedStateProfile ? selectedStateProfile.name : copy.allStates}
            {filters.district !== 'ALL' ? ` / ${filters.district}` : ''}
          </p>
        </div>

        <div className="drfw-header__controls drfw-no-print">
          <div className="drfw-field">
            <label htmlFor="drfw-language">{copy.languageLabel}</label>
            <select
              id="drfw-language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              {HUB_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native} ({l.label})
                </option>
              ))}
            </select>
          </div>
          <label className="drfw-check">
            <input
              type="checkbox"
              checked={isPlainLanguage}
              onChange={(e) => setIsPlainLanguage(e.target.checked)}
            />
            <span>{copy.plainLanguageLabel}</span>
          </label>
          <label className="drfw-check">
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>{copy.lowBandwidthLabel}</span>
          </label>
        </div>
      </header>

      <StatusBanners
        copy={copy}
        isPlainLanguage={isPlainLanguage}
        isOnline={isOnline}
        datasetMode={datasetMode}
        lowBandwidth={lowBandwidth}
        controlRoomFormats={districtContext.controlRoomFormats}
      />

      <section className="drfw-filters drfw-no-print" aria-label="Filter by location and basin">
        <div className="drfw-field">
          <label htmlFor="drfw-state">{copy.stateLabel}</label>
          <select
            id="drfw-state"
            value={filters.stateCode}
            onChange={(e) => handleFilterChange({ stateCode: e.target.value })}
          >
            <option value="ALL">{copy.allStates}</option>
            {STATE_PROFILES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-district">{copy.districtLabel}</label>
          <select
            id="drfw-district"
            value={filters.district}
            onChange={(e) => handleFilterChange({ district: e.target.value })}
            disabled={!selectedStateProfile || selectedStateProfile.districts.length === 0}
          >
            <option value="ALL">{copy.allDistricts}</option>
            {(selectedStateProfile?.districts || []).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-basin">{copy.basinLabel}</label>
          <select
            id="drfw-basin"
            value={filters.basin}
            onChange={(e) => handleFilterChange({ basin: e.target.value })}
          >
            <option value="ALL">{copy.allBasins}</option>
            {basinOptions.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="drfw-field">
          <label htmlFor="drfw-search">Search Dam ID or notice</label>
          <input
            id="drfw-search"
            type="search"
            placeholder="e.g. DAM-MH-KRI-01"
            value={filters.query}
            onChange={(e) => handleFilterChange({ query: e.target.value })}
          />
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Hub sections"
        className="drfw-tablist drfw-no-print"
      >
        {TAB_ORDER.map((tabId, idx) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`drfw-tab-${tabId}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`drfw-panel-${tabId}`}
              tabIndex={isSelected ? 0 : -1}
              className={`drfw-tab${isSelected ? ' drfw-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {copy.tabs[tabId]}
            </button>
          );
        })}
      </div>

      <main id="drfw-main-content">
        <div
          id={`drfw-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`drfw-tab-${activeTab}`}
          className="drfw-tabpanel"
        >
          {activeTab === 'notices' && (
            <NoticesPanel
              copy={copy}
              language={language}
              lowBandwidth={lowBandwidth}
              datasetMode={datasetMode}
              isLoading={isLoading}
              loadError={loadError}
              onRetry={handleRetry}
              onLoadDemo={handleLoadDemo}
              onReturnOfficial={handleReturnOfficial}
              onResetFilters={handleResetFilters}
              filters={filters}
              onFilterChange={handleFilterChange}
              filteredNotices={filteredNotices}
              allNotices={approvedNotices}
              selectedNoticeId={selectedNoticeId}
              onSelectNotice={setSelectedNoticeId}
              conflicts={conflicts}
              overlaps={overlaps}
              metrics={metrics}
              referenceDate={referenceDate}
              staleThresholds={staleThresholds}
            />
          )}

          {activeTab === 'sources' && (
            <SourcesPanel copy={copy} language={language} context={districtContext} />
          )}

          {activeTab === 'evacuation' && (
            <EvacuationPanel
              copy={copy}
              language={language}
              isPlainLanguage={isPlainLanguage}
            />
          )}

          {activeTab === 'offline' && (
            <OfflineExportPanel
              copy={copy}
              lowBandwidth={lowBandwidth}
              offlineSnapshot={offlineSnapshot}
              storageNotice={storageNotice}
              onSaveSnapshot={handleSaveSnapshot}
              onClearSnapshot={handleClearSnapshot}
              onPrint={handlePrint}
              onDownloadText={handleDownloadText}
            />
          )}

          {activeTab === 'report' && (
            <ReportDraftPanel
              copy={copy}
              sourceOptions={sourceOptions}
              formState={draftForm}
              formErrors={draftErrors}
              draft={generatedDraft}
              copyStatus={copyStatus}
              onFieldChange={(field, value) =>
                setDraftForm((prev) => ({ ...prev, [field]: value }))
              }
              onSubmit={handleDraftSubmit}
              onCopyDraft={handleCopyDraft}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function DamReleaseFloodWarningHub(props) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <HubErrorBoundary onReset={() => setResetKey((k) => k + 1)}>
      <HubInner key={resetKey} {...props} />
    </HubErrorBoundary>
  );
}
