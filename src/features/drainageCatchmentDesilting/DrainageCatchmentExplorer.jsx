/**
 * @file DrainageCatchmentExplorer.jsx
 * @description Accessible multi-step civic information workspace for Public Drainage Catchment
 * Maintenance Plans and Ward-Level Desilting Accountability (#5450).
 *
 * Strictly separates official data, unverified resident observations, and local-only private
 * notes. Does not invent rules, fees, deadlines, contacts, or administrative outcomes.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CHECKLIST_TEMPLATE,
  DOCUMENT_CATEGORIES,
  EXPLORER_REFERENCE_DATE,
  ILLUSTRATIVE_DATA_NOTICE,
  INITIAL_SAMPLE_OBSERVATIONS,
  INITIAL_SAMPLE_PRIVATE_NOTES,
  JURISDICTIONS,
  NON_DETERMINATION_NOTICE,
  NOTICE_STATUS_OPTIONS,
  PRIVACY_SAFETY_NOTICE,
  PROVENANCE_FILTER_OPTIONS,
  RECORD_LAYERS,
  SAMPLE_OFFICIAL_RECORDS,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  annotateOfficialRecords,
  buildChecklistExportMarkdown,
  createPrivateNote,
  createResidentObservation,
  createResponseLogEntry,
  evaluateWorkflowReadiness,
  filterOfficialRecords,
  resolveJurisdictionGuidance,
  transitionWorkflowStage,
} from './explorerEngine.js';
import { checkNeutralFraming, validateSourceUrl } from './privacy.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'overview', label: '1. Overview & Workflow' },
  { id: 'records', label: '2. Catchments & Notices' },
  { id: 'observations', label: '3. Observations & Notes' },
  { id: 'checklist', label: '4. Checklist & Escalation' },
  { id: 'export', label: '5. Enquiry & Export' },
];

const DEFAULT_PERSISTED_KEY = 'default';

function provenanceBadgeClass(status) {
  if (status === 'verified') return 'dcd-badge dcd-badge--verified';
  if (status === 'stale') return 'dcd-badge dcd-badge--stale';
  if (status === 'unavailable') return 'dcd-badge dcd-badge--unavailable';
  if (status === 'conflicting') return 'dcd-badge dcd-badge--conflicting';
  return 'dcd-badge dcd-badge--missing';
}

function provenanceStatusLabel(status) {
  if (status === 'verified') return 'Verified & Current';
  if (status === 'stale') return 'Stale (>180 days)';
  if (status === 'unavailable') return 'Source Unavailable';
  if (status === 'conflicting') return 'Conflicting Sources';
  return 'Missing / Invalid Metadata';
}

function SafeSourceLink({ url, label }) {
  const check = validateSourceUrl(url);
  if (!check.valid) {
    return <span className="dcd-muted">No verified source URL provided</span>;
  }
  return (
    <a className="dcd-link" href={check.normalizedUrl} target="_blank" rel="noopener noreferrer">
      {label || check.normalizedUrl}
    </a>
  );
}

export default function DrainageCatchmentExplorer({
  initialRecords = SAMPLE_OFFICIAL_RECORDS,
  initialObservations = INITIAL_SAMPLE_OBSERVATIONS,
  initialPrivateNotes = INITIAL_SAMPLE_PRIVATE_NOTES,
  initialLoadState = 'ready',
  initialError = '',
  sourceUnavailable = false,
  storageKey = DEFAULT_PERSISTED_KEY,
  referenceDate = EXPLORER_REFERENCE_DATE,
  onRetry,
}) {
  const restored = useMemo(() => loadExplorerState(storageKey), [storageKey]);
  const initialSaved = restored.state;

  const [loadState, setLoadState] = useState(initialLoadState);
  const [errorMessage, setErrorMessage] = useState(initialError);
  const [activeTab, setActiveTab] = useState('overview');
  const [jurisdictionId, setJurisdictionId] = useState(
    initialSaved?.jurisdictionId || 'mumbai-bmc',
  );
  const [guidanceVersion, setGuidanceVersion] = useState(initialSaved?.guidanceVersion || '');
  const [activeStageId, setActiveStageId] = useState(
    initialSaved?.activeStageId || 'catchment_inventory',
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterJurisdictionOnly, setFilterJurisdictionOnly] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [provenanceFilter, setProvenanceFilter] = useState('all');

  // Separated data layers
  const [observations, setObservations] = useState(
    Array.isArray(initialSaved?.observations) ? initialSaved.observations : initialObservations,
  );
  const [privateNotes, setPrivateNotes] = useState(
    Array.isArray(initialSaved?.privateNotes) ? initialSaved.privateNotes : initialPrivateNotes,
  );
  const [responseLog, setResponseLog] = useState(
    Array.isArray(initialSaved?.responseLog) ? initialSaved.responseLog : [],
  );
  const [completedChecklistIds, setCompletedChecklistIds] = useState(
    Array.isArray(initialSaved?.completedChecklistIds) ? initialSaved.completedChecklistIds : [],
  );
  const [enquiryQuestion, setEnquiryQuestion] = useState(initialSaved?.enquiryQuestion || '');
  const [redactExport, setRedactExport] = useState(true);
  const [includePrivateNotesInExport, setIncludePrivateNotesInExport] = useState(false);

  // Form drafts
  const [obsWard, setObsWard] = useState('');
  const [obsCatchment, setObsCatchment] = useState('');
  const [obsDate, setObsDate] = useState(referenceDate);
  const [obsLandmark, setObsLandmark] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFeedback, setObsFeedback] = useState({ error: '', warnings: [] });

  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteFeedback, setNoteFeedback] = useState({ error: '', warnings: [] });

  const [respDirection, setRespDirection] = useState('enquiry_sent');
  const [respDate, setRespDate] = useState(referenceDate);
  const [respChannel, setRespChannel] = useState('');
  const [respRef, setRespRef] = useState('');
  const [respSummary, setRespSummary] = useState('');
  const [respFeedback, setRespFeedback] = useState({ error: '', warnings: [] });

  const [announcement, setAnnouncement] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const tabRefs = useRef([]);

  const resolvedGuidance = useMemo(
    () => resolveJurisdictionGuidance(jurisdictionId, guidanceVersion, JURISDICTIONS),
    [jurisdictionId, guidanceVersion],
  );

  const annotatedRecords = useMemo(
    () => annotateOfficialRecords(initialRecords, { referenceDate }),
    [initialRecords, referenceDate],
  );

  const filteredRecords = useMemo(
    () =>
      filterOfficialRecords(annotatedRecords, {
        query: searchQuery,
        jurisdictionId: filterJurisdictionOnly ? jurisdictionId : 'all',
        status: statusFilter,
        stageId: stageFilter,
        provenanceStatus: provenanceFilter,
      }),
    [
      annotatedRecords,
      searchQuery,
      filterJurisdictionOnly,
      jurisdictionId,
      statusFilter,
      stageFilter,
      provenanceFilter,
    ],
  );

  const readiness = useMemo(
    () =>
      evaluateWorkflowReadiness(
        completedChecklistIds,
        responseLog.some((item) => item.direction === 'enquiry_sent' && item.referenceCodeMasked !== 'Not recorded'),
        activeStageId,
      ),
    [completedChecklistIds, responseLog, activeStageId],
  );

  const enquiryFraming = useMemo(() => checkNeutralFraming(enquiryQuestion), [enquiryQuestion]);

  const exportMarkdown = useMemo(
    () =>
      buildChecklistExportMarkdown({
        jurisdiction: resolvedGuidance.jurisdiction,
        selectedVersion: resolvedGuidance.selectedVersion,
        completedChecklistIds,
        officialRecords: filteredRecords,
        observations,
        privateNotes,
        responseLog,
        enquiryQuestion,
        includePrivateNotes: includePrivateNotesInExport,
        redactByDefault: redactExport,
      }),
    [
      resolvedGuidance,
      completedChecklistIds,
      filteredRecords,
      observations,
      privateNotes,
      responseLog,
      enquiryQuestion,
      includePrivateNotesInExport,
      redactExport,
    ],
  );

  useEffect(() => {
    saveExplorerState(storageKey, {
      jurisdictionId,
      guidanceVersion: resolvedGuidance.selectedVersion?.version || '',
      activeStageId,
      observations,
      privateNotes,
      responseLog,
      completedChecklistIds,
      enquiryQuestion,
    });
  }, [
    storageKey,
    jurisdictionId,
    resolvedGuidance.selectedVersion?.version,
    activeStageId,
    observations,
    privateNotes,
    responseLog,
    completedChecklistIds,
    enquiryQuestion,
  ]);

  const handleJurisdictionChange = (nextId) => {
    setJurisdictionId(nextId);
    setGuidanceVersion('');
    const nextJurisdiction = JURISDICTIONS.find((j) => j.id === nextId);
    setAnnouncement(`Switched jurisdiction to ${nextJurisdiction?.shortName || nextId}.`);
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = TABS.length - 1;

    if (targetIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[targetIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetIndex]?.focus();
      setAnnouncement(`Opened ${targetTab.label}.`);
    }
  };

  const toggleChecklistItem = (id) => {
    setCompletedChecklistIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      setAnnouncement(`Checklist updated: ${next.length} of ${CHECKLIST_TEMPLATE.length} complete.`);
      return next;
    });
  };

  const handleAddObservation = (event) => {
    event.preventDefault();
    const result = createResidentObservation({
      jurisdictionId,
      wardLabel: obsWard,
      catchmentName: obsCatchment,
      observedDate: obsDate,
      publicLandmark: obsLandmark,
      summary: obsSummary,
    });
    if (!result.ok) {
      setObsFeedback({ error: result.error, warnings: [] });
      setAnnouncement(result.error);
      return;
    }
    setObservations((prev) => [result.observation, ...prev]);
    setObsWard('');
    setObsCatchment('');
    setObsLandmark('');
    setObsSummary('');
    setObsFeedback({ error: '', warnings: result.warnings });
    setAnnouncement(
      result.redacted
        ? 'Resident observation saved with sensitive details redacted.'
        : 'Resident observation saved separately from official data.',
    );
  };

  const handleAddPrivateNote = (event) => {
    event.preventDefault();
    const result = createPrivateNote({
      jurisdictionId,
      title: noteTitle,
      body: noteBody,
    });
    if (!result.ok) {
      setNoteFeedback({ error: result.error, warnings: [] });
      setAnnouncement(result.error);
      return;
    }
    setPrivateNotes((prev) => [result.note, ...prev]);
    setNoteTitle('');
    setNoteBody('');
    setNoteFeedback({ error: '', warnings: result.warnings });
    setAnnouncement(
      result.redacted
        ? 'Private note saved locally with sensitive details redacted.'
        : 'Private note saved locally.',
    );
  };

  const handleAddResponseEntry = (event) => {
    event.preventDefault();
    const result = createResponseLogEntry({
      direction: respDirection,
      date: respDate,
      channel: respChannel,
      referenceCode: respRef,
      summary: respSummary,
    });
    if (!result.ok) {
      setRespFeedback({ error: result.error, warnings: [] });
      setAnnouncement(result.error);
      return;
    }
    setResponseLog((prev) => [result.entry, ...prev]);
    setRespChannel('');
    setRespRef('');
    setRespSummary('');
    setRespFeedback({ error: '', warnings: result.warnings });
    setAnnouncement('Follow-up log entry added.');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFilterJurisdictionOnly(false);
    setStatusFilter('all');
    setStageFilter('all');
    setProvenanceFilter('all');
    setAnnouncement('All record filters cleared.');
  };

  const handleResetWorkspace = () => {
    clearExplorerState(storageKey);
    setObservations(initialObservations);
    setPrivateNotes(initialPrivateNotes);
    setResponseLog([]);
    setCompletedChecklistIds([]);
    setEnquiryQuestion('');
    setObsFeedback({ error: '', warnings: [] });
    setNoteFeedback({ error: '', warnings: [] });
    setRespFeedback({ error: '', warnings: [] });
    setAnnouncement('Workspace reset to illustrative sample state.');
  };

  const handleRetryLoad = () => {
    if (typeof onRetry === 'function') {
      onRetry();
    } else {
      setErrorMessage('');
      setLoadState('ready');
    }
    setAnnouncement('Retried loading catchment records.');
  };

  const handleCopySummary = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(exportMarkdown);
        setCopyStatus('Summary copied to clipboard.');
        setAnnouncement('Summary copied to clipboard.');
        return;
      }
      setCopyStatus('Clipboard unavailable — select and copy text from the preview box.');
    } catch {
      setCopyStatus('Could not copy automatically — select and copy text from the preview box.');
    }
  };

  const handleDownloadMarkdown = () => {
    try {
      const blob = new Blob([exportMarkdown], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `drainage-desilting-checklist-${jurisdictionId}.md`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setAnnouncement('Downloaded Markdown checklist summary.');
    } catch {
      setCopyStatus('Download unavailable in this browser context.');
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const progressPct = Math.round(
    (readiness.completedTotal / Math.max(1, readiness.totalChecklist)) * 100,
  );

  return (
    <main className="dcd-shell" aria-labelledby="dcd-page-title">
      <div className="dcd-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="dcd-hero">
        <p className="dcd-eyebrow">Civic Accountability &amp; Drainage Process Workspace</p>
        <h1 id="dcd-page-title">
          Public Drainage Catchment Maintenance Plan &amp; Ward-Level Desilting Accountability Explorer
        </h1>
        <p className="dcd-hero-lead">
          Understand public stormwater drainage maintenance stages, inspect jurisdiction-specific
          source provenance and versioned guidance, keep official data separate from resident
          observations and private notes, and prepare privacy-safe neutral enquiries.
        </p>
      </header>

      <section className="dcd-banners" aria-label="Important safety and verification notices">
        <div className="dcd-banner">{NON_DETERMINATION_NOTICE}</div>
        <div className="dcd-banner dcd-banner--warn">{PRIVACY_SAFETY_NOTICE}</div>
        <div className="dcd-banner dcd-banner--sample">{ILLUSTRATIVE_DATA_NOTICE}</div>
      </section>

      <section className="dcd-controls-bar" aria-label="Jurisdiction and guidance version controls">
        <div className="dcd-field">
          <label htmlFor="dcd-jurisdiction-select">Jurisdiction / Municipal Authority</label>
          <select
            id="dcd-jurisdiction-select"
            value={jurisdictionId}
            onChange={(e) => handleJurisdictionChange(e.target.value)}
          >
            {JURISDICTIONS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="dcd-field">
          <label htmlFor="dcd-version-select">Guidance Version</label>
          <select
            id="dcd-version-select"
            value={resolvedGuidance.selectedVersion?.version || ''}
            onChange={(e) => {
              setGuidanceVersion(e.target.value);
              setAnnouncement(`Selected guidance version ${e.target.value}.`);
            }}
          >
            {resolvedGuidance.versions.map((ver) => (
              <option key={ver.version} value={ver.version}>
                {ver.version} ({ver.status === 'current' ? 'Current' : 'Superseded'} — eff.{' '}
                {ver.effectiveDate})
              </option>
            ))}
          </select>
        </div>

        <div className="dcd-field">
          <span className="dcd-muted">{resolvedGuidance.jurisdiction.drainTerminology}</span>
          <Link className="dcd-link" to="/learn/ward-drain-register">Mumbai ward drain inspection and desilting register</Link>
        </div>
        <div className="dcd-btn-row">
          <span className="dcd-badge dcd-badge--official">
            {resolvedGuidance.jurisdiction.shortName}
          </span>
          <span className={provenanceBadgeClass(resolvedGuidance.provenance.status)}>
            {provenanceStatusLabel(resolvedGuidance.provenance.status)}
          </span>
          <button
            type="button"
            className="dcd-btn dcd-btn--secondary"
            onClick={handleResetWorkspace}
          >
            Reset Local Notes
          </button>
        </div>
      </section>

      {resolvedGuidance.isSupersededVersion && (
        <div className="dcd-banner dcd-banner--danger" role="alert">
          You are viewing a superseded guidance version ({resolvedGuidance.selectedVersion?.version}
          ). Switch to the current version before drafting enquiries or relying on published terms.
        </div>
      )}

      {sourceUnavailable && (
        <div
          className="dcd-state-box dcd-state-box--unavailable"
          role="alert"
          aria-live="assertive"
        >
          <h2>Official Source Temporarily Unavailable</h2>
          <p>
            The external official source could not be reached for live verification. Cached guidance
            may be stale; do not assume missing disclosures mean work was omitted or completed.
          </p>
          <p>
            Official portal reference:{' '}
            <SafeSourceLink
              url={resolvedGuidance.jurisdiction.sourceUrl}
              label={resolvedGuidance.jurisdiction.sourceTitle}
            />
          </p>
        </div>
      )}

      {loadState === 'loading' ? (
        <section className="dcd-state-box" role="status" aria-busy="true">
          <h2>Loading drainage catchment workspace…</h2>
          <p>Checking jurisdiction configuration and source provenance dates.</p>
        </section>
      ) : loadState === 'error' ? (
        <section className="dcd-state-box dcd-state-box--error" role="alert">
          <h2>Unable to load catchment records</h2>
          <p>{errorMessage || 'An unexpected error occurred while preparing the record view.'}</p>
          <button type="button" className="dcd-btn" onClick={handleRetryLoad}>
            Retry loading
          </button>
        </section>
      ) : (
        <>
          <div className="dcd-tablist" role="tablist" aria-label="Explorer workflow sections">
            {TABS.map((tab, index) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[index] = el;
                  }}
                  id={`dcd-tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`dcd-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  className="dcd-tab"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setAnnouncement(`Opened ${tab.label}.`);
                  }}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === 'overview' && (
            <section
              id="dcd-panel-overview"
              role="tabpanel"
              aria-labelledby="dcd-tab-overview"
              className="dcd-panel"
            >
              <div className="dcd-card">
                <h2>Source Provenance &amp; Active Jurisdiction Configuration</h2>
                <dl className="dcd-meta-grid">
                  <div className="dcd-meta-item">
                    <dt>Source Title</dt>
                    <dd>{resolvedGuidance.jurisdiction.sourceTitle}</dd>
                  </div>
                  <div className="dcd-meta-item">
                    <dt>Official URL</dt>
                    <dd>
                      <SafeSourceLink
                        url={resolvedGuidance.jurisdiction.sourceUrl}
                        label={resolvedGuidance.jurisdiction.sourceUrl}
                      />
                    </dd>
                  </div>
                  <div className="dcd-meta-item">
                    <dt>Jurisdiction</dt>
                    <dd>{resolvedGuidance.jurisdiction.jurisdictionLabel}</dd>
                  </div>
                  <div className="dcd-meta-item">
                    <dt>Effective / Publication Date</dt>
                    <dd>
                      {resolvedGuidance.selectedVersion?.effectiveDate ||
                        resolvedGuidance.jurisdiction.effectiveDate ||
                        'Missing'}
                    </dd>
                  </div>
                  <div className="dcd-meta-item">
                    <dt>Last-Verified Date</dt>
                    <dd>
                      {resolvedGuidance.selectedVersion?.lastVerifiedDate ||
                        resolvedGuidance.jurisdiction.lastVerifiedDate ||
                        'Missing'}
                    </dd>
                  </div>
                  <div className="dcd-meta-item">
                    <dt>Drain Terminology</dt>
                    <dd>{resolvedGuidance.jurisdiction.drainTerminology}</dd>
                  </div>
                </dl>
                <p className="dcd-muted">
                  <strong>Provenance check:</strong> {resolvedGuidance.provenance.summary}
                </p>
                {resolvedGuidance.selectedVersion && (
                  <p>
                    <strong>Version {resolvedGuidance.selectedVersion.version}:</strong>{' '}
                    {resolvedGuidance.selectedVersion.summary}{' '}
                    <span className="dcd-muted">
                      ({resolvedGuidance.selectedVersion.changeNote})
                    </span>
                  </p>
                )}
              </div>

              <div className="dcd-card">
                <div className="dcd-stage-header">
                  <h2>Workflow Stages &amp; Follow-Up Dependencies</h2>
                  <div className="dcd-btn-row">
                    <button
                      type="button"
                      className="dcd-btn dcd-btn--secondary"
                      onClick={() =>
                        setActiveStageId((prev) => transitionWorkflowStage(prev, 'prev'))
                      }
                      disabled={activeStageId === WORKFLOW_STAGES[0].id}
                    >
                      Previous Stage
                    </button>
                    <button
                      type="button"
                      className="dcd-btn"
                      onClick={() =>
                        setActiveStageId((prev) => transitionWorkflowStage(prev, 'next'))
                      }
                      disabled={activeStageId === WORKFLOW_STAGES[WORKFLOW_STAGES.length - 1].id}
                    >
                      Next Stage
                    </button>
                  </div>
                </div>
                <ol className="dcd-stage-list">
                  {readiness.stages.map((stage) => (
                    <li
                      key={stage.id}
                      className={`dcd-stage-item${stage.isActive ? ' dcd-stage-item--active' : ''}`}
                    >
                      <div className="dcd-stage-header">
                        <strong>
                          Stage {stage.order}: {stage.title}
                        </strong>
                        <div className="dcd-badges">
                          {stage.isActive && (
                            <span className="dcd-badge dcd-badge--official">Current step</span>
                          )}
                          <span
                            className={
                              stage.dependenciesMet
                                ? 'dcd-badge dcd-badge--verified'
                                : 'dcd-badge dcd-badge--stale'
                            }
                          >
                            {stage.dependenciesMet ? 'Dependencies met' : 'Prerequisite pending'}
                          </span>
                          <button
                            type="button"
                            className="dcd-btn dcd-btn--secondary"
                            onClick={() => {
                              setActiveStageId(stage.id);
                              setAnnouncement(`Focused workflow stage ${stage.order}: ${stage.title}.`);
                            }}
                          >
                            Focus
                          </button>
                        </div>
                      </div>
                      <p>{stage.summary}</p>
                      <p className="dcd-muted">
                        <strong>Responsible authority:</strong> {stage.decisionOwner} ·{' '}
                        <strong>Typical public record:</strong> {stage.typicalOutput} ·{' '}
                        <strong>Checklist:</strong> {stage.completedCount}/{stage.totalCount}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="dcd-grid-2">
                <div className="dcd-card">
                  <h2>Responsible Authorities ({resolvedGuidance.jurisdiction.shortName})</h2>
                  <ul>
                    {resolvedGuidance.jurisdiction.responsibleAuthorities.map((auth) => (
                      <li key={auth.role}>
                        <strong>{auth.role}:</strong> {auth.name}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="dcd-card">
                  <h2>Information Layer Separation</h2>
                  <div className="dcd-record-list">
                    {Object.values(RECORD_LAYERS).map((layer) => (
                      <div key={layer.id}>
                        <span
                          className={`dcd-badge dcd-badge--${
                            layer.id === 'private_note' ? 'private' : layer.id
                          }`}
                        >
                          {layer.label}
                        </span>
                        <p className="dcd-muted">{layer.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="dcd-card">
                <h2>Document Categories &amp; Evidentiary Limits</h2>
                <div className="dcd-grid-3">
                  {DOCUMENT_CATEGORIES.map((doc) => (
                    <article key={doc.id} className="dcd-stage-item">
                      <h3>{doc.title}</h3>
                      <p className="dcd-muted">
                        <strong>Examples:</strong> {doc.officialExamples}
                      </p>
                      <p>
                        <strong>Establishes:</strong> {doc.whatItEstablishes}
                      </p>
                      <p className="dcd-muted">
                        <strong>Limit:</strong> {doc.limitation}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'records' && (
            <section
              id="dcd-panel-records"
              role="tabpanel"
              aria-labelledby="dcd-tab-records"
              className="dcd-panel"
            >
              <div className="dcd-card">
                <h2>Search &amp; Filter Official Notices and Maintenance Plans</h2>
                <div className="dcd-controls-bar" role="search" aria-label="Filter official records">
                  <div className="dcd-field">
                    <label htmlFor="dcd-search-input">Search ward, catchment, drain, or source</label>
                    <input
                      id="dcd-search-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="e.g., nallah, corrigendum, rajakaluve, box drain"
                    />
                  </div>

                  <div className="dcd-field">
                    <label htmlFor="dcd-status-filter">Notice status</label>
                    <select
                      id="dcd-status-filter"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      {NOTICE_STATUS_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="dcd-field">
                    <label htmlFor="dcd-stage-filter">Workflow stage</label>
                    <select
                      id="dcd-stage-filter"
                      value={stageFilter}
                      onChange={(e) => setStageFilter(e.target.value)}
                    >
                      <option value="all">All stages</option>
                      {WORKFLOW_STAGES.map((stage) => (
                        <option key={stage.id} value={stage.id}>
                          Stage {stage.order}: {stage.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="dcd-field">
                    <label htmlFor="dcd-provenance-filter">Source provenance state</label>
                    <select
                      id="dcd-provenance-filter"
                      value={provenanceFilter}
                      onChange={(e) => setProvenanceFilter(e.target.value)}
                    >
                      {PROVENANCE_FILTER_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="dcd-btn-row" style={{ marginBottom: 14 }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={filterJurisdictionOnly}
                      onChange={(e) => setFilterJurisdictionOnly(e.target.checked)}
                    />{' '}
                    Only show selected jurisdiction ({resolvedGuidance.jurisdiction.shortName})
                  </label>
                  <button
                    type="button"
                    className="dcd-btn dcd-btn--secondary"
                    onClick={handleResetFilters}
                  >
                    Clear filters
                  </button>
                  <span className="dcd-muted" aria-live="polite">
                    Showing {filteredRecords.length} of {annotatedRecords.length} official records
                  </span>
                </div>

                {filteredRecords.length === 0 ? (
                  <div className="dcd-state-box">
                    <h3>No matching official records</h3>
                    <p>
                      No records matched your current search or filters. Clear filters to view all
                      available records, or check the official municipal portal directly.
                    </p>
                    <button
                      type="button"
                      className="dcd-btn dcd-btn--secondary"
                      onClick={handleResetFilters}
                    >
                      Reset search &amp; filters
                    </button>
                  </div>
                ) : (
                  <div className="dcd-record-list">
                    {filteredRecords.map((record) => (
                      <article
                        key={record.id}
                        className="dcd-record-card dcd-record-card--official"
                      >
                        <div className="dcd-badges">
                          <span className="dcd-badge dcd-badge--official">Official Data</span>
                          {record.isIllustrativeSample && (
                            <span className="dcd-badge dcd-badge--sample">
                              Illustrative Sample
                            </span>
                          )}
                          <span className={provenanceBadgeClass(record.provenance.status)}>
                            {provenanceStatusLabel(record.provenance.status)}
                          </span>
                          {record.provenance.flags.map((flag) => (
                            <span key={flag} className={provenanceBadgeClass(flag)}>
                              Flag: {flag}
                            </span>
                          ))}
                        </div>
                        <h3>{record.title}</h3>
                        <p>{record.summary}</p>
                        <dl className="dcd-meta-grid">
                          <div className="dcd-meta-item">
                            <dt>Ward / Catchment</dt>
                            <dd>
                              {record.wardLabel} — {record.catchmentName}
                            </dd>
                          </div>
                          <div className="dcd-meta-item">
                            <dt>Source Title</dt>
                            <dd>{record.sourceTitle || 'Missing'}</dd>
                          </div>
                          <div className="dcd-meta-item">
                            <dt>Source URL</dt>
                            <dd>
                              <SafeSourceLink url={record.sourceUrl} label={record.sourceUrl} />
                            </dd>
                          </div>
                          <div className="dcd-meta-item">
                            <dt>Jurisdiction</dt>
                            <dd>{record.jurisdiction || 'Missing'}</dd>
                          </div>
                          <div className="dcd-meta-item">
                            <dt>Published / Effective Date</dt>
                            <dd>{record.effectiveDate || record.publishedDate || 'Missing'}</dd>
                          </div>
                          <div className="dcd-meta-item">
                            <dt>Last-Verified Date</dt>
                            <dd>{record.lastVerifiedDate || 'Missing'}</dd>
                          </div>
                        </dl>
                        <p className="dcd-muted">
                          <strong>Reported state:</strong> {record.reportedValue} ·{' '}
                          <strong>Provenance check:</strong> {record.provenance.summary}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'observations' && (
            <section
              id="dcd-panel-observations"
              role="tabpanel"
              aria-labelledby="dcd-tab-observations"
              className="dcd-panel"
            >
              <div className="dcd-grid-2">
                <div className="dcd-card">
                  <div className="dcd-badges">
                    <span className="dcd-badge dcd-badge--observation">Resident Observation</span>
                  </div>
                  <h2>Log a Public-View Observation</h2>
                  <p className="dcd-muted">
                    Kept strictly separate from Official Data. Describe only neutral, factual
                    observations from a public location. Do not enter personal IDs, phone numbers,
                    passwords, OTPs, or unverified accusations.
                  </p>
                  <form onSubmit={handleAddObservation} className="dcd-panel">
                    <div className="dcd-field">
                      <label htmlFor="dcd-obs-ward">Ward / Zone label (required)</label>
                      <input
                        id="dcd-obs-ward"
                        value={obsWard}
                        onChange={(e) => setObsWard(e.target.value)}
                        placeholder="e.g., Ward 12 (public reference)"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-obs-catchment">Drain / Catchment segment</label>
                      <input
                        id="dcd-obs-catchment"
                        value={obsCatchment}
                        onChange={(e) => setObsCatchment(e.target.value)}
                        placeholder="e.g., Roadside storm drain near junction"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-obs-date">Observation date</label>
                      <input
                        id="dcd-obs-date"
                        type="date"
                        value={obsDate}
                        onChange={(e) => setObsDate(e.target.value)}
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-obs-landmark">Public landmark (no home address)</label>
                      <input
                        id="dcd-obs-landmark"
                        value={obsLandmark}
                        onChange={(e) => setObsLandmark(e.target.value)}
                        placeholder="e.g., Outside public bus stop grate"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-obs-summary">Neutral observation summary (required)</label>
                      <textarea
                        id="dcd-obs-summary"
                        value={obsSummary}
                        onChange={(e) => setObsSummary(e.target.value)}
                        placeholder="Describe visible silt, waterlogging, or debris neutrally from a safe public viewpoint."
                      />
                    </div>
                    {obsFeedback.error && (
                      <div className="dcd-banner dcd-banner--danger" role="alert">
                        {obsFeedback.error}
                      </div>
                    )}
                    {obsFeedback.warnings.map((warn) => (
                      <div key={warn} className="dcd-banner dcd-banner--warn" role="alert">
                        {warn}
                      </div>
                    ))}
                    <button type="submit" className="dcd-btn">
                      Save Resident Observation
                    </button>
                  </form>

                  <h3 style={{ marginTop: 18 }}>
                    Saved Observations ({observations.length}) — Unverified
                  </h3>
                  {observations.length === 0 ? (
                    <p className="dcd-muted">No resident observations recorded yet.</p>
                  ) : (
                    <div className="dcd-record-list">
                      {observations.map((obs) => (
                        <article
                          key={obs.id}
                          className="dcd-record-card dcd-record-card--observation"
                        >
                          <div className="dcd-badges">
                            <span className="dcd-badge dcd-badge--observation">
                              Unverified Observation
                            </span>
                            {obs.isIllustrativeSample && (
                              <span className="dcd-badge dcd-badge--sample">Sample</span>
                            )}
                          </div>
                          <strong>
                            {obs.wardLabel} — {obs.observedDate}
                          </strong>
                          <p className="dcd-muted">
                            {obs.catchmentName} · {obs.publicLandmark}
                          </p>
                          <p>{obs.summary}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>

                <div className="dcd-card">
                  <div className="dcd-badges">
                    <span className="dcd-badge dcd-badge--private">Private Note (Local-Only)</span>
                  </div>
                  <h2>Private Working Notes</h2>
                  <p className="dcd-muted">
                    Stored locally in your browser (or memory fallback). Excluded from default
                    exports. Still avoid storing passwords, OTPs, full IDs, or financial details.
                  </p>
                  <form onSubmit={handleAddPrivateNote} className="dcd-panel">
                    <div className="dcd-field">
                      <label htmlFor="dcd-note-title">Note title (required)</label>
                      <input
                        id="dcd-note-title"
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        placeholder="e.g., Check corrigendum date before Monday"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-note-body">Private note text (required)</label>
                      <textarea
                        id="dcd-note-body"
                        value={noteBody}
                        onChange={(e) => setNoteBody(e.target.value)}
                        placeholder="Personal reminders for verifying records or preparing questions."
                      />
                    </div>
                    {noteFeedback.error && (
                      <div className="dcd-banner dcd-banner--danger" role="alert">
                        {noteFeedback.error}
                      </div>
                    )}
                    {noteFeedback.warnings.map((warn) => (
                      <div key={warn} className="dcd-banner dcd-banner--warn" role="alert">
                        {warn}
                      </div>
                    ))}
                    <button type="submit" className="dcd-btn">
                      Save Private Note
                    </button>
                  </form>

                  <h3 style={{ marginTop: 18 }}>
                    Saved Private Notes ({privateNotes.length})
                  </h3>
                  {privateNotes.length === 0 ? (
                    <p className="dcd-muted">No private notes saved yet.</p>
                  ) : (
                    <div className="dcd-record-list">
                      {privateNotes.map((note) => (
                        <article key={note.id} className="dcd-record-card dcd-record-card--private">
                          <div className="dcd-badges">
                            <span className="dcd-badge dcd-badge--private">Private Note</span>
                            {note.isIllustrativeSample && (
                              <span className="dcd-badge dcd-badge--sample">Sample</span>
                            )}
                          </div>
                          <strong>{note.title}</strong>
                          <p>{note.body}</p>
                          <p className="dcd-muted">Updated: {note.updatedAt}</p>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'checklist' && (
            <section
              id="dcd-panel-checklist"
              role="tabpanel"
              aria-labelledby="dcd-tab-checklist"
              className="dcd-panel"
            >
              <div className="dcd-card">
                <h2>
                  Accountability &amp; Enquiry Readiness Checklist ({readiness.completedTotal}/
                  {readiness.totalChecklist})
                </h2>
                <div
                  className="dcd-progress"
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Checklist completion progress"
                >
                  <div className="dcd-progress-fill" style={{ width: `${progressPct}%` }} />
                </div>
                <p className="dcd-muted">
                  Required enquiry checks completed: {readiness.completedRequired}/
                  {readiness.requiredChecklist}.{' '}
                  {readiness.readyForEnquiry
                    ? 'Ready to draft a neutral, source-backed enquiry.'
                    : 'Complete required checks to avoid citing stale or unverified records.'}
                </p>
                <ul className="dcd-checklist">
                  {CHECKLIST_TEMPLATE.map((item) => {
                    const checked = completedChecklistIds.includes(item.id);
                    return (
                      <li key={item.id} className="dcd-checklist-item">
                        <input
                          id={`dcd-${item.id}`}
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleChecklistItem(item.id)}
                        />
                        <label htmlFor={`dcd-${item.id}`}>
                          <strong>[{item.category}]</strong> {item.label}{' '}
                          {item.requiredForEnquiry && (
                            <span className="dcd-muted">(Recommended before enquiry)</span>
                          )}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="dcd-grid-2">
                <div className="dcd-card">
                  <h2>Follow-Up Dependencies</h2>
                  <ul className="dcd-stage-list">
                    {readiness.dependencies.map((dep) => (
                      <li key={dep.id} className="dcd-stage-item">
                        <div className="dcd-stage-header">
                          <strong>{dep.title}</strong>
                          <span
                            className={
                              dep.met ? 'dcd-badge dcd-badge--verified' : 'dcd-badge dcd-badge--stale'
                            }
                          >
                            {dep.met ? 'Satisfied' : 'Pending'}
                          </span>
                        </div>
                        <p className="dcd-muted">
                          <strong>Prerequisite:</strong> {dep.prerequisite}
                        </p>
                        <p className="dcd-muted">
                          <strong>Why it matters:</strong> {dep.blocks}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="dcd-card">
                  <h2>Published Correction &amp; Escalation Path</h2>
                  <div className="dcd-badges">
                    <span
                      className={
                        resolvedGuidance.jurisdiction.correctionPath.published
                          ? 'dcd-badge dcd-badge--verified'
                          : 'dcd-badge dcd-badge--unavailable'
                      }
                    >
                      {resolvedGuidance.jurisdiction.correctionPath.published
                        ? 'Published portal path available'
                        : 'Path not verified for this scope'}
                    </span>
                  </div>
                  <p>{resolvedGuidance.jurisdiction.correctionPath.note}</p>
                  <p>
                    Reference:{' '}
                    <SafeSourceLink
                      url={resolvedGuidance.jurisdiction.correctionPath.portalUrl}
                      label={resolvedGuidance.jurisdiction.correctionPath.portalLabel}
                    />
                  </p>
                  <hr />
                  <h3>Track Enquiries &amp; Official Responses</h3>
                  <form onSubmit={handleAddResponseEntry} className="dcd-panel">
                    <div className="dcd-field">
                      <label htmlFor="dcd-resp-dir">Entry type</label>
                      <select
                        id="dcd-resp-dir"
                        value={respDirection}
                        onChange={(e) => setRespDirection(e.target.value)}
                      >
                        <option value="enquiry_sent">Enquiry sent (acknowledgement)</option>
                        <option value="official_response">Official written response</option>
                      </select>
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-resp-date">Date</label>
                      <input
                        id="dcd-resp-date"
                        type="date"
                        value={respDate}
                        onChange={(e) => setRespDate(e.target.value)}
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-resp-channel">Official channel</label>
                      <input
                        id="dcd-resp-channel"
                        value={respChannel}
                        onChange={(e) => setRespChannel(e.target.value)}
                        placeholder="e.g., Official municipal grievance portal"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-resp-ref">
                        Non-sensitive reference code (masked automatically)
                      </label>
                      <input
                        id="dcd-resp-ref"
                        value={respRef}
                        onChange={(e) => setRespRef(e.target.value)}
                        placeholder="e.g., GRV-2026-0412"
                      />
                    </div>
                    <div className="dcd-field">
                      <label htmlFor="dcd-resp-summary">Factual summary (required)</label>
                      <textarea
                        id="dcd-resp-summary"
                        value={respSummary}
                        onChange={(e) => setRespSummary(e.target.value)}
                        placeholder="Summarize what was asked or what the official reply stated."
                      />
                    </div>
                    {respFeedback.error && (
                      <div className="dcd-banner dcd-banner--danger" role="alert">
                        {respFeedback.error}
                      </div>
                    )}
                    {respFeedback.warnings.map((warn) => (
                      <div key={warn} className="dcd-banner dcd-banner--warn" role="alert">
                        {warn}
                      </div>
                    ))}
                    <button type="submit" className="dcd-btn">
                      Add Follow-Up Entry
                    </button>
                  </form>

                  {responseLog.length > 0 && (
                    <ul className="dcd-stage-list" style={{ marginTop: 14 }}>
                      {responseLog.map((entry) => (
                        <li key={entry.id} className="dcd-stage-item">
                          <strong>
                            {entry.direction === 'official_response'
                              ? 'Official Response'
                              : 'Enquiry Sent'}{' '}
                            ({entry.date})
                          </strong>
                          <p className="dcd-muted">
                            Channel: {entry.channel} · Ref: {entry.referenceCodeMasked}
                          </p>
                          <p>{entry.summary}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'export' && (
            <section
              id="dcd-panel-export"
              role="tabpanel"
              aria-labelledby="dcd-tab-export"
              className="dcd-panel"
            >
              <div className="dcd-card">
                <h2>Prepare Neutral Enquiry &amp; Printable / Exportable Checklist</h2>
                <div className="dcd-field">
                  <label htmlFor="dcd-enquiry-question">
                    Neutral factual question (never include passwords, OTPs, or full ID numbers)
                  </label>
                  <textarea
                    id="dcd-enquiry-question"
                    value={enquiryQuestion}
                    onChange={(e) => setEnquiryQuestion(e.target.value)}
                    placeholder="Example: Could the department share the latest published desilting schedule, any corrigendum, and the current official inspection status for the referenced ward segment?"
                  />
                </div>
                {enquiryFraming.hasAllegationFraming && (
                  <div className="dcd-banner dcd-banner--warn" role="alert">
                    {enquiryFraming.guidance}
                  </div>
                )}

                <div className="dcd-btn-row" style={{ margin: '12px 0' }}>
                  <label>
                    <input
                      type="checkbox"
                      checked={redactExport}
                      onChange={(e) => setRedactExport(e.target.checked)}
                    />{' '}
                    Redact sensitive identifiers by default (recommended)
                  </label>
                  <label>
                    <input
                      type="checkbox"
                      checked={includePrivateNotesInExport}
                      onChange={(e) => setIncludePrivateNotesInExport(e.target.checked)}
                    />{' '}
                    Include private local notes in export preview
                  </label>
                </div>

                <div className="dcd-field">
                  <label htmlFor="dcd-export-preview">Printable &amp; Exportable Summary Preview</label>
                  <textarea
                    id="dcd-export-preview"
                    aria-label="Exportable checklist summary preview"
                    readOnly
                    value={exportMarkdown}
                    style={{ minHeight: 280, fontFamily: 'monospace', fontSize: '0.85rem' }}
                  />
                </div>

                <div className="dcd-btn-row" style={{ marginTop: 12 }}>
                  <button type="button" className="dcd-btn" onClick={handleCopySummary}>
                    Copy Summary
                  </button>
                  <button
                    type="button"
                    className="dcd-btn dcd-btn--secondary"
                    onClick={handleDownloadMarkdown}
                  >
                    Download Markdown
                  </button>
                  <button
                    type="button"
                    className="dcd-btn dcd-btn--secondary"
                    onClick={handlePrint}
                  >
                    Print Checklist
                  </button>
                </div>
                {copyStatus && (
                  <p className="dcd-muted" style={{ marginTop: 8 }}>
                    {copyStatus}
                  </p>
                )}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
