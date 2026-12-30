/**
 * @file GroundwaterExtractionBorewellGuide.jsx
 * @description Main responsive, keyboard- and screen-reader-accessible workspace for
 * Issue #6916: Groundwater Extraction Permission and Borewell Compliance Guide.
 *
 * Mounted at /learn/groundwater-extraction-borewell-guide with zero modifications
 * to shared application files.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import { CATALOG_METADATA, STATES_CATALOG } from './catalog.js';
import {
  getAllChecklistItemIds,
  getAllProcessStageIds,
  getApplicableChecklistGroups,
  resolveJurisdictionPlan,
} from './engine.js';
import { validateCaseLabel, validatePrivateNote } from './privacy.js';
import { DEFAULT_REFERENCE_DATE, validateDraftImport } from './schema.js';
import { clearGuideState, loadGuideState, saveGuideState } from './storage.js';
import { SUPPORTED_LANGUAGES, UI_COPY } from './translations.js';
import {
  DocumentChecklistPanel,
  EscalationAndReportPanel,
  GuidedWorkflowPanel,
  SourceRegistryPanel,
  StatusExplainerPanel,
} from './GuidePanels.jsx';
import './workspace.css';

const TAB_KEYS = Object.freeze(['workflow', 'checklist', 'statuses', 'sources', 'escalation']);

export default function GroundwaterExtractionBorewellGuide({
  initialTab = 'workflow',
  initialLanguage = 'en',
  initialLoadState = 'ready',
  simulateOffline = false,
  simulateLoadError = false,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const safeInitialTab = TAB_KEYS.includes(initialTab) ? initialTab : 'workflow';
  const [activeTab, setActiveTab] = useState(safeInitialTab);
  const [language, setLanguage] = useState(initialLanguage === 'hi' ? 'hi' : 'en');
  const [compactView, setCompactView] = useState(false);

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

  const [initialLoaded] = useState(() => loadGuideState());
  const [guideState, setGuideState] = useState(initialLoaded.state);
  const [storageMode, setStorageMode] = useState(initialLoaded.mode);
  const [storageNotice, setStorageNotice] = useState(
    initialLoaded.ruleVersionChanged
      ? 'Catalog rules updated since your saved draft; checklist items and stage were reset for re-verification.'
      : initialLoaded.error || '',
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const tabRefs = useRef({});
  const isOffline = simulateOffline || browserOffline;
  const copy = UI_COPY[language] || UI_COPY.en;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title =
        'Groundwater Extraction Permission & Borewell Compliance Guide | Civic Help Setu';
    }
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

  const plan = useMemo(
    () => resolveJurisdictionPlan(guideState.workflow, { referenceDate }),
    [guideState.workflow, referenceDate],
  );

  const checklistGroups = useMemo(
    () => getApplicableChecklistGroups(guideState.workflow, { referenceDate }),
    [guideState.workflow, referenceDate],
  );

  const commitState = (nextState, announcement = '') => {
    const saved = saveGuideState(nextState);
    setGuideState(saved.state);
    setStorageMode(saved.mode);
    setStorageNotice(saved.error || '');
    if (announcement) setLiveAnnouncement(announcement);
  };

  const handleStateChange = (nextStateCode) => {
    const foundState = STATES_CATALOG.find((st) => st.code === nextStateCode);
    const firstDistrict = foundState?.districts?.[0] || null;
    commitState(
      {
        ...guideState,
        workflow: {
          ...guideState.workflow,
          stateCode: nextStateCode,
          districtId: firstDistrict ? firstDistrict.id : '',
          zoneCategory: firstDistrict ? firstDistrict.defaultZone : 'unknown',
        },
      },
      foundState ? `Selected ${foundState.name}.` : 'State selection cleared.',
    );
  };

  const handleWorkflowChange = (patch) => {
    const nextPatch = { ...patch };
    if (Object.prototype.hasOwnProperty.call(patch, 'districtId')) {
      const foundState = STATES_CATALOG.find((st) => st.code === guideState.workflow.stateCode);
      const foundDistrict = foundState?.districts?.find((d) => d.id === patch.districtId);
      if (foundDistrict) nextPatch.zoneCategory = foundDistrict.defaultZone;
    }
    commitState({
      ...guideState,
      workflow: {
        ...guideState.workflow,
        ...nextPatch,
      },
    });
  };

  const handleFlagToggle = (flag) => {
    const existing = guideState.workflow.flags || [];
    const nextFlags = existing.includes(flag)
      ? existing.filter((f) => f !== flag)
      : [...existing, flag];
    commitState({
      ...guideState,
      workflow: {
        ...guideState.workflow,
        flags: nextFlags,
      },
    });
  };

  const handleToggleChecklistItem = (itemId) => {
    const current = guideState.checkedItemIds || [];
    const next = current.includes(itemId)
      ? current.filter((id) => id !== itemId)
      : [...current, itemId];
    commitState({ ...guideState, checkedItemIds: next });
  };

  const handleImportDraft = (rawText) => {
    const check = validateDraftImport(rawText, {
      currentRuleVersion: CATALOG_METADATA.ruleVersion,
      validItemIds: getAllChecklistItemIds(),
      validStageIds: getAllProcessStageIds(),
    });
    if (!check.ok) return check;

    const labelCheck = validateCaseLabel(check.draft.caseLabel);
    const noteCheck = validatePrivateNote(check.draft.privateNote);
    commitState(
      {
        ...guideState,
        ...check.draft,
        caseLabel: labelCheck.ok ? labelCheck.value : '',
        privateNote: noteCheck.ok ? noteCheck.value : '',
      },
      check.ruleVersionChanged
        ? 'Draft imported with reset checklist due to updated rule version.'
        : 'Draft imported successfully.',
    );
    return check;
  };

  const handleSaveCorrectionDraft = (draft) => {
    const nextDrafts = [draft, ...(guideState.correctionDrafts || [])].slice(0, 10);
    commitState(
      { ...guideState, correctionDrafts: nextDrafts },
      'Saved private correction draft locally.',
    );
  };

  const handleRemoveCorrectionDraft = (indexToRemove) => {
    const nextDrafts = (guideState.correctionDrafts || []).filter((_, i) => i !== indexToRemove);
    commitState({ ...guideState, correctionDrafts: nextDrafts }, 'Deleted private correction draft.');
  };

  const handleTogglePersistence = (enabled) => {
    commitState(
      { ...guideState, localPersistenceEnabled: enabled },
      enabled
        ? 'Enabled optional local saving on this device.'
        : 'Disabled local saving and cleared browser storage.',
    );
  };

  const handleClearAll = () => {
    const cleared = clearGuideState();
    setGuideState(cleared.state);
    setStorageMode(cleared.mode);
    setStorageNotice('');
    setLiveAnnouncement(copy.clearConfirmMsg);
  };

  const handleRetry = () => {
    setRetryCount((prev) => prev + 1);
    setLoadState('ready');
    setLiveAnnouncement('Retrying compliance guide load.');
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const targetKey = TAB_KEYS[nextIndex];
      setActiveTab(targetKey);
      tabRefs.current[targetKey]?.focus();
    }
  };

  return (
    <main
      className={`gebg6916-workspace${compactView ? ' gebg6916-workspace--compact' : ''}`}
      aria-label={copy.title}
    >
      <a className="gebg6916-skip-link" href="#gebg6916-main-content">
        {copy.skipLink}
      </a>

      <div className="gebg6916-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          badgeText={copy.badge}
          badgeType="warning"
          title={copy.title}
          subtitle={copy.subtitle}
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Groundwater Extraction & Borewell Guide' },
          ]}
        />

        <div className="gebg6916-banner gebg6916-banner--warning" role="note">
          <strong>{copy.nonAffiliationTitle}</strong>
          <p>{copy.nonAffiliationBody}</p>
        </div>

        <div className="gebg6916-banner gebg6916-banner--safety" role="note">
          <strong>{copy.emergencyTitle}</strong>
          <p>{copy.emergencyBody}</p>
        </div>

        {isOffline && (
          <div className="gebg6916-banner gebg6916-banner--warning" role="status" aria-live="polite">
            <strong>{copy.offlineTitle}</strong>
            <p>{copy.offlineBody}</p>
          </div>
        )}

        <div className="gebg6916-toolbar" role="region" aria-label="Display and privacy controls">
          <div className="gebg6916-toolbar-group" role="group" aria-label="Language">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`gebg6916-chip${language === lang.code ? ' gebg6916-chip--active' : ''}`}
                aria-pressed={language === lang.code}
                onClick={() => setLanguage(lang.code)}
              >
                {lang.label}
              </button>
            ))}
            <button
              type="button"
              className="gebg6916-chip"
              aria-pressed={compactView}
              onClick={() => setCompactView((prev) => !prev)}
            >
              {compactView ? copy.normalBtn : copy.compactBtn}
            </button>
          </div>

          <div className="gebg6916-toolbar-group">
            <label className="gebg6916-toggle-label">
              <input
                type="checkbox"
                checked={Boolean(guideState.localPersistenceEnabled)}
                onChange={(e) => handleTogglePersistence(e.target.checked)}
              />
              <span>{copy.storageLabel}</span>
            </label>
            <button type="button" className="gebg6916-btn gebg6916-btn--danger" onClick={handleClearAll}>
              {copy.clearDataBtn}
            </button>
          </div>
        </div>

        <p className="gebg6916-hint gebg6916-status-line">
          {storageMode === 'localStorage' ? copy.storageLocalNote : copy.storageMemoryNote}
          {' · '}Catalog v{CATALOG_METADATA.ruleVersion} (reviewed {CATALOG_METADATA.lastCatalogReview})
          {storageNotice ? ` · ${storageNotice}` : ''}
        </p>

        <div className="gebg6916-sr-only" aria-live="polite" role="status">
          {liveAnnouncement}
        </div>

        <div id="gebg6916-main-content">
          {effectiveLoadState === 'loading' ? (
            <LoadingState title={copy.loadingTitle} message={copy.loadingMessage} />
          ) : effectiveLoadState === 'error' ? (
            <ErrorState
              title={copy.errorTitle}
              message={copy.errorMessage}
              errorCode="CATALOG_INIT_FAILED"
              retryLabel={copy.retryBtn}
              retryCount={retryCount}
              onRetry={handleRetry}
            />
          ) : (
            <>
              <div
                className="gebg6916-tablist"
                role="tablist"
                aria-label="Groundwater compliance guide sections"
              >
                {TAB_KEYS.map((tabKey, index) => (
                  <button
                    key={tabKey}
                    ref={(el) => {
                      tabRefs.current[tabKey] = el;
                    }}
                    id={`gebg6916-tab-${tabKey}`}
                    type="button"
                    role="tab"
                    className="gebg6916-tab"
                    aria-selected={activeTab === tabKey}
                    aria-controls={`gebg6916-tabpanel-${tabKey}`}
                    tabIndex={activeTab === tabKey ? 0 : -1}
                    onClick={() => setActiveTab(tabKey)}
                    onKeyDown={(e) => handleTabKeyDown(e, index)}
                  >
                    {copy.tabs[tabKey]}
                  </button>
                ))}
              </div>

              <section
                id={`gebg6916-tabpanel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`gebg6916-tab-${activeTab}`}
              >
                {activeTab === 'workflow' && (
                  <GuidedWorkflowPanel
                    workflow={guideState.workflow}
                    plan={plan}
                    currentStageId={guideState.currentStageId}
                    onWorkflowChange={handleWorkflowChange}
                    onStateChange={handleStateChange}
                    onFlagToggle={handleFlagToggle}
                    onStageSelect={(stageId) =>
                      commitState({ ...guideState, currentStageId: stageId })
                    }
                    onOpenTab={setActiveTab}
                  />
                )}

                {activeTab === 'checklist' && (
                  <DocumentChecklistPanel
                    plan={plan}
                    checklistGroups={checklistGroups}
                    checkedItemIds={guideState.checkedItemIds || []}
                    currentStageId={guideState.currentStageId}
                    caseLabel={guideState.caseLabel}
                    privateNote={guideState.privateNote}
                    ruleVersion={CATALOG_METADATA.ruleVersion}
                    referenceDate={referenceDate}
                    workflow={guideState.workflow}
                    onToggleItem={handleToggleChecklistItem}
                    onCaseLabelChange={(caseLabel) => commitState({ ...guideState, caseLabel })}
                    onPrivateNoteChange={(privateNote) =>
                      commitState({ ...guideState, privateNote })
                    }
                    onImportDraft={handleImportDraft}
                  />
                )}

                {activeTab === 'statuses' && <StatusExplainerPanel referenceDate={referenceDate} />}

                {activeTab === 'sources' && <SourceRegistryPanel referenceDate={referenceDate} />}

                {activeTab === 'escalation' && (
                  <EscalationAndReportPanel
                    referenceDate={referenceDate}
                    correctionDrafts={guideState.correctionDrafts || []}
                    onSaveCorrectionDraft={handleSaveCorrectionDraft}
                    onRemoveCorrectionDraft={handleRemoveCorrectionDraft}
                  />
                )}
              </section>
            </>
          )}
        </div>

        <footer className="gebg6916-footer">
          <p>
            <strong>Maintainer &amp; source policy:</strong> {CATALOG_METADATA.maintainerTeam}.{' '}
            Review cadence: {CATALOG_METADATA.reviewCadence}. Reference date: {referenceDate}.
          </p>
          <p>
            Information and navigation aid only — not a government service, legal determination,
            emergency dispatch system, or guarantee of eligibility or outcome.
          </p>
        </footer>
      </div>
    </main>
  );
}
