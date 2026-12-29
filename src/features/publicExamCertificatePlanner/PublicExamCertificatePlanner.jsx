import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { DEFAULT_REFERENCE_DATE, ROLES, ROLE_LABELS } from './schema.js';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  applyJurisdictionOverride,
  buildCommunityReport,
  buildIntakeDraft,
  exportSafeCsv,
  exportSafeJson,
  flagCaseAmbiguity,
  moderateCommunityReport,
  resolveCaseAmbiguity,
  restoreVersionAsNewDraft,
  summarizePlannerMetrics,
  toggleChecklistItem,
  transitionCaseStage,
} from './engine.js';
import {
  clearPlannerState,
  createDefaultPlannerState,
  loadPlannerState,
  savePlannerState,
} from './storage.js';
import { COPY } from './translations.js';
import {
  CaseQueuePanel,
  CommunityReportsPanel,
  IntakeDraftPanel,
  ReviewWorkbenchPanel,
  SourcesAndConfigPanel,
  VersionsAndRaciPanel,
} from './PlannerPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['queue', 'workbench', 'sources', 'community', 'versions', 'intake'];

function downloadTextFile(filename, content, mimeType) {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Non-browser or blocked download fallback.
  }
}

export default function PublicExamCertificatePlanner({
  initialTab = 'queue',
  simulateLoading = false,
  simulateError = '',
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'queue',
  );
  const [activeRole, setActiveRole] = useState('citizen_applicant');
  const [compactPrint, setCompactPrint] = useState(false);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? !navigator.onLine
      : false,
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(simulateLoading);
  const [fatalError, setFatalError] = useState(simulateError);

  const initialLoad = useMemo(() => loadPlannerState(), []);
  const [plannerState, setPlannerState] = useState(initialLoad.state);
  const [storageMode, setStorageMode] = useState(initialLoad.storageMode);
  const [selectedCaseId, setSelectedCaseId] = useState(
    initialLoad.state.cases[0]?.id || '',
  );

  const tabRefs = useRef([]);
  const t = COPY[language] || COPY.en;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  useEffect(() => {
    if (initialLoad.recoveredFromCorrupt) {
      setStatusMessage(
        'Recovered from invalid cached data and restored clean illustrative defaults.',
      );
    }
  }, [initialLoad.recoveredFromCorrupt]);

  const persistState = (nextState) => {
    setPlannerState(nextState);
    const saved = savePlannerState(nextState);
    setStorageMode(saved.storageMode);
  };

  const selectedCase = useMemo(
    () =>
      plannerState.cases.find((c) => c.id === selectedCaseId) ||
      plannerState.cases[0] ||
      null,
    [plannerState.cases, selectedCaseId],
  );

  const metrics = useMemo(
    () =>
      summarizePlannerMetrics(
        plannerState.cases,
        OFFICIAL_SOURCES,
        plannerState.communityReports,
        plannerState.configOverrides,
        referenceDate,
      ),
    [
      plannerState.cases,
      plannerState.communityReports,
      plannerState.configOverrides,
      referenceDate,
    ],
  );

  const notify = (ok, msg) => {
    if (ok) {
      setErrorMessage('');
      setStatusMessage(msg);
    } else {
      setStatusMessage('');
      setErrorMessage(msg);
    }
  };

  const handleTabKeyDown = (e, index) => {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (e.key === 'ArrowLeft')
      nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      e.preventDefault();
      const key = TAB_KEYS[nextIndex];
      setActiveTab(key);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const updateCaseInState = (updatedCase) => {
    persistState({
      ...plannerState,
      cases: plannerState.cases.map((item) =>
        item.id === updatedCase.id ? updatedCase : item,
      ),
    });
  };

  const handleTransitionStage = (caseId, targetStage, note) => {
    const target = plannerState.cases.find((c) => c.id === caseId);
    if (!target) return;
    const res = transitionCaseStage(target, targetStage, activeRole, note, {
      sources: OFFICIAL_SOURCES,
      configOverrides: plannerState.configOverrides,
      referenceDate,
    });
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    updateCaseInState(res.caseRecord);
    notify(true, `Updated ${target.maskedRef} to ${targetStage}.`);
  };

  const handleFlagAmbiguity = (caseId, payload) => {
    const target = plannerState.cases.find((c) => c.id === caseId);
    if (!target) return;
    const res = flagCaseAmbiguity(target, payload, activeRole, referenceDate);
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    updateCaseInState(res.caseRecord);
    notify(true, `Flagged ambiguity hold on ${target.maskedRef}.`);
  };

  const handleResolveAmbiguity = (caseId, ambId, status, note) => {
    const target = plannerState.cases.find((c) => c.id === caseId);
    if (!target) return;
    const res = resolveCaseAmbiguity(
      target,
      ambId,
      status,
      note,
      activeRole,
      referenceDate,
    );
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    updateCaseInState(res.caseRecord);
    notify(true, `Recorded ambiguity outcome (${status}) on ${target.maskedRef}.`);
  };

  const handleToggleChecklist = (caseId, itemIndex) => {
    const target = plannerState.cases.find((c) => c.id === caseId);
    if (!target) return;
    const res = toggleChecklistItem(target, itemIndex, activeRole, referenceDate);
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    updateCaseInState(res.caseRecord);
    notify(true, `Updated local checklist item for ${target.maskedRef}.`);
  };

  const handleRestoreVersion = (caseId, versionNumber) => {
    const target = plannerState.cases.find((c) => c.id === caseId);
    if (!target) return;
    const res = restoreVersionAsNewDraft(
      target,
      versionNumber,
      activeRole,
      referenceDate,
    );
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    updateCaseInState(res.caseRecord);
    notify(true, `Restored v${versionNumber} as a new draft on ${target.maskedRef}.`);
  };

  const handleCreateDraft = (payload) => {
    const res = buildIntakeDraft(payload, activeRole, referenceDate);
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    const nextCases = [res.record, ...plannerState.cases];
    persistState({ ...plannerState, cases: nextCases });
    setSelectedCaseId(res.record.id);
    setActiveTab('workbench');
    notify(
      true,
      `Created local draft ${res.record.maskedRef}.${res.warnings.length ? ` ${res.warnings.join(' ')}` : ''}`,
    );
  };

  const handleSaveOverride = (jurisdictionId, patch) => {
    const res = applyJurisdictionOverride(
      plannerState.configOverrides,
      jurisdictionId,
      patch,
      activeRole,
    );
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    persistState({ ...plannerState, configOverrides: res.configOverrides });
    notify(true, `Saved local override for ${jurisdictionId}.`);
  };

  const handleRevertOverride = (jurisdictionId) => {
    const next = { ...(plannerState.configOverrides || {}) };
    delete next[jurisdictionId];
    persistState({ ...plannerState, configOverrides: next });
    notify(true, `Reverted ${jurisdictionId} to repository default.`);
  };

  const handleSubmitCommunityReport = (payload) => {
    const res = buildCommunityReport(payload, activeRole, referenceDate);
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    persistState({
      ...plannerState,
      communityReports: [res.report, ...plannerState.communityReports],
    });
    notify(
      true,
      `Added unverified community report.${res.warnings.length ? ` ${res.warnings.join(' ')}` : ''}`,
    );
  };

  const handleModerateReport = (reportId, nextStatus, moderatorNote) => {
    const target = plannerState.communityReports.find((r) => r.id === reportId);
    if (!target) return;
    const res = moderateCommunityReport(
      target,
      nextStatus,
      moderatorNote,
      activeRole,
    );
    if (!res.ok) {
      notify(false, res.error);
      return;
    }
    persistState({
      ...plannerState,
      communityReports: plannerState.communityReports.map((r) =>
        r.id === reportId ? res.report : r,
      ),
    });
    notify(true, `Updated community report moderation status to ${nextStatus}.`);
  };

  const handleResetDemo = () => {
    clearPlannerState();
    const fresh = createDefaultPlannerState();
    persistState(fresh);
    setSelectedCaseId(fresh.cases[0]?.id || '');
    notify(true, 'Reset planner to illustrative sample data.');
  };

  const handleRetry = () => {
    setFatalError('');
    setIsLoading(false);
    const fresh = loadPlannerState();
    setPlannerState(fresh.state);
    setStorageMode(fresh.storageMode);
  };

  return (
    <main
      className={`pec-workspace ${compactPrint ? 'pec-workspace--compact' : ''}`}
    >
      <div className="pec-container">
        <StandardPageHeader
          eyebrow={t.eyebrow}
          badgeText={t.badgeText}
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Exam Certificate Planner' },
          ]}
          title={t.title}
          subtitle={t.subtitle}
        />

        <div className="pec-banners">
          <div className="pec-banner pec-banner--info" role="note">
            <strong>{t.infoBannerTitle}</strong>
            <p>{t.infoBannerText}</p>
          </div>
          <div className="pec-banner pec-banner--privacy" role="note">
            <strong>{t.privacyBannerTitle}</strong>
            <p>{t.privacyBannerText}</p>
          </div>
          {isOffline && (
            <div className="pec-banner pec-banner--offline" role="status">
              {t.offlineBanner}
            </div>
          )}
        </div>

        <section className="pec-toolbar" aria-label="Workspace controls">
          <label className="pec-field pec-field--inline">
            <span>{t.roleLabel}</span>
            <select
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
            >
              {ROLES.map((roleId) => (
                <option key={roleId} value={roleId}>
                  {ROLE_LABELS[roleId]}
                </option>
              ))}
            </select>
          </label>

          <label className="pec-field pec-field--inline">
            <span>{t.langLabel}</span>
            <select value={language} onChange={(e) => setLanguage(e.target.value)}>
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
            </select>
          </label>

          <div className="pec-toolbar__actions">
            <span className="pec-pill-neutral">Storage: {storageMode}</span>
            <button
              type="button"
              className="pec-btn"
              onClick={() => setCompactPrint((v) => !v)}
              aria-pressed={compactPrint}
            >
              {t.compactPrint}
            </button>
            <button
              type="button"
              className="pec-btn"
              onClick={() =>
                downloadTextFile(
                  'exam-certificate-planner-safe.json',
                  exportSafeJson(
                    plannerState.cases,
                    plannerState.communityReports,
                    plannerState.configOverrides,
                  ),
                  'application/json',
                )
              }
            >
              {t.exportJson}
            </button>
            <button
              type="button"
              className="pec-btn"
              onClick={() =>
                downloadTextFile(
                  'exam-certificate-planner-safe.csv',
                  exportSafeCsv(
                    plannerState.cases,
                    OFFICIAL_SOURCES,
                    plannerState.configOverrides,
                    referenceDate,
                  ),
                  'text/csv;charset=utf-8',
                )
              }
            >
              {t.exportCsv}
            </button>
            <button type="button" className="pec-btn" onClick={handleResetDemo}>
              {t.resetDemo}
            </button>
          </div>
        </section>

        <section className="pec-metrics" aria-label="Planner summary metrics">
          <div className="pec-metric-card">
            <span className="pec-metric-card__val">{metrics.totalCases}</span>
            <span className="pec-metric-card__label">Planning drafts</span>
          </div>
          <div className="pec-metric-card">
            <span className="pec-metric-card__val">{metrics.openAmbiguities}</span>
            <span className="pec-metric-card__label">Open ambiguity holds</span>
          </div>
          <div className="pec-metric-card">
            <span className="pec-metric-card__val">{metrics.uncertainCases}</span>
            <span className="pec-metric-card__label">Needs source verification</span>
          </div>
          <div className="pec-metric-card">
            <span className="pec-metric-card__val">
              {metrics.staleOrConflictingSources}
            </span>
            <span className="pec-metric-card__label">Stale / conflicting sources</span>
          </div>
          <div className="pec-metric-card pec-metric-card--unverified">
            <span className="pec-metric-card__val">
              {metrics.unverifiedCommunityReports}
            </span>
            <span className="pec-metric-card__label">Unverified community reports</span>
          </div>
        </section>

        {errorMessage && (
          <div className="pec-alert pec-alert--error" role="alert" aria-live="assertive">
            {errorMessage}
          </div>
        )}
        {statusMessage && (
          <div className="pec-alert pec-alert--ok" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {isLoading ? (
          <LoadingState
            title="Loading planner workspace"
            message="Validating local drafts and official source metadata..."
          />
        ) : fatalError ? (
          <ErrorState
            title="Planner temporarily unavailable"
            message={fatalError}
            onRetry={handleRetry}
          />
        ) : (
          <>
            <div
              className="pec-tablist"
              role="tablist"
              aria-label="Certificate planner sections"
            >
              {TAB_KEYS.map((key, index) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`pec-tab-${key}`}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    aria-controls={`pec-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`pec-tab ${selected ? 'pec-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {t.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`pec-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`pec-tab-${activeTab}`}
              className="pec-tabpanel"
            >
              {activeTab === 'queue' && (
                <CaseQueuePanel
                  cases={plannerState.cases}
                  selectedCaseId={selectedCase?.id}
                  onSelectCase={(id) => {
                    setSelectedCaseId(id);
                    setActiveTab('workbench');
                  }}
                  configOverrides={plannerState.configOverrides}
                  referenceDate={referenceDate}
                />
              )}
              {activeTab === 'workbench' && (
                <ReviewWorkbenchPanel
                  selectedCase={selectedCase}
                  activeRole={activeRole}
                  configOverrides={plannerState.configOverrides}
                  referenceDate={referenceDate}
                  onTransitionStage={handleTransitionStage}
                  onFlagAmbiguity={handleFlagAmbiguity}
                  onResolveAmbiguity={handleResolveAmbiguity}
                  onToggleChecklist={handleToggleChecklist}
                />
              )}
              {activeTab === 'sources' && (
                <SourcesAndConfigPanel
                  activeRole={activeRole}
                  configOverrides={plannerState.configOverrides}
                  referenceDate={referenceDate}
                  isOffline={isOffline}
                  onSaveOverride={handleSaveOverride}
                  onRevertOverride={handleRevertOverride}
                />
              )}
              {activeTab === 'community' && (
                <CommunityReportsPanel
                  reports={plannerState.communityReports}
                  activeRole={activeRole}
                  onSubmitReport={handleSubmitCommunityReport}
                  onModerateReport={handleModerateReport}
                />
              )}
              {activeTab === 'versions' && (
                <VersionsAndRaciPanel
                  selectedCase={selectedCase}
                  activeRole={activeRole}
                  onRestoreVersion={handleRestoreVersion}
                />
              )}
              {activeTab === 'intake' && (
                <IntakeDraftPanel
                  activeRole={activeRole}
                  onCreateDraft={handleCreateDraft}
                />
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
