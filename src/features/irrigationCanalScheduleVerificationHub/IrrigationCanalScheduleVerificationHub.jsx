/**
 * @file IrrigationCanalScheduleVerificationHub.jsx
 * @description Accessible, responsive 6-tab citizen hub for verifying irrigation
 * canal schedules, water-release notices, superseding chains, conflicts,
 * official source freshness, and strictly separated community observations
 * (#7492).
 */

import { useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import { CANAL_SYSTEMS, OFFICIAL_NOTICES, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCommunityReportRecord,
  buildCorrectionDraftRecord,
  buildVerificationNoteRecord,
  buildVerificationWorkspace,
  exportVerificationCsv,
  exportVerificationJson,
  filterNotices,
  filterSources,
  getCanalSystemsForState,
} from './engine.js';
import {
  AuthoritiesGlossaryPanel,
  ChecklistExportPanel,
  CommunityReportsPanel,
  NoticesConflictsPanel,
  SourcesFreshnessPanel,
  VerifyWorkflowPanel,
} from './HubPanels.jsx';
import { isAllowlistedOfficialUrl } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  validateCommunityObservationDraft,
  validateNoticeDraft,
  validateVerificationNoteDraft,
} from './schema.js';
import {
  clearAllHubStorage,
  createDefaultWorkspaceState,
  loadCommunityReports,
  loadCorrectionDrafts,
  loadWorkspaceState,
  saveCommunityReports,
  saveCorrectionDrafts,
  saveWorkspaceState,
} from './storage.js';
import { getCopy } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['verify', 'notices', 'checklist', 'sources', 'community', 'authority'];

