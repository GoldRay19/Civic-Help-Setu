/**
 * @file PublicHousingAllotmentExplorer.jsx
 * @description Public Housing Allotment Draw Result and Waitlist Correction Explorer (#6130).
 *
 * Independent civic-information module:
 * - Never impersonates a government authority or claims live status/outcomes.
 * - Keeps National, State/UT, District, Municipal/ULB, and Agency records strictly separated.
 * - Flags stale, conflicting, superseded, incomplete, unavailable, and unverified records.
 * - Separates user-entered notes ("Your Personal Note — Not Official Status") from official sources.
 * - Supports loading, empty, offline, retry, and error states, plus keyboard & screen-reader flows.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useOptionalAuth } from '../context/AuthContext';
import {
  CITIZEN_JOURNEY_STEPS,
  CONTENT_KINDS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY_TERMS,
  INDEPENDENT_DISCLAIMER,
  JURISDICTION_TIERS,
  NO_LIVE_DATA_NOTICE,
  PRIVACY_NOTICE,
  PUBLIC_HOUSING_RECORDS,
  RECORD_CATEGORIES,
  USER_NOTE_BADGE_LABEL,
  VERIFICATION_STATUSES,
  buildPrintableSummary,
  createAllotmentGovernanceEngine,
  createUserNote,
  detectDuplicateRecords,
  detectSensitiveData,
  evaluateJourneyProgress,
  evaluateRecordFreshness,
  filterPublicHousingRecords,
  groupRecordsByJurisdiction,
  validatePublicHousingRecord,
} from '../services/publicHousingAllotmentService.js';
import {
  clearAllotmentDraftState,
  loadAllotmentDraftState,
  saveAllotmentDraftState,
} from '../services/publicHousingAllotmentStorage.js';
import { safeHttpUrl } from '../utils/safeContent.js';
import './PublicHousingAllotmentExplorer.css';

const TABS = Object.freeze([
  { id: 'notices', label: '1. Official Notices & Rules' },
  { id: 'journey', label: '2. Guided Citizen Journey' },
  { id: 'summary', label: '3. Printable Summary' },
  { id: 'glossary', label: '4. Plain-Language Glossary' },
  { id: 'governance', label: '5. Suggest & Review Records' },
]);

const STATUS_LABELS = Object.freeze({
  [VERIFICATION_STATUSES.VERIFIED]: 'Verified Source',
  [VERIFICATION_STATUSES.STALE]: 'Stale — Needs Re-check',
  [VERIFICATION_STATUSES.CONFLICTING]: 'Conflicting Sources',
  [VERIFICATION_STATUSES.SUPERSEDED]: 'Superseded (History Only)',
  [VERIFICATION_STATUSES.INCOMPLETE]: 'Incomplete Record',
  [VERIFICATION_STATUSES.UNAVAILABLE]: 'Source Unavailable',
  [VERIFICATION_STATUSES.UNVERIFIED]: 'Unverified / Guidance',
});

const EMPTY_PROPOSAL = {
  noticeCode: '',
  title: '',
  issuingAuthority: '',
  level: 'state',
  region: '',
  district: '',
  localBody: '',
  category: 'correction_window',
  sourceUrl: '',
  publicationDate: '',
  effectiveDate: '',
  summary: '',
};

export default function PublicHousingAllotmentExplorer({
  initialRecords = null,
  initialStatus = 'ready',
  actor: actorProp,
  storage: customStorage,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const auth = useOptionalAuth();
  const actor = actorProp !== undefined ? actorProp : auth?.user || null;
  const actorId = actor?.id || null;
  const isAdmin = actor?.role === 'admin';

  const governanceRef = useRef(null);
  if (!governanceRef.current) {
    governanceRef.current = createAllotmentGovernanceEngine({
      initialRecords: initialRecords || PUBLIC_HOUSING_RECORDS,
      enforceClientPermission: actorProp === undefined,
      referenceDate,
    });
  }

  const [loadState, setLoadState] = useState(initialStatus);
  const [records, setRecords] = useState(() =>
    Array.isArray(initialRecords) ? initialRecords : PUBLIC_HOUSING_RECORDS
  );
  const [activeTab, setActiveTab] = useState('notices');
  const [announcement, setAnnouncement] = useState('');

  // Filters
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [contentKindFilter, setContentKindFilter] = useState('all');
  const [query, setQuery] = useState('');

  // Citizen draft state (consent-gated)
  const [draft, setDraft] = useState(() =>
    loadAllotmentDraftState({ storage: customStorage, actorId })
  );
  const [noteText, setNoteText] = useState('');
  const [noteRefSuffix, setNoteRefSuffix] = useState('');
  const [noteStepId, setNoteStepId] = useState(CITIZEN_JOURNEY_STEPS[0]?.id || '');
  const [noteError, setNoteError] = useState('');
  const [draftStatusMsg, setDraftStatusMsg] = useState('');
  const [summaryConfirmed, setSummaryConfirmed] = useState(false);

  // Proposal & governance state
  const [proposal, setProposal] = useState(EMPTY_PROPOSAL);
  const [proposalFeedback, setProposalFeedback] = useState(null);
  const [reviewRecordId, setReviewRecordId] = useState(
    (initialRecords || PUBLIC_HOUSING_RECORDS)[0]?.id || ''
  );
  const [reviewDecision, setReviewDecision] = useState(VERIFICATION_STATUSES.VERIFIED);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewConflictResolution, setReviewConflictResolution] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [auditEntries, setAuditEntries] = useState([]);

  const tabRefs = useRef([]);

  const announce = useCallback((msg) => {
    setAnnouncement(msg);
  }, []);

  // Browser offline detection
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOffline = () => {
      setLoadState('offline');
      announce('You appear to be offline. Showing bundled reference snapshot.');
    };
    const handleOnline = () => {
      setLoadState((prev) => (prev === 'offline' ? 'ready' : prev));
      announce('Back online.');
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [announce]);

  // Reload isolated draft if actor changes
  useEffect(() => {
    setDraft(loadAllotmentDraftState({ storage: customStorage, actorId }));
  }, [actorId, customStorage]);

  // Uncheck review confirmation whenever summary inputs change
  useEffect(() => {
    setSummaryConfirmed(false);
  }, [draft.selectedRecordId, draft.completedSteps, draft.checkedEvidence, draft.userNotes]);

  const refreshFromEngine = useCallback(() => {
    setRecords(governanceRef.current.listRecords());
    if (isAdmin) {
      try {
        setAuditEntries(governanceRef.current.getAuditLog(actor));
      } catch {
        setAuditEntries([]);
      }
    }
  }, [actor, isAdmin]);

  const handleRetry = () => {
    setLoadState('loading');
    announce('Retrying load of public housing reference records.');
    try {
      refreshFromEngine();
      setLoadState('ready');
      announce('Reference records loaded.');
    } catch {
      setLoadState('error');
      announce('Unable to reload records.');
    }
  };

  const filteredRecords = useMemo(
    () =>
      filterPublicHousingRecords(records, {
        tier: tierFilter,
        status: statusFilter,
        category: categoryFilter,
        contentKind: contentKindFilter,
        query,
        referenceDate,
      }),
    [records, tierFilter, statusFilter, categoryFilter, contentKindFilter, query, referenceDate]
  );

  const groupedByTier = useMemo(
    () => groupRecordsByJurisdiction(filteredRecords),
    [filteredRecords]
  );

  const selectedRecord = useMemo(
    () => records.find((r) => r.id === draft.selectedRecordId) || filteredRecords[0] || null,
    [records, draft.selectedRecordId, filteredRecords]
  );

  const progress = useMemo(
    () =>
      evaluateJourneyProgress({
        completedSteps: draft.completedSteps,
        checkedEvidence: draft.checkedEvidence,
        userNotes: draft.userNotes,
      }),
    [draft.completedSteps, draft.checkedEvidence, draft.userNotes]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        selectedRecord,
        completedSteps: draft.completedSteps,
        checkedEvidence: draft.checkedEvidence,
        userNotes: draft.userNotes,
        referenceDate,
      }),
    [selectedRecord, draft.completedSteps, draft.checkedEvidence, draft.userNotes, referenceDate]
  );

  const noteSensitivity = useMemo(
    () => detectSensitiveData(`${noteText} ${noteRefSuffix}`),
    [noteText, noteRefSuffix]
  );

  const resetFilters = () => {
    setTierFilter('all');
    setStatusFilter('all');
    setCategoryFilter('all');
    setContentKindFilter('all');
    setQuery('');
    announce('All filters reset.');
  };

  const persistIfConsented = (nextDraft) => {
    setDraft(nextDraft);
    if (nextDraft.consentGranted) {
      const res = saveAllotmentDraftState(nextDraft, { storage: customStorage, actorId });
      if (res.ok) {
        setDraftStatusMsg('Draft saved locally on this device (no official submission made).');
      } else {
        setDraftStatusMsg(`Draft not saved (${res.reason}).`);
      }
    }
  };

  const handleToggleConsent = (checked) => {
    if (!checked) {
      clearAllotmentDraftState({ storage: customStorage, actorId });
      const next = { ...draft, consentGranted: false, updatedAt: '' };
      setDraft(next);
      setDraftStatusMsg('Local storage consent withdrawn and saved draft cleared.');
      announce('Saved local draft cleared.');
      return;
    }
    const next = { ...draft, consentGranted: true, updatedAt: new Date().toISOString() };
    const res = saveAllotmentDraftState(next, { storage: customStorage, actorId });
    setDraft(next);
    setDraftStatusMsg(
      res.ok
        ? 'Local draft saving enabled. Only non-sensitive notes and checklist ticks are stored.'
        : `Could not enable local draft saving (${res.reason}).`
    );
  };

  const handleSelectRecordForJourney = (recordId) => {
    const next = { ...draft, selectedRecordId: recordId };
    persistIfConsented(next);
    setActiveTab('journey');
    announce('Selected reference record for your guided checklist.');
  };

  const handleToggleStep = (stepId) => {
    const exists = draft.completedSteps.includes(stepId);
    const completedSteps = exists
      ? draft.completedSteps.filter((id) => id !== stepId)
      : [...draft.completedSteps, stepId];
    persistIfConsented({ ...draft, completedSteps });
  };

  const handleToggleEvidence = (itemId) => {
    const exists = draft.checkedEvidence.includes(itemId);
    const checkedEvidence = exists
      ? draft.checkedEvidence.filter((id) => id !== itemId)
      : [...draft.checkedEvidence, itemId];
    persistIfConsented({ ...draft, checkedEvidence });
  };

  const handleAddNote = (e) => {
    e.preventDefault();
    setNoteError('');
    const result = createUserNote({
      text: noteText,
      referenceSuffix: noteRefSuffix,
      stepId: noteStepId,
    });
    if (!result.ok) {
      setNoteError(
        result.reason === 'SENSITIVE_DATA_BLOCKED'
          ? `Blocked to protect your privacy: remove ${result.findings.join(', ')}.`
          : result.reason === 'SUFFIX_TOO_LONG'
            ? result.findings[0]
            : 'Enter a short factual note before adding.'
      );
      return;
    }
    const next = {
      ...draft,
      userNotes: [...draft.userNotes, result.note],
    };
    persistIfConsented(next);
    setNoteText('');
    setNoteRefSuffix('');
    announce('Personal note added. Remember, this is not an official status.');
  };

  const handleRemoveNote = (noteId) => {
    persistIfConsented({
      ...draft,
      userNotes: draft.userNotes.filter((n) => n.id !== noteId),
    });
  };

  const handleClearDraft = () => {
    clearAllotmentDraftState({ storage: customStorage, actorId });
    setDraft({
      ...draft,
      completedSteps: [],
      checkedEvidence: [],
      userNotes: [],
      updatedAt: '',
    });
    setDraftStatusMsg('All checklist ticks and personal notes cleared.');
    announce('Draft cleared.');
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    else return;
    e.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleCopySummary = async () => {
    if (!summaryConfirmed) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableSummary);
      }
      announce('Summary copied to clipboard.');
    } catch {
      announce('Clipboard copy unavailable; you can select and copy the summary text directly.');
    }
  };

  const handlePrintSummary = () => {
    if (!summaryConfirmed) return;
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleSubmitProposal = (e) => {
    e.preventDefault();
    const candidate = {
      noticeCode: proposal.noticeCode,
      title: proposal.title,
      plainTitle: proposal.title,
      issuingAuthority: proposal.issuingAuthority,
      jurisdiction: {
        level: proposal.level,
        region: proposal.region,
        district: proposal.district,
        localBody: proposal.localBody,
      },
      category: proposal.category,
      contentKind: CONTENT_KINDS.OFFICIAL_SOURCE,
      sourceUrl: proposal.sourceUrl,
      publicationDate: proposal.publicationDate,
      effectiveDate: proposal.effectiveDate,
      lastVerifiedAt: referenceDate,
      reviewIntervalDays: 60,
      verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
      summary: proposal.summary,
      plainSummary: proposal.summary,
    };

    const validation = validatePublicHousingRecord(candidate);
    if (!validation.valid) {
      setProposalFeedback({
        kind: 'error',
        title: 'Validation errors — record not submitted',
        items: validation.errors,
      });
      return;
    }

    const dup = detectDuplicateRecords(candidate, records);
    if (dup.isDuplicate) {
      setProposalFeedback({
        kind: 'warning',
        title: 'Possible duplicate record detected',
        items: dup.matches.map((m) => `${m.noticeCode || m.existingId}: ${m.reasons.join(', ')}`),
      });
      return;
    }

    const result = governanceRef.current.proposeRecord(candidate, actor);
    if (!result.ok) {
      setProposalFeedback({
        kind: 'error',
        title: 'Submission rejected',
        items: result.errors || [result.reason],
      });
      return;
    }

    refreshFromEngine();
    setProposal(EMPTY_PROPOSAL);
    setProposalFeedback({
      kind: 'success',
      title: 'Record queued as Unverified for reviewer check',
      items: [
        `Added "${result.record.title}" with status "${result.record.verificationStatus}".`,
        ...(result.warnings || []),
      ],
    });
    announce('Proposal submitted for review as unverified.');
  };

  const handleReviewAction = (e) => {
    e.preventDefault();
    setReviewFeedback('');
    try {
      const res = governanceRef.current.reviewRecord(actor, {
        recordId: reviewRecordId,
        decision: reviewDecision,
        note: reviewNote,
        conflictNote: reviewConflictResolution,
      });
      if (!res.ok) {
        setReviewFeedback(res.message || `Blocked: ${res.reason}`);
        return;
      }
      refreshFromEngine();
      setReviewNote('');
      setReviewConflictResolution('');
      setReviewFeedback(`Updated record status to ${res.record.verificationStatus} and recorded audit entry.`);
      announce(`Record updated to ${res.record.verificationStatus}.`);
    } catch (err) {
      setReviewFeedback(err.message || 'Permission denied.');
    }
  };

  const requiredEvidence = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'required');
  const optionalEvidence = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'optional');

  return (
    <div className={`chs-pha-page${draft.compactMode ? ' chs-pha-compact' : ''}`}>
      <a href="#pha-main" className="chs-pha-skip-link">
        Skip to main content
      </a>

      <div className="chs-pha-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="chs-pha-header">
        <p className="chs-pha-eyebrow">Housing &amp; Allotment Reference • Independent Civic Guide</p>
        <h1 className="chs-pha-title">
          Public Housing Allotment Draw Result &amp; Waitlist Correction Explorer
        </h1>
        <p className="chs-pha-subtitle">
          {draft.plainLanguage
            ? 'Find out which housing office runs your draw, check if a notice is up to date, keep track of your own notes safely, and prepare what you need before contacting the official office.'
            : 'Organize official public housing draw notices, waitlist updates, amendment histories, correction windows, and authority-specific grievance procedures across clearly separated jurisdiction tiers.'}
        </p>
      </header>

      <div className="chs-pha-banner chs-pha-banner-warning" role="note">
        <strong>Independent Platform Notice:</strong> {INDEPENDENT_DISCLAIMER}
        <br />
        <span>{NO_LIVE_DATA_NOTICE}</span>
      </div>

      {loadState === 'offline' && (
        <div className="chs-pha-banner chs-pha-banner-info" role="alert">
          <strong>Offline mode:</strong> Showing bundled reference snapshot only. Official links require connectivity.{' '}
          <button type="button" className="chs-pha-btn" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      {loadState === 'error' && (
        <div className="chs-pha-banner chs-pha-banner-danger" role="alert">
          <strong>Unable to load latest records.</strong> Please try again.{' '}
          <button type="button" className="chs-pha-btn" onClick={handleRetry}>
            Retry
          </button>
        </div>
      )}

      <div className="chs-pha-toolbar chs-pha-no-print" aria-label="Display preferences">
        <div className="chs-pha-toolbar-group">
          <label className="chs-pha-toggle">
            <input
              type="checkbox"
              checked={draft.plainLanguage}
              onChange={(e) => persistIfConsented({ ...draft, plainLanguage: e.target.checked })}
            />
            <span>Plain-language mode</span>
          </label>
          <label className="chs-pha-toggle">
            <input
              type="checkbox"
              checked={draft.compactMode}
              onChange={(e) => persistIfConsented({ ...draft, compactMode: e.target.checked })}
            />
            <span>Low-bandwidth compact view</span>
          </label>
        </div>
        <div className="chs-pha-toolbar-group">
          <Link to="/services" className="chs-pha-btn">
            Back to Services
          </Link>
          <Link to="/cooperative-housing" className="chs-pha-btn">
            Cooperative Housing (Separate)
          </Link>
        </div>
      </div>

      <main id="pha-main">
        <div
          role="tablist"
          aria-label="Public housing explorer sections"
          className="chs-pha-tablist"
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`pha-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`pha-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="chs-pha-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Loading State */}
        {loadState === 'loading' && (
          <div className="chs-pha-panel" role="status" aria-busy="true">
            <p>Loading public housing reference records…</p>
          </div>
        )}

        {/* TAB 1: Official Notices & Rules */}
        {loadState !== 'loading' && activeTab === 'notices' && (
          <section
            id="pha-panel-notices"
            role="tabpanel"
            aria-labelledby="pha-tab-notices"
          >
            <div className="chs-pha-filters" aria-label="Filter notices and rules">
              <div className="chs-pha-field">
                <label htmlFor="pha-search">Search authority, notice code, or region</label>
                <input
                  id="pha-search"
                  type="search"
                  className="chs-pha-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. MHADA, Karnataka, objection"
                />
              </div>
              <div className="chs-pha-field">
                <label htmlFor="pha-tier-filter">Jurisdiction tier</label>
                <select
                  id="pha-tier-filter"
                  className="chs-pha-select"
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value)}
                >
                  <option value="all">All tiers (separated below)</option>
                  {JURISDICTION_TIERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="chs-pha-field">
                <label htmlFor="pha-status-filter">Verification / freshness</label>
                <select
                  id="pha-status-filter"
                  className="chs-pha-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.entries(STATUS_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="chs-pha-field">
                <label htmlFor="pha-category-filter">Topic</label>
                <select
                  id="pha-category-filter"
                  className="chs-pha-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All topics</option>
                  {RECORD_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="chs-pha-field">
                <label htmlFor="pha-kind-filter">Source vs guidance</label>
                <select
                  id="pha-kind-filter"
                  className="chs-pha-select"
                  value={contentKindFilter}
                  onChange={(e) => setContentKindFilter(e.target.value)}
                >
                  <option value="all">Official sources &amp; general guidance</option>
                  <option value={CONTENT_KINDS.OFFICIAL_SOURCE}>Official source references only</option>
                  <option value={CONTENT_KINDS.GENERAL_GUIDANCE}>General guidance only</option>
                </select>
              </div>
              <div className="chs-pha-field" style={{ justifyContent: 'flex-end' }}>
                <button type="button" className="chs-pha-btn" onClick={resetFilters}>
                  Reset filters
                </button>
              </div>
            </div>

            {loadState === 'empty' || groupedByTier.length === 0 ? (
              <div className="chs-pha-empty" role="status">
                <h2>No matching housing allotment records</h2>
                <p>Try broadening your search or resetting the jurisdiction and status filters.</p>
                <button type="button" className="chs-pha-btn chs-pha-btn-primary" onClick={resetFilters}>
                  Reset all filters
                </button>
              </div>
            ) : (
              groupedByTier.map(({ tier, records: tierRecords }) => (
                <section key={tier.id} className="chs-pha-tier-section" aria-labelledby={`tier-${tier.id}`}>
                  <h2 id={`tier-${tier.id}`} className="chs-pha-tier-heading">
                    <span>{tier.label}</span>
                    <span className="chs-pha-badge chs-pha-badge-tier">{tierRecords.length} record{tierRecords.length === 1 ? '' : 's'}</span>
                  </h2>
                  <p className="chs-pha-tier-desc">{tier.description}</p>

                  <div className="chs-pha-grid">
                    {tierRecords.map((record) => {
                      const freshness = record.freshness || evaluateRecordFreshness(record, referenceDate);
                      const validUrl = safeHttpUrl(record.sourceUrl);
                      const isGuidance = record.contentKind === CONTENT_KINDS.GENERAL_GUIDANCE;

                      return (
                        <article key={record.id} className="chs-pha-card">
                          <div className="chs-pha-badge-row">
                            <span className="chs-pha-badge chs-pha-badge-tier">{tier.shortLabel}</span>
                            <span className={`chs-pha-badge chs-pha-badge-${freshness.effectiveStatus}`}>
                              {STATUS_LABELS[freshness.effectiveStatus] || freshness.effectiveStatus}
                            </span>
                            {isGuidance && (
                              <span className="chs-pha-badge chs-pha-badge-guidance">
                                General Guidance (Non-binding)
                              </span>
                            )}
                          </div>

                          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>
                            {draft.plainLanguage ? record.plainTitle || record.title : record.title}
                          </h3>
                          <p style={{ margin: 0, fontSize: '0.88rem' }}>
                            {draft.plainLanguage ? record.plainSummary || record.summary : record.summary}
                          </p>

                          <dl className="chs-pha-meta-grid">
                            <div>
                              <dt>Issuing Authority</dt>
                              <dd>{record.issuingAuthority}</dd>
                            </div>
                            <div>
                              <dt>Jurisdiction</dt>
                              <dd>
                                {record.jurisdiction?.region}
                                {record.jurisdiction?.district ? ` • ${record.jurisdiction.district}` : ''}
                                {record.jurisdiction?.localBody ? ` • ${record.jurisdiction.localBody}` : ''}
                              </dd>
                            </div>
                            <div>
                              <dt>Notice Code</dt>
                              <dd>{record.noticeCode || 'Not assigned'}</dd>
                            </div>
                            <div>
                              <dt>Published / Effective</dt>
                              <dd>
                                {record.publicationDate || 'Missing'} / {record.effectiveDate || 'Missing'}
                              </dd>
                            </div>
                            <div>
                              <dt>Last Verified</dt>
                              <dd>{record.lastVerifiedAt || 'Missing'}</dd>
                            </div>
                            <div>
                              <dt>Official Source</dt>
                              <dd>
                                {validUrl ? (
                                  <a href={validUrl} target="_blank" rel="noopener noreferrer">
                                    Open official site
                                  </a>
                                ) : (
                                  <span>Missing official URL</span>
                                )}
                              </dd>
                            </div>
                          </dl>

                          {freshness.reviewRequired && (
                            <div className="chs-pha-banner chs-pha-banner-warning" style={{ marginBottom: 0 }}>
                              <strong>Review flag:</strong> {freshness.reason}
                            </div>
                          )}

                          {record.nextStepGuidance && (
                            <p style={{ margin: 0, fontSize: '0.87rem' }}>
                              <strong>Official next step:</strong> {record.nextStepGuidance}
                            </p>
                          )}

                          <div className="chs-pha-row">
                            <button
                              type="button"
                              className="chs-pha-btn chs-pha-btn-primary"
                              onClick={() => handleSelectRecordForJourney(record.id)}
                            >
                              Use for My Checklist
                            </button>
                          </div>

                          <details className="chs-pha-details">
                            <summary>Version history, amendments &amp; notes ({(record.versionHistory || []).length})</summary>
                            <p><strong>Correction window:</strong> {record.correctionWindowNote || 'Not specified'}</p>
                            <p><strong>Grievance channel:</strong> {record.grievanceChannelNote || 'Check official portal'}</p>
                            {(record.versionHistory || []).length > 0 && (
                              <ul>
                                {record.versionHistory.map((v, i) => (
                                  <li key={`${record.id}-v-${i}`}>
                                    <strong>{v.version}</strong> ({v.date}) — {v.summary}
                                  </li>
                                ))}
                              </ul>
                            )}
                            {(record.amendments || []).length > 0 && (
                              <>
                                <p><strong>Amendments:</strong></p>
                                <ul>
                                  {record.amendments.map((a) => (
                                    <li key={a.id}>
                                      {a.date} [{a.type}]: {a.summary}
                                    </li>
                                  ))}
                                </ul>
                              </>
                            )}
                            {(record.reviewerNotes || []).length > 0 && (
                              <>
                                <p><strong>Reviewer notes:</strong></p>
                                <ul>
                                  {record.reviewerNotes.map((rn) => (
                                    <li key={rn.id}>
                                      {rn.recordedAt} ({rn.authorRole}): {rn.note}
                                    </li>
                                  ))}
                                </ul>
                              </>
                            )}
                          </details>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))
            )}
          </section>
        )}

        {/* TAB 2: Guided Citizen Journey */}
        {loadState !== 'loading' && activeTab === 'journey' && (
          <section id="pha-panel-journey" role="tabpanel" aria-labelledby="pha-tab-journey">
            <div className="chs-pha-banner chs-pha-banner-info">
              <strong>Privacy reminder:</strong> {PRIVACY_NOTICE}
            </div>

            <div className="chs-pha-panel">
              <div className="chs-pha-row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0 }}>Guided Journey Progress: {progress.overallPercent}%</h2>
                <button type="button" className="chs-pha-btn" onClick={handleClearDraft}>
                  Clear Draft
                </button>
              </div>
              <div
                className="chs-pha-progress-bar"
                role="progressbar"
                aria-valuenow={progress.overallPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Guided citizen journey progress"
              >
                <div className="chs-pha-progress-fill" style={{ width: `${progress.overallPercent}%` }} />
              </div>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
                Steps completed: {progress.completedStepsCount}/{progress.totalSteps} • Required evidence ready:{' '}
                {progress.requiredDone}/{progress.requiredTotal} • Optional evidence ready:{' '}
                {progress.optionalDone}/{progress.optionalTotal}
              </p>

              <div className="chs-pha-field" style={{ maxWidth: '520px', marginBottom: '0.75rem' }}>
                <label htmlFor="pha-selected-record">Reference record attached to your checklist</label>
                <select
                  id="pha-selected-record"
                  className="chs-pha-select"
                  value={draft.selectedRecordId}
                  onChange={(e) => persistIfConsented({ ...draft, selectedRecordId: e.target.value })}
                >
                  {records.map((r) => (
                    <option key={r.id} value={r.id}>
                      [{r.jurisdiction?.level?.toUpperCase()}] {r.noticeCode || r.id} — {r.plainTitle || r.title}
                    </option>
                  ))}
                </select>
              </div>

              <label className="chs-pha-check-label">
                <input
                  type="checkbox"
                  checked={draft.consentGranted}
                  onChange={(e) => handleToggleConsent(e.target.checked)}
                />
                <span>
                  Save my draft checklist and personal notes locally in this browser (optional). Unchecking deletes saved data immediately.
                </span>
              </label>
              {draftStatusMsg && (
                <p style={{ margin: '0.35rem 0 0', fontSize: '0.85rem' }} role="status">
                  {draftStatusMsg}
                </p>
              )}
            </div>

            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Plain-Language Steps</h2>
              <ul className="chs-pha-checklist">
                {CITIZEN_JOURNEY_STEPS.map((step) => (
                  <li key={step.id} className="chs-pha-checklist-item">
                    <label className="chs-pha-check-label">
                      <input
                        type="checkbox"
                        checked={draft.completedSteps.includes(step.id)}
                        onChange={() => handleToggleStep(step.id)}
                      />
                      <span>
                        <strong>{draft.plainLanguage ? step.plainTitle : `${step.order}. ${step.title}`}</strong>
                        <br />
                        <span style={{ fontSize: '0.88rem' }}>{step.description}</span>
                        <br />
                        <span style={{ fontSize: '0.83rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                          Tip: {step.officialCheckTip}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Evidence Checklist (Required vs Optional)</h2>
              <h3>Required items</h3>
              <ul className="chs-pha-checklist" style={{ marginBottom: '1rem' }}>
                {requiredEvidence.map((item) => (
                  <li key={item.id} className="chs-pha-checklist-item">
                    <label className="chs-pha-check-label">
                      <input
                        type="checkbox"
                        checked={draft.checkedEvidence.includes(item.id)}
                        onChange={() => handleToggleEvidence(item.id)}
                      />
                      <span>
                        <strong>{draft.plainLanguage ? item.plainLabel : item.label}</strong>
                        <br />
                        <span style={{ fontSize: '0.86rem' }}>{item.detail}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>

              <h3>Optional helpful items</h3>
              <ul className="chs-pha-checklist">
                {optionalEvidence.map((item) => (
                  <li key={item.id} className="chs-pha-checklist-item">
                    <label className="chs-pha-check-label">
                      <input
                        type="checkbox"
                        checked={draft.checkedEvidence.includes(item.id)}
                        onChange={() => handleToggleEvidence(item.id)}
                      />
                      <span>
                        <strong>{draft.plainLanguage ? item.plainLabel : item.label}</strong>
                        <br />
                        <span style={{ fontSize: '0.86rem' }}>{item.detail}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="chs-pha-panel">
              <div className="chs-pha-badge-row" style={{ marginBottom: '0.5rem' }}>
                <span className="chs-pha-badge chs-pha-badge-user-note">{USER_NOTE_BADGE_LABEL}</span>
              </div>
              <h2 style={{ marginTop: 0 }}>Your Personal Notes (Never Official Status)</h2>
              <form onSubmit={handleAddNote}>
                <div className="chs-pha-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="pha-note-step">Related step</label>
                  <select
                    id="pha-note-step"
                    className="chs-pha-select"
                    value={noteStepId}
                    onChange={(e) => setNoteStepId(e.target.value)}
                  >
                    {CITIZEN_JOURNEY_STEPS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.plainTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-pha-field" style={{ marginBottom: '0.65rem', maxWidth: '280px' }}>
                  <label htmlFor="pha-note-suffix">Masked reference suffix (optional, max 6 chars)</label>
                  <input
                    id="pha-note-suffix"
                    type="text"
                    className="chs-pha-input"
                    value={noteRefSuffix}
                    maxLength={6}
                    onChange={(e) => setNoteRefSuffix(e.target.value)}
                    placeholder="e.g. 4821"
                  />
                </div>
                <div className="chs-pha-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="pha-note-text">Factual personal note (no IDs, OTPs, passwords, or phone numbers)</label>
                  <textarea
                    id="pha-note-text"
                    className="chs-pha-textarea"
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Example: Checked provisional list on portal; noticed category code differs from acknowledgement slip."
                  />
                </div>

                {noteSensitivity.hasSensitiveData && (
                  <div className="chs-pha-banner chs-pha-banner-danger" role="alert">
                    <strong>Privacy block:</strong> Detected {noteSensitivity.findings.join(', ')}. Please remove sensitive details before adding.
                  </div>
                )}

                {noteError && (
                  <div className="chs-pha-banner chs-pha-banner-danger" role="alert">
                    {noteError}
                  </div>
                )}

                <button type="submit" className="chs-pha-btn chs-pha-btn-primary">
                  Add Personal Note
                </button>
              </form>

              <div style={{ marginTop: '1rem' }}>
                {draft.userNotes.length === 0 ? (
                  <p style={{ fontSize: '0.9rem' }}>No personal notes added yet.</p>
                ) : (
                  draft.userNotes.map((note) => (
                    <div key={note.id} className="chs-pha-note-card">
                      <div className="chs-pha-badge-row" style={{ marginBottom: '0.35rem' }}>
                        <span className="chs-pha-badge chs-pha-badge-user-note">{USER_NOTE_BADGE_LABEL}</span>
                        {note.referenceSuffix && (
                          <span className="chs-pha-badge chs-pha-badge-tier">Ref suffix: {note.referenceSuffix}</span>
                        )}
                      </div>
                      <p style={{ margin: '0 0 0.45rem' }}>{note.text}</p>
                      <button
                        type="button"
                        className="chs-pha-btn chs-pha-btn-danger"
                        onClick={() => handleRemoveNote(note.id)}
                      >
                        Remove note
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: Printable Summary */}
        {loadState !== 'loading' && activeTab === 'summary' && (
          <section id="pha-panel-summary" role="tabpanel" aria-labelledby="pha-tab-summary">
            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Printable Preparation Summary</h2>
              <p>
                This summary separates official reference details from your personal notes. Review carefully before printing or copying.
              </p>

              <label className="chs-pha-check-label chs-pha-no-print" style={{ marginBottom: '0.75rem' }}>
                <input
                  type="checkbox"
                  checked={summaryConfirmed}
                  onChange={(e) => setSummaryConfirmed(e.target.checked)}
                />
                <span>
                  I confirm I checked this summary for personal details (no OTPs, passwords, full IDs, or bank numbers) and understand personal notes are NOT official case status.
                </span>
              </label>

              <div className="chs-pha-row chs-pha-no-print" style={{ marginBottom: '1rem' }}>
                <button
                  type="button"
                  className="chs-pha-btn chs-pha-btn-primary"
                  disabled={!summaryConfirmed}
                  onClick={handlePrintSummary}
                >
                  Print Summary
                </button>
                <button
                  type="button"
                  className="chs-pha-btn"
                  disabled={!summaryConfirmed}
                  onClick={handleCopySummary}
                >
                  Copy Summary
                </button>
              </div>

              <pre className="chs-pha-summary-pre" aria-label="Printable citizen preparation summary">
                {printableSummary}
              </pre>
            </div>
          </section>
        )}

        {/* TAB 4: Glossary */}
        {loadState !== 'loading' && activeTab === 'glossary' && (
          <section id="pha-panel-glossary" role="tabpanel" aria-labelledby="pha-tab-glossary">
            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Plain-Language Official Terminology</h2>
              <p>General civic explanations to help decode housing allotment notices. Always verify scheme-specific definitions in the official booklet.</p>
              <div className="chs-pha-grid">
                {GLOSSARY_TERMS.map((item) => (
                  <article key={item.term} className="chs-pha-card">
                    <h3 style={{ margin: 0 }}>{item.term}</h3>
                    <p style={{ margin: 0 }}>{item.plainMeaning}</p>
                    <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary, #cbd5e1)' }}>
                      <strong>Caution:</strong> {item.caution}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: Suggest & Review Records */}
        {loadState !== 'loading' && activeTab === 'governance' && (
          <section id="pha-panel-governance" role="tabpanel" aria-labelledby="pha-tab-governance">
            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Suggest a Public Record or Correction</h2>
              <p>
                New submissions are always validated, checked for duplicates, and marked <strong>Unverified</strong> until reviewed by an authorized reviewer. Do not enter personal data.
              </p>

              <form onSubmit={handleSubmitProposal}>
                <div className="chs-pha-filters" style={{ marginBottom: '0.75rem' }}>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-code">Notice / Reference Code</label>
                    <input
                      id="prop-code"
                      className="chs-pha-input"
                      value={proposal.noticeCode}
                      onChange={(e) => setProposal({ ...proposal, noticeCode: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-title">Record Title</label>
                    <input
                      id="prop-title"
                      className="chs-pha-input"
                      required
                      value={proposal.title}
                      onChange={(e) => setProposal({ ...proposal, title: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-authority">Issuing Authority</label>
                    <input
                      id="prop-authority"
                      className="chs-pha-input"
                      required
                      value={proposal.issuingAuthority}
                      onChange={(e) => setProposal({ ...proposal, issuingAuthority: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-level">Jurisdiction Level</label>
                    <select
                      id="prop-level"
                      className="chs-pha-select"
                      value={proposal.level}
                      onChange={(e) => setProposal({ ...proposal, level: e.target.value })}
                    >
                      {JURISDICTION_TIERS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-region">State / Region</label>
                    <input
                      id="prop-region"
                      className="chs-pha-input"
                      required
                      value={proposal.region}
                      onChange={(e) => setProposal({ ...proposal, region: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-category">Category</label>
                    <select
                      id="prop-category"
                      className="chs-pha-select"
                      value={proposal.category}
                      onChange={(e) => setProposal({ ...proposal, category: e.target.value })}
                    >
                      {RECORD_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-url">Official HTTPS Source URL</label>
                    <input
                      id="prop-url"
                      type="url"
                      className="chs-pha-input"
                      placeholder="https://..."
                      value={proposal.sourceUrl}
                      onChange={(e) => setProposal({ ...proposal, sourceUrl: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-pub-date">Publication Date (YYYY-MM-DD)</label>
                    <input
                      id="prop-pub-date"
                      type="date"
                      className="chs-pha-input"
                      value={proposal.publicationDate}
                      onChange={(e) => setProposal({ ...proposal, publicationDate: e.target.value })}
                    />
                  </div>
                  <div className="chs-pha-field">
                    <label htmlFor="prop-eff-date">Effective Date (YYYY-MM-DD)</label>
                    <input
                      id="prop-eff-date"
                      type="date"
                      className="chs-pha-input"
                      value={proposal.effectiveDate}
                      onChange={(e) => setProposal({ ...proposal, effectiveDate: e.target.value })}
                    />
                  </div>
                </div>
                <div className="chs-pha-field" style={{ marginBottom: '0.75rem' }}>
                  <label htmlFor="prop-summary">Plain-language summary (public facts only)</label>
                  <textarea
                    id="prop-summary"
                    className="chs-pha-textarea"
                    value={proposal.summary}
                    onChange={(e) => setProposal({ ...proposal, summary: e.target.value })}
                  />
                </div>
                <button type="submit" className="chs-pha-btn chs-pha-btn-primary">
                  Validate &amp; Submit for Review
                </button>
              </form>

              {proposalFeedback && (
                <div
                  className={`chs-pha-banner ${
                    proposalFeedback.kind === 'error'
                      ? 'chs-pha-banner-danger'
                      : proposalFeedback.kind === 'warning'
                        ? 'chs-pha-banner-warning'
                        : 'chs-pha-banner-info'
                  }`}
                  style={{ marginTop: '0.85rem' }}
                  role="alert"
                >
                  <strong>{proposalFeedback.title}</strong>
                  <ul style={{ marginBottom: 0 }}>
                    {proposalFeedback.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="chs-pha-panel">
              <h2 style={{ marginTop: 0 }}>Reviewer Moderation &amp; Auditable Change History</h2>
              {!isAdmin ? (
                <p role="note">
                  Reviewer moderation and audit log inspection require an authorized reviewer/admin role. Citizens can submit corrections above without changing verified public records directly.
                </p>
              ) : (
                <>
                  <form onSubmit={handleReviewAction} style={{ marginBottom: '1rem' }}>
                    <div className="chs-pha-filters" style={{ marginBottom: '0.75rem' }}>
                      <div className="chs-pha-field">
                        <label htmlFor="rev-record">Target Record</label>
                        <select
                          id="rev-record"
                          className="chs-pha-select"
                          value={reviewRecordId}
                          onChange={(e) => setReviewRecordId(e.target.value)}
                        >
                          {records.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.noticeCode || r.id} — {r.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="chs-pha-field">
                        <label htmlFor="rev-decision">New Verification Status</label>
                        <select
                          id="rev-decision"
                          className="chs-pha-select"
                          value={reviewDecision}
                          onChange={(e) => setReviewDecision(e.target.value)}
                        >
                          {Object.entries(STATUS_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="chs-pha-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="rev-note">Reviewer Note (required, min 5 chars)</label>
                      <input
                        id="rev-note"
                        className="chs-pha-input"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                      />
                    </div>
                    <div className="chs-pha-field" style={{ marginBottom: '0.65rem' }}>
                      <label htmlFor="rev-conflict">Conflict Note / Resolution (if applicable)</label>
                      <input
                        id="rev-conflict"
                        className="chs-pha-input"
                        value={reviewConflictResolution}
                        onChange={(e) => setReviewConflictResolution(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="chs-pha-btn chs-pha-btn-primary">
                      Record Reviewer Decision
                    </button>
                  </form>

                  {reviewFeedback && (
                    <div className="chs-pha-banner chs-pha-banner-info" role="status">
                      {reviewFeedback}
                    </div>
                  )}

                  <h3>Auditable Change History ({auditEntries.length})</h3>
                  {auditEntries.length === 0 ? (
                    <p>No reviewer changes recorded in this session yet.</p>
                  ) : (
                    <ul>
                      {auditEntries.map((entry) => (
                        <li key={entry.id}>
                          <strong>{entry.action}</strong> on {entry.targetId}: {entry.previousStatus || 'new'} →{' '}
                          {entry.nextStatus} — {entry.note} (hash: <code>{entry.entryHash}</code>)
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
