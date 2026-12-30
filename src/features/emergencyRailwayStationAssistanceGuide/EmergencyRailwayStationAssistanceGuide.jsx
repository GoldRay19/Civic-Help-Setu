import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { GUIDE_META, STATION_DIRECTORY } from './catalog.js';
import { evaluateStationRecord, searchStations } from './engine.js';
import {
  getInitialDraftState,
  loadDraftState,
  saveDraftState,
  withdrawConsentAndClearStorage,
} from './storage.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { UI_COPY } from './translations.js';
import {
  DisruptionGuidancePanel,
  EmergencyCardPanel,
  EscalationLinksPanel,
  GapReportPanel,
  GlossaryPanel,
  SourcesDirectoryPanel,
  StationLookupPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_KEYS = ['lookup', 'guidance', 'escalation', 'card', 'sources', 'gap', 'glossary'];

const DEFAULT_FILTERS = Object.freeze({
  query: '',
  zoneCode: 'ALL',
  passengerGroup: 'all',
  statusFilter: 'all',
  includeExamples: true,
});

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function EmergencyRailwayStationAssistanceGuide({
  initialTab = 'lookup',
  initialLanguage = null,
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  stations = STATION_DIRECTORY,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const initialStorage = useMemo(() => loadDraftState(), []);
  const [draft, setDraft] = useState(() => ({
    ...initialStorage.draft,
    language:
      initialLanguage === 'hi' || initialLanguage === 'en'
        ? initialLanguage
        : initialStorage.draft.language,
  }));
  const [storageMode, setStorageMode] = useState(initialStorage.storageMode);
  const [storageStatus, setStorageStatus] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'lookup';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS });

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState = simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[draft.language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setBrowserOffline(false);
    const handleOffline = () => setBrowserOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const filteredStations = useMemo(
    () => searchStations(stations, filters, referenceDate),
    [stations, filters, referenceDate],
  );

  const selectedStation = useMemo(() => {
    const raw = stations.find((item) => item.id === draft.selectedStationId) || stations[0] || null;
    return raw ? evaluateStationRecord(raw, referenceDate) : null;
  }, [stations, draft.selectedStationId, referenceDate]);

  const updateDraft = (patch) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSave = () => {
    const result = saveDraftState(draft);
    setStorageMode(result.storageMode);
    if (result.ok) {
      setDraft(result.draft);
      setStorageStatus(
        `Preferences saved locally (${result.storageMode}). Sensitive text was automatically redacted.`,
      );
      setAnnouncement('Preferences saved locally.');
    } else {
      setStorageStatus(result.reason);
      setAnnouncement(result.reason);
    }
  };

  const handleClear = () => {
    const result = withdrawConsentAndClearStorage();
    setStorageMode(result.storageMode);
    setDraft(result.draft || getInitialDraftState());
    setStorageStatus('Consent withdrawn and locally saved preferences cleared.');
    setAnnouncement('Local data cleared.');
  };

  const handleDownload = (filename, content, mimeType) => {
    triggerDownload(filename, content, mimeType);
    setStorageStatus(`Prepared privacy-safe download: ${filename}`);
    setAnnouncement(`Downloaded ${filename}.`);
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const nextKey = TAB_KEYS[nextIdx];
      setActiveTab(nextKey);
      tabRefs.current[nextKey]?.focus();
    }
  };

  const handleRetryLoad = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setAnnouncement('Guide reloaded.');
  };

  return (
    <main
      className={`ersa-page${draft.compactMode ? ' ersa-page--compact' : ''}`}
      lang={draft.language === 'hi' ? 'hi' : 'en'}
    >
      <div className="ersa-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        title={copy.title}
        subtitle={copy.subtitle}
        badgeText={`Reviewed ${GUIDE_META.lastReviewedDate}`}
        badgeType="accent"
        align="left"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Emergency Railway Station Assistance' },
        ]}
      />

      <div className="ersa-banner ersa-banner--warning" role="note">
        <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
      </div>

      {isOffline && (
        <div className="ersa-banner ersa-banner--offline" role="status">
          <strong>Offline:</strong> {copy.offlineBanner}
        </div>
      )}

      <div className="ersa-toolbar ersa-no-print" aria-label="Workspace controls">
        <div className="ersa-toolbar__group">
          <label className="ersa-check">
            <input
              type="checkbox"
              checked={draft.consentGiven}
              onChange={(e) => updateDraft({ consentGiven: e.target.checked })}
            />
            <span>{copy.consentLabel}</span>
          </label>
        </div>

        <div className="ersa-toolbar__group">
          <button type="button" className="ersa-btn ersa-btn--primary" onClick={handleSave}>
            {copy.saveBtn}
          </button>
          <button type="button" className="ersa-btn" onClick={handleClear}>
            {copy.clearBtn}
          </button>
          <button
            type="button"
            className="ersa-btn"
            onClick={() => updateDraft({ language: draft.language === 'en' ? 'hi' : 'en' })}
          >
            {copy.langToggleLabel}
          </button>
          <label className="ersa-check">
            <input
              type="checkbox"
              checked={draft.compactMode}
              onChange={(e) => updateDraft({ compactMode: e.target.checked })}
            />
            <span>{copy.compactLabel}</span>
          </label>
          <button
            type="button"
            className="ersa-btn"
            onClick={() => typeof window !== 'undefined' && window.print()}
          >
            {copy.printBtn}
          </button>
        </div>
      </div>

      {storageStatus && (
        <div className="ersa-banner ersa-banner--success" role="status">
          {storageStatus} <span>(mode: {storageMode})</span>
        </div>
      )}

      {effectiveLoadState === 'loading' && (
        <LoadingState
          title={draft.language === 'hi' ? 'गाइड लोड हो रही है' : 'Loading emergency station guide'}
          message={
            draft.language === 'hi'
              ? 'आधिकारिक रेलवे स्रोत और सहायता माध्यम तैयार किए जा रहे हैं...'
              : 'Preparing verified official sources, station records, and escalation links...'
          }
        />
      )}

      {effectiveLoadState === 'error' && (
        <ErrorState
          title={draft.language === 'hi' ? 'गाइड लोड नहीं हो सकी' : 'Unable to display station guide'}
          message="A temporary display error interrupted loading. No personal data was sent or lost. You can still call 139 or 112 directly."
          errorCode="ERSA_LOAD_RETRY"
          retryCount={retryCount}
          onRetry={handleRetryLoad}
          retryLabel="Reload guide"
        />
      )}

      {effectiveLoadState === 'ready' && (
        <>
          <div className="ersa-tablist" role="tablist" aria-label="Emergency railway guide sections">
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`ersa-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`ersa-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`ersa-tab${selected ? ' ersa-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(event) => handleTabKeyDown(event, idx)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>

          <div
            id={`ersa-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`ersa-tab-${activeTab}`}
          >
            {activeTab === 'lookup' && (
              <StationLookupPanel
                filteredStations={filteredStations}
                filters={filters}
                onFilterChange={(patch) => setFilters((prev) => ({ ...prev, ...patch }))}
                onResetFilters={() => setFilters({ ...DEFAULT_FILTERS })}
                selectedStationId={draft.selectedStationId}
                onSelectStation={(id) => {
                  updateDraft({ selectedStationId: id });
                  setAnnouncement('Station selected for action plan and emergency card.');
                }}
                copy={copy}
                language={draft.language}
                onExportCsv={(csv) =>
                  handleDownload('emergency-railway-stations.csv', csv, 'text/csv;charset=utf-8')
                }
              />
            )}

            {activeTab === 'guidance' && (
              <DisruptionGuidancePanel
                selectedStation={selectedStation}
                passengerGroup={draft.passengerGroup}
                onChangePassengerGroup={(group) => updateDraft({ passengerGroup: group })}
                disruptionType={draft.disruptionType}
                onChangeDisruptionType={(type) => updateDraft({ disruptionType: type })}
                language={draft.language}
              />
            )}

            {activeTab === 'escalation' && <EscalationLinksPanel language={draft.language} />}

            {activeTab === 'card' && (
              <EmergencyCardPanel
                selectedStation={selectedStation}
                passengerGroup={draft.passengerGroup}
                disruptionType={draft.disruptionType}
                meetingPointNote={draft.meetingPointNote}
                onChangeMeetingPointNote={(note) => updateDraft({ meetingPointNote: note })}
                language={draft.language}
                referenceDate={referenceDate}
                onDownloadText={handleDownload}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'sources' && (
              <SourcesDirectoryPanel referenceDate={referenceDate} language={draft.language} />
            )}

            {activeTab === 'gap' && (
              <GapReportPanel
                referenceDate={referenceDate}
                language={draft.language}
                onAnnounce={setAnnouncement}
              />
            )}

            {activeTab === 'glossary' && <GlossaryPanel language={draft.language} />}
          </div>
        </>
      )}
    </main>
  );
}
