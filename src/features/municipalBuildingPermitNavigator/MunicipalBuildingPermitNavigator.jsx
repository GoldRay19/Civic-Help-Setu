/**
 * @file MunicipalBuildingPermitNavigator.jsx
 * @description Main accessible page for the Municipal Building Permit and Completion
 * Certificate Navigator (#7278).
 *
 * Route: /learn/municipal-building-permit-completion-certificate-navigator
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, ShieldAlert } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { OFFICIAL_SOURCES, REFERENCE_DATE } from './catalog.js';
import { getCopy } from './translations.js';
import {
  buildInspectionChecklist,
  buildSafeExport,
  filterOfficialSources,
  resolvePermitWorkflow,
} from './engine.js';
import {
  clearLocalState,
  createEmptyLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import {
  ConfigurationPanel,
  FeesAndEscalationPanel,
  GlossaryPanel,
  InspectionsAndCertsPanel,
  LocalNotesAndExportPanel,
  ScrutinyRevisionPanel,
  SourcesAndUpdatePanel,
  WorkflowStagesPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_IDS = Object.freeze([
  'workflow',
  'scrutiny',
  'inspections',
  'fees',
  'sources',
  'tracker',
  'glossary',
]);

const DEFAULT_CONFIG = Object.freeze({
  jurisdictionId: 'delhi-mcd',
  buildingCategoryId: 'standard-residential',
  applicationPath: 'new_plan',
  overlays: [],
  hasDeficiencies: false,
});

function triggerDownload({ filename, content, mimeType }) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function MunicipalBuildingPermitNavigator() {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('workflow');
  const [config, setConfig] = useState(DEFAULT_CONFIG);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdictionScopeOnly, setJurisdictionScopeOnly] = useState(false);
  const [scrutinyResult, setScrutinyResult] = useState(null);
  const [viewState, setViewState] = useState('ready'); // ready | loading | error
  const [retryCount, setRetryCount] = useState(0);
  const [announcement, setAnnouncement] = useState('');
  const [localState, setLocalState] = useState(createEmptyLocalState);
  const [storageWarning, setStorageWarning] = useState('');

  const tabRefs = useRef({});
  const timerRef = useRef(null);
  const copy = getCopy(lang);

  useEffect(() => {
    const loaded = loadLocalState();
    setLocalState(loaded.state);
    if (loaded.warning) setStorageWarning(loaded.warning);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const persistState = (nextState) => {
    setLocalState(nextState);
    const saved = saveLocalState(nextState);
    setStorageWarning(saved.warning || '');
  };

  const workflow = useMemo(
    () =>
      resolvePermitWorkflow({
        ...config,
        completedStageIds: localState.completedStageIds,
        referenceDate: REFERENCE_DATE,
      }),
    [config, localState.completedStageIds]
  );

  const checklist = useMemo(
    () =>
      buildInspectionChecklist({
        applicationPath: config.applicationPath,
        buildingCategoryId: config.buildingCategoryId,
        overlays: config.overlays,
      }),
    [config.applicationPath, config.buildingCategoryId, config.overlays]
  );

  const sourceView = useMemo(
    () =>
      filterOfficialSources(OFFICIAL_SOURCES, {
        jurisdictionId: jurisdictionScopeOnly ? config.jurisdictionId : 'all',
        statusFilter,
        searchQuery,
        referenceDate: REFERENCE_DATE,
      }),
    [jurisdictionScopeOnly, config.jurisdictionId, statusFilter, searchQuery]
  );

  const handleConfigChange = (patch) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    if (patch.jurisdictionId) {
      setAnnouncement(`Updated jurisdiction filter.`);
    }
  };

  const handleLoadDemo = (demo) => {
    setConfig({ ...demo.config });
    setActiveTab('workflow');
    setAnnouncement(`Loaded illustrative demo: ${demo.title}`);
  };

  const handleResetFilters = () => {
    setConfig(DEFAULT_CONFIG);
    setStatusFilter('all');
    setSearchQuery('');
    setJurisdictionScopeOnly(false);
    setViewState('ready');
    setAnnouncement('Reset scenario and source filters to defaults.');
  };

  const handleToggleStage = (stageId) => {
    const set = new Set(localState.completedStageIds);
    if (set.has(stageId)) set.delete(stageId);
    else set.add(stageId);
    persistState({ ...localState, completedStageIds: Array.from(set) });
  };

  const handleToggleInspection = (itemId) => {
    const set = new Set(localState.completedInspectionIds);
    if (set.has(itemId)) set.delete(itemId);
    else set.add(itemId);
    persistState({ ...localState, completedInspectionIds: Array.from(set) });
  };

  const handleToggleConsent = (consentGranted) => {
    persistState({ ...localState, consentGranted });
    setAnnouncement(
      consentGranted
        ? 'Local browser storage enabled (redacted notes only).'
        : 'Local browser storage disabled and cleared.'
    );
  };

  const handleAddNote = (note) => {
    const nextNote = {
      ...note,
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      savedAt: REFERENCE_DATE,
    };
    persistState({ ...localState, notes: [nextNote, ...localState.notes] });
    setAnnouncement('Added redacted local preparation note.');
  };

  const handleDeleteNote = (noteId) => {
    persistState({
      ...localState,
      notes: localState.notes.filter((n) => n.id !== noteId),
    });
    setAnnouncement('Removed local preparation note.');
  };

  const handlePurgeAll = () => {
    clearLocalState();
    setLocalState(createEmptyLocalState());
    setStorageWarning('');
    setAnnouncement('All local data for this navigator was purged.');
  };

  const handleExport = (format) => {
    if (!workflow.ok) return;
    const file = buildSafeExport({
      format,
      workflow,
      notes: localState.notes,
      scrutinyResult,
      referenceDate: REFERENCE_DATE,
    });
    triggerDownload(file);
    setAnnouncement(`Prepared redacted ${format.toUpperCase()} summary download.`);
  };

  const handleSimulateState = (nextMode) => {
    setViewState(nextMode);
    if (nextMode === 'loading') {
      setAnnouncement(copy.states.loadingTitle);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setViewState('ready');
        setAnnouncement('Workflow view ready.');
      }, 900);
    } else if (nextMode === 'error') {
      setAnnouncement(copy.states.errorTitle);
    }
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
    setAnnouncement('Recovered navigator view.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (currentIndex + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TAB_IDS.length - 1;
    if (targetIndex === null) return;
    event.preventDefault();
    const nextId = TAB_IDS[targetIndex];
    setActiveTab(nextId);
    const el = tabRefs.current[nextId];
    if (el && typeof el.focus === 'function') el.focus();
  };

  return (
    <main className="mbpn-page">
      <a href="#mbpn-workspace" className="mbpn-skip-link">
        {copy.skipLink}
      </a>

      <div className="mbpn-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          eyebrowIcon={<Building2 size={16} />}
          badgeText={copy.badge}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Building Permit & CC/OC Navigator' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="mbpn-toolbar">
            <label htmlFor="mbpn-lang-select" className="mbpn-toolbar__label">
              {copy.languageLabel}
            </label>
            <select
              id="mbpn-lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
            </select>
            <span className="mbpn-toolbar__meta">
              {copy.labels.referenceDate}: <strong>{REFERENCE_DATE}</strong>
            </span>
          </div>
        </StandardPageHeader>

        <div className="mbpn-disclaimer" role="note" aria-label={copy.disclaimerTitle}>
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <strong>{copy.disclaimerTitle}:</strong> {copy.disclaimerBody}
          </div>
        </div>

        <div id="mbpn-workspace" tabIndex={-1}>
          <ConfigurationPanel
            copy={copy}
            config={config}
            onChangeConfig={handleConfigChange}
            onLoadDemo={handleLoadDemo}
            onResetFilters={handleResetFilters}
          />

          <div
            className="mbpn-tabs"
            role="tablist"
            aria-label="Building permit navigator sections"
          >
            {TAB_IDS.map((tabId, index) => {
              const selected = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  ref={(node) => {
                    tabRefs.current[tabId] = node;
                  }}
                  id={`mbpn-tab-${tabId}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`mbpn-panel-${tabId}`}
                  tabIndex={selected ? 0 : -1}
                  className={`mbpn-tab${selected ? ' is-selected' : ''}`}
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[tabId]}
                </button>
              );
            })}
          </div>

          <div
            className="mbpn-sr-only"
            role="status"
            aria-live="polite"
            aria-atomic="true"
          >
            {announcement}
          </div>

          <div
            id={`mbpn-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`mbpn-tab-${activeTab}`}
            className="mbpn-tabpanel"
          >
            {viewState === 'loading' ? (
              <LoadingState
                title={copy.states.loadingTitle}
                message={copy.states.loadingMessage}
              />
            ) : viewState === 'error' ? (
              <ErrorState
                title={copy.states.errorTitle}
                message="Simulated view refresh error. No data was lost and no network request was sent."
                errorCode="PREVIEW_RETRY"
                onRetry={handleRetry}
                retryCount={retryCount}
                maxRetries={5}
              />
            ) : !workflow.ok ? (
              <ErrorState
                title="Invalid scenario selection"
                message={workflow.error}
                onRetry={handleResetFilters}
                retryLabel="Reset to defaults"
              />
            ) : (
              <>
                {activeTab === 'workflow' && (
                  <WorkflowStagesPanel
                    workflow={workflow}
                    onToggleStage={handleToggleStage}
                  />
                )}
                {activeTab === 'scrutiny' && (
                  <ScrutinyRevisionPanel onScrutinyChange={setScrutinyResult} />
                )}
                {activeTab === 'inspections' && (
                  <InspectionsAndCertsPanel
                    workflow={workflow}
                    checklist={checklist}
                    completedInspectionIds={localState.completedInspectionIds}
                    onToggleInspection={handleToggleInspection}
                  />
                )}
                {activeTab === 'fees' && (
                  <FeesAndEscalationPanel workflow={workflow} />
                )}
                {activeTab === 'sources' && (
                  <SourcesAndUpdatePanel
                    copy={copy}
                    sourceView={sourceView}
                    statusFilter={statusFilter}
                    searchQuery={searchQuery}
                    jurisdictionScopeOnly={jurisdictionScopeOnly}
                    referenceDate={REFERENCE_DATE}
                    onStatusFilterChange={setStatusFilter}
                    onSearchQueryChange={setSearchQuery}
                    onScopeToggle={setJurisdictionScopeOnly}
                    onResetSearch={() => {
                      setStatusFilter('all');
                      setSearchQuery('');
                      setJurisdictionScopeOnly(false);
                    }}
                    onSimulateState={handleSimulateState}
                  />
                )}
                {activeTab === 'tracker' && (
                  <LocalNotesAndExportPanel
                    copy={copy}
                    workflow={workflow}
                    localState={localState}
                    storageWarning={storageWarning}
                    onToggleConsent={handleToggleConsent}
                    onAddNote={handleAddNote}
                    onDeleteNote={handleDeleteNote}
                    onPurgeAll={handlePurgeAll}
                    onExport={handleExport}
                  />
                )}
                {activeTab === 'glossary' && <GlossaryPanel />}
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