export default function IrrigationCanalScheduleVerificationHub({
  initialLoadState = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [workspaceState, setWorkspaceState] = useState(() => ({
    ...loadWorkspaceState(),
    referenceDate,
  }));
  const [communityReports, setCommunityReports] = useState(() => loadCommunityReports());
  const [correctionDrafts, setCorrectionDrafts] = useState(() => loadCorrectionDrafts());
  const [activeTab, setActiveTab] = useState('verify');
  const [announcement, setAnnouncement] = useState('');
  const [loadState, setLoadState] = useState(initialLoadState);

  const [noticeFilters, setNoticeFilters] = useState({
    query: '',
    stateCode: 'all',
    seasonFilter: 'all',
    noticeTypeFilter: 'all',
    reachFilter: 'all',
    statusFilter: 'all',
  });

  const [noteErrors, setNoteErrors] = useState([]);
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [communityErrors, setCommunityErrors] = useState([]);

  const tabRefs = useRef({});
  const copy = getCopy(workspaceState.language);

  const updateWorkspaceState = (patch) => {
    setWorkspaceState((prev) => {
      const next = { ...prev, ...patch };
      saveWorkspaceState(next);
      return next;
    });
  };

  const workspace = useMemo(
    () =>
      buildVerificationWorkspace({
        stateCode: workspaceState.stateCode,
        canalSystemId: workspaceState.canalSystemId,
        roleId: workspaceState.roleId,
        seasonFilter: workspaceState.seasonFilter,
        noticeTypeFilter: workspaceState.noticeTypeFilter,
        reachFilter: workspaceState.reachFilter,
        referenceDate: workspaceState.referenceDate,
      }),
    [workspaceState],
  );

  const filteredNotices = useMemo(
    () =>
      filterNotices({
        notices: OFFICIAL_NOTICES,
        ...noticeFilters,
        referenceDate: workspaceState.referenceDate,
      }),
    [noticeFilters, workspaceState.referenceDate],
  );

  const filteredSources = useMemo(
    () =>
      filterSources({
        sources: OFFICIAL_SOURCES,
        referenceDate: workspaceState.referenceDate,
      }),
    [workspaceState.referenceDate],
  );

  const csvPreview = useMemo(
    () =>
      exportVerificationCsv({
        notices: workspace.systemNotices,
        checklist: workspace.checklist,
        checkedIds: workspaceState.checkedChecklistIds,
        referenceDate: workspaceState.referenceDate,
      }),
    [workspace, workspaceState.checkedChecklistIds, workspaceState.referenceDate],
  );

  const jsonPreview = useMemo(
    () =>
      exportVerificationJson({
        workspace,
        checkedIds: workspaceState.checkedChecklistIds,
        verificationNotes: workspaceState.verificationNotes,
        communityReports,
        correctionDrafts,
        referenceDate: workspaceState.referenceDate,
      }),
    [workspace, workspaceState, communityReports, correctionDrafts],
  );

  const announce = (msg) => setAnnouncement(msg);

  const handleStateChange = (newStateCode) => {
    const systems = getCanalSystemsForState(newStateCode);
    const nextCanalId = systems[0]?.id || 'other-unlisted';
    updateWorkspaceState({ stateCode: newStateCode, canalSystemId: nextCanalId });
    announce(`Switched jurisdiction to ${newStateCode}.`);
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIdx];
      setActiveTab(targetKey);
      tabRefs.current[targetKey]?.focus?.();
    }
  };

  const handleToggleChecklist = (itemId) => {
    const current = new Set(workspaceState.checkedChecklistIds);
    if (current.has(itemId)) current.delete(itemId);
    else current.add(itemId);
    updateWorkspaceState({ checkedChecklistIds: Array.from(current) });
  };

  const handleAddNote = (noteText) => {
    const check = validateVerificationNoteDraft({ note: noteText });
    if (!check.valid) {
      setNoteErrors(check.errors);
      return false;
    }
    setNoteErrors([]);
    const record = buildVerificationNoteRecord({ noteText });
    updateWorkspaceState({
      verificationNotes: [record, ...workspaceState.verificationNotes],
    });
    announce(
      record.hadRedactions
        ? 'Local verification reminder saved with automatic PII redaction.'
        : 'Local verification reminder saved.',
    );
    return true;
  };

  const handleAddCorrectionDraft = (draft) => {
    const check = validateNoticeDraft(draft, isAllowlistedOfficialUrl);
    if (!check.valid) {
      setCorrectionErrors(check.errors);
      return false;
    }
    setCorrectionErrors([]);
    const canal = CANAL_SYSTEMS.find((c) => c.id === draft.canalSystemId);
    const record = buildCorrectionDraftRecord({
      draft,
      canalSystemName: canal?.name || 'Unlisted Canal',
    });
    const next = [record, ...correctionDrafts];
    setCorrectionDrafts(next);
    saveCorrectionDrafts(next);
    announce('Official notice correction draft saved locally pending review.');
    return true;
  };

  const handleAddCommunityReport = (draft) => {
    const check = validateCommunityObservationDraft(draft);
    if (!check.valid) {
      setCommunityErrors(check.errors);
      return false;
    }
    setCommunityErrors([]);
    const canal = CANAL_SYSTEMS.find((c) => c.id === draft.canalSystemId);
    const record = buildCommunityReportRecord({
      draft,
      canalSystemName: canal?.name || 'Unlisted Canal',
    });
    const next = [record, ...communityReports];
    setCommunityReports(next);
    saveCommunityReports(next);
    announce(
      record.hadRedactions
        ? 'Unverified community observation saved separately with automatic redaction.'
        : 'Unverified community observation saved separately from official records.',
    );
    return true;
  };

  const handleResetFilters = () => {
    setNoticeFilters({
      query: '',
      stateCode: 'all',
      seasonFilter: 'all',
      noticeTypeFilter: 'all',
      reachFilter: 'all',
      statusFilter: 'all',
    });
    announce('All notice filters reset.');
  };

  const handleClearLocalData = () => {
    clearAllHubStorage();
    setWorkspaceState({ ...createDefaultWorkspaceState(), referenceDate });
    setCommunityReports([]);
    setCorrectionDrafts([]);
    setNoteErrors([]);
    setCorrectionErrors([]);
    setCommunityErrors([]);
    announce('All local data cleared.');
  };

  if (loadState === 'loading') {
    return (
      <main className="icsvh-shell">
        <LoadingState
          title="Loading Irrigation Verification Hub"
          message="Preparing local canal schedules, provenance metadata, and verification checks..."
        />
      </main>
    );
  }

  if (loadState === 'error') {
    return (
      <main className="icsvh-shell">
        <ErrorState
          title="Unable to initialize verification hub"
          message="A temporary issue prevented rendering local reference data."
          onRetry={() => setLoadState('ready')}
          retryLabel="Reload Hub"
        />
      </main>
    );
  }

  return (
    <div
      className={`icsvh-shell${workspaceState.compactPrint ? ' icsvh-print-compact' : ''}`}
    >
      <a className="icsvh-skip-link" href="#icsvh-main-content">
        Skip to verification hub content
      </a>

      <StandardPageHeader
        eyebrow={copy.eyebrow}
        badgeText={copy.badge}
        badgeType="neutral"
        title={copy.title}
        subtitle={copy.subtitle}
        align="left"
        maxWidth="920px"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Canal Schedule Verification Hub' },
        ]}
      />

      <div className="icsvh-banner" role="note">
        {copy.unofficialNotice}
      </div>

      {copy.unofficialTranslationNote && (
        <div className="icsvh-banner icsvh-banner--warn" role="note">
          {copy.unofficialTranslationNote}
        </div>
      )}

      <div className="icsvh-toolbar">
        <div className="icsvh-counters">
          <span className="icsvh-counter-pill" data-testid="icsvh-official-count">
            {copy.officialCountLabel}: {workspace.health.totalOfficialNotices}
          </span>
          <span
            className="icsvh-counter-pill icsvh-counter-pill--community"
            data-testid="icsvh-community-count"
          >
            {copy.communityCountLabel}: {communityReports.length}
          </span>
        </div>

        <div className="icsvh-controls-inline">
          <label htmlFor="icsvh-lang-select" style={{ fontSize: '0.88rem', fontWeight: 600 }}>
            {copy.languageLabel}
          </label>
          <select
            id="icsvh-lang-select"
            className="icsvh-select"
            style={{ width: 'auto', minHeight: 40 }}
            value={workspaceState.language}
            onChange={(e) => updateWorkspaceState({ language: e.target.value })}
          >
            <option value="en">English</option>
            <option value="hi">हिन्दी</option>
          </select>

          <button
            type="button"
            className="icsvh-btn icsvh-btn--secondary"
            style={{ minHeight: 40 }}
            onClick={handleClearLocalData}
          >
            {copy.clearDataLabel}
          </button>
        </div>
      </div>

      <div className="icsvh-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="icsvh-tablist" role="tablist" aria-label="Canal verification hub sections">
        {TAB_KEYS.map((key, idx) => (
          <button
            key={key}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            id={`icsvh-tab-${key}`}
            role="tab"
            type="button"
            aria-selected={activeTab === key}
            aria-controls={`icsvh-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className={`icsvh-tab${key === 'community' ? ' icsvh-tab--community' : ''}`}
            onClick={() => setActiveTab(key)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[key]}
          </button>
        ))}
      </div>

      <main
        id="icsvh-main-content"
        role="tabpanel"
        aria-labelledby={`icsvh-tab-${activeTab}`}
      >
        <div id={`icsvh-panel-${activeTab}`}>
          {activeTab === 'verify' && (
            <VerifyWorkflowPanel
              state={workspaceState}
              workspace={workspace}
              onStateChange={handleStateChange}
              onCanalChange={(canalSystemId) => updateWorkspaceState({ canalSystemId })}
              onRoleChange={(roleId) => updateWorkspaceState({ roleId })}
              onJumpToTab={setActiveTab}
            />
          )}

          {activeTab === 'notices' && (
            <NoticesConflictsPanel
              filteredNotices={filteredNotices}
              conflictPairs={workspace.conflictPairs}
              filters={noticeFilters}
              onFilterChange={(field, value) =>
                setNoticeFilters((prev) => ({ ...prev, [field]: value }))
              }
              onResetFilters={handleResetFilters}
            />
          )}

          {activeTab === 'checklist' && (
            <ChecklistExportPanel
              checklist={workspace.checklist}
              checkedIds={workspaceState.checkedChecklistIds}
              onToggleChecklist={handleToggleChecklist}
              compactPrint={workspaceState.compactPrint}
              onToggleCompactPrint={(compactPrint) =>
                updateWorkspaceState({ compactPrint })
              }
              verificationNotes={workspaceState.verificationNotes}
              onAddNote={handleAddNote}
              noteErrors={noteErrors}
              csvPreview={csvPreview}
              jsonPreview={jsonPreview}
            />
          )}

          {activeTab === 'sources' && (
            <SourcesFreshnessPanel
              sources={filteredSources}
              sourceCounts={workspace.health.sourceCounts}
              correctionDrafts={correctionDrafts}
              onAddCorrectionDraft={handleAddCorrectionDraft}
              correctionErrors={correctionErrors}
              canalSystems={CANAL_SYSTEMS}
            />
          )}

          {activeTab === 'community' && (
            <CommunityReportsPanel
              communityReports={communityReports}
              onAddCommunityReport={handleAddCommunityReport}
              communityErrors={communityErrors}
              canalSystems={CANAL_SYSTEMS}
              defaultDate={workspaceState.referenceDate}
            />
          )}

          {activeTab === 'authority' && <AuthoritiesGlossaryPanel />}
        </div>
      </main>
    </div>
  );
}
