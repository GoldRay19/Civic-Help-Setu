/**
 * @file ScholarshipFeeWaiverComparison.jsx
 * @description Accessible, jurisdiction-aware, versioned workspace for comparing public
 * school scholarship, fee waiver, fee concession, reimbursement, and RTE disclosures
 * across education boards (#5456).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_CHECKLIST_ITEMS,
  DEFAULT_MILESTONES,
  DEPENDENCY_LIBRARY,
  INSTRUMENT_TYPES,
  JURISDICTION_SCOPES,
  NON_FABRICATION_NOTICE,
  NON_REPLACEMENT_NOTICE,
  OBSERVATION_CATEGORIES,
  OFFICIAL_BOARD_RECORDS,
  PRIVACY_NOTICE,
  REFERENCE_DATE,
  STALE_AFTER_DAYS,
  STATUS_TERMINOLOGY,
} from './catalog.js';
import {
  MILESTONE_STATUS_LABELS,
  MILESTONE_TRANSITIONS,
  OBSERVATION_STATUS_LABELS,
  OBSERVATION_TRANSITIONS,
  buildJsonExport,
  buildTextExport,
  createCorrectionObservation,
  detectRecordConflicts,
  filterBoardRecords,
  getChecklistProgress,
  getRecordHealth,
  transitionMilestoneStatus,
  transitionObservationStatus,
  validateSourceRecord,
} from './engine.js';
import { scanAndRedactSensitiveText } from './privacy.js';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'disclosures', label: 'Official Disclosures' },
  { id: 'compare', label: 'Compare Boards' },
  { id: 'checklist', label: 'Checklist & Milestones' },
  { id: 'terminology', label: 'Terminology & Rules' },
  { id: 'observations', label: 'Observations & Private Notes' },
  { id: 'export', label: 'Print & Export' },
];

const DEFAULT_COMPARE_IDS = ['rte-dsel-central', 'cbse-central', 'delhi-doe-edudel'];

function formatInstrumentLabel(typeId) {
  return INSTRUMENT_TYPES.find((t) => t.id === typeId)?.label || typeId;
}

function formatCategoryLabel(catId) {
  return OBSERVATION_CATEGORIES.find((c) => c.id === catId)?.label || catId;
}

function createInitialLocalState(workspaceKey, defaultCompareIds) {
  const loaded = loadWorkspaceState(workspaceKey);
  const saved = loaded.state || {};
  return {
    storageMode: loaded.storageMode,
    storageError: loaded.error,
    selectedCompareIds: Array.isArray(saved.selectedCompareIds)
      ? saved.selectedCompareIds
      : defaultCompareIds,
    completedChecklistIds: Array.isArray(saved.completedChecklistIds)
      ? saved.completedChecklistIds
      : [],
    milestones: Array.isArray(saved.milestones) && saved.milestones.length > 0
      ? saved.milestones
      : DEFAULT_MILESTONES,
    observations: Array.isArray(saved.observations) ? saved.observations : [],
    privateNotes: Array.isArray(saved.privateNotes) ? saved.privateNotes : [],
  };
}

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function ScholarshipFeeWaiverComparison({
  records = OFFICIAL_BOARD_RECORDS,
  referenceDate = REFERENCE_DATE,
  workspaceKey = 'default',
  initialLoading = false,
  initialError = null,
}) {
  const [init] = useState(() =>
    createInitialLocalState(workspaceKey, DEFAULT_COMPARE_IDS),
  );

  const [activeTab, setActiveTab] = useState('disclosures');
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState(initialError || init.storageError);
  const [announcement, setAnnouncement] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [jurisdictionScope, setJurisdictionScope] = useState('all');
  const [instrumentType, setInstrumentType] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');

  // Persisted local lanes (strictly separate from official read-only records)
  const [selectedCompareIds, setSelectedCompareIds] = useState(
    init.selectedCompareIds,
  );
  const [completedChecklistIds, setCompletedChecklistIds] = useState(
    init.completedChecklistIds,
  );
  const [milestones, setMilestones] = useState(init.milestones);
  const [observations, setObservations] = useState(init.observations);
  const [privateNotes, setPrivateNotes] = useState(init.privateNotes);

  // Milestone draft inputs (ack ref + reason) keyed by milestone id
  const [milestoneDrafts, setMilestoneDrafts] = useState({});

  // Correction / observation reporting form state
  const [obsRecordId, setObsRecordId] = useState(records[0]?.id || '');
  const [obsCategory, setObsCategory] = useState('circular_updated');
  const [obsSummary, setObsSummary] = useState('');
  const [obsUrl, setObsUrl] = useState('');
  const [obsErrors, setObsErrors] = useState({});

  // Private note form state
  const [noteBoardCode, setNoteBoardCode] = useState('General');
  const [noteText, setNoteText] = useState('');
  const [noteError, setNoteError] = useState('');

  // Export options
  const [includePrivateInExport, setIncludePrivateInExport] = useState(false);

  const tabRefs = useRef({});
  const obsSummaryRef = useRef(null);

  useEffect(() => {
    if (loadError) return;
    saveWorkspaceState(workspaceKey, {
      selectedCompareIds,
      completedChecklistIds,
      milestones,
      observations,
      privateNotes,
    });
  }, [
    loadError,
    workspaceKey,
    selectedCompareIds,
    completedChecklistIds,
    milestones,
    observations,
    privateNotes,
  ]);

  const conflictMap = useMemo(
    () => detectRecordConflicts(records, observations),
    [records, observations],
  );

  const validationMap = useMemo(() => {
    const map = {};
    for (const rec of records) {
      map[rec.id] = validateSourceRecord(rec, {
        referenceDate,
        staleAfterDays: STALE_AFTER_DAYS,
      });
    }
    return map;
  }, [records, referenceDate]);

  const filteredRecords = useMemo(
    () =>
      filterBoardRecords(
        records,
        { query, jurisdictionScope, instrumentType, healthFilter },
        { conflicts: conflictMap, referenceDate },
      ),
    [
      records,
      query,
      jurisdictionScope,
      instrumentType,
      healthFilter,
      conflictMap,
      referenceDate,
    ],
  );

  const comparedRecords = useMemo(
    () => records.filter((rec) => selectedCompareIds.includes(rec.id)),
    [records, selectedCompareIds],
  );

  const checklistProgress = useMemo(
    () => getChecklistProgress(completedChecklistIds, DEFAULT_CHECKLIST_ITEMS),
    [completedChecklistIds],
  );

  const summaryCounts = useMemo(() => {
    let staleCount = 0;
    let conflictCount = 0;
    let validCurrentCount = 0;
    for (const rec of records) {
      const val = validationMap[rec.id];
      const conf = conflictMap[rec.id];
      const health = getRecordHealth(rec, val, conf);
      if (val?.isStale) staleCount += 1;
      if (conf?.hasConflict || conf?.hasUnverifiedFlag) conflictCount += 1;
      if (health.id === 'verified_current') validCurrentCount += 1;
    }
    return {
      total: records.length,
      validCurrentCount,
      staleCount,
      conflictCount,
    };
  }, [records, validationMap, conflictMap]);

  const textExportPreview = useMemo(
    () =>
      buildTextExport({
        comparedRecords,
        checklistItems: DEFAULT_CHECKLIST_ITEMS,
        completedChecklistIds,
        milestones,
        observations,
        privateNotes,
        includePrivateNotes: includePrivateInExport,
        referenceDate,
      }),
    [
      comparedRecords,
      completedChecklistIds,
      milestones,
      observations,
      privateNotes,
      includePrivateInExport,
      referenceDate,
    ],
  );

  function announce(message) {
    setAnnouncement(message);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  function resetFilters() {
    setQuery('');
    setJurisdictionScope('all');
    setInstrumentType('all');
    setHealthFilter('all');
    announce('All search and facet filters reset.');
  }

  function toggleCompare(recordId, boardCode) {
    setSelectedCompareIds((prev) => {
      if (prev.includes(recordId)) {
        announce(`Removed ${boardCode} from side-by-side comparison.`);
        return prev.filter((id) => id !== recordId);
      }
      announce(`Added ${boardCode} to side-by-side comparison.`);
      return [...prev, recordId];
    });
  }

  function openReportForRecord(recordId, boardCode) {
    setObsRecordId(recordId);
    setObsCategory('conflicting_notice');
    setActiveTab('observations');
    announce(`Correction report form pre-filled for ${boardCode}.`);
    setTimeout(() => {
      obsSummaryRef.current?.focus();
    }, 0);
  }

  function toggleChecklistItem(itemId) {
    setCompletedChecklistIds((prev) => {
      const exists = prev.includes(itemId);
      const next = exists ? prev.filter((id) => id !== itemId) : [...prev, itemId];
      announce(
        `Checklist updated: ${next.length} of ${DEFAULT_CHECKLIST_ITEMS.length} items completed.`,
      );
      return next;
    });
  }

  function updateMilestoneDraft(milestoneId, field, value) {
    setMilestoneDrafts((prev) => ({
      ...prev,
      [milestoneId]: { ...(prev[milestoneId] || {}), [field]: value },
    }));
  }

  function handleMilestoneTransition(milestoneId, nextStatus) {
    const draft = milestoneDrafts[milestoneId] || {};
    setMilestones((prev) =>
      prev.map((ms) => {
        if (ms.id !== milestoneId) return ms;
        const result = transitionMilestoneStatus(ms, nextStatus, {
          reason: draft.reason || '',
          ackRef: draft.ackRef || '',
        });
        if (!result.ok) {
          announce(result.error);
          return ms;
        }
        announce(
          `Milestone "${ms.title}" updated to ${MILESTONE_STATUS_LABELS[nextStatus]}.`,
        );
        return result.milestone;
      }),
    );
    setMilestoneDrafts((prev) => ({
      ...prev,
      [milestoneId]: { reason: '', ackRef: '' },
    }));
  }

  function handleSubmitObservation(event) {
    event.preventDefault();
    const result = createCorrectionObservation(
      {
        recordId: obsRecordId,
        category: obsCategory,
        summary: obsSummary,
        sourceUrl: obsUrl,
      },
      records,
    );
    if (!result.ok) {
      setObsErrors(result.errors);
      announce('Correction report could not be submitted. Please check the highlighted fields.');
      return;
    }
    setObsErrors({});
    setObservations((prev) => [result.observation, ...prev]);
    setObsSummary('');
    setObsUrl('');
    if (result.sensitiveRedacted) {
      const labels = result.sensitiveFindings.map((f) => f.label).join(', ');
      announce(
        `Unverified observation saved with automatic privacy redaction (${labels}). Not labeled as an official finding.`,
      );
    } else {
      announce(
        'Unverified observation saved separately from official disclosures. It is not an official finding.',
      );
    }
  }

  function handleObservationTransition(obsId, nextStatus) {
    setObservations((prev) =>
      prev.map((obs) => {
        if (obs.id !== obsId) return obs;
        const res = transitionObservationStatus(obs, nextStatus);
        if (!res.ok) {
          announce(res.error);
          return obs;
        }
        announce(
          `Observation review status updated to ${OBSERVATION_STATUS_LABELS[nextStatus]} (still unverified).`,
        );
        return res.observation;
      }),
    );
  }

  function handleAddPrivateNote(event) {
    event.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) {
      setNoteError('Enter a note before saving to this device.');
      return;
    }
    setNoteError('');
    const scanned = scanAndRedactSensitiveText(trimmed);
    const note = {
      id: `note-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      lane: 'private_note',
      boardCode: noteBoardCode,
      text: scanned.redacted,
      hadRedaction: scanned.hasSensitive,
      createdAt: new Date().toISOString(),
    };
    setPrivateNotes((prev) => [note, ...prev]);
    setNoteText('');
    announce(
      scanned.hasSensitive
        ? 'Private note saved on this device with sensitive identifiers automatically redacted.'
        : 'Private note saved on this device only.',
    );
  }

  function handleDeletePrivateNote(noteId) {
    setPrivateNotes((prev) => prev.filter((n) => n.id !== noteId));
    announce('Private note deleted from local device state.');
  }

  function handleResetLocalWorkspace() {
    clearWorkspaceState(workspaceKey);
    setSelectedCompareIds(DEFAULT_COMPARE_IDS);
    setCompletedChecklistIds([]);
    setMilestones(DEFAULT_MILESTONES);
    setObservations([]);
    setPrivateNotes([]);
    setLoadError(null);
    announce('Local workspace data cleared. Official disclosures remain intact.');
  }

  function handleRetryLoad() {
    setLoadError(null);
    setIsLoading(false);
    announce('Workspace recovered and displaying official disclosure catalog.');
  }

  function handleDownloadText() {
    triggerDownload(
      textExportPreview,
      'scholarship-fee-waiver-comparison.txt',
      'text/plain;charset=utf-8',
    );
    announce('Plain-text checklist summary downloaded.');
  }

  function handleDownloadJson() {
    const jsonContent = buildJsonExport({
      comparedRecords,
      checklistItems: DEFAULT_CHECKLIST_ITEMS,
      completedChecklistIds,
      milestones,
      observations,
      privateNotes,
      includePrivateNotes: includePrivateInExport,
      referenceDate,
    });
    triggerDownload(
      jsonContent,
      'scholarship-fee-waiver-comparison.json',
      'application/json;charset=utf-8',
    );
    announce('Structured JSON summary downloaded.');
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <main className="ssfw-workspace" id="ssfw-main">
      <a href="#ssfw-content" className="ssfw-skip-link">
        Skip to comparison workspace
      </a>

      <div className="container">
        <header className="ssfw-header">
          <Link to="/learn" className="ssfw-back-link">
            ← Back to Learn tools
          </Link>
          <p className="ssfw-kicker">
            Education Boards · Scholarships &amp; Fee Waivers
          </p>
          <h1>Public School Scholarship &amp; Fee Waiver Rule Comparison</h1>
          <p className="ssfw-lead">
            Compare official education board disclosures across jurisdictions,
            track versioned circulars and freshness flags, separate verified
            official records from unverified observations and private notes, and
            prepare printable follow-up checklists.
          </p>

          <div className="ssfw-callout ssfw-callout--authority" role="note">
            <strong>Does not replace the responsible authority:</strong>{' '}
            {NON_REPLACEMENT_NOTICE}
          </div>

          <div className="ssfw-callout ssfw-callout--privacy" role="note">
            <strong>Privacy &amp; reliability:</strong> {PRIVACY_NOTICE}
          </div>

          <div className="ssfw-callout ssfw-callout--warn" role="note">
            <strong>Non-fabrication policy:</strong> {NON_FABRICATION_NOTICE}
          </div>

          <div className="ssfw-lane-legend" aria-label="Data separation lanes">
            <span className="ssfw-badge ssfw-badge--official">
              Lane A · Verified Official Disclosures (Read-only)
            </span>
            <span className="ssfw-badge ssfw-badge--observation">
              Lane B · Unverified User Observations (Not Official)
            </span>
            <span className="ssfw-badge ssfw-badge--private">
              Lane C · Private Notes (Device-only, Excluded from Default Export)
            </span>
          </div>

          <div className="ssfw-stats-row" aria-label="Catalog verification summary">
            <div className="ssfw-stat-card">
              <strong>{summaryCounts.total}</strong>
              <span>Official board / framework records</span>
            </div>
            <div className="ssfw-stat-card">
              <strong>{summaryCounts.validCurrentCount}</strong>
              <span>Verified current (≤{STALE_AFTER_DAYS} days)</span>
            </div>
            <div className="ssfw-stat-card">
              <strong>{summaryCounts.staleCount}</strong>
              <span>Flagged stale (&gt;{STALE_AFTER_DAYS} days)</span>
            </div>
            <div className="ssfw-stat-card">
              <strong>{summaryCounts.conflictCount}</strong>
              <span>Overlap / conflict / open report</span>
            </div>
            <div className="ssfw-stat-card">
              <strong>{comparedRecords.length}</strong>
              <span>Selected for comparison</span>
            </div>
          </div>
        </header>

        <p className="ssfw-live-region" role="status" aria-live="polite">
          {announcement}
        </p>

        {loadError && (
          <div className="ssfw-error-state" role="alert">
            <h2>Workspace data notice</h2>
            <p>{loadError}</p>
            <div className="ssfw-btn-row" style={{ justifyContent: 'center' }}>
              <button type="button" className="ssfw-btn" onClick={handleRetryLoad}>
                Dismiss &amp; continue
              </button>
              <button
                type="button"
                className="ssfw-btn ssfw-btn--danger"
                onClick={handleResetLocalWorkspace}
              >
                Reset local saved data
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <section className="ssfw-loading-state" role="status" aria-busy="true">
            <h2>Loading education board disclosures…</h2>
            <p>
              Preparing official source metadata, freshness checks, and local
              checklist state.
            </p>
          </section>
        ) : (
          <div id="ssfw-content">
            <div
              className="ssfw-tabs"
              role="tablist"
              aria-label="Scholarship and fee waiver comparison sections"
            >
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`ssfw-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`ssfw-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  className="ssfw-tab"
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                  {tab.id === 'compare' ? ` (${comparedRecords.length})` : ''}
                  {tab.id === 'observations' && observations.length > 0
                    ? ` (${observations.length})`
                    : ''}
                </button>
              ))}
            </div>

            {/* TAB 1: OFFICIAL DISCLOSURES */}
            <section
              id="ssfw-panel-disclosures"
              role="tabpanel"
              aria-labelledby="ssfw-tab-disclosures"
              hidden={activeTab !== 'disclosures'}
            >
              <h2>
                Verified Official Disclosures{' '}
                <span className="ssfw-badge ssfw-badge--official">
                  Official Catalog · Reference {referenceDate}
                </span>
              </h2>

              <div className="ssfw-filters" role="search" aria-label="Filter education board disclosures">
                <div className="ssfw-field">
                  <label htmlFor="ssfw-search">Search boards, rules, or authorities</label>
                  <input
                    id="ssfw-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g., CBSE, Delhi, reimbursement, NSP…"
                  />
                </div>

                <div className="ssfw-field">
                  <label htmlFor="ssfw-scope">Jurisdiction scope</label>
                  <select
                    id="ssfw-scope"
                    value={jurisdictionScope}
                    onChange={(e) => setJurisdictionScope(e.target.value)}
                  >
                    {JURISDICTION_SCOPES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ssfw-field">
                  <label htmlFor="ssfw-instrument">Instrument type</label>
                  <select
                    id="ssfw-instrument"
                    value={instrumentType}
                    onChange={(e) => setInstrumentType(e.target.value)}
                  >
                    <option value="all">All Instrument Types</option>
                    {INSTRUMENT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ssfw-field">
                  <label htmlFor="ssfw-health">Verification &amp; freshness</label>
                  <select
                    id="ssfw-health"
                    value={healthFilter}
                    onChange={(e) => setHealthFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="verified_current">Verified Current</option>
                    <option value="stale">Stale (&gt;{STALE_AFTER_DAYS} days)</option>
                    <option value="conflicting">Conflicting / Open Report</option>
                  </select>
                </div>
              </div>

              {filteredRecords.length === 0 ? (
                <div className="ssfw-empty-state" role="status">
                  <h3>No education board records match your filters</h3>
                  <p>
                    Try broadening your search term or resetting the jurisdiction,
                    instrument type, and verification status filters.
                  </p>
                  <button
                    type="button"
                    className="ssfw-btn ssfw-btn--secondary"
                    onClick={resetFilters}
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                <div className="ssfw-card-grid">
                  {filteredRecords.map((rec) => {
                    const validation = validationMap[rec.id];
                    const conflictInfo = conflictMap[rec.id];
                    const health = getRecordHealth(rec, validation, conflictInfo);
                    const isSelected = selectedCompareIds.includes(rec.id);

                    return (
                      <article
                        key={rec.id}
                        className={`ssfw-card${isSelected ? ' ssfw-card--selected' : ''}`}
                      >
                        <div className="ssfw-card-header">
                          <div>
                            <span className="ssfw-badge ssfw-badge--official">
                              Official · {rec.boardCode}
                            </span>{' '}
                            <span className={`ssfw-badge ssfw-badge--${health.tone}`}>
                              {health.label}
                            </span>
                            <h3>{rec.ruleTitle}</h3>
                          </div>
                        </div>

                        <dl className="ssfw-meta-grid">
                          <div>
                            <dt>Board / Framework</dt>
                            <dd>{rec.boardName}</dd>
                          </div>
                          <div>
                            <dt>Jurisdiction</dt>
                            <dd>{rec.jurisdiction}</dd>
                          </div>
                          <div>
                            <dt>Instrument Type</dt>
                            <dd>{formatInstrumentLabel(rec.instrumentType)}</dd>
                          </div>
                          <div>
                            <dt>Classes Covered</dt>
                            <dd>{rec.classesCovered}</dd>
                          </div>
                          <div>
                            <dt>Version / Academic Year</dt>
                            <dd>
                              {rec.version} ({rec.academicYear})
                            </dd>
                          </div>
                          <div>
                            <dt>Effective / Published</dt>
                            <dd>
                              {rec.effectiveDate}
                              {rec.publicationDate
                                ? ` (pub. ${rec.publicationDate})`
                                : ''}
                            </dd>
                          </div>
                          <div>
                            <dt>Last Verified</dt>
                            <dd>{rec.lastVerifiedDate}</dd>
                          </div>
                          <div>
                            <dt>Fee / Deadline Figures</dt>
                            <dd>Not stated here — confirm active circular</dd>
                          </div>
                        </dl>

                        <p>
                          <strong>Official source:</strong>{' '}
                          <a
                            href={rec.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ssfw-source-link"
                          >
                            {rec.sourceTitle}
                          </a>
                          <br />
                          <small>{rec.sourceUrl}</small>
                        </p>

                        {(validation.warnings.length > 0 ||
                          conflictInfo.reasons.length > 0) && (
                          <div className="ssfw-callout ssfw-callout--warn" role="note">
                            <strong>Data hygiene flags:</strong>
                            <ul className="ssfw-sublist">
                              {validation.warnings.map((w, i) => (
                                <li key={`w-${i}`}>{w}</li>
                              ))}
                              {conflictInfo.reasons.map((r, i) => (
                                <li key={`c-${i}`}>{r}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <p>{rec.eligibilitySummary}</p>
                        <p>
                          <small>
                            <strong>Jurisdiction boundary:</strong> {rec.ruleScopeNote}
                          </small>
                        </p>

                        <details className="ssfw-details">
                          <summary>
                            Authority ownership, stages, notices, dependencies &amp; versions
                          </summary>
                          <div style={{ marginTop: '0.5rem' }}>
                            <p>
                              <strong>Issuing authority:</strong>{' '}
                              {rec.authorityOwnership.issuingAuthority}
                              <br />
                              <strong>Nodal office:</strong>{' '}
                              {rec.authorityOwnership.nodalOffice}
                              <br />
                              <strong>Verification body:</strong>{' '}
                              {rec.authorityOwnership.verificationBody}
                              <br />
                              <strong>Grievance route:</strong>{' '}
                              {rec.authorityOwnership.grievanceRoute}
                            </p>

                            <strong>Process stages:</strong>
                            <ol className="ssfw-sublist">
                              {rec.processStages.map((st) => (
                                <li key={st.stageId}>
                                  <strong>{st.label}</strong> ({st.owner}) —{' '}
                                  {st.terminology}
                                </li>
                              ))}
                            </ol>

                            <strong>Notices &amp; disclosures:</strong>
                            <ul className="ssfw-sublist">
                              {rec.notices.map((n) => (
                                <li key={n.noticeId}>
                                  <strong>{n.title}</strong> [{n.status}, {n.date}] —{' '}
                                  {n.referenceLabel}. {n.summary}
                                </li>
                              ))}
                            </ul>

                            <strong>Typical dependencies:</strong>
                            <ul className="ssfw-sublist">
                              {rec.dependencies.map((depKey) => (
                                <li key={depKey}>
                                  {DEPENDENCY_LIBRARY[depKey] || depKey}
                                </li>
                              ))}
                            </ul>

                            <strong>Version history:</strong>
                            <ul className="ssfw-sublist">
                              {rec.versionHistory.map((vh) => (
                                <li key={vh.version}>
                                  <code>{vh.version}</code> (eff. {vh.effectiveDate},{' '}
                                  {vh.status}) — {vh.summary}
                                </li>
                              ))}
                            </ul>

                            {rec.secondarySources?.length > 0 && (
                              <>
                                <strong>Additional official portals:</strong>
                                <ul className="ssfw-sublist">
                                  {rec.secondarySources.map((sec) => (
                                    <li key={sec.url}>
                                      <a
                                        href={sec.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="ssfw-source-link"
                                      >
                                        {sec.title}
                                      </a>
                                    </li>
                                  ))}
                                </ul>
                              </>
                            )}
                          </div>
                        </details>

                        <div className="ssfw-btn-row ssfw-no-print">
                          <button
                            type="button"
                            className={`ssfw-btn${isSelected ? '' : ' ssfw-btn--secondary'}`}
                            aria-pressed={isSelected}
                            onClick={() => toggleCompare(rec.id, rec.boardCode)}
                          >
                            {isSelected ? 'Selected for comparison' : 'Add to compare'}
                          </button>
                          <button
                            type="button"
                            className="ssfw-btn ssfw-btn--secondary"
                            onClick={() => openReportForRecord(rec.id, rec.boardCode)}
                          >
                            Report correction / discrepancy
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* TAB 2: SIDE-BY-SIDE COMPARISON */}
            <section
              id="ssfw-panel-compare"
              role="tabpanel"
              aria-labelledby="ssfw-tab-compare"
              hidden={activeTab !== 'compare'}
            >
              <h2>Side-by-Side Board &amp; Rule Comparison</h2>
              <p>
                Comparing rules across jurisdictions highlights where authority,
                instrument type, or active-year verification differs. Never assume
                one board&apos;s rule applies in another board or state.
              </p>

              {comparedRecords.length === 0 ? (
                <div className="ssfw-empty-state">
                  <h3>No education boards selected</h3>
                  <p>
                    Select one or more boards from the Official Disclosures tab to
                    compare them side by side.
                  </p>
                  <button
                    type="button"
                    className="ssfw-btn"
                    onClick={() => setActiveTab('disclosures')}
                  >
                    Browse Official Disclosures
                  </button>
                </div>
              ) : (
                <div className="ssfw-table-wrap">
                  <table className="ssfw-table">
                    <caption>
                      Jurisdiction-specific scholarship, waiver, and fee-rule comparison
                      ({comparedRecords.length} selected)
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Comparison Field</th>
                        {comparedRecords.map((rec) => (
                          <th key={rec.id} scope="col">
                            {rec.boardCode} — {rec.jurisdiction}
                            <div className="ssfw-no-print" style={{ marginTop: '0.35rem' }}>
                              <button
                                type="button"
                                className="ssfw-btn ssfw-btn--secondary"
                                style={{ padding: '0.2rem 0.55rem', fontSize: '0.78rem' }}
                                onClick={() => toggleCompare(rec.id, rec.boardCode)}
                              >
                                Remove
                              </button>
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">Board / Framework</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>{rec.boardName}</td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Instrument Type</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            {formatInstrumentLabel(rec.instrumentType)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Classes Covered</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>{rec.classesCovered}</td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Version &amp; Academic Year</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            {rec.version} ({rec.academicYear})
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Effective / Last Verified</th>
                        {comparedRecords.map((rec) => {
                          const health = getRecordHealth(
                            rec,
                            validationMap[rec.id],
                            conflictMap[rec.id],
                          );
                          return (
                            <td key={rec.id}>
                              Eff: {rec.effectiveDate}
                              <br />
                              Verified: {rec.lastVerifiedDate}
                              <br />
                              <span className={`ssfw-badge ssfw-badge--${health.tone}`}>
                                {health.label}
                              </span>
                            </td>
                          );
                        })}
                      </tr>
                      <tr>
                        <th scope="row">Official Source</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            <a
                              href={rec.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ssfw-source-link"
                            >
                              {rec.sourceTitle}
                            </a>
                            <br />
                            <small>{rec.sourceUrl}</small>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Issuing &amp; Nodal Authority</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            <strong>{rec.authorityOwnership.issuingAuthority}</strong>
                            <br />
                            Nodal: {rec.authorityOwnership.nodalOffice}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Dependencies</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            <ul className="ssfw-sublist">
                              {rec.dependencies.map((d) => (
                                <li key={d}>{DEPENDENCY_LIBRARY[d] || d}</li>
                              ))}
                            </ul>
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Fees &amp; Deadlines</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            <em>Not stated in static catalog.</em> {rec.deadlineNote}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row">Scope / Conflict Note</th>
                        {comparedRecords.map((rec) => (
                          <td key={rec.id}>
                            {rec.ruleScopeNote}
                            {conflictMap[rec.id]?.reasons?.length > 0 && (
                              <ul className="ssfw-sublist">
                                {conflictMap[rec.id].reasons.map((reason, idx) => (
                                  <li key={idx}>
                                    <strong>Flag:</strong> {reason}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* TAB 3: CHECKLIST, MILESTONES & STATUS HISTORY */}
            <section
              id="ssfw-panel-checklist"
              role="tabpanel"
              aria-labelledby="ssfw-tab-checklist"
              hidden={activeTab !== 'checklist'}
            >
              <h2>
                Follow-Up Checklist &amp; Milestones{' '}
                <span className="ssfw-badge ssfw-badge--private">
                  Local Device Progress
                </span>
              </h2>
              <p>
                Checklist progress:{' '}
                <strong>
                  {checklistProgress.completed}/{checklistProgress.total} (
                  {checklistProgress.percent}%)
                </strong>
              </p>
              <div
                className="ssfw-progress-track"
                role="progressbar"
                aria-valuenow={checklistProgress.percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Follow-up checklist completion"
              >
                <div
                  className="ssfw-progress-fill"
                  style={{ width: `${checklistProgress.percent}%` }}
                />
              </div>

              <ul className="ssfw-checklist">
                {DEFAULT_CHECKLIST_ITEMS.map((item) => {
                  const checked = completedChecklistIds.includes(item.id);
                  return (
                    <li key={item.id} className="ssfw-checklist-item">
                      <input
                        id={`chk-${item.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleChecklistItem(item.id)}
                      />
                      <label htmlFor={`chk-${item.id}`}>
                        <span className="ssfw-badge ssfw-badge--muted">
                          {item.category}
                        </span>{' '}
                        {item.label}
                      </label>
                    </li>
                  );
                })}
              </ul>

              <h3 style={{ marginTop: '1.5rem' }}>
                Follow-Up Milestones &amp; Status History
              </h3>
              <p>
                Move milestones only along valid workflow transitions. Do not enter
                full identity numbers, OTPs, or passwords in notes or references —
                acknowledgement numbers are masked in exports.
              </p>

              {milestones.map((ms) => {
                const draft = milestoneDrafts[ms.id] || {};
                const allowedNext = MILESTONE_TRANSITIONS[ms.status] || [];

                return (
                  <article key={ms.id} className="ssfw-milestone-card">
                    <div className="ssfw-card-header">
                      <div>
                        <h4>{ms.title}</h4>
                        <small>
                          Owner: {ms.ownerRole} · Dependency: {ms.dependency}
                        </small>
                      </div>
                      <span
                        className={`ssfw-badge ssfw-badge--${
                          ms.status === 'completed'
                            ? 'ok'
                            : ms.status === 'blocked'
                              ? 'error'
                              : ms.status === 'awaiting_authority'
                                ? 'warn'
                                : 'info'
                        }`}
                      >
                        {MILESTONE_STATUS_LABELS[ms.status] || ms.status}
                      </span>
                    </div>
                    <p>
                      {ms.targetNote}
                      {ms.maskedAckRef && (
                        <>
                          <br />
                          <strong>Masked acknowledgement ref:</strong>{' '}
                          <code>{ms.maskedAckRef}</code>
                        </>
                      )}
                    </p>

                    <div className="ssfw-filters ssfw-no-print" style={{ marginBottom: '0.6rem' }}>
                      <div className="ssfw-field">
                        <label htmlFor={`ms-reason-${ms.id}`}>
                          Transition note (sensitive values auto-redacted)
                        </label>
                        <input
                          id={`ms-reason-${ms.id}`}
                          type="text"
                          value={draft.reason || ''}
                          onChange={(e) =>
                            updateMilestoneDraft(ms.id, 'reason', e.target.value)
                          }
                          placeholder="e.g., Checked active portal circular"
                        />
                      </div>
                      <div className="ssfw-field">
                        <label htmlFor={`ms-ack-${ms.id}`}>
                          Optional acknowledgement ref (stored masked)
                        </label>
                        <input
                          id={`ms-ack-${ms.id}`}
                          type="text"
                          value={draft.ackRef || ''}
                          onChange={(e) =>
                            updateMilestoneDraft(ms.id, 'ackRef', e.target.value)
                          }
                          placeholder="e.g., ENQ-2026-4418"
                        />
                      </div>
                    </div>

                    <div className="ssfw-btn-row ssfw-no-print">
                      <span>Move status to:</span>
                      {allowedNext.map((next) => (
                        <button
                          key={next}
                          type="button"
                          className="ssfw-btn ssfw-btn--secondary"
                          onClick={() => handleMilestoneTransition(ms.id, next)}
                        >
                          {MILESTONE_STATUS_LABELS[next]}
                        </button>
                      ))}
                    </div>

                    <details className="ssfw-details" style={{ marginTop: '0.6rem' }}>
                      <summary>
                        Status history ({ms.history?.length || 0} transitions)
                      </summary>
                      {ms.history?.length > 0 ? (
                        <ul className="ssfw-history-list">
                          {ms.history.map((evt) => (
                            <li key={evt.id}>
                              <strong>
                                {MILESTONE_STATUS_LABELS[evt.fromStatus] || evt.fromStatus}{' '}
                                → {MILESTONE_STATUS_LABELS[evt.toStatus] || evt.toStatus}
                              </strong>{' '}
                              <small>({evt.at})</small> — {evt.reason}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>No transitions recorded yet.</p>
                      )}
                    </details>
                  </article>
                );
              })}
            </section>

            {/* TAB 4: TERMINOLOGY & GOVERNANCE */}
            <section
              id="ssfw-panel-terminology"
              role="tabpanel"
              aria-labelledby="ssfw-tab-terminology"
              hidden={activeTab !== 'terminology'}
            >
              <h2>Instrument Distinctions &amp; Status Terminology</h2>
              <p>
                Education boards and welfare portals use distinct terms that must
                not be treated as interchangeable.
              </p>

              <h3>Instrument Types</h3>
              <div className="ssfw-card-grid">
                {INSTRUMENT_TYPES.map((inst) => (
                  <article key={inst.id} className="ssfw-card">
                    <h4>{inst.label}</h4>
                    <p>{inst.definition}</p>
                  </article>
                ))}
              </div>

              <h3 style={{ marginTop: '1.5rem' }}>Status Terminology Glossary</h3>
              <div className="ssfw-card-grid">
                {STATUS_TERMINOLOGY.map((term) => (
                  <article key={term.id} className="ssfw-card">
                    <h4>{term.label}</h4>
                    <p>{term.meaning}</p>
                    <p>
                      <small>
                        <strong>Action note:</strong> {term.caution}
                      </small>
                    </p>
                  </article>
                ))}
              </div>
            </section>

            {/* TAB 5: OBSERVATIONS & PRIVATE NOTES */}
            <section
              id="ssfw-panel-observations"
              role="tabpanel"
              aria-labelledby="ssfw-tab-observations"
              hidden={activeTab !== 'observations'}
            >
              <h2>Separated Observation Reports &amp; Private Notes</h2>
              <div className="ssfw-dual-lane">
                {/* Lane B: Unverified User Observations */}
                <div className="ssfw-lane-panel">
                  <span className="ssfw-badge ssfw-badge--observation">
                    Lane B · Unverified User Observations (Not Official)
                  </span>
                  <h3>Correction &amp; Discrepancy Reporting Flow</h3>
                  <p>
                    Flag stale links, newly published circulars, or conflicting
                    board/state rules. Submitted reports are stored locally as{' '}
                    <strong>unverified observations</strong> and are never labeled
                    as official findings.
                  </p>

                  <form onSubmit={handleSubmitObservation} noValidate>
                    <div className="ssfw-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="ssfw-obs-record">Related official record</label>
                      <select
                        id="ssfw-obs-record"
                        value={obsRecordId}
                        onChange={(e) => setObsRecordId(e.target.value)}
                        aria-invalid={Boolean(obsErrors.recordId)}
                      >
                        {records.map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.boardCode} — {rec.jurisdiction}
                          </option>
                        ))}
                      </select>
                      {obsErrors.recordId && (
                        <p className="ssfw-field-error" role="alert">
                          {obsErrors.recordId}
                        </p>
                      )}
                    </div>

                    <div className="ssfw-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="ssfw-obs-category">Report category</label>
                      <select
                        id="ssfw-obs-category"
                        value={obsCategory}
                        onChange={(e) => setObsCategory(e.target.value)}
                      >
                        {OBSERVATION_CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ssfw-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="ssfw-obs-summary">
                        Factual observation (never enter Aadhaar, OTP, phone, or email)
                      </label>
                      <textarea
                        id="ssfw-obs-summary"
                        ref={obsSummaryRef}
                        value={obsSummary}
                        onChange={(e) => setObsSummary(e.target.value)}
                        aria-invalid={Boolean(obsErrors.summary)}
                        aria-describedby={
                          obsErrors.summary ? 'ssfw-obs-summary-err' : undefined
                        }
                        placeholder="Describe what appears outdated, broken, or conflicting…"
                      />
                      {obsErrors.summary && (
                        <p
                          id="ssfw-obs-summary-err"
                          className="ssfw-field-error"
                          role="alert"
                        >
                          {obsErrors.summary}
                        </p>
                      )}
                    </div>

                    <div className="ssfw-field" style={{ marginBottom: '0.75rem' }}>
                      <label htmlFor="ssfw-obs-url">
                        Optional official HTTPS link supporting this report
                      </label>
                      <input
                        id="ssfw-obs-url"
                        type="url"
                        value={obsUrl}
                        onChange={(e) => setObsUrl(e.target.value)}
                        aria-invalid={Boolean(obsErrors.sourceUrl)}
                        aria-describedby={
                          obsErrors.sourceUrl ? 'ssfw-obs-url-err' : undefined
                        }
                        placeholder="https://www.cbse.gov.in"
                      />
                      {obsErrors.sourceUrl && (
                        <p
                          id="ssfw-obs-url-err"
                          className="ssfw-field-error"
                          role="alert"
                        >
                          {obsErrors.sourceUrl}
                        </p>
                      )}
                    </div>

                    <button type="submit" className="ssfw-btn">
                      Submit unverified observation
                    </button>
                  </form>

                  <h4 style={{ marginTop: '1.25rem' }}>
                    Submitted Observations ({observations.length})
                  </h4>
                  {observations.length === 0 ? (
                    <div className="ssfw-empty-state">
                      <p>
                        No unverified user observations submitted yet. Official
                        disclosures remain unaffected.
                      </p>
                    </div>
                  ) : (
                    observations.map((obs) => (
                      <article key={obs.id} className="ssfw-milestone-card">
                        <span className="ssfw-badge ssfw-badge--observation">
                          UNVERIFIED · NOT AN OFFICIAL FINDING
                        </span>{' '}
                        <span className="ssfw-badge ssfw-badge--muted">
                          {OBSERVATION_STATUS_LABELS[obs.status] || obs.status}
                        </span>
                        <p style={{ marginTop: '0.45rem' }}>
                          <strong>
                            {obs.boardCode} ({obs.jurisdiction})
                          </strong>{' '}
                          — {formatCategoryLabel(obs.category)}
                        </p>
                        <p>{obs.summary}</p>
                        {obs.citedUrl && (
                          <p>
                            <small>
                              Cited URL:{' '}
                              <a
                                href={obs.citedUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ssfw-source-link"
                              >
                                {obs.citedUrl}
                              </a>
                            </small>
                          </p>
                        )}
                        <div className="ssfw-btn-row ssfw-no-print">
                          {(OBSERVATION_TRANSITIONS[obs.status] || []).map((next) => (
                            <button
                              key={next}
                              type="button"
                              className="ssfw-btn ssfw-btn--secondary"
                              onClick={() => handleObservationTransition(obs.id, next)}
                            >
                              Mark: {OBSERVATION_STATUS_LABELS[next]}
                            </button>
                          ))}
                        </div>
                        <details className="ssfw-details" style={{ marginTop: '0.5rem' }}>
                          <summary>
                            Review history ({obs.history?.length || 0})
                          </summary>
                          <ul className="ssfw-history-list">
                            {(obs.history || []).map((h) => (
                              <li key={h.id}>
                                <strong>
                                  {h.fromStatus || 'new'} → {h.toStatus}
                                </strong>{' '}
                                <small>({h.at})</small> — {h.reason}
                              </li>
                            ))}
                          </ul>
                        </details>
                      </article>
                    ))
                  )}
                </div>

                {/* Lane C: Private Notes */}
                <div className="ssfw-lane-panel">
                  <span className="ssfw-badge ssfw-badge--private">
                    Lane C · Private Notes (Device-only)
                  </span>
                  <h3>Private Follow-Up Notes</h3>
                  <p>
                    Stored only on this device and <strong>excluded by default</strong>{' '}
                    from printable/text/JSON exports. Never enter OTPs, passwords,
                    bank accounts, Aadhaar, PAN, phone numbers, or emails.
                  </p>

                  <form onSubmit={handleAddPrivateNote} noValidate>
                    <div className="ssfw-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="ssfw-note-board">Board / tag</label>
                      <select
                        id="ssfw-note-board"
                        value={noteBoardCode}
                        onChange={(e) => setNoteBoardCode(e.target.value)}
                      >
                        <option value="General">General</option>
                        {records.map((rec) => (
                          <option key={rec.id} value={rec.boardCode}>
                            {rec.boardCode} — {rec.jurisdiction}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ssfw-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="ssfw-note-text">Private note</label>
                      <textarea
                        id="ssfw-note-text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        aria-invalid={Boolean(noteError)}
                        placeholder="Record questions to ask the school accounts office…"
                      />
                      {noteError && (
                        <p className="ssfw-field-error" role="alert">
                          {noteError}
                        </p>
                      )}
                    </div>

                    <button type="submit" className="ssfw-btn ssfw-btn--secondary">
                      Save private note locally
                    </button>
                  </form>

                  <h4 style={{ marginTop: '1.25rem' }}>
                    Saved Private Notes ({privateNotes.length})
                  </h4>
                  {privateNotes.length === 0 ? (
                    <div className="ssfw-empty-state">
                      <p>No private notes stored on this device.</p>
                    </div>
                  ) : (
                    privateNotes.map((note) => (
                      <article key={note.id} className="ssfw-milestone-card">
                        <span className="ssfw-badge ssfw-badge--private">
                          PRIVATE · DEVICE ONLY · {note.boardCode}
                        </span>
                        <p style={{ marginTop: '0.45rem' }}>{note.text}</p>
                        {note.hadRedaction && (
                          <p>
                            <small>
                              Sensitive identifier(s) were automatically redacted.
                            </small>
                          </p>
                        )}
                        <div className="ssfw-btn-row ssfw-no-print">
                          <button
                            type="button"
                            className="ssfw-btn ssfw-btn--danger"
                            onClick={() => handleDeletePrivateNote(note.id)}
                          >
                            Delete note
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </section>

            {/* TAB 6: PRINT & EXPORT */}
            <section
              id="ssfw-panel-export"
              role="tabpanel"
              aria-labelledby="ssfw-tab-export"
              hidden={activeTab !== 'export'}
            >
              <h2>Printable &amp; Exportable Checklist</h2>
              <p>
                Exports keep verified official disclosures, unverified user
                observations, and private notes strictly separate. Private notes
                are excluded by default and all text is redacted for sensitive
                identifiers.
              </p>

              <div className="ssfw-checklist-item ssfw-no-print" style={{ marginBottom: '0.9rem' }}>
                <input
                  id="ssfw-include-private"
                  type="checkbox"
                  checked={includePrivateInExport}
                  onChange={(e) => setIncludePrivateInExport(e.target.checked)}
                />
                <label htmlFor="ssfw-include-private">
                  Include redacted private notes in export (unchecked by default)
                </label>
              </div>

              <div className="ssfw-btn-row ssfw-no-print" style={{ marginBottom: '0.9rem' }}>
                <button type="button" className="ssfw-btn" onClick={handlePrint}>
                  Print checklist
                </button>
                <button
                  type="button"
                  className="ssfw-btn ssfw-btn--secondary"
                  onClick={handleDownloadText}
                >
                  Download .txt summary
                </button>
                <button
                  type="button"
                  className="ssfw-btn ssfw-btn--secondary"
                  onClick={handleDownloadJson}
                >
                  Download .json data
                </button>
                <button
                  type="button"
                  className="ssfw-btn ssfw-btn--danger"
                  onClick={handleResetLocalWorkspace}
                >
                  Clear local saved data
                </button>
              </div>

              <label htmlFor="ssfw-export-preview" style={{ fontWeight: 700 }}>
                Export preview (masked &amp; redacted)
              </label>
              <textarea
                id="ssfw-export-preview"
                readOnly
                className="ssfw-export-preview"
                aria-label="Checklist export preview"
                value={textExportPreview}
              />
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
