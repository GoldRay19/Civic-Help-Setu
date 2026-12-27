/**
 * @file CrzPublicHearingTracker.jsx
 * @description Coastal Regulation Zone (CRZ) Public Hearing Document and Objection
 * Tracker (#6206). Helps coastal communities locate official project notices, inspect
 * linked amendments/postponements/cancellations/phases, review document accessibility
 * and map alternate text, flag missing annexures or broken links, separate factual
 * records from community concerns, save privacy-gated local non-legal notes, and
 * produce printable hearing preparation packs.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMMUNITY_SUBMISSIONS,
  CRZ_HEARING_NOTICES,
  DOCUMENT_CATEGORIES,
  DOCUMENT_PROVENANCE_LOG,
  EDITORIAL_EXPLANATIONS,
  NOTICE_STATUSES,
  READING_CHECKLIST_PROMPTS,
  TRACKER_REFERENCE_DATE,
  VERSION_TYPES,
} from './catalog.js';
import {
  PRIVACY_NOTICE,
  PRIVACY_NOTICE_VERSION,
  scanPersonalNoteForSensitiveData,
  validateOfficialSourceUrl,
} from './privacy.js';
import {
  clearNoticeLocalState,
  loadEditorialFlags,
  loadNoticeLocalState,
  saveEditorialFlags,
  saveNoticeLocalState,
} from './storage.js';
import {
  buildEditorialIssuesCsv,
  buildHearingPreparationPack,
  detectConflictsAndDataIssues,
  evaluateDeadlineStatus,
  evaluateFreshness,
  filterAndSortNotices,
  formatDateWithTimezone,
  getCommunitySubmissionsForNotice,
  getDocumentAccessibilitySummary,
  getJurisdictionContext,
  getProjectPhases,
  getProvenanceForNotice,
  getPublishableExplanation,
  getVersionTimeline,
  loadTrackerCatalog,
} from './trackerEngine.js';
import './crzPublicHearingTracker.css';

const TABS = [
  { id: 'overview', label: 'Overview & Facts' },
  { id: 'versions', label: 'Versions & Phases' },
  { id: 'documents', label: 'Documents & Checklist' },
  { id: 'community', label: 'Community Concerns' },
  { id: 'notes', label: 'Personal Notes' },
  { id: 'provenance', label: 'Provenance & Print Pack' },
];

const INITIAL_FILTERS = {
  query: '',
  district: 'all',
  jurisdiction: 'all',
  projectIdentifier: 'all',
  authority: 'all',
  phase: 'all',
  status: 'all',
  dataFlag: 'all',
  sortBy: 'hearing_asc',
};

const EMPTY_NOTE = {
  keyConcern: '',
  documentReference: '',
  mapReference: '',
  questionsForHearing: '',
  requestedClarification: '',
  optionalContact: '',
};

function statusBadgeClass(status) {
  if (status === 'active') return 'crz-pht-badge crz-pht-badge-active';
  if (status === 'postponed' || status === 'amended') return 'crz-pht-badge crz-pht-badge-warning';
  if (status === 'cancelled') return 'crz-pht-badge crz-pht-badge-danger';
  return 'crz-pht-badge crz-pht-badge-superseded';
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(objectUrl);
}

function uniqueSorted(values) {
  return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
}

function safeExternalUrl(url, allowDemoExample) {
  const check = validateOfficialSourceUrl(url, { allowDemoExample });
  return check.valid ? check.normalizedUrl : null;
}

export default function CrzPublicHearingTracker({
  initialLoadMode = 'ready',
  initialNotices = CRZ_HEARING_NOTICES,
  referenceDate = TRACKER_REFERENCE_DATE,
  skipAsyncLoad = false,
}) {
  const [loadState, setLoadState] = useState(skipAsyncLoad ? initialLoadMode : 'loading');
  const [loadMode, setLoadMode] = useState(initialLoadMode);
  const [catalogNotices, setCatalogNotices] = useState(
    skipAsyncLoad && initialLoadMode === 'ready' ? initialNotices : []
  );
  const [loadMessage, setLoadMessage] = useState(null);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedNoticeId, setSelectedNoticeId] = useState(
    skipAsyncLoad && initialNotices.length > 0 ? initialNotices[0].id : ''
  );
  const [activeTab, setActiveTab] = useState('overview');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  // Per-notice local state (checklist, privacy-gated personal note, saved notice status).
  const [checkedIds, setCheckedIds] = useState([]);
  const [personalNote, setPersonalNote] = useState(EMPTY_NOTE);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [storageMode, setStorageMode] = useState('memory');
  const [storageError, setStorageError] = useState(null);
  const [saveFeedback, setSaveFeedback] = useState('');

  // Local editorial review flags (missing annexures / broken links reported by users).
  const [editorialFlags, setEditorialFlags] = useState([]);
  const [flagDocTitle, setFlagDocTitle] = useState('');
  const [flagIssueType, setFlagIssueType] = useState('missing_annexure');
  const [flagDetail, setFlagDetail] = useState('');

  // Printable preparation pack options.
  const [includePersonalNoteInPack, setIncludePersonalNoteInPack] = useState(true);
  const [includeContactInPack, setIncludeContactInPack] = useState(false);

  const tabRefs = useRef({});
  const mainRef = useRef(null);

  // Load catalog asynchronously so loading/error/empty/stale/unavailable states are real flows.
  useEffect(() => {
    if (skipAsyncLoad) return undefined;
    let cancelled = false;
    setLoadState('loading');
    setLoadMessage(null);

    loadTrackerCatalog({ mode: loadMode, notices: initialNotices }).then((result) => {
      if (cancelled) return;
      setCatalogNotices(result.notices);
      setLoadMessage(result.errorMessage);
      setLoadState(result.status);
      if (result.notices.length > 0) {
        setSelectedNoticeId((prev) =>
          result.notices.some((item) => item.id === prev) ? prev : result.notices[0].id
        );
      } else {
        setSelectedNoticeId('');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [initialNotices, loadMode, skipAsyncLoad]);

  // Load local editorial review flags once on client mount.
  useEffect(() => {
    const loaded = loadEditorialFlags();
    setEditorialFlags(loaded.flags);
    setStorageMode(loaded.storageMode);
  }, []);

  // Load per-notice checklist and private note state whenever selected notice changes.
  useEffect(() => {
    if (!selectedNoticeId) {
      setCheckedIds([]);
      setPersonalNote(EMPTY_NOTE);
      setPrivacyAcknowledged(false);
      setStorageError(null);
      return;
    }
    const loaded = loadNoticeLocalState(selectedNoticeId);
    setStorageMode(loaded.storageMode);
    setStorageError(loaded.error);
    setSaveFeedback('');
    if (loaded.state && typeof loaded.state === 'object') {
      setCheckedIds(Array.isArray(loaded.state.checkedIds) ? loaded.state.checkedIds : []);
      setPersonalNote({
        ...EMPTY_NOTE,
        ...(loaded.state.personalNote && typeof loaded.state.personalNote === 'object'
          ? loaded.state.personalNote
          : {}),
      });
      setPrivacyAcknowledged(
        loaded.state.privacyAcknowledgedVersion === PRIVACY_NOTICE_VERSION
      );
    } else {
      setCheckedIds([]);
      setPersonalNote(EMPTY_NOTE);
      setPrivacyAcknowledged(false);
    }
  }, [selectedNoticeId]);

  const filterOptions = useMemo(() => {
    return {
      districts: uniqueSorted(catalogNotices.map((n) => n.district)),
      jurisdictions: uniqueSorted(catalogNotices.map((n) => n.jurisdiction)),
      projectIds: uniqueSorted(catalogNotices.map((n) => n.projectIdentifier)),
      authorities: uniqueSorted(catalogNotices.map((n) => n.issuingAuthority)),
      phases: uniqueSorted(catalogNotices.map((n) => n.phase)),
    };
  }, [catalogNotices]);

  const filteredNotices = useMemo(
    () => filterAndSortNotices(catalogNotices, filters, referenceDate),
    [catalogNotices, filters, referenceDate]
  );

  const selectedNotice = useMemo(() => {
    const found = filteredNotices.find((item) => item.id === selectedNoticeId);
    if (found) return found;
    return filteredNotices[0] || catalogNotices.find((item) => item.id === selectedNoticeId) || null;
  }, [catalogNotices, filteredNotices, selectedNoticeId]);

  const globalStats = useMemo(() => {
    let activeCount = 0;
    let versionedChanges = 0;
    let missingOrBrokenDocs = 0;
    let staleOrConflictNotices = 0;

    for (const notice of catalogNotices) {
      if (notice.status === 'active' || notice.status === 'postponed' || notice.status === 'amended') {
        activeCount += 1;
      }
      if (notice.versionType === 'amendment' || notice.versionType === 'postponement' || notice.status === 'cancelled') {
        versionedChanges += 1;
      }
      const issues = detectConflictsAndDataIssues(notice, catalogNotices, referenceDate);
      if (issues.some((i) => i.code === 'missing_annexure' || i.code === 'broken_link')) {
        missingOrBrokenDocs += 1;
      }
      if (
        issues.some((i) =>
          ['stale_verification', 'unavailable_source', 'deadline_text_mismatch', 'source_conflict'].includes(i.code)
        )
      ) {
        staleOrConflictNotices += 1;
      }
    }

    return { activeCount, versionedChanges, missingOrBrokenDocs, staleOrConflictNotices };
  }, [catalogNotices, referenceDate]);

  const selectedContext = useMemo(() => {
    if (!selectedNotice) return null;
    const freshness = evaluateFreshness(selectedNotice.lastVerifiedDate, referenceDate);
    const deadline = evaluateDeadlineStatus(
      selectedNotice.commentWindow,
      `${referenceDate}T12:00:00+05:30`
    );
    const jurisdictionInfo = getJurisdictionContext(selectedNotice.jurisdiction);
    const versions = getVersionTimeline(selectedNotice, catalogNotices);
    const phases = getProjectPhases(selectedNotice.projectIdentifier, catalogNotices);
    const issues = detectConflictsAndDataIssues(selectedNotice, catalogNotices, referenceDate);
    const a11ySummary = getDocumentAccessibilitySummary(selectedNotice.documents);
    const explanation = getPublishableExplanation(
      selectedNotice.editorialSummaryId,
      EDITORIAL_EXPLANATIONS
    );
    const community = getCommunitySubmissionsForNotice(selectedNotice.id, COMMUNITY_SUBMISSIONS);
    const provenance = getProvenanceForNotice(selectedNotice, DOCUMENT_PROVENANCE_LOG);

    return {
      freshness,
      deadline,
      jurisdictionInfo,
      versions,
      phases,
      issues,
      a11ySummary,
      explanation,
      community,
      provenance,
    };
  }, [catalogNotices, referenceDate, selectedNotice]);

  const noteScan = useMemo(() => {
    const combined = [
      personalNote.keyConcern,
      personalNote.documentReference,
      personalNote.mapReference,
      personalNote.questionsForHearing,
      personalNote.requestedClarification,
      personalNote.optionalContact,
    ].join('\n');
    return scanPersonalNoteForSensitiveData(combined);
  }, [personalNote]);

  const printPackText = useMemo(() => {
    if (!selectedNotice || !selectedContext) return '';
    return buildHearingPreparationPack({
      notice: selectedNotice,
      allNotices: catalogNotices,
      editorialExplanation: selectedContext.explanation,
      communitySubmissions: selectedContext.community,
      provenanceEntries: selectedContext.provenance,
      checkedChecklistIds: checkedIds,
      checklistPrompts: READING_CHECKLIST_PROMPTS,
      personalNote,
      includePersonalNote: includePersonalNoteInPack,
      includeContactDetails: includeContactInPack && privacyAcknowledged,
      referenceDate,
    });
  }, [
    catalogNotices,
    checkedIds,
    includeContactInPack,
    includePersonalNoteInPack,
    personalNote,
    privacyAcknowledged,
    referenceDate,
    selectedContext,
    selectedNotice,
  ]);

  const noticeFlags = useMemo(
    () => (selectedNotice ? editorialFlags.filter((f) => f.noticeId === selectedNotice.id) : []),
    [editorialFlags, selectedNotice]
  );

  function announce(message) {
    setLiveAnnouncement(message);
  }

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function resetFilters() {
    setFilters(INITIAL_FILTERS);
    announce('Filters reset. Showing all available notices.');
  }

  function handleSelectNotice(noticeId) {
    setSelectedNoticeId(noticeId);
    const match = catalogNotices.find((n) => n.id === noticeId);
    if (match) {
      announce(`Opened notice ${match.title} (${match.projectIdentifier}, ${match.phase}).`);
    }
  }

  function handleSwitchMode(nextMode) {
    setLoadMode(nextMode);
    if (skipAsyncLoad) {
      if (nextMode === 'ready') {
        setCatalogNotices(initialNotices);
        setLoadMessage(null);
        setLoadState('ready');
      } else if (nextMode === 'empty') {
        setCatalogNotices([]);
        setLoadMessage(null);
        setLoadState('empty');
      } else if (nextMode === 'error') {
        setCatalogNotices([]);
        setLoadMessage('The CRZ notice catalog could not be retrieved. Retry loading or switch to the verified offline snapshot.');
        setLoadState('error');
      } else if (nextMode === 'unavailable') {
        setCatalogNotices([]);
        setLoadMessage('The upstream public hearing source is temporarily unavailable (HTTP 503 simulation). Try again later or use cached local notes.');
        setLoadState('unavailable');
      } else if (nextMode === 'stale') {
        setCatalogNotices(initialNotices.filter((item) => item.status === 'active' && item.lastVerifiedDate < '2026-06-01'));
        setLoadMessage('Showing stale snapshot records (>180 days since last verification). Cross-check directly with official portals before acting.');
        setLoadState('stale');
      }
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = TABS[nextIndex];
    setActiveTab(nextTab.id);
    tabRefs.current[nextTab.id]?.focus();
  }

  function persistLocalNotice(nextCheckedIds, nextNote, nextAcknowledged) {
    if (!selectedNotice) return;
    const payload = {
      checkedIds: nextCheckedIds,
      personalNote: nextAcknowledged
        ? nextNote
        : { ...nextNote, optionalContact: '' },
      privacyAcknowledgedVersion: nextAcknowledged ? PRIVACY_NOTICE_VERSION : null,
      updatedAt: new Date().toISOString(),
    };
    const result = saveNoticeLocalState(selectedNotice.id, payload);
    setStorageMode(result.storageMode);
    setStorageError(result.error);
    return result;
  }

  function handleToggleChecklist(promptId) {
    const next = checkedIds.includes(promptId)
      ? checkedIds.filter((id) => id !== promptId)
      : [...checkedIds, promptId];
    setCheckedIds(next);
    persistLocalNotice(next, personalNote, privacyAcknowledged);
    announce(`Reading checklist updated: ${next.length} of ${READING_CHECKLIST_PROMPTS.length} items checked.`);
  }

  function handlePrivacyToggle(checked) {
    setPrivacyAcknowledged(checked);
    if (!checked) {
      const stripped = { ...personalNote, optionalContact: '' };
      setPersonalNote(stripped);
      setIncludeContactInPack(false);
      persistLocalNotice(checkedIds, stripped, false);
      setSaveFeedback('Privacy acknowledgement cleared; optional contact field removed from local draft.');
    } else {
      persistLocalNotice(checkedIds, personalNote, true);
      setSaveFeedback('Privacy notice acknowledged. Optional local contact field unlocked.');
    }
  }

  function handleSavePersonalNote(event) {
    event.preventDefault();
    const result = persistLocalNotice(checkedIds, personalNote, privacyAcknowledged);
    if (result?.ok) {
      setSaveFeedback(
        result.storageMode === 'localStorage'
          ? 'Local personal note saved in this browser only. Not a legal filing.'
          : 'Saved in temporary tab memory only (browser storage unavailable). Not a legal filing.'
      );
    } else {
      setSaveFeedback('Note kept in temporary memory because browser storage was blocked.');
    }
    announce('Personal preparation note saved locally.');
  }

  function handleClearPersonalNote() {
    setPersonalNote(EMPTY_NOTE);
    setIncludeContactInPack(false);
    if (selectedNotice) {
      clearNoticeLocalState(selectedNotice.id);
    }
    setCheckedIds([]);
    setPrivacyAcknowledged(false);
    setSaveFeedback('Local note, contact details, and checklist cleared for this notice.');
    announce('Local note cleared.');
  }

  function handleAddEditorialFlag(event) {
    event.preventDefault();
    if (!selectedNotice || !flagDocTitle.trim()) return;
    const newFlag = {
      id: `flag-${Date.now()}`,
      noticeId: selectedNotice.id,
      projectIdentifier: selectedNotice.projectIdentifier,
      documentTitle: flagDocTitle.trim(),
      issueType: flagIssueType,
      detail: flagDetail.trim() || 'Flagged for maintainer verification against official notice packet.',
      createdDate: referenceDate,
      reviewStatus: 'pending_editorial_review',
    };
    const nextFlags = [newFlag, ...editorialFlags];
    setEditorialFlags(nextFlags);
    saveEditorialFlags(nextFlags);
    setFlagDocTitle('');
    setFlagDetail('');
    announce(`Editorial review flag added for ${newFlag.documentTitle}.`);
  }

  function handleExportEditorialCsv() {
    if (!selectedNotice || !selectedContext) return;
    const combinedIssues = [
      ...selectedContext.issues,
      ...noticeFlags.map((flag) => ({
        severity: 'medium',
        code: `user_flag_${flag.issueType}`,
        projectIdentifier: flag.projectIdentifier,
        noticeId: flag.noticeId,
        documentTitle: flag.documentTitle,
        message: `${flag.detail} (local review flag added ${flag.createdDate})`,
      })),
    ];
    const csv = buildEditorialIssuesCsv(combinedIssues);
    triggerDownload(
      `crz-editorial-issues-${selectedNotice.id}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    announce('Downloaded editorial review issues CSV.');
  }

  function handleDownloadPack() {
    if (!selectedNotice || !printPackText) return;
    triggerDownload(
      `crz-hearing-prep-${selectedNotice.id}.txt`,
      printPackText,
      'text/plain;charset=utf-8'
    );
    announce('Downloaded plain-text hearing preparation pack.');
  }

  function handlePrintPack() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }

  return (
    <div className="crz-pht-page">
      <a href="#crz-pht-main" className="crz-pht-skip-link">
        Skip to main tracker content
      </a>

      <div className="crz-pht-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      <header className="crz-pht-hero">
        <p className="crz-pht-eyebrow">Coastal Regulation Zone · Public Information Workspace</p>
        <h1>Coastal Regulation Zone Public Hearing Document &amp; Objection Tracker</h1>
        <p>
          Locate CRZ public hearing notices by coastal district, project identifier, and issuing
          authority. Review linked amendments, postponements, cancellations, project phases,
          document accessibility checks, and map alternate text before preparing comments through
          the officially specified channel.
        </p>
        <div className="crz-pht-disclaimer-bar" role="note">
          <strong>Important notice:</strong> This workspace does <strong>not</strong> submit
          objections or act as a legal filing portal. Official portal reference records link only to
          public government domains documented in this repository. Illustrative workflow demo
          entries are clearly marked and use fictional <code>.example</code> links.
        </div>
      </header>

      <section
        className="crz-pht-toolbar crz-pht-no-print"
        aria-label="Source availability status and recovery controls"
      >
        <div>
          <strong>Catalog mode:</strong>{' '}
          <span data-testid="load-state-label">{loadState}</span> · Reference date:{' '}
          <code>{referenceDate}</code> · Local storage: <code>{storageMode}</code>
        </div>
        <div className="crz-pht-state-controls">
          <span>Preview data state:</span>
          {[
            { id: 'ready', label: 'Ready' },
            { id: 'stale', label: 'Stale data' },
            { id: 'empty', label: 'Empty' },
            { id: 'error', label: 'Error' },
            { id: 'unavailable', label: 'Unavailable source' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              className={
                loadMode === item.id
                  ? 'crz-pht-btn crz-pht-btn-small'
                  : 'crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small'
              }
              aria-pressed={loadMode === item.id}
              onClick={() => handleSwitchMode(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      <main id="crz-pht-main" ref={mainRef} tabIndex={-1}>
        {loadState === 'loading' && (
          <section className="crz-pht-state-panel" role="status" aria-busy="true">
            <h2>Loading CRZ public hearing notices…</h2>
            <p>Checking official portal references, version links, and provenance metadata.</p>
          </section>
        )}

        {(loadState === 'error' || loadState === 'unavailable') && (
          <section className="crz-pht-state-panel crz-pht-banner-error" role="alert">
            <h2>
              {loadState === 'unavailable'
                ? 'Official source temporarily unavailable'
                : 'Unable to load notice catalog'}
            </h2>
            <p>{loadMessage}</p>
            <p>
              <strong>Recovery guidance:</strong> Retry in a moment, check the state CZMA or
              Pollution Control Board portal directly, or switch back to the verified offline
              snapshot below to continue reading saved local checklists.
            </p>
            <div className="crz-pht-actions">
              <button
                type="button"
                className="crz-pht-btn"
                onClick={() => handleSwitchMode('ready')}
              >
                Use verified snapshot / Retry
              </button>
            </div>
          </section>
        )}

        {loadState === 'empty' && (
          <section className="crz-pht-state-panel" role="status">
            <h2>No notices currently indexed</h2>
            <p>
              The catalog returned zero records. This can occur before coastal district notices are
              synced or after a source reset.
            </p>
            <div className="crz-pht-actions">
              <button
                type="button"
                className="crz-pht-btn"
                onClick={() => handleSwitchMode('ready')}
              >
                Reload catalog snapshot
              </button>
            </div>
          </section>
        )}

        {(loadState === 'ready' || loadState === 'stale') && (
          <>
            {loadState === 'stale' && loadMessage && (
              <div className="crz-pht-banner crz-pht-banner-warn" role="alert">
                <strong>Stale-data warning:</strong> {loadMessage}{' '}
                <button
                  type="button"
                  className="crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small"
                  onClick={() => handleSwitchMode('ready')}
                >
                  Load full snapshot
                </button>
              </div>
            )}

            <section className="crz-pht-metrics crz-pht-no-print" aria-label="Index summary counts">
              <div className="crz-pht-metric-card">
                <span className="crz-pht-metric-value">{globalStats.activeCount}</span>
                <span className="crz-pht-metric-label">Active / postponed hearings</span>
              </div>
              <div className="crz-pht-metric-card">
                <span className="crz-pht-metric-value">{globalStats.versionedChanges}</span>
                <span className="crz-pht-metric-label">Amendments, postponements &amp; cancellations</span>
              </div>
              <div className="crz-pht-metric-card">
                <span className="crz-pht-metric-value">{globalStats.missingOrBrokenDocs}</span>
                <span className="crz-pht-metric-label">Notices with missing/broken documents</span>
              </div>
              <div className="crz-pht-metric-card">
                <span className="crz-pht-metric-value">{globalStats.staleOrConflictNotices}</span>
                <span className="crz-pht-metric-label">Stale or conflicting records</span>
              </div>
            </section>

            <section className="crz-pht-filters crz-pht-no-print" aria-label="Filter and search notices">
              <div className="crz-pht-filters-head">
                <h2>Find notices &amp; documents</h2>
                <button
                  type="button"
                  className="crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small"
                  onClick={resetFilters}
                >
                  Reset filters
                </button>
              </div>
              <div className="crz-pht-filter-grid">
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-search">Search title, venue, or ID</label>
                  <input
                    id="crz-pht-search"
                    type="search"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g. Ratnagiri, 014, mangrove"
                  />
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-district">Coastal district</label>
                  <select
                    id="crz-pht-district"
                    value={filters.district}
                    onChange={(e) => updateFilter('district', e.target.value)}
                  >
                    <option value="all">All coastal districts</option>
                    {filterOptions.districts.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-project">Project identifier</label>
                  <select
                    id="crz-pht-project"
                    value={filters.projectIdentifier}
                    onChange={(e) => updateFilter('projectIdentifier', e.target.value)}
                  >
                    <option value="all">All project identifiers</option>
                    {filterOptions.projectIds.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-authority">Issuing authority</label>
                  <select
                    id="crz-pht-authority"
                    value={filters.authority}
                    onChange={(e) => updateFilter('authority', e.target.value)}
                  >
                    <option value="all">All issuing authorities</option>
                    {filterOptions.authorities.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-jurisdiction">Jurisdiction</label>
                  <select
                    id="crz-pht-jurisdiction"
                    value={filters.jurisdiction}
                    onChange={(e) => updateFilter('jurisdiction', e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {filterOptions.jurisdictions.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-status">Notice status</label>
                  <select
                    id="crz-pht-status"
                    value={filters.status}
                    onChange={(e) => updateFilter('status', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.values(NOTICE_STATUSES).map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-flag">Review / quality flag</label>
                  <select
                    id="crz-pht-flag"
                    value={filters.dataFlag}
                    onChange={(e) => updateFilter('dataFlag', e.target.value)}
                  >
                    <option value="all">All records</option>
                    <option value="missing_annexures">Missing annexures</option>
                    <option value="broken_links">Broken / timed-out links</option>
                    <option value="stale_or_conflict">Stale or conflicting dates</option>
                    <option value="accessibility_gaps">Accessibility / map alt-text gaps</option>
                  </select>
                </div>
                <div className="crz-pht-field">
                  <label htmlFor="crz-pht-sort">Sort by</label>
                  <select
                    id="crz-pht-sort"
                    value={filters.sortBy}
                    onChange={(e) => updateFilter('sortBy', e.target.value)}
                  >
                    <option value="hearing_asc">Hearing date (earliest first)</option>
                    <option value="deadline_asc">Objection deadline (earliest first)</option>
                    <option value="publication_desc">Publication date (newest first)</option>
                    <option value="district_asc">District (A–Z)</option>
                  </select>
                </div>
              </div>
            </section>

            <div className="crz-pht-workspace">
              <aside className="crz-pht-list-panel crz-pht-no-print" aria-label="Indexed CRZ notices">
                <h2>Indexed notices ({filteredNotices.length})</h2>
                {filteredNotices.length === 0 ? (
                  <div className="crz-pht-banner crz-pht-banner-info" role="status">
                    <p>No notices match your current filters.</p>
                    <button
                      type="button"
                      className="crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small"
                      onClick={resetFilters}
                    >
                      Clear all filters
                    </button>
                  </div>
                ) : (
                  <ul className="crz-pht-notice-list">
                    {filteredNotices.map((notice) => {
                      const statusMeta = NOTICE_STATUSES[notice.status] || {
                        label: notice.status,
                        symbol: '•',
                      };
                      const freshness = evaluateFreshness(notice.lastVerifiedDate, referenceDate);
                      const isSelected = selectedNotice?.id === notice.id;

                      return (
                        <li key={notice.id}>
                          <button
                            type="button"
                            className="crz-pht-notice-btn"
                            aria-current={isSelected ? 'true' : undefined}
                            onClick={() => handleSelectNotice(notice.id)}
                          >
                            <span className="crz-pht-badges">
                              <span className={statusBadgeClass(notice.status)}>
                                <span aria-hidden="true">{statusMeta.symbol}</span>{' '}
                                {statusMeta.label}
                              </span>
                              <span
                                className={
                                  notice.isIllustrativeDemo
                                    ? 'crz-pht-badge crz-pht-badge-demo'
                                    : 'crz-pht-badge crz-pht-badge-official'
                                }
                              >
                                {notice.isIllustrativeDemo ? 'Demo fixture' : 'Official reference'}
                              </span>
                              {freshness.status === 'stale' && (
                                <span className="crz-pht-badge crz-pht-badge-danger">
                                  ⚠ Stale
                                </span>
                              )}
                            </span>
                            <span className="crz-pht-notice-title">{notice.title}</span>
                            <span className="crz-pht-notice-meta">
                              {notice.district} · <code>{notice.projectIdentifier}</code> ·{' '}
                              {notice.phase}
                            </span>
                            <span className="crz-pht-notice-meta">
                              Published: {notice.publicationDate || 'Not stated'} · Hearing:{' '}
                              {notice.hearingDate
                                ? formatDateWithTimezone(notice.hearingDate, notice.hearingTimezone)
                                : 'Not stated'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </aside>

              <section className="crz-pht-detail-panel" aria-label="Selected notice workspace">
                {!selectedNotice || !selectedContext ? (
                  <p>Select a notice from the index to inspect documents, versions, and preparation steps.</p>
                ) : (
                  <>
                    <div className="crz-pht-detail-header">
                      <div className="crz-pht-badges">
                        <span className={statusBadgeClass(selectedNotice.status)}>
                          <span aria-hidden="true">
                            {NOTICE_STATUSES[selectedNotice.status]?.symbol}
                          </span>{' '}
                          {NOTICE_STATUSES[selectedNotice.status]?.label || selectedNotice.status}
                        </span>
                        <span
                          className={
                            selectedNotice.isIllustrativeDemo
                              ? 'crz-pht-badge crz-pht-badge-demo'
                              : 'crz-pht-badge crz-pht-badge-official'
                          }
                        >
                          {selectedNotice.isIllustrativeDemo
                            ? 'Illustrative workflow demo (.example)'
                            : 'Official portal reference'}
                        </span>
                        <span className="crz-pht-badge crz-pht-badge-superseded">
                          {selectedNotice.versionLabel}
                        </span>
                      </div>
                      <h2>{selectedNotice.title}</h2>
                      <p style={{ margin: '0.25rem 0 0', color: '#334155', fontSize: '0.92rem' }}>
                        {selectedNotice.district}, {selectedNotice.state} · Project ID:{' '}
                        <code>{selectedNotice.projectIdentifier}</code> · {selectedNotice.phase}
                      </p>
                    </div>

                    {selectedContext.issues.some((i) =>
                      [
                        'stale_verification',
                        'unavailable_source',
                        'deadline_text_mismatch',
                        'hearing_cancelled',
                      ].includes(i.code)
                    ) && (
                      <div className="crz-pht-banner crz-pht-banner-error" role="alert">
                        <strong>Action required — verify directly with issuing authority:</strong>
                        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                          {selectedContext.issues
                            .filter((i) =>
                              [
                                'stale_verification',
                                'unavailable_source',
                                'deadline_text_mismatch',
                                'hearing_cancelled',
                              ].includes(i.code)
                            )
                            .map((issue) => (
                              <li key={`${issue.code}-${issue.message}`}>{issue.message}</li>
                            ))}
                        </ul>
                      </div>
                    )}

                    {selectedNotice.status === 'superseded' && selectedNotice.supersededById && (
                      <div className="crz-pht-banner crz-pht-banner-warn" role="status">
                        <strong>Older version selected:</strong> This notice has been superseded by
                        a newer linked version.{' '}
                        <button
                          type="button"
                          className="crz-pht-btn crz-pht-btn-small"
                          onClick={() => handleSelectNotice(selectedNotice.supersededById)}
                        >
                          Jump to newer version
                        </button>
                      </div>
                    )}

                    <div
                      className="crz-pht-tablist crz-pht-no-print"
                      role="tablist"
                      aria-label="Notice workspace sections"
                    >
                      {TABS.map((tab, index) => (
                        <button
                          key={tab.id}
                          ref={(node) => {
                            tabRefs.current[tab.id] = node;
                          }}
                          id={`crz-pht-tab-${tab.id}`}
                          type="button"
                          role="tab"
                          aria-selected={activeTab === tab.id}
                          aria-controls={`crz-pht-panel-${tab.id}`}
                          tabIndex={activeTab === tab.id ? 0 : -1}
                          className="crz-pht-tab"
                          onClick={() => setActiveTab(tab.id)}
                          onKeyDown={(event) => handleTabKeyDown(event, index)}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {activeTab === 'overview' && (
                      <div
                        id="crz-pht-panel-overview"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-overview"
                      >
                        <div className="crz-pht-card">
                          <h3>Factual project &amp; notice record</h3>
                          <p style={{ margin: '0 0 0.5rem', fontSize: '0.88rem', color: '#475569' }}>
                            Source fields below are strictly separated from editorial summaries and
                            community opinions. Unknown or unverified values are shown as “Not
                            stated”.
                          </p>
                          <dl className="crz-pht-facts-grid">
                            <div>
                              <dt>Jurisdiction</dt>
                              <dd>
                                {selectedContext.jurisdictionInfo.stateName} (
                                <code>{selectedNotice.jurisdiction}</code>)
                              </dd>
                            </div>
                            <div>
                              <dt>Issuing authority</dt>
                              <dd>{selectedNotice.issuingAuthority}</dd>
                            </div>
                            <div>
                              <dt>Publication date</dt>
                              <dd>{selectedNotice.publicationDate || 'Not stated'}</dd>
                            </div>
                            <div>
                              <dt>Effective date</dt>
                              <dd>{selectedNotice.effectiveDate || 'Not stated'}</dd>
                            </div>
                            <div>
                              <dt>Last verified date</dt>
                              <dd>
                                {selectedNotice.lastVerifiedDate || 'Not stated'} (
                                {selectedContext.freshness.label})
                              </dd>
                            </div>
                            <div>
                              <dt>Hearing date &amp; timezone</dt>
                              <dd>
                                {selectedNotice.hearingDate
                                  ? formatDateWithTimezone(
                                      selectedNotice.hearingDate,
                                      selectedNotice.hearingTimezone
                                    )
                                  : 'Not stated'}
                              </dd>
                            </div>
                            <div>
                              <dt>Hearing venue</dt>
                              <dd>{selectedNotice.venue || 'Not stated'}</dd>
                            </div>
                            <div>
                              <dt>CRZ classification stated</dt>
                              <dd>{selectedNotice.crzCategoryStated || 'Not stated'}</dd>
                            </div>
                            <div>
                              <dt>Official notice source</dt>
                              <dd>
                                {(() => {
                                  const safeHref = safeExternalUrl(
                                    selectedNotice.sourceUrl,
                                    selectedNotice.isIllustrativeDemo
                                  );
                                  if (!safeHref) return 'Not available or failed host validation';
                                  if (selectedNotice.isIllustrativeDemo) {
                                    return (
                                      <span>
                                        <code>{safeHref}</code> (fictional demo URL)
                                      </span>
                                    );
                                  }
                                  return (
                                    <a
                                      href={safeHref}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="crz-pht-link"
                                    >
                                      Open official source
                                    </a>
                                  );
                                })()}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <div className="crz-pht-card">
                          <h3>How to submit comments &amp; deadline details</h3>
                          <dl className="crz-pht-facts-grid">
                            <div>
                              <dt>Submission deadline</dt>
                              <dd>
                                {selectedContext.deadline.raw || 'Not stated'} —{' '}
                                <strong>{selectedContext.deadline.label}</strong>
                              </dd>
                            </div>
                            <div>
                              <dt>Deadline timezone</dt>
                              <dd>
                                {selectedContext.deadline.timezoneLabel ||
                                  'Not stated in source extract (do not assume)'}
                              </dd>
                            </div>
                            <div>
                              <dt>Deadline source</dt>
                              <dd>{selectedContext.deadline.source || 'Not stated'}</dd>
                            </div>
                          </dl>
                          <p>
                            <strong>Official channel guidance:</strong>{' '}
                            {selectedNotice.commentWindow?.officialChannelInstructions ||
                              'Check the signed official notice PDF for the permitted submission channel.'}
                          </p>
                          <p style={{ fontSize: '0.88rem', color: '#334155', marginBottom: 0 }}>
                            <strong>Jurisdiction note ({selectedNotice.jurisdiction}):</strong>{' '}
                            {selectedContext.jurisdictionInfo.guidanceNote}
                          </p>
                        </div>

                        <div className="crz-pht-card">
                          <h3>Approved editorial plain-language summary (separate from source text)</h3>
                          {selectedContext.explanation ? (
                            <>
                              <p>{selectedContext.explanation.plainLanguageText}</p>
                              <p style={{ fontSize: '0.83rem', color: '#475569', marginBottom: 0 }}>
                                Reviewed by {selectedContext.explanation.reviewerRole} on{' '}
                                {selectedContext.explanation.reviewedDate}.{' '}
                                {selectedContext.explanation.editorialNote}
                              </p>
                            </>
                          ) : (
                            <p style={{ color: '#475569', marginBottom: 0 }}>
                              No approved plain-language summary is available yet for this notice.
                              Draft explanations stay hidden until reviewed by an editor.
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === 'versions' && (
                      <div
                        id="crz-pht-panel-versions"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-versions"
                      >
                        <div className="crz-pht-card">
                          <h3>
                            Linked version timeline ({selectedNotice.projectIdentifier} ·{' '}
                            {selectedNotice.phase})
                          </h3>
                          <p style={{ fontSize: '0.9rem', color: '#334155' }}>
                            Amendments, postponements, and cancellations are preserved as separate
                            linked records rather than overwriting historical notices.
                          </p>
                          {selectedContext.versions.map((ver) => (
                            <div
                              key={ver.id}
                              className={
                                ver.status === 'superseded'
                                  ? 'crz-pht-timeline-item crz-pht-timeline-item-superseded'
                                  : 'crz-pht-timeline-item'
                              }
                            >
                              <div className="crz-pht-badges">
                                <span className={statusBadgeClass(ver.status)}>
                                  {NOTICE_STATUSES[ver.status]?.label || ver.status}
                                </span>
                                <span className="crz-pht-badge crz-pht-badge-superseded">
                                  {VERSION_TYPES[ver.versionType] || ver.versionType}
                                </span>
                              </div>
                              <p style={{ margin: '0.35rem 0 0.2rem', fontWeight: 700 }}>
                                {ver.versionLabel}: {ver.title}
                              </p>
                              <p style={{ margin: 0, fontSize: '0.86rem', color: '#334155' }}>
                                Published: {ver.publicationDate || 'Not stated'} · Hearing:{' '}
                                {ver.hearingDate
                                  ? formatDateWithTimezone(ver.hearingDate, ver.hearingTimezone)
                                  : 'Not stated'}{' '}
                                · Venue: {ver.venue || 'Not stated'}
                              </p>
                              {ver.id !== selectedNotice.id && (
                                <div className="crz-pht-actions">
                                  <button
                                    type="button"
                                    className="crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small"
                                    onClick={() => handleSelectNotice(ver.id)}
                                  >
                                    Inspect this version
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        <div className="crz-pht-card">
                          <h3>Project phases for {selectedNotice.projectIdentifier}</h3>
                          {selectedContext.phases.length <= 1 ? (
                            <p style={{ marginBottom: 0 }}>
                              Only one phase ({selectedNotice.phase}) is currently indexed for this
                              project identifier.
                            </p>
                          ) : (
                            <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                              {selectedContext.phases.map((phaseItem) => (
                                <li key={phaseItem.id} style={{ marginBottom: '0.5rem' }}>
                                  <strong>{phaseItem.phase}:</strong> {phaseItem.title} (
                                  {NOTICE_STATUSES[phaseItem.status]?.label || phaseItem.status}){' '}
                                  {phaseItem.id !== selectedNotice.id && (
                                    <button
                                      type="button"
                                      className="crz-pht-btn crz-pht-btn-secondary crz-pht-btn-small"
                                      onClick={() => handleSelectNotice(phaseItem.id)}
                                    >
                                      Switch to {phaseItem.phase}
                                    </button>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === 'documents' && (
                      <div
                        id="crz-pht-panel-documents"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-documents"
                      >
                        <div className="crz-pht-card">
                          <h3>
                            Reading checklist ({checkedIds.length}/
                            {READING_CHECKLIST_PROMPTS.length} completed)
                          </h3>
                          <ul className="crz-pht-checklist">
                            {READING_CHECKLIST_PROMPTS.map((prompt) => {
                              const checked = checkedIds.includes(prompt.id);
                              return (
                                <li key={prompt.id} className="crz-pht-check-item">
                                  <input
                                    id={`crz-chk-${prompt.id}`}
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => handleToggleChecklist(prompt.id)}
                                  />
                                  <label htmlFor={`crz-chk-${prompt.id}`}>
                                    <strong>{prompt.label}</strong>
                                    <span className="crz-pht-check-help">
                                      {prompt.whyItMatters}
                                    </span>
                                  </label>
                                </li>
                              );
                            })}
                          </ul>
                        </div>

                        <div className="crz-pht-card">
                          <h3>
                            Indexed documents, accessibility checks &amp; map alternate text
                          </h3>
                          <p style={{ fontSize: '0.88rem', color: '#334155' }}>
                            Maps with alternate text: {selectedContext.a11ySummary.mapsWithAltText}/
                            {selectedContext.a11ySummary.mapsTotal} · Missing annexures:{' '}
                            {selectedContext.a11ySummary.missingAnnexures} · Broken/timed-out links:{' '}
                            {selectedContext.a11ySummary.brokenOrTimedOutLinks}
                          </p>
                          <div className="crz-pht-table-wrap">
                            <table className="crz-pht-table">
                              <thead>
                                <tr>
                                  <th scope="col">Document &amp; category</th>
                                  <th scope="col">Link status</th>
                                  <th scope="col">Accessibility checks</th>
                                  <th scope="col">Map alt text / notes</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedNotice.documents.map((doc) => {
                                  const validHref = safeExternalUrl(
                                    doc.url,
                                    selectedNotice.isIllustrativeDemo
                                  );
                                  return (
                                    <tr key={doc.id}>
                                      <td>
                                        <strong>{doc.title}</strong>
                                        <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                                          {DOCUMENT_CATEGORIES[doc.category] || doc.category} ·{' '}
                                          {doc.language}
                                        </div>
                                        {validHref && !selectedNotice.isIllustrativeDemo && (
                                          <a
                                            href={validHref}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="crz-pht-link"
                                          >
                                            Open source file
                                          </a>
                                        )}
                                        {validHref && selectedNotice.isIllustrativeDemo && (
                                          <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                                            <code>{validHref}</code> (demo)
                                          </div>
                                        )}
                                      </td>
                                      <td>
                                        <span
                                          className={
                                            doc.linkStatus === 'ok'
                                              ? 'crz-pht-badge crz-pht-badge-active'
                                              : doc.linkStatus === 'unverified'
                                              ? 'crz-pht-badge crz-pht-badge-reference'
                                              : 'crz-pht-badge crz-pht-badge-danger'
                                          }
                                        >
                                          {doc.isMissingAnnexure
                                            ? 'Missing annexure'
                                            : doc.linkStatus}
                                        </span>
                                      </td>
                                      <td>
                                        <div>
                                          Tagged PDF:{' '}
                                          {doc.accessibility?.taggedPdf === true
                                            ? 'Yes'
                                            : doc.accessibility?.taggedPdf === false
                                            ? 'No'
                                            : 'Unknown'}
                                        </div>
                                        <div>
                                          Selectable text:{' '}
                                          {doc.accessibility?.textSelectable === true
                                            ? 'Yes'
                                            : doc.accessibility?.textSelectable === false
                                            ? 'No (scanned)'
                                            : 'Unknown'}
                                        </div>
                                        <div>
                                          Screen-reader summary:{' '}
                                          {doc.accessibility?.screenReaderSummaryAvailable
                                            ? 'Yes'
                                            : 'No'}
                                        </div>
                                      </td>
                                      <td>
                                        {doc.accessibility?.altText && (
                                          <div className="crz-pht-alt-box">
                                            <strong>Map alt text:</strong>{' '}
                                            {doc.accessibility.altText}
                                          </div>
                                        )}
                                        <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
                                          {doc.accessibility?.notes || '—'}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="crz-pht-card crz-pht-no-print">
                          <h3>Flag missing annexure or broken link for editorial review</h3>
                          <p style={{ fontSize: '0.88rem', color: '#475569' }}>
                            Flags are stored locally on this device so maintainers can export and
                            verify them. They do not alter official notice records automatically.
                          </p>
                          <form onSubmit={handleAddEditorialFlag} className="crz-pht-note-grid">
                            <div className="crz-pht-field">
                              <label htmlFor="crz-flag-title">Document or annexure title</label>
                              <input
                                id="crz-flag-title"
                                type="text"
                                value={flagDocTitle}
                                onChange={(e) => setFlagDocTitle(e.target.value)}
                                placeholder="e.g. Annexure D — Drainage Map"
                                required
                              />
                            </div>
                            <div className="crz-pht-field">
                              <label htmlFor="crz-flag-type">Issue type</label>
                              <select
                                id="crz-flag-type"
                                value={flagIssueType}
                                onChange={(e) => setFlagIssueType(e.target.value)}
                              >
                                <option value="missing_annexure">Missing annexure</option>
                                <option value="broken_link">Broken or 404 link</option>
                                <option value="accessibility_gap">Accessibility / missing alt text</option>
                              </select>
                            </div>
                            <div className="crz-pht-field">
                              <label htmlFor="crz-flag-detail">Short non-personal description</label>
                              <textarea
                                id="crz-flag-detail"
                                value={flagDetail}
                                onChange={(e) => setFlagDetail(e.target.value)}
                                placeholder="Note where the annexure is referenced or what error appeared."
                              />
                            </div>
                            <div className="crz-pht-actions">
                              <button type="submit" className="crz-pht-btn">
                                Add editorial review flag
                              </button>
                              <button
                                type="button"
                                className="crz-pht-btn crz-pht-btn-secondary"
                                onClick={handleExportEditorialCsv}
                              >
                                Export issues CSV
                              </button>
                            </div>
                          </form>
                          {noticeFlags.length > 0 && (
                            <ul style={{ marginTop: '0.8rem', paddingLeft: '1.2rem' }}>
                              {noticeFlags.map((flag) => (
                                <li key={flag.id}>
                                  <strong>{flag.documentTitle}</strong> ({flag.issueType}) —{' '}
                                  {flag.detail}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    )}

                    {activeTab === 'community' && (
                      <div
                        id="crz-pht-panel-community"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-community"
                      >
                        <div className="crz-pht-banner crz-pht-banner-community" role="note">
                          <strong>Strictly separated from official facts:</strong> Entries below
                          reflect community concerns or opinions submitted for discussion. They are
                          not official findings, legal determinations, or authority decisions.
                        </div>
                        {selectedContext.community.length === 0 ? (
                          <div className="crz-pht-card">
                            <p style={{ marginBottom: 0 }}>
                              No community concerns or opinions are currently linked to this notice
                              version.
                            </p>
                          </div>
                        ) : (
                          selectedContext.community.map((entry) => (
                            <article key={entry.id} className="crz-pht-card">
                              <div className="crz-pht-badges" style={{ marginBottom: '0.35rem' }}>
                                <span className="crz-pht-badge crz-pht-badge-demo">
                                  Community input (non-official)
                                </span>
                                <span className="crz-pht-badge crz-pht-badge-superseded">
                                  {entry.category}
                                </span>
                              </div>
                              <p style={{ margin: '0.25rem 0' }}>{entry.summary}</p>
                              <p style={{ margin: 0, fontSize: '0.83rem', color: '#475569' }}>
                                Raised by: {entry.submitterType} · Date: {entry.submittedDate} ·{' '}
                                {entry.sourceLabel}
                              </p>
                            </article>
                          ))
                        )}
                      </div>
                    )}

                    {activeTab === 'notes' && (
                      <div
                        id="crz-pht-panel-notes"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-notes"
                      >
                        <div className="crz-pht-banner crz-pht-banner-warn" role="note">
                          <strong>Personal note template — NOT a legal filing:</strong> Nothing you
                          write here is transmitted to any authority, and saving a note does not
                          count as submitting an objection.
                        </div>

                        <div className="crz-pht-card">
                          <h3>{PRIVACY_NOTICE.title}</h3>
                          <p>{PRIVACY_NOTICE.summary}</p>
                          <ul style={{ margin: '0.4rem 0 0.75rem', paddingLeft: '1.2rem' }}>
                            {PRIVACY_NOTICE.recommendations.map((rec) => (
                              <li key={rec}>{rec}</li>
                            ))}
                          </ul>
                          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                            <input
                              type="checkbox"
                              checked={privacyAcknowledged}
                              onChange={(e) => handlePrivacyToggle(e.target.checked)}
                            />
                            <span>
                              I understand that optional contact details stay unencrypted in local
                              browser storage only and are never sent to a government agency.
                            </span>
                          </label>
                        </div>

                        {storageError && (
                          <div className="crz-pht-banner crz-pht-banner-warn" role="alert">
                            {storageError}
                          </div>
                        )}

                        {noteScan.hasSensitiveData && (
                          <div className="crz-pht-banner crz-pht-banner-error" role="alert">
                            <strong>Sensitive data warning:</strong>
                            <ul style={{ margin: '0.3rem 0 0', paddingLeft: '1.2rem' }}>
                              {noteScan.findings.map((finding) => (
                                <li key={finding.type}>{finding.message}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <form onSubmit={handleSavePersonalNote} className="crz-pht-card crz-pht-note-grid">
                          <h3>Structured preparation note</h3>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-concern">Key concern or observation</label>
                            <textarea
                              id="crz-note-concern"
                              value={personalNote.keyConcern}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({ ...prev, keyConcern: e.target.value }))
                              }
                              placeholder="Describe the specific coastal access, livelihood, safety, or ecology issue."
                            />
                          </div>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-doc">Document title &amp; page reference</label>
                            <input
                              id="crz-note-doc"
                              type="text"
                              value={personalNote.documentReference}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({
                                  ...prev,
                                  documentReference: e.target.value,
                                }))
                              }
                              placeholder="e.g. Executive Summary, Section 6, p. 14"
                            />
                          </div>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-map">Map sheet / general landmark</label>
                            <input
                              id="crz-note-map"
                              type="text"
                              value={personalNote.mapReference}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({
                                  ...prev,
                                  mapReference: e.target.value,
                                }))
                              }
                              placeholder="e.g. Sheet A2, public harbour access corridor (avoid exact private GPS)"
                            />
                          </div>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-questions">Questions to ask at the hearing</label>
                            <textarea
                              id="crz-note-questions"
                              value={personalNote.questionsForHearing}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({
                                  ...prev,
                                  questionsForHearing: e.target.value,
                                }))
                              }
                              placeholder="List clear, factual questions referencing the notice or annexures."
                            />
                          </div>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-clarification">Requested clarification or missing document</label>
                            <textarea
                              id="crz-note-clarification"
                              value={personalNote.requestedClarification}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({
                                  ...prev,
                                  requestedClarification: e.target.value,
                                }))
                              }
                              placeholder="e.g. Publish missing Annexure C before the hearing date."
                            />
                          </div>
                          <div className="crz-pht-field">
                            <label htmlFor="crz-note-contact">
                              Optional contact details for your own print copy (requires privacy acknowledgement above)
                            </label>
                            <input
                              id="crz-note-contact"
                              type="text"
                              disabled={!privacyAcknowledged}
                              value={personalNote.optionalContact}
                              onChange={(e) =>
                                setPersonalNote((prev) => ({
                                  ...prev,
                                  optionalContact: e.target.value,
                                }))
                              }
                              placeholder={
                                privacyAcknowledged
                                  ? 'Optional name or contact for personal copy only'
                                  : 'Acknowledge privacy notice above to unlock'
                              }
                            />
                          </div>
                          <div className="crz-pht-actions">
                            <button type="submit" className="crz-pht-btn">
                              Save local note
                            </button>
                            <button
                              type="button"
                              className="crz-pht-btn crz-pht-btn-danger"
                              onClick={handleClearPersonalNote}
                            >
                              Clear local note
                            </button>
                          </div>
                          {saveFeedback && (
                            <p role="status" style={{ margin: 0, fontSize: '0.88rem', color: '#0c4a6e' }}>
                              {saveFeedback}
                            </p>
                          )}
                        </form>
                      </div>
                    )}

                    {activeTab === 'provenance' && (
                      <div
                        id="crz-pht-panel-provenance"
                        role="tabpanel"
                        aria-labelledby="crz-pht-tab-provenance"
                      >
                        <div className="crz-pht-card">
                          <h3>Document provenance log</h3>
                          <div className="crz-pht-table-wrap">
                            <table className="crz-pht-table">
                              <thead>
                                <tr>
                                  <th scope="col">Document</th>
                                  <th scope="col">Captured / Checked</th>
                                  <th scope="col">Status &amp; Reference</th>
                                  <th scope="col">Maintainer note</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedContext.provenance.map((prov) => (
                                  <tr key={prov.id}>
                                    <td>
                                      <strong>{prov.documentTitle}</strong>
                                      <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                                        {prov.sourceType}
                                      </div>
                                    </td>
                                    <td>
                                      <div>Captured: {prov.capturedDate}</div>
                                      <div>Checked: {prov.lastCheckedDate}</div>
                                    </td>
                                    <td>
                                      <div>{prov.verificationStatus}</div>
                                      <code style={{ fontSize: '0.76rem' }}>{prov.checksumOrRef}</code>
                                    </td>
                                    <td>{prov.maintainerNote}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        <div className="crz-pht-card">
                          <h3>Printable hearing preparation pack</h3>
                          <div className="crz-pht-no-print" style={{ marginBottom: '0.65rem' }}>
                            <label style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', marginBottom: '0.35rem' }}>
                              <input
                                type="checkbox"
                                checked={includePersonalNoteInPack}
                                onChange={(e) => setIncludePersonalNoteInPack(e.target.checked)}
                              />
                              <span>Include personal preparation notes (clearly labelled non-legal)</span>
                            </label>
                            <label style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
                              <input
                                type="checkbox"
                                disabled={!privacyAcknowledged || !includePersonalNoteInPack}
                                checked={includeContactInPack && privacyAcknowledged && includePersonalNoteInPack}
                                onChange={(e) => setIncludeContactInPack(e.target.checked)}
                              />
                              <span>Include optional contact details (off by default)</span>
                            </label>
                          </div>
                          <div className="crz-pht-actions crz-pht-no-print" style={{ marginBottom: '0.75rem' }}>
                            <button type="button" className="crz-pht-btn" onClick={handlePrintPack}>
                              Print preparation pack
                            </button>
                            <button
                              type="button"
                              className="crz-pht-btn crz-pht-btn-secondary"
                              onClick={handleDownloadPack}
                            >
                              Download plain-text (.txt)
                            </button>
                            <button
                              type="button"
                              className="crz-pht-btn crz-pht-btn-secondary"
                              onClick={handleExportEditorialCsv}
                            >
                              Export editorial issues (.csv)
                            </button>
                          </div>
                          <pre className="crz-pht-pack-preview" aria-label="Hearing preparation pack preview">
                            {printPackText}
                          </pre>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
