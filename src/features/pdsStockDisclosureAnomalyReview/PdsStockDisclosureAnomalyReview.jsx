/**
 * @file PdsStockDisclosureAnomalyReview.jsx
 * @description Main accessible, responsive workspace for Public Distribution
 * Stock Disclosure and Entitlement Anomaly Review (Issue #7489).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  ILLUSTRATIVE_COMMUNITY_REPORTS,
  ILLUSTRATIVE_SAMPLE_REVIEWS,
} from './catalog.js';
import { summarizeReviewRegister } from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  CommunityAndHelpPanel,
  ReviewRegisterPanel,
  SourcesDirectoryPanel,
  StockAndAnomalyCheckerPanel,
  WorkflowAndAuthorityPanel,
} from './ReviewPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['workflow', 'checker', 'sources', 'register', 'community'];

export default function PdsStockDisclosureAnomalyReview({
  initialTab = 'workflow',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'workflow',
  );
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

  const [stateCode, setStateCode] = useState('UP');
  const [cardCategory, setCardCategory] = useState('PHH');
  const [householdUnits, setHouseholdUnits] = useState(4);
  const [anomalyType, setAnomalyType] = useState('surplus_ledger_refusal');
  const [prefillDraft, setPrefillDraft] = useState(null);

  const [persisted, setPersisted] = useState(() => loadWorkspaceState());
  const [storageMode, setStorageMode] = useState(() =>
    typeof window !== 'undefined' && window.localStorage ? 'localStorage' : 'memory',
  );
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

  const summary = useMemo(
    () =>
      summarizeReviewRegister(persisted.reviewRecords, persisted.communityReports, {
        referenceDate,
        decayHours: persisted.configOverrides.communityDecayHours,
        consensusMinCount: persisted.configOverrides.communityConsensusMinCount,
      }),
    [persisted, referenceDate],
  );

  const persistNext = (nextState, message = '') => {
    const res = saveWorkspaceState(nextState);
    setPersisted(res.state);
    setStorageMode(res.mode);
    if (message) setLiveAnnouncement(message);
  };

  const handleToggleDoc = (docId) => {
    const set = new Set(persisted.checkedDocs);
    if (set.has(docId)) set.delete(docId);
    else set.add(docId);
    persistNext({ ...persisted, checkedDocs: Array.from(set) }, 'Verification checklist updated locally.');
  };

  const handleClearCheckedDocs = () => {
    persistNext({ ...persisted, checkedDocs: [] }, 'Verification checklist cleared.');
  };

  const handleUpdateConfig = (nextConfig) => {
    persistNext({ ...persisted, configOverrides: nextConfig }, 'Review thresholds updated.');
  };

  const handleAddRecord = (record) => {
    persistNext(
      { ...persisted, reviewRecords: [record, ...persisted.reviewRecords] },
      `Saved ${record.maskedRef} in local review register.`,
    );
  };

  const handleTransitionRecord = (id, nextState) => {
    const updated = persisted.reviewRecords.map((r) =>
      r.id === id ? { ...r, reviewState: nextState } : r,
    );
    persistNext(
      { ...persisted, reviewRecords: updated },
      `Updated review state to ${nextState}.`,
    );
  };

  const handleAddCommunityReport = (report) => {
    persistNext(
      { ...persisted, communityReports: [report, ...persisted.communityReports] },
      `Added unverified community report for ${report.maskedShopCode}.`,
    );
  };

  const handleLoadSamples = () => {
    const existingRevIds = new Set(persisted.reviewRecords.map((r) => r.id));
    const mergedReviews = [
      ...persisted.reviewRecords,
      ...ILLUSTRATIVE_SAMPLE_REVIEWS.filter((r) => !existingRevIds.has(r.id)),
    ];
    const existingCommIds = new Set(persisted.communityReports.map((r) => r.id));
    const mergedComm = [
      ...persisted.communityReports,
      ...ILLUSTRATIVE_COMMUNITY_REPORTS.filter((r) => !existingCommIds.has(r.id)),
    ];
    persistNext(
      { ...persisted, reviewRecords: mergedReviews, communityReports: mergedComm },
      'Loaded illustrative review and separate unverified community samples.',
    );
  };

  const handlePurgeLocalData = () => {
    const fresh = clearWorkspaceState();
    setPersisted(fresh);
    setLiveAnnouncement('All locally stored PDS review and community data deleted.');
  };

  const handlePromoteToRegister = (draft) => {
    setPrefillDraft(draft);
    setActiveTab('register');
    setLiveAnnouncement('Switched to Review Register with prefilled anomaly draft.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const key = TAB_KEYS[nextIndex];
      setActiveTab(key);
      tabRefs.current[key]?.focus();
    }
  };

  const handleRetryLoad = () => {
    setRetryCount((c) => c + 1);
    setLoadState('ready');
    setLiveAnnouncement('Reloaded PDS review catalog.');
  };

  return (
    <div className={`pds-rev-workspace ${compactPrint ? 'pds-rev-workspace--compact' : ''}`}>
      <a className="pds-rev-skip-link" href="#pds-review-main">
        Skip to main workflow
      </a>
      <div className="pds-rev-sr-only" aria-live="polite">
        {liveAnnouncement}
      </div>

      <div className="pds-rev-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="pds-rev-toolbar">
            <div role="group" aria-label="Language selector" style={{ display: 'inline-flex', gap: '0.35rem' }}>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`pds-rev-chip ${language === lang.id ? 'pds-rev-chip--active' : ''}`}
                  onClick={() => setLanguage(lang.id)}
                  aria-pressed={language === lang.id}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="pds-rev-chip"
              onClick={() => setCompactPrint((v) => !v)}
            >
              {compactPrint ? copy.exitCompactPrint : copy.compactPrint}
            </button>
            <button
              type="button"
              className="pds-rev-chip"
              onClick={() => {
                setStateCode('UP');
                setCardCategory('PHH');
                setHouseholdUnits(4);
                setAnomalyType('surplus_ledger_refusal');
              }}
            >
              {copy.resetFilters}
            </button>
          </div>
        </StandardPageHeader>

        <div className="pds-rev-meta-bar">
          <span className="pds-rev-pill pds-rev-pill--neutral">
            Rule version: {CATALOG_METADATA.ruleVersion}
          </span>
          <span className="pds-rev-pill pds-rev-pill--neutral">
            Reference date: {referenceDate}
          </span>
          <span className="pds-rev-pill pds-rev-pill--neutral">
            Storage: {storageMode} (on-device only)
          </span>
          <span className="pds-rev-pill pds-rev-pill--community">
            Community decay: {persisted.configOverrides.communityDecayHours}h
          </span>
        </div>

        <div className="pds-rev-notice-grid">
          <aside className="pds-rev-alert pds-rev-alert--warn" role="note">
            <h2>{copy.scopeHeading}</h2>
            <p>{copy.scopeBody}</p>
          </aside>
          <aside className="pds-rev-alert pds-rev-alert--info" role="note">
            <h2>{copy.privacyHeading}</h2>
            <p>{copy.privacyBody}</p>
          </aside>
        </div>

        {isOffline && (
          <div className="pds-rev-alert pds-rev-alert--warn" role="status" style={{ marginBottom: '1rem' }}>
            {copy.offlineBanner}
          </div>
        )}

        {effectiveLoadState === 'loading' && (
          <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title={copy.errorTitle}
            message={copy.errorMessage}
            onRetry={handleRetryLoad}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <main id="pds-review-main">
            <section className="pds-rev-stats" aria-label="Workspace summary metrics">
              <div className="pds-rev-stat">
                <span className="pds-rev-stat-value">{summary.totalReviews}</span>
                <span className="pds-rev-stat-label">Local review entries (unconfirmed)</span>
              </div>
              <div className="pds-rev-stat">
                <span className="pds-rev-stat-value">{summary.needsCrossCheck}</span>
                <span className="pds-rev-stat-label">Needs cross-check / insufficient data</span>
              </div>
              <div className="pds-rev-stat">
                <span className="pds-rev-stat-value">{summary.readyOrEscalated}</span>
                <span className="pds-rev-stat-label">Ready to flag / escalated</span>
              </div>
              <div className="pds-rev-stat">
                <span className="pds-rev-stat-value">{summary.activeCommunityReports}</span>
                <span className="pds-rev-stat-label">Active unverified community notes</span>
              </div>
              <div className="pds-rev-stat">
                <span className="pds-rev-stat-value">{summary.consensusSignals}</span>
                <span className="pds-rev-stat-label">Community cross-check signals</span>
              </div>
            </section>

            <div className="pds-rev-tabs" role="tablist" aria-label="PDS review workflow sections">
              {TAB_KEYS.map((key, index) => (
                <button
                  key={key}
                  ref={(el) => { tabRefs.current[key] = el; }}
                  id={`pds-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  aria-controls={`pds-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className="pds-rev-tab"
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`pds-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`pds-tab-${activeTab}`}
            >
              {activeTab === 'workflow' && (
                <WorkflowAndAuthorityPanel
                  stateCode={stateCode}
                  onStateChange={setStateCode}
                  cardCategory={cardCategory}
                  onCardCategoryChange={setCardCategory}
                  householdUnits={householdUnits}
                  onHouseholdUnitsChange={setHouseholdUnits}
                  anomalyType={anomalyType}
                  onAnomalyTypeChange={setAnomalyType}
                  referenceDate={referenceDate}
                  config={persisted.configOverrides}
                  language={language}
                />
              )}

              {activeTab === 'checker' && (
                <StockAndAnomalyCheckerPanel
                  stateCode={stateCode}
                  cardCategory={cardCategory}
                  householdUnits={householdUnits}
                  communityReports={persisted.communityReports}
                  checkedDocs={persisted.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  onClearCheckedDocs={handleClearCheckedDocs}
                  config={persisted.configOverrides}
                  onUpdateConfig={handleUpdateConfig}
                  referenceDate={referenceDate}
                  onPromoteToRegister={handlePromoteToRegister}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel
                  referenceDate={referenceDate}
                  config={persisted.configOverrides}
                />
              )}

              {activeTab === 'register' && (
                <ReviewRegisterPanel
                  records={persisted.reviewRecords}
                  communityReports={persisted.communityReports}
                  stateCode={stateCode}
                  referenceDate={referenceDate}
                  prefillDraft={prefillDraft}
                  onClearPrefill={() => setPrefillDraft(null)}
                  onAddRecord={handleAddRecord}
                  onTransitionRecord={handleTransitionRecord}
                  onLoadSamples={handleLoadSamples}
                  onPurgeLocalData={handlePurgeLocalData}
                />
              )}

              {activeTab === 'community' && (
                <CommunityAndHelpPanel
                  communityReports={persisted.communityReports}
                  stateCode={stateCode}
                  referenceDate={referenceDate}
                  config={persisted.configOverrides}
                  onAddCommunityReport={handleAddCommunityReport}
                />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
