import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA } from './catalog.js';
import {
  buildSafeCsvExport,
  buildSafeJsonExport,
  computeSummaryMetrics,
  createSafeCommunityReport,
  createSafeDraftCase,
  filterCases,
  flagCommunityReportNeedsVerification,
  raiseAmbiguityHold,
  resolveAmbiguityHold,
  restoreCaseSnapshotAsDraft,
  revertJurisdictionOverride,
  saveJurisdictionOverride,
  toggleChecklistDoc,
  transitionCaseStage,
} from './engine.js';
import {
  CaseQueuePanel,
  CommunityReportsPanel,
  NewDraftIntakePanel,
  PathwayReviewPanel,
  SourcesAndConfigPanel,
  VersionsAndRaciPanel,
} from './PathwayPanels.jsx';
import { DEFAULT_REFERENCE_DATE, ROLES } from './schema.js';
import { loadPathwayState, resetPathwayState, savePathwayState } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import './workspace.css';

const TAB_KEYS = ['queue', 'review', 'sources', 'community', 'versions', 'intake'];

function triggerSafeDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 100);
  return true;
}

export default function HigherEduFeeRefundPathway({
  initialTab = 'queue',
  initialLanguage = 'en',
  initialRole = 'student_citizen',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'queue';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [actorRole, setActorRole] = useState(
    ROLES.some((r) => r.id === initialRole) ? initialRole : 'student_citizen',
  );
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

  const [loaded] = useState(() => loadPathwayState());
  const [state, setState] = useState(loaded.state);
  const [storageMode, setStorageMode] = useState(loaded.mode);
  const [selectedCaseId, setSelectedCaseId] = useState(loaded.state.cases[0]?.id || '');
  const [filters, setFilters] = useState({
    query: '',
    jurisdictionId: 'all',
    issueType: 'all',
    certaintyState: 'all',
    stage: 'all',
  });
  const [liveAnnouncement, setLiveAnnouncement] = useState(
    loaded.recoveredFromCorrupt
      ? 'Recovered from corrupted local storage using safe sample data.'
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

  const persistNext = (nextState, announcement = '') => {
    const saved = savePathwayState(nextState);
    setState(saved.state);
    setStorageMode(saved.mode);
    if (announcement) setLiveAnnouncement(announcement);
  };

  const updateCaseInState = (updatedCase, announcement) => {
    const nextCases = state.cases.map((c) => (c.id === updatedCase.id ? updatedCase : c));
    persistNext({ ...state, cases: nextCases }, announcement);
  };

  const filteredCases = useMemo(
    () => filterCases(state.cases, filters, state.overrides, referenceDate),
    [state.cases, filters, state.overrides, referenceDate],
  );

  const selectedCase = useMemo(
    () => state.cases.find((c) => c.id === selectedCaseId) || state.cases[0] || null,
    [state.cases, selectedCaseId],
  );

  const metrics = useMemo(
    () => computeSummaryMetrics(state.cases, state.communityReports, state.overrides, referenceDate),
    [state.cases, state.communityReports, state.overrides, referenceDate],
  );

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
    tabRefs.current[nextKey]?.focus();
  };

  const handleToggleDoc = (caseId, docId) => {
    const target = state.cases.find((c) => c.id === caseId);
    if (!target) return { ok: false, error: 'Case not found.' };
    const res = toggleChecklistDoc(target, docId, actorRole);
    if (res.ok) updateCaseInState(res.record, `Updated evidence checklist for ${target.maskedRef}.`);
    return res;
  };

  const handleTransitionStage = (caseId, targetStage, note, resolvedProfile) => {
    const target = state.cases.find((c) => c.id === caseId);
    if (!target) return { ok: false, error: 'Case not found.' };
    const res = transitionCaseStage(target, targetStage, actorRole, note, resolvedProfile);
    if (res.ok) updateCaseInState(res.record, `Moved ${target.maskedRef} to stage ${targetStage}.`);
    return res;
  };

  const handleRaiseHold = (caseId, reason) => {
    const target = state.cases.find((c) => c.id === caseId);
    if (!target) return { ok: false, error: 'Case not found.' };
    const res = raiseAmbiguityHold(target, reason, actorRole);
    if (res.ok) updateCaseInState(res.record, `Raised ambiguity hold on ${target.maskedRef}.`);
    return res;
  };

  const handleResolveHold = (caseId, resolutionNote) => {
    const target = state.cases.find((c) => c.id === caseId);
    if (!target) return { ok: false, error: 'Case not found.' };
    const res = resolveAmbiguityHold(target, resolutionNote, actorRole);
    if (res.ok) updateCaseInState(res.record, `Resolved ambiguity hold on ${target.maskedRef}.`);
    return res;
  };

  const handleRestoreVersion = (caseId, versionId) => {
    const target = state.cases.find((c) => c.id === caseId);
    if (!target) return { ok: false, error: 'Case not found.' };
    const res = restoreCaseSnapshotAsDraft(target, versionId, actorRole);
    if (res.ok) updateCaseInState(res.record, `Restored ${versionId} as new draft for ${target.maskedRef}.`);
    return res;
  };

  const handleCreateDraft = (input) => {
    const res = createSafeDraftCase(input, actorRole);
    if (res.ok) {
      persistNext(
        { ...state, cases: [res.record, ...state.cases] },
        `Created local planning draft ${res.record.maskedRef}.`,
      );
      setSelectedCaseId(res.record.id);
    }
    return res;
  };

  const handleSubmitCommunityReport = (input) => {
    const res = createSafeCommunityReport(input, actorRole);
    if (res.ok) {
      persistNext(
        { ...state, communityReports: [res.report, ...state.communityReports] },
        'Submitted unverified community observation locally.',
      );
    }
    return res;
  };

  const handleFlagCommunityReport = (reportId) => {
    const nextReports = flagCommunityReportNeedsVerification(state.communityReports, reportId);
    persistNext(
      { ...state, communityReports: nextReports },
      'Flagged unverified report as needing verification.',
    );
  };

  const handleSaveOverride = (input) => {
    const res = saveJurisdictionOverride(state.overrides, input, actorRole);
    if (res.ok) {
      persistNext(
        { ...state, overrides: res.overrides },
        `Saved local jurisdiction override for ${input.jurisdictionId}.`,
      );
    }
    return res;
  };

  const handleRevertOverride = (jurisdictionId) => {
    const res = revertJurisdictionOverride(state.overrides, jurisdictionId, actorRole);
    if (res.ok) {
      persistNext(
        { ...state, overrides: res.overrides },
        `Reverted local jurisdiction override for ${jurisdictionId}.`,
      );
    }
    return res;
  };

  const handleResetDemo = () => {
    const reset = resetPathwayState();
    setState(reset.state);
    setStorageMode(reset.mode);
    setSelectedCaseId(reset.state.cases[0]?.id || '');
    setLiveAnnouncement('Reset demo data to initial illustrative cases.');
  };

  const handleExportJson = () => {
    const content = buildSafeJsonExport(state, state.overrides, referenceDate);
    triggerSafeDownload('higher-edu-fee-refund-pathway.json', content, 'application/json');
    setLiveAnnouncement('Prepared safe JSON export.');
  };

  const handleExportCsv = () => {
    const content = buildSafeCsvExport(state.cases, state.overrides, referenceDate);
    triggerSafeDownload('higher-edu-fee-refund-pathway.csv', content, 'text/csv;charset=utf-8');
    setLiveAnnouncement('Prepared formula-safe CSV export.');
  };

  return (
    <div className={`hefr-workspace${compactPrint ? ' hefr-workspace--compact-print' : ''}`}>
      <a href="#hefr-main-content" className="hefr-skip-link">
        {copy.skipToMain}
      </a>

      <div className="hefr-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={`Catalog v${CATALOG_METADATA.version}`}
          badgeType="neutral"
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: copy.title },
          ]}
        >
          <div className="hefr-toolbar" role="region" aria-label="Workspace controls">
            <div className="hefr-control-inline" role="group" aria-label="Language">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  className={`hefr-btn${language === lang.id ? ' hefr-btn--active' : ''}`}
                  aria-pressed={language === lang.id}
                  onClick={() => setLanguage(lang.id)}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            <label className="hefr-control-inline" htmlFor="hefr-role-select">
              {copy.roleLabel}:
              <select
                id="hefr-role-select"
                value={actorRole}
                onChange={(e) => setActorRole(e.target.value)}
              >
                {ROLES.map((role) => (
                  <option key={role.id} value={role.id}>{role.label}</option>
                ))}
              </select>
            </label>

            <span className="hefr-meta-pill">
              {copy.storageLabel}: {storageMode}
            </span>

            <button
              type="button"
              className="hefr-btn"
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.exitCompactPrint : copy.compactPrint}
            </button>
            <button type="button" className="hefr-btn" onClick={handleExportJson}>
              {copy.exportJson}
            </button>
            <button type="button" className="hefr-btn" onClick={handleExportCsv}>
              {copy.exportCsv}
            </button>
            <button type="button" className="hefr-btn" onClick={handleResetDemo}>
              {copy.resetDemo}
            </button>
          </div>
        </StandardPageHeader>

        <div className="hefr-visually-hidden" role="status" aria-live="polite">
          {liveAnnouncement}
        </div>

        <div className="hefr-banners">
          <div className="hefr-banner hefr-banner--info">
            <strong>{copy.informationalBannerTitle}</strong>
            {copy.informationalBannerBody}
          </div>
          <div className="hefr-banner hefr-banner--privacy">
            <strong>{copy.privacyBannerTitle}</strong>
            {copy.privacyBannerBody}
          </div>
          {isOffline && (
            <div className="hefr-banner hefr-banner--offline" role="status">
              <strong>Offline mode active</strong>
              {copy.offlineBanner}
            </div>
          )}
        </div>

        {effectiveLoadState === 'loading' ? (
          <LoadingState
            title="Loading pathway workspace"
            message="Preparing local cases, official source catalog, and freshness metadata..."
          />
        ) : effectiveLoadState === 'error' ? (
          <ErrorState
            title="Unable to load pathway catalog"
            message="The workspace encountered a simulated loading error. Retry to continue using local data."
            errorCode="HEFR_LOAD_ERR"
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setLoadState('ready');
            }}
          />
        ) : (
          <main id="hefr-main-content">
            <section className="hefr-metrics" aria-label="Workspace summary metrics">
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.totalCases}</span>
                <span className="hefr-metric-label">{copy.metrics.totalCases}</span>
              </div>
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.openHolds}</span>
                <span className="hefr-metric-label">{copy.metrics.openHolds}</span>
              </div>
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.uncertainCases}</span>
                <span className="hefr-metric-label">{copy.metrics.uncertainCases}</span>
              </div>
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.escalationReadyCount}</span>
                <span className="hefr-metric-label">{copy.metrics.escalationReady}</span>
              </div>
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.staleOrFlaggedSources}</span>
                <span className="hefr-metric-label">{copy.metrics.flaggedSources}</span>
              </div>
              <div className="hefr-metric-card">
                <span className="hefr-metric-value">{metrics.unverifiedCommunityCount}</span>
                <span className="hefr-metric-label">{copy.metrics.communityCount}</span>
              </div>
            </section>

            <div className="hefr-tablist" role="tablist" aria-label="Higher education fee refund pathway sections">
              {TAB_KEYS.map((key, idx) => (
                <button
                  key={key}
                  ref={(el) => {
                    tabRefs.current[key] = el;
                  }}
                  id={`hefr-tab-${key}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  aria-controls={`hefr-panel-${key}`}
                  tabIndex={activeTab === key ? 0 : -1}
                  className={`hefr-tab${key === 'community' ? ' hefr-tab--community' : ''}`}
                  onClick={() => setActiveTab(key)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {copy.tabs[key]}
                </button>
              ))}
            </div>

            <div
              id={`hefr-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`hefr-tab-${activeTab}`}
            >
              {activeTab === 'queue' && (
                <CaseQueuePanel
                  cases={filteredCases}
                  selectedCaseId={selectedCase?.id || ''}
                  filters={filters}
                  onFilterChange={setFilters}
                  onSelectCase={(id, openReview) => {
                    setSelectedCaseId(id);
                    if (openReview) setActiveTab('review');
                  }}
                  overrides={state.overrides}
                  referenceDate={referenceDate}
                />
              )}

              {activeTab === 'review' && (
                <PathwayReviewPanel
                  record={selectedCase}
                  actorRole={actorRole}
                  overrides={state.overrides}
                  referenceDate={referenceDate}
                  onToggleDoc={handleToggleDoc}
                  onTransitionStage={handleTransitionStage}
                  onRaiseHold={handleRaiseHold}
                  onResolveHold={handleResolveHold}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesAndConfigPanel
                  actorRole={actorRole}
                  overrides={state.overrides}
                  referenceDate={referenceDate}
                  onSaveOverride={handleSaveOverride}
                  onRevertOverride={handleRevertOverride}
                />
              )}

              {activeTab === 'community' && (
                <CommunityReportsPanel
                  reports={state.communityReports}
                  onSubmitReport={handleSubmitCommunityReport}
                  onFlagNeedsVerification={handleFlagCommunityReport}
                />
              )}

              {activeTab === 'versions' && (
                <VersionsAndRaciPanel
                  record={selectedCase}
                  onRestoreVersion={handleRestoreVersion}
                />
              )}

              {activeTab === 'intake' && (
                <NewDraftIntakePanel onCreateDraft={handleCreateDraft} />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
