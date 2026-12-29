import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, ILLUSTRATIVE_SAMPLE_RECORDS } from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { buildComplianceRoutingPlan } from './engine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  CityRoutingPanel,
  LocalRegisterPanel,
  RulesComparisonPanel,
  SegregationEvidencePanel,
  SourcesAndEscalationPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['routing', 'rules', 'segregation', 'register', 'sources'];

export default function MunicipalTradeBulkWasteComplianceNavigator({
  initialTab = 'routing',
  initialLanguage = 'en',
  initialCityId = 'mumbai',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeTab = TAB_KEYS.includes(initialTab) ? initialTab : 'routing';
  const [activeTab, setActiveTab] = useState(safeTab);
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

  const [cityId, setCityId] = useState(initialCityId);
  const [categoryId, setCategoryId] = useState('housing_society');
  const [wasteKgPerDay, setWasteKgPerDay] = useState('');
  const [floorAreaSqm, setFloorAreaSqm] = useState('');
  const [waterLitersPerDay, setWaterLitersPerDay] = useState('');

  const [loaded] = useState(() => loadNavigatorState());
  const [persisted, setPersisted] = useState(loaded.state);
  const [storageMode, setStorageMode] = useState(loaded.mode);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const routingPlan = useMemo(
    () =>
      buildComplianceRoutingPlan({
        cityId,
        categoryId,
        wasteKgPerDay,
        floorAreaSqm,
        waterLitersPerDay,
        referenceDate,
      }),
    [cityId, categoryId, wasteKgPerDay, floorAreaSqm, waterLitersPerDay, referenceDate],
  );

  const persistNext = (nextState, message = '') => {
    const result = saveNavigatorState(nextState);
    setPersisted(result.state);
    setStorageMode(result.mode);
    if (message) setLiveAnnouncement(message);
  };

  const handleToggleEvidence = (itemId) => {
    const next = new Set(persisted.checkedEvidenceIds);
    if (next.has(itemId)) next.delete(itemId);
    else next.add(itemId);
    persistNext(
      { ...persisted, checkedEvidenceIds: Array.from(next) },
      'Updated evidence checklist locally.',
    );
  };

  const handleClearEvidence = () => {
    persistNext(
      { ...persisted, checkedEvidenceIds: [] },
      'Cleared evidence checklist.',
    );
  };

  const handleAddRecord = (record) => {
    persistNext(
      { ...persisted, records: [record, ...persisted.records] },
      `Saved ${record.maskedFacilityRef} to local log.`,
    );
  };

  const handleUpdateStatus = (recordId, inspectionStatus) => {
    const nextRecords = persisted.records.map((item) =>
      item.id === recordId
        ? { ...item, inspectionStatus, officiallyConfirmed: false }
        : item,
    );
    persistNext(
      { ...persisted, records: nextRecords },
      'Updated inspection status locally.',
    );
  };

  const handleDeleteRecord = (recordId) => {
    persistNext(
      { ...persisted, records: persisted.records.filter((item) => item.id !== recordId) },
      'Deleted local entry.',
    );
  };

  const handleLoadSamples = () => {
    const existingIds = new Set(persisted.records.map((r) => r.id));
    const additions = ILLUSTRATIVE_SAMPLE_RECORDS.filter((s) => !existingIds.has(s.id));
    if (additions.length === 0) {
      setLiveAnnouncement('Illustrative samples are already loaded.');
      return;
    }
    persistNext(
      { ...persisted, records: [...persisted.records, ...additions] },
      `Loaded ${additions.length} illustrative sample entries.`,
    );
  };

  const handleClearAll = () => {
    const cleared = clearNavigatorState();
    setPersisted(cleared);
    setLiveAnnouncement('Cleared all local compliance navigator data.');
  };

  const handleResetFilters = () => {
    setCityId('mumbai');
    setCategoryId('housing_society');
    setWasteKgPerDay('');
    setFloorAreaSqm('');
    setWaterLitersPerDay('');
    setLiveAnnouncement('Reset city, category, and BWG metric inputs.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      const node = tabRefs.current[targetKey];
      if (node && typeof node.focus === 'function') node.focus();
    }
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Compliance navigator reloaded.');
  };

  return (
    <main
      className={`mtwbwg-workspace${compactPrint ? ' mtwbwg-workspace--compact' : ''}`}
      id="main-content"
    >
      <div className="mtwbwg-container">
        <a href="#mtwbwg-tab-content" className="mtwbwg-skip-link">
          Skip to trade waste compliance navigator content
        </a>

        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          maxWidth="840px"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Trade & Bulk Waste Compliance Navigator' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="mtwbwg-toolbar" role="group" aria-label="Display controls">
            <div className="mtwbwg-lang-switch" role="group" aria-label="Language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`mtwbwg-chip${language === lang.id ? ' mtwbwg-chip--active' : ''}`}
                  aria-pressed={language === lang.id}
                  onClick={() => setLanguage(lang.id)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="mtwbwg-chip"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.exitCompactPrint : copy.compactPrint}
            </button>
            <span className="mtwbwg-meta-pill">
              Rule version: <code>{CATALOG_METADATA.ruleVersion}</code> ·{' '}
              {CATALOG_METADATA.totalCities} city profiles · Last review:{' '}
              {CATALOG_METADATA.lastCatalogReviewDate}
            </span>
          </div>
        </StandardPageHeader>

        <section className="mtwbwg-notice-grid" aria-label="Scope and privacy disclaimers">
          <div className="mtwbwg-alert mtwbwg-alert--info" role="note">
            <strong>{copy.scopeHeading}</strong>
            <p>{copy.scopeBody}</p>
          </div>
          <div className="mtwbwg-alert mtwbwg-alert--danger" role="note">
            <strong>{copy.privacyHeading}</strong>
            <p>{copy.privacyBody}</p>
          </div>
        </section>

        {isOffline && (
          <div className="mtwbwg-alert mtwbwg-alert--warning" role="status" aria-live="polite">
            <strong>Offline mode:</strong> {copy.offlineBanner}
          </div>
        )}

        <div className="mtwbwg-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <nav className="mtwbwg-tablist-wrap" aria-label="Workflow sections">
          <div role="tablist" className="mtwbwg-tablist" aria-label="Compliance navigator sections">
            {TAB_KEYS.map((key, idx) => {
              const selected = activeTab === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`mtwbwg-tab-${key}`}
                  aria-selected={selected}
                  aria-controls={`mtwbwg-panel-${key}`}
                  tabIndex={selected ? 0 : -1}
                  className={`mtwbwg-tab${selected ? ' mtwbwg-tab--active' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              );
            })}
          </div>
        </nav>

        <div id="mtwbwg-tab-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : effectiveLoadState === 'empty' ? (
            <EmptyState
              title="No matching city profiles"
              message="No municipal profiles are available in this view. Reset to return to the national SWM Rules, 2026 baseline."
              actionLabel="Reload navigator"
              onAction={handleRetry}
            />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="MTWBWG-LOAD"
              onRetry={handleRetry}
              retryCount={retryCount}
              maxRetries={3}
              fallbackContent={
                <p className="mtwbwg-muted" style={{ marginTop: '0.75rem' }}>
                  Offline fallback: Confirm Bulk Waste Generator duties directly via the CPCB SWM
                  portal (https://swmp.cpcb.gov.in/) or your municipal ward office.
                </p>
              }
            />
          ) : (
            <section
              role="tabpanel"
              id={`mtwbwg-panel-${activeTab}`}
              aria-labelledby={`mtwbwg-tab-${activeTab}`}
            >
              {activeTab === 'routing' && (
                <CityRoutingPanel
                  routingPlan={routingPlan}
                  cityId={cityId}
                  onCityChange={setCityId}
                  categoryId={categoryId}
                  onCategoryChange={setCategoryId}
                  wasteKgPerDay={wasteKgPerDay}
                  onWasteChange={setWasteKgPerDay}
                  floorAreaSqm={floorAreaSqm}
                  onAreaChange={setFloorAreaSqm}
                  waterLitersPerDay={waterLitersPerDay}
                  onWaterChange={setWaterLitersPerDay}
                  onResetFilters={handleResetFilters}
                  onOpenChecklist={() => setActiveTab('segregation')}
                  onOpenRegister={() => setActiveTab('register')}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'rules' && (
                <RulesComparisonPanel routingPlan={routingPlan} />
              )}

              {activeTab === 'segregation' && (
                <SegregationEvidencePanel
                  routingPlan={routingPlan}
                  checkedEvidenceIds={persisted.checkedEvidenceIds}
                  onToggleEvidence={handleToggleEvidence}
                  onClearEvidence={handleClearEvidence}
                />
              )}

              {activeTab === 'register' && (
                <LocalRegisterPanel
                  records={persisted.records}
                  storageMode={storageMode}
                  defaultCityId={cityId}
                  defaultCategoryId={categoryId}
                  referenceDate={referenceDate}
                  onAddRecord={handleAddRecord}
                  onUpdateStatus={handleUpdateStatus}
                  onDeleteRecord={handleDeleteRecord}
                  onLoadSamples={handleLoadSamples}
                  onClearAll={handleClearAll}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndEscalationPanel
                  referenceDate={referenceDate}
                  isOffline={isOffline}
                />
              )}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
