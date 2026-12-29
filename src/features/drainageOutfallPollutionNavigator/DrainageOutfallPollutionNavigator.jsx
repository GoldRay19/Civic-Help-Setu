/**
 * @file DrainageOutfallPollutionNavigator.jsx
 * @description Main responsive, WCAG-accessible workspace for Issue #6446:
 * Public Drainage Outfall Pollution Complaint and Inter-Agency Escalation Navigator.
 *
 * Reuses StandardPageHeader and AsyncStatePanel (LoadingState, ErrorState, EmptyState).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, ShieldCheck, WifiOff } from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, SYNTHETIC_SAMPLE_CASES } from './catalog.js';
import { DEFAULT_REFERENCE_DATE } from './schema.js';
import { resolveNavigationPlan } from './engine.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  saveNavigatorState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  AuthorityRoutingPanel,
  CaseLogPanel,
  EscalationMapPanel,
  SafeEvidencePanel,
  SourcesAndStatusPanel,
} from './NavigatorPanels.jsx';
import './workspace.css';

const TAB_KEYS = ['routing', 'escalation', 'evidence', 'cases', 'sources'];

const DEFAULT_CONTEXT = {
  stateCode: 'MH',
  district: 'Pune',
  issueCategory: 'polluted_outfall_discoloration',
  departmentOverride: 'auto',
  serviceVariation: 'urban_municipal_corporation',
  frequency: 'recurring_daily',
};

export default function DrainageOutfallPollutionNavigator({
  initialTab = 'routing',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'routing';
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

  const initialLoaded = useMemo(() => loadNavigatorState(), []);
  const [cases, setCases] = useState(() => initialLoaded.state.cases);
  const [completedStepIds, setCompletedStepIds] = useState(
    () => initialLoaded.state.completedStepIds,
  );
  const [context, setContext] = useState(() => ({
    ...DEFAULT_CONTEXT,
    ...(initialLoaded.state.selectedContext || {}),
  }));
  const [storageMode, setStorageMode] = useState(initialLoaded.storageMode);
  const [storageError, setStorageError] = useState('');
  const [recoveredNotice, setRecoveredNotice] = useState(initialLoaded.recoveredFromCorrupt);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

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

  const routingPlan = useMemo(
    () =>
      resolveNavigationPlan({
        ...context,
        referenceDate,
      }),
    [context, referenceDate],
  );

  function persist(nextCases, nextStepIds, nextContext) {
    const result = saveNavigatorState({
      cases: nextCases,
      completedStepIds: nextStepIds,
      selectedContext: nextContext,
    });
    setStorageMode(result.storageMode);
    setStorageError(result.error || '');
  }

  function handleContextChange(patch) {
    const nextContext = { ...context, ...patch };
    setContext(nextContext);
    persist(cases, completedStepIds, nextContext);
    setLiveAnnouncement('Routing preferences updated locally.');
  }

  function handleToggleStep(stepId) {
    const nextStepIds = completedStepIds.includes(stepId)
      ? completedStepIds.filter((id) => id !== stepId)
      : [...completedStepIds, stepId];
    setCompletedStepIds(nextStepIds);
    persist(cases, nextStepIds, context);
    setLiveAnnouncement('Escalation checklist updated locally.');
  }

  function handleResetSteps() {
    setCompletedStepIds([]);
    persist(cases, [], context);
    setLiveAnnouncement('Escalation checklist cleared.');
  }

  function handleAddCase(record) {
    const nextCases = [record, ...cases];
    setCases(nextCases);
    persist(nextCases, completedStepIds, context);
    setLiveAnnouncement(`Saved local case note: ${record.title}`);
  }

  function handleUpdateCaseStatus(caseId, nextStatus) {
    const nextCases = cases.map((item) =>
      item.id === caseId
        ? { ...item, status: nextStatus, updatedAt: new Date().toISOString() }
        : item,
    );
    setCases(nextCases);
    persist(nextCases, completedStepIds, context);
    setLiveAnnouncement('Local case status updated.');
  }

  function handleDeleteCase(caseId) {
    const nextCases = cases.filter((item) => item.id !== caseId);
    setCases(nextCases);
    persist(nextCases, completedStepIds, context);
    setLiveAnnouncement('Local case note deleted.');
  }

  function handleLoadSamples() {
    const existingIds = new Set(cases.map((item) => item.id));
    const additions = SYNTHETIC_SAMPLE_CASES.filter((sample) => !existingIds.has(sample.id));
    if (additions.length === 0) {
      setLiveAnnouncement('Synthetic sample cases are already loaded.');
      return;
    }
    const nextCases = [...additions, ...cases];
    setCases(nextCases);
    persist(nextCases, completedStepIds, context);
    setLiveAnnouncement(`Loaded ${additions.length} synthetic illustrative sample cases.`);
  }

  function handleClearAll() {
    clearNavigatorState();
    setCases([]);
    setCompletedStepIds([]);
    setRecoveredNotice(false);
    setStorageError('');
    setLiveAnnouncement('All locally saved case notes and checklist items were cleared.');
  }

  function selectTab(nextTab, shouldFocus = false) {
    if (!TAB_KEYS.includes(nextTab)) return;
    setActiveTab(nextTab);
    setLiveAnnouncement(`Switched to ${copy.tabs[nextTab]}`);
    if (shouldFocus && tabRefs.current[nextTab]) {
      tabRefs.current[nextTab].focus();
    }
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      selectTab(TAB_KEYS[nextIndex], true);
    }
  }

  return (
    <div className={`dopn-workspace${compactPrint ? ' dopn-workspace--compact' : ''}`}>
      <a href="#dopn-main-content" className="dopn-skip-link">
        {copy.skipLink}
      </a>

      <div className="dopn-container">
        <StandardPageHeader
          align="left"
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Outfall Pollution Navigator' },
          ]}
          title={copy.title}
          subtitle={copy.subtitle}
        >
          <div className="dopn-toolbar" role="group" aria-label="Language and display controls">
            <div className="dopn-lang-switch" role="group" aria-label="Language selector">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  className={`dopn-chip${language === lang.code ? ' dopn-chip--active' : ''}`}
                  aria-pressed={language === lang.code}
                  onClick={() => {
                    setLanguage(lang.code);
                    setLiveAnnouncement(`Language switched to ${lang.label}.`);
                  }}
                >
                  {lang.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="dopn-chip"
              aria-pressed={compactPrint}
              onClick={() => setCompactPrint((prev) => !prev)}
            >
              {compactPrint ? copy.compactPrintOn : copy.compactPrintOff}
            </button>
            <button
              type="button"
              className="dopn-chip"
              onClick={() => typeof window !== 'undefined' && window.print?.()}
            >
              <Printer size={14} aria-hidden="true" /> {copy.printButton}
            </button>
          </div>
        </StandardPageHeader>

        <div className="dopn-callout dopn-callout--info" role="region" aria-label={copy.disclaimerHeading}>
          <ShieldCheck size={20} aria-hidden="true" />
          <div>
            <strong>{copy.disclaimerHeading}</strong>
            <p className="dopn-small">{copy.disclaimerBody}</p>
            <p className="dopn-small dopn-muted">
              Ruleset version: {CATALOG_METADATA.ruleVersion} · Last reviewed:{' '}
              {CATALOG_METADATA.lastReviewedDate} · Reference date: {referenceDate}
            </p>
          </div>
        </div>

        {isOffline && (
          <div className="dopn-callout dopn-callout--warning" role="status">
            <WifiOff size={18} aria-hidden="true" />
            <span>{copy.offlineNotice}</span>
          </div>
        )}

        {recoveredNotice && (
          <div className="dopn-callout dopn-callout--warning" role="status">
            <span>{copy.corruptRecoveryNotice}</span>
          </div>
        )}

        <div className="dopn-visually-hidden" aria-live="polite" aria-atomic="true">
          {liveAnnouncement}
        </div>

        <main id="dopn-main-content">
          {effectiveLoadState === 'loading' && (
            <LoadingState
              title="Loading drainage outfall navigator"
              message="Preparing local authority profiles, escalation dependencies, and dated source references..."
            />
          )}

          {effectiveLoadState === 'error' && (
            <ErrorState
              title="Unable to initialize navigator data"
              errorCode="DOPN_INIT_ERROR"
              message="A local loading error occurred. Retry to reload the offline guide, or verify official portals directly via cpcb.gov.in and pgportal.gov.in."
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
                className="dopn-tablist"
                role="tablist"
                aria-label="Outfall complaint navigator sections"
              >
                {TAB_KEYS.map((tabKey, idx) => (
                  <button
                    key={tabKey}
                    id={`dopn-tab-${tabKey}`}
                    ref={(el) => {
                      tabRefs.current[tabKey] = el;
                    }}
                    type="button"
                    role="tab"
                    className={`dopn-tab${activeTab === tabKey ? ' dopn-tab--active' : ''}`}
                    aria-selected={activeTab === tabKey}
                    aria-controls={`dopn-panel-${tabKey}`}
                    tabIndex={activeTab === tabKey ? 0 : -1}
                    onClick={() => selectTab(tabKey, false)}
                    onKeyDown={(event) => handleTabKeyDown(event, idx)}
                  >
                    {copy.tabs[tabKey]}
                  </button>
                ))}
              </div>

              <div
                id={`dopn-panel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`dopn-tab-${activeTab}`}
                tabIndex={0}
              >
                {activeTab === 'routing' && (
                  <AuthorityRoutingPanel
                    context={context}
                    onContextChange={handleContextChange}
                    routingPlan={routingPlan}
                    isOffline={isOffline}
                    onGoToTab={(tab) => selectTab(tab, true)}
                  />
                )}

                {activeTab === 'escalation' && (
                  <EscalationMapPanel
                    completedStepIds={completedStepIds}
                    onToggleStep={handleToggleStep}
                    onResetSteps={handleResetSteps}
                  />
                )}

                {activeTab === 'evidence' && (
                  <SafeEvidencePanel
                    issueCategory={context.issueCategory}
                    onIssueCategoryChange={(issueCategory) =>
                      handleContextChange({ issueCategory })
                    }
                  />
                )}

                {activeTab === 'cases' && (
                  <CaseLogPanel
                    context={context}
                    cases={cases}
                    routingPlan={routingPlan}
                    referenceDate={referenceDate}
                    storageMode={storageMode}
                    storageError={storageError}
                    onAddCase={handleAddCase}
                    onUpdateCaseStatus={handleUpdateCaseStatus}
                    onDeleteCase={handleDeleteCase}
                    onLoadSamples={handleLoadSamples}
                    onClearAll={handleClearAll}
                    onAnnounce={setLiveAnnouncement}
                  />
                )}

                {activeTab === 'sources' && (
                  <SourcesAndStatusPanel
                    referenceDate={referenceDate}
                    copy={copy}
                    language={language}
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
