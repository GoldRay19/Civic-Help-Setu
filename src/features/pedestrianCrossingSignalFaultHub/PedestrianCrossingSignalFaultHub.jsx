import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_STALE_AFTER_DAYS,
  EVIDENCE_CHECKLIST,
  FAULT_TYPES,
  INITIAL_AUDIT_LOG,
  JURISDICTION_LEVELS,
  JURISDICTION_RULES,
  OFFICIAL_PORTAL_CONTACTS,
  PLAIN_LANGUAGE_GLOSSARY,
  SAMPLE_SIGNAL_FAULT_NOTICES,
  VERIFICATION_STATUSES,
} from './catalog.js';
import {
  appendAuditEntry,
  buildAmendmentTimeline,
  buildPrintableSummary,
  buildVersionChain,
  canPerformAction,
  computeSummaryMetrics,
  createReviewerNote,
  detectDuplicateReports,
  detectRecordConflicts,
  evaluateRecordFlags,
  evaluateRecordFreshness,
  fetchSignalHubData,
  filterNotices,
  getAccessibleDetourBreakdown,
  groupRulesByJurisdiction,
  normalizeNotice,
  validateFaultDraft,
} from './signalHubEngine.js';
import { detectSensitiveKinds, evaluateSourceUrl } from './privacy.js';
import {
  clearDraft,
  loadAuditLog,
  loadDraft,
  loadReviewerNotes,
  loadSavedDrafts,
  saveAuditLog,
  saveDraft,
  saveReviewerNotes,
  saveSavedDrafts,
} from './storage.js';
import { SUPPORTED_LANGUAGES, getCopy } from './translations.js';
import './workspace.css';

const EMPTY_FILTERS = {
  query: '',
  jurisdictionLevel: 'all',
  faultType: 'all',
  status: 'all',
  flagsOnly: false,
};

const EMPTY_DRAFT = {
  id: 'DRAFT-LOCAL',
  crossingName: '',
  landmark: '',
  jurisdictionLevel: 'municipal',
  faultType: 'signal_dark',
  observedDate: DEFAULT_REFERENCE_DATE,
  direction: '',
  poleId: '',
  accessibilityImpact: '',
  notes: '',
  checkedEvidenceIds: [],
  currentStep: 0,
};

const TAB_IDS = ['notices', 'rules', 'guide', 'audit', 'glossary'];

const GUIDE_STEPS = [
  '1. Crossing & safety',
  '2. Fault & evidence',
  '3. Notes & duplicates',
  '4. Review & print',
];

function getLocalizedCrossingName(notice, language) {
  if (!notice) return '';
  if (language !== 'en' && notice.localNames?.[language]) {
    return notice.localNames[language];
  }
  return notice.crossingName;
}

function flagBadgeClass(severity) {
  if (severity === 'danger') return 'pcsf-badge pcsf-badge-danger';
  if (severity === 'warning') return 'pcsf-badge pcsf-badge-warn';
  return 'pcsf-badge pcsf-badge-info';
}

function statusBadgeClass(status) {
  if (status === 'verified') return 'pcsf-badge pcsf-badge-ok';
  if (status === 'conflicting' || status === 'unavailable') return 'pcsf-badge pcsf-badge-danger';
  return 'pcsf-badge pcsf-badge-warn';
}

