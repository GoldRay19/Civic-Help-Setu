import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CLEARANCE_RECORDS,
  CLEARANCE_THEMES,
  EDITORIAL_EXPLANATIONS,
  JURISDICTION_PROFILES,
  PORTAL_REFERENCE_DATE,
  RECORD_KINDS,
} from './catalog';
import { scanCorrectionNotes } from './privacy';
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from './storage';
import {
  assessOcrStatus,
  buildCitationExport,
  buildRevisionChain,
  detectDuplicateProjectNames,
  evaluateMissingReportPeriods,
  evaluateVerificationFreshness,
  extractReportCsv,
  filterClearanceRecords,
  filterConditions,
  getFilterOptions,
  getPublishableExplanation,
  parseConditionReference,
  sanitizeCatalogRecords,
  summarizeLinkHealth,
} from './portalEngine';
import './portal.css';

const TABS = [
  { id: 'index', label: 'Search & Index' },
  { id: 'conditions', label: 'Conditions & Side-by-Side' },
  { id: 'revisions', label: 'Revisions & Gaps' },
  { id: 'volumes', label: 'Volumes, OCR & Links' },
  { id: 'editorial', label: 'Editorial Review' },
  { id: 'citations', label: 'Citations & Export' },
];

const KIND_LABELS = Object.fromEntries(RECORD_KINDS.map((k) => [k.id, k.label]));
const THEME_LABELS = Object.fromEntries(CLEARANCE_THEMES.map((t) => [t.id, t.label]));

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function EnvironmentalClearancePortal({
  records: rawRecords = CLEARANCE_RECORDS,
  explanations = EDITORIAL_EXPLANATIONS,
  referenceDate = PORTAL_REFERENCE_DATE,
  initialLoading = false,
  initialError = null,
}) {
  const safeRecords = useMemo(() => sanitizeCatalogRecords(rawRecords), [rawRecords]);
  const filterOptions = useMemo(() => getFilterOptions(safeRecords), [safeRecords]);
  const duplicateGroups = useMemo(
    () => detectDuplicateProjectNames(safeRecords),
    [safeRecords],
  );

  const [activeTab, setActiveTab] = useState('index');
  const [selectedId, setSelectedId] = useState(
    () =>
      safeRecords.find((r) => r.id === 'EC-DEMO-MH-2024-0192')?.id ||
      safeRecords[0]?.id ||
      '',
  );
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState(initialError);
  const [liveStatus, setLiveStatus] = useState('');

  // Index filters
  const [query, setQuery] = useState('');
  const [authority, setAuthority] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [theme, setTheme] = useState('all');
  const [recordKind, setRecordKind] = useState('all');
  const [freshnessFilter, setFreshnessFilter] = useState('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [sortBy, setSortBy] = useState('approvalDateDesc');
  const [includeDemos, setIncludeDemos] = useState(true);

  // Condition tab filters
  const [condQuery, setCondQuery] = useState('');
  const [condTheme, setCondTheme] = useState('all');
  const [condKind, setCondKind] = useState('all');
  const [condVolume, setCondVolume] = useState('all');
  const [scheduleOnly, setScheduleOnly] = useState(false);

  // Citation tab
  const [citationFormat, setCitationFormat] = useState('text');

  // Local workspace state (OCR correction queue, editorial reviews, broken link reports, bookmarks)
  const [workspace, setWorkspace] = useState(() => loadWorkspaceState());

  // OCR correction form state
  const [ocrDraftVolumeId, setOcrDraftVolumeId] = useState('');
  const [ocrDraftSpanRef, setOcrDraftSpanRef] = useState('');
  const [ocrDraftOriginal, setOcrDraftOriginal] = useState('');
  const [ocrDraftCorrected, setOcrDraftCorrected] = useState('');
  const [ocrDraftNote, setOcrDraftNote] = useState('');

  // Editorial review form state
  const [reviewRoleInput, setReviewRoleInput] = useState('Environmental Policy Editor');
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const tabRefs = useRef([]);

  useEffect(() => {
    saveWorkspaceState(workspace);
  }, [workspace]);

  const filteredRecords = useMemo(
    () =>
      filterClearanceRecords(safeRecords, {
        query,
        authority,
        state: stateFilter,
        theme,
        recordKind,
        freshness: freshnessFilter,
        fromDate,
        toDate,
        sortBy,
        includeDemos,
        referenceDate,
      }),
    [
      safeRecords,
      query,
      authority,
      stateFilter,
      theme,
      recordKind,
      freshnessFilter,
      fromDate,
      toDate,
      sortBy,
      includeDemos,
      referenceDate,
    ],
  );

  const selectedRecord = useMemo(
    () => safeRecords.find((r) => r.id === selectedId) || filteredRecords[0] || null,
    [safeRecords, selectedId, filteredRecords],
  );

  const selectedFreshness = useMemo(
    () =>
      selectedRecord
        ? evaluateVerificationFreshness(selectedRecord.lastVerifiedDate, referenceDate)
        : null,
    [selectedRecord, referenceDate],
  );

  const selectedRevisionChain = useMemo(
    () => (selectedRecord ? buildRevisionChain(selectedRecord) : null),
    [selectedRecord],
  );

  const selectedMissingPeriods = useMemo(
    () =>
      selectedRecord
        ? evaluateMissingReportPeriods(selectedRecord, referenceDate)
        : null,
    [selectedRecord, referenceDate],
  );

  const selectedLinkHealth = useMemo(
    () =>
      selectedRecord
        ? summarizeLinkHealth(selectedRecord, workspace.brokenLinkReports)
        : null,
    [selectedRecord, workspace.brokenLinkReports],
  );

  const filteredConditions = useMemo(
    () =>
      filterConditions(selectedRecord?.conditions || [], {
        query: condQuery,
        theme: condTheme,
        recordKind: condKind,
        volumeId: condVolume,
        scheduleOnly,
      }),
    [selectedRecord, condQuery, condTheme, condKind, condVolume, scheduleOnly],
  );

  const ocrPrivacyScan = useMemo(
    () => scanCorrectionNotes(`${ocrDraftCorrected} ${ocrDraftNote}`),
    [ocrDraftCorrected, ocrDraftNote],
  );

  const citationPreview = useMemo(
    () =>
      selectedRecord
        ? buildCitationExport(selectedRecord, citationFormat, {
            accessedDate: referenceDate,
          })
        : '',
    [selectedRecord, citationFormat, referenceDate],
  );

  const resetAllFilters = useCallback(() => {
    setQuery('');
    setAuthority('all');
    setStateFilter('all');
    setTheme('all');
    setRecordKind('all');
    setFreshnessFilter('all');
    setFromDate('');
    setToDate('');
    setSortBy('approvalDateDesc');
    setIncludeDemos(true);
    setLiveStatus('Filters reset. Showing all indexed clearance records.');
  }, []);

  const handleRetrySource = useCallback(() => {
    setLoadError(null);
    setIsLoading(false);
    setLiveStatus('Source catalog reloaded from local verified index.');
  }, []);

  const handleTabKeyDown = useCallback((event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  }, []);

  const handleSelectRecord = useCallback((recordId, targetTab = null) => {
    setSelectedId(recordId);
    setCondVolume('all');
    if (targetTab) setActiveTab(targetTab);
    setLiveStatus(`Selected clearance record ${recordId}.`);
  }, []);

  const handlePrefillOcrSpan = useCallback((volumeId, span) => {
    setOcrDraftVolumeId(volumeId);
    setOcrDraftSpanRef(span.pageRef || '');
    setOcrDraftOriginal(span.extractedText || '');
    setOcrDraftCorrected('');
    setOcrDraftNote(span.suspectedIssue || '');
    setLiveStatus(`Loaded OCR span from ${span.pageRef || volumeId} for manual correction.`);
  }, []);

  const handleSubmitOcrCorrection = useCallback(
    (event) => {
      event.preventDefault();
      if (!selectedRecord || !ocrDraftCorrected.trim()) return;
      const entry = {
        correctionId: `CORR-${Date.now()}`,
        clearanceId: selectedRecord.id,
        volumeId: ocrDraftVolumeId || selectedRecord.volumes?.[0]?.volumeId || 'unknown',
        pageRef: ocrDraftSpanRef.trim() || 'Unspecified page',
        originalText: ocrDraftOriginal.trim(),
        proposedText: ocrDraftCorrected.trim(),
        reviewerNote: ocrDraftNote.trim(),
        status: 'pending_verification',
        submittedDate: referenceDate,
        privacyWarningCount: ocrPrivacyScan.findings.length,
      };
      setWorkspace((prev) => ({
        ...prev,
        ocrCorrections: [entry, ...prev.ocrCorrections],
      }));
      setOcrDraftCorrected('');
      setOcrDraftNote('');
      setLiveStatus('OCR correction queued locally for maintainer review. Official text remains unchanged.');
    },
    [
      selectedRecord,
      ocrDraftVolumeId,
      ocrDraftSpanRef,
      ocrDraftOriginal,
      ocrDraftCorrected,
      ocrDraftNote,
      referenceDate,
      ocrPrivacyScan.findings.length,
    ],
  );

  const handleFlagBrokenLink = useCallback(
    (clearanceId, volumeId, label) => {
      setWorkspace((prev) => {
        const exists = prev.brokenLinkReports.some(
          (r) => r.clearanceId === clearanceId && r.volumeId === volumeId,
        );
        if (exists) return prev;
        return {
          ...prev,
          brokenLinkReports: [
            {
              clearanceId,
              volumeId,
              label,
              reportedDate: referenceDate,
            },
            ...prev.brokenLinkReports,
          ],
        };
      });
      setLiveStatus(`Flagged broken link for ${label} in local workspace.`);
    },
    [referenceDate],
  );

  const handleToggleBookmark = useCallback((clearanceId) => {
    setWorkspace((prev) => {
      const exists = prev.savedCitationIds.includes(clearanceId);
      return {
        ...prev,
        savedCitationIds: exists
          ? prev.savedCitationIds.filter((id) => id !== clearanceId)
          : [clearanceId, ...prev.savedCitationIds],
      };
    });
  }, []);

  const handleApproveExplanation = useCallback(
    (explanationId) => {
      if (!reviewConfirmed || !reviewRoleInput.trim()) return;
      setWorkspace((prev) => ({
        ...prev,
        editorialDecisions: {
          ...prev.editorialDecisions,
          [explanationId]: {
            reviewStatus: 'approved',
            reviewerRole: reviewRoleInput.trim(),
            reviewedDate: referenceDate,
            reviewNote: reviewNoteInput.trim() || 'Checked against source wording.',
          },
        },
      }));
      setReviewNoteInput('');
      setReviewConfirmed(false);
      setLiveStatus(`Editorial explanation ${explanationId} approved in local workspace preview.`);
    },
    [reviewConfirmed, reviewRoleInput, reviewNoteInput, referenceDate],
  );

  const handleRejectExplanation = useCallback(
    (explanationId) => {
      setWorkspace((prev) => ({
        ...prev,
        editorialDecisions: {
          ...prev.editorialDecisions,
          [explanationId]: {
            reviewStatus: 'rejected',
            reviewerRole: reviewRoleInput.trim() || 'Editorial Reviewer',
            reviewedDate: referenceDate,
            reviewNote: reviewNoteInput.trim() || 'Withheld pending correction.',
          },
        },
      }));
      setReviewNoteInput('');
      setReviewConfirmed(false);
      setLiveStatus(`Editorial explanation ${explanationId} withheld from public view.`);
    },
    [reviewRoleInput, reviewNoteInput, referenceDate],
  );

  const handleResetLocalWorkspace = useCallback(() => {
    clearWorkspaceState();
    setWorkspace({
      ocrCorrections: [],
      editorialDecisions: {},
      brokenLinkReports: [],
      savedCitationIds: [],
    });
    setLiveStatus('Local OCR drafts, review decisions, and link flags cleared.');
  }, []);

  const handleDownloadCitation = useCallback(() => {
    if (!selectedRecord || !citationPreview) return;
    const extMap = { text: 'txt', bibtex: 'bib', ris: 'ris', json: 'json' };
    const mimeMap = {
      text: 'text/plain;charset=utf-8',
      bibtex: 'application/x-bibtex;charset=utf-8',
      ris: 'application/x-research-info-systems;charset=utf-8',
      json: 'application/json;charset=utf-8',
    };
    downloadTextFile(
      `${selectedRecord.id}-citation.${extMap[citationFormat] || 'txt'}`,
      citationPreview,
      mimeMap[citationFormat] || 'text/plain;charset=utf-8',
    );
    setLiveStatus(`Prepared ${citationFormat.toUpperCase()} citation download for ${selectedRecord.id}.`);
  }, [selectedRecord, citationPreview, citationFormat]);

  const handleDownloadCsv = useCallback(() => {
    const csv = extractReportCsv(filteredRecords);
    downloadTextFile('environmental-clearance-index.csv', csv, 'text/csv;charset=utf-8');
    setLiveStatus(`Exported ${filteredRecords.length} clearance record(s) to CSV.`);
  }, [filteredRecords]);

  return (
    <div className="section ecp-portal">
      <div className="container">
        <Link to="/learn" className="ecp-back-link">
          ← Back to civic learning tools
        </Link>

        <header className="ecp-header">
          <h1>Public Environmental Clearance Compliance Report &amp; Condition Search Portal</h1>
          <p className="ecp-lead">
            Navigate environmental clearance approvals, searchable condition references,
            amendments, compliance submissions, inspection observations, OCR confidence flags,
            and downloadable citations while preserving official provenance.
          </p>
        </header>

        <div className="ecp-sr-only" role="status" aria-live="polite">
          {liveStatus}
        </div>

        <aside className="ecp-callout ecp-callout--info" aria-label="Provenance and non-legal notice">
          <h2>Source integrity &amp; plain-language boundaries</h2>
          <ul>
            <li>
              <strong>Official records stay separate from editorial explanations.</strong>{' '}
              Plain-language summaries appear only after editorial review and never replace official clearance wording.
            </li>
            <li>
              <strong>Illustrative demo records are explicitly labeled</strong> to showcase multi-volume reports,
              duplicate project names, amendments, OCR correction workflows, and broken links without fabricating real government orders.
            </li>
            <li>
              <strong>Missing report periods never establish a violation.</strong> They indicate only that a filing was not located in this index.
            </li>
            <li>
              <strong>Ecological privacy:</strong> Exact site coordinates are generalized or suppressed when disclosure could create ecological harm.
            </li>
          </ul>
        </aside>

        {isLoading && (
          <div className="ecp-callout ecp-callout--info" role="status" aria-busy="true">
            <h2>Loading environmental clearance records…</h2>
            <p>Please wait while source metadata, verification dates, and link checks are retrieved.</p>
          </div>
        )}

        {loadError && (
          <div className="ecp-callout ecp-callout--error" role="alert">
            <h2>Unable to retrieve latest source feed</h2>
            <p>{String(loadError)}</p>
            <p>
              Recovery guidance: verify connectivity, check official portals directly at{' '}
              <a href="https://parivesh.nic.in/" target="_blank" rel="noopener noreferrer">
                parivesh.nic.in
              </a>
              , or retry loading the last verified local index below.
            </p>
            <button type="button" className="ecp-button ecp-button--primary" onClick={handleRetrySource}>
              Retry source retrieval
            </button>
          </div>
        )}

        {selectedRecord && (
          <section className="ecp-selected-bar" aria-label="Selected clearance record summary">
            <div className="ecp-selected-bar__meta">
              <strong>Selected record: {selectedRecord.projectName}</strong>
              <p>
                ID: <code>{selectedRecord.id}</code> · Authority: {selectedRecord.authority} · Jurisdiction:{' '}
                {selectedRecord.jurisdiction} · Last verified:{' '}
                {selectedRecord.lastVerifiedDate || 'Unavailable'}
              </p>
              <div className="ecp-badges">
                <span className={`ecp-badge ecp-badge--${selectedRecord.status}`}>
                  Status: {selectedRecord.status}
                </span>
                {selectedRecord.isIllustrativeDemo && (
                  <span className="ecp-badge ecp-badge--demo">Illustrative demo</span>
                )}
                {selectedFreshness && (
                  <span className={`ecp-badge ecp-badge--${selectedFreshness.status}`}>
                    {selectedFreshness.label}
                  </span>
                )}
                {selectedLinkHealth?.hasIssues && (
                  <span className="ecp-badge ecp-badge--broken">
                    {selectedLinkHealth.counts.broken} broken / {selectedLinkHealth.counts.timeout} timeout link(s)
                  </span>
                )}
              </div>
            </div>
            <div className="ecp-selected-bar__actions ecp-no-print">
              <button
                type="button"
                className="ecp-button"
                onClick={() => handleToggleBookmark(selectedRecord.id)}
              >
                {workspace.savedCitationIds.includes(selectedRecord.id)
                  ? 'Saved in citations'
                  : 'Save citation'}
              </button>
              {selectedRecord.safeSourceUrl && (
                <a
                  href={selectedRecord.safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ecp-button"
                >
                  Open official source ↗
                </a>
              )}
            </div>
          </section>
        )}

        {selectedRecord && selectedFreshness?.isStale && (
          <div className="ecp-callout ecp-callout--warn" role="alert">
            <h2>Stale verification data warning</h2>
            <p>
              This record was last verified on <strong>{selectedRecord.lastVerifiedDate || 'unknown date'}</strong>{' '}
              ({selectedFreshness.label}). Treat dates, status, and linked documents as unconfirmed until checked directly with{' '}
              <strong>{selectedRecord.authority}</strong>.
            </p>
          </div>
        )}

        {selectedRecord && selectedRecord.sourceAvailability === 'unavailable' && (
          <div className="ecp-callout ecp-callout--error" role="alert">
            <h2>Source document currently unavailable</h2>
            <p>
              The primary archive PDF for <code>{selectedRecord.id}</code> could not be retrieved during the last check.
              Missing fields are left blank rather than guessed. Check the authority portal directly or file a record-copy request if needed.
            </p>
          </div>
        )}

        {selectedRecord && selectedRevisionChain?.isSuperseded && (
          <div className="ecp-callout ecp-callout--warn" role="alert">
            <h2>Superseded approval record</h2>
            <p>
              <code>{selectedRecord.id}</code> has been superseded by{' '}
              <code>{selectedRevisionChain.supersededById}</code>. Retained for historical reference only.
            </p>
            {selectedRevisionChain.supersededById && (
              <button
                type="button"
                className="ecp-button"
                onClick={() => handleSelectRecord(selectedRevisionChain.supersededById, 'conditions')}
              >
                Switch to active replacement ({selectedRevisionChain.supersededById})
              </button>
            )}
          </div>
        )}

        <div role="tablist" aria-label="Portal sections" className="ecp-tablist">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`ecp-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`ecp-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ecp-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Search & Index */}
        <section
          role="tabpanel"
          id="ecp-panel-index"
          aria-labelledby="ecp-tab-index"
          hidden={activeTab !== 'index'}
        >
          <h2>Clearance Record Index</h2>

          {duplicateGroups.length > 0 && (
            <div className="ecp-callout ecp-callout--duplicate">
              <h3>Duplicate project names kept separate</h3>
              <p>
                The following records share the same project name but belong to distinct clearances, authorities, or dates. Always verify by Clearance ID:
              </p>
              <ul>
                {duplicateGroups.map((group) => (
                  <li key={group.normalizedName}>
                    <strong>{group.entries[0].projectName}:</strong>{' '}
                    {group.entries
                      .map(
                        (e) =>
                          `${e.id} (${e.authority}, ${e.state}, ${e.approvalDate || 'date n/a'})`,
                      )
                      .join(' vs ')}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            className="ecp-filters ecp-no-print"
            aria-label="Filter clearance records"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="ecp-field">
              <label htmlFor="ecp-search">Search project, ID, authority, location or condition</label>
              <input
                id="ecp-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Kaveri, turbidity, Solapur"
              />
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-authority">Authority</label>
              <select
                id="ecp-authority"
                value={authority}
                onChange={(e) => setAuthority(e.target.value)}
              >
                <option value="all">All authorities</option>
                {filterOptions.authorities.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-state">Location / State</label>
              <select
                id="ecp-state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All jurisdictions</option>
                {filterOptions.states.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-theme">Condition theme</label>
              <select id="ecp-theme" value={theme} onChange={(e) => setTheme(e.target.value)}>
                <option value="all">All themes</option>
                {CLEARANCE_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-kind">Record type</label>
              <select
                id="ecp-kind"
                value={recordKind}
                onChange={(e) => setRecordKind(e.target.value)}
              >
                <option value="all">All record types</option>
                {RECORD_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-freshness">Source freshness</label>
              <select
                id="ecp-freshness"
                value={freshnessFilter}
                onChange={(e) => setFreshnessFilter(e.target.value)}
              >
                <option value="all">Any freshness</option>
                <option value="fresh">Fresh (≤ 90 days)</option>
                <option value="aging">Aging (91–180 days)</option>
                <option value="stale">Stale (&gt; 180 days)</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-from-date">Approval date from</label>
              <input
                id="ecp-from-date"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-to-date">Approval date to</label>
              <input
                id="ecp-to-date"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>

            <div className="ecp-field">
              <label htmlFor="ecp-sort">Sort by</label>
              <select id="ecp-sort" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="approvalDateDesc">Approval date (newest)</option>
                <option value="approvalDateAsc">Approval date (oldest)</option>
                <option value="lastVerifiedDesc">Last verified (newest)</option>
                <option value="projectNameAsc">Project name (A–Z)</option>
              </select>
            </div>

            <div className="ecp-field">
              <label className="ecp-checkbox">
                <input
                  type="checkbox"
                  checked={includeDemos}
                  onChange={(e) => setIncludeDemos(e.target.checked)}
                />
                Include illustrative workflow demos
              </label>
              <button type="button" className="ecp-button" onClick={resetAllFilters}>
                Reset filters
              </button>
            </div>
          </form>

          <p>
            Showing <strong>{filteredRecords.length}</strong> of <strong>{safeRecords.length}</strong>{' '}
            indexed clearance record(s). Reference evaluation date: <code>{referenceDate}</code>.
          </p>

          {filteredRecords.length === 0 ? (
            <div className="ecp-empty" role="status">
              <h3>No clearance records match these filters</h3>
              <p>Try widening the approval date range, switching themes to All, or resetting filters.</p>
              <button type="button" className="ecp-button ecp-button--primary" onClick={resetAllFilters}>
                Reset all filters
              </button>
            </div>
          ) : (
            <div className="ecp-card-list">
              {filteredRecords.map((rec) => {
                const freshness = evaluateVerificationFreshness(rec.lastVerifiedDate, referenceDate);
                const linkSummary = summarizeLinkHealth(rec, workspace.brokenLinkReports);
                const isSelected = selectedRecord?.id === rec.id;
                return (
                  <article
                    key={rec.id}
                    className={`ecp-card${isSelected ? ' ecp-card--selected' : ''}`}
                  >
                    <div className="ecp-card__header">
                      <div>
                        <h3>{rec.projectName}</h3>
                        <p style={{ margin: '0.15rem 0 0', fontSize: '0.88rem' }}>
                          <code>{rec.id}</code> · {rec.authority}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={`ecp-button${isSelected ? ' ecp-button--primary' : ''}`}
                        onClick={() => handleSelectRecord(rec.id, 'conditions')}
                      >
                        {isSelected ? 'Viewing conditions' : 'Inspect conditions'}
                      </button>
                    </div>

                    <div className="ecp-badges">
                      <span className={`ecp-badge ecp-badge--${rec.status}`}>{rec.status}</span>
                      <span className={`ecp-badge ecp-badge--${freshness.status}`}>{freshness.label}</span>
                      <span className="ecp-badge ecp-badge--demo">
                        {rec.isIllustrativeDemo ? 'Illustrative demo' : 'Official portal reference'}
                      </span>
                      {rec.sourceAvailability === 'unavailable' && (
                        <span className="ecp-badge ecp-badge--broken">Source unavailable</span>
                      )}
                      {linkSummary.hasIssues && (
                        <span className="ecp-badge ecp-badge--broken">
                          Broken/timeout links: {linkSummary.counts.broken + linkSummary.counts.timeout}
                        </span>
                      )}
                    </div>

                    <dl className="ecp-meta-grid">
                      <div>
                        <dt>Jurisdiction</dt>
                        <dd>{rec.jurisdiction}</dd>
                      </div>
                      <div>
                        <dt>Approval date</dt>
                        <dd>{rec.approvalDate || 'Not stated'}</dd>
                      </div>
                      <div>
                        <dt>Effective date</dt>
                        <dd>{rec.effectiveDate || 'Not stated'}</dd>
                      </div>
                      <div>
                        <dt>Publication date</dt>
                        <dd>{rec.publicationDate || 'Not stated'}</dd>
                      </div>
                      <div>
                        <dt>Last verified</dt>
                        <dd>{rec.lastVerifiedDate || 'Unavailable'}</dd>
                      </div>
                      <div>
                        <dt>Location (safe)</dt>
                        <dd>{rec.safeCoordinates?.displayLabel || rec.locationLabel}</dd>
                      </div>
                      <div>
                        <dt>Volumes / Conditions</dt>
                        <dd>
                          {rec.volumes?.length || 0} volume(s) · {rec.conditions?.length || 0} indexed item(s)
                        </dd>
                      </div>
                      <div>
                        <dt>Reporting schedule</dt>
                        <dd>
                          {rec.reportingSchedule?.isStated
                            ? `${rec.reportingSchedule.frequencyLabel} (${rec.reportingSchedule.dueDatesRaw})`
                            : 'Not stated in official excerpt'}
                        </dd>
                      </div>
                    </dl>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TAB 2: Conditions & Side-by-Side */}
        <section
          role="tabpanel"
          id="ecp-panel-conditions"
          aria-labelledby="ecp-tab-conditions"
          hidden={activeTab !== 'conditions'}
        >
          <h2>Searchable Conditions &amp; Side-by-Side View</h2>
          <p>
            Official wording (left) is always kept separate from editorially reviewed plain-language
            explanations (right). Unreviewed, draft, or rejected summaries are withheld until approved.
          </p>

          <form
            className="ecp-filters ecp-no-print"
            aria-label="Filter extracted conditions"
            onSubmit={(e) => e.preventDefault()}
          >
            <div className="ecp-field">
              <label htmlFor="ecp-cond-search">Search condition text or reference</label>
              <input
                id="ecp-cond-search"
                type="search"
                value={condQuery}
                onChange={(e) => setCondQuery(e.target.value)}
                placeholder="e.g. turbidity, Sec 3.1, plantation"
              />
            </div>
            <div className="ecp-field">
              <label htmlFor="ecp-cond-theme">Theme</label>
              <select
                id="ecp-cond-theme"
                value={condTheme}
                onChange={(e) => setCondTheme(e.target.value)}
              >
                <option value="all">All themes</option>
                {CLEARANCE_THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ecp-field">
              <label htmlFor="ecp-cond-kind">Entry classification</label>
              <select
                id="ecp-cond-kind"
                value={condKind}
                onChange={(e) => setCondKind(e.target.value)}
              >
                <option value="all">All classifications</option>
                {RECORD_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ecp-field">
              <label htmlFor="ecp-cond-vol">Volume</label>
              <select
                id="ecp-cond-vol"
                value={condVolume}
                onChange={(e) => setCondVolume(e.target.value)}
              >
                <option value="all">All volumes</option>
                {(selectedRecord?.volumes || []).map((v) => (
                  <option key={v.volumeId} value={v.volumeId}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ecp-field">
              <label className="ecp-checkbox">
                <input
                  type="checkbox"
                  checked={scheduleOnly}
                  onChange={(e) => setScheduleOnly(e.target.checked)}
                />
                Only items with stated frequency / due date
              </label>
            </div>
          </form>

          {filteredConditions.length === 0 ? (
            <div className="ecp-empty" role="status">
              <h3>No condition sections match your current filters</h3>
              <p>Clear condition filters or select another clearance record in Search &amp; Index.</p>
            </div>
          ) : (
            <div className="ecp-card-list">
              {filteredConditions.map((cond) => {
                const parsedRef = parseConditionReference(cond.reference);
                const explanation = getPublishableExplanation(
                  cond.conditionId,
                  explanations,
                  workspace.editorialDecisions,
                );
                return (
                  <article key={cond.conditionId} className="ecp-card">
                    <div className="ecp-card__header">
                      <div>
                        <h3>{cond.reference}</h3>
                        <p style={{ margin: '0.15rem 0 0', fontSize: '0.86rem' }}>
                          {parsedRef.volume ? `Volume: ${parsedRef.volume}` : 'Volume n/a'}
                          {parsedRef.section ? ` · ${parsedRef.section}` : ''}
                          {cond.pageRef ? ` · ${cond.pageRef}` : ''}
                        </p>
                      </div>
                      {cond.safeSourceUrl && (
                        <a
                          href={cond.safeSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ecp-button"
                        >
                          Original doc ↗
                        </a>
                      )}
                    </div>

                    <div className="ecp-badges">
                      <span className="ecp-badge ecp-badge--kind">
                        {KIND_LABELS[cond.recordKind] || cond.recordKind}
                      </span>
                      {(cond.themes || []).map((t) => (
                        <span key={t} className="ecp-badge ecp-badge--demo">
                          {THEME_LABELS[t] || t}
                        </span>
                      ))}
                      {cond.submissionDate && (
                        <span className="ecp-badge ecp-badge--ok">
                          Submitted: {cond.submissionDate}
                        </span>
                      )}
                      {cond.inspectionDate && (
                        <span className="ecp-badge ecp-badge--warn">
                          Inspected: {cond.inspectionDate}
                        </span>
                      )}
                    </div>

                    <p style={{ margin: '0.3rem 0', fontSize: '0.9rem' }}>
                      <strong>Reporting frequency / due date:</strong>{' '}
                      {cond.reportingFrequencyRaw || cond.dueDatesRaw
                        ? `${cond.reportingFrequencyRaw || 'Frequency not stated'} — Due: ${cond.dueDatesRaw || 'Not stated'}`
                        : 'Not stated in official excerpt'}
                    </p>

                    <div className="ecp-side-by-side">
                      <div className="ecp-pane ecp-pane--source">
                        <h4>Original official wording (source record)</h4>
                        <p style={{ margin: 0 }}>{cond.originalWording}</p>
                      </div>
                      <div
                        className={`ecp-pane ${
                          explanation.isPublished ? 'ecp-pane--editorial' : 'ecp-pane--gated'
                        }`}
                      >
                        <h4>
                          Plain-language explanation{' '}
                          <span className={`ecp-badge ecp-badge--${explanation.reviewStatus}`}>
                            {explanation.isPublished ? 'Editorially approved' : explanation.reviewStatus}
                          </span>
                        </h4>
                        {explanation.isPublished ? (
                          <>
                            <p style={{ margin: 0 }}>{explanation.summary}</p>
                            <p style={{ margin: '0.4rem 0 0', fontSize: '0.82rem' }}>
                              Reviewed by: {explanation.reviewerRole} on {explanation.reviewedDate}.{' '}
                              {explanation.editorialNote}
                            </p>
                          </>
                        ) : (
                          <p style={{ margin: 0 }}>
                            {explanation.gateMessage}
                            {explanation.hasExplanation && (
                              <>
                                {' '}
                                Open the <strong>Editorial Review</strong> tab to inspect or approve it.
                              </>
                            )}
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TAB 3: Revisions & Compliance Gaps */}
        <section
          role="tabpanel"
          id="ecp-panel-revisions"
          aria-labelledby="ecp-tab-revisions"
          hidden={activeTab !== 'revisions'}
        >
          <h2>Addenda, Amendments, Extensions &amp; Missing Report Periods</h2>

          <h3>Revision lineage for {selectedRecord?.projectName}</h3>
          <ol className="ecp-timeline">
            {(selectedRevisionChain?.entries || []).map((rev) => (
              <li key={rev.revisionId} className="ecp-timeline__item">
                <div className="ecp-badges">
                  <span className="ecp-badge ecp-badge--kind">{rev.type}</span>
                  {rev.referenceNumber && <code>{rev.referenceNumber}</code>}
                </div>
                <h4 style={{ margin: '0.2rem 0' }}>{rev.label}</h4>
                <p style={{ margin: '0.2rem 0' }}>{rev.summary}</p>
                <p style={{ margin: '0.2rem 0', fontSize: '0.86rem' }}>
                  Effective: {rev.effectiveDate || 'Not stated'} · Published:{' '}
                  {rev.publicationDate || 'Not stated'} · Verified:{' '}
                  {rev.lastVerifiedDate || 'Unavailable'}
                  {rev.safeSourceUrl && (
                    <>
                      {' '}
                      ·{' '}
                      <a href={rev.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                        Source ↗
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ol>

          <h3 style={{ marginTop: '1.25rem' }}>Compliance reporting periods</h3>
          {selectedMissingPeriods && (
            <div className="ecp-card">
              <p>
                <strong>Official schedule:</strong>{' '}
                {selectedMissingPeriods.status === 'not_stated'
                  ? 'Not stated in official excerpt.'
                  : `${selectedMissingPeriods.frequencyLabel} (Due: ${selectedMissingPeriods.dueDatesRaw})`}
              </p>
              <p className="ecp-callout ecp-callout--info" style={{ marginBlock: '0.6rem' }}>
                {selectedMissingPeriods.disclaimer}
              </p>

              {selectedMissingPeriods.missingPeriods.length > 0 && (
                <div>
                  <h4>Periods not located in indexed filings ({selectedMissingPeriods.missingPeriods.length})</h4>
                  <ul>
                    {selectedMissingPeriods.missingPeriods.map((p) => (
                      <li key={p.periodId}>
                        <strong>{p.label}</strong> (due date stated: {p.dueDate}, {p.daysSinceDueDate} day(s) ago) —{' '}
                        {p.neutralStatus}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {selectedMissingPeriods.submittedPeriods.length > 0 && (
                <div>
                  <h4>Indexed submissions ({selectedMissingPeriods.submittedPeriods.length})</h4>
                  <ul>
                    {selectedMissingPeriods.submittedPeriods.map((p) => (
                      <li key={p.periodId}>
                        <strong>{p.label}</strong> — submitted {p.submittedDate} (Volume ID: <code>{p.volumeId}</code>)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <h3 style={{ marginTop: '1.25rem' }}>Jurisdiction reference profiles</h3>
          <div className="ecp-table-wrap">
            <table className="ecp-table">
              <thead>
                <tr>
                  <th>Jurisdiction</th>
                  <th>Authority</th>
                  <th>Effective / Publication</th>
                  <th>Last verified</th>
                  <th>Official portal</th>
                </tr>
              </thead>
              <tbody>
                {JURISDICTION_PROFILES.map((profile) => {
                  const f = evaluateVerificationFreshness(profile.lastVerifiedDate, referenceDate);
                  return (
                    <tr key={profile.id}>
                      <td>{profile.state}</td>
                      <td>{profile.authority}</td>
                      <td>
                        {profile.effectiveDate || 'Not stated'} / {profile.publicationDate || 'Not stated'}
                      </td>
                      <td>
                        <span className={`ecp-badge ecp-badge--${f.status}`}>{f.label}</span>
                      </td>
                      <td>
                        <a href={profile.portalUrl} target="_blank" rel="noopener noreferrer">
                          {profile.portalUrl}
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* TAB 4: Volumes, OCR & Broken-Link Monitoring */}
        <section
          role="tabpanel"
          id="ecp-panel-volumes"
          aria-labelledby="ecp-tab-volumes"
          hidden={activeTab !== 'volumes'}
        >
          <h2>Multi-Volume Reports, OCR Confidence &amp; Link Health</h2>

          <div className="ecp-card-list">
            {(selectedRecord?.volumes || []).map((vol) => {
              const ocrInfo = assessOcrStatus(vol);
              const flaggedByUser = workspace.brokenLinkReports.some(
                (r) => r.clearanceId === selectedRecord.id && r.volumeId === vol.volumeId,
              );
              const linkState = flaggedByUser ? 'broken' : vol.linkStatus?.status || 'unverified';

              return (
                <article key={vol.volumeId} className="ecp-card">
                  <div className="ecp-card__header">
                    <div>
                      <h3>{vol.label}</h3>
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.86rem' }}>
                        Volume ID: <code>{vol.volumeId}</code> · Pages: {vol.pageCount ?? 'Unknown'} · Published:{' '}
                        {vol.publicationDate || 'Not stated'}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="ecp-button ecp-button--danger"
                      onClick={() => handleFlagBrokenLink(selectedRecord.id, vol.volumeId, vol.label)}
                      disabled={flaggedByUser}
                    >
                      {flaggedByUser ? 'Broken link flagged' : 'Flag broken link'}
                    </button>
                  </div>

                  <div className="ecp-badges">
                    <span className={`ecp-badge ecp-badge--${ocrInfo.band === 'native' ? 'ok' : ocrInfo.band}`}>
                      {ocrInfo.label}
                    </span>
                    <span className={`ecp-badge ecp-badge--${linkState}`}>
                      Link: {linkState}
                      {vol.linkStatus?.httpStatus ? ` (HTTP ${vol.linkStatus.httpStatus})` : ''}
                    </span>
                  </div>

                  <p style={{ fontSize: '0.88rem', margin: '0.35rem 0' }}>
                    {vol.linkStatus?.note || 'No link-check note recorded.'} Last checked:{' '}
                    {vol.linkStatus?.lastCheckedDate || 'Never'}.
                  </p>

                  {vol.ocr?.flaggedSpans?.length > 0 && (
                    <div className="ecp-callout ecp-callout--warn">
                      <h4>OCR passages flagged for manual check</h4>
                      <ul>
                        {vol.ocr.flaggedSpans.map((span) => (
                          <li key={span.spanId} style={{ marginBottom: '0.45rem' }}>
                            <strong>{span.pageRef}</strong> (confidence {span.confidenceScore}%):{' '}
                            “{span.extractedText}” — {span.suspectedIssue}{' '}
                            <button
                              type="button"
                              className="ecp-button"
                              onClick={() => handlePrefillOcrSpan(vol.volumeId, span)}
                            >
                              Propose correction
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <section className="ecp-card" style={{ marginTop: '1rem' }} aria-label="Manual OCR correction workflow">
            <h3>Submit manual OCR correction (local review queue)</h3>
            <p style={{ fontSize: '0.9rem' }}>
              Corrections are saved locally as pending maintainer review and never automatically overwrite official source text.
            </p>
            <form className="ecp-form-grid" onSubmit={handleSubmitOcrCorrection}>
              <div className="ecp-field">
                <label htmlFor="ecp-ocr-vol">Volume</label>
                <select
                  id="ecp-ocr-vol"
                  value={ocrDraftVolumeId}
                  onChange={(e) => setOcrDraftVolumeId(e.target.value)}
                >
                  <option value="">Select volume</option>
                  {(selectedRecord?.volumes || []).map((v) => (
                    <option key={v.volumeId} value={v.volumeId}>
                      {v.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ecp-field">
                <label htmlFor="ecp-ocr-page">Page reference</label>
                <input
                  id="ecp-ocr-page"
                  type="text"
                  value={ocrDraftSpanRef}
                  onChange={(e) => setOcrDraftSpanRef(e.target.value)}
                  placeholder="e.g. p. 44"
                />
              </div>
              <div className="ecp-field">
                <label htmlFor="ecp-ocr-orig">Original OCR text</label>
                <textarea
                  id="ecp-ocr-orig"
                  rows={2}
                  value={ocrDraftOriginal}
                  onChange={(e) => setOcrDraftOriginal(e.target.value)}
                />
              </div>
              <div className="ecp-field">
                <label htmlFor="ecp-ocr-corr">Proposed corrected text</label>
                <textarea
                  id="ecp-ocr-corr"
                  rows={2}
                  required
                  value={ocrDraftCorrected}
                  onChange={(e) => setOcrDraftCorrected(e.target.value)}
                  placeholder="Enter text verified against the scanned page"
                />
              </div>
              <div className="ecp-field">
                <label htmlFor="ecp-ocr-note">Reviewer note</label>
                <input
                  id="ecp-ocr-note"
                  type="text"
                  value={ocrDraftNote}
                  onChange={(e) => setOcrDraftNote(e.target.value)}
                  placeholder="Briefly explain what changed (do not enter personal data or exact GPS)"
                />
              </div>

              {ocrPrivacyScan.hasWarnings && (
                <div className="ecp-callout ecp-callout--warn" role="alert">
                  <h4>Privacy &amp; ecological safety warning</h4>
                  <ul>
                    {ocrPrivacyScan.findings.map((f) => (
                      <li key={f.type}>{f.message}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <button type="submit" className="ecp-button ecp-button--primary">
                  Queue OCR correction
                </button>
              </div>
            </form>

            {workspace.ocrCorrections.length > 0 && (
              <div style={{ marginTop: '0.85rem' }}>
                <h4>Queued local OCR corrections ({workspace.ocrCorrections.length})</h4>
                <ul>
                  {workspace.ocrCorrections.map((c) => (
                    <li key={c.correctionId}>
                      <code>{c.clearanceId}</code> · {c.volumeId} ({c.pageRef}): “{c.proposedText}” —{' '}
                      <span className="ecp-badge ecp-badge--pending_review">{c.status}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </section>

        {/* TAB 5: Editorial Review Queue */}
        <section
          role="tabpanel"
          id="ecp-panel-editorial"
          aria-labelledby="ecp-tab-editorial"
          hidden={activeTab !== 'editorial'}
        >
          <h2>Editorial Review Gate (Plain-Language Summaries)</h2>
          <p>
            No interpreted plain-language explanation is published on the Conditions tab until it carries an{' '}
            <strong>approved</strong> editorial decision with reviewer role and review date.
          </p>

          <div className="ecp-filters">
            <div className="ecp-field">
              <label htmlFor="ecp-reviewer-role">Reviewer role (local preview)</label>
              <input
                id="ecp-reviewer-role"
                type="text"
                value={reviewRoleInput}
                onChange={(e) => setReviewRoleInput(e.target.value)}
              />
            </div>
            <div className="ecp-field">
              <label htmlFor="ecp-review-note">Review note</label>
              <input
                id="ecp-review-note"
                type="text"
                value={reviewNoteInput}
                onChange={(e) => setReviewNoteInput(e.target.value)}
                placeholder="Confirm wording checked against official PDF"
              />
            </div>
            <div className="ecp-field">
              <label className="ecp-checkbox">
                <input
                  type="checkbox"
                  checked={reviewConfirmed}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                />
                I verified this summary against the official source wording
              </label>
            </div>
          </div>

          <div className="ecp-card-list">
            {explanations.map((exp) => {
              const effective = getPublishableExplanation(
                exp.sourceConditionId,
                explanations,
                workspace.editorialDecisions,
              );
              return (
                <article key={exp.explanationId} className="ecp-card">
                  <div className="ecp-card__header">
                    <div>
                      <h3>
                        {exp.explanationId} → <code>{exp.sourceConditionId}</code>
                      </h3>
                      <p style={{ margin: '0.15rem 0 0', fontSize: '0.86rem' }}>
                        Clearance: <code>{exp.clearanceId}</code> · Updated: {exp.lastUpdatedDate}
                      </p>
                    </div>
                    <span className={`ecp-badge ecp-badge--${effective.reviewStatus}`}>
                      {effective.reviewStatus}
                    </span>
                  </div>
                  <p>{exp.plainLanguageSummary}</p>
                  <p style={{ fontSize: '0.86rem' }}>
                    <strong>Note:</strong> {exp.editorialNote}
                    {effective.reviewerRole && effective.reviewedDate
                      ? ` · Reviewed by ${effective.reviewerRole} on ${effective.reviewedDate}`
                      : ''}
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="ecp-button ecp-button--primary"
                      disabled={!reviewConfirmed || !reviewRoleInput.trim()}
                      onClick={() => handleApproveExplanation(exp.explanationId)}
                    >
                      Approve for display
                    </button>
                    <button
                      type="button"
                      className="ecp-button ecp-button--danger"
                      onClick={() => handleRejectExplanation(exp.explanationId)}
                    >
                      Withhold / reject
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* TAB 6: Citations & Export */}
        <section
          role="tabpanel"
          id="ecp-panel-citations"
          aria-labelledby="ecp-tab-citations"
          hidden={activeTab !== 'citations'}
        >
          <h2>Downloadable Citations &amp; Researcher Exports</h2>
          <p>
            Exported citations preserve explicit jurisdiction, provenance, effective/verification dates,
            safe HTTPS URLs, and generalized coordinates only.
          </p>

          <div className="ecp-filters">
            <div className="ecp-field">
              <label htmlFor="ecp-cite-format">Citation format</label>
              <select
                id="ecp-cite-format"
                value={citationFormat}
                onChange={(e) => setCitationFormat(e.target.value)}
              >
                <option value="text">Plain text citation</option>
                <option value="bibtex">BibTeX (.bib)</option>
                <option value="ris">RIS (.ris)</option>
                <option value="json">Structured JSON (.json)</option>
              </select>
            </div>
            <div className="ecp-field" style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="ecp-button ecp-button--primary" onClick={handleDownloadCitation}>
                Download citation
              </button>
              <button type="button" className="ecp-button" onClick={handleDownloadCsv}>
                Export filtered index (CSV)
              </button>
              <button type="button" className="ecp-button ecp-button--danger" onClick={handleResetLocalWorkspace}>
                Clear local queue
              </button>
            </div>
          </div>

          <pre className="ecp-pre" aria-label="Citation preview">
            {citationPreview}
          </pre>

          <div className="ecp-card">
            <h3>Saved citations ({workspace.savedCitationIds.length})</h3>
            {workspace.savedCitationIds.length === 0 ? (
              <p>No records bookmarked yet. Click “Save citation” on any selected clearance above.</p>
            ) : (
              <ul>
                {workspace.savedCitationIds.map((id) => (
                  <li key={id}>
                    <code>{id}</code>{' '}
                    <button
                      type="button"
                      className="ecp-button"
                      onClick={() => handleSelectRecord(id)}
                    >
                      Load
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
