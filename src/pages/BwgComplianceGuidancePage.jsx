import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  BWG_COPY_EN,
  BWG_GLOSSARY,
  BWG_JOURNEY_STEPS,
  BWG_PLATFORM_DISCLAIMER,
  BWG_PRIVACY_NOTICE,
  GUIDANCE_KINDS,
  INITIAL_BWG_RECORDS,
  JURISDICTION_LEVELS,
  JURISDICTION_TIERS,
  RECORD_TYPES,
  RECORD_TYPE_LABELS,
  VERIFICATION_STATUSES,
} from '../data/bwgComplianceData.js';
import {
  addCitizenChronologyUpdate,
  annotateComplianceRecords,
  canReviewPublicRecords,
  clearBwgState,
  computeJourneyProgress,
  createCitizenNoticeEntry,
  createEmptyBwgState,
  createPublicRecordDraft,
  filterComplianceRecords,
  formatPrintableBwgSummary,
  loadBwgCatalog,
  loadBwgState,
  reviewPublicRecord,
  saveBwgState,
} from '../services/bwgComplianceService.js';
import './BwgComplianceGuidancePage.css';

const FLAG_LABELS = Object.freeze({
  superseded: 'Superseded Version',
  conflicting: 'Conflicting Rule — Review',
  duplicate: 'Possible Duplicate',
  unavailable: 'Unavailable Locally',
  incomplete: 'Incomplete Metadata',
  stale: 'Stale — Re-verify Source',
  'future-dated': 'Future-Dated Verification',
  'not-yet-effective': 'Not Yet Effective',
  unverified: 'Unverified / General Guidance',
});

function tierLabel(level) {
  return JURISDICTION_TIERS.find((t) => t.id === level)?.shortLabel || level;
}

function statusBadgeClass(status) {
  if (status === VERIFICATION_STATUSES.VERIFIED) return 'bwg-badge bwg-badge--verified';
  if (status === VERIFICATION_STATUSES.CONFLICTING || status === VERIFICATION_STATUSES.UNAVAILABLE) {
    return 'bwg-badge bwg-badge--danger';
  }
  return 'bwg-badge bwg-badge--warn';
}

function statusLabel(status) {
  const map = {
    [VERIFICATION_STATUSES.VERIFIED]: 'Verified Official Source',
    [VERIFICATION_STATUSES.UNVERIFIED]: 'Unverified',
    [VERIFICATION_STATUSES.UNAVAILABLE]: 'Unavailable',
    [VERIFICATION_STATUSES.INCOMPLETE]: 'Incomplete',
    [VERIFICATION_STATUSES.STALE]: 'Stale',
    [VERIFICATION_STATUSES.SUPERSEDED]: 'Superseded',
    [VERIFICATION_STATUSES.CONFLICTING]: 'Conflicting',
  };
  return map[status] || status;
}

function flagBadgeClass(flag) {
  if (flag === 'conflicting' || flag === 'unavailable' || flag === 'future-dated') {
    return 'bwg-badge bwg-badge--danger';
  }
  return 'bwg-badge bwg-badge--warn';
}

