/**
 * @file ChildProtectionReferralDirectory.jsx
 * @description Comprehensive, jurisdiction-aware, privacy-safe civic workflow
 * for Child Protection Service Referral and Case-Safe Follow-Up Directory
 * (#6899). Independent informational tool — never implies government delivery,
 * legal determination, or emergency dispatch.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  DECISION_QUESTIONS,
  DIRECTORY_RECORDS,
  GUIDE_METADATA,
} from './catalog.js';
import {
  buildChecklistForSelection,
  filterDirectoryRecords,
  resolveGuidedWorkflow,
  resolveJurisdictionContext,
} from './engine.js';
import {
  AREA_TYPE_META,
  AREA_TYPES,
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
} from './schema.js';
import {
  clearAllLocalDirectoryState,
  loadOptInState,
  saveOptInState,
} from './storage.js';
import {
  ChecklistAndStagesPanel,
  DirectoryExplorerPanel,
  EmergencySafetyBanner,
  EscalationAndSourcesPanel,
  FollowUpTrackerPanel,
  GuidedWorkflowPanel,
} from './WorkspacePanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'workflow', label: 'Guided Workflow' },
  { id: 'directory', label: '4-Tier Directory' },
  { id: 'checklist', label: 'Checklist & Stages' },
  { id: 'followup', label: 'Safe Follow-Up Log' },
  { id: 'sources', label: 'Escalation & Sources' },
]);

export default function ChildProtectionReferralDirectory({
  records = DIRECTORY_RECORDS,
  initialViewState = 'ready',
  initialTab = 'workflow',
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialOffline = null,
}) {
  const savedOnMount = useMemo(() => loadOptInState(), []);

  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.id === initialTab) ? initialTab : 'workflow',
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    return typeof navigator !== 'undefined' ? navigator.onLine === false : false;
  });

  const referenceDate = isValidIsoDate(initialReferenceDate)
    ? initialReferenceDate
    : DEFAULT_REFERENCE_DATE;

  const [stateCode, setStateCode] = useState(savedOnMount?.stateCode || 'KA');
  const [areaType, setAreaType] = useState(savedOnMount?.areaType || AREA_TYPES.URBAN);
  const [answers, setAnswers] = useState({
    situation: 'unsure',
    role: 'citizen',
    reportStatus: 'not_yet',
  });
  const [checkedIds, setCheckedIds] = useState(savedOnMount?.checkedIds || []);
  const [followUpEntries, setFollowUpEntries] = useState(savedOnMount?.followUpEntries || []);
  const [optInPersistence, setOptInPersistence] = useState(Boolean(savedOnMount));
  const [storageMessage, setStorageMessage] = useState('');
  const [correctionDrafts, setCorrectionDrafts] = useState([]);
  const [correctionRecordId, setCorrectionRecordId] = useState(records[0]?.id || '');
  const [filters, setFilters] = useState({
    query: '',
    stateCode: 'ALL_STATES',
    tier: 'ALL_TIERS',
    areaType: 'ALL_AREAS',
    freshnessStatus: 'ALL_STATUSES',
  });

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  function persistIfOptedIn(nextState, enabled = optInPersistence) {
    if (!enabled) return;
    const result = saveOptInState(nextState, true);
    if (!result.ok && result.error) {
      setStorageMessage(result.error);
    }
  }

  const jurisdictionContext = useMemo(
    () =>
      resolveJurisdictionContext({
        stateCode,
        areaType,
        records,
        referenceDate,
      }),
    [stateCode, areaType, records, referenceDate],
  );

  const workflowResult = useMemo(
    () =>
      resolveGuidedWorkflow({
        situation: answers.situation,
        role: answers.role,
        reportStatus: answers.reportStatus,
        jurisdictionContext,
      }),
    [answers, jurisdictionContext],
  );

  const filteredRecords = useMemo(
    () => filterDirectoryRecords(jurisdictionContext.enrichedAll, filters),
    [jurisdictionContext.enrichedAll, filters],
  );

  const checklistItems = useMemo(
    () =>
      buildChecklistForSelection({
        situation: answers.situation,
        areaType,
        enrichedRecords: jurisdictionContext.enrichedAll,
      }),
    [answers.situation, areaType, jurisdictionContext.enrichedAll],
  );

  const situationLabel = useMemo(() => {
    const q = DECISION_QUESTIONS.find((item) => item.id === 'situation');
    return q?.options.find((o) => o.id === answers.situation)?.label || 'General guidance';
  }, [answers.situation]);

  function handleTabKeyDown(event, index) {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleToggleOptIn(enabled) {
    setOptInPersistence(enabled);
    if (!enabled) {
      saveOptInState({}, false);
      setStorageMessage('Local device storage disabled and cleared. Session-only mode active.');
    } else {
      const result = saveOptInState(
        { stateCode, areaType, checkedIds, followUpEntries },
        true,
      );
      setStorageMessage(
        result.ok
          ? 'Opt-in saving enabled for non-identifying selections only.'
          : result.error,
      );
    }
  }

  function handleClearAll() {
    const cleared = clearAllLocalDirectoryState();
    setOptInPersistence(false);
    setCheckedIds([]);
    setFollowUpEntries([]);
    setCorrectionDrafts([]);
    setAnswers({ situation: 'unsure', role: 'citizen', reportStatus: 'not_yet' });
    setStorageMessage(
      cleared.ok
        ? 'All session reminders, checklists, drafts, and local device data cleared.'
        : 'Session reminders, checklists, and drafts cleared, but browser storage could not be wiped (storage may be blocked). Clear site data in your browser settings on shared devices.',
    );
  }

  function handleRetry() {
    setRetryCount((prev) => prev + 1);
    setViewState('ready');
  }

  return (
    <div className="cprd-shell">
      <a href="#cprd-main-content" className="cprd-skip-link">
        Skip to main content
      </a>

      <div className="cprd-container">
        <StandardPageHeader
          align="left"
          eyebrow="Rights & Safeguarding Navigation · Issues #6899 & #6919"
          badgeText={`Catalog v${GUIDE_METADATA.catalogVersion}`}
          badgeType="warning"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: GUIDE_METADATA.shortTitle },
          ]}
          title={GUIDE_METADATA.title}
          subtitle="Jurisdiction-aware guidance across Central, State/UT, District, and Local Body child-protection authorities — with official-source provenance, freshness flags, safe escalation paths, and Section 74 minor-identity safeguards."
          maxWidth="840px"
        >
          <span className="cprd-pill-meta">
            Reference date: {referenceDate}
          </span>
          <span className="cprd-pill-meta">
            Catalog reviewed: {GUIDE_METADATA.lastCatalogReview}
          </span>
        </StandardPageHeader>

        {isOffline && (
          <div className="cprd-offline-banner" role="status" aria-live="polite">
            <strong>Offline mode:</strong> You appear to be offline. Bundled guidance,
            decision points, checklists, and session-only reminders still work. External
            government links cannot be re-verified until connectivity returns. Emergency
            numbers <strong>112</strong> and <strong>1098</strong> work via standard phone call.
          </div>
        )}

        <EmergencySafetyBanner />

        <nav className="cprd-tablist" role="tablist" aria-label="Child protection directory sections">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`cprd-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`cprd-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                className={`cprd-tab${selected ? ' cprd-tab--active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        <main id="cprd-main-content" className="cprd-main" tabIndex={-1}>
          {viewState === 'loading' ? (
            <LoadingState
              title="Loading child protection directory"
              message="Evaluating jurisdiction profiles, source freshness, and conflict checks..."
            />
          ) : viewState === 'error' ? (
            <ErrorState
              title="Unable to load directory data"
              errorCode="CPRD_LOAD_ERR"
              message="Directory records could not be loaded right now. Emergency numbers 112 and 1098 remain available above."
              onRetry={handleRetry}
              retryCount={retryCount}
              fallbackContent={
                <p className="cprd-small-text">
                  Direct fallback links:{' '}
                  <a
                    href="https://missionvatsalya.wcd.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cprd-link"
                  >
                    Mission Vatsalya (MWCD)
                  </a>
                  {' · '}
                  <a
                    href="https://ncpcr.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cprd-link"
                  >
                    NCPCR
                  </a>
                  {' · '}
                  <a
                    href="https://trackchild.gov.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cprd-link"
                  >
                    TrackChild
                  </a>
                </p>
              }
            />
          ) : (
            <div
              role="tabpanel"
              id={`cprd-panel-${activeTab}`}
              aria-labelledby={`cprd-tab-${activeTab}`}
            >
              {activeTab === 'workflow' && (
                <GuidedWorkflowPanel
                  stateCode={stateCode}
                  onStateChange={(nextStateCode) => {
                    setStateCode(nextStateCode);
                    persistIfOptedIn({
                      stateCode: nextStateCode,
                      areaType,
                      checkedIds,
                      followUpEntries,
                    });
                  }}
                  areaType={areaType}
                  onAreaTypeChange={(nextAreaType) => {
                    setAreaType(nextAreaType);
                    persistIfOptedIn({
                      stateCode,
                      areaType: nextAreaType,
                      checkedIds,
                      followUpEntries,
                    });
                  }}
                  answers={answers}
                  onAnswerChange={(key, value) =>
                    setAnswers((prev) => ({ ...prev, [key]: value }))
                  }
                  jurisdictionContext={jurisdictionContext}
                  workflowResult={workflowResult}
                  onOpenTab={setActiveTab}
                />
              )}

              {activeTab === 'directory' && (
                <DirectoryExplorerPanel
                  filteredRecords={filteredRecords}
                  filters={filters}
                  onFilterChange={(key, value) =>
                    setFilters((prev) => ({ ...prev, [key]: value }))
                  }
                  onResetFilters={() =>
                    setFilters({
                      query: '',
                      stateCode: 'ALL_STATES',
                      tier: 'ALL_TIERS',
                      areaType: 'ALL_AREAS',
                      freshnessStatus: 'ALL_STATUSES',
                    })
                  }
                  onReportCorrectionFor={(id) => {
                    setCorrectionRecordId(id);
                    setActiveTab('sources');
                  }}
                />
              )}

              {activeTab === 'checklist' && (
                <ChecklistAndStagesPanel
                  checklistItems={checklistItems}
                  checkedIds={checkedIds}
                  onToggleChecked={(id) => {
                    const nextChecked = checkedIds.includes(id)
                      ? checkedIds.filter((x) => x !== id)
                      : [...checkedIds, id];
                    setCheckedIds(nextChecked);
                    persistIfOptedIn({
                      stateCode,
                      areaType,
                      checkedIds: nextChecked,
                      followUpEntries,
                    });
                  }}
                  enrichedRecords={jurisdictionContext.enrichedAll}
                  situationLabel={situationLabel}
                  areaLabel={AREA_TYPE_META[areaType].label}
                />
              )}

              {activeTab === 'followup' && (
                <FollowUpTrackerPanel
                  followUpEntries={followUpEntries}
                  onAddEntry={(entry) => {
                    const nextEntries = [entry, ...followUpEntries];
                    setFollowUpEntries(nextEntries);
                    persistIfOptedIn({
                      stateCode,
                      areaType,
                      checkedIds,
                      followUpEntries: nextEntries,
                    });
                  }}
                  onRemoveEntry={(id) => {
                    const nextEntries = followUpEntries.filter((item) => item.id !== id);
                    setFollowUpEntries(nextEntries);
                    persistIfOptedIn({
                      stateCode,
                      areaType,
                      checkedIds,
                      followUpEntries: nextEntries,
                    });
                  }}
                  optInPersistence={optInPersistence}
                  onToggleOptIn={handleToggleOptIn}
                  storageMessage={storageMessage}
                  onClearAll={handleClearAll}
                  jurisdictionContext={jurisdictionContext}
                  checklistItems={checklistItems}
                  checkedIds={checkedIds}
                  workflowTitle={workflowResult.headline}
                />
              )}

              {activeTab === 'sources' && (
                <EscalationAndSourcesPanel
                  enrichedRecords={jurisdictionContext.enrichedAll}
                  referenceDate={referenceDate}
                  selectedRecordId={correctionRecordId}
                  onSelectedRecordIdChange={setCorrectionRecordId}
                  correctionDrafts={correctionDrafts}
                  onAddCorrectionDraft={(draft) =>
                    setCorrectionDrafts((prev) => [draft, ...prev])
                  }
                  onRemoveCorrectionDraft={(id) =>
                    setCorrectionDrafts((prev) => prev.filter((item) => item.id !== id))
                  }
                />
              )}
            </div>
          )}
        </main>

        <footer className="cprd-footer">
          <p>{GUIDE_METADATA.legalReviewStatus}</p>
          <p>
            No personal case records are transmitted to Civic Help Setu servers. Always
            verify statutory texts and local office details on the linked official{' '}
            <code>.gov.in</code> / <code>.nic.in</code> portals.
          </p>
        </footer>
      </div>
    </div>
  );
}
