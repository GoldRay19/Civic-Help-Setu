/**
 * @file ForestProduceTransitGuide.jsx
 * @description Accessible, multi-state Public Forest Produce Transit Pass and
 * Community Collection Rights Guide (#6452).
 *
 * Independent informational guide — never submits transit applications,
 * issues permits/NOCs, or verifies legal/technical eligibility.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { resolveTransitWorkflow } from './engine.js';
import {
  ChecklistAndPermitsPanel,
  CommunityRightsAndSafeguardsPanel,
  OfficialSourcesPanel,
  PrivatePrepLogPanel,
  ProcessAndAuthorityPanel,
} from './GuidePanels.jsx';
import {
  DEFAULT_REFERENCE_DATE,
  NON_OFFICIAL_DISCLAIMER,
  NON_UNIFORMITY_SAFEGUARD,
  PRIVACY_NOTICE,
  UI_STATES,
  isValidIsoDate,
} from './schema.js';
import {
  clearGuideState,
  getDefaultGuideState,
  hasPersistentStorage,
  loadGuideState,
  saveGuideState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { key: 'process', label: '1. Process & Authority' },
  { key: 'checklist', label: '2. Document Checklist' },
  { key: 'rights', label: '3. Community Rights & Safeguards' },
  { key: 'prep', label: '4. Prep Log & Samples' },
  { key: 'sources', label: '5. Official Sources & Dates' },
];

export default function ForestProduceTransitGuide({
  initialUiState = 'ready',
  initialTab = 'process',
  storageAdapter = undefined,
}) {
  const [guideState, setGuideState] = useState(() => loadGuideState(storageAdapter));
  const [activeTab, setActiveTab] = useState(() =>
    TABS.some((t) => t.key === initialTab) ? initialTab : 'process'
  );
  const [uiState, setUiState] = useState(() =>
    UI_STATES.includes(initialUiState) ? initialUiState : 'ready'
  );
  const [retryCount, setRetryCount] = useState(0);
  const [storageWarning, setStorageWarning] = useState(() =>
    hasPersistentStorage(storageAdapter)
      ? null
      : 'Browser storage is restricted; preparation notes stay in memory for this session.'
  );
  const [announcement, setAnnouncement] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && navigator.onLine === false
  );

  const tabRefs = useRef([]);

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

  const persistNextState = (updater) => {
    const next = typeof updater === 'function' ? updater(guideState) : updater;
    setGuideState(next);
    const saveResult = saveGuideState(next, storageAdapter);
    if (saveResult.warning) setStorageWarning(saveResult.warning);
  };

  const effectiveRefDate = isValidIsoDate(guideState.referenceDate)
    ? guideState.referenceDate
    : DEFAULT_REFERENCE_DATE;

  const dateValidationError =
    guideState.referenceDate && !isValidIsoDate(guideState.referenceDate)
      ? 'Reference date must be a valid YYYY-MM-DD calendar date; using default verification date.'
      : '';

  const workflow = useMemo(
    () =>
      resolveTransitWorkflow(
        {
          stateId: guideState.stateId,
          districtTier: guideState.districtTier,
          produceCategory: guideState.produceCategory,
          originTenure: guideState.originTenure,
          movementScope: guideState.movementScope,
          departmentTrack: guideState.departmentTrack,
          serviceVariation: guideState.serviceVariation,
        },
        effectiveRefDate
      ),
    [
      guideState.stateId,
      guideState.districtTier,
      guideState.produceCategory,
      guideState.originTenure,
      guideState.movementScope,
      guideState.departmentTrack,
      guideState.serviceVariation,
      effectiveRefDate,
    ]
  );

  const handleSelectionChange = (field, value) => {
    persistNextState((prev) => ({ ...prev, [field]: value }));
    setAnnouncement(`Updated ${field} filter.`);
  };

  const handleReferenceDateChange = (value) => {
    const next = { ...guideState, referenceDate: value };
    setGuideState(next);
    if (isValidIsoDate(value)) {
      const res = saveGuideState(next, storageAdapter);
      if (res.warning) setStorageWarning(res.warning);
    }
  };

  const handleToggleDocument = (docId) => {
    persistNextState((prev) => {
      const set = new Set(prev.checkedDocumentIds || []);
      if (set.has(docId)) set.delete(docId);
      else set.add(docId);
      return { ...prev, checkedDocumentIds: Array.from(set) };
    });
  };

  const handleAddDraft = (record) => {
    persistNextState((prev) => ({
      ...prev,
      userDrafts: [record, ...(prev.userDrafts || [])].slice(0, 25),
    }));
    setAnnouncement('Saved masked local preparation note.');
  };

  const handleApplySampleScenario = (sample) => {
    persistNextState((prev) => ({
      ...prev,
      stateId: sample.stateId,
      districtTier: sample.districtTier,
      produceCategory: sample.produceCategory,
      originTenure: sample.originTenure,
      movementScope: sample.movementScope,
      departmentTrack: sample.departmentTrack,
      serviceVariation: sample.serviceVariation,
    }));
    setActiveTab('process');
    setAnnouncement(`Loaded fictional sample scenario: ${sample.shortLabel}`);
  };

  const handleClearLocal = () => {
    const cleared = clearGuideState(storageAdapter);
    setGuideState(getDefaultGuideState());
    setStorageWarning(cleared.warning);
    setUiState('ready');
    setAnnouncement('Cleared all local selections, checklist ticks, and preparation notes.');
  };

  const handleRetryReady = () => {
    setRetryCount((c) => c + 1);
    setUiState('ready');
    setAnnouncement('Restored Forest Produce Transit Pass Guide.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TABS.length - 1;

    if (targetIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[targetIndex].key);
      tabRefs.current[targetIndex]?.focus();
    }
  };

  return (
    <div className="fpt-shell">
      <a href="#fpt-main-content" className="fpt-skip-link">
        Skip to main forest produce transit guide content
      </a>

      <div className="fpt-container">
        <StandardPageHeader
          eyebrow="Civic Help Setu • Forest & Community Rights Guide (#6452)"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Forest Produce Transit Pass & Community Collection Guide' },
          ]}
          badgeText="Does Not Submit Applications or Verify Eligibility"
          badgeType="warning"
          title="Public Forest Produce Transit Pass and Community Collection Rights Guide"
          subtitle="Understand applicable collection permissions, NTPS and Gram Sabha transit documentation, FRA Section 3(1)(c) and PESA community rights, document checklists, and authorized office routing without assuming uniform rules across produce or locations."
        >
          <div className="fpt-header-controls">
            <label className="fpt-control-inline" htmlFor="fpt-ref-date">
              <span>Audit Reference Date:</span>
              <input
                id="fpt-ref-date"
                type="text"
                value={guideState.referenceDate}
                onChange={(e) => handleReferenceDateChange(e.target.value)}
                aria-invalid={Boolean(dateValidationError)}
                maxLength={10}
              />
            </label>

            <label className="fpt-control-inline" htmlFor="fpt-ui-state-select">
              <span>Preview View State:</span>
              <select
                id="fpt-ui-state-select"
                value={uiState}
                onChange={(e) => setUiState(e.target.value)}
              >
                <option value="ready">Ready (Live Guide)</option>
                <option value="loading">Loading State</option>
                <option value="empty">Empty State</option>
                <option value="error">Error State</option>
              </select>
            </label>

            <button type="button" className="fpt-btn fpt-btn--secondary" onClick={handlePrint}>
              Print Guide
            </button>
            <button
              type="button"
              className="fpt-btn fpt-btn--danger"
              onClick={handleClearLocal}
            >
              Reset &amp; Clear Local Data
            </button>
          </div>
        </StandardPageHeader>

        <div className="fpt-sr-status" role="status" aria-live="polite">
          {announcement}
        </div>

        {dateValidationError && (
          <div className="fpt-banner fpt-banner--error" role="alert">
            {dateValidationError}
          </div>
        )}

        {isOffline && (
          <div className="fpt-banner fpt-banner--warning" role="status">
            <strong>Offline mode:</strong> Offline checklist and cached rule guidance remain
            available, while external government portals cannot be opened until connectivity resumes.
          </div>
        )}

        {storageWarning && (
          <div className="fpt-banner fpt-banner--warning" role="status">
            {storageWarning}
          </div>
        )}

        <div className="fpt-banner fpt-banner--safeguard" role="note" aria-label="Important legal and privacy safeguards">
          <p>
            <strong>Non-Affiliation &amp; Non-Submission Safeguard:</strong> {NON_OFFICIAL_DISCLAIMER}
          </p>
          <p>
            <strong>Non-Uniformity Safeguard:</strong> {NON_UNIFORMITY_SAFEGUARD}
          </p>
          <p>
            <strong>Privacy Notice:</strong> {PRIVACY_NOTICE}
          </p>
        </div>

        <main id="fpt-main-content">
          {uiState === 'loading' && (
            <LoadingState
              title="Loading forest produce transit guide"
              message="Evaluating jurisdiction schedules, source verification dates, and checklists..."
            />
          )}

          {uiState === 'empty' && (
            <EmptyState
              title="No produce or jurisdiction rules selected"
              message="Restore the default jurisdiction profile and official rule catalog to continue reviewing collection permissions and transit documentation."
              actionLabel="Restore Default Guide"
              onAction={handleRetryReady}
              provenanceNote={`Reference audit date: ${effectiveRefDate}`}
            />
          )}

          {uiState === 'error' && (
            <ErrorState
              title="Unable to render official transit guide view"
              errorCode="FPT_OFFLINE_FALLBACK"
              message="Simulated or transient view disruption. Offline statutory rules remain verifiable directly with your local Range Forest Office, DFO, or Gram Sabha."
              onRetry={handleRetryReady}
              retryLabel="Retry Loading Guide"
              retryCount={retryCount}
              maxRetries={3}
            />
          )}

          {uiState === 'ready' && (
            <>
              <div className="fpt-tablist" role="tablist" aria-label="Guide sections">
                {TABS.map((tab, index) => {
                  const selected = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      id={`fpt-tab-${tab.key}`}
                      role="tab"
                      type="button"
                      aria-selected={selected}
                      aria-controls={`fpt-tabpanel-${tab.key}`}
                      tabIndex={selected ? 0 : -1}
                      className={`fpt-tab${selected ? ' fpt-tab--active' : ''}`}
                      onClick={() => setActiveTab(tab.key)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div
                id={`fpt-tabpanel-${activeTab}`}
                role="tabpanel"
                aria-labelledby={`fpt-tab-${activeTab}`}
                className="fpt-tabpanel"
              >
                {activeTab === 'process' && (
                  <ProcessAndAuthorityPanel
                    workflow={workflow}
                    onSelectionChange={handleSelectionChange}
                  />
                )}
                {activeTab === 'checklist' && (
                  <ChecklistAndPermitsPanel
                    workflow={workflow}
                    checkedDocumentIds={guideState.checkedDocumentIds}
                    onToggleDocument={handleToggleDocument}
                  />
                )}
                {activeTab === 'rights' && (
                  <CommunityRightsAndSafeguardsPanel workflow={workflow} />
                )}
                {activeTab === 'prep' && (
                  <PrivatePrepLogPanel
                    workflow={workflow}
                    drafts={guideState.userDrafts}
                    checkedDocumentIds={guideState.checkedDocumentIds}
                    onAddDraft={handleAddDraft}
                    onApplySampleScenario={handleApplySampleScenario}
                    onClearLocal={handleClearLocal}
                  />
                )}
                {activeTab === 'sources' && <OfficialSourcesPanel workflow={workflow} />}
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
