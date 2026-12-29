/**
 * @file CropInsuranceClaimEventAssessmentNavigator.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #7491:
 * Crop insurance claim event and assessment process navigator.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import { resolveClaimAssessmentPlan } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AuthoritiesAndJurisdictionsPanel,
  ChecklistAndLocalLogPanel,
  CommunityReportsPanel,
  OfficialSourcesPanel,
  WorkflowNavigatorPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['workflow', 'authorities', 'sources', 'community', 'tracker'];

export default function CropInsuranceClaimEventAssessmentNavigator({
  initialTab = 'workflow',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'workflow';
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

  const [stateCode, setStateCode] = useState('IN');
  const [eventTypeId, setEventTypeId] = useState('localized_calamity');
  const [seasonId, setSeasonId] = useState('kharif');
  const [enrolmentType, setEnrolmentType] = useState('unsure');
  const [eventDate, setEventDate] = useState('');
  const [harvestDate, setHarvestDate] = useState('');

  const [persisted, setPersisted] = useState(() => loadNavigatorState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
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

  const plan = useMemo(
    () =>
      resolveClaimAssessmentPlan({
        stateCode,
        eventTypeId,
        seasonId,
        enrolmentType,
        eventDate,
        harvestDate,
        referenceDate,
      }),
    [stateCode, eventTypeId, seasonId, enrolmentType, eventDate, harvestDate, referenceDate],
  );

  const persistNext = (nextState, announcement = '') => {
    const result = saveNavigatorState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleToggleEvidence = (itemId) => {
    const exists = persisted.checkedEvidence.includes(itemId);
    const checkedEvidence = exists
      ? persisted.checkedEvidence.filter((id) => id !== itemId)
      : [...persisted.checkedEvidence, itemId];
    persistNext(
      { ...persisted, checkedEvidence },
      exists ? 'Checklist item unchecked.' : 'Checklist item checked.',
    );
  };

  const handleAddEntry = (entry) => {
    persistNext(
      { ...persisted, entries: [entry, ...persisted.entries] },
      `Saved local entry ${entry.maskedRef}.`,
    );
  };

  const handleAddCommunityReport = (report) => {
    persistNext(
      {
        ...persisted,
        communityReports: [report, ...persisted.communityReports],
      },
      'Saved unverified community observation locally.',
    );
  };

  const handleClearAll = () => {
    const cleared = clearNavigatorState();
    setPersisted(cleared);
    setLiveAnnouncement(copy.clearAllDone);
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIdx];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Navigator reloaded.');
  };

  return (
    <main className={`crop-nav${compactPrint ? ' crop-nav--compact' : ''}`}>
      <div className="crop-nav__sr-only" role="status" aria-live="polite">
        {liveAnnouncement}
      </div>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="accent"
        title={copy.title}
        subtitle={copy.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Crop Insurance Claim Event Navigator' },
        ]}
      >
        <div className="crop-nav__toolbar crop-nav__no-print">
          {SUPPORTED_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              className={`crop-nav__btn${language === lang.code ? '' : ' crop-nav__btn--secondary'}`}
              aria-pressed={language === lang.code}
              onClick={() => setLanguage(lang.code)}
            >
              {lang.label}
            </button>
          ))}
          <button
            type="button"
            className="crop-nav__btn crop-nav__btn--secondary"
            aria-pressed={compactPrint}
            onClick={() => setCompactPrint((v) => !v)}
          >
            {compactPrint ? copy.printToggleOff : copy.printToggleOn}
          </button>
        </div>
      </StandardPageHeader>

      <div className="crop-nav__banner crop-nav__banner--guardrail" role="note">
        <strong>{CATALOG_METADATA.issueRef}:</strong> {copy.guardrailBanner}{' '}
        <span className="crop-nav__muted">
          ({storageMode === 'localStorage' ? copy.storageNoteLocal : copy.storageNoteMemory})
        </span>
      </div>

      {isOffline && (
        <div className="crop-nav__banner crop-nav__banner--offline" role="status">
          {copy.offlineNotice}
        </div>
      )}

      {effectiveLoadState === 'loading' ? (
        <LoadingState
          title="Loading claim event navigator"
          message="Preparing official source catalog, jurisdiction matrix, and local records..."
        />
      ) : effectiveLoadState === 'error' ? (
        <ErrorState
          title="Unable to initialize navigator"
          message="A temporary issue prevented loading the workspace configuration."
          errorCode="CROP_NAV_INIT"
          onRetry={handleRetry}
          retryCount={retryCount}
        />
      ) : (
        <>
          <div
            className="crop-nav__tablist crop-nav__no-print"
            role="tablist"
            aria-label="Crop insurance claim event navigator sections"
          >
            {TAB_KEYS.map((tabKey, idx) => {
              const selected = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  ref={(el) => {
                    tabRefs.current[tabKey] = el;
                  }}
                  id={`crop-nav-tab-${tabKey}`}
                  type="button"
                  role="tab"
                  className="crop-nav__tab"
                  aria-selected={selected}
                  aria-controls={`crop-nav-panel-${tabKey}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tabKey)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[tabKey]}
                </button>
              );
            })}
          </div>

          <div
            id={`crop-nav-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`crop-nav-tab-${activeTab}`}
          >
            {activeTab === 'workflow' && (
              <WorkflowNavigatorPanel
                plan={plan}
                stateCode={stateCode}
                onStateChange={setStateCode}
                eventTypeId={eventTypeId}
                onEventTypeChange={setEventTypeId}
                seasonId={seasonId}
                onSeasonChange={setSeasonId}
                enrolmentType={enrolmentType}
                onEnrolmentChange={setEnrolmentType}
                eventDate={eventDate}
                onEventDateChange={setEventDate}
                harvestDate={harvestDate}
                onHarvestDateChange={setHarvestDate}
              />
            )}

            {activeTab === 'authorities' && (
              <AuthoritiesAndJurisdictionsPanel plan={plan} />
            )}

            {activeTab === 'sources' && (
              <OfficialSourcesPanel referenceDate={referenceDate} />
            )}

            {activeTab === 'community' && (
              <CommunityReportsPanel
                localCommunityReports={persisted.communityReports}
                onAddCommunityReport={handleAddCommunityReport}
                referenceDate={referenceDate}
              />
            )}

            {activeTab === 'tracker' && (
              <ChecklistAndLocalLogPanel
                plan={plan}
                checkedEvidence={persisted.checkedEvidence}
                onToggleEvidence={handleToggleEvidence}
                entries={persisted.entries}
                onAddEntry={handleAddEntry}
                communityReports={persisted.communityReports}
                onClearAll={handleClearAll}
                storageMode={storageMode}
                referenceDate={referenceDate}
              />
            )}
          </div>
        </>
      )}
    </main>
  );
}
