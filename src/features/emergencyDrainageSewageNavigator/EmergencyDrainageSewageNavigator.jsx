/**
 * @file EmergencyDrainageSewageNavigator.jsx
 * @description Main responsive, plain-language, keyboard-accessible workspace for Issue #8120:
 * Emergency public drainage overflow and sewage exposure reporting navigator.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState) and auto-registers
 * via src/learn/routes/emergency-drainage-sewage-reporting-navigator.js.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Printer, ShieldCheck, WifiOff } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { CATALOG_METADATA, OFFICIAL_SOURCES, SYNTHETIC_SAMPLE_REPORTS } from './sources.js';
import {
  appendStatusEvent,
  createLocalReportRecord,
  resolveRoutingPlan,
  summarizeSourceFreshness,
} from './routingEngine.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import {
  ReportAndTriagePanel,
  ReportsHistoryPanel,
  RoutingAndEscalationPanel,
  SafetyAndEvidencePanel,
  SourcesAndStatusPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'triage', label: 'Report & Triage' },
  { id: 'routing', label: 'Routing & Escalation' },
  { id: 'evidence', label: 'Safety & Evidence' },
  { id: 'reports', label: 'Reports & History' },
  { id: 'sources', label: 'Sources & Status' },
]);

function createInitialDraft(preferences, referenceDate) {
  return {
    title: '',
    categoryId: preferences?.categoryId || 'sewage_overflow',
    hazardFlags: [],
    weatherContext: preferences?.weatherContext || 'dry',
    stateCode: preferences?.stateCode || 'OTHER',
    serviceAreaId: preferences?.serviceAreaId || 'municipal_corporation',
    district: '',
    wardOrZone: '',
    landmark: '',
    locationPrecision: 'omit',
    approxCoords: null,
    includeCoordsInExport: false,
    observedDate: referenceDate,
    summary: '',
    maskedRef: '',
    evidenceCheckSummary: '',
  };
}

export default function EmergencyDrainageSewageNavigator({
  initialTab = 'triage',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TABS.some((t) => t.id === initialTab) ? initialTab : 'triage';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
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

  const initialLoaded = useMemo(() => loadWorkspaceState(), []);
  const [reports, setReports] = useState(() => initialLoaded.state.reports);
  const [completedEscalationIds, setCompletedEscalationIds] = useState(
    () => initialLoaded.state.completedEscalationIds,
  );
  const [plainLanguage, setPlainLanguage] = useState(
    () => initialLoaded.state.preferences.plainLanguage,
  );
  const [lowBandwidth, setLowBandwidth] = useState(
    () => initialLoaded.state.preferences.lowBandwidth,
  );
  const [draft, setDraft] = useState(() =>
    createInitialDraft(initialLoaded.state.preferences, referenceDate),
  );
  const [storageMode, setStorageMode] = useState(initialLoaded.storageMode);
  const [storageError, setStorageError] = useState(initialLoaded.error || '');
  const [recoveredNotice, setRecoveredNotice] = useState(initialLoaded.recoveredFromCorrupt);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;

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

  const freshnessSummary = useMemo(
    () => summarizeSourceFreshness(OFFICIAL_SOURCES, referenceDate),
    [referenceDate],
  );

  const routingPlan = useMemo(
    () =>
      resolveRoutingPlan({
        categoryId: draft.categoryId,
        hazardFlags: draft.hazardFlags,
        weatherContext: draft.weatherContext,
        stateCode: draft.stateCode,
        serviceAreaId: draft.serviceAreaId,
        district: draft.district,
        wardOrZone: draft.wardOrZone,
        landmark: draft.landmark,
        approxCoords: draft.approxCoords,
        referenceDate,
      }),
    [
      draft.approxCoords,
      draft.categoryId,
      draft.district,
      draft.hazardFlags,
      draft.landmark,
      draft.serviceAreaId,
      draft.stateCode,
      draft.wardOrZone,
      draft.weatherContext,
      referenceDate,
    ],
  );

  function persist(nextReports, nextEscalationIds, nextPreferences) {
    const result = saveWorkspaceState({
      reports: nextReports,
      completedEscalationIds: nextEscalationIds,
      preferences: nextPreferences,
    });
    setStorageMode(result.storageMode);
    setStorageError(result.error || '');
  }

  function currentPreferences(overrides = {}) {
    return {
      stateCode: draft.stateCode,
      serviceAreaId: draft.serviceAreaId,
      categoryId: draft.categoryId,
      weatherContext: draft.weatherContext,
      plainLanguage,
      lowBandwidth,
      ...overrides,
    };
  }

  function handleDraftChange(patch) {
    const nextDraft = { ...draft, ...patch };
    setDraft(nextDraft);
    if (
      'stateCode' in patch ||
      'serviceAreaId' in patch ||
      'categoryId' in patch ||
      'weatherContext' in patch
    ) {
      persist(
        reports,
        completedEscalationIds,
        currentPreferences({
          stateCode: nextDraft.stateCode,
          serviceAreaId: nextDraft.serviceAreaId,
          categoryId: nextDraft.categoryId,
          weatherContext: nextDraft.weatherContext,
        }),
      );
    }
  }

  function handleSaveReport(payload) {
    const record = createLocalReportRecord(payload);
    const nextReports = [record, ...reports];
    setReports(nextReports);
    persist(nextReports, completedEscalationIds, currentPreferences());
    setActiveTab('reports');
    setLiveAnnouncement(
      `Saved local report draft: ${record.title}. Status: ${record.status}. Not submitted to any authority.`,
    );
  }

  function handleLinkFollowUp(parentId, draftSnapshot) {
    const parent = reports.find((item) => item.id === parentId);
    if (!parent) return;
    const followupNote = `Follow-up observation linked locally (${draftSnapshot.observedDate}): ${draftSnapshot.summary || draftSnapshot.title || 'Recurring drainage/sewage observation.'}`;
    const updatedParent = appendStatusEvent(parent, {
      status: 'reopened_recurred',
      note: followupNote,
      source: 'user_note',
    });
    const nextReports = reports.map((item) => (item.id === parentId ? updatedParent : item));
    setReports(nextReports);
    persist(nextReports, completedEscalationIds, currentPreferences());
    setActiveTab('reports');
    setLiveAnnouncement(`Added follow-up observation to existing report: ${parent.title}.`);
  }

  function handleUpdateStatus(reportId, status, note) {
    const nextReports = reports.map((rep) =>
      rep.id === reportId ? appendStatusEvent(rep, { status, note, source: 'user_note' }) : rep,
    );
    setReports(nextReports);
    persist(nextReports, completedEscalationIds, currentPreferences());
    setLiveAnnouncement('Status history updated locally.');
  }

  function handleDeleteReport(reportId) {
    const nextReports = reports.filter((rep) => rep.id !== reportId);
    setReports(nextReports);
    persist(nextReports, completedEscalationIds, currentPreferences());
    setLiveAnnouncement('Local report removed.');
  }

  function handleLoadSamples() {
    const existingIds = new Set(reports.map((rep) => rep.id));
    const additions = SYNTHETIC_SAMPLE_REPORTS.filter((sample) => !existingIds.has(sample.id));
    if (additions.length === 0) {
      setLiveAnnouncement('Synthetic sample reports are already loaded.');
      return;
    }
    const nextReports = [...additions, ...reports];
    setReports(nextReports);
    persist(nextReports, completedEscalationIds, currentPreferences());
    setLiveAnnouncement(`Loaded ${additions.length} synthetic illustrative sample reports.`);
  }

  function handleClearAll() {
    clearWorkspaceState();
    setReports([]);
    setCompletedEscalationIds([]);
    setRecoveredNotice(false);
    setStorageError('');
    setLiveAnnouncement('Cleared all local reports and escalation checklist items.');
  }

  function handleToggleEscalationStep(stepId) {
    const nextIds = completedEscalationIds.includes(stepId)
      ? completedEscalationIds.filter((id) => id !== stepId)
      : [...completedEscalationIds, stepId];
    setCompletedEscalationIds(nextIds);
    persist(reports, nextIds, currentPreferences());
    setLiveAnnouncement('Escalation checklist updated locally.');
  }

  function handleResetEscalation() {
    setCompletedEscalationIds([]);
    persist(reports, [], currentPreferences());
    setLiveAnnouncement('Escalation checklist cleared.');
  }

  function selectTab(nextTabId, shouldFocus = false) {
    if (!TABS.some((t) => t.id === nextTabId)) return;
    setActiveTab(nextTabId);
    const label = TABS.find((t) => t.id === nextTabId)?.label || nextTabId;
    setLiveAnnouncement(`Switched to ${label}.`);
    if (shouldFocus && tabRefs.current[nextTabId]) {
      tabRefs.current[nextTabId].focus();
    }
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      selectTab(TABS[nextIndex].id, true);
    }
  }

  return (
    <div className={`edsn-workspace${lowBandwidth ? ' edsn-workspace--lowbw' : ''}`}>
      <a href="#edsn-main-content" className="edsn-skip-link">
        Skip to drainage reporting navigator
      </a>

      <div className="edsn-container">
        <StandardPageHeader
          align="left"
          eyebrow="Public Sanitation & Emergency Preparedness"
          badgeText="Local Draft Only"
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency Drainage & Sewage Navigator' },
          ]}
          title="Emergency Public Drainage Overflow & Sewage Exposure Navigator"
          subtitle="Sort urgent hazards from routine repairs, route complaints across municipal, water, sanitation, pollution, and disaster authorities, protect your location privacy, and review dated official sources."
        >
          <div className="edsn-toolbar" role="group" aria-label="Reading and display preferences">
            <button
              type="button"
              className={`edsn-chip${plainLanguage ? ' edsn-chip--active' : ''}`}
              aria-pressed={plainLanguage}
              onClick={() => {
                const next = !plainLanguage;
                setPlainLanguage(next);
                persist(reports, completedEscalationIds, currentPreferences({ plainLanguage: next }));
                setLiveAnnouncement(next ? 'Plain language mode enabled.' : 'Standard wording enabled.');
              }}
            >
              Plain language: {plainLanguage ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className={`edsn-chip${lowBandwidth ? ' edsn-chip--active' : ''}`}
              aria-pressed={lowBandwidth}
              onClick={() => {
                const next = !lowBandwidth;
                setLowBandwidth(next);
                persist(reports, completedEscalationIds, currentPreferences({ lowBandwidth: next }));
                setLiveAnnouncement(
                  next ? 'Low-bandwidth compact mode enabled.' : 'Standard layout enabled.',
                );
              }}
            >
              Low-bandwidth mode: {lowBandwidth ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              className="edsn-chip"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              {!lowBandwidth && <Printer size={14} aria-hidden="true" />} Print guide
            </button>
          </div>
        </StandardPageHeader>

        <div
          className="edsn-callout edsn-callout--info"
          role="region"
          aria-label="Scope and non-submission notice"
        >
          {!lowBandwidth && <ShieldCheck size={20} aria-hidden="true" />}
          <div>
            <strong>Independent civic guidance — NOT a government portal or dispatch service</strong>
            <p className="edsn-small">
              Civic Help Setu does not submit complaints, monitor live sewage/weather feeds, or verify official repair timelines. For active danger (open manhole, live wire, collapse, or toxic fumes), dial <strong>112</strong> from a safe distance.
            </p>
            <p className="edsn-small edsn-muted">
              Ruleset: {CATALOG_METADATA.ruleVersion} · Last reviewed: {CATALOG_METADATA.lastReviewedDate} · Reference date: {referenceDate}
            </p>
          </div>
        </div>

        {isOffline && (
          <div className="edsn-callout edsn-callout--warning" role="status">
            {!lowBandwidth && <WifiOff size={18} aria-hidden="true" />}
            <span>
              <strong>Offline mode:</strong> Local triage, routing guidance, and saved drafts remain available on this device. External government portal links require connectivity.
            </span>
          </div>
        )}

        {freshnessSummary.needsStaleBanner && (
          <div className="edsn-callout edsn-callout--warning" role="status">
            {!lowBandwidth && <AlertTriangle size={18} aria-hidden="true" />}
            <span>
              <strong>Some sources need re-verification:</strong>{' '}
              {freshnessSummary.stale + freshnessSummary.expired} stale/expired,{' '}
              {freshnessSummary.missing} missing date/URL, and{' '}
              {freshnessSummary.conflicting} conflicting jurisdiction record(s). Confirm details on the official portal before filing.
            </span>
          </div>
        )}

        {recoveredNotice && (
          <div className="edsn-callout edsn-callout--warning" role="status">
            <span>
              Saved local notes could not be parsed and were reset cleanly. New drafts will save normally.
            </span>
          </div>
        )}

        <div className="edsn-visually-hidden" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        <main id="edsn-main-content">
          {effectiveLoadState === 'loading' && (
            <LoadingState
              title="Loading drainage and sewage reporting navigator"
              message="Preparing urgency triage rules, cross-agency contacts, safety guidance, and dated official sources…"
            />
          )}

          {effectiveLoadState === 'error' && (
            <ErrorState
              title="Unable to load reporting navigator"
              errorCode="EDSN_INIT_ERROR"
              message="A local loading error occurred. Retry to reload offline guidance, or contact 112 for immediate danger and sbmurban.org for urban sanitation complaints."
              retryCount={retryCount}
              maxRetries={3}
              onRetry={() => {
                setRetryCount((prev) => prev + 1);
                setLoadState('ready');
                setLiveAnnouncement('Navigator reloaded.');
              }}
            />
          )}

          {effectiveLoadState === 'ready' && (
            <>
              <div
                className="edsn-tablist"
                role="tablist"
                aria-label="Emergency drainage and sewage reporting sections"
              >
                {TABS.map((tab, idx) => (
                  <button
                    key={tab.id}
                    id={`edsn-tab-${tab.id}`}
                    ref={(el) => {
                      tabRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    className={`edsn-tab${activeTab === tab.id ? ' edsn-tab--active' : ''}`}
                    aria-selected={activeTab === tab.id}
                    aria-controls={`edsn-panel-${tab.id}`}
                    tabIndex={activeTab === tab.id ? 0 : -1}
                    onClick={() => selectTab(tab.id, false)}
                    onKeyDown={(event) => handleTabKeyDown(event, idx)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div
                id={`edsn-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`edsn-tab-${activeTab}`}
                tabIndex={0}
              >
                {activeTab === 'triage' && (
                  <ReportAndTriagePanel
                    draft={draft}
                    onDraftChange={handleDraftChange}
                    routingPlan={routingPlan}
                    existingReports={reports}
                    plainLanguage={plainLanguage}
                    lowBandwidth={lowBandwidth}
                    onSaveReport={handleSaveReport}
                    onLinkFollowUp={handleLinkFollowUp}
                    onGoToTab={(tab) => selectTab(tab, true)}
                    onAnnounce={setLiveAnnouncement}
                  />
                )}

                {activeTab === 'routing' && (
                  <RoutingAndEscalationPanel
                    routingPlan={routingPlan}
                    completedEscalationIds={completedEscalationIds}
                    onToggleEscalationStep={handleToggleEscalationStep}
                    onResetEscalation={handleResetEscalation}
                    lowBandwidth={lowBandwidth}
                    plainLanguage={plainLanguage}
                  />
                )}

                {activeTab === 'evidence' && (
                  <SafetyAndEvidencePanel
                    categoryId={draft.categoryId}
                    onEvidenceNoteReady={(evidenceCheckSummary) =>
                      handleDraftChange({ evidenceCheckSummary })
                    }
                    plainLanguage={plainLanguage}
                    lowBandwidth={lowBandwidth}
                  />
                )}

                {activeTab === 'reports' && (
                  <ReportsHistoryPanel
                    reports={reports}
                    storageMode={storageMode}
                    storageError={storageError}
                    referenceDate={referenceDate}
                    onUpdateStatus={handleUpdateStatus}
                    onDeleteReport={handleDeleteReport}
                    onLoadSamples={handleLoadSamples}
                    onClearAll={handleClearAll}
                    onAnnounce={setLiveAnnouncement}
                    lowBandwidth={lowBandwidth}
                  />
                )}

                {activeTab === 'sources' && (
                  <SourcesAndStatusPanel
                    referenceDate={referenceDate}
                    summary={freshnessSummary}
                    lowBandwidth={lowBandwidth}
                  />
                )}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
