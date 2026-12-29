/**
 * @file DistrictLandMapMismatchTracker.jsx
 * @description Accessible, multi-state workflow for understanding discrepancies between
 * textual land records, cadastral maps, and on-ground boundaries; certified-copy guidance;
 * survey request stages; objection evidence; and revenue-office escalation without
 * asserting ownership or submitting official filings (#6453).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { SAMPLE_CASES, TRACKER_META } from './catalog.js';
import { resolveDiscrepancyWorkflow } from './engine.js';
import { DEFAULT_REFERENCE_DATE, MAX_LOCAL_CASES, NON_OWNERSHIP_SAFEGUARD, isValidIsoDate } from './schema.js';
import { clearTrackerState, hasPersistentStorage, loadTrackerState, saveTrackerState } from './storage.js';
import {
  CertifiedCopyAndSurveyTrackerPanel,
  DiscrepancyAndJurisdictionPanel,
  ObjectionAndEscalationPanel,
  OfficialSourcesAuditPanel,
} from './TrackerPanels.jsx';
import './workspace.css';

const TABS = [
  { key: 'discrepancy', label: '1. Discrepancy & Authority' },
  { key: 'tracker', label: '2. Certified Copies & Survey Tracker' },
  { key: 'escalation', label: '3. Evidence & Escalation' },
  { key: 'sources', label: '4. Official Sources Audit' },
];

export default function DistrictLandMapMismatchTracker({
  initialViewState = 'ready',
  initialTab = 'discrepancy',
  initialCases = null,
}) {
  const initialSaved = useMemo(() => loadTrackerState(), []);
  const hasMutatedRef = useRef(false);

  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.key === initialTab) ? initialTab : 'discrepancy'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [stateId, setStateId] = useState(initialSaved.stateId);
  const [localityTier, setLocalityTier] = useState(initialSaved.localityTier);
  const [departmentTrack, setDepartmentTrack] = useState(initialSaved.departmentTrack);
  const [serviceVariation, setServiceVariation] = useState(initialSaved.serviceVariation);
  const [discrepancyType, setDiscrepancyType] = useState(initialSaved.discrepancyType);
  const [surveyStage, setSurveyStage] = useState(initialSaved.surveyStage);
  const [referenceDate, setReferenceDate] = useState(initialSaved.referenceDate);
  const [checkedCopyIds, setCheckedCopyIds] = useState(initialSaved.checkedCopyIds);
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState(initialSaved.checkedEvidenceIds);

  const [cases, setCases] = useState(() => {
    if (Array.isArray(initialCases)) return initialCases;
    if (initialSaved.userCases.length > 0) return initialSaved.userCases;
    return SAMPLE_CASES;
  });
  const [selectedCaseId, setSelectedCaseId] = useState(() =>
    Array.isArray(initialCases)
      ? initialCases[0]?.id || ''
      : initialSaved.userCases[0]?.id || SAMPLE_CASES[0]?.id || ''
  );
  const [hasBrowserStorage] = useState(() => hasPersistentStorage());
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef([]);
  const effectiveRefDate = isValidIsoDate(referenceDate) ? referenceDate : DEFAULT_REFERENCE_DATE;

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
    if (!hasMutatedRef.current) return;
    saveTrackerState({
      stateId,
      localityTier,
      departmentTrack,
      serviceVariation,
      discrepancyType,
      surveyStage,
      referenceDate: effectiveRefDate,
      checkedCopyIds,
      checkedEvidenceIds,
      userCases: cases,
    });
  }, [
    stateId,
    localityTier,
    departmentTrack,
    serviceVariation,
    discrepancyType,
    surveyStage,
    effectiveRefDate,
    checkedCopyIds,
    checkedEvidenceIds,
    cases,
  ]);

  const workflow = useMemo(
    () =>
      resolveDiscrepancyWorkflow({
        stateId,
        localityTier,
        departmentTrack,
        serviceVariation,
        discrepancyType,
        referenceDate: effectiveRefDate,
      }),
    [stateId, localityTier, departmentTrack, serviceVariation, discrepancyType, effectiveRefDate]
  );

  function markMutated() {
    hasMutatedRef.current = true;
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].key);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleToggleCopyCheck(id) {
    markMutated();
    setCheckedCopyIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleToggleEvidenceCheck(id) {
    markMutated();
    setCheckedEvidenceIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleCreateCase(entry) {
    markMutated();
    setCases((prev) => [entry, ...prev].slice(0, MAX_LOCAL_CASES));
    setSelectedCaseId(entry.id);
    setStatusMessage(`Added local case draft "${entry.shortLabel}".`);
  }

  function handleUpdateCaseStage(caseId, nextStage) {
    markMutated();
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, surveyStage: nextStage } : c))
    );
  }

  function handleAppendMilestone(updatedCase) {
    markMutated();
    setCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
    setStatusMessage('Recorded chronology milestone.');
  }

  function handleRemoveCase(caseId) {
    markMutated();
    setCases((prev) => {
      const next = prev.filter((c) => c.id !== caseId);
      setSelectedCaseId(next[0]?.id || '');
      return next;
    });
    setStatusMessage('Removed local case from tracker.');
  }

  function handleLoadSampleCases() {
    markMutated();
    setCases(SAMPLE_CASES);
    setSelectedCaseId(SAMPLE_CASES[0].id);
    setStatusMessage('Loaded synthetic non-PII training cases.');
  }

  function handleClearUserCases() {
    markMutated();
    setCases([]);
    setSelectedCaseId('');
    setStatusMessage('Cleared tracked cases.');
  }

  function handleResetWorkspace() {
    clearTrackerState();
    hasMutatedRef.current = false;
    setStateId('maharashtra');
    setLocalityTier('rural_revenue_village');
    setDepartmentTrack('survey_settlement');
    setServiceVariation('online_portal');
    setDiscrepancyType('area_mismatch_ror_vs_map');
    setSurveyStage('intake_certified_copies');
    setReferenceDate(DEFAULT_REFERENCE_DATE);
    setCheckedCopyIds([]);
    setCheckedEvidenceIds([]);
    setCases(SAMPLE_CASES);
    setSelectedCaseId(SAMPLE_CASES[0].id);
    setStatusMessage('Reset local workspace to defaults.');
  }

  const activeCase = cases.find((c) => c.id === selectedCaseId) || cases[0] || null;

  return (
    <div className="dlm-shell" data-testid="district-land-map-mismatch-tracker">
      <a href="#dlm-main-content" className="dlm-skip-link">
        Skip to discrepancy tracker workspace
      </a>

      <div className="dlm-container">
        <StandardPageHeader
          eyebrow="Land Records &amp; Survey Case Guidance"
          badgeText={`Rules ${TRACKER_META.ruleVersion} · Verified ${TRACKER_META.lastVerifiedDate}`}
          badgeType="accent"
          title={TRACKER_META.title}
          subtitle="Plain-language workflow to understand mismatches across textual land records, cadastral maps, and ground boundaries; gather certified copies; track survey stages; and prepare factual revenue-office escalations."
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Land Map Boundary Mismatch & Survey Tracker' },
          ]}
        >
          <div className="dlm-header-controls">
            <label className="dlm-control-inline" htmlFor="dlm-ref-date">
              <span>Verification Date</span>
              <input
                id="dlm-ref-date"
                type="date"
                value={referenceDate}
                onChange={(e) => {
                  markMutated();
                  setReferenceDate(e.target.value);
                }}
              />
            </label>
            <button
              type="button"
              className="dlm-btn dlm-btn--ghost"
              onClick={handleResetWorkspace}
            >
              Reset Local Workspace
            </button>
          </div>
        </StandardPageHeader>

        <div className="dlm-banner dlm-banner--safeguard" role="note" aria-label="Scope safeguard">
          <strong>Independent Preparation Tool — Does Not Assert Ownership or Submit Filings:</strong>{' '}
          {NON_OWNERSHIP_SAFEGUARD}
        </div>

        {isOffline && (
          <div className="dlm-banner dlm-banner--warning" role="status" aria-live="polite">
            <strong>Offline Mode Detected:</strong> Official portal links require connectivity, but
            all discrepancy explanations, checklists, and locally saved case drafts remain usable
            offline.
          </div>
        )}

        {!hasBrowserStorage && (
          <div className="dlm-banner dlm-banner--warning" role="status" aria-live="polite">
            Browser local storage is restricted; tracker drafts are kept in memory for this session
            only.
          </div>
        )}

        {statusMessage && (
          <div className="dlm-sr-status" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {viewState === 'loading' && (
          <LoadingState
            title="Loading land record workflow"
            message="Preparing multi-state survey stages and official source provenance..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Official source metadata refresh unavailable"
            message="Unable to verify live external portal availability right now. You can retry or continue with offline checklists."
            retryCount={retryCount}
            onRetry={() => {
              setRetryCount((c) => c + 1);
              setViewState('ready');
            }}
            fallbackContent={
              <p className="dlm-muted">
                Offline fallback: visit your Tehsil / Taluk Record Room or District Survey Office
                with existing certified papers.
              </p>
            }
          />
        )}

        {viewState === 'ready' && (
          <main id="dlm-main-content">
            <div className="dlm-tablist" role="tablist" aria-label="Workflow sections">
              {TABS.map((tab, idx) => {
                const selected = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`dlm-tab-${tab.key}`}
                    aria-selected={selected}
                    aria-controls={`dlm-tabpanel-${tab.key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`dlm-tab ${selected ? 'dlm-tab--active' : ''}`}
                    onClick={() => setActiveTab(tab.key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              id={`dlm-tabpanel-${activeTab}`}
              aria-labelledby={`dlm-tab-${activeTab}`}
              className="dlm-tabpanel"
            >
              {activeTab === 'discrepancy' && (
                <DiscrepancyAndJurisdictionPanel
                  workflow={workflow}
                  stateId={stateId}
                  localityTier={localityTier}
                  departmentTrack={departmentTrack}
                  serviceVariation={serviceVariation}
                  discrepancyType={discrepancyType}
                  onChangeState={(val) => {
                    markMutated();
                    setStateId(val);
                  }}
                  onChangeLocality={(val) => {
                    markMutated();
                    setLocalityTier(val);
                  }}
                  onChangeDepartment={(val) => {
                    markMutated();
                    setDepartmentTrack(val);
                  }}
                  onChangeService={(val) => {
                    markMutated();
                    setServiceVariation(val);
                  }}
                  onChangeDiscrepancy={(val) => {
                    markMutated();
                    setDiscrepancyType(val);
                  }}
                  isOffline={isOffline}
                />
              )}

              {activeTab === 'tracker' && (
                <CertifiedCopyAndSurveyTrackerPanel
                  workflow={workflow}
                  stateId={stateId}
                  localityTier={localityTier}
                  departmentTrack={departmentTrack}
                  discrepancyType={discrepancyType}
                  surveyStage={surveyStage}
                  onChangeSurveyStage={(val) => {
                    markMutated();
                    setSurveyStage(val);
                  }}
                  checkedCopyIds={checkedCopyIds}
                  onToggleCopyCheck={handleToggleCopyCheck}
                  activeCases={cases}
                  selectedCaseId={selectedCaseId}
                  onSelectCase={setSelectedCaseId}
                  onCreateCase={handleCreateCase}
                  onUpdateCaseStage={handleUpdateCaseStage}
                  onAppendMilestone={handleAppendMilestone}
                  onRemoveCase={handleRemoveCase}
                  onLoadSampleCases={handleLoadSampleCases}
                  onClearUserCases={handleClearUserCases}
                />
              )}

              {activeTab === 'escalation' && (
                <ObjectionAndEscalationPanel
                  workflow={workflow}
                  checkedEvidenceIds={checkedEvidenceIds}
                  onToggleEvidenceCheck={handleToggleEvidenceCheck}
                  selectedCase={activeCase}
                  allCases={cases}
                  referenceDate={effectiveRefDate}
                />
              )}

              {activeTab === 'sources' && (
                <OfficialSourcesAuditPanel
                  referenceDate={effectiveRefDate}
                  isOffline={isOffline}
                />
              )}
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
