import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import {
  auditCatalogIntegrity,
  buildCommunityReportRecord,
  buildSourceCorrectionDraft,
  buildWorkflowAndAuthorityPlan,
  exportExplorerSnapshotJson,
  queryDocumentPackets,
} from './engine.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import {
  clearAllExplorerData,
  loadExplorerState,
  saveChecklistState,
  saveCommunityReports,
  saveCorrectionDrafts,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  ChecklistPrintPanel,
  CommunityReportsPanel,
  DocumentExplorerPanel,
  EscalationGlossaryPanel,
  SourcesFreshnessPanel,
  WorkflowAuthorityPanel,
} from './ExplorerPanels.jsx';
import './workspace.css';

function triggerTextDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

const TAB_KEYS = ['explorer', 'workflow', 'checklists', 'sources', 'community', 'escalation'];

const DEFAULT_FILTERS = Object.freeze({
  stateCode: 'ALL',
  schemeId: 'ALL',
  workType: 'ALL',
  reviewState: 'ALL',
  conflictsOnly: false,
  search: '',
});

export default function RuralPublicWorksSocialAuditExplorer({
  initialTab = 'explorer',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'explorer';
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

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [wfStateCode, setWfStateCode] = useState('TN');
  const [wfSchemeId, setWfSchemeId] = useState('mgnrega_works');

  const [loaded] = useState(() => loadExplorerState());
  const [checkedDocTypes, setCheckedDocTypes] = useState(loaded.state.checkedDocTypes);
  const [communityReports, setCommunityReports] = useState(loaded.state.communityReports);
  const [correctionDrafts, setCorrectionDrafts] = useState(loaded.state.correctionDrafts);
  const [storageMode, setStorageMode] = useState(loaded.mode);
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    loaded.recoveredFromCorruption
      ? 'Recovered safely from unreadable local storage.'
      : '',
  );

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

  const queryResult = useMemo(
    () => queryDocumentPackets({ ...filters, referenceDate }),
    [filters, referenceDate],
  );

  const workflowPlan = useMemo(
    () =>
      buildWorkflowAndAuthorityPlan({
        stateCode: wfStateCode,
        schemeId: wfSchemeId,
        referenceDate,
      }),
    [wfStateCode, wfSchemeId, referenceDate],
  );

  const integrityReport = useMemo(
    () => auditCatalogIntegrity(referenceDate),
    [referenceDate],
  );

  const handleFilterChange = (patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setLiveAnnouncement('Document filters reset.');
  };

  const handleInspectWorkflow = (stateCode, schemeId) => {
    setWfStateCode(stateCode);
    setWfSchemeId(schemeId);
    setActiveTab('workflow');
    setLiveAnnouncement(`Opened workflow and authority map for ${stateCode}.`);
  };

  const handleToggleDocType = (docId) => {
    const next = new Set(checkedDocTypes);
    if (next.has(docId)) next.delete(docId);
    else next.add(docId);
    const saved = saveChecklistState(Array.from(next));
    setCheckedDocTypes(saved.checkedDocTypes);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Checklist updated locally.');
  };

  const handleClearChecklist = () => {
    const saved = saveChecklistState([]);
    setCheckedDocTypes(saved.checkedDocTypes);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Document checklist cleared.');
  };

  const handleAddCommunityReport = (input) => {
    const built = buildCommunityReportRecord(input);
    if (!built.valid) return built;
    const saved = saveCommunityReports([built.record, ...communityReports]);
    setCommunityReports(saved.communityReports);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Saved unverified community observation locally.');
    return built;
  };

  const handleDeleteCommunityReport = (id) => {
    const saved = saveCommunityReports(communityReports.filter((r) => r.id !== id));
    setCommunityReports(saved.communityReports);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Deleted unverified community observation.');
  };

  const handleAddCorrectionDraft = (input) => {
    const built = buildSourceCorrectionDraft(input);
    if (!built.valid) return built;
    const saved = saveCorrectionDrafts([built.draft, ...correctionDrafts]);
    setCorrectionDrafts(saved.correctionDrafts);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Saved source correction draft locally.');
    return built;
  };

  const handleDeleteCorrectionDraft = (id) => {
    const saved = saveCorrectionDrafts(correctionDrafts.filter((d) => d.id !== id));
    setCorrectionDrafts(saved.correctionDrafts);
    setStorageMode(saved.mode);
    setLiveAnnouncement('Removed source correction draft.');
  };

  const handleClearAll = () => {
    const cleared = clearAllExplorerData();
    setCheckedDocTypes(cleared.state.checkedDocTypes);
    setCommunityReports(cleared.state.communityReports);
    setCorrectionDrafts(cleared.state.correctionDrafts);
    setStorageMode(cleared.mode);
    setLiveAnnouncement('Cleared all local explorer data from this browser.');
  };

  const handleExportSnapshot = () => {
    const json = exportExplorerSnapshotJson({
      checkedDocTypes,
      communityReports,
      correctionDrafts,
      referenceDate,
    });
    triggerTextDownload(
      'rural-public-works-social-audit-snapshot.json',
      json,
      'application/json;charset=utf-8',
    );
    setLiveAnnouncement('Exported local explorer JSON snapshot.');
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    else return;

    event.preventDefault();
    const nextKey = TAB_KEYS[nextIdx];
    setActiveTab(nextKey);
    const btn = tabRefs.current[nextKey];
    if (btn && typeof btn.focus === 'function') btn.focus();
  };

  return (
    <div className={`rpwsa-workspace${compactPrint ? ' rpwsa-compact-print' : ''}`}>
      <a href="#rpwsa-main-panel" className="rpwsa-skip-link">
        {copy.skipLink}
      </a>
      <div className="rpwsa-visually-hidden" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <div className="rpwsa-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badgeText}
          badgeType="accent"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Rural Public Works Social Audit Explorer' },
          ]}
        >
          <div className="rpwsa-toolbar">
            <div className="rpwsa-lang-switch" role="group" aria-label="Language selector">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`rpwsa-chip${language === lang.code ? ' rpwsa-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => setLanguage(lang.code)}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="rpwsa-btn rpwsa-btn--ghost"
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.printStandard : copy.printCompact}
            </button>
            <button type="button" className="rpwsa-btn rpwsa-btn--ghost" onClick={handleExportSnapshot}>
              {copy.exportJson}
            </button>
            <button type="button" className="rpwsa-btn rpwsa-btn--ghost" onClick={handleClearAll}>
              {copy.clearLocalData}
            </button>
          </div>
          <p className="rpwsa-meta-strip">
            Rule version: <code>{CATALOG_METADATA.ruleVersion}</code> · Catalog reviewed:{' '}
            <code>{CATALOG_METADATA.catalogReviewedOn}</code> · Storage: <code>{storageMode}</code>
          </p>
        </StandardPageHeader>

        {isOffline && (
          <div className="rpwsa-alert rpwsa-alert--warning" role="status">
            <strong>Offline mode:</strong> {copy.offlineNotice}
          </div>
        )}

        <div className="rpwsa-notice-grid">
          <aside className="rpwsa-alert rpwsa-alert--info" aria-label={copy.disclaimerHeading}>
            <strong>{copy.disclaimerHeading}</strong>
            <p>{copy.disclaimerBody}</p>
          </aside>
          <aside className="rpwsa-alert rpwsa-alert--warning" aria-label={copy.safetyHeading}>
            <strong>{copy.safetyHeading}</strong>
            <p>{copy.safetyBody}</p>
          </aside>
        </div>

        {effectiveLoadState === 'loading' && (
          <LoadingState
            title="Loading rural public works social audit explorer"
            message="Preparing document catalog, authority map, and source freshness checks..."
          />
        )}

        {effectiveLoadState === 'error' && (
          <ErrorState
            title="Could not load social audit document catalog"
            message="A temporary issue prevented rendering the document explorer."
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setLoadState('ready');
            }}
          />
        )}

        {effectiveLoadState === 'ready' && (
          <>
            <div className="rpwsa-tablist" role="tablist" aria-label="Explorer sections">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[key] = el;
                    }}
                    id={`rpwsa-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls="rpwsa-main-panel"
                    tabIndex={selected ? 0 : -1}
                    className={`rpwsa-tab${selected ? ' rpwsa-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                    {key === 'community' && communityReports.length > 0
                      ? ` (${communityReports.length})`
                      : ''}
                  </button>
                );
              })}
            </div>

            <main
              id="rpwsa-main-panel"
              role="tabpanel"
              aria-labelledby={`rpwsa-tab-${activeTab}`}
              tabIndex={-1}
            >
              {activeTab === 'explorer' && (
                <DocumentExplorerPanel
                  queryResult={queryResult}
                  filters={filters}
                  onFilterChange={handleFilterChange}
                  onResetFilters={handleResetFilters}
                  onInspectWorkflow={handleInspectWorkflow}
                  communityCount={communityReports.length}
                />
              )}

              {activeTab === 'workflow' && (
                <WorkflowAuthorityPanel
                  plan={workflowPlan}
                  stateCode={wfStateCode}
                  schemeId={wfSchemeId}
                  onStateChange={setWfStateCode}
                  onSchemeChange={setWfSchemeId}
                />
              )}

              {activeTab === 'checklists' && (
                <ChecklistPrintPanel
                  checkedDocTypes={checkedDocTypes}
                  onToggleDocType={handleToggleDocType}
                  onClearChecklist={handleClearChecklist}
                  compactPrint={compactPrint}
                  onToggleCompactPrint={() => setCompactPrint((prev) => !prev)}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesFreshnessPanel
                  integrityReport={integrityReport}
                  correctionDrafts={correctionDrafts}
                  onAddCorrectionDraft={handleAddCorrectionDraft}
                  onDeleteCorrectionDraft={handleDeleteCorrectionDraft}
                />
              )}

              {activeTab === 'community' && (
                <CommunityReportsPanel
                  reports={communityReports}
                  onAddReport={handleAddCommunityReport}
                  onDeleteReport={handleDeleteCommunityReport}
                />
              )}

              {activeTab === 'escalation' && <EscalationGlossaryPanel />}
            </main>
          </>
        )}
      </div>
    </div>
  );
}
