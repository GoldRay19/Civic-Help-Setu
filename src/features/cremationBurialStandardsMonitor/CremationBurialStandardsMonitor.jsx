/**
 * @file CremationBurialStandardsMonitor.jsx
 * @description District Public Cremation and Burial Facility Service Standards Disclosure
 * Monitor (#5455).
 *
 * Public-interest information and enquiry-preparation workspace that helps residents:
 * - Locate jurisdiction-specific, versioned official disclosures and status terminology
 * - Inspect official source titles, HTTPS URLs, publication/effective/last-verified dates
 * - Spot stale, conflicting, or superseded data flags immediately
 * - Strictly separate verified official information, unverified observations, and private notes
 * - Submit correction / discrepancy reports without auto-editing official records
 * - Track workflow transitions, dependencies, follow-up milestones, and status history
 * - Export redacted printable checklists (JSON, Markdown, CSV, Print)
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_REPORT_TYPES,
  DEFAULT_CHECKLIST_ITEMS,
  DEFAULT_REFERENCE_DATE,
  DEPENDENCY_STATUSES,
  FACILITY_TYPES,
  INFORMATION_LAYERS,
  INITIAL_DISCLOSURE_RECORDS,
  JURISDICTIONS,
  MILESTONE_STATUSES,
  PROCESS_STAGES,
} from './catalog.js';
import { isSafeExternalHttpsUrl } from './privacy.js';
import {
  buildExportBundle,
  createCorrectionReport,
  createPrivateNote,
  createUserObservation,
  diffDisclosureVersions,
  evaluateRecordTrustState,
  filterDisclosureRecords,
  formatChecklistAsCsv,
  formatExportAsMarkdown,
  getAllowedNextStages,
  getAuthorityById,
  getJurisdictionById,
  transitionRecordStage,
  updateMilestoneStatus,
} from './standardsEngine.js';
import { loadMonitorState, saveMonitorState } from './storage.js';
import './monitor.css';

const TABS = [
  { id: 'official', label: '1. Official Disclosure' },
  { id: 'workflow', label: '2. Workflow & History' },
  { id: 'observations', label: '3. Observations & Corrections' },
  { id: 'notes', label: '4. Private Notes & Checklist' },
];

const OBSERVATION_CATEGORIES = [
  { id: 'amenity_status', label: 'Water / sanitation / lighting / shelter' },
  { id: 'accessibility', label: 'Accessibility & ramp access' },
  { id: 'display_board', label: 'On-site notice or fee board visibility' },
  { id: 'maintenance', label: 'Maintenance / temporary closure sign' },
  { id: 'other', label: 'Other observable condition' },
];

function downloadFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
  return true;
}

function getFlagBadgeClass(flagKey) {
  if (flagKey === 'conflict') return 'cbsm-badge--warn';
  if (flagKey === 'stale') return 'cbsm-badge--warn';
  if (flagKey === 'invalid_source') return 'cbsm-badge--error';
  if (flagKey === 'superseded') return 'cbsm-badge--muted';
  return 'cbsm-badge--ok';
}

function getStageBadgeClass(stageId) {
  const tone = PROCESS_STAGES[stageId]?.tone;
  if (tone === 'ok') return 'cbsm-badge--ok';
  if (tone === 'info') return 'cbsm-badge--info';
  if (tone === 'warn') return 'cbsm-badge--warn';
  return 'cbsm-badge--muted';
}

export default function CremationBurialStandardsMonitor({
  initialRecords = INITIAL_DISCLOSURE_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
  loading = false,
  error = '',
  onRetry,
  workspaceKey = 'default',
  persist = true,
}) {
  const persisted = useMemo(
    () => (persist ? loadMonitorState(workspaceKey).state : null),
    [persist, workspaceKey],
  );

  const [records, setRecords] = useState(() =>
    Array.isArray(initialRecords) ? initialRecords : INITIAL_DISCLOSURE_RECORDS,
  );
  const [observations, setObservations] = useState(() =>
    Array.isArray(persisted?.observations) ? persisted.observations : [],
  );
  const [correctionReports, setCorrectionReports] = useState(() =>
    Array.isArray(persisted?.correctionReports) ? persisted.correctionReports : [],
  );
  const [privateNotes, setPrivateNotes] = useState(() =>
    Array.isArray(persisted?.privateNotes) ? persisted.privateNotes : [],
  );
  const [checkedChecklistIds, setCheckedChecklistIds] = useState(() =>
    Array.isArray(persisted?.checkedChecklistIds) ? persisted.checkedChecklistIds : [],
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [facilityFilter, setFacilityFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [flagFilter, setFlagFilter] = useState('all');

  // Navigation & selection
  const [selectedRecordId, setSelectedRecordId] = useState(
    () => (Array.isArray(initialRecords) && initialRecords[0]?.id) || INITIAL_DISCLOSURE_RECORDS[0]?.id || '',
  );
  const [activeTab, setActiveTab] = useState('official');
  const [liveStatus, setLiveStatus] = useState('');
  const [redactExport, setRedactExport] = useState(true);

  // Workflow transition form
  const [targetStage, setTargetStage] = useState('');
  const [transitionNote, setTransitionNote] = useState('');
  const [transitionFeedback, setTransitionFeedback] = useState(null);

  // Observation form
  const [obsCategory, setObsCategory] = useState('amenity_status');
  const [obsDate, setObsDate] = useState(referenceDate);
  const [obsSummary, setObsSummary] = useState('');
  const [obsUrl, setObsUrl] = useState('');
  const [obsFeedback, setObsFeedback] = useState(null);

  // Correction / discrepancy report form
  const [reportType, setReportType] = useState('stale_source');
  const [reportDescription, setReportDescription] = useState('');
  const [reportSourceTitle, setReportSourceTitle] = useState('');
  const [reportSourceUrl, setReportSourceUrl] = useState('');
  const [reportFeedback, setReportFeedback] = useState(null);

  // Private note form
  const [noteText, setNoteText] = useState('');
  const [noteFeedback, setNoteFeedback] = useState(null);

  const tabRefs = useRef([]);
  const reportHeadingRef = useRef(null);

  useEffect(() => {
    if (!persist) return;
    saveMonitorState(workspaceKey, {
      observations,
      correctionReports,
      privateNotes,
      checkedChecklistIds,
    });
  }, [persist, workspaceKey, observations, correctionReports, privateNotes, checkedChecklistIds]);

  const filteredRecords = useMemo(
    () =>
      filterDisclosureRecords(
        records,
        {
          query: searchQuery,
          jurisdictionId: jurisdictionFilter,
          facilityType: facilityFilter,
          processStage: stageFilter,
          dataFlag: flagFilter,
        },
        { referenceDate },
      ),
    [records, searchQuery, jurisdictionFilter, facilityFilter, stageFilter, flagFilter, referenceDate],
  );

  const activeRecord = useMemo(() => {
    if (!filteredRecords.length) return null;
    return filteredRecords.find((r) => r.id === selectedRecordId) || filteredRecords[0];
  }, [filteredRecords, selectedRecordId]);

  const activeTrust = useMemo(
    () => (activeRecord ? evaluateRecordTrustState(activeRecord, { referenceDate }) : null),
    [activeRecord, referenceDate],
  );

  const activeJurisdiction = activeRecord ? getJurisdictionById(activeRecord.jurisdictionId) : null;
  const activeAuthority = activeRecord ? getAuthorityById(activeRecord.authorityId) : null;
  const allowedNextStages = activeRecord ? getAllowedNextStages(activeRecord.processStage) : [];

  const activeObservations = useMemo(
    () => (activeRecord ? observations.filter((o) => o.recordId === activeRecord.id) : []),
    [activeRecord, observations],
  );
  const activeReports = useMemo(
    () => (activeRecord ? correctionReports.filter((r) => r.recordId === activeRecord.id) : []),
    [activeRecord, correctionReports],
  );
  const activeNotes = useMemo(
    () => (activeRecord ? privateNotes.filter((n) => n.recordId === activeRecord.id) : []),
    [activeRecord, privateNotes],
  );

  const versionDiff = useMemo(() => {
    const history = activeRecord?.versionHistory || [];
    if (history.length < 2) return [];
    return diffDisclosureVersions(history[history.length - 2], history[history.length - 1]);
  }, [activeRecord]);

  const checklistGroups = useMemo(() => {
    const map = new Map();
    for (const item of DEFAULT_CHECKLIST_ITEMS) {
      if (!map.has(item.group)) map.set(item.group, []);
      map.get(item.group).push(item);
    }
    return [...map.entries()];
  }, []);

  function resetFilters() {
    setSearchQuery('');
    setJurisdictionFilter('all');
    setFacilityFilter('all');
    setStageFilter('all');
    setFlagFilter('all');
    setLiveStatus(`Filters reset. Showing ${records.length} disclosure profiles.`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextIndex]?.focus();
  }

  function openCorrectionFlow() {
    setActiveTab('observations');
    setReportFeedback(null);
    setLiveStatus('Opened correction and discrepancy report form.');
    setTimeout(() => reportHeadingRef.current?.focus(), 0);
  }

  function handleWorkflowTransition(event) {
    event.preventDefault();
    if (!activeRecord) return;
    const chosen = targetStage || allowedNextStages[0] || '';
    const result = transitionRecordStage(activeRecord, {
      toStage: chosen,
      note: transitionNote,
    });
    if (!result.ok) {
      setTransitionFeedback({ kind: 'error', text: result.error });
      return;
    }
    setRecords((prev) => prev.map((r) => (r.id === activeRecord.id ? result.record : r)));
    setTargetStage('');
    setTransitionNote('');
    setTransitionFeedback({
      kind: 'ok',
      text: `Status moved to ${PROCESS_STAGES[chosen].label} and logged in audit history.`,
    });
    setLiveStatus(`Workflow stage updated to ${PROCESS_STAGES[chosen].label}.`);
  }

  function handleMilestoneChange(milestoneId, nextStatus) {
    if (!activeRecord) return;
    const result = updateMilestoneStatus(activeRecord, milestoneId, nextStatus);
    if (!result.ok) return;
    setRecords((prev) => prev.map((r) => (r.id === activeRecord.id ? result.record : r)));
    setLiveStatus(`Follow-up milestone status changed to ${MILESTONE_STATUSES[nextStatus].label}.`);
  }

  function handleObservationSubmit(event) {
    event.preventDefault();
    if (!activeRecord) return;
    const result = createUserObservation({
      recordId: activeRecord.id,
      category: obsCategory,
      summary: obsSummary,
      observedDate: obsDate,
      suggestedUrl: obsUrl,
    });
    if (!result.ok) {
      setObsFeedback({ kind: 'error', text: result.error });
      return;
    }
    setObservations((prev) => [result.observation, ...prev]);
    setObsSummary('');
    setObsUrl('');
    setObsFeedback({
      kind: 'ok',
      text: 'Saved strictly as an unverified observation. Official source fields were not modified.',
    });
    setLiveStatus('Unverified observation saved separately from official information.');
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    if (!activeRecord) return;
    const result = createCorrectionReport({
      recordId: activeRecord.id,
      issueType: reportType,
      description: reportDescription,
      suggestedSourceTitle: reportSourceTitle,
      suggestedSourceUrl: reportSourceUrl,
      reportedDate: referenceDate,
    });
    if (!result.ok) {
      setReportFeedback({ kind: 'error', text: result.error });
      return;
    }
    setCorrectionReports((prev) => [result.report, ...prev]);
    setReportDescription('');
    setReportSourceTitle('');
    setReportSourceUrl('');
    setReportFeedback({
      kind: 'ok',
      text: 'Correction report queued as pending review (unverified). Official disclosure remains unchanged until verified against the authority portal.',
    });
    setLiveStatus('Correction report submitted to unverified review queue.');
  }

  function handleNoteSubmit(event) {
    event.preventDefault();
    if (!activeRecord) return;
    const result = createPrivateNote({
      recordId: activeRecord.id,
      text: noteText,
    });
    if (!result.ok) {
      setNoteFeedback({ kind: 'error', text: result.error });
      return;
    }
    setPrivateNotes((prev) => [result.note, ...prev]);
    setNoteText('');
    setNoteFeedback({ kind: 'ok', text: 'Private local note saved in this browser only.' });
    setLiveStatus('Private local note added.');
  }

  function handleDeleteNote(noteId) {
    setPrivateNotes((prev) => prev.filter((n) => n.id !== noteId));
    setLiveStatus('Private local note removed.');
  }

  function toggleChecklistItem(itemId) {
    setCheckedChecklistIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function handleExport(format) {
    if (!activeRecord) return;
    const bundle = buildExportBundle({
      record: activeRecord,
      observations,
      correctionReports,
      privateNotes,
      checkedChecklistIds,
      redact: redactExport,
      referenceDate,
    });
    const code = activeRecord.publicCode.toLowerCase();
    if (format === 'json') {
      downloadFile(
        `${code}-standards-monitor.json`,
        JSON.stringify(bundle, null, 2),
        'application/json;charset=utf-8',
      );
      setLiveStatus('Exported JSON summary.');
    } else if (format === 'markdown') {
      downloadFile(
        `${code}-enquiry-brief.md`,
        formatExportAsMarkdown(bundle),
        'text/markdown;charset=utf-8',
      );
      setLiveStatus('Exported Markdown enquiry brief.');
    } else if (format === 'csv') {
      downloadFile(
        `${code}-checklist.csv`,
        formatChecklistAsCsv(bundle),
        'text/csv;charset=utf-8',
      );
      setLiveStatus('Exported CSV checklist.');
    }
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <div className="cbsm-page">
      <a className="cbsm-skip-link" href="#cbsm-main-content">
        Skip to monitor workspace
      </a>

      <Link className="cbsm-back-link" to="/learn">
        ← Back to civic learning tools
      </Link>

      <header className="cbsm-panel cbsm-hero">
        <p className="cbsm-kicker">Public-Interest Information &amp; Follow-Up Workspace</p>
        <h1>District Public Cremation &amp; Burial Facility Service Standards Disclosure Monitor</h1>
        <p className="cbsm-lead">
          Locate jurisdiction-specific official disclosures, inspect source dates and freshness or
          conflict flags, understand status terminology, organize evidence or enquiries, and keep
          unverified observations separate from official records.
        </p>

        <div className="cbsm-print-only">
          Printable enquiry summary — Reference date: {referenceDate} — Redaction enabled:{' '}
          {redactExport ? 'Yes' : 'No'}
        </div>

        <div className="cbsm-callouts">
          <div className="cbsm-callout cbsm-callout--official">
            <strong>Does not replace the responsible authority</strong>
            <p>
              This monitor does not issue decisions, publish binding rates, or guarantee service
              outcomes. Fees, deadlines, contacts, and eligibility rules are never fabricated here;
              always verify live disclosures directly on the linked official authority portal.
            </p>
          </div>
          <div className="cbsm-callout cbsm-callout--privacy">
            <strong>Privacy protection — no sensitive inputs</strong>
            <p>
              Never enter passwords, OTPs, Aadhaar, PAN, voter ID, passport numbers, phone numbers,
              email addresses, bank/UPI details, or certificate numbers. Observations and private
              notes stay locally in this browser.
            </p>
          </div>
        </div>
      </header>

      <div aria-live="polite" className="cbsm-sr-status" style={{ position: 'absolute', left: '-9999px' }}>
        {liveStatus}
      </div>

      <main id="cbsm-main-content">
        {loading && (
          <section className="cbsm-panel" role="status" aria-live="polite">
            <h2>Loading service standards disclosures…</h2>
            <p>Checking jurisdiction profiles, source dates, and freshness flags.</p>
          </section>
        )}

        {!loading && error && (
          <section className="cbsm-panel cbsm-callout cbsm-callout--error" role="alert">
            <h2>Unable to load disclosure data</h2>
            <p>{error}</p>
            {typeof onRetry === 'function' && (
              <button type="button" className="cbsm-btn cbsm-btn--primary" onClick={onRetry}>
                Retry loading
              </button>
            )}
          </section>
        )}

        {!loading && !error && (
          <>
            <section className="cbsm-panel cbsm-no-print" aria-labelledby="cbsm-filters-heading">
              <h2 id="cbsm-filters-heading" style={{ marginTop: 0, fontSize: '1.1rem' }}>
                Search &amp; filter disclosures
              </h2>
              <div className="cbsm-filter-grid">
                <div className="cbsm-field">
                  <label htmlFor="cbsm-search">Search records, sources, or notices</label>
                  <input
                    id="cbsm-search"
                    type="search"
                    className="cbsm-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="e.g. CNG, burial, conflict, BMC"
                  />
                </div>

                <div className="cbsm-field">
                  <label htmlFor="cbsm-jurisdiction-filter">Jurisdiction</label>
                  <select
                    id="cbsm-jurisdiction-filter"
                    className="cbsm-select"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {JURISDICTIONS.map((jur) => (
                      <option key={jur.id} value={jur.id}>
                        {jur.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbsm-field">
                  <label htmlFor="cbsm-facility-filter">Facility type</label>
                  <select
                    id="cbsm-facility-filter"
                    className="cbsm-select"
                    value={facilityFilter}
                    onChange={(e) => setFacilityFilter(e.target.value)}
                  >
                    <option value="all">All facility types</option>
                    {Object.values(FACILITY_TYPES).map((ft) => (
                      <option key={ft.id} value={ft.id}>
                        {ft.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbsm-field">
                  <label htmlFor="cbsm-stage-filter">Process stage</label>
                  <select
                    id="cbsm-stage-filter"
                    className="cbsm-select"
                    value={stageFilter}
                    onChange={(e) => setStageFilter(e.target.value)}
                  >
                    <option value="all">All stages</option>
                    {Object.values(PROCESS_STAGES).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cbsm-field">
                  <label htmlFor="cbsm-flag-filter">Source freshness / flag</label>
                  <select
                    id="cbsm-flag-filter"
                    className="cbsm-select"
                    value={flagFilter}
                    onChange={(e) => setFlagFilter(e.target.value)}
                  >
                    <option value="all">All flags</option>
                    <option value="current">Current (verify on portal)</option>
                    <option value="stale">Stale — re-verify</option>
                    <option value="conflict">Conflict flagged</option>
                    <option value="superseded">Superseded / archived</option>
                    <option value="invalid_source">Source validation issue</option>
                  </select>
                </div>
              </div>

              <div className="cbsm-filter-footer">
                <p style={{ margin: 0, fontSize: '0.9rem' }} role="status" aria-live="polite">
                  Showing <strong>{filteredRecords.length}</strong> of {records.length} disclosure
                  profile{records.length === 1 ? '' : 's'} (reference date: {referenceDate})
                </p>
                <button type="button" className="cbsm-btn" onClick={resetFilters}>
                  Reset filters
                </button>
              </div>
            </section>

            {filteredRecords.length === 0 ? (
              <section className="cbsm-panel cbsm-empty" role="status">
                <h2>No matching disclosure profiles</h2>
                <p>No records matched your current search or filters.</p>
                <button type="button" className="cbsm-btn cbsm-btn--primary" onClick={resetFilters}>
                  Clear all filters
                </button>
              </section>
            ) : (
              <div className="cbsm-layout">
                <aside className="cbsm-panel cbsm-sidebar" aria-labelledby="cbsm-directory-heading">
                  <h2 id="cbsm-directory-heading" style={{ marginTop: 0, fontSize: '1.05rem' }}>
                    Disclosure Profiles
                  </h2>
                  <ul className="cbsm-record-list">
                    {filteredRecords.map((rec) => {
                      const trust = evaluateRecordTrustState(rec, { referenceDate });
                      const jur = getJurisdictionById(rec.jurisdictionId);
                      const isSelected = activeRecord?.id === rec.id;
                      return (
                        <li key={rec.id}>
                          <button
                            type="button"
                            className={`cbsm-record-btn ${isSelected ? 'cbsm-record-btn--selected' : ''}`}
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedRecordId(rec.id);
                              setTransitionFeedback(null);
                              setObsFeedback(null);
                              setReportFeedback(null);
                              setNoteFeedback(null);
                              setLiveStatus(`Selected ${rec.facilityLabel}.`);
                            }}
                          >
                            <span className="cbsm-record-meta">
                              {rec.publicCode} · {jur?.shortLabel || rec.jurisdictionId}
                            </span>
                            <span className="cbsm-record-title">{rec.facilityLabel}</span>
                            <span className="cbsm-record-meta">
                              {FACILITY_TYPES[rec.facilityType]?.label || rec.facilityType} ·{' '}
                              {rec.currentVersion}
                            </span>
                            <span className="cbsm-badges">
                              <span className={`cbsm-badge ${getStageBadgeClass(rec.processStage)}`}>
                                {PROCESS_STAGES[rec.processStage]?.label || rec.processStage}
                              </span>
                              <span className={`cbsm-badge ${getFlagBadgeClass(trust.flagKey)}`}>
                                {trust.flagLabel}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </aside>

                {activeRecord && activeTrust && (
                  <section className="cbsm-panel" aria-labelledby="cbsm-active-title">
                    <div className="cbsm-detail-header">
                      <div>
                        <p className="cbsm-record-meta" style={{ margin: 0 }}>
                          {activeRecord.publicCode} · {activeJurisdiction?.name} · Version{' '}
                          {activeRecord.currentVersion}
                        </p>
                        <h2 id="cbsm-active-title">{activeRecord.facilityLabel}</h2>
                        <div className="cbsm-badges">
                          <span className="cbsm-badge cbsm-badge--ok">
                            {INFORMATION_LAYERS.official.badge}
                          </span>
                          <span className={`cbsm-badge ${getStageBadgeClass(activeRecord.processStage)}`}>
                            {PROCESS_STAGES[activeRecord.processStage]?.label}
                          </span>
                          <span className={`cbsm-badge ${getFlagBadgeClass(activeTrust.flagKey)}`}>
                            {activeTrust.flagLabel}
                          </span>
                          <span className="cbsm-badge cbsm-badge--unverified">
                            {activeObservations.length + activeReports.length} unverified report
                            {activeObservations.length + activeReports.length === 1 ? '' : 's'}
                          </span>
                        </div>
                      </div>
                      <div className="cbsm-inline-row cbsm-no-print">
                        <button
                          type="button"
                          className="cbsm-btn"
                          onClick={openCorrectionFlow}
                        >
                          Report correction
                        </button>
                      </div>
                    </div>

                    <div
                      className="cbsm-tablist"
                      role="tablist"
                      aria-label="Disclosure workspace sections"
                    >
                      {TABS.map((tab, index) => (
                        <button
                          key={tab.id}
                          ref={(el) => {
                            tabRefs.current[index] = el;
                          }}
                          type="button"
                          role="tab"
                          id={`cbsm-tab-${tab.id}`}
                          aria-selected={activeTab === tab.id}
                          aria-controls={`cbsm-panel-${tab.id}`}
                          tabIndex={activeTab === tab.id ? 0 : -1}
                          className="cbsm-tab"
                          onClick={() => setActiveTab(tab.id)}
                          onKeyDown={(e) => handleTabKeyDown(e, index)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {/* TAB 1: OFFICIAL DISCLOSURE */}
                    <div
                      id="cbsm-panel-official"
                      role="tabpanel"
                      aria-labelledby="cbsm-tab-official"
                      hidden={activeTab !== 'official'}
                    >
                      <div className="cbsm-callout cbsm-callout--official">
                        <strong>{INFORMATION_LAYERS.official.label}</strong>
                        <p>{INFORMATION_LAYERS.official.notice}</p>
                      </div>

                      {activeTrust.conflict.hasConflict && (
                        <div className="cbsm-callout cbsm-callout--warn" style={{ marginTop: '0.75rem' }}>
                          <strong>Conflicting data flagged</strong>
                          <ul>
                            {activeTrust.conflict.reasons.map((reason) => (
                              <li key={reason}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {activeTrust.isStale && (
                        <div className="cbsm-callout cbsm-callout--warn" style={{ marginTop: '0.75rem' }}>
                          <strong>Stale disclosure — re-verify directly</strong>
                          <p>
                            Last verified {activeTrust.sourceValidation.ageDays} days ago relative to{' '}
                            {referenceDate}. Check the official portal before relying on this entry.
                          </p>
                        </div>
                      )}

                      {!activeTrust.sourceValidation.isValid && (
                        <div className="cbsm-callout cbsm-callout--error" style={{ marginTop: '0.75rem' }}>
                          <strong>Source validation issue</strong>
                          <ul>
                            {activeTrust.sourceValidation.issues.map((issue) => (
                              <li key={issue}>{issue}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <p style={{ marginTop: '0.85rem' }}>{activeRecord.serviceStandardSummary}</p>

                      <div className="cbsm-subsection">
                        <h3>Official Source Provenance</h3>
                        <dl className="cbsm-dl">
                          <div>
                            <dt>Source title</dt>
                            <dd>{activeRecord.officialSource.title}</dd>
                          </div>
                          <div>
                            <dt>Official URL</dt>
                            <dd>
                              {isSafeExternalHttpsUrl(activeRecord.officialSource.url) ? (
                                <a
                                  href={activeRecord.officialSource.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {activeRecord.officialSource.url}
                                </a>
                              ) : (
                                <span>Invalid or unsafe URL blocked</span>
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt>Jurisdiction</dt>
                            <dd>{activeRecord.officialSource.jurisdiction}</dd>
                          </div>
                          <div>
                            <dt>Publication date</dt>
                            <dd>{activeRecord.officialSource.publicationDate}</dd>
                          </div>
                          <div>
                            <dt>Effective date</dt>
                            <dd>{activeRecord.officialSource.effectiveDate}</dd>
                          </div>
                          <div>
                            <dt>Last verified date</dt>
                            <dd>{activeRecord.officialSource.lastVerifiedDate}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Authority Ownership &amp; Non-Fabricated Fields</h3>
                        <dl className="cbsm-dl">
                          <div>
                            <dt>Responsible authority role</dt>
                            <dd>{activeAuthority?.name}</dd>
                          </div>
                          <div>
                            <dt>Ownership layer</dt>
                            <dd>{activeAuthority?.ownershipLayer}</dd>
                          </div>
                          <div>
                            <dt>Escalation route</dt>
                            <dd>{activeAuthority?.escalationAuthority}</dd>
                          </div>
                          <div>
                            <dt>Fees / charges</dt>
                            <dd>{activeRecord.disclosedFeeNote}</dd>
                          </div>
                          <div>
                            <dt>Turnaround deadlines</dt>
                            <dd>{activeRecord.disclosedDeadlineNote}</dd>
                          </div>
                          <div>
                            <dt>Official contact channel</dt>
                            <dd>{activeRecord.disclosedContactNote}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Active Notices ({activeRecord.notices.length})</h3>
                        <ul className="cbsm-card-list">
                          {activeRecord.notices.map((notice) => (
                            <li key={notice.id} className="cbsm-mini-card">
                              <div className="cbsm-badges" style={{ marginBottom: '0.25rem' }}>
                                <span className="cbsm-badge cbsm-badge--info">{notice.status}</span>
                                <span className="cbsm-record-meta">
                                  Published: {notice.publishedDate} · Effective: {notice.effectiveDate}
                                </span>
                              </div>
                              <strong>{notice.title}</strong>
                              <p style={{ margin: '0.25rem 0 0' }}>{notice.summary}</p>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Dependencies ({activeRecord.dependencies.length})</h3>
                        <div className="cbsm-table-wrap">
                          <table className="cbsm-table">
                            <thead>
                              <tr>
                                <th>Dependency</th>
                                <th>Owner Role</th>
                                <th>Status</th>
                                <th>Note</th>
                              </tr>
                            </thead>
                            <tbody>
                              {activeRecord.dependencies.map((dep) => (
                                <tr key={dep.id}>
                                  <td>{dep.label}</td>
                                  <td>{dep.ownerRole}</td>
                                  <td>{DEPENDENCY_STATUSES[dep.status]?.label || dep.status}</td>
                                  <td>{dep.note}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Version History ({activeRecord.versionHistory.length})</h3>
                        <ul className="cbsm-card-list">
                          {activeRecord.versionHistory.map((ver) => (
                            <li key={ver.version} className="cbsm-mini-card">
                              <strong>
                                {ver.version} — {PROCESS_STAGES[ver.status]?.label || ver.status}
                              </strong>{' '}
                              <span className="cbsm-record-meta">
                                (Effective {ver.effectiveDate}, Verified {ver.lastVerifiedDate})
                              </span>
                              <p style={{ margin: '0.25rem 0 0' }}>{ver.summary}</p>
                            </li>
                          ))}
                        </ul>

                        {versionDiff.length > 0 && (
                          <div style={{ marginTop: '0.75rem' }}>
                            <h4 style={{ margin: '0 0 0.4rem' }}>
                              Changes in latest version comparison
                            </h4>
                            <div className="cbsm-table-wrap">
                              <table className="cbsm-table">
                                <thead>
                                  <tr>
                                    <th>Field</th>
                                    <th>Previous version</th>
                                    <th>Latest version</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {versionDiff.map((diff) => (
                                    <tr key={diff.field}>
                                      <td>{diff.field}</td>
                                      <td>{diff.previous}</td>
                                      <td>{diff.current}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Jurisdiction &amp; Status Terminology</h3>
                        <div className="cbsm-glossary-grid">
                          {(activeJurisdiction?.terminologyNotes || []).map((entry) => (
                            <div key={entry.term} className="cbsm-mini-card">
                              <strong>{entry.term}</strong>
                              <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>
                                {entry.meaning}
                              </p>
                            </div>
                          ))}
                          <div className="cbsm-mini-card">
                            <strong>{PROCESS_STAGES[activeRecord.processStage]?.label}</strong>
                            <p style={{ margin: '0.25rem 0 0', fontSize: '0.88rem' }}>
                              {PROCESS_STAGES[activeRecord.processStage]?.description}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* TAB 2: WORKFLOW & HISTORY */}
                    <div
                      id="cbsm-panel-workflow"
                      role="tabpanel"
                      aria-labelledby="cbsm-tab-workflow"
                      hidden={activeTab !== 'workflow'}
                    >
                      <h3 style={{ marginTop: 0 }}>Follow-Up Milestones</h3>
                      {activeRecord.followUpMilestones.length === 0 ? (
                        <p className="cbsm-empty">No active follow-up milestones for this record.</p>
                      ) : (
                        <ul className="cbsm-card-list">
                          {activeRecord.followUpMilestones.map((ms) => (
                            <li key={ms.id} className="cbsm-mini-card">
                              <div
                                style={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  justifyContent: 'space-between',
                                  gap: '0.6rem',
                                  alignItems: 'center',
                                }}
                              >
                                <div>
                                  <strong>{ms.title}</strong>
                                  <div className="cbsm-record-meta">
                                    Owner role: {ms.ownerRole} · {ms.notes}
                                  </div>
                                </div>
                                <div className="cbsm-field" style={{ minWidth: '175px' }}>
                                  <label htmlFor={`cbsm-ms-${ms.id}`}>Milestone status</label>
                                  <select
                                    id={`cbsm-ms-${ms.id}`}
                                    className="cbsm-select"
                                    value={ms.status}
                                    onChange={(e) => handleMilestoneChange(ms.id, e.target.value)}
                                  >
                                    {Object.values(MILESTONE_STATUSES).map((st) => (
                                      <option key={st.id} value={st.id}>
                                        {st.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="cbsm-subsection">
                        <h3>Local Workflow Stage Transition</h3>
                        <p className="cbsm-record-meta">
                          Changes apply only to your local review workspace and are recorded in the
                          status history timeline below. Official authority records are never modified.
                        </p>
                        {allowedNextStages.length === 0 ? (
                          <p className="cbsm-empty">
                            This record is in a terminal stage (Archived). No further transitions are
                            allowed.
                          </p>
                        ) : (
                          <form className="cbsm-form-grid" onSubmit={handleWorkflowTransition}>
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-target-stage">Next workflow stage</label>
                              <select
                                id="cbsm-target-stage"
                                className="cbsm-select"
                                value={targetStage || allowedNextStages[0]}
                                onChange={(e) => setTargetStage(e.target.value)}
                              >
                                {allowedNextStages.map((stageId) => (
                                  <option key={stageId} value={stageId}>
                                    {PROCESS_STAGES[stageId]?.label || stageId}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-transition-note">
                                Transition reason (required, no personal data)
                              </label>
                              <input
                                id="cbsm-transition-note"
                                type="text"
                                className="cbsm-input"
                                value={transitionNote}
                                onChange={(e) => setTransitionNote(e.target.value)}
                                placeholder="e.g. Checked municipal portal and queued for review"
                              />
                            </div>
                            {transitionFeedback && (
                              <p
                                role={transitionFeedback.kind === 'error' ? 'alert' : 'status'}
                                className={`cbsm-feedback ${
                                  transitionFeedback.kind === 'error'
                                    ? 'cbsm-feedback--error'
                                    : 'cbsm-feedback--ok'
                                }`}
                              >
                                {transitionFeedback.text}
                              </p>
                            )}
                            <div>
                              <button type="submit" className="cbsm-btn cbsm-btn--primary">
                                Record stage transition
                              </button>
                            </div>
                          </form>
                        )}
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Status History Timeline ({activeRecord.statusHistory.length})</h3>
                        <ol className="cbsm-card-list">
                          {activeRecord.statusHistory.map((entry) => (
                            <li key={entry.id} className="cbsm-mini-card">
                              <div className="cbsm-record-meta">
                                {entry.timestamp} · {entry.actorRole}
                              </div>
                              <strong>
                                {PROCESS_STAGES[entry.fromStage]?.label || entry.fromStage} →{' '}
                                {PROCESS_STAGES[entry.toStage]?.label || entry.toStage}
                              </strong>
                              <p style={{ margin: '0.25rem 0 0' }}>{entry.note}</p>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>

                    {/* TAB 3: OBSERVATIONS & CORRECTIONS */}
                    <div
                      id="cbsm-panel-observations"
                      role="tabpanel"
                      aria-labelledby="cbsm-tab-observations"
                      hidden={activeTab !== 'observations'}
                    >
                      <div className="cbsm-callout cbsm-callout--unverified">
                        <strong>
                          {INFORMATION_LAYERS.observation.label} ({INFORMATION_LAYERS.observation.badge})
                        </strong>
                        <p>{INFORMATION_LAYERS.observation.notice}</p>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Add Unverified Resident Observation</h3>
                        <form className="cbsm-form-grid" onSubmit={handleObservationSubmit}>
                          <div className="cbsm-filter-grid">
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-obs-category">Observation category</label>
                              <select
                                id="cbsm-obs-category"
                                className="cbsm-select"
                                value={obsCategory}
                                onChange={(e) => setObsCategory(e.target.value)}
                              >
                                {OBSERVATION_CATEGORIES.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-obs-date">Observed date</label>
                              <input
                                id="cbsm-obs-date"
                                type="date"
                                className="cbsm-input"
                                value={obsDate}
                                onChange={(e) => setObsDate(e.target.value)}
                              />
                            </div>
                          </div>
                          <div className="cbsm-field">
                            <label htmlFor="cbsm-obs-summary">
                              Observation summary (no names, phone, email, IDs, or OTPs)
                            </label>
                            <textarea
                              id="cbsm-obs-summary"
                              className="cbsm-textarea"
                              value={obsSummary}
                              onChange={(e) => setObsSummary(e.target.value)}
                              placeholder="Describe only observable conditions or signage gaps."
                            />
                          </div>
                          <div className="cbsm-field">
                            <label htmlFor="cbsm-obs-url">
                              Optional supporting HTTPS URL (must use https://)
                            </label>
                            <input
                              id="cbsm-obs-url"
                              type="url"
                              className="cbsm-input"
                              value={obsUrl}
                              onChange={(e) => setObsUrl(e.target.value)}
                              placeholder="https://portal.mcgm.gov.in/"
                            />
                          </div>
                          {obsFeedback && (
                            <p
                              role={obsFeedback.kind === 'error' ? 'alert' : 'status'}
                              className={`cbsm-feedback ${
                                obsFeedback.kind === 'error'
                                  ? 'cbsm-feedback--error'
                                  : 'cbsm-feedback--ok'
                              }`}
                            >
                              {obsFeedback.text}
                            </p>
                          )}
                          <div>
                            <button type="submit" className="cbsm-btn cbsm-btn--primary">
                              Save unverified observation
                            </button>
                          </div>
                        </form>

                        {activeObservations.length === 0 ? (
                          <p className="cbsm-empty" style={{ marginTop: '0.75rem' }}>
                            No unverified observations submitted for this profile yet.
                          </p>
                        ) : (
                          <ul className="cbsm-card-list" style={{ marginTop: '0.75rem' }}>
                            {activeObservations.map((obs) => (
                              <li key={obs.id} className="cbsm-mini-card">
                                <span className="cbsm-badge cbsm-badge--unverified">
                                  {obs.badge}
                                </span>
                                <div className="cbsm-record-meta" style={{ marginTop: '0.25rem' }}>
                                  Observed: {obs.observedDate} · Category: {obs.category}
                                </div>
                                <p style={{ margin: '0.3rem 0 0' }}>{obs.summary}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="cbsm-subsection">
                        <h3 id="cbsm-report-heading" ref={reportHeadingRef} tabIndex={-1}>
                          Correction / Discrepancy Report Flow
                        </h3>
                        <p className="cbsm-record-meta">
                          Reports enter a separate pending-review queue and never overwrite verified
                          official source metadata automatically.
                        </p>
                        <form className="cbsm-form-grid" onSubmit={handleCorrectionSubmit}>
                          <div className="cbsm-field">
                            <label htmlFor="cbsm-report-type">Issue type</label>
                            <select
                              id="cbsm-report-type"
                              className="cbsm-select"
                              value={reportType}
                              onChange={(e) => setReportType(e.target.value)}
                            >
                              {CORRECTION_REPORT_TYPES.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="cbsm-field">
                            <label htmlFor="cbsm-report-desc">
                              What needs correction or re-verification? (min 15 characters)
                            </label>
                            <textarea
                              id="cbsm-report-desc"
                              className="cbsm-textarea"
                              value={reportDescription}
                              onChange={(e) => setReportDescription(e.target.value)}
                              placeholder="Explain the outdated, conflicting, or broken official source detail."
                            />
                          </div>
                          <div className="cbsm-filter-grid">
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-report-title">
                                Suggested official source title (optional)
                              </label>
                              <input
                                id="cbsm-report-title"
                                type="text"
                                className="cbsm-input"
                                value={reportSourceTitle}
                                onChange={(e) => setReportSourceTitle(e.target.value)}
                              />
                            </div>
                            <div className="cbsm-field">
                              <label htmlFor="cbsm-report-url">
                                Suggested official HTTPS URL (optional)
                              </label>
                              <input
                                id="cbsm-report-url"
                                type="url"
                                className="cbsm-input"
                                value={reportSourceUrl}
                                onChange={(e) => setReportSourceUrl(e.target.value)}
                                placeholder="https://..."
                              />
                            </div>
                          </div>
                          {reportFeedback && (
                            <p
                              role={reportFeedback.kind === 'error' ? 'alert' : 'status'}
                              className={`cbsm-feedback ${
                                reportFeedback.kind === 'error'
                                  ? 'cbsm-feedback--error'
                                  : 'cbsm-feedback--ok'
                              }`}
                            >
                              {reportFeedback.text}
                            </p>
                          )}
                          <div>
                            <button type="submit" className="cbsm-btn cbsm-btn--primary">
                              Submit correction report
                            </button>
                          </div>
                        </form>

                        {activeReports.length === 0 ? (
                          <p className="cbsm-empty" style={{ marginTop: '0.75rem' }}>
                            No correction reports queued for this profile.
                          </p>
                        ) : (
                          <ul className="cbsm-card-list" style={{ marginTop: '0.75rem' }}>
                            {activeReports.map((rep) => (
                              <li key={rep.id} className="cbsm-mini-card">
                                <span className="cbsm-badge cbsm-badge--warn">{rep.badge}</span>
                                <div className="cbsm-record-meta" style={{ marginTop: '0.25rem' }}>
                                  Reported: {rep.reportedDate} · Type: {rep.issueType}
                                </div>
                                <p style={{ margin: '0.3rem 0 0' }}>{rep.description}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>

                    {/* TAB 4: PRIVATE NOTES & CHECKLIST */}
                    <div
                      id="cbsm-panel-notes"
                      role="tabpanel"
                      aria-labelledby="cbsm-tab-notes"
                      hidden={activeTab !== 'notes'}
                    >
                      <div className="cbsm-callout cbsm-callout--private">
                        <strong>
                          {INFORMATION_LAYERS.private_note.label} (
                          {INFORMATION_LAYERS.private_note.badge})
                        </strong>
                        <p>{INFORMATION_LAYERS.private_note.notice}</p>
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Private Local Notes</h3>
                        <form className="cbsm-form-grid" onSubmit={handleNoteSubmit}>
                          <div className="cbsm-field">
                            <label htmlFor="cbsm-note-input">
                              Add a local enquiry reminder (no sensitive IDs, contacts, or OTPs)
                            </label>
                            <textarea
                              id="cbsm-note-input"
                              className="cbsm-textarea"
                              value={noteText}
                              onChange={(e) => setNoteText(e.target.value)}
                              placeholder="e.g. Confirm whether revised board notice is posted before visiting."
                            />
                          </div>
                          {noteFeedback && (
                            <p
                              role={noteFeedback.kind === 'error' ? 'alert' : 'status'}
                              className={`cbsm-feedback ${
                                noteFeedback.kind === 'error'
                                  ? 'cbsm-feedback--error'
                                  : 'cbsm-feedback--ok'
                              }`}
                            >
                              {noteFeedback.text}
                            </p>
                          )}
                          <div>
                            <button type="submit" className="cbsm-btn cbsm-btn--primary">
                              Save private note
                            </button>
                          </div>
                        </form>

                        {activeNotes.length === 0 ? (
                          <p className="cbsm-empty" style={{ marginTop: '0.75rem' }}>
                            No private notes saved for this profile.
                          </p>
                        ) : (
                          <ul className="cbsm-card-list" style={{ marginTop: '0.75rem' }}>
                            {activeNotes.map((note) => (
                              <li key={note.id} className="cbsm-mini-card">
                                <div
                                  style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                  }}
                                >
                                  <span className="cbsm-badge cbsm-badge--private">
                                    Private — Local Only
                                  </span>
                                  <button
                                    type="button"
                                    className="cbsm-btn cbsm-btn--danger"
                                    onClick={() => handleDeleteNote(note.id)}
                                  >
                                    Delete note
                                  </button>
                                </div>
                                <p style={{ margin: '0.35rem 0 0' }}>{note.text}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="cbsm-subsection">
                        <h3>Printable &amp; Exportable Enquiry Checklist</h3>
                        <p className="cbsm-record-meta">
                          Completed {checkedChecklistIds.length} of {DEFAULT_CHECKLIST_ITEMS.length}{' '}
                          checklist items.
                        </p>
                        {checklistGroups.map(([group, items]) => (
                          <fieldset
                            key={group}
                            style={{
                              border: '1px solid var(--border-main, #cbd5e1)',
                              borderRadius: '0.6rem',
                              marginBottom: '0.75rem',
                              padding: '0.75rem',
                            }}
                          >
                            <legend style={{ fontWeight: 700, padding: '0 0.35rem' }}>
                              {group}
                            </legend>
                            <div className="cbsm-form-grid">
                              {items.map((item) => (
                                <label key={item.id} className="cbsm-checklist-item">
                                  <input
                                    type="checkbox"
                                    className="cbsm-checkbox"
                                    checked={checkedChecklistIds.includes(item.id)}
                                    onChange={() => toggleChecklistItem(item.id)}
                                  />
                                  <span>
                                    {item.label}{' '}
                                    {item.requiredForEnquiry && (
                                      <span className="cbsm-badge cbsm-badge--info">Key step</span>
                                    )}
                                  </span>
                                </label>
                              ))}
                            </div>
                          </fieldset>
                        ))}

                        <div className="cbsm-no-print" style={{ marginTop: '0.75rem' }}>
                          <label className="cbsm-inline-row" style={{ marginBottom: '0.75rem' }}>
                            <input
                              type="checkbox"
                              className="cbsm-checkbox"
                              checked={redactExport}
                              onChange={(e) => setRedactExport(e.target.checked)}
                            />
                            <span>Redact sensitive patterns automatically before export (recommended)</span>
                          </label>
                          <div className="cbsm-inline-row">
                            <button
                              type="button"
                              className="cbsm-btn cbsm-btn--primary"
                              onClick={handlePrint}
                            >
                              Print summary
                            </button>
                            <button
                              type="button"
                              className="cbsm-btn"
                              onClick={() => handleExport('json')}
                            >
                              Export JSON
                            </button>
                            <button
                              type="button"
                              className="cbsm-btn"
                              onClick={() => handleExport('markdown')}
                            >
                              Export Markdown
                            </button>
                            <button
                              type="button"
                              className="cbsm-btn"
                              onClick={() => handleExport('csv')}
                            >
                              Export Checklist CSV
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
