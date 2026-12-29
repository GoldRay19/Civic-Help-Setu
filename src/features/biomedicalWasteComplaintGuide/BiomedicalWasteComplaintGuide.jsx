import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { GUIDE_METADATA } from './catalog.js';
import { resolveComplaintRoute } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { loadGuideState, purgeGuideState, saveGuideState } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  CorrectionReportPanel,
  EscalationAndGlossaryPanel,
  EvidenceAndPrivacyPanel,
  IncidentLogPanel,
  RouteAndSafetyPanel,
  SegregationAndRulesPanel,
  SourcesDirectoryPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'route',
  'segregation',
  'evidence',
  'log',
  'escalation',
  'sources',
  'correction',
];

export default function BiomedicalWasteComplaintGuide({
  initialTab = 'route',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'route';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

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

  const [stateCode, setStateCode] = useState('MH');
  const [facilityTypeId, setFacilityTypeId] = useState('hospital_nursing_home');
  const [incidentTypeId, setIncidentTypeId] = useState('mixing_municipal_garbage');

  const [persisted, setPersisted] = useState(() => loadGuideState());
  const [storageMode, setStorageMode] = useState(() =>
    loadGuideState().consentGranted ? 'localStorage' : 'memory',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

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

  const route = useMemo(
    () =>
      resolveComplaintRoute({
        stateCode,
        facilityTypeId,
        incidentTypeId,
        referenceDate,
      }),
    [stateCode, facilityTypeId, incidentTypeId, referenceDate],
  );

  const updatePersisted = (nextState, announcement = '') => {
    const result = saveGuideState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleEnableConsent = () => {
    updatePersisted(
      { ...persisted, consentGranted: true },
      'Opt-in local browser storage enabled on this device only.',
    );
  };

  const handleDisableConsent = () => {
    const wiped = purgeGuideState();
    setPersisted(wiped);
    setStorageMode('memory');
    setLiveAnnouncement('Local browser storage disabled and all saved notes wiped.');
  };

  const handleToggleEvidence = (docId) => {
    const next = new Set(persisted.checkedEvidence);
    if (next.has(docId)) next.delete(docId);
    else next.add(docId);
    updatePersisted(
      { ...persisted, checkedEvidence: Array.from(next) },
      'Evidence checklist updated.',
    );
  };

  const handleClearEvidence = () => {
    updatePersisted({ ...persisted, checkedEvidence: [] }, 'Evidence checklist cleared.');
  };

  const handleAddEntry = (entry) => {
    updatePersisted(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved ${entry.maskedRef} in local incident log.`,
    );
  };

  const handleDeleteEntry = (entryId) => {
    updatePersisted(
      { ...persisted, entries: persisted.entries.filter((item) => item.id !== entryId) },
      'Removed local incident note.',
    );
  };

  const handleLoadSample = (sample) => {
    if (persisted.entries.some((item) => item.id === sample.id)) {
      setLiveAnnouncement('Illustrative sample is already loaded.');
      return;
    }
    updatePersisted(
      { ...persisted, entries: [sample, ...persisted.entries] },
      'Loaded illustrative sample entry.',
    );
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex < 0) return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  return (
    <div className={`bmw-workspace${compactPrint ? ' bmw-workspace--print' : ''}`}>
      <a href="#bmw-main-panel" className="bmw-skip-link">
        {copy.skipToContent}
      </a>

      <div className="bmw-visually-hidden" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <div className="bmw-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Rule version: ${GUIDE_METADATA.ruleVersion}`}
          badgeType="accent"
          align="left"
          maxWidth="860px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Biomedical Waste Guide' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="bmw-toolbar">
            <div className="bmw-lang-switch" role="group" aria-label="Language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`bmw-chip${language === lang.code ? ' bmw-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={`bmw-chip${compactPrint ? ' bmw-chip--active' : ''}`}
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.standardPrint : copy.compactPrint}
            </button>
            <span className="bmw-meta-pill">Reference date: {referenceDate}</span>
          </div>
        </StandardPageHeader>

        {isOffline && (
          <div className="bmw-alert bmw-alert--warning" role="status">
            <strong>[OFFLINE]</strong>
            <p>{copy.offlineBanner}</p>
          </div>
        )}

        <div className="bmw-notice-grid">
          <div className="bmw-alert bmw-alert--info" role="note">
            <strong>{GUIDE_METADATA.disclaimerTitle}</strong>
            <p>{GUIDE_METADATA.disclaimerBody}</p>
          </div>
          <div className="bmw-alert bmw-alert--danger" role="note">
            <strong>{GUIDE_METADATA.safetyWarningTitle}</strong>
            <p>{GUIDE_METADATA.safetyWarningBody}</p>
          </div>
        </div>

        <section className="bmw-consent-bar" aria-label="Local storage preference">
          <div>
            <strong>{copy.consentBannerTitle}</strong>
            <p className="bmw-muted">
              {copy.consentBannerBody} ({' '}
              {storageMode === 'localStorage' ? copy.storageLocalNote : copy.storageMemoryNote} )
            </p>
          </div>
          <div className="bmw-action-row">
            {!persisted.consentGranted ? (
              <button
                type="button"
                className="bmw-btn bmw-btn--primary"
                onClick={handleEnableConsent}
              >
                {copy.consentEnable}
              </button>
            ) : (
              <button
                type="button"
                className="bmw-btn bmw-btn--danger-outline"
                onClick={handleDisableConsent}
              >
                {copy.consentDisable}
              </button>
            )}
          </div>
        </section>

        {effectiveLoadState === 'loading' ? (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title={copy.errorTitle}
            message={copy.errorMessage}
            errorCode="BMW_CATALOG_INIT"
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setLoadState('ready');
            }}
          />
        ) : (
          <>
            <div className="bmw-tablist" role="tablist" aria-label="Biomedical waste guide sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`bmw-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`bmw-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`bmw-tab${selected ? ' bmw-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <main
              id="bmw-main-panel"
              tabIndex={-1}
              className="bmw-tabpanel"
              role="tabpanel"
              aria-labelledby={`bmw-tab-${activeTab}`}
            >
              {activeTab === 'route' && (
                <RouteAndSafetyPanel
                  stateCode={stateCode}
                  onStateCodeChange={setStateCode}
                  facilityTypeId={facilityTypeId}
                  onFacilityTypeChange={setFacilityTypeId}
                  incidentTypeId={incidentTypeId}
                  onIncidentTypeChange={setIncidentTypeId}
                  route={route}
                  onGoToTab={setActiveTab}
                />
              )}
              {activeTab === 'segregation' && (
                <SegregationAndRulesPanel referenceDate={referenceDate} />
              )}
              {activeTab === 'evidence' && (
                <EvidenceAndPrivacyPanel
                  incidentTypeId={incidentTypeId}
                  facilityTypeId={facilityTypeId}
                  checkedEvidence={persisted.checkedEvidence}
                  onToggleEvidence={handleToggleEvidence}
                  onClearEvidence={handleClearEvidence}
                />
              )}
              {activeTab === 'log' && (
                <IncidentLogPanel
                  stateCode={stateCode}
                  incidentTypeId={incidentTypeId}
                  facilityTypeId={facilityTypeId}
                  route={route}
                  entries={persisted.entries}
                  onAddEntry={handleAddEntry}
                  onDeleteEntry={handleDeleteEntry}
                  onLoadSample={handleLoadSample}
                  emptyTitle={copy.emptyTitle}
                  emptyMessage={copy.emptyMessage}
                />
              )}
              {activeTab === 'escalation' && <EscalationAndGlossaryPanel />}
              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={referenceDate} />
              )}
              {activeTab === 'correction' && <CorrectionReportPanel />}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
