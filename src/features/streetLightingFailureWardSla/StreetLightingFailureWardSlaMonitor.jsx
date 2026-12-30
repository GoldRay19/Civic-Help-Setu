/**
 * @file StreetLightingFailureWardSlaMonitor.jsx
 * @description Accessible, responsive, jurisdiction-aware civic workflow for
 * Street Lighting Failure Mapping and Ward-Level Repair SLA Monitor (#6925).
 */

import { useEffect, useMemo, useState } from 'react';
import { buildJurisdictionPlan } from './engine.js';
import { sanitizeMapEntry, sanitizeTrackerEntry } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  MAX_LOCAL_MAP_ENTRIES,
  MAX_TRACKER_ENTRIES,
} from './schema.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import { getUiCopy } from './translations.js';
import {
  ChecklistAndLifecyclePanel,
  FailureMapSlaPanel,
  GuidedRoutingPanel,
  OfficialSourcesPanel,
  TrackerAndCorrectionsPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_ORDER = ['planner', 'map', 'documents', 'sources', 'tracker'];

const FIELD_LABELS = Object.freeze({
  failureScenario: 'Observed Street Lighting Failure',
  stateCode: 'State / Union Territory',
  localBodyType: 'Local Body / Road Agency Track',
  corridorPriority: 'Corridor Priority Context',
  complainantRole: 'Reporter Context / Privacy Sensitivity',
  slaReceiptStatus: 'Official Complaint / SLA Receipt Status',
});

export default function StreetLightingFailureWardSlaMonitor({
  initialLanguage = 'en',
  initialTab = 'planner',
  initialStateCode = 'MH',
  simulateLoading = false,
  simulateLoadError = false,
  simulateOffline = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [activeTab, setActiveTab] = useState(
    TAB_ORDER.includes(initialTab) ? initialTab : 'planner',
  );
  const [compactView, setCompactView] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(simulateLoading));
  const [hasError, setHasError] = useState(Boolean(simulateLoadError));
  const [browserOffline, setBrowserOffline] = useState(() => {
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [answers, setAnswers] = useState({
    failureScenario: 'dark_stretch_cluster',
    stateCode: initialStateCode,
    localBodyType: 'municipal_corporation',
    corridorPriority: 'pedestrian_crossing',
    complainantRole: 'resident_commuter',
    slaReceiptStatus: 'not_submitted',
  });

  const [workspaceInit] = useState(() => loadWorkspaceState());
  const [workspaceState, setWorkspaceState] = useState(workspaceInit.state);
  const [storageMode, setStorageMode] = useState(workspaceInit.mode);
  const [announcement, setAnnouncement] = useState('');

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

  const copy = getUiCopy(language);
  const isOffline = Boolean(simulateOffline || browserOffline);

  const plan = useMemo(
    () => buildJurisdictionPlan(answers, referenceDate),
    [answers, referenceDate],
  );

  function persistNextState(next) {
    const saved = saveWorkspaceState(next);
    setWorkspaceState(saved.state);
    setStorageMode(saved.mode);
    return saved;
  }

  function handleAnswerChange(field, value) {
    setAnswers((prev) => ({ ...prev, [field]: value }));
    const label = FIELD_LABELS[field] || field;
    setAnnouncement(`Updated ${label}. Jurisdiction guidance refreshed.`);
  }

  function handleAddMapEntry(rawEntry) {
    const result = sanitizeMapEntry(rawEntry);
    if (!result.entry) {
      return result;
    }
    const nextEntries = [result.entry, ...workspaceState.localMapEntries].slice(
      0,
      MAX_LOCAL_MAP_ENTRIES,
    );
    const saved = persistNextState({ ...workspaceState, localMapEntries: nextEntries });
    setAnnouncement(
      saved.mode === 'memory'
        ? 'Pole observation saved for this session only (memory fallback).'
        : 'Local pole observation saved. Nothing was uploaded.',
    );
    return { ...result, storageMode: saved.mode };
  }

  function handleRemoveMapEntry(id) {
    const nextEntries = workspaceState.localMapEntries.filter((e) => e.id !== id);
    persistNextState({ ...workspaceState, localMapEntries: nextEntries });
    setAnnouncement('Local pole observation removed.');
  }

  function handleUpdateMapStatus(id, nextStatus) {
    const nextEntries = workspaceState.localMapEntries.map((e) =>
      e.id === id ? { ...e, status: nextStatus } : e,
    );
    persistNextState({ ...workspaceState, localMapEntries: nextEntries });
    setAnnouncement('Observation status updated locally.');
  }

  function handleToggleDoc(docId) {
    const exists = workspaceState.checkedDocs.includes(docId);
    const nextDocs = exists
      ? workspaceState.checkedDocs.filter((id) => id !== docId)
      : [...workspaceState.checkedDocs, docId];
    persistNextState({ ...workspaceState, checkedDocs: nextDocs });
    setAnnouncement(exists ? 'Checklist item unchecked.' : 'Checklist item marked ready.');
  }

  function handleResetDocs() {
    persistNextState({ ...workspaceState, checkedDocs: [] });
    setAnnouncement('Checklist ticks reset.');
  }

  function handleAddTrackerEntry(rawEntry) {
    const result = sanitizeTrackerEntry(rawEntry);
    if (!result.entry) {
      return result;
    }
    const nextEntries = [result.entry, ...workspaceState.trackerEntries].slice(
      0,
      MAX_TRACKER_ENTRIES,
    );
    const saved = persistNextState({ ...workspaceState, trackerEntries: nextEntries });
    setAnnouncement(
      saved.mode === 'memory'
        ? 'Tracker note saved for this session only (memory fallback).'
        : 'Local tracker note saved. Nothing was uploaded.',
    );
    return { ...result, storageMode: saved.mode };
  }

  function handleRemoveTrackerEntry(id) {
    const nextEntries = workspaceState.trackerEntries.filter((item) => item.id !== id);
    persistNextState({ ...workspaceState, trackerEntries: nextEntries });
    setAnnouncement('Local tracker note removed.');
  }

  function handleClearAllData() {
    const cleared = clearWorkspaceState();
    setWorkspaceState(cleared.state);
    setStorageMode(cleared.mode);
    setAnnouncement(copy.clearDataDone);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_ORDER.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_ORDER.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TAB_ORDER[nextIndex];
      setActiveTab(targetTab);
      if (typeof document !== 'undefined') {
        const el = document.getElementById(`slfw-tab-${targetTab}`);
        if (el) el.focus();
      }
    }
  }

  return (
    <div
      className={`slfw-workspace${compactView ? ' slfw-compact' : ''}`}
      data-testid="slfw-workspace"
    >
      <a href="#slfw-main-content" className="slfw-skip-link">
        {copy.skipLink}
      </a>

      <div className="slfw-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="slfw-header">
        <div>
          <span className="slfw-badge slfw-badge-info">{copy.scopeBadge}</span>
          <h1>{copy.title}</h1>
          <p className="slfw-subtitle">{copy.subtitle}</p>
        </div>

        <div className="slfw-toolbar slfw-no-print">
          <button
            type="button"
            className="slfw-btn"
            onClick={() => setLanguage((prev) => (prev === 'en' ? 'hi' : 'en'))}
          >
            {copy.langToggleLabel}
          </button>
          <button
            type="button"
            className="slfw-btn"
            aria-pressed={compactView}
            onClick={() => setCompactView((prev) => !prev)}
          >
            {compactView ? copy.compactOn : copy.compactOff}
          </button>
          <span className="slfw-badge">
            {storageMode === 'memory' ? copy.storageMemory : copy.storageLocal}
          </span>
          <button
            type="button"
            className="slfw-btn slfw-btn-danger"
            onClick={handleClearAllData}
          >
            {copy.clearDataBtn}
          </button>
        </div>
        {language === 'hi' && <p className="slfw-muted">{copy.bilingualNote}</p>}
      </header>

      <div className="slfw-banner slfw-banner-info" role="note">
        <strong>{copy.notGovtNoticeTitle}</strong>
        <p>{copy.notGovtNoticeBody}</p>
      </div>

      <div className="slfw-banner slfw-banner-critical" role="note">
        <strong>{copy.emergencyTitle}</strong>
        <p>{copy.emergencyBody}</p>
      </div>

      {isOffline && (
        <div className="slfw-banner slfw-banner-warning" role="status">
          <strong>{copy.offlineTitle}</strong>
          <p>{copy.offlineBody}</p>
        </div>
      )}

      <main id="slfw-main-content" tabIndex={-1}>
        {isLoading ? (
          <section className="slfw-card" aria-busy="true" role="status">
            <h2>{copy.loadingTitle}</h2>
            <p className="slfw-muted">{copy.loadingBody}</p>
          </section>
        ) : hasError ? (
          <section className="slfw-card" role="alert">
            <h2>{copy.errorTitle}</h2>
            <p className="slfw-muted">{copy.errorBody}</p>
            <button
              type="button"
              className="slfw-btn slfw-btn-primary"
              onClick={() => {
                setHasError(false);
                setIsLoading(false);
                setAnnouncement('Workspace reloaded.');
              }}
            >
              {copy.retryBtn}
            </button>
          </section>
        ) : (
          <>
            <div
              className="slfw-tablist"
              role="tablist"
              aria-label="Street lighting workflow sections"
            >
              {TAB_ORDER.map((tabId, index) => (
                <button
                  key={tabId}
                  id={`slfw-tab-${tabId}`}
                  type="button"
                  role="tab"
                  className="slfw-tab"
                  aria-selected={activeTab === tabId}
                  aria-controls={`slfw-panel-${tabId}`}
                  tabIndex={activeTab === tabId ? 0 : -1}
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[tabId]}
                </button>
              ))}
            </div>

            <div
              id={`slfw-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`slfw-tab-${activeTab}`}
            >
              {activeTab === 'planner' && (
                <GuidedRoutingPanel
                  plan={plan}
                  answers={answers}
                  onAnswerChange={handleAnswerChange}
                  onJumpToTab={(tabId) => setActiveTab(tabId)}
                />
              )}
              {activeTab === 'map' && (
                <FailureMapSlaPanel
                  plan={plan}
                  localMapEntries={workspaceState.localMapEntries}
                  onAddMapEntry={handleAddMapEntry}
                  onRemoveMapEntry={handleRemoveMapEntry}
                  onUpdateMapStatus={handleUpdateMapStatus}
                />
              )}
              {activeTab === 'documents' && (
                <ChecklistAndLifecyclePanel
                  plan={plan}
                  checkedDocs={workspaceState.checkedDocs}
                  onToggleDoc={handleToggleDoc}
                  onResetDocs={handleResetDocs}
                />
              )}
              {activeTab === 'sources' && <OfficialSourcesPanel plan={plan} />}
              {activeTab === 'tracker' && (
                <TrackerAndCorrectionsPanel
                  plan={plan}
                  workspaceState={workspaceState}
                  onAddTrackerEntry={handleAddTrackerEntry}
                  onRemoveTrackerEntry={handleRemoveTrackerEntry}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
