/**
 * @file StateScholarshipRenewalWorkbench.jsx
 * @description Root accessible, responsive React workbench for Issue #6440:
 * State Scholarship Renewal, Attendance Exception and Institution Verification Workbench.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { CATALOG_AS_OF_DATE, SCHEME_CATALOG } from './catalog.js';
import {
  NON_SUBMISSION_DISCLAIMER,
  analyzeChronology,
  buildJsonExport,
  buildSourcesCsv,
  buildTextSummary,
  buildWorkflowGuidance,
  collectSourceRegister,
  computeAttendanceAssessment,
  computeChecklistProgress,
  evaluateFreshness,
  filterSchemes,
} from './engine.js';
import { sanitizeUserNote, scanAndRedactSensitiveText, validateMaskedReference } from './privacy.js';
import { DEFAULT_WORKSPACE_KEY, clearDraft, loadDraft, saveDraft } from './storage.js';
import {
  AttendanceExceptionPanel,
  CorrectionEscalationPanel,
  InstitutionBankPanel,
  OverviewPanel,
  RenewalDeadlinesPanel,
  SourcesExportPanel,
} from './WorkbenchPanels.jsx';
import './workbench.css';

const TABS = [
  { id: 'overview', label: 'Overview & Triage' },
  { id: 'deadlines', label: 'Renewal Deadlines' },
  { id: 'attendance', label: 'Attendance Exception' },
  { id: 'institution', label: 'Institution & Bank' },
  { id: 'correction', label: 'Correction & Escalation' },
  { id: 'sources', label: 'Sources & Export' },
];

function createEmptyDraft(defaultSchemeId) {
  return {
    selectedSchemeId: defaultSchemeId,
    customDistrict: '',
    customDepartment: '',
    customServiceVariation: '',
    caseAlias: '',
    academicYear: '',
    activeTrack: 'renewal_deadlines',
    checkedIds: [],
    triage: {},
    attendance: {
      attendedClasses: '',
      totalClasses: '',
      exceptionReason: 'medical',
      hasMedicalCert: false,
      hasHoiLetter: false,
      customThreshold: '',
    },
    chronology: [],
    notes: '',
  };
}

function triggerDownload(filename, content, mimeType = 'text/plain;charset=utf-8') {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch {
    return false;
  }
}

export default function StateScholarshipRenewalWorkbench({
  workspaceKey = DEFAULT_WORKSPACE_KEY,
  initialTab = 'overview',
  initialLoading = false,
  initialError = null,
  initialOffline = false,
  schemes = SCHEME_CATALOG,
  now = `${CATALOG_AS_OF_DATE}T00:00:00Z`,
}) {
  const safeDefaultTab = TABS.some((t) => t.id === initialTab) ? initialTab : 'overview';
  const fallbackSchemeId = schemes[0]?.id || 'nsp-central-renewal';

  const initialLoad = useMemo(() => loadDraft(workspaceKey), [workspaceKey]);

  const [activeTab, setActiveTab] = useState(safeDefaultTab);
  const [loading, setLoading] = useState(initialLoading);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [isOffline, setIsOffline] = useState(
    initialOffline ||
      (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? !navigator.onLine
        : false)
  );
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [sessionOnly, setSessionOnly] = useState(false);
  const [storageInfo, setStorageInfo] = useState({
    storageMode: initialLoad.storageMode,
    error: initialLoad.error,
  });
  const [draft, setDraft] = useState(() => ({
    ...createEmptyDraft(fallbackSchemeId),
    ...(initialLoad.state || {}),
  }));
  const [filters, setFilters] = useState({ state: 'all', status: 'all', searchQuery: '' });
  const [announcement, setAnnouncement] = useState('');
  const [redactionNotice, setRedactionNotice] = useState('');
  const [referenceWarning, setReferenceWarning] = useState('');
  const tabRefs = useRef([]);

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

  function updateDraft(updater, nextSessionOnly = sessionOnly) {
    const next = typeof updater === 'function' ? updater(draft) : updater;
    setDraft(next);
    if (!loading && !errorMsg) {
      const result = saveDraft(workspaceKey, next, { sessionOnly: nextSessionOnly });
      setStorageInfo({ storageMode: result.storageMode, error: result.error });
    }
  }

  const activeScheme = useMemo(
    () => schemes.find((s) => s.id === draft.selectedSchemeId) || schemes[0] || null,
    [schemes, draft.selectedSchemeId]
  );

  const filteredSchemes = useMemo(
    () => filterSchemes(schemes, { ...filters, now }),
    [schemes, filters, now]
  );

  const activeFreshness = useMemo(
    () => (activeScheme ? evaluateFreshness(activeScheme, { now }) : null),
    [activeScheme, now]
  );

  const sourceRegister = useMemo(() => collectSourceRegister(schemes, { now }), [schemes, now]);

  const progress = useMemo(
    () => (activeScheme ? computeChecklistProgress(activeScheme, draft.checkedIds) : null),
    [activeScheme, draft.checkedIds]
  );

  const attendanceAssessment = useMemo(
    () => computeAttendanceAssessment(activeScheme, draft.attendance),
    [activeScheme, draft.attendance]
  );

  const guidance = useMemo(
    () =>
      activeScheme
        ? buildWorkflowGuidance(activeScheme, draft.triage, activeFreshness)
        : { recommendedTrack: 'renewal_deadlines', primaryAuthority: null, actions: [] },
    [activeScheme, draft.triage, activeFreshness]
  );

  const chronologyAnalysis = useMemo(
    () => analyzeChronology(draft.chronology),
    [draft.chronology]
  );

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
    announce(`Switched to ${targetTab.label}`);
  }

  function handleUpdateField(field, rawValue) {
    if (field === 'caseAlias') {
      const check = validateMaskedReference(rawValue);
      setReferenceWarning(check.valid ? '' : check.reason);
      if (check.findings.length > 0) {
        setRedactionNotice(
          `Sensitive data detected and redacted in case alias (${check.findings
            .map((f) => f.label)
            .join(', ')}).`
        );
      }
      updateDraft((prev) => ({ ...prev, caseAlias: check.sanitized }));
      return;
    }
    const scan = scanAndRedactSensitiveText(rawValue);
    if (scan.hadSensitiveData) {
      setRedactionNotice(
        `Sensitive identifier automatically redacted (${scan.findings
          .map((f) => f.label)
          .join(', ')}).`
      );
    }
    updateDraft((prev) => ({ ...prev, [field]: scan.redactedText }));
  }

  function handleUpdateTriage(key, value) {
    updateDraft((prev) => ({ ...prev, triage: { ...prev.triage, [key]: value } }));
    announce('Updated situation triage guidance.');
  }

  function handleUpdateAttendance(key, value) {
    updateDraft((prev) => ({
      ...prev,
      attendance: { ...prev.attendance, [key]: value },
    }));
  }

  function handleToggleCheck(itemId) {
    updateDraft((prev) => {
      const exists = prev.checkedIds.includes(itemId);
      const nextIds = exists
        ? prev.checkedIds.filter((id) => id !== itemId)
        : [...prev.checkedIds, itemId];
      return { ...prev, checkedIds: nextIds };
    });
  }

  function handleSelectScheme(schemeId) {
    const picked = schemes.find((s) => s.id === schemeId);
    updateDraft((prev) => ({ ...prev, selectedSchemeId: schemeId }));
    announce(picked ? `Selected ${picked.name}` : 'Selected scheme');
  }

  function handleLoadSample(sample) {
    setReferenceWarning('');
    setRedactionNotice('');
    updateDraft({
      selectedSchemeId: sample.schemeId,
      customDistrict: sample.customDistrict,
      customDepartment: sample.customDepartment,
      customServiceVariation: sample.customServiceVariation,
      caseAlias: sample.caseAlias,
      academicYear: sample.academicYear,
      activeTrack: sample.activeTrack,
      checkedIds: [...sample.checkedIds],
      triage: { ...sample.triage },
      attendance: { ...sample.attendance },
      chronology: sample.chronology.map((item) => ({ ...item })),
      notes: sample.notes,
    });
    announce(`Loaded synthetic case: ${sample.label}`);
  }

  function handleAddChronology(entry) {
    const summaryScan = scanAndRedactSensitiveText(entry.summary);
    if (summaryScan.hadSensitiveData) {
      setRedactionNotice(
        `Sensitive identifier redacted in chronology entry (${summaryScan.findings
          .map((f) => f.label)
          .join(', ')}).`
      );
    }
    const newItem = {
      id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: entry.date,
      stage: entry.stage,
      summary: summaryScan.redactedText,
      referenceAlias: entry.referenceAlias || '',
    };
    updateDraft((prev) => ({ ...prev, chronology: [...prev.chronology, newItem] }));
    announce(`Added chronology entry for ${entry.date}.`);
  }

  function handleRemoveChronology(id) {
    updateDraft((prev) => ({
      ...prev,
      chronology: prev.chronology.filter((item) => item.id !== id),
    }));
    announce('Removed chronology entry.');
  }

  function handleUpdateNotes(raw) {
    const scan = sanitizeUserNote(raw, 500);
    if (scan.hadSensitiveData) {
      setRedactionNotice(
        `Sensitive data redacted from private notes (${scan.findings
          .map((f) => f.label)
          .join(', ')}).`
      );
    }
    updateDraft((prev) => ({ ...prev, notes: scan.redactedText }));
  }

  function handleToggleSessionOnly(nextValue) {
    setSessionOnly(nextValue);
    setStorageInfo({
      storageMode: nextValue ? 'session-memory' : initialLoad.storageMode,
      error: null,
    });
  }

  function handleClearDraft() {
    clearDraft(workspaceKey);
    setDraft(createEmptyDraft(fallbackSchemeId));
    setRedactionNotice('');
    setReferenceWarning('');
    announce('Cleared saved draft.');
  }

  function handleExportParams() {
    return {
      scheme: activeScheme,
      freshness: activeFreshness,
      customDistrict: draft.customDistrict,
      customDepartment: draft.customDepartment,
      customServiceVariation: draft.customServiceVariation,
      caseAlias: draft.caseAlias,
      academicYear: draft.academicYear,
      progress,
      attendanceAssessment,
      guidance,
      chronology: chronologyAnalysis.sorted,
      notes: draft.notes,
    };
  }

  function handleDownloadText() {
    const ok = triggerDownload(
      `${activeScheme.schemeCode.toLowerCase()}-renewal-preparation-summary.txt`,
      buildTextSummary(handleExportParams())
    );
    announce(ok ? 'Downloaded privacy-safe text summary.' : 'Could not trigger download in this browser.');
  }

  function handleDownloadJson() {
    const ok = triggerDownload(
      `${activeScheme.schemeCode.toLowerCase()}-renewal-preparation-packet.json`,
      buildJsonExport(handleExportParams()),
      'application/json;charset=utf-8'
    );
    announce(ok ? 'Downloaded structured JSON packet.' : 'Could not trigger download in this browser.');
  }

  function handleDownloadCsv() {
    const ok = triggerDownload(
      'state-scholarship-official-sources.csv',
      buildSourcesCsv(sourceRegister),
      'text/csv;charset=utf-8'
    );
    announce(ok ? 'Downloaded official source register CSV.' : 'Could not trigger download in this browser.');
  }

  function handlePrint() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  if (loading) {
    return (
      <main className="ssrw-page">
        <div className="ssrw-card" role="status" aria-live="polite">
          <h1>State Scholarship Renewal, Attendance Exception &amp; Institution Verification Workbench</h1>
          <p>Loading scholarship workflow records...</p>
        </div>
      </main>
    );
  }

  if (errorMsg || !activeScheme) {
    return (
      <main className="ssrw-page">
        <div className="ssrw-card" role="alert">
          <h1>State Scholarship Renewal, Attendance Exception &amp; Institution Verification Workbench</h1>
          <p className="ssrw-error-text">
            {errorMsg || 'Scholarship catalog data is currently unavailable.'}
          </p>
          <button
            type="button"
            className="ssrw-btn ssrw-btn-primary"
            onClick={() => {
              setErrorMsg(null);
              setLoading(false);
            }}
          >
            Retry loading
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className={`ssrw-page ${lowBandwidth ? 'ssrw-low-bw' : ''}`}>
      <a className="ssrw-skip-link" href="#ssrw-main-content">
        Skip to workbench content
      </a>

      <div className="ssrw-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <header className="ssrw-hero">
        <div className="ssrw-hero-top">
          <p className="ssrw-kicker">Multi-scheme civic preparation workbench</p>
          <div className="ssrw-toggles">
            <label className="ssrw-toggle-label">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              Low-bandwidth mode
            </label>
            <label className="ssrw-toggle-label">
              <input
                type="checkbox"
                checked={sessionOnly}
                onChange={(e) => handleToggleSessionOnly(e.target.checked)}
              />
              Session-only (no localStorage)
            </label>
          </div>
        </div>

        <h1>State Scholarship Renewal, Attendance Exception &amp; Institution Verification Workbench</h1>
        <p className="ssrw-subtitle">
          Compare official renewal rules across state and national portals, review attendance
          exception readiness, check institution and bank/DBT verification steps, and prepare a
          privacy-safe correction and escalation packet.
        </p>

        <div className="ssrw-callout ssrw-callout-info" role="note">
          <strong>Not an official portal:</strong> {NON_SUBMISSION_DISCLAIMER}
        </div>

        {isOffline && (
          <div className="ssrw-callout ssrw-callout-warn" role="status">
            <strong>Offline mode:</strong> Showing cached reference guidance only. Verify live
            academic-year deadlines, attendance clauses, and portal statuses when back online.
          </div>
        )}

        {storageInfo.error && (
          <div className="ssrw-callout ssrw-callout-warn" role="status">
            {storageInfo.error}
          </div>
        )}

        {redactionNotice && (
          <div className="ssrw-callout ssrw-callout-warn" role="alert">
            <strong>Privacy protection:</strong> {redactionNotice}{' '}
            <button
              type="button"
              className="ssrw-btn ssrw-no-print"
              style={{ marginLeft: '0.5rem', minHeight: '34px', padding: '0.2rem 0.6rem' }}
              onClick={() => setRedactionNotice('')}
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="ssrw-progress-wrap" aria-label="Active scheme checklist progress">
          <div className="ssrw-progress-meta">
            <span>
              <strong>Active scheme:</strong> {activeScheme.schemeCode} — {activeScheme.state}
            </span>
            <span>
              {progress.completed} / {progress.total} checklist items ({progress.percent}%)
            </span>
          </div>
          <div
            className="ssrw-progress-track"
            role="progressbar"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Checklist completion ${progress.percent} percent`}
          >
            <div className="ssrw-progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      </header>

      <nav aria-label="Workbench sections">
        <div className="ssrw-tablist" role="tablist">
          {TABS.map((tab, index) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ssrw-tab-${tab.id}`}
                type="button"
                role="tab"
                className="ssrw-tab"
                aria-selected={selected}
                aria-controls={`ssrw-panel-${tab.id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  announce(`Opened ${tab.label}`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>

      <section
        id="ssrw-main-content"
        tabIndex={-1}
      >
        <div
          id={`ssrw-panel-${activeTab}`}
          role="tabpanel"
          aria-labelledby={`ssrw-tab-${activeTab}`}
        >
          {activeTab === 'overview' && (
            <OverviewPanel
              schemes={schemes}
              filteredSchemes={filteredSchemes}
              activeScheme={activeScheme}
              activeFreshness={activeFreshness}
              filters={filters}
              onFilterChange={(key, value) => setFilters((prev) => ({ ...prev, [key]: value }))}
              onResetFilters={() => setFilters({ state: 'all', status: 'all', searchQuery: '' })}
              onSelectScheme={handleSelectScheme}
              draft={draft}
              onUpdateField={handleUpdateField}
              onUpdateTriage={handleUpdateTriage}
              onLoadSample={handleLoadSample}
              guidance={guidance}
              onJumpToTab={setActiveTab}
              referenceWarning={referenceWarning}
              now={now}
            />
          )}
          {activeTab === 'deadlines' && (
            <RenewalDeadlinesPanel
              scheme={activeScheme}
              freshness={activeFreshness}
              checkedIds={draft.checkedIds}
              onToggle={handleToggleCheck}
            />
          )}
          {activeTab === 'attendance' && (
            <AttendanceExceptionPanel
              scheme={activeScheme}
              freshness={activeFreshness}
              attendance={draft.attendance}
              onUpdateAttendance={handleUpdateAttendance}
              assessment={attendanceAssessment}
              checkedIds={draft.checkedIds}
              onToggle={handleToggleCheck}
            />
          )}
          {activeTab === 'institution' && (
            <InstitutionBankPanel
              scheme={activeScheme}
              freshness={activeFreshness}
              checkedIds={draft.checkedIds}
              onToggle={handleToggleCheck}
            />
          )}
          {activeTab === 'correction' && (
            <CorrectionEscalationPanel
              scheme={activeScheme}
              freshness={activeFreshness}
              checkedIds={draft.checkedIds}
              onToggle={handleToggleCheck}
              chronology={draft.chronology}
              chronologyAnalysis={chronologyAnalysis}
              onAddChronology={handleAddChronology}
              onRemoveChronology={handleRemoveChronology}
            />
          )}
          {activeTab === 'sources' && (
            <SourcesExportPanel
              sourceRegister={sourceRegister}
              notes={draft.notes}
              onUpdateNotes={handleUpdateNotes}
              onDownloadText={handleDownloadText}
              onDownloadJson={handleDownloadJson}
              onDownloadCsv={handleDownloadCsv}
              onPrint={handlePrint}
              onClearDraft={handleClearDraft}
              storageInfo={storageInfo}
            />
          )}
        </div>
      </section>
    </main>
  );
}
