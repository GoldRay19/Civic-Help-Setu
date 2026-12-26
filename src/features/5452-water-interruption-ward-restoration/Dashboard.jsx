import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CATALOG_REFERENCE_DATE,
  CATALOG_SCHEMA_VERSION,
  CORRECTION_CATEGORIES,
  CORRECTION_STATUSES,
  EVIDENCE_CLASSES,
  INTERRUPTION_TYPES,
  JURISDICTION_MAP,
  JURISDICTIONS,
  NON_REPLACEMENT_NOTICE,
  OBSERVATION_CONDITIONS,
  PRIVACY_WARNING,
  SAMPLE_INTERRUPTION_RECORDS,
  WORKFLOW_STAGE_MAP,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  addPrivateNote,
  addUserObservation,
  buildChecklistState,
  buildExportJson,
  buildExportText,
  createCorrectionReport,
  evaluateRecord,
  filterEvaluatedRecords,
  summarizeEvaluations,
  transitionCorrectionStatus,
  transitionNoticeStage,
} from './dashboardEngine.js';
import { maskReference, redactSensitiveText, validateOfficialGovernmentUrl } from './privacy.js';
import { clearDashboardState, loadDashboardState, saveDashboardState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'notices', label: '1. Notices & Sources' },
  { id: 'lanes', label: '2. Official vs Observations vs Notes' },
  { id: 'jurisdictions', label: '3. Jurisdictions & Terminology' },
  { id: 'checklist', label: '4. Checklist, Corrections & Export' },
];

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBadgeForDataHealth(health) {
  if (health === 'needs_source_verification') {
    return { cls: 'wird-badge wird-badge-conflict', label: 'Needs source verification' };
  }
  if (health === 'conflicting') {
    return { cls: 'wird-badge wird-badge-conflict', label: 'Conflicting data' };
  }
  if (health === 'stale') {
    return { cls: 'wird-badge wird-badge-stale', label: 'Stale source' };
  }
  return { cls: 'wird-badge wird-badge-official', label: 'Source metadata current' };
}

function getConditionLabel(conditionId) {
  return OBSERVATION_CONDITIONS.find((c) => c.id === conditionId)?.label || conditionId;
}

function getCorrectionCategoryLabel(categoryId) {
  return CORRECTION_CATEGORIES.find((c) => c.id === categoryId)?.label || categoryId;
}

