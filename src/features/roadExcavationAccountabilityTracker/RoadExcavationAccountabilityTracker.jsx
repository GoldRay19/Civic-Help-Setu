/**
 * @file RoadExcavationAccountabilityTracker.jsx
 * @description Main workspace component for Issue #7485:
 * Road Excavation Permit and Utility Restoration Accountability Tracker.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_METADATA,
  ILLUSTRATIVE_FIELD_REPORTS,
  ILLUSTRATIVE_PERMIT_RECORDS,
} from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  applyConflictReviewAction,
  buildAuthorityRoutingPlan,
  detectConflicts,
  verifyAuditChain,
} from './engine.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AccountabilityPathwayPanel,
  ConflictReviewPanel,
  FieldReportLogPanel,
  PermitReconciliationPanel,
  SourcesAndGuidancePanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['pathway', 'records', 'conflicts', 'log', 'sources'];

export default function RoadExcavationAccountabilityTracker({
  initialTab = 'pathway',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'pathway';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactPrint, setCompactPrint] = useState(false);

  const [loadState, setLoadState] = useState(initialLoadState);
  const [retryCount, setRetryCount] = useState(0);
  const effectiveLoadState =
    simulateLoadError && retryCount === 0 ? 'error' : loadState;

  const [browserOffline, setBrowserOffline] = useState(() => {
    if (simulateOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [jurisdictionId, setJurisdictionId] = useState('MH-BMC');
  const [roadCustodianType, setRoadCustodianType] = useState('municipal_road');
  const [utilityTypeId, setUtilityTypeId] = useState('water_supply');
  const [permitStatusId, setPermitStatusId] = useState('permit_verified');
  const [stageId, setStageId] = useState('stage_5_restoration');

  const initialLoaded = useMemo(() => loadTrackerState(), []);
  const [persisted, setPersisted] = useState(initialLoaded.state);
  const [storageMode, setStorageMode] = useState(initialLoaded.storageMode);
  const [recoveredFromCorruption] = useState(initialLoaded.recoveredFromCorruption);

  const tabRefs = useRef([]);
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (simulateOffline || typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [simulateOffline]);

  const routingPlan = useMemo(
    () =>
      buildAuthorityRoutingPlan({
        jurisdictionId,
        roadCustodianType,
        utilityTypeId,
        permitStatusId,
        stageId,
        referenceDate,
      }),
    [jurisdictionId, roadCustodianType, utilityTypeId, permitStatusId, stageId, referenceDate],
  );

  const allFieldReports = useMemo(
    () => [...persisted.userReports, ...ILLUSTRATIVE_FIELD_REPORTS],
    [persisted.userReports],
  );

  const detectedConflicts = useMemo(
    () => detectConflicts(ILLUSTRATIVE_PERMIT_RECORDS, allFieldReports, referenceDate),
    [allFieldReports, referenceDate],
  );

  const auditIntegrity = useMemo(
    () => verifyAuditChain(persisted.auditLog),
    [persisted.auditLog],
  );

  const commitState = (next) => {
    setPersisted(next);
    const saved = saveTrackerState(next);
    setStorageMode(saved.storageMode);
  };

  const handleAddReport = (report) => {
    commitState({
      ...persisted,
      userReports: [report, ...persisted.userReports],
    });
  };

  const handleDeleteReport = (reportId) => {
    commitState({
      ...persisted,
      userReports: persisted.userReports.filter((r) => r.id !== reportId),
    });
  };

  const handleReviewAction = ({ conflictId, action, reason }) => {
    const result = applyConflictReviewAction({
      conflictStates: persisted.conflictStates,
      auditLog: persisted.auditLog,
      conflictId,
      action,
      reason,
      actorRole: 'local_reviewer',
    });
    if (result.ok) {
      commitState({
        ...persisted,
        conflictStates: result.conflictStates,
        auditLog: result.auditLog,
      });
    }
    return result;
  };

  const handleToggleDoc = (docId) => {
    const exists = persisted.checkedDocs.includes(docId);
    const checkedDocs = exists
      ? persisted.checkedDocs.filter((id) => id !== docId)
      : [...persisted.checkedDocs, docId];
    commitState({ ...persisted, checkedDocs });
  };

  const handleClearAll = () => {
    const reset = clearTrackerState();
    setPersisted(reset);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const targetKey = TAB_KEYS[nextIndex];
    setActiveTab(targetKey);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleRetry = () => {
    setRetryCount((n) => n + 1);
    setLoadState('ready');
  };

  return (
    <div className={`rexat-workspace${compactPrint ? ' rexat-workspace--print' : ''}`}>
      <a href="#rexat-main-content" className="rexat-skip-link">
        {copy.skipLink}
      </a>

      <div className="rexat-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Road Excavation Accountability Tracker' },
          ]}
        >
          <div className="rexat-toolbar">
            <div className="rexat-lang-switch" role="group" aria-label="Language selector">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`rexat-chip${language === lang.code ? ' rexat-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="rexat-chip"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((v) => !v)}
            >
              {compactPrint ? copy.compactPrintOn : copy.compactPrintOff}
            </button>
            <span className="rexat-storage-pill" role="status">
              {storageMode === 'localStorage' ? copy.storageLocal : copy.storageMemory}
            </span>
          </div>
        </StandardPageHeader>

        <aside className="rexat-disclaimer" role="note" aria-label={copy.disclaimerTitle}>
          <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
          <div className="rexat-small">
            Catalog v{CATALOG_METADATA.version} • Last maintained{' '}
            <code>{CATALOG_METADATA.lastMaintainedDate}</code> • Owner:{' '}
            {CATALOG_METADATA.ownerRole}
          </div>
        </aside>

        {browserOffline && (
          <div className="rexat-callout rexat-callout--warn" role="status">
            {copy.offlineBanner}
          </div>
        )}

        {recoveredFromCorruption && (
          <div className="rexat-callout rexat-callout--warn" role="alert">
            {copy.corruptRecovered}
          </div>
        )}

        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading accountability workspace"
            message="Preparing jurisdiction rules, permit records, and audit state..."
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Unable to initialize tracker workspace"
            errorCode="REXAT-LOAD-01"
            message="A local initialization error occurred. Retry to load the offline-capable reference catalog."
            retryCount={retryCount}
            onRetry={handleRetry}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <main id="rexat-main-content">
            <div className="rexat-tabs" role="tablist" aria-label="Accountability tracker sections">
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`rexat-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`rexat-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`rexat-tab${selected ? ' rexat-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`rexat-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`rexat-tab-${activeTab}`}
              className="rexat-tabpanel"
            >
              {activeTab === 'pathway' && (
                <AccountabilityPathwayPanel
                  jurisdictionId={jurisdictionId}
                  setJurisdictionId={setJurisdictionId}
                  roadCustodianType={roadCustodianType}
                  setRoadCustodianType={setRoadCustodianType}
                  utilityTypeId={utilityTypeId}
                  setUtilityTypeId={setUtilityTypeId}
                  permitStatusId={permitStatusId}
                  setPermitStatusId={setPermitStatusId}
                  stageId={stageId}
                  setStageId={setStageId}
                  routingPlan={routingPlan}
                />
              )}

              {activeTab === 'records' && (
                <PermitReconciliationPanel
                  permitRecords={ILLUSTRATIVE_PERMIT_RECORDS}
                  fieldReports={allFieldReports}
                  referenceDate={referenceDate}
                  copy={copy}
                />
              )}

              {activeTab === 'conflicts' && (
                <ConflictReviewPanel
                  conflicts={detectedConflicts}
                  conflictStates={persisted.conflictStates}
                  auditLog={persisted.auditLog}
                  auditIntegrity={auditIntegrity}
                  onReviewAction={handleReviewAction}
                  copy={copy}
                />
              )}

              {activeTab === 'log' && (
                <FieldReportLogPanel
                  userReports={persisted.userReports}
                  conflictStates={persisted.conflictStates}
                  auditLog={persisted.auditLog}
                  referenceDate={referenceDate}
                  onAddReport={handleAddReport}
                  onDeleteReport={handleDeleteReport}
                  onClearAll={handleClearAll}
                  copy={copy}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndGuidancePanel
                  checkedDocs={persisted.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  referenceDate={referenceDate}
                />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