export default function BwgComplianceGuidancePage({
  initialRecords = INITIAL_BWG_RECORDS,
  copy = BWG_COPY_EN,
  storage,
  todayIso,
  isOnline: isOnlineProp,
  fetcher,
  initialLoading = false,
  onPrint,
  actor,
} = {}) {
  const effectiveToday = todayIso || new Date().toISOString().slice(0, 10);
  const initialOnline =
    typeof isOnlineProp === 'boolean'
      ? isOnlineProp
      : typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
        ? navigator.onLine
        : true;

  const [online, setOnline] = useState(initialOnline);
  const [loading, setLoading] = useState(Boolean(initialLoading));
  const [loadError, setLoadError] = useState('');
  const [catalogNote, setCatalogNote] = useState('');
  const [records, setRecords] = useState(() => (initialLoading ? [] : initialRecords));

  const [activeTier, setActiveTier] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const savedInit = useMemo(() => loadBwgState(storage), [storage]);
  const [checkedEvidence, setCheckedEvidence] = useState(() => savedInit.state.checkedEvidence || {});
  const [trackedNotices, setTrackedNotices] = useState(() => savedInit.state.trackedNotices || []);
  const [noticeForm, setNoticeForm] = useState(() => savedInit.state.draftForm || createEmptyBwgState().draftForm);
  const [noticeErrors, setNoticeErrors] = useState([]);
  const [chronologyDrafts, setChronologyDrafts] = useState({});
  const [chronologyErrors, setChronologyErrors] = useState({});

  const [statusMessage, setStatusMessage] = useState(() =>
    savedInit.error
      ? savedInit.error
      : savedInit.state.savedAt
        ? `Recovered saved local draft from ${savedInit.state.savedAt.slice(0, 10)}.`
        : ''
  );
  const [printablePreview, setPrintablePreview] = useState('');

  // Reviewer controls (permission-gated in both UI and service layer)
  const isReviewer = canReviewPublicRecords(actor);
  const [reviewerErrors, setReviewerErrors] = useState([]);
  const [reviewDraft, setReviewDraft] = useState({
    recordId: initialRecords[0]?.id || '',
    status: VERIFICATION_STATUSES.VERIFIED,
    lastVerifiedAt: effectiveToday,
    reviewerNote: '',
  });
  const [newRecordDraft, setNewRecordDraft] = useState({
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: JURISDICTION_LEVELS.MUNICIPAL,
    jurisdictionLabel: '',
    recordType: RECORD_TYPES.OBLIGATION,
    sourceUrl: '',
    sourceName: '',
    publicationDate: effectiveToday,
    effectiveDate: effectiveToday,
    lastVerifiedAt: effectiveToday,
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    plainSummary: '',
    reviewerNote: '',
  });

  const tabRefs = useRef([]);
  const tierTabItems = useMemo(
    () => [
      { id: 'all', label: copy.tabAll },
      ...JURISDICTION_TIERS.map((t) => ({ id: t.id, label: t.shortLabel })),
    ],
    [copy.tabAll]
  );

  useEffect(() => {
    if (typeof isOnlineProp === 'boolean') {
      setOnline(isOnlineProp);
    }
  }, [isOnlineProp]);

  const runCatalogLoad = async (overrideOnline = online) => {
    setLoading(true);
    setLoadError('');
    setCatalogNote('');
    const res = await loadBwgCatalog({
      seedRecords: initialRecords,
      isOnline: overrideOnline,
      fetcher,
    });
    setLoading(false);
    if (!res.ok) {
      setRecords([]);
      setLoadError(res.error || copy.errorTitle);
      return;
    }
    setRecords(res.records);
    if (res.offline) {
      setCatalogNote(res.note || copy.offlineBanner);
    }
  };

  useEffect(() => {
    if (initialLoading || typeof fetcher === 'function') {
      runCatalogLoad(online);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const annotated = useMemo(
    () => annotateComplianceRecords(records, effectiveToday),
    [records, effectiveToday]
  );

  const visibleRecords = useMemo(
    () =>
      filterComplianceRecords(annotated.records, {
        jurisdiction: activeTier,
        query: searchQuery,
        flaggedOnly,
      }),
    [annotated.records, activeTier, searchQuery, flaggedOnly]
  );

  const progress = useMemo(
    () => computeJourneyProgress(checkedEvidence, BWG_JOURNEY_STEPS),
    [checkedEvidence]
  );

  const handleTabKeyDown = (event, idx) => {
    const count = tierTabItems.length;
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % count;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + count) % count;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = count - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      const target = tierTabItems[nextIdx];
      setActiveTier(target.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleToggleEvidence = (evidenceId) => {
    setCheckedEvidence((prev) => ({
      ...prev,
      [evidenceId]: !prev[evidenceId],
    }));
  };

  const handleAddNotice = (event) => {
    event.preventDefault();
    setNoticeErrors([]);
    const result = createCitizenNoticeEntry(noticeForm, trackedNotices, { todayIso: effectiveToday });
    if (!result.ok) {
      setNoticeErrors(result.errors);
      return;
    }
    setTrackedNotices((prev) => [result.entry, ...prev]);
    setNoticeForm(createEmptyBwgState().draftForm);
    setStatusMessage(`Added local notice note "${result.entry.noticeRef}". Remember: this is a user-entered note, not official case status.`);
  };

  const handleAddChronology = (noticeId) => {
    const text = chronologyDrafts[noticeId] || '';
    const target = trackedNotices.find((n) => n.id === noticeId);
    const result = addCitizenChronologyUpdate(target, { text, kind: 'evidence_update' }, { todayIso: effectiveToday });
    if (!result.ok) {
      setChronologyErrors((prev) => ({ ...prev, [noticeId]: result.errors }));
      return;
    }
    setChronologyErrors((prev) => ({ ...prev, [noticeId]: [] }));
    setTrackedNotices((prev) => prev.map((n) => (n.id === noticeId ? result.notice : n)));
    setChronologyDrafts((prev) => ({ ...prev, [noticeId]: '' }));
    setStatusMessage('Appended user-entered chronology update (local only).');
  };

  const handleSaveDraft = () => {
    const res = saveBwgState(
      { checkedEvidence, trackedNotices, draftForm: noticeForm },
      storage,
      new Date(`${effectiveToday}T00:00:00Z`).toISOString()
    );
    setStatusMessage(
      res.ok
        ? `Saved draft locally in this browser (${effectiveToday}). Nothing was sent to any server.`
        : res.error
    );
  };

  const handleRecoverDraft = () => {
    const res = loadBwgState(storage);
    if (!res.ok) {
      setStatusMessage(res.error || 'Could not recover saved draft.');
      return;
    }
    setCheckedEvidence(res.state.checkedEvidence || {});
    setTrackedNotices(res.state.trackedNotices || []);
    setNoticeForm(res.state.draftForm || createEmptyBwgState().draftForm);
    setStatusMessage(
      res.state.savedAt
        ? `Recovered saved draft from ${res.state.savedAt.slice(0, 10)}.`
        : 'No saved draft was found in this browser.'
    );
  };

  const handleClearSaved = () => {
    const res = clearBwgState(storage);
    setCheckedEvidence({});
    setTrackedNotices([]);
    setNoticeForm(createEmptyBwgState().draftForm);
    setPrintablePreview('');
    setStatusMessage(res.ok ? 'Cleared saved draft and local notice notes.' : res.error);
  };

  const buildSummary = () =>
    formatPrintableBwgSummary({
      annotatedRecords: annotated.records,
      checkedEvidence,
      trackedNotices,
      generatedOn: effectiveToday,
    });

  const handlePrintSummary = () => {
    const text = buildSummary();
    setPrintablePreview(text);
    try {
      if (typeof onPrint === 'function') {
        onPrint(text);
      } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print();
      } else {
        setStatusMessage('Print dialog unavailable — printable summary preview shown below.');
      }
    } catch {
      setStatusMessage('Print dialog could not open — copy the printable summary preview below.');
    }
  };

  const handleCopySummary = async () => {
    const text = buildSummary();
    setPrintablePreview(text);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Copied plain-text summary to clipboard.');
      } else {
        setStatusMessage('Clipboard unavailable — summary preview is shown below for manual copying.');
      }
    } catch {
      setStatusMessage('Clipboard copy failed — summary preview is shown below for manual copying.');
    }
  };

  const handleReviewerUpdate = (event) => {
    event.preventDefault();
    setReviewerErrors([]);
    try {
      const res = reviewPublicRecord(records, reviewDraft.recordId, {
        status: reviewDraft.status,
        lastVerifiedAt: reviewDraft.lastVerifiedAt,
        reviewerNote: reviewDraft.reviewerNote,
        now: `${effectiveToday}T00:00:00Z`,
        actor,
      });
      if (!res.ok) {
        setReviewerErrors(res.errors);
        return;
      }
      setRecords(res.records);
      setReviewDraft((prev) => ({ ...prev, reviewerNote: '' }));
      setStatusMessage(`Reviewer decision logged for "${res.record.id}". Change history updated.`);
    } catch (err) {
      setReviewerErrors([err?.message || 'Permission denied.']);
    }
  };

  const handleReviewerAddRecord = (event) => {
    event.preventDefault();
    setReviewerErrors([]);
    try {
      const res = createPublicRecordDraft(records, newRecordDraft, {
        now: `${effectiveToday}T00:00:00Z`,
        actor,
      });
      if (!res.ok) {
        setReviewerErrors(res.errors);
        return;
      }
      setRecords(res.records);
      setNewRecordDraft((prev) => ({ ...prev, title: '', sourceUrl: '', plainSummary: '', reviewerNote: '' }));
      setStatusMessage(`Added public record draft "${res.record.title}".`);
    } catch (err) {
      setReviewerErrors([err?.message || 'Permission denied.']);
    }
  };

  return (
    <main className="bwg-page" aria-labelledby="bwg-page-heading">
      <div className="bwg-container">
        <header className="bwg-header">
          <h1 id="bwg-page-heading">{copy.pageTitle}</h1>
          <p className="bwg-subtitle">{copy.pageSubtitle}</p>
        </header>

        <section className="bwg-banner bwg-banner--disclaimer" aria-label="Independent civic-information disclaimer">
          <h2 className="bwg-banner-title">
            <ShieldAlert size={18} aria-hidden="true" />
            {BWG_PLATFORM_DISCLAIMER.title}
          </h2>
          <p style={{ margin: 0 }}>{BWG_PLATFORM_DISCLAIMER.body}</p>
        </section>

        <section className="bwg-banner bwg-banner--privacy" aria-label="Privacy and data minimization notice">
          <h2 className="bwg-banner-title">
            <ShieldCheck size={18} aria-hidden="true" />
            {BWG_PRIVACY_NOTICE.title}
          </h2>
          <p style={{ margin: 0 }}>{BWG_PRIVACY_NOTICE.body}</p>
        </section>

        <nav className="bwg-crosslinks bwg-no-print" aria-label="Related waste guidance pages">
          <Link to="/solid-waste-workspace" className="bwg-crosslink">
            Solid Waste &amp; NGT Audit Workspace
          </Link>
          <Link to="/bulk-waste-pickup" className="bwg-crosslink">
            Household Bulky Item Pickup Guide
          </Link>
          <Link to="/waste-collection" className="bwg-crosslink">
            Waste Collection Disruption Notices
          </Link>
        </nav>

        {!online && (
          <div className="bwg-banner bwg-banner--offline" role="status" aria-live="polite">
            <p className="bwg-banner-title">
              <WifiOff size={18} aria-hidden="true" />
              Offline Mode
            </p>
            <p style={{ margin: 0 }}>{catalogNote || copy.offlineBanner}</p>
          </div>
        )}

        {statusMessage && (
          <div className="bwg-status-msg" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {/* Section 1: Jurisdiction-separated Rule & Source-Provenance Directory */}
        <section className="bwg-card" aria-labelledby="bwg-rules-heading">
          <h2 id="bwg-rules-heading">
            <BookOpen size={20} aria-hidden="true" />
            Published Rules, Source Provenance &amp; Freshness
          </h2>
          <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
            National, State/UT, District, Municipal, and Agency-specific records are kept separate so central baselines are never mistaken for local rules, fees, or deadlines.
          </p>

          <div
            className="bwg-tablist bwg-no-print"
            role="tablist"
            aria-label="Filter compliance records by jurisdiction tier"
          >
            {tierTabItems.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => { tabRefs.current[idx] = el; }}
                type="button"
                role="tab"
                id={`bwg-tab-${tab.id}`}
                aria-selected={activeTier === tab.id}
                aria-controls="bwg-records-panel"
                tabIndex={activeTier === tab.id ? 0 : -1}
                className="bwg-tab"
                onClick={() => setActiveTier(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="bwg-controls-row bwg-no-print">
            <div className="bwg-field">
              <label htmlFor="bwg-search">Search rules, authorities, or terms</label>
              <input
                id="bwg-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. CPCB, show-cause, composting, municipal"
              />
            </div>
            <label className="bwg-checkbox-label" style={{ paddingBottom: '0.45rem' }}>
              <input
                type="checkbox"
                checked={flaggedOnly}
                onChange={(e) => setFlaggedOnly(e.target.checked)}
              />
              Show flagged / review items only
            </label>
            <button
              type="button"
              className="bwg-btn"
              onClick={() => runCatalogLoad(online)}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {copy.retryButton}
            </button>
          </div>

          {annotated.conflicts.length > 0 && (
            <div className="bwg-banner bwg-banner--conflict" role="alert">
              <p className="bwg-banner-title">
                <AlertTriangle size={17} aria-hidden="true" />
                Conflicting Records Flagged ({annotated.conflicts.length})
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                {annotated.conflicts.map((conflict) => (
                  <li key={conflict.ids.join('|')}>
                    <strong>{conflict.jurisdictionLabel}</strong> ({conflict.topicKey}): {conflict.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {annotated.duplicates.length > 0 && (
            <div className="bwg-banner bwg-banner--conflict" role="status">
              <p className="bwg-banner-title">
                <AlertTriangle size={17} aria-hidden="true" />
                Possible Duplicate Records ({annotated.duplicates.length})
              </p>
              <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                {annotated.duplicates.map((dup) => (
                  <li key={dup.ids.join('|')}>
                    Records {dup.ids.join(' & ')}: {dup.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div
            id="bwg-records-panel"
            role="tabpanel"
            aria-labelledby={`bwg-tab-${activeTier}`}
          >
            {loading ? (
              <p role="status" aria-live="polite">{copy.loadingText}</p>
            ) : loadError ? (
              <div className="bwg-banner bwg-banner--error" role="alert">
                <p className="bwg-banner-title">{copy.errorTitle}</p>
                <p style={{ margin: '0 0 0.6rem' }}>{loadError}</p>
                <button type="button" className="bwg-btn" onClick={() => runCatalogLoad(online)}>
                  <RefreshCw size={15} aria-hidden="true" />
                  {copy.retryButton}
                </button>
              </div>
            ) : visibleRecords.length === 0 ? (
              <div className="bwg-record" role="status">
                <h3 style={{ margin: '0 0 0.35rem' }}>{copy.emptyRecordsTitle}</h3>
                <p style={{ margin: 0 }}>{copy.emptyRecordsBody}</p>
              </div>
            ) : (
              <div className="bwg-record-grid">
                {visibleRecords.map((rec) => {
                  const isSuperseded = rec.flags.includes('superseded');
                  const isFlagged = rec.needsReview;
                  return (
                    <article
                      key={rec.id}
                      className={`bwg-record${isFlagged ? ' bwg-record--flagged' : ''}${isSuperseded ? ' bwg-record--superseded' : ''}`}
                      aria-label={`${tierLabel(rec.jurisdictionLevel)} record: ${rec.title}`}
                    >
                      <div className="bwg-badge-row">
                        <span className="bwg-badge bwg-badge--tier">
                          {tierLabel(rec.jurisdictionLevel)}
                        </span>
                        <span className={statusBadgeClass(rec.verificationStatus)}>
                          {statusLabel(rec.verificationStatus)}
                        </span>
                        <span className={rec.guidanceKind === GUIDANCE_KINDS.VERIFIED_SOURCE ? 'bwg-badge bwg-badge--verified' : 'bwg-badge bwg-badge--guidance'}>
                          {rec.guidanceKind === GUIDANCE_KINDS.VERIFIED_SOURCE
                            ? copy.officialSourceBadge
                            : copy.generalGuidanceBadge}
                        </span>
                        <span className="bwg-badge">
                          {RECORD_TYPE_LABELS[rec.recordType] || rec.recordType}
                        </span>
                        {rec.flags.map((flag) => (
                          <span key={flag} className={flagBadgeClass(flag)}>
                            {FLAG_LABELS[flag] || flag}
                          </span>
                        ))}
                      </div>

                      <h3 className="bwg-record-title">{rec.title}</h3>
                      <p style={{ margin: '0 0 0.5rem', lineHeight: 1.5 }}>{rec.plainSummary}</p>

                      <ul className="bwg-meta-list">
                        <li><strong>Issuing Authority:</strong> {rec.issuingAuthority}</li>
                        <li><strong>Jurisdiction:</strong> {rec.jurisdictionLabel}</li>
                        <li><strong>Publication Date:</strong> {rec.publicationDate || 'Not recorded'}</li>
                        <li><strong>Effective Date:</strong> {rec.effectiveDate || 'Not recorded'}</li>
                        <li><strong>Last Verified:</strong> {rec.lastVerifiedAt || 'Not yet verified'} ({rec.freshness.label})</li>
                        <li><strong>Version:</strong> v{rec.version || 1}{rec.supersededBy ? ` (superseded by ${rec.supersededBy})` : ''}</li>
                      </ul>

                      {rec.safeSourceUrl ? (
                        <p style={{ margin: '0.4rem 0', fontSize: '0.88rem' }}>
                          <strong>Authoritative Source:</strong>{' '}
                          <a href={rec.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                            {rec.sourceName || rec.safeSourceUrl}{' '}
                            <ExternalLink size={13} aria-hidden="true" />
                          </a>
                          {!rec.hasOfficialDomain && ' (Non-.gov.in/.nic.in link — verify independently)'}
                        </p>
                      ) : (
                        <p style={{ margin: '0.4rem 0', fontSize: '0.88rem' }}>
                          <strong>Authoritative Source:</strong> No verified official URL linked yet — verify directly with the issuing office.
                        </p>
                      )}

                      {rec.collectionDetails && (
                        <div className="bwg-details">
                          <strong>Collection Arrangement Fields:</strong>{' '}
                          Slot window: {rec.collectionDetails.pickupWindow ?? 'Unconfirmed / unavailable'};{' '}
                          User charge: {rec.collectionDetails.userChargeSummary ?? 'Unconfirmed / unavailable'};{' '}
                          Booking channel: {rec.collectionDetails.bookingChannel ?? 'Unconfirmed / unavailable'}.
                        </div>
                      )}

                      {rec.objectionRoute && (
                        <p style={{ margin: '0.5rem 0 0', fontSize: '0.87rem' }}>
                          <strong>Objection / Clarification Note:</strong> {rec.objectionRoute}
                        </p>
                      )}

                      <details className="bwg-details">
                        <summary>
                          Amendment History ({(rec.amendmentHistory || []).length}), Reviewer Notes ({(rec.reviewerNotes || []).length}) &amp; Change Log ({(rec.changeHistory || []).length})
                        </summary>
                        <p style={{ margin: '0.45rem 0 0.25rem' }}><strong>Amendment History</strong></p>
                        {(rec.amendmentHistory || []).length === 0 ? (
                          <p style={{ margin: 0 }}>No amendments recorded.</p>
                        ) : (
                          <ul className="bwg-history-list">
                            {rec.amendmentHistory.map((item, idx) => (
                              <li key={`${item.version}-${idx}`}>
                                v{item.version} ({item.date}): {item.summary}
                              </li>
                            ))}
                          </ul>
                        )}

                        <p style={{ margin: '0.55rem 0 0.25rem' }}><strong>Reviewer Notes</strong></p>
                        {(rec.reviewerNotes || []).length === 0 ? (
                          <p style={{ margin: 0 }}>No reviewer notes yet.</p>
                        ) : (
                          <ul className="bwg-history-list">
                            {rec.reviewerNotes.map((rn, idx) => (
                              <li key={`${rn.at}-${idx}`}>
                                {rn.at} ({rn.by}): {rn.note}
                              </li>
                            ))}
                          </ul>
                        )}

                        <p style={{ margin: '0.55rem 0 0.25rem' }}><strong>Auditable Change History</strong></p>
                        <ul className="bwg-history-list">
                          {(rec.changeHistory || []).map((ch, idx) => (
                            <li key={`${ch.at}-${ch.action}-${idx}`}>
                              {ch.at} — <strong>{ch.action}</strong> ({ch.by}): {ch.summary}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Guided Citizen Journey */}
        <section className="bwg-card" aria-labelledby="bwg-journey-heading">
          <h2 id="bwg-journey-heading">
            <ClipboardList size={20} aria-hidden="true" />
            Guided Citizen Journey &amp; Evidence Checklist
          </h2>
          <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
            Follow these plain-language steps to prepare records before contacting your municipal office. Required and optional evidence items are separated. Checking a box updates your local preparation only.
          </p>

          <div className="bwg-progress-wrap">
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.9rem' }}>
              <span>
                <strong>Required evidence prepared:</strong> {progress.requiredDone} / {progress.requiredTotal} ({progress.requiredPercent}%)
              </span>
              <span>
                Optional evidence: {progress.optionalDone} / {progress.optionalTotal}
              </span>
            </div>
            <div
              className="bwg-progress-track"
              role="progressbar"
              aria-label="Required evidence preparation progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress.requiredPercent}
            >
              <div className="bwg-progress-fill" style={{ width: `${progress.requiredPercent}%` }} />
            </div>
          </div>

          {BWG_JOURNEY_STEPS.map((step) => (
            <div key={step.id} className="bwg-step">
              <h3>
                Step {step.order}: {step.title}
              </h3>
              <p style={{ margin: '0 0 0.45rem', lineHeight: 1.5 }}>{step.plainInstruction}</p>
              <p style={{ margin: '0 0 0.5rem', fontSize: '0.88rem' }}>
                <strong>Official next step:</strong> {step.officialNextStep}
              </p>

              <div className="bwg-evidence-group">
                <h4>Required Evidence</h4>
                {step.requiredEvidence.map((item) => (
                  <label key={item.id} className="bwg-checkbox-label" style={{ display: 'flex', marginBottom: '0.35rem' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(checkedEvidence[item.id])}
                      onChange={() => handleToggleEvidence(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <div className="bwg-evidence-group">
                <h4>Optional Supporting Evidence</h4>
                {step.optionalEvidence.map((item) => (
                  <label key={item.id} className="bwg-checkbox-label" style={{ display: 'flex', marginBottom: '0.35rem' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(checkedEvidence[item.id])}
                      onChange={() => handleToggleEvidence(item.id)}
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div className="bwg-btn-row bwg-no-print">
            <button type="button" className="bwg-btn bwg-btn--primary" onClick={handleSaveDraft}>
              <Save size={15} aria-hidden="true" />
              {copy.saveDraftButton}
            </button>
            <button type="button" className="bwg-btn" onClick={handleRecoverDraft}>
              <RotateCcw size={15} aria-hidden="true" />
              {copy.recoverDraftButton}
            </button>
            <button type="button" className="bwg-btn" onClick={handlePrintSummary}>
              <Printer size={15} aria-hidden="true" />
              {copy.printSummaryButton}
            </button>
            <button type="button" className="bwg-btn" onClick={handleCopySummary}>
              <Copy size={15} aria-hidden="true" />
              {copy.copySummaryButton}
            </button>
            <button type="button" className="bwg-btn" onClick={handleClearSaved}>
              {copy.clearSavedButton}
            </button>
          </div>

          {printablePreview && (
            <div className="bwg-field" style={{ marginTop: '0.9rem' }}>
              <label htmlFor="bwg-printable-summary">Printable Plain-Text Summary Preview</label>
              <textarea
                id="bwg-printable-summary"
                readOnly
                rows={10}
                value={printablePreview}
              />
            </div>
          )}
        </section>

        {/* Section 3: Personal Notice & Evidence Chronology Tracker */}
        <section className="bwg-card" aria-labelledby="bwg-tracker-heading">
          <h2 id="bwg-tracker-heading">
            <CheckCircle2 size={20} aria-hidden="true" />
            Local Notice &amp; Evidence Chronology Tracker
          </h2>
          <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
            Keep a local timeline of notices you received and follow-up notes. Every entry here is strictly labelled{' '}
            <strong>{copy.userEnteredBadge}</strong> and never represents a verified government status.
          </p>

          <form onSubmit={handleAddNotice} noValidate className="bwg-no-print">
            <div className="bwg-form-grid">
              <div className="bwg-field">
                <label htmlFor="bwg-notice-ref">Notice Reference Code (non-personal)</label>
                <input
                  id="bwg-notice-ref"
                  value={noticeForm.noticeRef}
                  onChange={(e) => setNoticeForm((prev) => ({ ...prev, noticeRef: e.target.value }))}
                  placeholder="e.g. SWM-W12-2026-041"
                />
              </div>
              <div className="bwg-field">
                <label htmlFor="bwg-issuing-office">Issuing Office / Authority Title</label>
                <input
                  id="bwg-issuing-office"
                  value={noticeForm.issuingOffice}
                  onChange={(e) => setNoticeForm((prev) => ({ ...prev, issuingOffice: e.target.value }))}
                  placeholder="e.g. Ward Sanitation Office"
                />
              </div>
              <div className="bwg-field">
                <label htmlFor="bwg-notice-tier">Rule / Notice Jurisdiction</label>
                <select
                  id="bwg-notice-tier"
                  value={noticeForm.jurisdictionLevel}
                  onChange={(e) => setNoticeForm((prev) => ({ ...prev, jurisdictionLevel: e.target.value }))}
                >
                  {JURISDICTION_TIERS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div className="bwg-field">
                <label htmlFor="bwg-issued-date">Notice Issue Date (optional)</label>
                <input
                  id="bwg-issued-date"
                  type="date"
                  value={noticeForm.issuedDate}
                  onChange={(e) => setNoticeForm((prev) => ({ ...prev, issuedDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="bwg-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="bwg-due-note">Stated Reply Window Note (copy from notice — never guessed)</label>
              <input
                id="bwg-due-note"
                value={noticeForm.responseDueNote}
                onChange={(e) => setNoticeForm((prev) => ({ ...prev, responseDueNote: e.target.value }))}
                placeholder="e.g. Letter states 7 days from receipt (confirm locally)"
              />
            </div>

            <div className="bwg-field">
              <label htmlFor="bwg-summary-note">Plain-Language Summary (no phone, email, ID, OTP, or bank details)</label>
              <textarea
                id="bwg-summary-note"
                rows={3}
                value={noticeForm.summaryNote}
                onChange={(e) => setNoticeForm((prev) => ({ ...prev, summaryNote: e.target.value }))}
                placeholder="Describe the rule cited and evidence you plan to check."
              />
            </div>

            {noticeErrors.length > 0 && (
              <ul className="bwg-alert-list" role="alert">
                {noticeErrors.map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}

            <div className="bwg-btn-row">
              <button type="submit" className="bwg-btn bwg-btn--primary">
                Add User-Entered Notice Note
              </button>
            </div>
          </form>

          {trackedNotices.length === 0 ? (
            <p style={{ marginTop: '0.9rem', fontSize: '0.9rem' }}>
              No notices logged in this browser yet.
            </p>
          ) : (
            trackedNotices.map((notice) => (
              <article key={notice.id} className="bwg-notice-card" aria-label={`Tracked notice ${notice.noticeRef}`}>
                <div className="bwg-badge-row">
                  <span className="bwg-badge bwg-badge--user">{copy.userEnteredBadge}</span>
                  <span className="bwg-badge bwg-badge--tier">{tierLabel(notice.jurisdictionLevel)}</span>
                </div>
                <h3 style={{ margin: '0.25rem 0 0.35rem', fontSize: '1rem' }}>
                  Ref: {notice.noticeRef} — {notice.issuingOffice}
                </h3>
                <p style={{ margin: '0 0 0.35rem', fontSize: '0.88rem' }}>
                  <strong>Issued:</strong> {notice.issuedDate || 'Not recorded'} |{' '}
                  <strong>Reply window note:</strong> {notice.responseDueNote}
                </p>

                <ul className="bwg-history-list">
                  {(notice.chronology || []).map((entry, idx) => (
                    <li key={`${entry.at}-${idx}`}>
                      <strong>{String(entry.at || '').slice(0, 10)}</strong> (user-entered): {entry.text}
                    </li>
                  ))}
                </ul>

                <div className="bwg-no-print" style={{ marginTop: '0.75rem' }}>
                  <div className="bwg-field">
                    <label htmlFor={`chronology-${notice.id}`}>Append Evidence / Clarification Update</label>
                    <input
                      id={`chronology-${notice.id}`}
                      value={chronologyDrafts[notice.id] || ''}
                      onChange={(e) =>
                        setChronologyDrafts((prev) => ({ ...prev, [notice.id]: e.target.value }))
                      }
                      placeholder="e.g. Prepared redacted composting log (no personal data)"
                    />
                  </div>
                  {(chronologyErrors[notice.id] || []).length > 0 && (
                    <ul className="bwg-alert-list" role="alert">
                      {chronologyErrors[notice.id].map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  )}
                  <div className="bwg-btn-row">
                    <button
                      type="button"
                      className="bwg-btn"
                      onClick={() => handleAddChronology(notice.id)}
                    >
                      Add Chronology Entry
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>

        {/* Section 4: Plain-Language Official Terminology Glossary */}
        <section className="bwg-card" aria-labelledby="bwg-glossary-heading">
          <h2 id="bwg-glossary-heading">Plain-Language Official Terminology Glossary</h2>
          <div className="bwg-glossary-grid">
            {BWG_GLOSSARY.map((item) => (
              <div key={item.term} className="bwg-glossary-item">
                <strong>{item.term}</strong>
                <p style={{ margin: '0.3rem 0 0' }}>{item.plainMeaning}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 5: Permission-Gated Maintainer / Reviewer Queue */}
        <section className="bwg-card bwg-no-print" aria-labelledby="bwg-reviewer-heading">
          <h2 id="bwg-reviewer-heading">Public Record Review Controls</h2>
          {!isReviewer ? (
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              Read-only view. Editing, verifying, or adding public compliance records requires an authorised reviewer account (<code>bwgCompliance.review</code> permission).
            </p>
          ) : (
            <>
              <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem' }}>
                Reviewer session active. Updates validate official <code>.gov.in</code>/<code>.nic.in</code> links, reject personal data, check for duplicates, and append to the auditable change history.
              </p>

              {reviewerErrors.length > 0 && (
                <ul className="bwg-alert-list" role="alert">
                  {reviewerErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleReviewerUpdate} noValidate style={{ marginBottom: '1.25rem' }}>
                <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem' }}>Log Verification / Review Decision</h3>
                <div className="bwg-form-grid">
                  <div className="bwg-field">
                    <label htmlFor="rev-record-id">Target Record</label>
                    <select
                      id="rev-record-id"
                      value={reviewDraft.recordId}
                      onChange={(e) => setReviewDraft((prev) => ({ ...prev, recordId: e.target.value }))}
                    >
                      {records.map((r) => (
                        <option key={r.id} value={r.id}>{r.id} — {r.title}</option>
                      ))}
                    </select>
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="rev-status">Review Status</label>
                    <select
                      id="rev-status"
                      value={reviewDraft.status}
                      onChange={(e) => setReviewDraft((prev) => ({ ...prev, status: e.target.value }))}
                    >
                      {Object.values(VERIFICATION_STATUSES).map((s) => (
                        <option key={s} value={s}>{statusLabel(s)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="rev-verified-date">Last-Verified Date</label>
                    <input
                      id="rev-verified-date"
                      type="date"
                      value={reviewDraft.lastVerifiedAt}
                      onChange={(e) => setReviewDraft((prev) => ({ ...prev, lastVerifiedAt: e.target.value }))}
                    />
                  </div>
                </div>
                <div className="bwg-field">
                  <label htmlFor="rev-note">Reviewer Note (required, no personal data)</label>
                  <textarea
                    id="rev-note"
                    rows={2}
                    value={reviewDraft.reviewerNote}
                    onChange={(e) => setReviewDraft((prev) => ({ ...prev, reviewerNote: e.target.value }))}
                  />
                </div>
                <div className="bwg-btn-row">
                  <button type="submit" className="bwg-btn bwg-btn--primary">
                    Save Review Decision
                  </button>
                </div>
              </form>

              <form onSubmit={handleReviewerAddRecord} noValidate>
                <h3 style={{ margin: '0 0 0.5rem', fontSize: '1rem' }}>Add New Public Rule Record Draft</h3>
                <div className="bwg-form-grid">
                  <div className="bwg-field">
                    <label htmlFor="new-rec-title">Record Title</label>
                    <input
                      id="new-rec-title"
                      value={newRecordDraft.title}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, title: e.target.value }))}
                    />
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="new-rec-authority">Issuing Authority</label>
                    <input
                      id="new-rec-authority"
                      value={newRecordDraft.issuingAuthority}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, issuingAuthority: e.target.value }))}
                    />
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="new-rec-tier">Jurisdiction Level</label>
                    <select
                      id="new-rec-tier"
                      value={newRecordDraft.jurisdictionLevel}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, jurisdictionLevel: e.target.value }))}
                    >
                      {JURISDICTION_TIERS.map((t) => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="new-rec-jlabel">Jurisdiction Label</label>
                    <input
                      id="new-rec-jlabel"
                      value={newRecordDraft.jurisdictionLabel}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, jurisdictionLabel: e.target.value }))}
                    />
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="new-rec-url">Official Source URL (.gov.in / .nic.in for Verified)</label>
                    <input
                      id="new-rec-url"
                      value={newRecordDraft.sourceUrl}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                      placeholder="https://example.gov.in/circular"
                    />
                  </div>
                  <div className="bwg-field">
                    <label htmlFor="new-rec-status">Status</label>
                    <select
                      id="new-rec-status"
                      value={newRecordDraft.verificationStatus}
                      onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, verificationStatus: e.target.value }))}
                    >
                      {Object.values(VERIFICATION_STATUSES).map((s) => (
                        <option key={s} value={s}>{statusLabel(s)}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="bwg-field">
                  <label htmlFor="new-rec-summary">Plain-Language Summary</label>
                  <textarea
                    id="new-rec-summary"
                    rows={2}
                    value={newRecordDraft.plainSummary}
                    onChange={(e) => setNewRecordDraft((prev) => ({ ...prev, plainSummary: e.target.value }))}
                  />
                </div>
                <div className="bwg-btn-row">
                  <button type="submit" className="bwg-btn">
                    Add Record Draft
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
