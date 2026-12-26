/**
 * @file CooperativeSocietyElectionNavigator.jsx
 * @description Jurisdiction-aware Cooperative Society Election Notice and Voter Roll
 * Correction Navigator (Issue #6220).
 *
 * All society notice entries are clearly labeled illustrative demo records while
 * statutory/portal references link to verified official government portals.
 * No membership records are uploaded and no data leaves the user's browser.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_CHECKLIST_ITEMS,
  ELECTION_GLOSSARY,
  ELECTION_NOTICES,
  OFFICER_CONTACT_LOCATOR_GUIDE,
  OFFICIAL_REFERENCES,
  REGISTRAR_JURISDICTIONS,
  SOCIETY_TYPES,
  STALE_VERIFICATION_DAYS,
} from './catalog.js';
import {
  buildElectionNoticeSummary,
  buildPrintableNotes,
  buildVersionChain,
  describeAttachmentStatus,
  detectOfficerChange,
  evaluateFreshness,
  evaluateObjectionWindow,
  filterNotices,
  getOverlappingPeersForNotice,
  hasAttachmentIssue,
  isSafeHttpUrl,
  redactPrivateText,
  splitRulesByAuthority,
  validateChecklistSelection,
} from './navigatorEngine.js';
import { clearChecklistState, loadChecklistState, saveChecklistState } from './storage.js';
import './navigator.css';

const TABS = [
  { id: 'notices', label: 'Election Notices & Voter Lists' },
  { id: 'amendments', label: 'Amendments & Schedule History' },
  { id: 'checklist', label: 'Correction Checklist & Print Notes' },
  { id: 'glossary', label: 'Glossary & Official Sources' },
];

const INITIAL_CHECKLIST_STATE = {
  mode: 'omission',
  checkedIds: [],
  privateNotes: '',
  selectedNoticeId: 'MH-HSG-2026-101-V2',
};

function SafeExternalLink({ url, children }) {
  if (!isSafeHttpUrl(url)) {
    return <span>Official link unavailable</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children || url}
    </a>
  );
}

function getFreshnessBadgeClass(status) {
  if (status === 'stale') return 'cse-badge cse-badge--warning';
  if (status === 'unverified' || status === 'future_dated') return 'cse-badge cse-badge--error';
  return 'cse-badge cse-badge--ok';
}

function getObjectionBadgeClass(status) {
  if (status === 'open' || status === 'extended_by_amendment') return 'cse-badge cse-badge--ok';
  if (status === 'closing_soon' || status === 'upcoming') return 'cse-badge cse-badge--warning';
  if (status === 'closed' || status === 'invalid') return 'cse-badge cse-badge--error';
  return 'cse-badge cse-badge--neutral';
}

export default function CooperativeSocietyElectionNavigator({
  notices = ELECTION_NOTICES,
  referenceDate = CATALOG_REFERENCE_DATE,
  initialSourceState = 'ready',
  storageKey = 'default',
}) {
  const [activeTab, setActiveTab] = useState('notices');
  const [sourceState, setSourceState] = useState(initialSourceState);
  const [jurisdictionId, setJurisdictionId] = useState('all');
  const [societyType, setSocietyType] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [onlyAttachmentIssues, setOnlyAttachmentIssues] = useState(false);
  const [includeSuperseded, setIncludeSuperseded] = useState(false);
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [storageMode, setStorageMode] = useState('localStorage');
  const [copyStatus, setCopyStatus] = useState('');

  const [mode, setMode] = useState(INITIAL_CHECKLIST_STATE.mode);
  const [checkedIds, setCheckedIds] = useState(INITIAL_CHECKLIST_STATE.checkedIds);
  const [privateNotes, setPrivateNotes] = useState(INITIAL_CHECKLIST_STATE.privateNotes);
  const [selectedNoticeId, setSelectedNoticeId] = useState(
    INITIAL_CHECKLIST_STATE.selectedNoticeId,
  );

  const tabRefs = useRef([]);

  // Load saved local checklist progress once on mount (browser only).
  useEffect(() => {
    const { state, storageMode: detectedMode } = loadChecklistState(storageKey);
    setStorageMode(detectedMode);
    if (state && typeof state === 'object') {
      if (state.mode === 'omission' || state.mode === 'inaccurate') setMode(state.mode);
      if (Array.isArray(state.checkedIds)) setCheckedIds(state.checkedIds);
      if (typeof state.privateNotes === 'string') setPrivateNotes(state.privateNotes);
      if (typeof state.selectedNoticeId === 'string') setSelectedNoticeId(state.selectedNoticeId);
    }
  }, [storageKey]);

  const summary = useMemo(
    () => buildElectionNoticeSummary(notices, referenceDate),
    [notices, referenceDate],
  );

  const filteredNotices = useMemo(
    () =>
      filterNotices(notices, {
        jurisdictionId,
        societyType,
        query,
        onlyAttachmentIssues,
        includeSuperseded,
        statusFilter,
        referenceDate,
      }),
    [
      notices,
      jurisdictionId,
      societyType,
      query,
      onlyAttachmentIssues,
      includeSuperseded,
      statusFilter,
      referenceDate,
    ],
  );

  const selectedNotice = useMemo(
    () =>
      notices.find((n) => n.id === selectedNoticeId) ||
      filteredNotices[0] ||
      notices.find((n) => n.revisionStatus !== 'superseded') ||
      notices[0] ||
      null,
    [notices, selectedNoticeId, filteredNotices],
  );

  const activeChecklistItems = useMemo(
    () => CORRECTION_CHECKLIST_ITEMS[mode] || CORRECTION_CHECKLIST_ITEMS.omission,
    [mode],
  );

  const checklistProgress = useMemo(
    () => validateChecklistSelection(activeChecklistItems, checkedIds),
    [activeChecklistItems, checkedIds],
  );

  const redactedNotesPreview = useMemo(() => redactPrivateText(privateNotes), [privateNotes]);

  const printableNotes = useMemo(
    () =>
      buildPrintableNotes({
        notice: selectedNotice,
        mode,
        checklistItems: activeChecklistItems,
        checkedIds,
        privateNotes,
        referenceDate,
      }),
    [selectedNotice, mode, activeChecklistItems, checkedIds, privateNotes, referenceDate],
  );

  const amendmentFeed = useMemo(
    () =>
      [...notices]
        .filter((n) => n.version > 1 || n.changeType !== 'initial_notice' || n.supersededById)
        .sort((a, b) => (b.publicationDate || '').localeCompare(a.publicationDate || '')),
    [notices],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return ELECTION_GLOSSARY;
    return ELECTION_GLOSSARY.filter((item) =>
      `${item.term} ${item.plainMeaning} ${item.caveat} ${item.authority}`
        .toLowerCase()
        .includes(q),
    );
  }, [glossaryQuery]);

  const resetFilters = useCallback(() => {
    setJurisdictionId('all');
    setSocietyType('all');
    setStatusFilter('all');
    setQuery('');
    setOnlyAttachmentIssues(false);
    setIncludeSuperseded(false);
  }, []);

  const handleToggleCheck = useCallback((itemId) => {
    setCheckedIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
    setSaveFeedback('');
  }, []);

  const handleSaveLocally = useCallback(() => {
    const result = saveChecklistState(storageKey, {
      mode,
      checkedIds,
      privateNotes,
      selectedNoticeId,
      savedAt: referenceDate,
    });
    setStorageMode(result.storageMode);
    setSaveFeedback(
      result.storageMode === 'localStorage'
        ? 'Checklist saved locally in this browser. Nothing was uploaded.'
        : 'Saved in temporary session memory (browser storage unavailable).',
    );
  }, [storageKey, mode, checkedIds, privateNotes, selectedNoticeId, referenceDate]);

  const handleClearLocal = useCallback(() => {
    clearChecklistState(storageKey);
    setMode(INITIAL_CHECKLIST_STATE.mode);
    setCheckedIds([]);
    setPrivateNotes('');
    setSaveFeedback('Local checklist and notes cleared.');
  }, [storageKey]);

  const handlePrepareCorrection = useCallback((noticeId) => {
    setSelectedNoticeId(noticeId);
    setActiveTab('checklist');
  }, []);

  const handlePrint = useCallback(() => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  }, []);

  const handleCopyNotes = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableNotes);
        setCopyStatus('Redacted preparation notes copied.');
      } else {
        setCopyStatus('Clipboard API unavailable — copy directly from the preview box.');
      }
    } catch {
      setCopyStatus('Could not copy automatically — select and copy from the preview box.');
    }
  }, [printableNotes]);

  const handleDownloadNotes = useCallback(() => {
    if (typeof window === 'undefined' || typeof Blob === 'undefined' || !URL?.createObjectURL) {
      return;
    }
    const blob = new Blob([printableNotes], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `coop-election-prep-${selectedNotice?.id || 'notes'}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  }, [printableNotes, selectedNotice]);

  const handleTabKeyDown = useCallback(
    (event, currentIndex) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
      if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = TABS.length - 1;
      if (nextIndex !== null) {
        event.preventDefault();
        setActiveTab(TABS[nextIndex].id);
        tabRefs.current[nextIndex]?.focus();
      }
    },
    [],
  );

  const selectedJurisdiction = REGISTRAR_JURISDICTIONS.find((j) => j.id === jurisdictionId);

  return (
    <main className="cse-workspace" aria-label="Cooperative Society Election Notice and Voter Roll Correction Navigator">
      <div className="cse-no-print">
        <Link to="/learn" className="cse-back-link">
          ← Back to all learning tools
        </Link>
      </div>

      <header className="cse-header">
        <div className="cse-header-main">
          <p className="cse-kicker">Civic Preparation Tool · Registrar Jurisdiction Indexed</p>
          <h1>Cooperative Society Election Notice &amp; Voter Roll Correction Navigator</h1>
          <p className="cse-lead">
            Inspect election notices by registrar jurisdiction and society type, separate draft and
            final voter list dates, track amendments and Election Officer changes, and prepare
            privacy-safe correction checklists locally without uploading membership records.
          </p>
        </div>
        <aside className="cse-header-meta cse-no-print" aria-label="Reference date and source preview controls">
          <div>
            <strong>Reference date:</strong> {referenceDate}
          </div>
          <div>
            <strong>Stale threshold:</strong> &gt;{STALE_VERIFICATION_DAYS} days
          </div>
          <div>
            <strong>Storage mode:</strong>{' '}
            {storageMode === 'localStorage' ? 'Local browser only' : 'In-memory fallback'}
          </div>
          <div className="cse-source-controls" role="group" aria-label="Simulate source retrieval state">
            <button
              type="button"
              className="cse-btn cse-btn--small"
              onClick={() => setSourceState('ready')}
              aria-pressed={sourceState === 'ready'}
            >
              Loaded
            </button>
            <button
              type="button"
              className="cse-btn cse-btn--small"
              onClick={() => setSourceState('loading')}
              aria-pressed={sourceState === 'loading'}
            >
              Loading
            </button>
            <button
              type="button"
              className="cse-btn cse-btn--small"
              onClick={() => setSourceState('error')}
              aria-pressed={sourceState === 'error'}
            >
              Error
            </button>
          </div>
        </aside>
      </header>

      <section className="cse-banner-grid cse-no-print" aria-label="Important disclosures">
        <div className="cse-banner cse-banner--info">
          <strong>Illustrative demo records vs. official portals</strong>
          Sample society notices below are labeled <em>Illustrative demo record</em> to demonstrate
          overlapping names, revised voter lists, changed officers, and missing scans. Portal URLs
          and statutory references link to real official government sites.
        </div>
        <div className="cse-banner cse-banner--warning">
          <strong>Not legal advice or an official filing</strong>
          This tool does not determine voter eligibility, legal outcomes, or official election
          status. Always confirm exact deadlines, officer contacts, and rules on the Registrar/SCEA
          notice board.
        </div>
        <div className="cse-banner cse-banner--privacy">
          <strong>Local-only privacy guarantee (no uploads)</strong>
          No membership records are collected or uploaded. Checklist state stays in your browser,
          and printable notes automatically redact emails, phones, ID numbers, PANs, folio refs,
          and flat numbers.
        </div>
      </section>

      <section className="cse-kpi-grid cse-no-print" aria-label="Notice index summary">
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.activeNotices}</span>
          <span className="cse-kpi-label">Active notice entries</span>
        </div>
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.overlappingNameGroups}</span>
          <span className="cse-kpi-label">Overlapping society name group(s)</span>
        </div>
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.revisedOrPostponedCount}</span>
          <span className="cse-kpi-label">Revised / postponed</span>
        </div>
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.officerChangedCount}</span>
          <span className="cse-kpi-label">Officer change recorded</span>
        </div>
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.attachmentIssueCount}</span>
          <span className="cse-kpi-label">Attachment / scan alerts</span>
        </div>
        <div className="cse-kpi">
          <span className="cse-kpi-value">{summary.staleCount + summary.unavailableCount}</span>
          <span className="cse-kpi-label">Stale or unavailable</span>
        </div>
      </section>

      <div
        role="tablist"
        aria-label="Election navigator sections"
        className="cse-tablist cse-no-print"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`cse-tab-${tab.id}`}
            type="button"
            role="tab"
            className="cse-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`cse-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* SOURCE LOADING / ERROR STATES */}
      {sourceState === 'loading' && (
        <section className="cse-state-box" role="status" aria-live="polite">
          <h2>Loading election notices…</h2>
          <p>
            Checking indexed registrar jurisdictions, voter list publication dates, and amendment
            chains. If loading takes too long, verify notices directly on your official Registrar or
            SCEA portal listed under <strong>Glossary &amp; Official Sources</strong>.
          </p>
        </section>
      )}

      {sourceState === 'error' && (
        <section className="cse-state-box cse-banner--error" role="alert">
          <h2>Unable to retrieve election notice feed</h2>
          <p>
            The notice index could not be loaded right now. Do not assume there are no active
            objection windows or postponed schedules.
          </p>
          <ul>
            <li>Check your connection and retry loading the index.</li>
            <li>
              Visit the official portal for your jurisdiction:{' '}
              <SafeExternalLink url="https://crcs.gov.in">CRCS / CEA</SafeExternalLink>,{' '}
              <SafeExternalLink url="https://scea.maharashtra.gov.in/">
                Maharashtra SCEA
              </SafeExternalLink>
              , <SafeExternalLink url="https://rcs.delhi.gov.in">Delhi RCS</SafeExternalLink>, or{' '}
              <SafeExternalLink url="https://sahakaradarpan.karnataka.gov.in">
                Karnataka Co-operation
              </SafeExternalLink>
              .
            </li>
            <li>Inspect the printed notice board at your registered society office.</li>
          </ul>
          <div className="cse-actions-row">
            <button
              type="button"
              className="cse-btn cse-btn--primary"
              onClick={() => setSourceState('ready')}
            >
              Retry loading notices
            </button>
          </div>
        </section>
      )}

      {/* TAB 1: ELECTION NOTICES & VOTER LISTS */}
      {sourceState === 'ready' && activeTab === 'notices' && (
        <section
          id="cse-panel-notices"
          role="tabpanel"
          aria-labelledby="cse-tab-notices"
          className="cse-tabpanel"
        >
          <h2 className="cse-sr-heading">Indexed Election Notices by Jurisdiction &amp; Society Type</h2>

          <form
            className="cse-filters cse-no-print"
            onSubmit={(e) => e.preventDefault()}
            aria-label="Filter election notices"
          >
            <div className="cse-field">
              <label htmlFor="cse-search">Search society, reg. no., ward, or notice ID</label>
              <input
                id="cse-search"
                type="search"
                placeholder="e.g. Sunrise, MSCS, DEMO-4102"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="cse-field">
              <label htmlFor="cse-jurisdiction">Registrar jurisdiction</label>
              <select
                id="cse-jurisdiction"
                value={jurisdictionId}
                onChange={(e) => setJurisdictionId(e.target.value)}
              >
                {REGISTRAR_JURISDICTIONS.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cse-field">
              <label htmlFor="cse-society-type">Society type</label>
              <select
                id="cse-society-type"
                value={societyType}
                onChange={(e) => setSocietyType(e.target.value)}
              >
                {SOCIETY_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="cse-field">
              <label htmlFor="cse-status-filter">Notice condition</label>
              <select
                id="cse-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All conditions</option>
                <option value="open_objections">Open / extended objection window</option>
                <option value="revised">Revised / amended</option>
                <option value="officer_changed">Election Officer changed</option>
                <option value="stale">Stale verification (&gt;{STALE_VERIFICATION_DAYS} days)</option>
                <option value="unavailable">Unavailable source</option>
              </select>
            </div>

            <div className="cse-filter-toggles">
              <label className="cse-checkbox-inline">
                <input
                  type="checkbox"
                  checked={onlyAttachmentIssues}
                  onChange={(e) => setOnlyAttachmentIssues(e.target.checked)}
                />
                Flagged attachments / unreadable scans only
              </label>

              <label className="cse-checkbox-inline">
                <input
                  type="checkbox"
                  checked={includeSuperseded}
                  onChange={(e) => setIncludeSuperseded(e.target.checked)}
                />
                Include superseded earlier versions
              </label>

              <button type="button" className="cse-btn cse-btn--small" onClick={resetFilters}>
                Reset filters
              </button>
            </div>
          </form>

          {selectedJurisdiction && selectedJurisdiction.id !== 'all' && (
            <div
              className={`cse-banner ${
                selectedJurisdiction.sourceStatus === 'unavailable'
                  ? 'cse-banner--error'
                  : evaluateFreshness(selectedJurisdiction.lastVerifiedDate, referenceDate).status ===
                      'stale'
                    ? 'cse-banner--warning'
                    : 'cse-banner--info'
              }`}
              style={{ marginBottom: '1rem' }}
            >
              <strong>
                {selectedJurisdiction.authorityName} — {selectedJurisdiction.governingAct}
              </strong>
              <div>{selectedJurisdiction.portalNote}</div>
              <div>
                Official portal:{' '}
                <SafeExternalLink url={selectedJurisdiction.officialSourceUrl} /> · Publication:{' '}
                {selectedJurisdiction.publicationDate} · Effective:{' '}
                {selectedJurisdiction.effectiveDate} · Last verified:{' '}
                {selectedJurisdiction.lastVerifiedDate}
              </div>
            </div>
          )}

          {filteredNotices.length === 0 ? (
            <section className="cse-state-box" role="status">
              <h3>No election notices match your current filters</h3>
              <p>
                Try widening your jurisdiction, society type, or search text, or include superseded
                versions to check archived schedules.
              </p>
              <button type="button" className="cse-btn cse-btn--primary" onClick={resetFilters}>
                Reset all filters
              </button>
            </section>
          ) : (
            <div className="cse-notices-list">
              {filteredNotices.map((notice) => {
                const freshness = evaluateFreshness(notice.lastVerifiedDate, referenceDate);
                const objWindow = evaluateObjectionWindow(notice.objectionWindow, referenceDate);
                const attachmentInfo = describeAttachmentStatus(notice.attachmentStatus);
                const officerChange = detectOfficerChange(notice);
                const peers = getOverlappingPeersForNotice(notice, summary.overlapMap);
                const { statutory, bylaw } = splitRulesByAuthority(notice.eligibilityRules);
                const versionChain = buildVersionChain(notice, notices);
                const isSelected = selectedNotice?.id === notice.id;

                return (
                  <article
                    key={notice.id}
                    className={`cse-card ${isSelected ? 'cse-card--selected' : ''}`}
                    aria-labelledby={`notice-title-${notice.id}`}
                  >
                    <div className="cse-badges">
                      <span className="cse-badge cse-badge--demo">
                        {notice.dataKind === 'illustrative_demo'
                          ? 'Illustrative demo record'
                          : 'Official reference'}
                      </span>
                      <span
                        className={`cse-badge ${
                          notice.revisionStatus === 'superseded'
                            ? 'cse-badge--neutral'
                            : notice.revisionStatus === 'revised'
                              ? 'cse-badge--warning'
                              : 'cse-badge--official'
                        }`}
                      >
                        v{notice.version} · {notice.revisionStatus}
                      </span>
                      <span className={getFreshnessBadgeClass(freshness.status)}>
                        {freshness.label}
                      </span>
                      <span className={getObjectionBadgeClass(objWindow.status)}>
                        {objWindow.label}
                      </span>
                      {peers.length > 0 && (
                        <span className="cse-badge cse-badge--error">
                          Overlapping society name ({peers.length + 1} matches)
                        </span>
                      )}
                      {officerChange.hasChanged && (
                        <span className="cse-badge cse-badge--warning">
                          Election Officer changed
                        </span>
                      )}
                      {hasAttachmentIssue(notice.attachmentStatus) && (
                        <span className="cse-badge cse-badge--error">{attachmentInfo.label}</span>
                      )}
                    </div>

                    <div className="cse-card-header">
                      <div>
                        <h3 id={`notice-title-${notice.id}`}>{notice.societyName}</h3>
                        <p className="cse-card-subtitle">
                          Reg. No.: <strong>{notice.registrationNumber}</strong> ·{' '}
                          {notice.jurisdictionLabel} · {notice.districtOrWard}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="cse-btn cse-btn--primary cse-no-print"
                        onClick={() => handlePrepareCorrection(notice.id)}
                      >
                        Prepare correction checklist
                      </button>
                    </div>

                    {notice.sourceStatus === 'unavailable' && (
                      <div className="cse-banner cse-banner--error" role="alert">
                        <strong>Upstream source unavailable</strong>
                        We could not retrieve an official election notice for this record. Verify
                        directly through the state Registrar portal or physical society notice
                        board. Do not guess deadlines or office addresses.
                      </div>
                    )}

                    {freshness.status === 'stale' && notice.sourceStatus !== 'unavailable' && (
                      <div className="cse-banner cse-banner--warning">
                        <strong>Stale data warning ({freshness.ageDays} days old)</strong>
                        This record has not been verified within the last {STALE_VERIFICATION_DAYS}{' '}
                        days. Check the official portal or Registrar office for newer amendments or
                        superseded schedules.
                      </div>
                    )}

                    {peers.length > 0 && (
                      <div className="cse-banner cse-banner--warning" style={{ marginTop: '0.6rem' }}>
                        <strong>Overlapping society name alert — verify registration number!</strong>
                        Other societies share a similar name:
                        <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                          {peers.map((peer) => (
                            <li key={peer.noticeGroupId}>
                              {peer.societyName} — <strong>{peer.registrationNumber}</strong> (
                              {peer.jurisdictionLabel}, {peer.districtOrWard})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {hasAttachmentIssue(notice.attachmentStatus) && (
                      <div className="cse-banner cse-banner--error" style={{ marginTop: '0.6rem' }}>
                        <strong>{attachmentInfo.label}</strong>
                        {notice.attachmentNote}
                      </div>
                    )}

                    {/* Separate Draft vs Final Voter List Dates */}
                    <div className="cse-roll-grid" aria-label="Voter list publication dates">
                      <div className="cse-roll-box cse-roll-box--draft">
                        <div className="cse-roll-label">Draft (Provisional) Voter List Date</div>
                        <div className="cse-roll-date">
                          {notice.draftVoterList?.date || 'Not notified'}
                        </div>
                        <div className="cse-badge cse-badge--neutral">
                          Status: {notice.draftVoterList?.status || 'unknown'}
                        </div>
                        <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem' }}>
                          {notice.draftVoterList?.note}
                        </p>
                      </div>

                      <div className="cse-roll-box cse-roll-box--final">
                        <div className="cse-roll-label">Final Voter List Date</div>
                        <div className="cse-roll-date">
                          {notice.finalVoterList?.date || 'Not notified'}
                        </div>
                        <div className="cse-badge cse-badge--neutral">
                          Status: {notice.finalVoterList?.status || 'unknown'}
                        </div>
                        <p style={{ margin: '0.35rem 0 0', fontSize: '0.84rem' }}>
                          {notice.finalVoterList?.note}
                        </p>
                      </div>
                    </div>

                    <dl className="cse-meta-grid">
                      <div className="cse-meta-item">
                        <dt>Notice ID / Ref</dt>
                        <dd>
                          {notice.id} ({notice.sourceReferenceCode})
                        </dd>
                      </div>
                      <div className="cse-meta-item">
                        <dt>Publication date</dt>
                        <dd>{notice.publicationDate || 'Not notified'}</dd>
                      </div>
                      <div className="cse-meta-item">
                        <dt>Effective date</dt>
                        <dd>{notice.effectiveDate || 'Not notified'}</dd>
                      </div>
                      <div className="cse-meta-item">
                        <dt>Last verified</dt>
                        <dd>{notice.lastVerifiedDate || 'Unverified'}</dd>
                      </div>
                      <div className="cse-meta-item">
                        <dt>Scheduled polling date</dt>
                        <dd>{notice.pollingDate || 'Not notified'}</dd>
                      </div>
                      <div className="cse-meta-item">
                        <dt>Official source URL</dt>
                        <dd>
                          <SafeExternalLink url={notice.officialSourceUrl} />
                        </dd>
                      </div>
                    </dl>

                    <div className="cse-subpanel">
                      <h4>Objection window &amp; submission channel (exact as notified)</h4>
                      <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
                        <strong>Objection window:</strong> {notice.objectionWindow?.notifiedText}
                      </p>
                      <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>
                        <strong>Submission channel:</strong> {notice.submissionChannel?.mode}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.85rem', color: '#475569' }}>
                        {notice.submissionChannel?.exactInstructions}
                      </p>
                    </div>

                    <div className="cse-subpanel">
                      <h4>Member eligibility check: statutory rules vs. society bylaws</h4>
                      <div className="cse-authority-split">
                        <div className="cse-authority-col">
                          <span className="cse-badge cse-badge--statutory">
                            Statutory Requirement
                          </span>
                          <ul>
                            {statutory.map((r) => (
                              <li key={r.id}>
                                {r.text}{' '}
                                <SafeExternalLink url={r.sourceUrl}>Source</SafeExternalLink>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="cse-authority-col">
                          <span className="cse-badge cse-badge--bylaw">
                            Society-Specific Bylaw
                          </span>
                          {bylaw.length > 0 ? (
                            <ul>
                              {bylaw.map((r) => (
                                <li key={r.id}>
                                  {r.text}{' '}
                                  <SafeExternalLink url={r.sourceUrl}>Source</SafeExternalLink>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p style={{ margin: '0.4rem 0 0', fontSize: '0.85rem' }}>
                              No bylaw excerpt indexed here. Inspect the registered society bylaws
                              directly; statutory rules prevail in any conflict.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="cse-subpanel">
                      <h4>Where to find official Election Officer contact info</h4>
                      {officerChange.hasChanged && (
                        <div className="cse-banner cse-banner--warning" style={{ marginBottom: '0.5rem' }}>
                          <strong>Officer change detected</strong>
                          Previous: {officerChange.previousDesignation}
                          <br />
                          Current: {officerChange.currentDesignation}
                        </div>
                      )}
                      <p style={{ margin: '0 0 0.3rem', fontSize: '0.9rem' }}>
                        <strong>Appointed designation / order ref:</strong>{' '}
                        {officerChange.currentDesignation}
                      </p>
                      <p style={{ margin: 0, fontSize: '0.86rem' }}>
                        {notice.electionOfficer?.contactInstruction}
                      </p>
                    </div>

                    <details className="cse-subpanel">
                      <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: '0.9rem' }}>
                        Version history ({versionChain.length}{' '}
                        {versionChain.length === 1 ? 'record' : 'records'})
                      </summary>
                      <ol className="cse-timeline">
                        {versionChain.map((ver) => (
                          <li
                            key={ver.id}
                            className={`cse-timeline-item ${
                              ver.id === notice.id ? 'cse-timeline-item--active' : ''
                            }`}
                          >
                            <strong>
                              v{ver.version} · {ver.id} ({ver.revisionStatus})
                            </strong>{' '}
                            — {ver.changeType.replaceAll('_', ' ')} · Published:{' '}
                            {ver.publicationDate || 'Not notified'} · Effective:{' '}
                            {ver.effectiveDate || 'Not notified'}
                            <div>{ver.changeSummary}</div>
                            <div>
                              Draft roll: {ver.draftVoterList?.date || 'N/A'} | Final roll:{' '}
                              {ver.finalVoterList?.date || 'N/A'} | Polling:{' '}
                              {ver.pollingDate || 'N/A'}
                            </div>
                          </li>
                        ))}
                      </ol>
                    </details>
                  </article>
                );
              })}
            </div>
          )}

          <section className="cse-subpanel" style={{ marginTop: '1.25rem' }}>
            <h3>How to verify official Election Officer contact information</h3>
            <p style={{ margin: '0 0 0.6rem', fontSize: '0.88rem' }}>
              This navigator intentionally omits personal phone numbers and personal emails to avoid
              stale or invented contact details. Follow these steps to locate official contacts:
            </p>
            <ol style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.9rem' }}>
              {OFFICER_CONTACT_LOCATOR_GUIDE.map((entry) => (
                <li key={entry.id} style={{ marginBottom: '0.4rem' }}>
                  <strong>{entry.step}:</strong> {entry.detail}
                </li>
              ))}
            </ol>
          </section>
        </section>
      )}

      {/* TAB 2: AMENDMENTS & SCHEDULE HISTORY */}
      {sourceState === 'ready' && activeTab === 'amendments' && (
        <section
          id="cse-panel-amendments"
          role="tabpanel"
          aria-labelledby="cse-tab-amendments"
          className="cse-tabpanel"
        >
          <h2>Amendments, Postponements &amp; Schedule History</h2>
          <p>
            Superseded records are preserved alongside revised notices so you can compare original
            vs. updated draft/final voter list dates, polling dates, and Election Officer changes.
          </p>

          <div className="cse-table-wrap">
            <table className="cse-table">
              <thead>
                <tr>
                  <th scope="col">Notice &amp; Version</th>
                  <th scope="col">Society &amp; Reg. No.</th>
                  <th scope="col">Change Type</th>
                  <th scope="col">Draft → Final Roll Dates</th>
                  <th scope="col">Polling Date</th>
                  <th scope="col">Officer Change</th>
                  <th scope="col">Pub. / Effective / Source</th>
                </tr>
              </thead>
              <tbody>
                {amendmentFeed.map((item) => {
                  const officerChange = detectOfficerChange(item);
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.id}</strong>
                        <div>
                          v{item.version} · {item.revisionStatus}
                        </div>
                        {item.supersedesId && (
                          <div style={{ fontSize: '0.78rem' }}>Supersedes: {item.supersedesId}</div>
                        )}
                        {item.supersededById && (
                          <div style={{ fontSize: '0.78rem' }}>
                            Superseded by: {item.supersededById}
                          </div>
                        )}
                      </td>
                      <td>
                        <strong>{item.societyName}</strong>
                        <div style={{ fontSize: '0.8rem' }}>{item.registrationNumber}</div>
                        <div style={{ fontSize: '0.8rem' }}>{item.jurisdictionLabel}</div>
                      </td>
                      <td>
                        <span className="cse-badge cse-badge--warning">
                          {item.changeType.replaceAll('_', ' ')}
                        </span>
                        <div style={{ marginTop: '0.25rem', fontSize: '0.82rem' }}>
                          {item.changeSummary}
                        </div>
                      </td>
                      <td>
                        Draft: <strong>{item.draftVoterList?.date || 'N/A'}</strong>
                        <br />
                        Final: <strong>{item.finalVoterList?.date || 'N/A'}</strong>
                      </td>
                      <td>{item.pollingDate || 'Not notified'}</td>
                      <td>
                        {officerChange.hasChanged ? (
                          <span className="cse-badge cse-badge--warning">
                            Changed (from {officerChange.changedFromOrderRef || 'prior order'})
                          </span>
                        ) : (
                          'No change recorded'
                        )}
                      </td>
                      <td>
                        Pub: {item.publicationDate || 'N/A'}
                        <br />
                        Eff: {item.effectiveDate || 'N/A'}
                        <br />
                        <SafeExternalLink url={item.officialSourceUrl}>Portal</SafeExternalLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: CORRECTION CHECKLIST & PRINT NOTES */}
      {sourceState === 'ready' && activeTab === 'checklist' && (
        <section
          id="cse-panel-checklist"
          role="tabpanel"
          aria-labelledby="cse-tab-checklist"
          className="cse-tabpanel"
        >
          <h2>Voter Roll Correction Checklist &amp; Printable Preparation Notes</h2>
          <p>
            Prepare for an omission claim or inaccurate-entry correction locally. Do{' '}
            <strong>not</strong> upload membership documents or enter Aadhaar, PAN, phone numbers,
            or personal email addresses here.
          </p>

          <div className="cse-field cse-no-print" style={{ maxWidth: '38rem', marginBottom: '0.85rem' }}>
            <label htmlFor="cse-target-notice">Link notes to notice record</label>
            <select
              id="cse-target-notice"
              value={selectedNotice?.id || ''}
              onChange={(e) => setSelectedNoticeId(e.target.value)}
            >
              {notices.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.societyName} ({n.registrationNumber}) — {n.id} [{n.revisionStatus}]
                </option>
              ))}
            </select>
          </div>

          <div
            className="cse-mode-toggle cse-no-print"
            role="group"
            aria-label="Correction request type"
          >
            <button
              type="button"
              className={`cse-btn ${mode === 'omission' ? 'cse-btn--primary' : ''}`}
              aria-pressed={mode === 'omission'}
              onClick={() => setMode('omission')}
            >
              Omission from voter list
            </button>
            <button
              type="button"
              className={`cse-btn ${mode === 'inaccurate' ? 'cse-btn--primary' : ''}`}
              aria-pressed={mode === 'inaccurate'}
              onClick={() => setMode('inaccurate')}
            >
              Inaccurate entry / clerical error
            </button>
          </div>

          <div className="cse-subpanel" aria-live="polite">
            <strong>
              Checklist progress: {checklistProgress.completedCount}/{checklistProgress.total}{' '}
              items ({checklistProgress.percent}%)
            </strong>{' '}
            —{' '}
            {checklistProgress.isReady
              ? 'All required preparation items checked.'
              : `${checklistProgress.missingRequired.length} required item(s) remaining.`}
            <div className="cse-progress-bar" aria-hidden="true">
              <div
                className="cse-progress-fill"
                style={{ width: `${checklistProgress.percent}%` }}
              />
            </div>
          </div>

          <ul className="cse-checklist">
            {activeChecklistItems.map((item) => {
              const checked = checkedIds.includes(item.id);
              return (
                <li key={item.id} className="cse-checklist-item">
                  <input
                    id={`chk-${item.id}`}
                    type="checkbox"
                    checked={checked}
                    onChange={() => handleToggleCheck(item.id)}
                  />
                  <div className="cse-checklist-content">
                    <div className="cse-badges" style={{ marginBottom: '0.25rem' }}>
                      <span
                        className={`cse-badge ${
                          item.ruleLayer === 'bylaw' ? 'cse-badge--bylaw' : 'cse-badge--statutory'
                        }`}
                      >
                        {item.ruleLayer === 'bylaw'
                          ? 'Society-Specific Bylaw'
                          : 'Statutory Requirement'}
                      </span>
                      <span className="cse-badge cse-badge--neutral">
                        {item.required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                    <label htmlFor={`chk-${item.id}`} style={{ fontWeight: 600, cursor: 'pointer' }}>
                      {item.label}
                    </label>
                    <p className="cse-checklist-guidance">{item.guidance}</p>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="cse-field cse-no-print" style={{ marginTop: '1rem' }}>
            <label htmlFor="cse-private-notes">
              Local preparation notes (stay on this device; sensitive values auto-redacted in print
              preview)
            </label>
            <textarea
              id="cse-private-notes"
              rows={4}
              placeholder="Example: Verified notice board copy on Tuesday morning; need stamped acknowledgment at counter."
              value={privateNotes}
              onChange={(e) => {
                setPrivateNotes(e.target.value);
                setSaveFeedback('');
              }}
            />
          </div>

          {privateNotes && redactedNotesPreview !== privateNotes && (
            <div className="cse-banner cse-banner--warning cse-no-print" style={{ marginTop: '0.6rem' }}>
              <strong>Privacy redaction active</strong>
              Potential personal identifiers were automatically masked in the printable preview
              below.
            </div>
          )}

          <div className="cse-actions-row cse-no-print">
            <button
              type="button"
              className="cse-btn cse-btn--primary"
              onClick={handleSaveLocally}
            >
              Save checklist locally
            </button>
            <button type="button" className="cse-btn" onClick={handlePrint}>
              Print preparation notes
            </button>
            <button type="button" className="cse-btn" onClick={handleCopyNotes}>
              Copy redacted notes
            </button>
            <button type="button" className="cse-btn" onClick={handleDownloadNotes}>
              Download .txt notes
            </button>
            <button type="button" className="cse-btn cse-btn--danger" onClick={handleClearLocal}>
              Clear local data
            </button>
          </div>

          {(saveFeedback || copyStatus) && (
            <p role="status" aria-live="polite" style={{ marginTop: '0.5rem', fontWeight: 600 }}>
              {saveFeedback || copyStatus}
            </p>
          )}

          <h3 style={{ marginTop: '1.25rem' }}>Printable preparation notes preview</h3>
          <pre className="cse-print-preview" data-testid="printable-notes-preview">
            {printableNotes}
          </pre>
        </section>
      )}

      {/* TAB 4: GLOSSARY & OFFICIAL SOURCES */}
      {sourceState === 'ready' && activeTab === 'glossary' && (
        <section
          id="cse-panel-glossary"
          role="tabpanel"
          aria-labelledby="cse-tab-glossary"
          className="cse-tabpanel"
        >
          <h2>Source-Linked Cooperative Election Glossary</h2>
          <div className="cse-field" style={{ maxWidth: '28rem', marginBottom: '1rem' }}>
            <label htmlFor="cse-glossary-search">Filter glossary terms</label>
            <input
              id="cse-glossary-search"
              type="search"
              placeholder="e.g. draft, corrigendum, active member"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
            />
          </div>

          <div className="cse-glossary-grid">
            {filteredGlossary.map((entry) => {
              const freshness = evaluateFreshness(entry.lastVerifiedDate, referenceDate);
              return (
                <article key={entry.id} className="cse-glossary-card">
                  <h3>{entry.term}</h3>
                  <p style={{ margin: '0 0 0.45rem', fontSize: '0.9rem' }}>{entry.plainMeaning}</p>
                  <p style={{ margin: '0 0 0.5rem', fontSize: '0.84rem', color: '#475569' }}>
                    <strong>Caveat:</strong> {entry.caveat}
                  </p>
                  <div style={{ fontSize: '0.82rem' }}>
                    <strong>Authority:</strong> {entry.authority}
                    <br />
                    <strong>Source:</strong>{' '}
                    <SafeExternalLink url={entry.officialSourceUrl} />
                    <br />
                    <strong>Effective:</strong> {entry.effectiveDate} ·{' '}
                    <strong>Last verified:</strong> {entry.lastVerifiedDate}{' '}
                    <span className={getFreshnessBadgeClass(freshness.status)}>
                      {freshness.status === 'stale' ? 'Needs re-verification' : 'Current'}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          <h2 style={{ marginTop: '1.75rem' }}>Authoritative Registrar &amp; Statutory Portals</h2>
          <div className="cse-table-wrap">
            <table className="cse-table">
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Jurisdiction &amp; Authority</th>
                  <th scope="col">Official Source URL</th>
                  <th scope="col">Publication Date</th>
                  <th scope="col">Effective Date</th>
                  <th scope="col">Last Verified</th>
                </tr>
              </thead>
              <tbody>
                {OFFICIAL_REFERENCES.map((ref) => {
                  const freshness = evaluateFreshness(ref.lastVerifiedDate, referenceDate);
                  return (
                    <tr key={ref.id}>
                      <td>
                        <strong>{ref.title}</strong>
                        <div style={{ fontSize: '0.82rem', color: '#475569' }}>
                          {ref.scopeNote}
                        </div>
                      </td>
                      <td>
                        {ref.jurisdiction}
                        <div style={{ fontSize: '0.82rem' }}>{ref.authority}</div>
                      </td>
                      <td>
                        <SafeExternalLink url={ref.officialSourceUrl} />
                      </td>
                      <td>{ref.publicationDate}</td>
                      <td>{ref.effectiveDate}</td>
                      <td>
                        {ref.lastVerifiedDate}
                        <div>
                          <span className={getFreshnessBadgeClass(freshness.status)}>
                            {freshness.status === 'stale' ? 'Stale' : 'Current'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
