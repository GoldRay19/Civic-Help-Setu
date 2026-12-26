/**
 * @file DistrictLegalAidIntakeWorkspace.jsx
 * @description Accessible multi-step District Public Legal Aid Case Intake Readiness
 * and Referral Continuity Workspace (#5449).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_ESCALATION_PATHS,
  DOCUMENT_CATEGORIES,
  JURISDICTIONS,
  NON_DETERMINATION_NOTICE,
  NOTICE_TYPES,
  PRIVACY_SAFETY_NOTICE,
  RECORD_CLASSIFICATIONS,
  RESPONSIBLE_AUTHORITIES,
  SAMPLE_INTAKE_CASES,
  WORKFLOW_STAGES,
} from './catalog.js';
import {
  buildExportPayload,
  buildExportText,
  computeDocumentProgress,
  computeStageStatuses,
  filterItems,
  getAnnotatedSources,
  getGuidanceVersionSummary,
  getJurisdictionConfig,
  partitionRecordsByClass,
  toggleStageCompletion,
} from './intakeEngine.js';
import {
  isVerifiedOfficialUrl,
  maskCaseReference,
  sanitizeResidentText,
  scanSensitiveInput,
} from './privacy.js';
import { clearWorkspaceState, loadWorkspaceState, saveWorkspaceState } from './storage.js';
import './workspace.css';

const TABS = [
  { id: 'process', label: '1. Process & Intake' },
  { id: 'sources', label: '2. Sources & Guidance' },
  { id: 'documents', label: '3. Documents & Readiness' },
  { id: 'continuity', label: '4. Enquiry & Continuity' },
  { id: 'export', label: '5. Print & Export' },
];

const STATUS_LABELS = {
  verified: 'Verified',
  stale: 'Stale (>90d)',
  missing: 'Missing Metadata',
  conflicting: 'Conflicting',
  unavailable: 'Unavailable',
};

function createBlankCase(jurisdiction = 'national') {
  return {
    id: `draft-${Date.now()}`,
    title: 'New Legal Aid Intake Readiness Draft',
    jurisdiction,
    currentStageId: 'initial-enquiry',
    rawReference: '',
    matterCategory: '',
    authorityLabel: 'District Legal Services Authority (verify locally)',
    noticeType: 'clinic-slip',
    noticeDate: '',
    missingPages: false,
    officialRecordSummary: '',
    completedStageIds: [],
    checkedDocumentIds: [],
    observations: [],
    privateNotes: [],
    followUps: [],
  };
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export default function DistrictLegalAidIntakeWorkspace({
  initialCases = SAMPLE_INTAKE_CASES,
  initialStatus = 'ready',
  initialError = null,
  storageKey = 'default',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const hydrated = useMemo(() => {
    const loaded = loadWorkspaceState(storageKey);
    if (loaded.corrupt) {
      return {
        cases: initialCases,
        activeId: initialCases[0]?.id || '',
        extraSources: [],
        storageCorrupt: true,
        storageMode: loaded.storageMode,
      };
    }
    const savedCases = Array.isArray(loaded.state?.cases) ? loaded.state.cases : null;
    const resolvedCases = savedCases || initialCases;
    const savedActive = loaded.state?.activeId;
    const activeId =
      resolvedCases.find((c) => c.id === savedActive)?.id || resolvedCases[0]?.id || '';
    return {
      cases: resolvedCases,
      activeId,
      extraSources: Array.isArray(loaded.state?.extraSources) ? loaded.state.extraSources : [],
      storageCorrupt: false,
      storageMode: loaded.storageMode,
    };
    // Initial hydration intentionally runs once per mount/storageKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const [status, setStatus] = useState(initialStatus);
  const [errorMessage, setErrorMessage] = useState(
    initialError || (hydrated.storageCorrupt ? 'Saved browser draft could not be read. Showing default intake records.' : ''),
  );
  const [cases, setCases] = useState(hydrated.cases);
  const [activeCaseId, setActiveCaseId] = useState(hydrated.activeId);
  const [extraSources, setExtraSources] = useState(hydrated.extraSources);
  const [activeTab, setActiveTab] = useState('process');
  const [simulateUnavailable, setSimulateUnavailable] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  // Search / filter state
  const [stageQuery, setStageQuery] = useState('');
  const [sourceQuery, setSourceQuery] = useState('');
  const [sourceFlagFilter, setSourceFlagFilter] = useState('all');
  const [includeNationalSources, setIncludeNationalSources] = useState(true);
  const [docQuery, setDocQuery] = useState('');
  const [docStageFilter, setDocStageFilter] = useState('all');

  // Forms for custom source, resident observation, private note, and official follow-up
  const [srcForm, setSrcForm] = useState({
    title: '',
    url: '',
    slot: 'local_circular',
    version: '',
    effectiveDate: '',
    lastVerifiedDate: '',
  });
  const [obsInput, setObsInput] = useState('');
  const [refDraft, setRefDraft] = useState('');
  const [obsDate, setObsDate] = useState(referenceDate);
  const [noteInput, setNoteInput] = useState('');
  const [noteDate, setNoteDate] = useState(referenceDate);
  const [followUpForm, setFollowUpForm] = useState({
    date: referenceDate,
    stageId: 'scrutiny-assessment',
    recordClass: 'official',
    authority: '',
    summary: '',
  });

  // Export privacy options
  const [includeUnmaskedRef, setIncludeUnmaskedRef] = useState(false);
  const [includePrivateNotes, setIncludePrivateNotes] = useState(false);

  const tabRefs = useRef({});
  const activeCase = useMemo(
    () => cases.find((c) => c.id === activeCaseId) || cases[0] || null,
    [cases, activeCaseId],
  );

  useEffect(() => {
    saveWorkspaceState(storageKey, { cases, activeId: activeCaseId, extraSources });
  }, [storageKey, cases, activeCaseId, extraSources]);

  const jurisdictionConfig = getJurisdictionConfig(activeCase?.jurisdiction || 'national');
  const versionSummary = getGuidanceVersionSummary(jurisdictionConfig.id);

  const annotatedSources = useMemo(
    () =>
      getAnnotatedSources(jurisdictionConfig.id, {
        includeNational: includeNationalSources,
        extraSources: extraSources.filter(
          (s) => s.jurisdiction === jurisdictionConfig.id || s.jurisdiction === 'national',
        ),
        simulateUnavailable,
        referenceDate,
      }),
    [jurisdictionConfig.id, includeNationalSources, extraSources, simulateUnavailable, referenceDate],
  );

  const sourceStats = useMemo(() => {
    const counts = { verified: 0, stale: 0, missing: 0, conflicting: 0, unavailable: 0 };
    for (const s of annotatedSources) {
      if (Object.hasOwn(counts, s.overallStatus)) counts[s.overallStatus] += 1;
      for (const f of s.flags || []) {
        if (f !== s.overallStatus && Object.hasOwn(counts, f)) counts[f] += 1;
      }
    }
    return counts;
  }, [annotatedSources]);

  const stageSummary = useMemo(
    () => computeStageStatuses(activeCase?.completedStageIds || [], WORKFLOW_STAGES),
    [activeCase?.completedStageIds],
  );

  const filteredStages = useMemo(
    () => filterItems(stageSummary.stages, stageQuery),
    [stageSummary.stages, stageQuery],
  );

  const filteredSources = useMemo(
    () =>
      filterItems(annotatedSources, sourceQuery, {
        flag: sourceFlagFilter,
      }),
    [annotatedSources, sourceQuery, sourceFlagFilter],
  );

  const filteredDocs = useMemo(
    () =>
      filterItems(DOCUMENT_CATEGORIES, docQuery, {
        stageId: docStageFilter,
      }),
    [docQuery, docStageFilter],
  );

  const docProgress = useMemo(
    () => computeDocumentProgress(activeCase?.checkedDocumentIds || [], DOCUMENT_CATEGORIES),
    [activeCase?.checkedDocumentIds],
  );

  const partitionedRecords = useMemo(
    () => partitionRecordsByClass(activeCase || {}),
    [activeCase],
  );

  const liveObsScan = useMemo(() => sanitizeResidentText(obsInput), [obsInput]);
  const liveNoteScan = useMemo(() => scanSensitiveInput(noteInput), [noteInput]);
  const liveFollowUpScan = useMemo(() => sanitizeResidentText(followUpForm.summary), [followUpForm.summary]);

  const exportText = useMemo(
    () =>
      buildExportText({
        caseRecord: activeCase || {},
        jurisdictionConfig,
        sources: annotatedSources,
        includeUnmaskedRef,
        includePrivateNotes,
        referenceDate,
      }),
    [activeCase, jurisdictionConfig, annotatedSources, includeUnmaskedRef, includePrivateNotes, referenceDate],
  );

  function updateActiveCase(updater) {
    if (!activeCase) return;
    setCases((prev) =>
      prev.map((item) => (item.id === activeCase.id ? updater(item) : item)),
    );
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  function handleCreateBlankCase() {
    const draft = createBlankCase(activeCase?.jurisdiction || 'national');
    setCases((prev) => [...prev, draft]);
    setActiveCaseId(draft.id);
    setRefDraft('');
    setErrorMessage('');
    setStatus('ready');
    setAnnouncement('Created a new blank local intake draft. No information leaves this browser.');
  }

  function handleResetWorkspace() {
    clearWorkspaceState(storageKey);
    setCases(initialCases);
    setActiveCaseId(initialCases[0]?.id || '');
    setExtraSources([]);
    setRefDraft('');
    setSimulateUnavailable(false);
    setErrorMessage('');
    setStatus('ready');
    setAnnouncement('Workspace reset to default synthetic sample records.');
  }

  function handleToggleStage(stageId) {
    updateActiveCase((item) => {
      const next = toggleStageCompletion(item.completedStageIds || [], stageId);
      return { ...item, completedStageIds: next };
    });
    const stage = WORKFLOW_STAGES.find((s) => s.id === stageId);
    setAnnouncement(`Updated stage checklist: ${stage?.title || stageId}.`);
  }

  function handleToggleDocument(docId) {
    updateActiveCase((item) => {
      const current = item.checkedDocumentIds || [];
      const next = current.includes(docId)
        ? current.filter((id) => id !== docId)
        : [...current, docId];
      return { ...item, checkedDocumentIds: next };
    });
    setAnnouncement('Updated document readiness checklist.');
  }

  function handleAddObservation(event) {
    event.preventDefault();
    if (!obsInput.trim()) return;
    const cleaned = sanitizeResidentText(obsInput);
    const entry = {
      id: `obs-${Date.now()}`,
      date: obsDate || referenceDate,
      text: cleaned.text,
    };
    updateActiveCase((item) => ({
      ...item,
      observations: [...(item.observations || []), entry],
    }));
    setObsInput('');
    if (cleaned.piiDetected) {
      setAnnouncement(
        `Sensitive identifier detected (${cleaned.categories.join(', ')}) and automatically redacted before saving observation.`,
      );
    } else if (cleaned.neutrality.flagged) {
      setAnnouncement('Observation saved. Consider using neutral wording rather than conclusions.');
    } else {
      setAnnouncement('Resident observation added (marked unverified).');
    }
  }

  function handleAddPrivateNote(event) {
    event.preventDefault();
    if (!noteInput.trim()) return;
    const cleaned = sanitizeResidentText(noteInput);
    const entry = {
      id: `note-${Date.now()}`,
      date: noteDate || referenceDate,
      text: cleaned.text,
    };
    updateActiveCase((item) => ({
      ...item,
      privateNotes: [...(item.privateNotes || []), entry],
    }));
    setNoteInput('');
    setAnnouncement(
      cleaned.piiDetected
        ? `Sensitive identifier detected (${cleaned.categories.join(', ')}) and redacted before saving private note.`
        : 'Private local-only note saved. Excluded from exports by default.',
    );
  }

  function handleAddFollowUp(event) {
    event.preventDefault();
    if (!followUpForm.summary.trim()) return;
    const cleanedSummary = sanitizeResidentText(followUpForm.summary);
    const cleanedAuthority = sanitizeResidentText(followUpForm.authority || 'Unspecified office', 120);
    const entry = {
      id: `fu-${Date.now()}`,
      date: followUpForm.date || referenceDate,
      stageId: followUpForm.stageId,
      recordClass: followUpForm.recordClass,
      authority: cleanedAuthority.text,
      summary: cleanedSummary.text,
      status: 'logged',
    };
    updateActiveCase((item) => ({
      ...item,
      followUps: [...(item.followUps || []), entry],
    }));
    setFollowUpForm((prev) => ({ ...prev, authority: '', summary: '' }));
    setAnnouncement(
      cleanedSummary.piiDetected || cleanedAuthority.piiDetected
        ? 'Sensitive identifier redacted before adding continuity log entry.'
        : `Added ${entry.recordClass === 'official' ? 'official record' : 'resident observation'} follow-up entry.`,
    );
  }

  function handleAddCustomSource(event) {
    event.preventDefault();
    if (!srcForm.title.trim() && !srcForm.url.trim()) {
      setAnnouncement('Enter at least a source title or URL to validate.');
      return;
    }
    const newSource = {
      id: `custom-src-${Date.now()}`,
      slot: srcForm.slot || 'local_circular',
      title: sanitizeResidentText(srcForm.title, 180).text,
      url: srcForm.url.trim(),
      jurisdiction: jurisdictionConfig.id,
      version: srcForm.version.trim(),
      effectiveDate: srcForm.effectiveDate,
      lastVerifiedDate: srcForm.lastVerifiedDate,
      status: 'verified',
      notes: 'User-added reference checked by automated provenance rules.',
    };
    setExtraSources((prev) => [...prev, newSource]);
    setSrcForm({
      title: '',
      url: '',
      slot: 'local_circular',
      version: '',
      effectiveDate: '',
      lastVerifiedDate: '',
    });
    setAnnouncement('Source entry added and validated for missing, stale, or conflicting metadata.');
  }

  function handleDownloadTxt() {
    downloadBlob(exportText, 'district-legal-aid-intake-checklist.txt', 'text/plain;charset=utf-8');
    setAnnouncement('Downloaded plain-text checklist and enquiry preparation brief.');
  }

  function handleDownloadJson() {
    const payload = buildExportPayload({
      caseRecord: activeCase || {},
      jurisdictionConfig,
      sources: annotatedSources,
      includeUnmaskedRef,
      includePrivateNotes,
      referenceDate,
    });
    downloadBlob(
      JSON.stringify(payload, null, 2),
      'district-legal-aid-intake-checklist.json',
      'application/json;charset=utf-8',
    );
    setAnnouncement('Downloaded structured JSON checklist export.');
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setAnnouncement('Opened browser print dialog for printable checklist.');
    }
  }

  function handleRefreshGuidanceCheck() {
    setStatus('loading');
    setErrorMessage('');
    setAnnouncement('Re-checking jurisdiction guidance and source provenance...');
    window.setTimeout(() => {
      setStatus('ready');
      setAnnouncement(`Checked ${annotatedSources.length} source records for ${jurisdictionConfig.name}.`);
    }, 150);
  }

  return (
    <main className="dlai-workspace" aria-labelledby="dlai-heading">
      <div className="dlai-container">
        <a href="#dlai-tabpanel-region" className="dlai-skip-link">
          Skip to workspace content
        </a>
        <Link to="/learn" className="dlai-back-link">
          ← Back to Learn tools
        </Link>

        <header className="dlai-header">
          <p className="dlai-kicker">Civic Information Workspace · Legal Aid Intake Readiness</p>
          <h1 id="dlai-heading">
            District Public Legal Aid Case Intake Readiness &amp; Referral Continuity Workspace
          </h1>
          <p className="dlai-lead">
            Understand published public legal aid stages, verify jurisdiction-specific sources,
            separate official records from resident observations and private notes, and prepare
            masked checklists before visiting or contacting an authority.
          </p>

          <div className="dlai-callout dlai-callout--non-determination" role="note">
            <strong>{NON_DETERMINATION_NOTICE}</strong>
          </div>
          <div className="dlai-callout dlai-callout--privacy" role="note">
            <strong>{PRIVACY_SAFETY_NOTICE}</strong>
          </div>
        </header>

        {errorMessage && (
          <div className="dlai-callout dlai-callout--error" role="alert">
            <strong>Workspace error:</strong> {errorMessage}{' '}
            <button type="button" className="dlai-btn dlai-btn--secondary" onClick={handleResetWorkspace}>
              Recover defaults
            </button>
          </div>
        )}

        {simulateUnavailable && (
          <div className="dlai-callout dlai-callout--unavailable" role="alert">
            <strong>Unavailable-source mode active:</strong> External source records are currently
            marked unreachable. Do not guess rules, deadlines, or fees — check your written notice
            directly or contact NALSA helpline 15100.
          </div>
        )}

        {status === 'loading' ? (
          <section className="dlai-loading" role="status" aria-busy="true" aria-live="polite">
            <h2>Loading legal aid intake guidance…</h2>
            <p className="dlai-muted">
              Validating jurisdiction configuration, version history, and source freshness flags.
            </p>
          </section>
        ) : !activeCase ? (
          <section className="dlai-empty" aria-label="No intake cases available">
            <h2>No intake records yet</h2>
            <p className="dlai-muted">
              Start a blank local-only intake draft or reload the synthetic sample cases to explore
              the workflow stages and source flags.
            </p>
            <div className="dlai-toolbar-actions" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
              <button type="button" className="dlai-btn" onClick={handleCreateBlankCase}>
                Create blank intake draft
              </button>
              <button type="button" className="dlai-btn dlai-btn--secondary" onClick={handleResetWorkspace}>
                Load synthetic samples
              </button>
            </div>
          </section>
        ) : (
          <>
            <section className="dlai-toolbar dlai-no-print" aria-label="Active case and jurisdiction controls">
              <div className="dlai-toolbar-field">
                <label htmlFor="dlai-case-select">Active intake record</label>
                <select
                  id="dlai-case-select"
                  value={activeCase.id}
                  onChange={(e) => {
                    setActiveCaseId(e.target.value);
                    setRefDraft('');
                    setAnnouncement('Switched active intake record.');
                  }}
                >
                  {cases.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dlai-toolbar-field">
                <label htmlFor="dlai-jurisdiction-select">Jurisdiction configuration</label>
                <select
                  id="dlai-jurisdiction-select"
                  value={activeCase.jurisdiction}
                  onChange={(e) => {
                    const nextJurisdiction = e.target.value;
                    updateActiveCase((item) => ({ ...item, jurisdiction: nextJurisdiction }));
                    setAnnouncement(`Switched jurisdiction to ${getJurisdictionConfig(nextJurisdiction).name}.`);
                  }}
                >
                  {Object.values(JURISDICTIONS).map((jur) => (
                    <option key={jur.id} value={jur.id}>
                      {jur.name} (v{jur.guidanceVersion})
                    </option>
                  ))}
                </select>
              </div>

              <div className="dlai-toolbar-actions">
                <button type="button" className="dlai-btn" onClick={handleCreateBlankCase}>
                  New draft
                </button>
                <button
                  type="button"
                  className="dlai-btn dlai-btn--secondary"
                  onClick={() => {
                    setSimulateUnavailable((v) => !v);
                    setAnnouncement(
                      !simulateUnavailable
                        ? 'Simulated unavailable-source state enabled.'
                        : 'Restored source availability view.',
                    );
                  }}
                >
                  {simulateUnavailable ? 'Restore sources' : 'Simulate unavailable source'}
                </button>
                <button
                  type="button"
                  className="dlai-btn dlai-btn--secondary"
                  onClick={handleRefreshGuidanceCheck}
                >
                  Re-check sources
                </button>
              </div>
            </section>

            <div className="dlai-status-strip" aria-label="Workspace readiness and source provenance summary">
              <span className="dlai-pill dlai-pill--verified">
                ✓ Guidance v{versionSummary.currentVersion} ({jurisdictionConfig.name})
              </span>
              <span className="dlai-pill">
                Stages: {stageSummary.completed}/{stageSummary.total} ({stageSummary.percent}%)
              </span>
              <span className="dlai-pill">
                Documents: {docProgress.completed}/{docProgress.total} ({docProgress.percent}%)
              </span>
              <span className="dlai-pill dlai-pill--verified">Verified: {sourceStats.verified}</span>
              {sourceStats.stale > 0 && (
                <span className="dlai-pill dlai-pill--stale">⚠ Stale: {sourceStats.stale}</span>
              )}
              {sourceStats.missing > 0 && (
                <span className="dlai-pill dlai-pill--missing">✕ Missing: {sourceStats.missing}</span>
              )}
              {sourceStats.conflicting > 0 && (
                <span className="dlai-pill dlai-pill--conflicting">
                  ⇄ Conflicting: {sourceStats.conflicting}
                </span>
              )}
              {sourceStats.unavailable > 0 && (
                <span className="dlai-pill dlai-pill--unavailable">
                  ! Unavailable: {sourceStats.unavailable}
                </span>
              )}
            </div>

            <div role="tablist" aria-label="Legal aid intake workspace steps" className="dlai-tablist">
              {TABS.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`dlai-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls={`dlai-panel-${tab.id}`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  className="dlai-tab"
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <p className="dlai-live-region" aria-live="polite" role="status">
              {announcement || `Viewing ${TABS.find((t) => t.id === activeTab)?.label}. Stored locally in browser only.`}
            </p>

            <div id="dlai-tabpanel-region">
              {activeTab === 'process' && (
                <section
                  id="dlai-panel-process"
                  role="tabpanel"
                  aria-labelledby="dlai-tab-process"
                >
                  <article className="dlai-card">
                    <h2>Case intake metadata (masked by default)</h2>
                    <div className="dlai-form-grid">
                      <div>
                        <label htmlFor="dlai-title-input">Case label (non-sensitive)</label>
                        <input
                          id="dlai-title-input"
                          type="text"
                          maxLength={140}
                          value={activeCase.title}
                          onChange={(e) =>
                            updateActiveCase((item) => ({ ...item, title: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-ref-input">
                          Update notice / intake reference (masked display: {maskCaseReference(activeCase.rawReference)})
                        </label>
                        <input
                          id="dlai-ref-input"
                          type="text"
                          maxLength={80}
                          placeholder="e.g., DLSA/2026/0123 (stored masked by default)"
                          value={refDraft}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setRefDraft(nextVal);
                            updateActiveCase((item) => ({ ...item, rawReference: nextVal }));
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-notice-type">Latest notice type</label>
                        <select
                          id="dlai-notice-type"
                          value={activeCase.noticeType}
                          onChange={(e) =>
                            updateActiveCase((item) => ({ ...item, noticeType: e.target.value }))
                          }
                        >
                          {NOTICE_TYPES.map((nt) => (
                            <option key={nt.id} value={nt.id}>
                              {nt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="dlai-notice-date">Notice date (verify directly)</label>
                        <input
                          id="dlai-notice-date"
                          type="date"
                          value={activeCase.noticeDate}
                          onChange={(e) =>
                            updateActiveCase((item) => ({ ...item, noticeDate: e.target.value }))
                          }
                        />
                      </div>
                    </div>
                    <label className="dlai-check-label" style={{ marginTop: '0.75rem' }}>
                      <input
                        type="checkbox"
                        checked={Boolean(activeCase.missingPages)}
                        onChange={(e) =>
                          updateActiveCase((item) => ({ ...item, missingPages: e.target.checked }))
                        }
                      />
                      <span>
                        Official copy appears incomplete or missing pages (request a complete copy
                        directly from the issuing office before relying on it).
                      </span>
                    </label>
                  </article>

                  <article className="dlai-card">
                    <h2>Workflow stages, dependencies &amp; responsible authorities</h2>
                    <div className="dlai-progress-track" aria-hidden="true">
                      <div
                        className="dlai-progress-fill"
                        style={{ width: `${stageSummary.percent}%` }}
                      />
                    </div>
                    <p className="dlai-muted" style={{ marginTop: '0.4rem' }}>
                      {stageSummary.completed} of {stageSummary.total} stages reviewed.
                      {stageSummary.nextRecommendedStage
                        ? ` Next ready step: ${stageSummary.nextRecommendedStage.title}.`
                        : ' All readiness steps checked — follow written official responses directly.'}
                    </p>

                    <div className="dlai-filter-bar">
                      <div>
                        <label htmlFor="dlai-stage-search">Search workflow stages or authorities</label>
                        <input
                          id="dlai-stage-search"
                          type="search"
                          value={stageQuery}
                          onChange={(e) => setStageQuery(e.target.value)}
                          placeholder="e.g., mediation, scrutiny, receipt…"
                        />
                      </div>
                      {stageQuery && (
                        <div>
                          <button
                            type="button"
                            className="dlai-btn dlai-btn--secondary"
                            onClick={() => setStageQuery('')}
                          >
                            Clear search
                          </button>
                        </div>
                      )}
                    </div>

                    {filteredStages.length === 0 ? (
                      <div className="dlai-empty">
                        <p>No workflow stages match &ldquo;{stageQuery}&rdquo;.</p>
                        <button
                          type="button"
                          className="dlai-btn dlai-btn--secondary"
                          onClick={() => setStageQuery('')}
                        >
                          Reset stage search
                        </button>
                      </div>
                    ) : (
                      <ol className="dlai-stage-list">
                        {filteredStages.map((stage) => (
                          <li
                            key={stage.id}
                            className={`dlai-stage-item${stage.isCompleted ? ' is-completed' : ''}`}
                          >
                            <label className="dlai-check-label">
                              <input
                                type="checkbox"
                                checked={stage.isCompleted}
                                onChange={() => handleToggleStage(stage.id)}
                              />
                              <span>
                                <strong>
                                  {stage.order}. {stage.title}
                                </strong>
                                <div className="dlai-meta-line">
                                  <span>Authority: {stage.authorityTier}</span>
                                  <span>
                                    Status:{' '}
                                    {stage.isCompleted
                                      ? 'Reviewed'
                                      : stage.unmetDependencyTitles.length > 0
                                        ? `Depends on: ${stage.unmetDependencyTitles.join(', ')}`
                                        : 'Ready to review'}
                                  </span>
                                </div>
                              </span>
                            </label>
                            <p style={{ margin: '0.5rem 0 0.35rem' }}>{stage.summary}</p>
                            <p className="dlai-muted" style={{ margin: 0 }}>
                              <strong>Note:</strong> {stage.officialActionNote}
                            </p>
                            <ul className="dlai-muted" style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.2rem' }}>
                              {stage.followUpDependencies.map((dep) => (
                                <li key={dep}>{dep}</li>
                              ))}
                            </ul>
                          </li>
                        ))}
                      </ol>
                    )}
                  </article>

                  <article className="dlai-card">
                    <h2>Responsible public authorities overview</h2>
                    <div className="dlai-grid">
                      {RESPONSIBLE_AUTHORITIES.map((auth) => (
                        <div key={auth.id} className="dlai-stage-item">
                          <span className="dlai-pill dlai-pill--official">{auth.tier}</span>
                          <h3 style={{ margin: '0.4rem 0 0.25rem', fontSize: '1rem' }}>
                            {auth.name}
                          </h3>
                          <p style={{ margin: '0 0 0.35rem' }}>{auth.role}</p>
                          <p className="dlai-muted" style={{ margin: 0 }}>{auth.verifyNote}</p>
                          {isVerifiedOfficialUrl(auth.url) && (
                            <p style={{ margin: '0.4rem 0 0' }}>
                              <a href={auth.url} target="_blank" rel="noreferrer">
                                Official link ↗
                              </a>
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                </section>
              )}

              {activeTab === 'sources' && (
                <section
                  id="dlai-panel-sources"
                  role="tabpanel"
                  aria-labelledby="dlai-tab-sources"
                >
                  <article className="dlai-card">
                    <h2>
                      Jurisdiction guidance &amp; version history — {versionSummary.jurisdictionName}
                    </h2>
                    <div className="dlai-meta-line">
                      <span><strong>Authority:</strong> {versionSummary.authorityName}</span>
                      <span><strong>Current version:</strong> v{versionSummary.currentVersion}</span>
                      <span><strong>Effective date:</strong> {versionSummary.effectiveDate}</span>
                      <span><strong>Last verified:</strong> {versionSummary.lastVerifiedDate}</span>
                    </div>
                    <p style={{ margin: '0.6rem 0 0.3rem' }}>
                      <strong>Published helpline note:</strong> {jurisdictionConfig.helplineLabel}
                    </p>
                    <p className="dlai-muted" style={{ margin: '0.2rem 0' }}>
                      <strong>Income thresholds:</strong> {jurisdictionConfig.incomeLimitNote}
                    </p>
                    <p className="dlai-muted" style={{ margin: '0.2rem 0' }}>
                      <strong>Fees &amp; deadlines:</strong> {jurisdictionConfig.feeAndDeadlineNote}
                    </p>
                    <h3 style={{ fontSize: '0.96rem', margin: '0.85rem 0 0.35rem' }}>
                      Guidance changelog
                    </h3>
                    <ul className="dlai-simple-list">
                      {versionSummary.changeLog.map((entry) => (
                        <li key={entry.version} className="dlai-muted">
                          <strong>v{entry.version}</strong> ({entry.date}): {entry.summary}
                        </li>
                      ))}
                    </ul>
                  </article>

                  <article className="dlai-card">
                    <h2>Verified source registry &amp; provenance flags</h2>
                    <p className="dlai-muted">
                      Each record displays source title, URL, jurisdiction, effective/publication date,
                      and last-verified date. Entries older than 90 days are flagged{' '}
                      <strong>stale</strong>; incomplete metadata or non-official URLs are flagged{' '}
                      <strong>missing</strong>; competing URLs/versions for the same role are flagged{' '}
                      <strong>conflicting</strong>.
                    </p>

                    <div className="dlai-filter-bar">
                      <div>
                        <label htmlFor="dlai-source-search">Search sources</label>
                        <input
                          id="dlai-source-search"
                          type="search"
                          value={sourceQuery}
                          onChange={(e) => setSourceQuery(e.target.value)}
                          placeholder="Title, URL, jurisdiction, note…"
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-source-flag">Filter by verification flag</label>
                        <select
                          id="dlai-source-flag"
                          value={sourceFlagFilter}
                          onChange={(e) => setSourceFlagFilter(e.target.value)}
                        >
                          <option value="all">All sources</option>
                          <option value="issues">Any flagged issue</option>
                          <option value="stale">Stale (&gt;90 days)</option>
                          <option value="missing">Missing metadata / URL</option>
                          <option value="conflicting">Conflicting sources</option>
                          <option value="unavailable">Unavailable</option>
                        </select>
                      </div>
                      <div>
                        <label className="dlai-check-label">
                          <input
                            type="checkbox"
                            checked={includeNationalSources}
                            onChange={(e) => setIncludeNationalSources(e.target.checked)}
                          />
                          <span>Include national baseline (NALSA)</span>
                        </label>
                      </div>
                    </div>

                    {filteredSources.length === 0 ? (
                      <div className="dlai-empty">
                        <p>No source records match your current search or filter.</p>
                        <button
                          type="button"
                          className="dlai-btn dlai-btn--secondary"
                          onClick={() => {
                            setSourceQuery('');
                            setSourceFlagFilter('all');
                          }}
                        >
                          Reset source filters
                        </button>
                      </div>
                    ) : (
                      <div className="dlai-table-wrap">
                        <table className="dlai-table">
                          <caption>
                            Source provenance table ({filteredSources.length} shown)
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Source Title &amp; URL</th>
                              <th scope="col">Jurisdiction</th>
                              <th scope="col">Effective / Last Verified</th>
                              <th scope="col">Status &amp; Flags</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredSources.map((src) => (
                              <tr key={src.id}>
                                <td>
                                  <strong>{src.title || 'Untitled source'}</strong>
                                  <div className="dlai-muted">
                                    {src.url ? (
                                      src.urlValid && src.overallStatus !== 'unavailable' ? (
                                        <a href={src.url} target="_blank" rel="noreferrer">
                                          {src.url} ↗
                                        </a>
                                      ) : (
                                        <span>{src.url} (unverified or unavailable)</span>
                                      )
                                    ) : (
                                      <span>URL missing</span>
                                    )}
                                  </div>
                                  {src.notes && (
                                    <div className="dlai-muted" style={{ marginTop: '0.2rem' }}>
                                      {src.notes}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  {src.jurisdiction || 'missing'}
                                  {src.version ? ` (v${src.version})` : ' (version unset)'}
                                </td>
                                <td>
                                  <div>Effective: {src.effectiveDate || 'missing'}</div>
                                  <div>Verified: {src.lastVerifiedDate || 'missing'}</div>
                                </td>
                                <td>
                                  <span className={`dlai-pill dlai-pill--${src.overallStatus}`}>
                                    {STATUS_LABELS[src.overallStatus] || src.overallStatus}
                                  </span>
                                  {src.issues?.length > 0 && (
                                    <ul style={{ margin: '0.35rem 0 0', paddingInlineStart: '1.1rem', fontSize: '0.82rem' }}>
                                      {src.issues.map((issue) => (
                                        <li key={issue}>{issue}</li>
                                      ))}
                                    </ul>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </article>

                  <article className="dlai-card dlai-no-print">
                    <h2>Check a local source reference (client-side validator)</h2>
                    <p className="dlai-muted">
                      Add a published circular or portal link to check whether required provenance
                      metadata is present, stale, conflicting, or on a non-official domain.
                    </p>
                    <form onSubmit={handleAddCustomSource} className="dlai-form-grid">
                      <div>
                        <label htmlFor="dlai-src-title">Source title</label>
                        <input
                          id="dlai-src-title"
                          type="text"
                          value={srcForm.title}
                          onChange={(e) => setSrcForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="e.g., District DLSA Clinic Circular"
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-src-url">Source URL (HTTPS official domain)</label>
                        <input
                          id="dlai-src-url"
                          type="url"
                          value={srcForm.url}
                          onChange={(e) => setSrcForm((p) => ({ ...p, url: e.target.value }))}
                          placeholder="https://nalsa.gov.in/..."
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-src-slot">Authority role slot</label>
                        <select
                          id="dlai-src-slot"
                          value={srcForm.slot}
                          onChange={(e) => setSrcForm((p) => ({ ...p, slot: e.target.value }))}
                        >
                          <option value="local_circular">Local circular / schedule</option>
                          <option value="state_directory">State directory</option>
                          <option value="faq_helpline">FAQ / Helpline</option>
                          <option value="clinic_schedule">Clinic schedule</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="dlai-src-version">Guidance version</label>
                        <input
                          id="dlai-src-version"
                          type="text"
                          value={srcForm.version}
                          onChange={(e) => setSrcForm((p) => ({ ...p, version: e.target.value }))}
                          placeholder="e.g., 2026.2"
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-src-effective">Effective / publication date</label>
                        <input
                          id="dlai-src-effective"
                          type="date"
                          value={srcForm.effectiveDate}
                          onChange={(e) =>
                            setSrcForm((p) => ({ ...p, effectiveDate: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-src-verified">Last-verified date</label>
                        <input
                          id="dlai-src-verified"
                          type="date"
                          value={srcForm.lastVerifiedDate}
                          onChange={(e) =>
                            setSrcForm((p) => ({ ...p, lastVerifiedDate: e.target.value }))
                          }
                        />
                      </div>
                      <div className="dlai-form-wide">
                        <button type="submit" className="dlai-btn">
                          Validate &amp; add source
                        </button>
                      </div>
                    </form>
                  </article>
                </section>
              )}

              {activeTab === 'documents' && (
                <section
                  id="dlai-panel-documents"
                  role="tabpanel"
                  aria-labelledby="dlai-tab-documents"
                >
                  <article className="dlai-card">
                    <h2>Document categories &amp; readiness checklist</h2>
                    <p className="dlai-muted">
                      Track which <strong>categories</strong> of documents to verify offline for your
                      official visit. Never enter full ID numbers, bank credentials, OTPs, or upload
                      sensitive copies here.
                    </p>
                    <div className="dlai-progress-track" aria-hidden="true">
                      <div
                        className="dlai-progress-fill"
                        style={{ width: `${docProgress.percent}%` }}
                      />
                    </div>
                    <p className="dlai-muted" style={{ marginTop: '0.35rem' }}>
                      {docProgress.completed}/{docProgress.total} document categories reviewed (
                      {docProgress.percent}%).
                    </p>

                    <div className="dlai-filter-bar">
                      <div>
                        <label htmlFor="dlai-doc-search">Search document categories</label>
                        <input
                          id="dlai-doc-search"
                          type="search"
                          value={docQuery}
                          onChange={(e) => setDocQuery(e.target.value)}
                          placeholder="e.g., notice, receipt, escalation…"
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-doc-stage">Filter by workflow stage</label>
                        <select
                          id="dlai-doc-stage"
                          value={docStageFilter}
                          onChange={(e) => setDocStageFilter(e.target.value)}
                        >
                          <option value="all">All workflow stages</option>
                          {WORKFLOW_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.order}. {st.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {filteredDocs.length === 0 ? (
                      <div className="dlai-empty">
                        <p>No document categories match your current search or stage filter.</p>
                        <button
                          type="button"
                          className="dlai-btn dlai-btn--secondary"
                          onClick={() => {
                            setDocQuery('');
                            setDocStageFilter('all');
                          }}
                        >
                          Reset document filters
                        </button>
                      </div>
                    ) : (
                      <ul className="dlai-doc-list">
                        {filteredDocs.map((doc) => {
                          const checked = (activeCase.checkedDocumentIds || []).includes(doc.id);
                          const stageTitle =
                            WORKFLOW_STAGES.find((s) => s.id === doc.stageId)?.title || doc.stageId;
                          return (
                            <li
                              key={doc.id}
                              className={`dlai-doc-item${checked ? ' is-completed' : ''}`}
                            >
                              <label className="dlai-check-label">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleDocument(doc.id)}
                                />
                                <span>
                                  <strong>{doc.title}</strong>
                                  <div className="dlai-meta-line">
                                    <span>Stage: {stageTitle}</span>
                                    <span>Requirement: {doc.requiredStatus}</span>
                                  </div>
                                </span>
                              </label>
                              <p style={{ margin: '0.45rem 0 0.2rem' }}>{doc.purpose}</p>
                              <p className="dlai-muted" style={{ margin: '0.15rem 0' }}>
                                <strong>Offline examples:</strong> {doc.examples}
                              </p>
                              <p className="dlai-muted" style={{ margin: '0.15rem 0' }}>
                                <strong>Do NOT enter here:</strong> {doc.doNotEnter}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </article>
                </section>
              )}

              {activeTab === 'continuity' && (
                <section
                  id="dlai-panel-continuity"
                  role="tabpanel"
                  aria-labelledby="dlai-tab-continuity"
                >
                  <article className="dlai-card">
                    <h2>How records are separated</h2>
                    <div className="dlai-grid">
                      {RECORD_CLASSIFICATIONS.map((rc) => (
                        <div key={rc.id} className="dlai-stage-item">
                          <span
                            className={`dlai-pill dlai-pill--${
                              rc.id === 'private_note' ? 'private' : rc.id
                            }`}
                          >
                            {rc.shortLabel}
                          </span>
                          <h3 style={{ fontSize: '0.95rem', margin: '0.4rem 0 0.2rem' }}>
                            {rc.label}
                          </h3>
                          <p className="dlai-muted" style={{ margin: 0 }}>{rc.description}</p>
                        </div>
                      ))}
                    </div>
                  </article>

                  <article className="dlai-card dlai-card--official" aria-label="Official record data">
                    <span className="dlai-pill dlai-pill--official">Official Record / Cited Data</span>
                    <h2 style={{ marginTop: '0.4rem' }}>Official notice summary &amp; authority log</h2>
                    <label htmlFor="dlai-official-summary">
                      Summary copied from official written notice or portal (no PII)
                    </label>
                    <textarea
                      id="dlai-official-summary"
                      rows={3}
                      maxLength={700}
                      value={activeCase.officialRecordSummary}
                      onChange={(e) =>
                        updateActiveCase((item) => ({
                          ...item,
                          officialRecordSummary: e.target.value,
                        }))
                      }
                      placeholder="Paste only neutral official status/notice metadata without IDs or phone numbers."
                    />
                    <ul className="dlai-simple-list">
                      {partitionedRecords.official.length === 0 ? (
                        <li className="dlai-muted">No official response log entries recorded yet.</li>
                      ) : (
                        partitionedRecords.official.map((item) => (
                          <li key={item.id} className="dlai-stage-item">
                            <strong>[{item.date}] {item.authority}</strong>
                            <p style={{ margin: '0.25rem 0 0' }}>{item.summary}</p>
                          </li>
                        ))
                      )}
                    </ul>
                  </article>

                  <article className="dlai-card dlai-card--observation" aria-label="Resident observations">
                    <span className="dlai-pill dlai-pill--observation">
                      Resident Observation · Unverified
                    </span>
                    <h2 style={{ marginTop: '0.4rem' }}>Resident observations (neutral wording)</h2>
                    <ul className="dlai-simple-list">
                      {partitionedRecords.observations.length === 0 ? (
                        <li className="dlai-muted">No resident observations added yet.</li>
                      ) : (
                        partitionedRecords.observations.map((item) => (
                          <li key={item.id} className="dlai-stage-item">
                            <strong>[{item.date}] {item.authority}</strong>
                            <p style={{ margin: '0.25rem 0 0' }}>{item.summary}</p>
                          </li>
                        ))
                      )}
                    </ul>
                    <form onSubmit={handleAddObservation} className="dlai-form-grid dlai-no-print" style={{ marginTop: '0.85rem' }}>
                      <div>
                        <label htmlFor="dlai-obs-date">Date observed</label>
                        <input
                          id="dlai-obs-date"
                          type="date"
                          value={obsDate}
                          onChange={(e) => setObsDate(e.target.value)}
                        />
                      </div>
                      <div className="dlai-form-wide">
                        <label htmlFor="dlai-obs-input">Add neutral observation</label>
                        <textarea
                          id="dlai-obs-input"
                          rows={2}
                          maxLength={500}
                          value={obsInput}
                          onChange={(e) => setObsInput(e.target.value)}
                          placeholder="e.g., Counter asked for prior acknowledgement copy; no written slip issued yet."
                        />
                        {liveObsScan.piiDetected && (
                          <p className="dlai-callout dlai-callout--privacy" role="alert">
                            Sensitive identifier detected ({liveObsScan.categories.join(', ')}) — it
                            will be automatically redacted before saving.
                          </p>
                        )}
                        {liveObsScan.neutrality.flagged && (
                          <p className="dlai-callout dlai-callout--info" role="note">
                            Neutral wording reminder:{' '}
                            {liveObsScan.neutrality.matches
                              .map((m) => `replace "${m.phrase}" with "${m.suggestion}"`)
                              .join('; ')}
                            .
                          </p>
                        )}
                      </div>
                      <div className="dlai-form-wide">
                        <button type="submit" className="dlai-btn">
                          Add observation
                        </button>
                      </div>
                    </form>
                  </article>

                  <article className="dlai-card dlai-card--private" aria-label="Private local-only notes">
                    <span className="dlai-pill dlai-pill--private">Private Note · Local Only</span>
                    <h2 style={{ marginTop: '0.4rem' }}>Private preparation notes</h2>
                    <p className="dlai-muted">
                      Excluded from neutral checklist exports by default. Do not store passwords,
                      OTPs, or full identity numbers.
                    </p>
                    <ul className="dlai-simple-list">
                      {partitionedRecords.privateNotes.length === 0 ? (
                        <li className="dlai-muted">No private notes saved.</li>
                      ) : (
                        partitionedRecords.privateNotes.map((item) => (
                          <li key={item.id} className="dlai-stage-item">
                            <strong>[{item.date}] Private note</strong>
                            <p style={{ margin: '0.25rem 0 0' }}>{item.summary}</p>
                          </li>
                        ))
                      )}
                    </ul>
                    <form onSubmit={handleAddPrivateNote} className="dlai-form-grid dlai-no-print" style={{ marginTop: '0.85rem' }}>
                      <div>
                        <label htmlFor="dlai-note-date">Note date</label>
                        <input
                          id="dlai-note-date"
                          type="date"
                          value={noteDate}
                          onChange={(e) => setNoteDate(e.target.value)}
                        />
                      </div>
                      <div className="dlai-form-wide">
                        <label htmlFor="dlai-note-input">Add private question or reminder</label>
                        <textarea
                          id="dlai-note-input"
                          rows={2}
                          maxLength={500}
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="e.g., Ask which office confirms ADR appointment dates."
                        />
                        {liveNoteScan.blocked && (
                          <p className="dlai-callout dlai-callout--privacy" role="alert">
                            Sensitive data detected ({liveNoteScan.categories.join(', ')}) — it will
                            be redacted on save.
                          </p>
                        )}
                      </div>
                      <div className="dlai-form-wide">
                        <button type="submit" className="dlai-btn dlai-btn--secondary">
                          Save private note
                        </button>
                      </div>
                    </form>
                  </article>

                  <article className="dlai-card dlai-no-print">
                    <h2>Log referral hand-off or official follow-up</h2>
                    <form onSubmit={handleAddFollowUp} className="dlai-form-grid">
                      <div>
                        <label htmlFor="dlai-fu-date">Date</label>
                        <input
                          id="dlai-fu-date"
                          type="date"
                          value={followUpForm.date}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({ ...p, date: e.target.value }))
                          }
                        />
                      </div>
                      <div>
                        <label htmlFor="dlai-fu-class">Record classification</label>
                        <select
                          id="dlai-fu-class"
                          value={followUpForm.recordClass}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({ ...p, recordClass: e.target.value }))
                          }
                        >
                          <option value="official">Official Record (from notice/receipt)</option>
                          <option value="observation">Resident Observation (unverified)</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="dlai-fu-stage">Workflow stage</label>
                        <select
                          id="dlai-fu-stage"
                          value={followUpForm.stageId}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({ ...p, stageId: e.target.value }))
                          }
                        >
                          {WORKFLOW_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>
                              {st.order}. {st.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="dlai-fu-authority">Office / role label</label>
                        <input
                          id="dlai-fu-authority"
                          type="text"
                          value={followUpForm.authority}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({ ...p, authority: e.target.value }))
                          }
                          placeholder="e.g., DLSA Front Office"
                        />
                      </div>
                      <div className="dlai-form-wide">
                        <label htmlFor="dlai-fu-summary">Factual hand-off / response summary</label>
                        <textarea
                          id="dlai-fu-summary"
                          rows={2}
                          maxLength={500}
                          value={followUpForm.summary}
                          onChange={(e) =>
                            setFollowUpForm((p) => ({ ...p, summary: e.target.value }))
                          }
                          placeholder="Describe the written communication or referral step neutrally without PII."
                        />
                        {liveFollowUpScan.piiDetected && (
                          <p className="dlai-callout dlai-callout--privacy" role="alert">
                            Sensitive pattern detected ({liveFollowUpScan.categories.join(', ')}) —
                            auto-redacted before logging.
                          </p>
                        )}
                      </div>
                      <div className="dlai-form-wide">
                        <button type="submit" className="dlai-btn">
                          Add continuity entry
                        </button>
                      </div>
                    </form>
                  </article>

                  <article className="dlai-card">
                    <h2>Published correction &amp; escalation path</h2>
                    <p className="dlai-muted">
                      Only published channels are listed below. Timelines, eligibility decisions,
                      and outcomes are determined solely by the competent authority.
                    </p>
                    <ol className="dlai-stage-list">
                      {CORRECTION_ESCALATION_PATHS.map((path) => (
                        <li key={path.id} className="dlai-stage-item">
                          <strong>
                            Step {path.step}: {path.title}
                          </strong>
                          <p style={{ margin: '0.3rem 0 0.2rem' }}>{path.whenToUse}</p>
                          <p className="dlai-muted" style={{ margin: 0 }}>{path.note}</p>
                          {isVerifiedOfficialUrl(path.url) && (
                            <p style={{ margin: '0.3rem 0 0' }}>
                              <a href={path.url} target="_blank" rel="noreferrer">
                                {path.channelLabel} ↗
                              </a>
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  </article>
                </section>
              )}

              {activeTab === 'export' && (
                <section
                  id="dlai-panel-export"
                  role="tabpanel"
                  aria-labelledby="dlai-tab-export"
                >
                  <article className="dlai-card">
                    <h2>Printable &amp; exportable enquiry checklist</h2>
                    <p className="dlai-muted">
                      Exports keep intake references masked and exclude private notes by default.
                      All sensitive identifiers detected by the privacy scanner are redacted before
                      export.
                    </p>
                    <div className="dlai-filter-bar dlai-no-print">
                      <label className="dlai-check-label">
                        <input
                          type="checkbox"
                          checked={includeUnmaskedRef}
                          onChange={(e) => setIncludeUnmaskedRef(e.target.checked)}
                        />
                        <span>Include unmasked reference label (still redacts PII/OTP)</span>
                      </label>
                      <label className="dlai-check-label">
                        <input
                          type="checkbox"
                          checked={includePrivateNotes}
                          onChange={(e) => setIncludePrivateNotes(e.target.checked)}
                        />
                        <span>Include private local-only notes in this export</span>
                      </label>
                    </div>

                    <div className="dlai-toolbar-actions dlai-no-print" style={{ marginBlock: '0.75rem' }}>
                      <button type="button" className="dlai-btn" onClick={handleDownloadTxt}>
                        Download checklist (.txt)
                      </button>
                      <button
                        type="button"
                        className="dlai-btn dlai-btn--secondary"
                        onClick={handleDownloadJson}
                      >
                        Download structured export (.json)
                      </button>
                      <button
                        type="button"
                        className="dlai-btn dlai-btn--secondary"
                        onClick={handlePrint}
                      >
                        Print checklist
                      </button>
                      <button
                        type="button"
                        className="dlai-btn dlai-btn--danger"
                        onClick={handleResetWorkspace}
                      >
                        Clear local data &amp; reset
                      </button>
                    </div>

                    <label htmlFor="dlai-export-preview">Neutral checklist preview</label>
                    <textarea
                      id="dlai-export-preview"
                      aria-label="Neutral checklist preview"
                      className="dlai-export-preview"
                      readOnly
                      value={exportText}
                    />
                  </article>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}
