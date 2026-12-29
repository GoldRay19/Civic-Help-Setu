/**
 * Building Occupancy and Fire Compliance Public-Record Navigator (#7486)
 *
 * Auto-discovered route:
 *   /learn/building-occupancy-fire-compliance-navigator
 *
 * Reuses StandardPageHeader and AsyncStatePanel. Operates strictly offline
 * with zero government API calls, zero file uploads, PII-redacted local/session
 * state, and explicit official vs. unverified record separation.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Download,
  Lock,
  Printer,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { EMERGENCY_TRIGGERS } from './catalog.js';
import {
  appendAuditEvent,
  applyConflictReview,
  buildBriefText,
  buildChecklist,
  buildExportCsv,
  buildExportJsonBundle,
  createAuditEvent,
  createLocalObservationNote,
  evaluateEmergencyTriage,
  navigateComplianceRecords,
} from './engine.js';
import {
  AuditHistoryPanel,
  CrossCheckAndConflictsPanel,
  EmergencyBanner,
  GlossaryPanel,
  LifecycleAndAuthoritiesPanel,
  NavigatorPanel,
  SourceGapUpdatePanel,
  SourcesDirectoryPanel,
  UnverifiedObservationsPanel,
} from './NavigatorPanels.jsx';
import { DEFAULT_REFERENCE_DATE, SCHEMA_VERSION } from './schema.js';
import {
  loadWorkspaceState,
  purgeWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getTranslations } from './translations.js';
import './workspace.css';

const TAB_IDS = [
  'navigate',
  'crosscheck',
  'stages',
  'observations',
  'sources',
  'audit',
  'update',
  'glossary',
];

const DEFAULT_INPUTS = {
  jurisdictionId: 'delhi_nct',
  goalId: 'verify_public_records',
  occupancyId: 'residential',
  heightBandId: 'high_rise',
  buildingUseId: 'matches_sanctioned',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || !URL.createObjectURL) {
    return;
  }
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

export default function BuildingOccupancyFireComplianceNavigator({
  initialLoading = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('navigate');
  const [isLoading] = useState(initialLoading);
  const [storageError, setStorageError] = useState(null);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [selectedTriggerIds, setSelectedTriggerIds] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const [inputs, setInputs] = useState(DEFAULT_INPUTS);
  const [recordStatuses, setRecordStatuses] = useState({});
  const [checkedIds, setCheckedIds] = useState([]);
  const [conflictReviews, setConflictReviews] = useState({});
  const [localNotes, setLocalNotes] = useState([]);
  const [auditHistory, setAuditHistory] = useState([]);
  const [hydrated, setHydrated] = useState(false);

  const tabRefs = useRef({});
  const t = getTranslations(lang);

  useEffect(() => {
    const loaded = loadWorkspaceState();
    if (loaded.error) {
      setStorageError(loaded.error);
    } else if (loaded.state) {
      setInputs({ ...DEFAULT_INPUTS, ...loaded.state.inputs });
      setRecordStatuses(loaded.state.recordStatuses || {});
      setCheckedIds(loaded.state.checkedIds || []);
      setConflictReviews(loaded.state.conflictReviews || {});
      setLocalNotes(loaded.state.localNotes || []);
      setAuditHistory(loaded.state.auditHistory || []);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || storageError) return;
    const result = saveWorkspaceState(
      {
        schemaVersion: SCHEMA_VERSION,
        inputs,
        recordStatuses,
        checkedIds,
        conflictReviews,
        localNotes,
        auditHistory,
      },
      { sessionOnly }
    );
    if (!result.ok && result.error) {
      setStatusMessage(result.error);
    }
  }, [hydrated, storageError, sessionOnly, inputs, recordStatuses, checkedIds, conflictReviews, localNotes, auditHistory]);

  const triage = useMemo(
    () => evaluateEmergencyTriage(selectedTriggerIds),
    [selectedTriggerIds]
  );

  const navigationResult = useMemo(
    () =>
      navigateComplianceRecords(inputs, {
        referenceDate,
        recordStatuses,
      }),
    [inputs, referenceDate, recordStatuses]
  );

  const checklist = useMemo(
    () => buildChecklist(navigationResult, checkedIds),
    [navigationResult, checkedIds]
  );

  const logEvent = useCallback((eventType, summary, metadata = {}) => {
    const evt = createAuditEvent(eventType, summary, metadata);
    setAuditHistory((prev) => appendAuditEvent(prev, evt));
  }, []);

  const handleToggleTrigger = (id) => {
    setSelectedTriggerIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleChangeInput = (field, value) => {
    setInputs((prev) => ({ ...prev, [field]: value }));
    logEvent('navigator_input_changed', `Updated ${field} to "${value}".`, { field });
  };

  const handleChangeRecordStatus = (recordId, status) => {
    setRecordStatuses((prev) => ({ ...prev, [recordId]: status }));
    logEvent(
      'record_status_updated',
      `Set observed status for ${recordId} to "${status}".`,
      { recordId, status }
    );
  };

  const handleToggleChecklist = (id) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleApplyScenario = (scenario) => {
    setInputs({
      jurisdictionId: scenario.jurisdictionId,
      goalId: 'cross_check_oc_fire',
      occupancyId: scenario.occupancyId,
      heightBandId: scenario.heightBandId,
      buildingUseId: scenario.buildingUseId,
    });
    setRecordStatuses({ ...scenario.recordStatuses });
    setActiveTab('crosscheck');
    setStatusMessage(`Loaded synthetic scenario: ${scenario.title}`);
    logEvent('illustrative_scenario_loaded', `Loaded illustrative demo "${scenario.id}".`, {
      scenarioId: scenario.id,
    });
  };

  const handleReviewConflict = ({ conflictId, status, note }) => {
    const res = applyConflictReview(
      conflictReviews,
      { conflictId, status, note },
      referenceDate
    );
    if (!res.ok) return res;
    setConflictReviews(res.nextReviews);
    if (res.auditEvent) {
      setAuditHistory((prev) => appendAuditEvent(prev, res.auditEvent));
    }
    setStatusMessage(`Saved conflict review (${status}).`);
    return res;
  };

  const handleAddNote = (noteInput) => {
    const res = createLocalObservationNote(noteInput, localNotes, referenceDate);
    if (!res.ok) return res;
    setLocalNotes(res.nextNotes);
    if (res.auditEvent) {
      setAuditHistory((prev) => appendAuditEvent(prev, res.auditEvent));
    }
    setStatusMessage('Saved unverified local observation note.');
    return res;
  };

  const handleDeleteNote = (noteId) => {
    setLocalNotes((prev) => prev.filter((n) => n.id !== noteId));
    logEvent('local_note_removed', `Removed unverified local note ${noteId}.`, { noteId });
    setStatusMessage('Removed local note.');
  };

  const handleTogglePrivacyMode = () => {
    const next = !sessionOnly;
    setSessionOnly(next);
    if (next) {
      purgeWorkspaceState();
      setStatusMessage('Session-only privacy mode enabled. Local browser copy removed.');
    } else {
      setStatusMessage('Standard local browser saving re-enabled (auto-redacted).');
    }
    logEvent('privacy_mode_changed', `Session-only privacy mode set to ${next}.`, {
      sessionOnly: next,
    });
  };

  const handlePurgeAll = () => {
    purgeWorkspaceState();
    setStorageError(null);
    setInputs(DEFAULT_INPUTS);
    setRecordStatuses({});
    setCheckedIds([]);
    setConflictReviews({});
    setLocalNotes([]);
    setAuditHistory([]);
    setSelectedTriggerIds([]);
    setStatusMessage('Cleared all local workspace data.');
  };

  const handleTabKeyDown = (e, index) => {
    let targetIndex = null;
    if (e.key === 'ArrowRight') targetIndex = (index + 1) % TAB_IDS.length;
    if (e.key === 'ArrowLeft') targetIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (e.key === 'Home') targetIndex = 0;
    if (e.key === 'End') targetIndex = TAB_IDS.length - 1;
    if (targetIndex === null) return;
    e.preventDefault();
    const nextId = TAB_IDS[targetIndex];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const handleExportBrief = () => {
    const text = buildBriefText(navigationResult, conflictReviews, localNotes);
    triggerDownload('building-occupancy-fire-brief.txt', text, 'text/plain;charset=utf-8');
    logEvent('export_brief_txt', 'Exported plain-text navigation brief.');
  };

  const handleExportJson = () => {
    const json = buildExportJsonBundle(
      { inputs, recordStatuses, conflictReviews, localNotes, auditHistory },
      navigationResult,
      referenceDate
    );
    triggerDownload('building-occupancy-fire-workspace.json', json, 'application/json;charset=utf-8');
    logEvent('export_workspace_json', 'Exported redacted JSON bundle.');
  };

  const handleExportCsv = () => {
    const csv = buildExportCsv(navigationResult, localNotes, conflictReviews);
    triggerDownload('building-occupancy-fire-records.csv', csv, 'text/csv;charset=utf-8');
    logEvent('export_records_csv', 'Exported formula-safe CSV summary.');
  };

  if (isLoading) {
    return (
      <main className="bofr-page">
        <LoadingState
          title="Loading navigator"
          message="Preparing offline building occupancy and fire compliance reference data..."
        />
      </main>
    );
  }

  return (
    <main className="bofr-page">
      <StandardPageHeader
        eyebrow={t.eyebrow}
        eyebrowIcon={<Building2 size={16} aria-hidden="true" />}
        badgeText={t.badge}
        badgeType="warning"
        title={t.title}
        subtitle={t.subtitle}
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Learn', to: '/learn' },
          { label: 'Building Occupancy & Fire Navigator' },
        ]}
        align="left"
      />

      {storageError && (
        <ErrorState
          title="Local workspace recovery required"
          message={storageError}
          errorCode="STORAGE_CORRUPT"
          onRetry={handlePurgeAll}
          retryLabel="Reset Local Workspace"
        />
      )}

      <div className="bofr-disclaimer" role="note" aria-label="Platform disclaimer">
        <ShieldCheck size={20} aria-hidden="true" />
        <div>
          <strong>{t.disclaimerHeading}:</strong> {t.disclaimerBody}
        </div>
      </div>

      <EmergencyBanner
        t={t}
        triggers={EMERGENCY_TRIGGERS}
        selectedTriggerIds={selectedTriggerIds}
        onToggleTrigger={handleToggleTrigger}
        triage={triage}
      />

      <div className="bofr-toolbar" aria-label="Workspace controls">
        <div className="bofr-toolbar__left">
          <span className="bofr-offline-pill">
            <WifiOff size={14} aria-hidden="true" /> {t.offlineTag}
          </span>
          <label className="bofr-privacy-toggle">
            <input
              type="checkbox"
              checked={sessionOnly}
              onChange={handleTogglePrivacyMode}
            />
            <Lock size={14} aria-hidden="true" />
            <span>{t.privacyModeLabel}</span>
          </label>
        </div>

        <div className="bofr-toolbar__actions">
          <button
            type="button"
            className="bofr-btn bofr-btn--secondary"
            onClick={() => setLang((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {lang === 'en' ? 'हिन्दी' : 'English'}
          </button>
          <button type="button" className="bofr-btn bofr-btn--secondary" onClick={handleExportBrief}>
            <Download size={14} aria-hidden="true" /> {t.exportBriefBtn}
          </button>
          <button type="button" className="bofr-btn bofr-btn--secondary" onClick={handleExportJson}>
            {t.exportJsonBtn}
          </button>
          <button type="button" className="bofr-btn bofr-btn--secondary" onClick={handleExportCsv}>
            {t.exportCsvBtn}
          </button>
          <button
            type="button"
            className="bofr-btn bofr-btn--secondary"
            onClick={() => typeof window !== 'undefined' && window.print && window.print()}
          >
            <Printer size={14} aria-hidden="true" /> {t.printBtn}
          </button>
          <button type="button" className="bofr-btn bofr-btn--danger" onClick={handlePurgeAll}>
            <Trash2 size={14} aria-hidden="true" /> {t.purgeBtn}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bofr-status-toast" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <div className="bofr-tablist" role="tablist" aria-label="Navigator sections">
        {TAB_IDS.map((tabId, idx) => {
          const isSelected = activeTab === tabId;
          return (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[tabId] = el;
              }}
              type="button"
              role="tab"
              id={`bofr-tab-${tabId}`}
              aria-controls={`bofr-panel-${tabId}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              className={`bofr-tab ${isSelected ? 'bofr-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t.tabs[tabId]}
            </button>
          );
        })}
      </div>

      <section
        id={`bofr-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`bofr-tab-${activeTab}`}
        className="bofr-tabpanel"
      >
        {activeTab === 'navigate' && (
          <NavigatorPanel
            t={t}
            inputs={inputs}
            onChangeInput={handleChangeInput}
            navigationResult={navigationResult}
            checklist={checklist}
            onToggleChecklist={handleToggleChecklist}
            onApplyScenario={handleApplyScenario}
          />
        )}
        {activeTab === 'crosscheck' && (
          <CrossCheckAndConflictsPanel
            t={t}
            recordStatuses={recordStatuses}
            onChangeRecordStatus={handleChangeRecordStatus}
            navigationResult={navigationResult}
            conflictReviews={conflictReviews}
            onReviewConflict={handleReviewConflict}
          />
        )}
        {activeTab === 'stages' && (
          <LifecycleAndAuthoritiesPanel navigationResult={navigationResult} />
        )}
        {activeTab === 'observations' && (
          <UnverifiedObservationsPanel
            t={t}
            localNotes={localNotes}
            onAddNote={handleAddNote}
            onDeleteNote={handleDeleteNote}
          />
        )}
        {activeTab === 'sources' && (
          <SourcesDirectoryPanel t={t} referenceDate={referenceDate} />
        )}
        {activeTab === 'audit' && (
          <AuditHistoryPanel t={t} auditHistory={auditHistory} />
        )}
        {activeTab === 'update' && (
          <SourceGapUpdatePanel
            onDraftCreated={() =>
              logEvent('source_gap_draft_created', 'Generated local unsent source correction draft.')
            }
          />
        )}
        {activeTab === 'glossary' && <GlossaryPanel />}
      </section>
    </main>
  );
}