export default function Dashboard({
  initialRecords = null,
  initialStatus = 'ready',
  initialError = '',
  referenceDate = CATALOG_REFERENCE_DATE,
  disablePersistence = false,
}) {
  const [savedState] = useState(() =>
    initialRecords || disablePersistence ? null : loadDashboardState('default').state,
  );

  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(initialError);

  const [records, setRecords] = useState(() => {
    if (Array.isArray(initialRecords)) return initialRecords;
    if (Array.isArray(savedState?.records) && savedState.records.length > 0) {
      return savedState.records;
    }
    return SAMPLE_INTERRUPTION_RECORDS;
  });

  const [selectedRecordId, setSelectedRecordId] = useState(
    () => savedState?.selectedRecordId || records[0]?.id || '',
  );
  const [selectedJurisdictionId, setSelectedJurisdictionId] = useState(
    () => savedState?.selectedJurisdictionId || JURISDICTIONS[1].id,
  );
  const [checkedIds, setCheckedIds] = useState(
    () => (Array.isArray(savedState?.checkedIds) ? savedState.checkedIds : []),
  );
  const [customTasks, setCustomTasks] = useState(
    () => (Array.isArray(savedState?.customTasks) ? savedState.customTasks : []),
  );
  const [correctionReports, setCorrectionReports] = useState(
    () => (Array.isArray(savedState?.correctionReports) ? savedState.correctionReports : []),
  );

  // UI & filter state
  const [activeTab, setActiveTab] = useState('notices');
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [revealFullRef, setRevealFullRef] = useState(false);
  const [includePrivateInExport, setIncludePrivateInExport] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [storageMessage, setStorageMessage] = useState('');

  // Stage transition form
  const [nextStageChoice, setNextStageChoice] = useState('');
  const [transitionReason, setTransitionReason] = useState('');
  const [transitionError, setTransitionError] = useState('');

  // Observation form (strictly separated unverified lane)
  const [obsArea, setObsArea] = useState('');
  const [obsCondition, setObsCondition] = useState('no_supply');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFlagCorrection, setObsFlagCorrection] = useState(false);
  const [obsError, setObsError] = useState('');

  // Private note form (strictly separated local-only lane)
  const [noteInput, setNoteInput] = useState('');
  const [noteError, setNoteError] = useState('');

  // Custom checklist item
  const [newTaskLabel, setNewTaskLabel] = useState('');
  const [newTaskError, setNewTaskError] = useState('');

  // Correction / reporting form
  const [corrCategory, setCorrCategory] = useState('stale_source_or_link');
  const [corrDate, setCorrDate] = useState(referenceDate);
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrError, setCorrError] = useState('');

  const tabRefs = useRef([]);

  const evaluatedRecords = useMemo(
    () => records.map((rec) => evaluateRecord(rec, { referenceDate })),
    [records, referenceDate],
  );

  const filteredEvaluations = useMemo(
    () =>
      filterEvaluatedRecords(evaluatedRecords, {
        query: searchQuery,
        jurisdictionId: jurisdictionFilter,
        stage: stageFilter,
        interruptionType: typeFilter,
        health: healthFilter,
      }),
    [evaluatedRecords, searchQuery, jurisdictionFilter, stageFilter, typeFilter, healthFilter],
  );

  const activeEvaluation = useMemo(() => {
    const inFiltered = filteredEvaluations.find((e) => e.record.id === selectedRecordId);
    if (inFiltered) return inFiltered;
    return filteredEvaluations[0] || evaluatedRecords.find((e) => e.record.id === selectedRecordId) || evaluatedRecords[0] || null;
  }, [filteredEvaluations, evaluatedRecords, selectedRecordId]);

  const kpi = useMemo(
    () => summarizeEvaluations(evaluatedRecords, correctionReports),
    [evaluatedRecords, correctionReports],
  );

  const checklist = useMemo(
    () => buildChecklistState(customTasks, checkedIds),
    [customTasks, checkedIds],
  );

  const activeJurisdiction = useMemo(
    () => JURISDICTION_MAP[selectedJurisdictionId] || JURISDICTIONS[0],
    [selectedJurisdictionId],
  );

  const resolvedNextStage = useMemo(() => {
    const options = activeEvaluation?.allowedNextStages || [];
    if (options.some((opt) => opt.id === nextStageChoice)) return nextStageChoice;
    return options[0]?.id || '';
  }, [activeEvaluation, nextStageChoice]);

  useEffect(() => {
    if (disablePersistence || initialRecords || status !== 'ready') return;
    const result = saveDashboardState('default', {
      records,
      selectedRecordId,
      selectedJurisdictionId,
      checkedIds,
      customTasks,
      correctionReports,
    });
    if (!result.ok && result.reason) {
      setStorageMessage(result.reason);
    }
  }, [
    disablePersistence,
    initialRecords,
    status,
    records,
    selectedRecordId,
    selectedJurisdictionId,
    checkedIds,
    customTasks,
    correctionReports,
  ]);

  function announce(msg) {
    setAnnouncement(msg);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    const targetTab = TABS[nextIndex];
    setActiveTab(targetTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function handleResetFilters() {
    setSearchQuery('');
    setJurisdictionFilter('all');
    setStageFilter('all');
    setTypeFilter('all');
    setHealthFilter('all');
    announce('All search and filter controls cleared.');
  }

  function handleRetryLoad() {
    setErrorMessage('');
    setStatus('ready');
    setRecords(Array.isArray(initialRecords) ? initialRecords : SAMPLE_INTERRUPTION_RECORDS);
    announce('Dashboard records reloaded.');
  }

  function handleStageTransition(event) {
    event.preventDefault();
    if (!activeEvaluation) return;
    setTransitionError('');

    const outcome = transitionNoticeStage(activeEvaluation.record, resolvedNextStage, {
      reason: transitionReason,
      sourceClass: activeEvaluation.record.evidenceClass || 'official_template',
    });

    if (!outcome.ok) {
      setTransitionError(outcome.error);
      announce(outcome.error);
      return;
    }

    setRecords((prev) => prev.map((r) => (r.id === outcome.record.id ? outcome.record : r)));
    setTransitionReason('');
    setNextStageChoice('');
    announce(`Stage updated to ${WORKFLOW_STAGE_MAP[outcome.record.stage]?.label || outcome.record.stage}.`);
  }

  function handleAddObservation(event) {
    event.preventDefault();
    if (!activeEvaluation) return;
    setObsError('');

    const outcome = addUserObservation(activeEvaluation.record, {
      areaLabel: obsArea,
      condition: obsCondition,
      summary: obsSummary,
      flaggedForCorrection: obsFlagCorrection,
    });

    if (!outcome.ok) {
      setObsError(outcome.error);
      announce(outcome.error);
      return;
    }

    setRecords((prev) => prev.map((r) => (r.id === outcome.record.id ? outcome.record : r)));
    setObsArea('');
    setObsSummary('');
    setObsFlagCorrection(false);
    announce('Unverified user observation added to the observation lane. Official status was not changed.');
  }

  function handleAddPrivateNote(event) {
    event.preventDefault();
    if (!activeEvaluation) return;
    setNoteError('');

    const outcome = addPrivateNote(activeEvaluation.record, noteInput);
    if (!outcome.ok) {
      setNoteError(outcome.error);
      announce(outcome.error);
      return;
    }

    setRecords((prev) => prev.map((r) => (r.id === outcome.record.id ? outcome.record : r)));
    setNoteInput('');
    announce('Private local note saved in browser only.');
  }

  function handleToggleCheck(itemId) {
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleAddCustomTask(event) {
    event.preventDefault();
    setNewTaskError('');
    const cleaned = redactSensitiveText(newTaskLabel.trim()).text;
    if (cleaned.length < 4) {
      setNewTaskError('Enter at least 4 characters for a follow-up checklist task.');
      return;
    }
    const task = {
      id: `custom-${Date.now()}`,
      category: 'Custom',
      label: cleaned,
      detail: 'User-added local follow-up task.',
    };
    setCustomTasks((prev) => [...prev, task]);
    setNewTaskLabel('');
    announce('Custom checklist task added.');
  }

  function handleCreateCorrection(event) {
    event.preventDefault();
    setCorrError('');

    const outcome = createCorrectionReport({
      recordId: activeEvaluation?.record.id || '',
      recordTitle: activeEvaluation?.record.title || '',
      category: corrCategory,
      summary: corrSummary,
      suggestedOfficialUrl: corrUrl,
      observedDate: corrDate,
    });

    if (!outcome.ok) {
      setCorrError(outcome.error);
      announce(outcome.error);
      return;
    }

    setCorrectionReports((prev) => [outcome.report, ...prev]);
    setCorrSummary('');
    setCorrUrl('');
    announce('Local correction draft created. Not yet submitted to any authority.');
  }

  function handleCorrectionStatusChange(reportId, nextStatus) {
    setCorrectionReports((prev) =>
      prev.map((report) => {
        if (report.id !== reportId) return report;
        const result = transitionCorrectionStatus(report, nextStatus);
        return result.ok ? result.report : report;
      }),
    );
    announce(`Correction draft status changed to ${CORRECTION_STATUSES[nextStatus]?.label || nextStatus}.`);
  }

  function handleDownloadText() {
    if (!activeEvaluation) return;
    const text = buildExportText({
      evaluation: activeEvaluation,
      checklist,
      correctionReports,
      includePrivateNotes: includePrivateInExport,
      revealFullRef: false,
    });
    triggerDownload(
      `water-interruption-summary-${activeEvaluation.record.id}.txt`,
      text,
      'text/plain;charset=utf-8',
    );
    announce('Redacted plain-text summary exported.');
  }

  function handleDownloadJson() {
    if (!activeEvaluation) return;
    const payload = buildExportJson({
      evaluation: activeEvaluation,
      checklist,
      correctionReports,
      includePrivateNotes: includePrivateInExport,
    });
    triggerDownload(
      `water-interruption-summary-${activeEvaluation.record.id}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    announce('Redacted JSON summary exported.');
  }

  function handleResetWorkspace() {
    clearDashboardState('default');
    setRecords(SAMPLE_INTERRUPTION_RECORDS);
    setSelectedRecordId(SAMPLE_INTERRUPTION_RECORDS[0]?.id || '');
    setCheckedIds([]);
    setCustomTasks([]);
    setCorrectionReports([]);
    setRevealFullRef(false);
    setIncludePrivateInExport(false);
    handleResetFilters();
    setStorageMessage('Local workspace reset to illustrative sample templates.');
    announce('Workspace reset complete.');
  }

  return (
    <main className="wird-page" id="water-interruption-dashboard">
      <div className="wird-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="wird-hero">
        <span className="wird-kicker">
          Public Water Supply · Accountability &amp; Follow-Up · Catalog v{CATALOG_SCHEMA_VERSION}
        </span>
        <h1>Public Water Supply Interruption Notice &amp; Ward Restoration Accountability Dashboard</h1>
        <p className="wird-subtitle">
          Locate official water authority disclosures, understand jurisdiction-specific interruption terminology,
          flag stale or conflicting records, and organize ward restoration follow-up checklists without replacing
          the responsible water authority.
        </p>

        <div className="wird-banner" role="note">
          <strong>Public-interest scope:</strong> {NON_REPLACEMENT_NOTICE}
        </div>
        <div className="wird-banner wird-banner-warn" role="note">
          <strong>Privacy guard:</strong> {PRIVACY_WARNING}
        </div>

        <div className="wird-kpi-grid" aria-label="Dashboard summary counts">
          <div className="wird-kpi">
            <span className="wird-kpi-label">Tracked records</span>
            <span className="wird-kpi-value">{kpi.totalRecords}</span>
          </div>
          <div className={`wird-kpi ${kpi.staleCount > 0 ? 'wird-kpi-warn' : ''}`}>
            <span className="wird-kpi-label">Stale sources flagged</span>
            <span className="wird-kpi-value">{kpi.staleCount}</span>
          </div>
          <div className={`wird-kpi ${kpi.conflictCount > 0 ? 'wird-kpi-danger' : ''}`}>
            <span className="wird-kpi-label">Conflicts flagged</span>
            <span className="wird-kpi-value">{kpi.conflictCount}</span>
          </div>
          <div className="wird-kpi">
            <span className="wird-kpi-label">Unverified observations</span>
            <span className="wird-kpi-value">{kpi.observationCount}</span>
          </div>
          <div className="wird-kpi">
            <span className="wird-kpi-label">Private local notes</span>
            <span className="wird-kpi-value">{kpi.privateNoteCount}</span>
          </div>
          <div className="wird-kpi">
            <span className="wird-kpi-label">Correction drafts</span>
            <span className="wird-kpi-value">{kpi.draftCorrectionsCount}</span>
          </div>
        </div>
      </header>

      {status === 'loading' ? (
        <section className="wird-loading-state" role="status" aria-busy="true">
          <h2>Loading water interruption notices…</h2>
          <p className="wird-muted">Validating official source provenance and checking for stale or conflicting records.</p>
        </section>
      ) : null}

      {status === 'error' ? (
        <section className="wird-error-state" role="alert">
          <h2>Unable to load interruption records</h2>
          <p>{errorMessage || 'An unexpected data error occurred while loading local records.'}</p>
          <div className="wird-actions" style={{ justifyContent: 'center' }}>
            <button type="button" className="wird-btn" onClick={handleRetryLoad}>
              Retry loading sample workspace
            </button>
          </div>
        </section>
      ) : null}

      {status === 'ready' ? (
        <>
          <div className="wird-tablist wird-no-print" role="tablist" aria-label="Dashboard sections">
            {TABS.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`wird-tab-${tab.id}`}
                type="button"
                role="tab"
                className="wird-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`wird-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'notices' ? (
            <section
              id="wird-panel-notices"
              role="tabpanel"
              aria-labelledby="wird-tab-notices"
            >
              <div className="wird-card wird-no-print">
                <h2>Search &amp; filter notices</h2>
                <div className="wird-filter-grid">
                  <div className="wird-field">
                    <label htmlFor="wird-search">Search notices, wards, authorities, sources</label>
                    <input
                      id="wird-search"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="e.g. DJB, flushing, valve, ward"
                    />
                  </div>
                  <div className="wird-field">
                    <label htmlFor="wird-filter-jurisdiction">Jurisdiction</label>
                    <select
                      id="wird-filter-jurisdiction"
                      value={jurisdictionFilter}
                      onChange={(e) => setJurisdictionFilter(e.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {JURISDICTIONS.map((j) => (
                        <option key={j.id} value={j.id}>{j.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="wird-field">
                    <label htmlFor="wird-filter-stage">Restoration stage</label>
                    <select
                      id="wird-filter-stage"
                      value={stageFilter}
                      onChange={(e) => setStageFilter(e.target.value)}
                    >
                      <option value="all">All stages</option>
                      {WORKFLOW_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>{st.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="wird-field">
                    <label htmlFor="wird-filter-type">Interruption type</label>
                    <select
                      id="wird-filter-type"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                    >
                      <option value="all">All types</option>
                      {INTERRUPTION_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="wird-field">
                    <label htmlFor="wird-filter-health">Source &amp; evidence health</label>
                    <select
                      id="wird-filter-health"
                      value={healthFilter}
                      onChange={(e) => setHealthFilter(e.target.value)}
                    >
                      <option value="all">All records</option>
                      <option value="verified">Official verified metadata</option>
                      <option value="stale">Stale sources (&gt;90 days)</option>
                      <option value="conflicting">Conflicting data</option>
                      <option value="has_observations">Has unverified observations</option>
                    </select>
                  </div>
                </div>
                <div className="wird-filter-meta">
                  <span aria-live="polite">
                    Showing <strong>{filteredEvaluations.length}</strong> of <strong>{evaluatedRecords.length}</strong> records
                  </span>
                  <button type="button" className="wird-btn wird-btn-secondary" onClick={handleResetFilters}>
                    Reset filters
                  </button>
                </div>
              </div>

              {filteredEvaluations.length === 0 ? (
                <div className="wird-empty-state" role="status">
                  <h2>No interruption notices match your filters</h2>
                  <p className="wird-muted">
                    Try clearing one or more filters or searching by authority name, ward, or restoration stage.
                  </p>
                  <button type="button" className="wird-btn" onClick={handleResetFilters}>
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="wird-split">
                  <aside className="wird-card" aria-label="Filtered interruption records">
                    <h2>Notice records</h2>
                    <ul className="wird-record-list">
                      {filteredEvaluations.map((ev) => {
                        const healthBadge = getBadgeForDataHealth(ev.dataHealth);
                        const isSelected = activeEvaluation?.record.id === ev.record.id;
                        return (
                          <li key={ev.record.id}>
                            <button
                              type="button"
                              className="wird-record-btn"
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedRecordId(ev.record.id);
                                setTransitionError('');
                                announce(`Selected ${ev.record.title}.`);
                              }}
                            >
                              <span className="wird-record-title">{ev.record.title}</span>
                              <span className="wird-record-sub">
                                {ev.jurisdiction?.name || ev.record.jurisdictionId} · {ev.record.wardOrZone}
                              </span>
                              <span className="wird-record-sub">
                                Stage: {ev.stageMeta?.label || ev.record.stage} · v{ev.record.recordVersion || 1}
                              </span>
                              <div className="wird-badges">
                                <span className={healthBadge.cls}>{healthBadge.label}</span>
                                {ev.record.isIllustrative ? (
                                  <span className="wird-badge wird-badge-template">Template sample</span>
                                ) : null}
                                {ev.observationCount > 0 ? (
                                  <span className="wird-badge wird-badge-observation">
                                    {ev.observationCount} unverified obs
                                  </span>
                                ) : null}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </aside>

                  {activeEvaluation ? (
                    <article className="wird-card" aria-label="Selected interruption notice details">
                      <div className="wird-badges" style={{ marginBottom: '0.45rem' }}>
                        <span className={getBadgeForDataHealth(activeEvaluation.dataHealth).cls}>
                          {getBadgeForDataHealth(activeEvaluation.dataHealth).label}
                        </span>
                        <span className="wird-badge wird-badge-template">
                          {EVIDENCE_CLASSES[activeEvaluation.record.evidenceClass]?.shortLabel || 'Record'}
                        </span>
                        {activeEvaluation.record.isIllustrative ? (
                          <span className="wird-badge wird-badge-template">Illustrative template — verify locally</span>
                        ) : null}
                      </div>

                      <h2>{activeEvaluation.record.title}</h2>

                      <dl className="wird-meta-grid">
                        <div>
                          <dt>Reference code</dt>
                          <dd>
                            {revealFullRef
                              ? activeEvaluation.record.referenceCode
                              : maskReference(activeEvaluation.record.referenceCode)}
                          </dd>
                        </div>
                        <div>
                          <dt>Jurisdiction</dt>
                          <dd>{activeEvaluation.jurisdiction?.name || activeEvaluation.record.jurisdictionId}</dd>
                        </div>
                        <div>
                          <dt>Responsible authority</dt>
                          <dd>{activeEvaluation.record.authorityOwner}</dd>
                        </div>
                        <div>
                          <dt>Ward / service zone</dt>
                          <dd>{activeEvaluation.record.wardOrZone}</dd>
                        </div>
                        <div>
                          <dt>Current stage</dt>
                          <dd>
                            {activeEvaluation.stageMeta?.label || activeEvaluation.record.stage} (v{activeEvaluation.record.recordVersion || 1})
                          </dd>
                        </div>
                        <div>
                          <dt>Schedule window note</dt>
                          <dd>{activeEvaluation.record.announcedWindow}</dd>
                        </div>
                      </dl>

                      <label className="wird-inline-checkbox wird-no-print">
                        <input
                          type="checkbox"
                          checked={revealFullRef}
                          onChange={(e) => setRevealFullRef(e.target.checked)}
                        />
                        Show full sample reference identifier on screen (exports remain masked)
                      </label>

                      {activeEvaluation.conflicts.length > 0 ? (
                        <div className="wird-banner wird-banner-danger" role="alert">
                          <strong>Conflicts &amp; discrepancies flagged:</strong>
                          <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.25rem' }}>
                            {activeEvaluation.conflicts.map((conflict) => (
                              <li key={conflict.id}>{conflict.message}</li>
                            ))}
                          </ul>
                        </div>
                      ) : null}

                      <h3>Official source provenance</h3>
                      {activeEvaluation.sourceChecks.map(({ source, validation }) => {
                        const urlValid = validateOfficialGovernmentUrl(source.url).valid;
                        const cardClass = [
                          'wird-source-card',
                          !validation.valid ? 'is-invalid' : validation.stale ? 'is-stale' : '',
                        ]
                          .filter(Boolean)
                          .join(' ');
                        return (
                          <div key={source.id || source.title} className={cardClass}>
                            <strong>{source.title}</strong>
                            <p style={{ margin: '0.25rem 0' }}>
                              Official URL:{' '}
                              {urlValid ? (
                                <a href={validation.normalizedUrl} target="_blank" rel="noopener noreferrer">
                                  {source.url}
                                </a>
                              ) : (
                                <span>{source.url || 'Missing URL'} (blocked: non-official or unsafe link)</span>
                              )}
                            </p>
                            <p className="wird-muted" style={{ margin: '0.2rem 0' }}>
                              Jurisdiction: {JURISDICTION_MAP[source.jurisdictionId]?.name || source.jurisdictionId || 'Missing'} ·{' '}
                              Effective/published: {source.effectiveDate || 'Missing'} ·{' '}
                              Last verified: {source.lastVerifiedDate || 'Missing'}
                              {validation.ageDays !== null ? ` (${validation.ageDays} days ago)` : ''}
                            </p>
                            {validation.errors.map((err) => (
                              <p key={err} style={{ margin: '0.25rem 0', color: '#991b1b', fontWeight: 600 }}>
                                Validation error: {err}
                              </p>
                            ))}
                            {validation.warnings.map((warn) => (
                              <p key={warn} style={{ margin: '0.25rem 0', color: '#92400e', fontWeight: 600 }}>
                                Warning: {warn}
                              </p>
                            ))}
                          </div>
                        );
                      })}

                      <h3>Dependencies ({activeEvaluation.pendingDependencies} open)</h3>
                      <ul className="wird-list">
                        {(activeEvaluation.record.dependencies || []).map((dep) => (
                          <li key={dep.id} className="wird-list-item">
                            <strong>{dep.label}</strong> — <span className="wird-badge wird-badge-template">{dep.status}</span>
                            <div className="wird-muted">Owner: {dep.owner} · {dep.note}</div>
                          </li>
                        ))}
                      </ul>

                      <h3>Follow-up milestones ({activeEvaluation.openMilestones} open)</h3>
                      <ul className="wird-list">
                        {(activeEvaluation.record.milestones || []).map((ms) => (
                          <li key={ms.id} className="wird-list-item">
                            <strong>{ms.label}</strong> — <span className="wird-badge wird-badge-template">{ms.status}</span>
                            <div className="wird-muted">Owner: {ms.owner} · {ms.targetNote}</div>
                          </li>
                        ))}
                      </ul>

                      <h3>Update tracked restoration stage</h3>
                      <p className="wird-muted">
                        Only valid workflow transitions are permitted. Unverified user observations and private notes
                        never change the official stage automatically.
                      </p>
                      <form onSubmit={handleStageTransition} className="wird-no-print" noValidate>
                        <div className="wird-filter-grid">
                          <div className="wird-field">
                            <label htmlFor="wird-next-stage">Next permitted stage</label>
                            <select
                              id="wird-next-stage"
                              value={resolvedNextStage}
                              onChange={(e) => setNextStageChoice(e.target.value)}
                              aria-invalid={Boolean(transitionError)}
                            >
                              {activeEvaluation.allowedNextStages.map((st) => (
                                <option key={st.id} value={st.id}>{st.label}</option>
                              ))}
                            </select>
                          </div>
                          <div className="wird-field">
                            <label htmlFor="wird-transition-reason">Transition note / official basis</label>
                            <input
                              id="wird-transition-reason"
                              type="text"
                              value={transitionReason}
                              onChange={(e) => setTransitionReason(e.target.value)}
                              placeholder="e.g. Verified updated bulletin dated..."
                              aria-describedby={transitionError ? 'wird-transition-err' : undefined}
                            />
                          </div>
                        </div>
                        {transitionError ? (
                          <p id="wird-transition-err" className="wird-banner wird-banner-danger" role="alert">
                            {transitionError}
                          </p>
                        ) : null}
                        <div className="wird-actions">
                          <button type="submit" className="wird-btn">Record stage transition</button>
                        </div>
                      </form>

                      <h3>Status history &amp; version trail</h3>
                      <ol className="wird-timeline">
                        {(activeEvaluation.record.statusHistory || []).map((entry) => (
                          <li key={entry.id} className="wird-timeline-item">
                            <strong>
                              {entry.fromStage ? `${WORKFLOW_STAGE_MAP[entry.fromStage]?.label || entry.fromStage} → ` : ''}
                              {WORKFLOW_STAGE_MAP[entry.toStage]?.label || entry.toStage}
                            </strong>{' '}
                            <span className="wird-muted">(v{entry.version} · {entry.sourceClass})</span>
                            <div className="wird-muted">{entry.timestamp} — {entry.reason}</div>
                          </li>
                        ))}
                      </ol>
                    </article>
                  ) : null}
                </div>
              )}
            </section>
          ) : null}

          {activeTab === 'lanes' && activeEvaluation ? (
            <section
              id="wird-panel-lanes"
              role="tabpanel"
              aria-labelledby="wird-tab-lanes"
            >
              <div className="wird-card">
                <h2>Strict separation of evidence lanes</h2>
                <p className="wird-muted">
                  Selected record: <strong>{activeEvaluation.record.title}</strong>. Verified official sources,
                  unverified resident observations, and private browser-only notes are stored and displayed separately.
                </p>
              </div>

              <div className="wird-lanes">
                <section className="wird-lane wird-lane-official" aria-label="Verified official information lane">
                  <span className="wird-badge wird-badge-official">Lane 1 · Official / Template</span>
                  <h3>Official source information</h3>
                  <p className="wird-muted">
                    Current stage: <strong>{activeEvaluation.stageMeta?.label}</strong> (v{activeEvaluation.record.recordVersion || 1})
                  </p>
                  <ul className="wird-list">
                    {activeEvaluation.sourceChecks.map(({ source, validation }) => (
                      <li key={source.id || source.title} className="wird-list-item">
                        <strong>{source.title}</strong>
                        <div className="wird-muted">
                          Effective: {source.effectiveDate} · Verified: {source.lastVerifiedDate}
                          {validation.stale ? ' · STALE' : ''}
                        </div>
                        <div className="wird-muted">Reported stage: {WORKFLOW_STAGE_MAP[source.reportedStage]?.label || source.reportedStage || 'Not specified'}</div>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="wird-lane wird-lane-observation" aria-label="User-submitted observations lane">
                  <span className="wird-badge wird-badge-observation">Lane 2 · Unverified observation</span>
                  <h3>User-submitted observations</h3>
                  <p className="wird-muted">
                    Not official findings. Adding an observation never modifies Lane 1 official status.
                  </p>
                  {(activeEvaluation.record.observations || []).length === 0 ? (
                    <p className="wird-muted">No unverified observations recorded yet.</p>
                  ) : (
                    <ul className="wird-list">
                      {activeEvaluation.record.observations.map((obs) => (
                        <li key={obs.id} className="wird-list-item">
                          <strong>{getConditionLabel(obs.condition)}</strong>
                          <div className="wird-muted">{obs.areaLabel} · {obs.createdAt}</div>
                          <p style={{ margin: '0.35rem 0 0' }}>{obs.summary}</p>
                          {obs.flaggedForCorrection ? (
                            <span className="wird-badge wird-badge-conflict" style={{ marginTop: '0.35rem' }}>
                              Flagged for correction review
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleAddObservation} style={{ marginTop: '1rem' }} className="wird-no-print" noValidate>
                    <div className="wird-field">
                      <label htmlFor="wird-obs-area">Anonymized locality / cluster</label>
                      <input
                        id="wird-obs-area"
                        type="text"
                        value={obsArea}
                        onChange={(e) => setObsArea(e.target.value)}
                        placeholder="e.g. Tail-end street cluster (no door numbers)"
                      />
                    </div>
                    <div className="wird-field" style={{ marginTop: '0.55rem' }}>
                      <label htmlFor="wird-obs-condition">Observed condition</label>
                      <select
                        id="wird-obs-condition"
                        value={obsCondition}
                        onChange={(e) => setObsCondition(e.target.value)}
                      >
                        {OBSERVATION_CONDITIONS.map((c) => (
                          <option key={c.id} value={c.id}>{c.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="wird-field" style={{ marginTop: '0.55rem' }}>
                      <label htmlFor="wird-obs-summary">Observation summary (no PII / OTPs / IDs)</label>
                      <textarea
                        id="wird-obs-summary"
                        value={obsSummary}
                        onChange={(e) => setObsSummary(e.target.value)}
                        aria-invalid={Boolean(obsError)}
                        aria-describedby={obsError ? 'wird-obs-err' : undefined}
                        placeholder="Describe supply timing or pressure observation neutrally..."
                      />
                    </div>
                    <label className="wird-inline-checkbox" style={{ marginTop: '0.4rem' }}>
                      <input
                        type="checkbox"
                        checked={obsFlagCorrection}
                        onChange={(e) => setObsFlagCorrection(e.target.checked)}
                      />
                      Flag this observation as contradicting official notice
                    </label>
                    {obsError ? (
                      <p id="wird-obs-err" className="wird-banner wird-banner-danger" role="alert">
                        {obsError}
                      </p>
                    ) : null}
                    <div className="wird-actions">
                      <button type="submit" className="wird-btn">Add unverified observation</button>
                    </div>
                  </form>
                </section>

                <section className="wird-lane wird-lane-private" aria-label="Private local notes lane">
                  <span className="wird-badge wird-badge-private">Lane 3 · Private local note</span>
                  <h3>Private notes (browser only)</h3>
                  <p className="wird-muted">
                    Stored only on this device. Excluded from exports unless you opt in.
                  </p>
                  {(activeEvaluation.record.privateNotes || []).length === 0 ? (
                    <p className="wird-muted">No private notes saved yet.</p>
                  ) : (
                    <ul className="wird-list">
                      {activeEvaluation.record.privateNotes.map((note) => (
                        <li key={note.id} className="wird-list-item">
                          <div className="wird-muted">{note.createdAt}</div>
                          <p style={{ margin: '0.3rem 0 0' }}>{note.text}</p>
                        </li>
                      ))}
                    </ul>
                  )}

                  <form onSubmit={handleAddPrivateNote} style={{ marginTop: '1rem' }} className="wird-no-print" noValidate>
                    <div className="wird-field">
                      <label htmlFor="wird-private-note">New private note</label>
                      <textarea
                        id="wird-private-note"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        aria-invalid={Boolean(noteError)}
                        aria-describedby={noteError ? 'wird-note-err' : undefined}
                        placeholder="Personal follow-up reminder (no credentials or ID numbers)..."
                      />
                    </div>
                    {noteError ? (
                      <p id="wird-note-err" className="wird-banner wird-banner-danger" role="alert">
                        {noteError}
                      </p>
                    ) : null}
                    <div className="wird-actions">
                      <button type="submit" className="wird-btn">Save private note</button>
                    </div>
                  </form>
                </section>
              </div>
            </section>
          ) : null}

          {activeTab === 'jurisdictions' ? (
            <section
              id="wird-panel-jurisdictions"
              role="tabpanel"
              aria-labelledby="wird-tab-jurisdictions"
            >
              <div className="wird-card">
                <h2>Jurisdiction-specific rules &amp; versioned disclosures</h2>
                <p className="wird-muted">
                  Water supply terminology, notice structures, and authority ownership differ across jurisdictions.
                  Select a jurisdiction to review its official reference URLs, catalog version, and status glossary.
                </p>

                <div className="wird-field" style={{ maxWidth: 420, marginTop: '0.75rem' }}>
                  <label htmlFor="wird-jurisdiction-select">Choose jurisdiction</label>
                  <select
                    id="wird-jurisdiction-select"
                    value={selectedJurisdictionId}
                    onChange={(e) => setSelectedJurisdictionId(e.target.value)}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>{j.name} — {j.authorityName}</option>
                    ))}
                  </select>
                </div>

                <dl className="wird-meta-grid">
                  <div>
                    <dt>Authority</dt>
                    <dd>{activeJurisdiction.authorityName}</dd>
                  </div>
                  <div>
                    <dt>Authority level</dt>
                    <dd>{activeJurisdiction.authorityLevel}</dd>
                  </div>
                  <div>
                    <dt>Catalog version</dt>
                    <dd>v{activeJurisdiction.catalogVersion}</dd>
                  </div>
                  <div>
                    <dt>Effective date</dt>
                    <dd>{activeJurisdiction.effectiveDate}</dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{activeJurisdiction.lastVerifiedDate}</dd>
                  </div>
                  <div>
                    <dt>Fees / deadlines / contacts</dt>
                    <dd>Verify directly on official portal (never fabricated here)</dd>
                  </div>
                </dl>

                <div className="wird-banner" role="note">{activeJurisdiction.ruleNote}</div>

                <h3>Verified official portals</h3>
                <ul className="wird-list">
                  <li className="wird-list-item">
                    <strong>{activeJurisdiction.sourceTitle}:</strong>{' '}
                    <a href={activeJurisdiction.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {activeJurisdiction.sourceUrl}
                    </a>
                  </li>
                  <li className="wird-list-item">
                    <strong>Public service / area portal:</strong>{' '}
                    <a href={activeJurisdiction.portalUrl} target="_blank" rel="noopener noreferrer">
                      {activeJurisdiction.portalUrl}
                    </a>
                  </li>
                  <li className="wird-list-item">
                    <strong>Official grievance channel:</strong>{' '}
                    <a href={activeJurisdiction.grievanceUrl} target="_blank" rel="noopener noreferrer">
                      {activeJurisdiction.grievanceUrl}
                    </a>
                  </li>
                </ul>

                <h3>Local status terminology glossary</h3>
                <ul className="wird-list">
                  {activeJurisdiction.terminology.map((entry) => (
                    <li key={entry.term} className="wird-list-item">
                      <strong>{entry.term}</strong>
                      <div className="wird-muted">{entry.meaning}</div>
                    </li>
                  ))}
                </ul>

                <h3>Catalog version history</h3>
                <ul className="wird-list">
                  {activeJurisdiction.versionHistory.map((ver) => (
                    <li key={ver.version} className="wird-list-item">
                      <strong>v{ver.version}</strong> · {ver.date} — {ver.note}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}

          {activeTab === 'checklist' ? (
            <section
              id="wird-panel-checklist"
              role="tabpanel"
              aria-labelledby="wird-tab-checklist"
            >
              <div className="wird-card">
                <h2>Printable &amp; exportable accountability checklist</h2>
                <p className="wird-muted">
                  Progress: <strong>{checklist.completed}/{checklist.total} ({checklist.percent}%)</strong>
                </p>
                <div className="wird-progress-bar" role="progressbar" aria-valuenow={checklist.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist completion">
                  <div className="wird-progress-fill" style={{ width: `${checklist.percent}%` }} />
                </div>

                <ul className="wird-list">
                  {checklist.items.map((item) => (
                    <li key={item.id}>
                      <label className={`wird-check-item ${item.checked ? 'is-done' : ''}`}>
                        <input
                          type="checkbox"
                          checked={item.checked}
                          onChange={() => handleToggleCheck(item.id)}
                        />
                        <span>
                          <strong>{item.label}</strong>
                          <small>{item.category} · {item.detail}</small>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleAddCustomTask} style={{ marginTop: '0.9rem' }} className="wird-no-print" noValidate>
                  <div className="wird-filter-grid">
                    <div className="wird-field">
                      <label htmlFor="wird-custom-task">Add custom local follow-up item</label>
                      <input
                        id="wird-custom-task"
                        type="text"
                        value={newTaskLabel}
                        onChange={(e) => setNewTaskLabel(e.target.value)}
                        placeholder="e.g. Re-check evening booster pressure notice"
                        aria-invalid={Boolean(newTaskError)}
                      />
                    </div>
                  </div>
                  {newTaskError ? (
                    <p className="wird-banner wird-banner-danger" role="alert">{newTaskError}</p>
                  ) : null}
                  <div className="wird-actions">
                    <button type="submit" className="wird-btn wird-btn-secondary">Add checklist task</button>
                  </div>
                </form>

                <div className="wird-no-print" style={{ marginTop: '1rem' }}>
                  <label className="wird-inline-checkbox">
                    <input
                      type="checkbox"
                      checked={includePrivateInExport}
                      onChange={(e) => setIncludePrivateInExport(e.target.checked)}
                    />
                    Include private local notes in exported files (off by default)
                  </label>
                  <div className="wird-actions">
                    <button type="button" className="wird-btn" onClick={handleDownloadText}>
                      Export redacted .txt summary
                    </button>
                    <button type="button" className="wird-btn wird-btn-secondary" onClick={handleDownloadJson}>
                      Export redacted .json
                    </button>
                    <button type="button" className="wird-btn wird-btn-secondary" onClick={() => window.print()}>
                      Print checklist
                    </button>
                    <button type="button" className="wird-btn wird-btn-danger" onClick={handleResetWorkspace}>
                      Reset local workspace
                    </button>
                  </div>
                </div>
              </div>

              <div className="wird-card">
                <h2>Correction &amp; discrepancy reporting flow</h2>
                <p className="wird-muted">
                  Flag stale links, missing dates, conflicting official bulletins, or unverified restoration claims.
                  Reports are saved here as <strong>local drafts only</strong> — submit through the responsible authority&apos;s
                  official grievance portal when ready.
                </p>

                <form onSubmit={handleCreateCorrection} className="wird-no-print" noValidate>
                  <div className="wird-filter-grid">
                    <div className="wird-field">
                      <label htmlFor="wird-corr-category">Correction category</label>
                      <select
                        id="wird-corr-category"
                        value={corrCategory}
                        onChange={(e) => setCorrCategory(e.target.value)}
                      >
                        {CORRECTION_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>{cat.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="wird-field">
                      <label htmlFor="wird-corr-date">Date observed (YYYY-MM-DD)</label>
                      <input
                        id="wird-corr-date"
                        type="date"
                        value={corrDate}
                        onChange={(e) => setCorrDate(e.target.value)}
                      />
                    </div>
                    <div className="wird-field">
                      <label htmlFor="wird-corr-url">Optional official HTTPS URL (.gov.in / .nic.in)</label>
                      <input
                        id="wird-corr-url"
                        type="url"
                        value={corrUrl}
                        onChange={(e) => setCorrUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>
                  </div>
                  <div className="wird-field" style={{ marginTop: '0.65rem' }}>
                    <label htmlFor="wird-corr-summary">Factual discrepancy summary (no OTPs, passwords, or IDs)</label>
                    <textarea
                      id="wird-corr-summary"
                      value={corrSummary}
                      onChange={(e) => setCorrSummary(e.target.value)}
                      aria-invalid={Boolean(corrError)}
                      aria-describedby={corrError ? 'wird-corr-err' : undefined}
                      placeholder="Explain what source date, ward mapping, or notice status needs correction..."
                    />
                  </div>
                  {corrError ? (
                    <p id="wird-corr-err" className="wird-banner wird-banner-danger" role="alert">
                      {corrError}
                    </p>
                  ) : null}
                  <div className="wird-actions">
                    <button type="submit" className="wird-btn">Create local correction draft</button>
                  </div>
                </form>

                <h3>Saved local correction drafts ({correctionReports.length})</h3>
                {correctionReports.length === 0 ? (
                  <p className="wird-muted">No correction drafts created yet.</p>
                ) : (
                  <ul className="wird-list">
                    {correctionReports.map((report) => {
                      const statusMeta = CORRECTION_STATUSES[report.status];
                      return (
                        <li key={report.id} className="wird-list-item">
                          <div className="wird-badges">
                            <span className="wird-badge wird-badge-observation">{statusMeta?.label || report.status}</span>
                            <span className="wird-badge wird-badge-template">{getCorrectionCategoryLabel(report.category)}</span>
                          </div>
                          <p style={{ margin: '0.4rem 0' }}>{report.summary}</p>
                          <div className="wird-muted">
                            Observed: {report.observedDate || 'Not specified'} · {report.submissionDisclaimer}
                          </div>
                          {report.suggestedOfficialUrl ? (
                            <div className="wird-muted">
                              Reference URL:{' '}
                              <a href={report.suggestedOfficialUrl} target="_blank" rel="noopener noreferrer">
                                {report.suggestedOfficialUrl}
                              </a>
                            </div>
                          ) : null}
                          {statusMeta?.allowedNext?.length ? (
                            <div className="wird-actions wird-no-print">
                              {statusMeta.allowedNext.map((nextId) => (
                                <button
                                  key={nextId}
                                  type="button"
                                  className="wird-btn wird-btn-secondary"
                                  onClick={() => handleCorrectionStatusChange(report.id, nextId)}
                                >
                                  Mark as {CORRECTION_STATUSES[nextId]?.label || nextId}
                                </button>
                              ))}
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>
          ) : null}

          {storageMessage ? (
            <p className="wird-storage-note" role="status">{storageMessage}</p>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
