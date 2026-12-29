/**
 * @file RoadSafetyBlackspotWorkflow.jsx
 * @description End-to-end, accessible, responsive citizen workflow for reporting
 * recurring crash-risk locations, capturing coordinates offline, classifying
 * road-safety engineering issues, clustering duplicate observations, routing
 * transparently to competent authorities, and tracking status history (#7289).
 *
 * Independent informational platform — never submits applications on a
 * citizen's behalf, never implies government affiliation, and never invents
 * unverified fees, deadlines, or official blackspot status.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, LoadingState } from '../../components/common/AsyncStatePanel.jsx';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import { ILLUSTRATIVE_SAMPLE_REPORTS, WORKFLOW_META } from './catalog.js';
import {
  classifyRoadSafetyIssue,
  clusterDuplicateReports,
  resolveCompetentAuthority,
} from './engine.js';
import { MapCapturePanel } from './MapCapturePanel.jsx';
import { generalizeCoordinate, redactSafetyNote } from './privacy.js';
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  validateReportInput,
} from './schema.js';
import {
  clearWorkflowState,
  loadWorkflowState,
  saveWorkflowState,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import {
  AuthorityRoutingPanel,
  CorrectionDraftPanel,
  DuplicateClustersPanel,
  GlossaryPanel,
  SourcesDirectoryPanel,
  StatusHistoryPanel,
} from './WorkflowPanels.jsx';
import './workspace.css';

const TAB_KEYS = [
  'capture',
  'routing',
  'clusters',
  'history',
  'sources',
  'correction',
  'glossary',
];

export default function RoadSafetyBlackspotWorkflow({
  initialViewState = 'ready',
  initialTab = 'capture',
}) {
  const initialSaved = useMemo(() => loadWorkflowState(), []);

  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.includes(initialTab) ? initialTab : 'capture'
  );
  const [viewState, setViewState] = useState(initialViewState);
  const [retryCount, setRetryCount] = useState(0);
  const [referenceDate, setReferenceDate] = useState(DEFAULT_REFERENCE_DATE);
  const [zoomMode, setZoomMode] = useState('india');
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );

  const [clusterRadiusMeters, setClusterRadiusMeters] = useState(
    initialSaved.clusterRadiusMeters
  );
  const [includeSampleData, setIncludeSampleData] = useState(
    initialSaved.includeSampleData
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(
    initialSaved.checkedChecklistIds
  );
  const [localReports, setLocalReports] = useState(initialSaved.reports);

  const [form, setForm] = useState({
    title: '',
    stateId: initialSaved.stateId,
    roadClass: initialSaved.roadClass,
    issueType: initialSaved.issueType,
    observationTime: 'recurring_all_day',
    locationLabel: '',
    lat: '',
    lng: '',
    coordinatesGeneralized: true,
    observedDate: DEFAULT_REFERENCE_DATE,
    recurringCount: '',
    immediateHazard: false,
    description: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitStatus, setSubmitStatus] = useState(null);

  const tabRefs = useRef([]);
  const copy = getCopy(lang);
  const effectiveRefDate = isValidIsoDate(referenceDate)
    ? referenceDate
    : DEFAULT_REFERENCE_DATE;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    saveWorkflowState({
      stateId: form.stateId,
      roadClass: form.roadClass,
      issueType: form.issueType,
      clusterRadiusMeters,
      includeSampleData,
      checkedChecklistIds,
      reports: localReports,
    });
  }, [
    form.stateId,
    form.roadClass,
    form.issueType,
    clusterRadiusMeters,
    includeSampleData,
    checkedChecklistIds,
    localReports,
  ]);

  const combinedReports = useMemo(
    () =>
      includeSampleData
        ? [...localReports, ...ILLUSTRATIVE_SAMPLE_REPORTS]
        : localReports,
    [localReports, includeSampleData]
  );

  const clusterSummary = useMemo(
    () =>
      clusterDuplicateReports(combinedReports, {
        radiusMeters: clusterRadiusMeters,
      }),
    [combinedReports, clusterRadiusMeters]
  );

  const route = useMemo(
    () =>
      resolveCompetentAuthority({
        stateId: form.stateId,
        roadClass: form.roadClass,
        issueType: form.issueType,
        immediateHazard: form.immediateHazard,
        referenceDate: effectiveRefDate,
      }),
    [
      form.stateId,
      form.roadClass,
      form.issueType,
      form.immediateHazard,
      effectiveRefDate,
    ]
  );

  const classification = useMemo(
    () =>
      classifyRoadSafetyIssue({
        issueType: form.issueType,
        observationTime: form.observationTime,
        recurringCount: form.recurringCount,
        immediateHazard: form.immediateHazard,
      }),
    [
      form.issueType,
      form.observationTime,
      form.recurringCount,
      form.immediateHazard,
    ]
  );

  const handleFormChange = (patch) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setSubmitStatus(null);
  };

  const handleToggleChecklist = (id) => {
    setCheckedChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    const validation = validateReportInput(form);
    setFieldErrors(validation.errors);
    if (!validation.valid) {
      setSubmitStatus({
        type: 'error',
        message: 'Please fix the highlighted field(s) before saving your local observation.',
      });
      return;
    }

    const latVal = validation.coordinates.provided
      ? form.coordinatesGeneralized
        ? generalizeCoordinate(validation.coordinates.lat, zoomMode === 'corridor' ? 4 : 3)
        : validation.coordinates.lat
      : null;
    const lngVal = validation.coordinates.provided
      ? form.coordinatesGeneralized
        ? generalizeCoordinate(validation.coordinates.lng, zoomMode === 'corridor' ? 4 : 3)
        : validation.coordinates.lng
      : null;

    const cleanTitle = redactSafetyNote(
      form.title || `${form.locationLabel}`.slice(0, 80),
      { max: 140, multiline: false }
    );
    const cleanLocation = redactSafetyNote(form.locationLabel, {
      max: 240,
      multiline: false,
    });
    const cleanDesc = redactSafetyNote(form.description, {
      max: 1200,
      multiline: true,
    });

    const nowDate = isValidIsoDate(form.observedDate)
      ? form.observedDate
      : effectiveRefDate;

    const newReport = {
      id: `local-bs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dataKind: 'citizen_observation',
      title: cleanTitle,
      stateId: form.stateId,
      roadClass: form.roadClass,
      issueType: form.issueType,
      locationLabel: cleanLocation,
      lat: latVal,
      lng: lngVal,
      coordinatesGeneralized: Boolean(form.coordinatesGeneralized && validation.coordinates.provided),
      observedDate: nowDate,
      observationTime: form.observationTime,
      recurringCount:
        form.recurringCount === '' ? null : Number(form.recurringCount),
      immediateHazard: Boolean(form.immediateHazard),
      description: cleanDesc,
      status: 'observation_logged',
      history: [
        {
          id: `ev-${Date.now()}`,
          status: 'observation_logged',
          entryRole: 'citizen_observation',
          date: effectiveRefDate,
          note: 'Observation logged locally in browser. Nothing has been submitted to any government portal.',
          evidenceUrl: '',
        },
      ],
    };

    setLocalReports((prev) => [newReport, ...prev]);
    setFieldErrors({});
    setSubmitStatus({
      type: 'success',
      message: `Saved locally (${cleanTitle}). Review Authority Routing, Duplicate Clusters, or Status History to prepare your manual filing draft.`,
    });
    setForm((prev) => ({
      ...prev,
      title: '',
      locationLabel: '',
      recurringCount: '',
      description: '',
      immediateHazard: false,
    }));
  };

  const handleUpdateReport = (updated) => {
    setLocalReports((prev) =>
      prev.map((r) => (r.id === updated.id ? updated : r))
    );
  };

  const handleDeleteReport = (id) => {
    setLocalReports((prev) => prev.filter((r) => r.id !== id));
  };

  const handleResetLocal = () => {
    clearWorkflowState();
    setLocalReports([]);
    setCheckedChecklistIds([]);
    setIncludeSampleData(true);
    setClusterRadiusMeters(150);
    setFieldErrors({});
    setSubmitStatus({
      type: 'success',
      message: 'Local drafts cleared from this browser.',
    });
  };

  const handleTabKeyDown = (event, index) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_KEYS.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    setActiveTab(TAB_KEYS[nextIdx]);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div className="rsbw-page">
      <div className="container rsbw-container">
        <StandardPageHeader
          eyebrow={copy.eyebrow}
          title={copy.title}
          subtitle={copy.subtitle}
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Road Safety Blackspot Workflow' },
          ]}
          badgeText={`Snapshot ${WORKFLOW_META.ruleVersion}`}
          badgeType="accent"
          align="left"
          maxWidth="920px"
        />

        <div className="rsbw-safeguard-banner" role="note" aria-label={copy.nonAffiliationTitle}>
          <strong>{copy.nonAffiliationTitle}:</strong> {copy.nonAffiliationBody}
        </div>

        <div className="rsbw-toolbar" aria-label="Workspace controls">
          <div className="rsbw-lang-switch" role="group" aria-label="Language">
            {SUPPORTED_LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`rsbw-btn ${lang === l.id ? 'rsbw-btn--primary' : 'rsbw-btn--ghost'}`}
                onClick={() => setLang(l.id)}
                aria-pressed={lang === l.id}
              >
                {l.label}
              </button>
            ))}
          </div>

          <label className="rsbw-check-label rsbw-inline-check">
            <input
              type="checkbox"
              checked={includeSampleData}
              onChange={(e) => setIncludeSampleData(e.target.checked)}
            />
            <span>{copy.sampleToggleLabel}</span>
          </label>

          <div className="rsbw-refdate">
            <label htmlFor="rsbw-ref-date">{copy.referenceDateLabel}</label>
            <input
              id="rsbw-ref-date"
              type="date"
              value={referenceDate}
              onChange={(e) => setReferenceDate(e.target.value)}
            />
          </div>

          <div className="rsbw-btn-row">
            <button type="button" className="rsbw-btn rsbw-btn--ghost" onClick={handleResetLocal}>
              {copy.resetLocalBtn}
            </button>
            <button
              type="button"
              className="rsbw-btn rsbw-btn--ghost"
              onClick={() => setViewState('loading')}
            >
              {copy.simulateLoadingBtn}
            </button>
            <button
              type="button"
              className="rsbw-btn rsbw-btn--ghost"
              onClick={() => setViewState('error')}
            >
              {copy.simulateErrorBtn}
            </button>
          </div>
        </div>

        {isOffline && (
          <div className="rsbw-alert rsbw-alert--warning" role="status" aria-live="polite">
            {copy.offlineBanner}
          </div>
        )}

        {route.hasDataCaveats && viewState === 'ready' && (
          <div className="rsbw-alert rsbw-alert--info" role="status" aria-live="polite">
            {copy.staleBanner} ({route.staleOrGapCount} source record(s) flagged in current route.)
          </div>
        )}

        {viewState === 'loading' && (
          <div className="rsbw-card">
            <LoadingState
              title="Loading road-safety reference snapshot"
              message="Validating local drafts, source freshness dates, and duplicate clusters..."
            />
            <button
              type="button"
              className="rsbw-btn rsbw-btn--primary"
              onClick={() => setViewState('ready')}
            >
              Return to workspace
            </button>
          </div>
        )}

        {viewState === 'error' && (
          <div className="rsbw-card">
            <ErrorState
              title="Live authority directory unavailable"
              errorCode="OFFLINE_SNAPSHOT"
              message="Could not reach external authority portals. Your local drafts and verified offline reference snapshot remain accessible."
              retryCount={retryCount}
              maxRetries={3}
              onRetry={() => {
                setRetryCount((c) => c + 1);
                setViewState('ready');
              }}
              retryLabel="Retry and use offline snapshot"
            />
          </div>
        )}

        {viewState === 'ready' && (
          <>
            <div className="rsbw-tablist" role="tablist" aria-label="Road safety workflow sections">
              {TAB_KEYS.map((key, idx) => {
                const selected = activeTab === key;
                return (
                  <button
                    key={key}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    id={`rsbw-tab-${key}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`rsbw-panel-${key}`}
                    tabIndex={selected ? 0 : -1}
                    className={`rsbw-tab ${selected ? 'rsbw-tab--active' : ''}`}
                    onClick={() => setActiveTab(key)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    {copy.tabs[key]}
                  </button>
                );
              })}
            </div>

            <div
              id={`rsbw-panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`rsbw-tab-${activeTab}`}
              className="rsbw-tabpanel"
            >
              {activeTab === 'capture' && (
                <MapCapturePanel
                  form={form}
                  onFormChange={handleFormChange}
                  fieldErrors={fieldErrors}
                  onSubmitReport={handleSubmitReport}
                  submitStatus={submitStatus}
                  checkedChecklistIds={checkedChecklistIds}
                  onToggleChecklist={handleToggleChecklist}
                  existingReports={combinedReports}
                  clusterSummary={clusterSummary}
                  zoomMode={zoomMode}
                  onZoomModeChange={setZoomMode}
                />
              )}

              {activeTab === 'routing' && (
                <AuthorityRoutingPanel
                  route={route}
                  classification={classification}
                />
              )}

              {activeTab === 'clusters' && (
                <DuplicateClustersPanel
                  clusterSummary={clusterSummary}
                  radiusMeters={clusterRadiusMeters}
                  onRadiusChange={setClusterRadiusMeters}
                  onResetSamples={() => setIncludeSampleData(true)}
                />
              )}

              {activeTab === 'history' && (
                <StatusHistoryPanel
                  reports={combinedReports}
                  clusterSummary={clusterSummary}
                  referenceDate={effectiveRefDate}
                  onUpdateReport={handleUpdateReport}
                  onDeleteReport={handleDeleteReport}
                />
              )}

              {activeTab === 'sources' && (
                <SourcesDirectoryPanel referenceDate={effectiveRefDate} />
              )}

              {activeTab === 'correction' && (
                <CorrectionDraftPanel defaultStateId={form.stateId} />
              )}

              {activeTab === 'glossary' && <GlossaryPanel />}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