export default function PedestrianCrossingSignalFaultHub({
  initialNotices = SAMPLE_SIGNAL_FAULT_NOTICES,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLanguage = 'en',
  initialLoading = false,
  initialError = null,
  initialOffline = false,
  staleAfterDays = DEFAULT_STALE_AFTER_DAYS,
  loadNoticesFn = fetchSignalHubData,
  storage,
} = {}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('notices');
  const [referenceDate] = useState(initialReferenceDate);

  const [notices, setNotices] = useState(() =>
    (Array.isArray(initialNotices) ? initialNotices : []).map(normalizeNotice).filter(Boolean),
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedNoticeId, setSelectedNoticeId] = useState(() => {
    const first = (Array.isArray(initialNotices) ? initialNotices : [])[0];
    return first?.id || null;
  });

  // Guided citizen journey state with local draft recovery
  const [savedDraftLoaded] = useState(() => loadDraft(storage));
  const [draft, setDraft] = useState(() => savedDraftLoaded || EMPTY_DRAFT);
  const [hasRecoveredDraft, setHasRecoveredDraft] = useState(() => Boolean(savedDraftLoaded?.crossingName));
  const [savedDrafts, setSavedDrafts] = useState(() => loadSavedDrafts(storage));
  const [draftFeedback, setDraftFeedback] = useState('');
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');

  // Reviewer role preview & auditable change history (local demo state)
  const [activeRole, setActiveRole] = useState('resident');
  const [reviewerNotes, setReviewerNotes] = useState(() => loadReviewerNotes(storage));
  const [auditLog, setAuditLog] = useState(() => loadAuditLog(INITIAL_AUDIT_LOG, storage));
  const [reviewCategory, setReviewCategory] = useState('stale_verification');
  const [reviewText, setReviewText] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');

  const [statusAnnouncement, setStatusAnnouncement] = useState('');
  const tabRefs = useRef({});
  const copy = useMemo(() => getCopy(language), [language]);

  // Listen for online/offline browser transitions
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Persist sanitized draft locally for recovery
  useEffect(() => {
    if (draft.crossingName || draft.landmark || draft.notes || draft.checkedEvidenceIds.length > 0) {
      saveDraft(draft, storage);
    }
  }, [draft, storage]);

  useEffect(() => {
    saveSavedDrafts(savedDrafts, storage);
  }, [savedDrafts, storage]);

  useEffect(() => {
    saveReviewerNotes(reviewerNotes, storage);
  }, [reviewerNotes, storage]);

  useEffect(() => {
    saveAuditLog(auditLog, storage);
  }, [auditLog, storage]);

  const conflicts = useMemo(() => detectRecordConflicts(notices), [notices]);
  const metrics = useMemo(
    () => computeSummaryMetrics(notices, { conflicts, referenceDate, staleAfterDays }),
    [notices, conflicts, referenceDate, staleAfterDays],
  );
  const filteredNotices = useMemo(
    () => filterNotices(notices, filters, { conflicts, referenceDate, staleAfterDays }),
    [notices, filters, conflicts, referenceDate, staleAfterDays],
  );

  const activeNotice = useMemo(() => {
    if (filteredNotices.length === 0) return null;
    return filteredNotices.find((n) => n.id === selectedNoticeId) || filteredNotices[0];
  }, [filteredNotices, selectedNoticeId]);

  const groupedRules = useMemo(() => groupRulesByJurisdiction(JURISDICTION_RULES), []);
  const draftValidation = useMemo(() => validateFaultDraft(draft), [draft]);
  const duplicateMatches = useMemo(
    () => detectDuplicateReports(draft, notices, savedDrafts),
    [draft, notices, savedDrafts],
  );
  const liveSensitiveKinds = useMemo(
    () =>
      detectSensitiveKinds(
        `${draft.crossingName} ${draft.landmark} ${draft.poleId} ${draft.accessibilityImpact} ${draft.notes}`,
      ),
    [draft],
  );

  const printableText = useMemo(
    () =>
      buildPrintableSummary({
        notice: activeNotice,
        draft: draft.crossingName || draft.notes ? draft : null,
        evidenceChecklist: EVIDENCE_CHECKLIST,
        referenceDate,
      }),
    [activeNotice, draft, referenceDate],
  );

  const handleReload = useCallback(
    async ({ simulateFailure = false } = {}) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const result = await loadNoticesFn({ simulateFailure, seedNotices: initialNotices });
        setNotices((Array.isArray(result) ? result : []).map(normalizeNotice).filter(Boolean));
        setStatusAnnouncement('Crossing notices refreshed.');
      } catch (err) {
        const msg = err?.message || 'Unable to load crossing notices.';
        setLoadError(msg);
        setStatusAnnouncement(`Error: ${msg}`);
      } finally {
        setIsLoading(false);
      }
    },
    [loadNoticesFn, initialNotices],
  );

  const handleTabKeyDown = (event, currentIndex) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }
    event.preventDefault();
    let nextIndex = currentIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;

    const nextId = TAB_IDS[nextIndex];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  };

  const updateDraftField = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value, updatedAt: new Date().toISOString() }));
  };

  const toggleEvidenceItem = (id) => {
    setDraft((prev) => {
      const exists = prev.checkedEvidenceIds.includes(id);
      const nextIds = exists
        ? prev.checkedEvidenceIds.filter((item) => item !== id)
        : [...prev.checkedEvidenceIds, id];
      return { ...prev, checkedEvidenceIds: nextIds, updatedAt: new Date().toISOString() };
    });
  };

  const handleSaveLocalDraft = () => {
    const check = validateFaultDraft(draft);
    if (!check.valid) {
      setDraftFeedback(`Please fix before saving: ${check.errors.map((e) => e.message).join(' ')}`);
      return;
    }
    const newEntry = {
      ...check.sanitized,
      id: `DRAFT-${savedDrafts.length + 1}`,
      updatedAt: new Date().toISOString(),
    };
    setSavedDrafts((prev) => [newEntry, ...prev]);
    setAuditLog((prev) =>
      appendAuditEntry(prev, {
        actorRole: activeRole,
        recordId: newEntry.id,
        action: 'save_user_draft',
        sourceClassification: 'user_entered',
        summary: `Saved local citizen draft for "${newEntry.crossingName}" (not an official ticket).`,
      }),
    );
    const extra = check.sensitiveDetected
      ? ' Sensitive data was automatically redacted before saving.'
      : '';
    setDraftFeedback(`Local draft saved (${newEntry.id}). Remember: this is NOT an official submission.${extra}`);
    setStatusAnnouncement('Local draft saved securely.');
  };

  const handleResetDraft = () => {
    clearDraft(storage);
    setDraft(EMPTY_DRAFT);
    setHasRecoveredDraft(false);
    setDraftFeedback('Draft cleared from this browser.');
    setStatusAnnouncement('Draft cleared.');
  };

  const handlePrint = () => {
    setShowPrintPreview(true);
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleCopySummary = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableText);
        setCopyStatus('Summary text copied to clipboard.');
      } else {
        setCopyStatus('Clipboard unavailable. Select text from the preview box below.');
        setShowPrintPreview(true);
      }
    } catch {
      setCopyStatus('Could not copy automatically. Use the preview box below.');
      setShowPrintPreview(true);
    }
  };

  const handleReviewSubmit = (event) => {
    event.preventDefault();
    const result = createReviewerNote({
      role: activeRole,
      recordId: activeNotice?.id || 'GENERAL',
      category: reviewCategory,
      text: reviewText,
    });
    if (!result.ok) {
      setReviewFeedback(result.error);
      return;
    }
    setReviewerNotes((prev) => [result.note, ...prev]);
    setAuditLog((prev) =>
      appendAuditEntry(prev, {
        actorRole: activeRole,
        recordId: result.note.recordId,
        action: 'add_reviewer_note',
        sourceClassification: 'user_entered',
        summary: `Reviewer note (${result.note.category}): ${result.note.text}`,
      }),
    );
    setReviewText('');
    setReviewFeedback(
      result.note.wasRedacted
        ? 'Reviewer note saved. Sensitive information was automatically redacted before saving.'
        : 'Reviewer note saved to the local audit trail (not an official authority status).',
    );
    setStatusAnnouncement('Reviewer note recorded in audit log.');
  };

  const currentStep = draft.currentStep ?? 0;
  const requiredEvidence = EVIDENCE_CHECKLIST.filter((e) => e.required);
  const completedRequiredCount = requiredEvidence.filter((e) =>
    draft.checkedEvidenceIds.includes(e.id),
  ).length;
  const progressPercent = Math.round(((currentStep + 1) / GUIDE_STEPS.length) * 100);

  return (
    <div className={`pcsf-root${lowBandwidth ? ' pcsf-compact' : ''}`}>
      <div className="pcsf-container">
        <div className="pcsf-sr-only" aria-live="polite" role="status">
          {statusAnnouncement}
        </div>

        <header className="pcsf-header">
          <div className="pcsf-header-top">
            <span className="pcsf-eyebrow">{copy.eyebrow}</span>
            <div className="pcsf-controls-row pcsf-no-print">
              <label htmlFor="pcsf-language" className="pcsf-label" style={{ margin: 0 }}>
                Language
              </label>
              <select
                id="pcsf-language"
                className="pcsf-select pcsf-inline-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={lowBandwidth}
                  onChange={(e) => setLowBandwidth(e.target.checked)}
                />
                {copy.lowBandwidthLabel}
              </label>
            </div>
          </div>

          <h1 className="pcsf-title">{copy.title}</h1>
          <p className="pcsf-subtitle">{copy.subtitle}</p>
        </header>

        <section className="pcsf-banner" aria-label="Independence disclaimer">
          <strong>{copy.disclaimerHeading}</strong>
          <span>{copy.disclaimerBody}</span>
          <div className="pcsf-cross-links pcsf-no-print">
            <span>{copy.crossLinkIntro}</span>
            <Link className="pcsf-link" to="/signal-outage-reports">
              Live Signal Outage Queue
            </Link>
            <Link className="pcsf-link" to="/pedestrian-barrier-map">
              Pedestrian Barrier Map
            </Link>
            <Link className="pcsf-link" to="/learn/bridge-inspection-closure-hub">
              Bridge Closure Hub
            </Link>
          </div>
        </section>

        <div className="pcsf-banner pcsf-banner-warn" role="note">
          <strong>Illustrative sample data notice</strong>
          {copy.sampleBanner}
        </div>

        {isOffline && (
          <div className="pcsf-banner pcsf-banner-danger" role="alert">
            <strong>Offline mode</strong>
            {copy.offlineNotice}
          </div>
        )}

        <div className="pcsf-controls-row pcsf-no-print" style={{ justifyContent: 'space-between', marginBottom: '0.75rem' }}>
          <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer" className="pcsf-btn pcsf-btn-primary">
            {copy.emergencyCta}
          </a>
          <div className="pcsf-controls-row">
            <button type="button" className="pcsf-btn" onClick={handlePrint}>
              {copy.printButton}
            </button>
            <button
              type="button"
              className="pcsf-btn"
              onClick={() => setShowPrintPreview((v) => !v)}
            >
              {showPrintPreview ? copy.hidePreviewButton : copy.previewButton}
            </button>
            <button type="button" className="pcsf-btn" onClick={() => handleReload({ simulateFailure: true })}>
              Simulate source failure
            </button>
          </div>
        </div>

        {showPrintPreview && (
          <section className="pcsf-card" aria-label="Printable text summary">
            <div className="pcsf-controls-row pcsf-no-print" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Printable Summary Preview</h2>
              <button type="button" className="pcsf-btn" onClick={handleCopySummary}>
                {copy.copyButton}
              </button>
            </div>
            {copyStatus && <p role="status" style={{ fontSize: '0.88rem', marginTop: 0 }}>{copyStatus}</p>}
            <pre className="pcsf-pre pcsf-print-preview">{printableText}</pre>
          </section>
        )}

        <section className="pcsf-kpi-grid pcsf-hide-compact" aria-label="Summary counts">
          <div className="pcsf-kpi">
            <span className="pcsf-kpi-value">{metrics.activeVerified}</span>
            <span className="pcsf-kpi-label">{copy.metricVerified}</span>
          </div>
          <div className="pcsf-kpi">
            <span className="pcsf-kpi-value">{metrics.approvedDetours}</span>
            <span className="pcsf-kpi-label">{copy.metricDetours}</span>
          </div>
          <div className="pcsf-kpi">
            <span className="pcsf-kpi-value">{metrics.flaggedForReview}</span>
            <span className="pcsf-kpi-label">{copy.metricFlagged}</span>
          </div>
          <div className="pcsf-kpi">
            <span className="pcsf-kpi-value">{metrics.staleOrUnavailable}</span>
            <span className="pcsf-kpi-label">{copy.metricStale}</span>
          </div>
        </section>

        <div className="pcsf-tablist pcsf-no-print" role="tablist" aria-label="Hub sections">
          {[
            { id: 'notices', label: copy.tabNotices },
            { id: 'rules', label: copy.tabRules },
            { id: 'guide', label: copy.tabGuide },
            { id: 'audit', label: copy.tabAudit },
            { id: 'glossary', label: copy.tabGlossary },
          ].map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`pcsf-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`pcsf-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="pcsf-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Notices & Accessible Detours */}
        {activeTab === 'notices' && (
          <section
            id="pcsf-panel-notices"
            role="tabpanel"
            aria-labelledby="pcsf-tab-notices"
          >
            {isLoading ? (
              <div className="pcsf-state-box" role="status" aria-busy="true">
                <h2>{copy.loadingTitle}</h2>
                <p>Checking provenance metadata and detour verification states…</p>
              </div>
            ) : loadError ? (
              <div className="pcsf-state-box" role="alert">
                <h2>{copy.errorTitle}</h2>
                <p>{loadError}</p>
                <button
                  type="button"
                  className="pcsf-btn pcsf-btn-primary"
                  onClick={() => handleReload({ simulateFailure: false })}
                >
                  {copy.retryButton}
                </button>
              </div>
            ) : (
              <>
                <div className="pcsf-filter-bar pcsf-no-print" aria-label="Filter notices">
                  <div>
                    <label htmlFor="pcsf-search" className="pcsf-label">Search crossing or landmark</label>
                    <input
                      id="pcsf-search"
                      type="search"
                      className="pcsf-input"
                      value={filters.query}
                      placeholder="e.g., Hospital, Metro, Nashik"
                      onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label htmlFor="pcsf-filter-jurisdiction" className="pcsf-label">Jurisdiction level</label>
                    <select
                      id="pcsf-filter-jurisdiction"
                      className="pcsf-select"
                      value={filters.jurisdictionLevel}
                      onChange={(e) => setFilters((f) => ({ ...f, jurisdictionLevel: e.target.value }))}
                    >
                      <option value="all">All levels</option>
                      {JURISDICTION_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>{copy.jurisdictionLabels[lvl]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pcsf-filter-fault" className="pcsf-label">Fault type</label>
                    <select
                      id="pcsf-filter-fault"
                      className="pcsf-select"
                      value={filters.faultType}
                      onChange={(e) => setFilters((f) => ({ ...f, faultType: e.target.value }))}
                    >
                      <option value="all">All faults</option>
                      {FAULT_TYPES.map((ft) => (
                        <option key={ft} value={ft}>{copy.faultLabels[ft]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="pcsf-filter-status" className="pcsf-label">Verification status</label>
                    <select
                      id="pcsf-filter-status"
                      className="pcsf-select"
                      value={filters.status}
                      onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
                    >
                      <option value="all">All statuses</option>
                      {VERIFICATION_STATUSES.map((st) => (
                        <option key={st} value={st}>{copy.statusLabels[st]}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'end', gap: '0.5rem' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.88rem', fontWeight: 600 }}>
                      <input
                        type="checkbox"
                        checked={filters.flagsOnly}
                        onChange={(e) => setFilters((f) => ({ ...f, flagsOnly: e.target.checked }))}
                      />
                      Review flags only
                    </label>
                  </div>
                </div>

                {filteredNotices.length === 0 ? (
                  <div className="pcsf-state-box" role="status">
                    <h2>{copy.emptyTitle}</h2>
                    <p>Try widening your search or clearing the active filters.</p>
                    <button type="button" className="pcsf-btn pcsf-btn-primary" onClick={() => setFilters(EMPTY_FILTERS)}>
                      {copy.resetFilters}
                    </button>
                  </div>
                ) : (
                  <div className="pcsf-split">
                    <div className="pcsf-list" aria-label="Crossing fault notices">
                      {filteredNotices.map((notice) => {
                        const flags = evaluateRecordFlags(notice, {
                          conflicts,
                          referenceDate,
                          staleAfterDays,
                        });
                        const isSelected = activeNotice?.id === notice.id;
                        return (
                          <button
                            key={notice.id}
                            type="button"
                            className="pcsf-notice-item"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedNoticeId(notice.id)}
                          >
                            <div style={{ fontWeight: 700 }}>{notice.id} · {getLocalizedCrossingName(notice, language)}</div>
                            <div style={{ fontSize: '0.84rem', color: '#475569' }}>
                              {copy.jurisdictionLabels[notice.jurisdictionLevel]} · {copy.faultLabels[notice.faultType] || notice.faultType}
                            </div>
                            <div className="pcsf-badge-row">
                              <span className={statusBadgeClass(notice.verificationStatus)}>
                                {copy.statusLabels[notice.verificationStatus] || notice.verificationStatus}
                              </span>
                              <span className="pcsf-badge">
                                {notice.sourceType === 'verified_source' ? 'Verified source' : 'General guidance'}
                              </span>
                              {flags.map((flag) => (
                                <span key={flag.code} className={flagBadgeClass(flag.severity)}>
                                  {flag.label}
                                </span>
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {activeNotice && (() => {
                      const flags = evaluateRecordFlags(activeNotice, {
                        conflicts,
                        referenceDate,
                        staleAfterDays,
                      });
                      const freshness = evaluateRecordFreshness(activeNotice, { referenceDate, staleAfterDays });
                      const detourBreakdown = getAccessibleDetourBreakdown(activeNotice);
                      const versionChain = buildVersionChain(notices, activeNotice.crossingId);
                      const timeline = buildAmendmentTimeline(activeNotice);
                      const urlMeta = evaluateSourceUrl(activeNotice.sourceUrl);
                      const matchingConflicts = conflicts.filter((c) => c.noticeIds.includes(activeNotice.id));

                      return (
                        <article className="pcsf-card" aria-label={`Details for ${activeNotice.id}`}>
                          <div className="pcsf-badge-row">
                            <span className={statusBadgeClass(activeNotice.verificationStatus)}>
                              {copy.statusLabels[activeNotice.verificationStatus]}
                            </span>
                            <span className="pcsf-badge pcsf-badge-info">
                              {copy.jurisdictionLabels[activeNotice.jurisdictionLevel]}
                            </span>
                            <span className="pcsf-badge">
                              {activeNotice.sourceType === 'verified_source' ? 'Verified source reference' : 'General guidance'}
                            </span>
                            <span className="pcsf-badge">Illustrative sample</span>
                          </div>

                          <h2 style={{ margin: '0.4rem 0 0.25rem' }}>{getLocalizedCrossingName(activeNotice, language)}</h2>
                          <p style={{ marginTop: 0, color: '#475569' }}>
                            {activeNotice.junctionLandmark} — {activeNotice.district}
                          </p>

                          {matchingConflicts.length > 0 && (
                            <div className="pcsf-banner pcsf-banner-danger" role="alert">
                              <strong>Conflicting notices flagged for review</strong>
                              {matchingConflicts[0].reason} Affected records: {matchingConflicts[0].noticeIds.join(', ')}.
                            </div>
                          )}

                          {flags.some((f) => f.code === 'unavailable') && (
                            <div className="pcsf-banner pcsf-banner-danger" role="alert">
                              <strong>Official source unavailable</strong>
                              The local notice could not be retrieved during the latest check. Treat details as unconfirmed.
                            </div>
                          )}

                          {flags.some((f) => f.code === 'stale' || f.code === 'expired') && (
                            <div className="pcsf-banner pcsf-banner-warn" role="alert">
                              <strong>Stale verification warning</strong>
                              Last checked {freshness.ageDays ?? 'unknown'} days ago. Re-verify with the road authority before travelling.
                            </div>
                          )}

                          {flags.some((f) => f.code === 'incomplete') && (
                            <div className="pcsf-banner pcsf-banner-warn" role="alert">
                              <strong>Incomplete record metadata</strong>
                              One or more provenance fields (such as effective date) are missing and flagged for review.
                            </div>
                          )}

                          <p>{activeNotice.plainSummary}</p>
                          <div className="pcsf-banner pcsf-banner-ok">
                            <strong>Suggested official next step</strong>
                            {activeNotice.officialNextStep}
                          </div>

                          <h3>Source Provenance</h3>
                          <dl className="pcsf-meta-grid">
                            <div>
                              <dt className="pcsf-meta-term">Issuing authority</dt>
                              <dd style={{ margin: 0 }}>{activeNotice.issuingAuthority}</dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Jurisdiction</dt>
                              <dd style={{ margin: 0 }}>
                                {copy.jurisdictionLabels[activeNotice.jurisdictionLevel]} — {activeNotice.jurisdictionName}
                              </dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Source version</dt>
                              <dd style={{ margin: 0 }}>{activeNotice.sourceVersion || 'Not specified'}</dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Publication date</dt>
                              <dd style={{ margin: 0 }}>{activeNotice.publicationDate || 'Missing'}</dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Effective date</dt>
                              <dd style={{ margin: 0 }}>{activeNotice.effectiveDate || 'Missing'}</dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Last verified</dt>
                              <dd style={{ margin: 0 }}>{activeNotice.lastVerifiedAt || 'Missing'} ({freshness.status})</dd>
                            </div>
                            <div>
                              <dt className="pcsf-meta-term">Authoritative portal</dt>
                              <dd style={{ margin: 0 }}>
                                {urlMeta.valid ? (
                                  <a className="pcsf-link" href={urlMeta.safeUrl} target="_blank" rel="noopener noreferrer">
                                    {activeNotice.sourceLabel || urlMeta.safeUrl}
                                  </a>
                                ) : (
                                  'Unavailable'
                                )}
                              </dd>
                            </div>
                          </dl>

                          <h3>Accessible Detour Notices</h3>
                          {detourBreakdown.approved.length > 0 ? (
                            detourBreakdown.approved.map((d) => (
                              <div key={d.id} className="pcsf-detour-card pcsf-detour-approved">
                                <span className="pcsf-badge pcsf-badge-ok">Authority-approved detour</span>
                                <h4 style={{ margin: '0.35rem 0 0.25rem' }}>{d.title}</h4>
                                <p style={{ margin: '0.2rem 0' }}>{d.routeSummary}</p>
                                <p style={{ margin: '0.2rem 0', fontSize: '0.88rem' }}>
                                  <strong>Step-free:</strong> {d.stepFreeStatus} · <strong>Tactile:</strong> {d.tactileStatus} · <strong>Audible:</strong> {d.audibleStatus}
                                </p>
                                <p style={{ margin: '0.2rem 0 0', fontSize: '0.84rem', color: '#475569' }}>
                                  Published by: {d.publishedBy} · {d.extraDistanceNote}
                                </p>
                              </div>
                            ))
                          ) : (
                            <div className="pcsf-banner pcsf-banner-warn" role="note">
                              <strong>No authority-approved accessible detour published</strong>
                              This record does not contain a confirmed accessible detour. Check the road authority’s official portal directly.
                            </div>
                          )}

                          {detourBreakdown.superseded.map((d) => (
                            <div key={d.id} className="pcsf-detour-card pcsf-detour-superseded">
                              <span className="pcsf-badge pcsf-badge-warn">Superseded — do not use</span>
                              <h4 style={{ margin: '0.35rem 0 0.2rem' }}>{d.title}</h4>
                              <p style={{ margin: 0, fontSize: '0.88rem' }}>{d.routeSummary} {d.extraDistanceNote}</p>
                            </div>
                          ))}

                          {detourBreakdown.unpublished.map((d) => (
                            <div key={d.id} className="pcsf-detour-card pcsf-detour-unpublished">
                              <span className="pcsf-badge pcsf-badge-danger">Unpublished / user note — NOT official</span>
                              <h4 style={{ margin: '0.35rem 0 0.2rem' }}>{d.title}</h4>
                              <p style={{ margin: 0, fontSize: '0.88rem' }}>{d.routeSummary}</p>
                            </div>
                          ))}

                          {versionChain.length > 1 && (
                            <>
                              <h3>Related Versions for This Crossing</h3>
                              <ul>
                                {versionChain.map((ver) => (
                                  <li key={ver.id}>
                                    <button
                                      type="button"
                                      className="pcsf-btn"
                                      style={{ minHeight: 'auto', padding: '0.2rem 0.5rem', marginRight: '0.4rem' }}
                                      onClick={() => setSelectedNoticeId(ver.id)}
                                    >
                                      {ver.id} ({ver.sourceVersion})
                                    </button>
                                    <span>{copy.statusLabels[ver.verificationStatus]} — {ver.publicationDate}</span>
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}

                          <h3>Amendment & Verification History</h3>
                          <ul className="pcsf-timeline">
                            {timeline.map((evt, index) => (
                              <li key={`${evt.date}-${index}`}>
                                <strong>{evt.version} · {evt.eventType}</strong> ({evt.date})
                                <div style={{ fontSize: '0.88rem' }}>{evt.summary}</div>
                                <div style={{ fontSize: '0.78rem', color: '#475569' }}>
                                  Source type: {evt.actorType} {evt.sourceRef ? `· Ref: ${evt.sourceRef}` : ''}
                                </div>
                              </li>
                            ))}
                          </ul>
                        </article>
                      );
                    })()}
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 2: Road Authority Contacts & Separated Jurisdiction Rules */}
        {activeTab === 'rules' && (
          <section id="pcsf-panel-rules" role="tabpanel" aria-labelledby="pcsf-tab-rules">
            <div className="pcsf-banner">
              <strong>Jurisdiction boundary rule</strong>
              National, state, district, municipal, and agency-specific rules are kept separate below. Never assume a national policy guarantees a local repair deadline.
            </div>

            {JURISDICTION_LEVELS.map((level) => (
              <div key={level} className="pcsf-rule-section">
                <h2>{copy.jurisdictionLabels[level]} Rules & Responsibilities</h2>
                <div className="pcsf-rule-grid">
                  {groupedRules[level].map((rule) => {
                    const freshness = evaluateRecordFreshness(rule, { referenceDate, staleAfterDays });
                    return (
                      <article key={rule.id} className="pcsf-rule-card">
                        <div className="pcsf-badge-row">
                          <span className="pcsf-badge pcsf-badge-info">{copy.jurisdictionLabels[rule.jurisdictionLevel]}</span>
                          <span className={statusBadgeClass(rule.verificationStatus)}>
                            {copy.statusLabels[rule.verificationStatus]}
                          </span>
                          <span className="pcsf-badge">
                            {rule.sourceType === 'verified_source' ? 'Verified source' : 'General guidance'}
                          </span>
                          {freshness.isStale && (
                            <span className="pcsf-badge pcsf-badge-warn">Stale ({freshness.ageDays}d)</span>
                          )}
                        </div>
                        <h3 style={{ margin: '0.4rem 0 0.25rem' }}>{rule.title}</h3>
                        <p style={{ marginTop: 0 }}>{rule.summary}</p>
                        <p style={{ fontSize: '0.86rem', margin: '0.25rem 0' }}>
                          <strong>Covers:</strong> {rule.whatItCovers}
                        </p>
                        <p style={{ fontSize: '0.86rem', margin: '0.25rem 0' }}>
                          <strong>Does not cover:</strong> {rule.whatItDoesNotCover}
                        </p>
                        <p style={{ fontSize: '0.82rem', color: '#475569', margin: '0.45rem 0 0' }}>
                          Authority: {rule.issuingAuthority} · Version: {rule.sourceVersion} · Verified: {rule.lastVerifiedAt}
                        </p>
                        <a className="pcsf-link" href={rule.sourceUrl} target="_blank" rel="noopener noreferrer">
                          Official portal reference
                        </a>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}

            <h2>Verified Top-Level Official Portals</h2>
            <div className="pcsf-rule-grid">
              {OFFICIAL_PORTAL_CONTACTS.map((portal) => (
                <article key={portal.id} className="pcsf-rule-card">
                  <div className="pcsf-badge-row">
                    <span className="pcsf-badge pcsf-badge-info">{copy.jurisdictionLabels[portal.jurisdictionLevel]}</span>
                    <span className="pcsf-badge">
                      {portal.sourceType === 'verified_source' ? 'Verified source' : 'General guidance'}
                    </span>
                  </div>
                  <h3 style={{ margin: '0.35rem 0 0.2rem' }}>{portal.authorityName}</h3>
                  <p style={{ margin: '0 0 0.35rem', fontSize: '0.9rem' }}>{portal.role}</p>
                  <p style={{ margin: '0 0 0.35rem', fontSize: '0.84rem', color: '#475569' }}>{portal.note}</p>
                  <a className="pcsf-link" href={portal.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {portal.sourceUrl}
                  </a>
                  {portal.shortCode && <div><strong>Emergency short code:</strong> {portal.shortCode}</div>}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: Guided Citizen Journey & Evidence Checklist */}
        {activeTab === 'guide' && (
          <section id="pcsf-panel-guide" role="tabpanel" aria-labelledby="pcsf-tab-guide">
            <div className="pcsf-banner pcsf-banner-warn" role="note">
              <strong>User-entered preparation draft — NOT an official case status</strong>
              This wizard organizes privacy-safe facts locally in your browser so you can print or copy them when visiting the official authority portal. Never enter passwords, OTPs, Aadhaar/PAN numbers, or bank credentials.
            </div>

            {hasRecoveredDraft && (
              <div className="pcsf-banner pcsf-banner-info" role="status">
                <strong>Draft recovered from this browser</strong>
                Your previous local preparation notes were restored automatically.
              </div>
            )}

            <div className="pcsf-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <strong>Progress: Step {currentStep + 1} of {GUIDE_STEPS.length} ({progressPercent}%)</strong>
                <span>Required checklist items: {completedRequiredCount}/{requiredEvidence.length}</span>
              </div>
              <div
                className="pcsf-progress-track"
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Guided preparation progress"
              >
                <div className="pcsf-progress-fill" style={{ width: `${progressPercent}%` }} />
              </div>

              <ol className="pcsf-step-list">
                {GUIDE_STEPS.map((label, idx) => (
                  <li key={label}>
                    <button
                      type="button"
                      className={`pcsf-step-pill${idx === currentStep ? ' pcsf-step-pill-active' : ''}`}
                      onClick={() => updateDraftField('currentStep', idx)}
                    >
                      {label}
                    </button>
                  </li>
                ))}
              </ol>

              {liveSensitiveKinds.length > 0 && (
                <div className="pcsf-banner pcsf-banner-danger" role="alert">
                  <strong>Sensitive data detected — will be redacted</strong>
                  We spotted possible {liveSensitiveKinds.map((k) => k.label).join(', ')}. Please remove it. Civic Help Setu never requests personal credentials or full ID numbers.
                </div>
              )}

              {currentStep === 0 && (
                <div>
                  <h2>Step 1: Crossing location & safety check</h2>
                  <p>Stay on the safe footpath while noting the crossing name. If there is immediate danger (live wire or fallen pole), call 112 first.</p>
                  <div className="pcsf-meta-grid">
                    <div>
                      <label htmlFor="pcsf-draft-crossing" className="pcsf-label">Crossing name / intersecting roads (Required)</label>
                      <input
                        id="pcsf-draft-crossing"
                        className="pcsf-input"
                        value={draft.crossingName}
                        placeholder="e.g., Hospital Gate × Ring Road"
                        onChange={(e) => updateDraftField('crossingName', e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="pcsf-draft-landmark" className="pcsf-label">Nearest public landmark (Optional)</label>
                      <input
                        id="pcsf-draft-landmark"
                        className="pcsf-input"
                        value={draft.landmark}
                        placeholder="e.g., North bus bay"
                        onChange={(e) => updateDraftField('landmark', e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="pcsf-draft-jurisdiction" className="pcsf-label">Suspected road authority level (Required)</label>
                      <select
                        id="pcsf-draft-jurisdiction"
                        className="pcsf-select"
                        value={draft.jurisdictionLevel}
                        onChange={(e) => updateDraftField('jurisdictionLevel', e.target.value)}
                      >
                        {JURISDICTION_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>{copy.jurisdictionLabels[lvl]}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 1 && (
                <div>
                  <h2>Step 2: Fault type & evidence checklist</h2>
                  <div className="pcsf-meta-grid">
                    <div>
                      <label htmlFor="pcsf-draft-fault" className="pcsf-label">Fault type (Required)</label>
                      <select
                        id="pcsf-draft-fault"
                        className="pcsf-select"
                        value={draft.faultType}
                        onChange={(e) => updateDraftField('faultType', e.target.value)}
                      >
                        {FAULT_TYPES.map((ft) => (
                          <option key={ft} value={ft}>{copy.faultLabels[ft]}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="pcsf-draft-date" className="pcsf-label">Date observed (Required)</label>
                      <input
                        id="pcsf-draft-date"
                        type="date"
                        className="pcsf-input"
                        value={draft.observedDate}
                        onChange={(e) => updateDraftField('observedDate', e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="pcsf-draft-direction" className="pcsf-label">Affected crossing direction (Required)</label>
                      <input
                        id="pcsf-draft-direction"
                        className="pcsf-input"
                        value={draft.direction}
                        placeholder="e.g., East-to-West north crosswalk"
                        onChange={(e) => updateDraftField('direction', e.target.value)}
                      />
                    </div>
                  </div>

                  <h3>Required vs. Optional Evidence Checklist</h3>
                  {EVIDENCE_CHECKLIST.map((item) => (
                    <label key={item.id} className="pcsf-checklist-item">
                      <input
                        type="checkbox"
                        checked={draft.checkedEvidenceIds.includes(item.id)}
                        onChange={() => toggleEvidenceItem(item.id)}
                      />
                      <span>
                        <strong>{item.label}</strong>{' '}
                        <span className={item.required ? 'pcsf-badge pcsf-badge-info' : 'pcsf-badge'}>
                          {item.required ? 'Required' : 'Optional'}
                        </span>
                        <div style={{ fontSize: '0.84rem', color: '#475569' }}>{item.plainTip}</div>
                      </span>
                    </label>
                  ))}
                </div>
              )}

              {currentStep === 2 && (
                <div>
                  <h2>Step 3: Privacy-safe notes & duplicate check</h2>
                  <div className="pcsf-meta-grid">
                    <div>
                      <label htmlFor="pcsf-draft-pole" className="pcsf-label">Painted pole ID (Optional)</label>
                      <input
                        id="pcsf-draft-pole"
                        className="pcsf-input"
                        value={draft.poleId}
                        placeholder="e.g., SIG-N14"
                        onChange={(e) => updateDraftField('poleId', e.target.value)}
                      />
                    </div>
                    <div>
                      <label htmlFor="pcsf-draft-access" className="pcsf-label">Accessibility barriers observed (Optional)</label>
                      <input
                        id="pcsf-draft-access"
                        className="pcsf-input"
                        value={draft.accessibilityImpact}
                        placeholder="e.g., Temporary cone blocks curb ramp"
                        onChange={(e) => updateDraftField('accessibilityImpact', e.target.value)}
                      />
                    </div>
                  </div>
                  <label htmlFor="pcsf-draft-notes" className="pcsf-label">Additional observation notes (Optional — no personal data)</label>
                  <textarea
                    id="pcsf-draft-notes"
                    rows={3}
                    className="pcsf-textarea"
                    value={draft.notes}
                    placeholder="Describe only the signal or crossing condition. Do not type phone numbers, emails, OTPs, passwords, or ID numbers."
                    onChange={(e) => updateDraftField('notes', e.target.value)}
                  />

                  <h3>Possible Duplicate Check</h3>
                  {duplicateMatches.length === 0 ? (
                    <p style={{ color: '#475569' }}>No close duplicates found yet in sample notices or saved drafts.</p>
                  ) : (
                    <div className="pcsf-banner pcsf-banner-warn" role="status">
                      <strong>Possible matching record(s) found</strong>
                      <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                        {duplicateMatches.map((m) => (
                          <li key={m.id}>
                            {m.id} — {m.title} ({m.source === 'official_record' ? 'Existing notice' : 'Your saved draft'}, match score {Math.round(m.similarity * 100)}%)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  <h2>Step 4: Review, save local draft & print summary</h2>
                  {!draftValidation.valid && (
                    <div className="pcsf-banner pcsf-banner-danger" role="alert">
                      <strong>Complete required fields first</strong>
                      <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                        {draftValidation.errors.map((err) => (
                          <li key={err.field}>{err.message}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pcsf-controls-row pcsf-no-print" style={{ marginBottom: '0.75rem' }}>
                    <button type="button" className="pcsf-btn pcsf-btn-primary" onClick={handleSaveLocalDraft}>
                      Save local draft
                    </button>
                    <button type="button" className="pcsf-btn" onClick={handlePrint}>
                      {copy.printButton}
                    </button>
                    <button type="button" className="pcsf-btn" onClick={handleResetDraft}>
                      Clear draft
                    </button>
                  </div>

                  {draftFeedback && (
                    <div className="pcsf-banner pcsf-banner-ok" role="status">
                      {draftFeedback}
                    </div>
                  )}

                  <pre className="pcsf-pre">{printableText}</pre>

                  {savedDrafts.length > 0 && (
                    <>
                      <h3>Saved Local Drafts (User-entered — NOT Official Status)</h3>
                      <ul>
                        {savedDrafts.map((sd) => (
                          <li key={sd.id}>
                            <strong>{sd.id}</strong> — {sd.crossingName} ({copy.faultLabels[sd.faultType]}) · {sd.observedDate}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}

              <div className="pcsf-controls-row pcsf-no-print" style={{ justifyContent: 'space-between', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="pcsf-btn"
                  disabled={currentStep === 0}
                  onClick={() => updateDraftField('currentStep', Math.max(0, currentStep - 1))}
                >
                  Previous step
                </button>
                <button
                  type="button"
                  className="pcsf-btn pcsf-btn-primary"
                  disabled={currentStep >= GUIDE_STEPS.length - 1}
                  onClick={() => updateDraftField('currentStep', Math.min(GUIDE_STEPS.length - 1, currentStep + 1))}
                >
                  Next step
                </button>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: Reviewer Notes & Auditable Change History */}
        {activeTab === 'audit' && (
          <section id="pcsf-panel-audit" role="tabpanel" aria-labelledby="pcsf-tab-audit">
            <div className="pcsf-card">
              <div className="pcsf-controls-row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ margin: 0 }}>Reviewer Notes & Audit Trail</h2>
                  <p style={{ margin: '0.2rem 0 0', color: '#475569' }}>
                    Local permission preview. Only reviewer, editor, or admin roles can submit review notes; all notes are PII-redacted and labeled as user-entered.
                  </p>
                </div>
                <div>
                  <label htmlFor="pcsf-role" className="pcsf-label">Preview role</label>
                  <select
                    id="pcsf-role"
                    className="pcsf-select pcsf-inline-select"
                    value={activeRole}
                    onChange={(e) => setActiveRole(e.target.value)}
                  >
                    <option value="resident">Resident (read-only)</option>
                    <option value="reviewer">Reviewer</option>
                    <option value="editor">Editor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
              </div>

              <form onSubmit={handleReviewSubmit} style={{ marginTop: '1rem' }}>
                <div className="pcsf-meta-grid">
                  <div>
                    <label htmlFor="pcsf-review-category" className="pcsf-label">Review flag category</label>
                    <select
                      id="pcsf-review-category"
                      className="pcsf-select"
                      value={reviewCategory}
                      onChange={(e) => setReviewCategory(e.target.value)}
                    >
                      <option value="stale_verification">Stale source check</option>
                      <option value="conflicting_notice">Conflicting notice</option>
                      <option value="superseded_link">Superseded link update</option>
                      <option value="incomplete_metadata">Incomplete metadata</option>
                      <option value="source_unavailable">Source unavailable</option>
                    </select>
                  </div>
                  <div>
                    <label className="pcsf-label">Active record</label>
                    <div style={{ paddingTop: '0.5rem', fontWeight: 700 }}>{activeNotice?.id || 'GENERAL'}</div>
                  </div>
                </div>
                <label htmlFor="pcsf-review-note" className="pcsf-label">Reviewer note (automatically redacted)</label>
                <textarea
                  id="pcsf-review-note"
                  rows={2}
                  className="pcsf-textarea"
                  value={reviewText}
                  placeholder="Explain what needs verification. Do not enter personal phone numbers, emails, OTPs, or IDs."
                  onChange={(e) => setReviewText(e.target.value)}
                />
                <div style={{ marginTop: '0.6rem' }}>
                  <button
                    type="submit"
                    className="pcsf-btn pcsf-btn-primary"
                    disabled={!canPerformAction(activeRole, 'add_reviewer_note')}
                  >
                    Record review note
                  </button>
                  {!canPerformAction(activeRole, 'add_reviewer_note') && (
                    <span style={{ marginLeft: '0.65rem', fontSize: '0.84rem', color: '#475569' }}>
                      Switch preview role to Reviewer or higher to add a note.
                    </span>
                  )}
                </div>
                {reviewFeedback && (
                  <p role="status" style={{ marginTop: '0.5rem', fontWeight: 600 }}>
                    {reviewFeedback}
                  </p>
                )}
              </form>

              {reviewerNotes.length > 0 && (
                <>
                  <h3>Submitted Reviewer Notes (User-entered)</h3>
                  <ul>
                    {reviewerNotes.map((rn) => (
                      <li key={rn.id}>
                        <strong>{rn.recordId}</strong> [{rn.category}] by {rn.actorRole}: {rn.text}
                        <span className="pcsf-badge pcsf-badge-warn" style={{ marginLeft: '0.4rem' }}>
                          User-entered — not official
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <h3>Auditable Change History</h3>
              <ul className="pcsf-timeline">
                {auditLog.map((entry) => (
                  <li key={entry.id}>
                    <strong>{entry.id} · {entry.action}</strong> ({entry.recordId}) — {entry.timestamp}
                    <div>{entry.summary}</div>
                    <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                      Actor: {entry.actorLabel} · Classification: {entry.sourceClassification}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* TAB 5: Plain-Language Glossary */}
        {activeTab === 'glossary' && (
          <section id="pcsf-panel-glossary" role="tabpanel" aria-labelledby="pcsf-tab-glossary">
            <h2>Plain-Language Guide to Official Terms</h2>
            <div className="pcsf-rule-grid">
              {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                <article key={entry.term} className="pcsf-rule-card">
                  <h3 style={{ margin: '0 0 0.35rem' }}>{entry.term}</h3>
                  <p style={{ margin: 0 }}>{entry.plainExplanation}</p>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
