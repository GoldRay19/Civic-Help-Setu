import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CONSULTATION_LABELS,
  CONSULTATION_STATUSES,
  HEALTH_FLAG_LABELS,
  JURISDICTION_LEVELS,
  JURISDICTION_META,
  PERMIT_CHANGE_LABELS,
  PERMIT_CHANGE_TYPES,
  RECORD_ORIGIN_LABELS,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
} from './schemas.js';
import {
  canPerform,
  detectSensitiveData,
  ROLE_LABELS,
  ROLES,
} from './privacy.js';
import {
  CITIZEN_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  getLocaleCopy,
  PLAIN_LANGUAGE_GLOSSARY,
  SUPPORTED_LOCALES,
} from './i18n.js';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_NOTICE_RECORDS,
  INITIAL_REVIEWER_NOTES,
  JURISDICTION_RULES,
  REFERENCE_CLOCK_MS,
} from './catalog.js';
import {
  addReviewerNote,
  buildRedactedTextSummary,
  buildSeriesHistory,
  computeJourneyProgress,
  computeSummaryKpis,
  exportPublicRecordsCsv,
  exportPublicRecordsJson,
  filterRecords,
  submitDraftNotice,
  updateRecordVerificationStatus,
} from './explorerEngine.js';
import {
  clearCitizenDraft,
  clearWorkspaceState,
  loadCitizenDraft,
  loadWorkspaceState,
  saveCitizenDraft,
  saveWorkspaceState,
} from './storage.js';
import './explorer.css';

const TAB_KEYS = ['explorer', 'journey', 'rules', 'review'];

const EMPTY_FILTERS = {
  query: '',
  jurisdictionLevel: 'all',
  changeType: 'all',
  consultationStatus: 'all',
  healthFlag: 'all',
  authority: 'all',
  showSuperseded: true,
};

const EMPTY_DRAFT_FORM = {
  referenceCode: '',
  title: '',
  routeCorridor: '',
  jurisdictionLevel: 'district',
  jurisdictionLabel: '',
  districtOrCity: '',
  issuingAuthority: '',
  changeType: 'route_extension',
  consultationStatus: 'not_specified',
  publishedDate: '',
  effectiveDate: '',
  consultationOpenDate: '',
  consultationCloseDate: '',
  sourceUrl: '',
  sourceUnavailable: false,
  summary: '',
  affectedStopsText: '',
};

function getHealthBadgeClass(flag) {
  if (flag === 'fresh') return 'brpce-badge brpce-badge-fresh';
  if (flag === 'review_soon' || flag === 'stale' || flag === 'expired_window') {
    return 'brpce-badge brpce-badge-warning';
  }
  if (flag === 'conflicting' || flag === 'unavailable' || flag === 'incomplete') {
    return 'brpce-badge brpce-badge-danger';
  }
  return 'brpce-badge brpce-badge-muted';
}

function downloadFile(filename, content, mimeType) {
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
  } catch {
    // Safely ignore download errors in headless/test environments
  }
}

export default function BusRoutePermitConsultationExplorer({
  loadCatalog = null,
  referenceNow = REFERENCE_CLOCK_MS,
  initialPhase = 'ready',
}) {
  const [phase, setPhase] = useState(initialPhase);
  const [locale, setLocale] = useState('en');
  const [showPlainLanguage, setShowPlainLanguage] = useState(true);
  const [activeTab, setActiveTab] = useState('explorer');
  const [actorRole, setActorRole] = useState(ROLES.RESIDENT);
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false,
  );
  const [simulateOffline, setSimulateOffline] = useState(false);

  const [initialWorkspace] = useState(() =>
    loadWorkspaceState({
      records: INITIAL_NOTICE_RECORDS,
      reviewerNotes: INITIAL_REVIEWER_NOTES,
      auditLog: INITIAL_AUDIT_LOG,
    }),
  );
  const [records, setRecords] = useState(initialWorkspace.records);
  const [reviewerNotes, setReviewerNotes] = useState(initialWorkspace.reviewerNotes);
  const [auditLog, setAuditLog] = useState(initialWorkspace.auditLog);

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selectedNoticeId, setSelectedNoticeId] = useState(
    () => initialWorkspace.records[0]?.id || '',
  );

  // Citizen journey + draft recovery state
  const [recoveredDraft, setRecoveredDraft] = useState(() => loadCitizenDraft());
  const [draftBannerOpen, setDraftBannerOpen] = useState(() => Boolean(loadCitizenDraft()));
  const [completedSteps, setCompletedSteps] = useState(() => recoveredDraft?.completedSteps || []);
  const [checkedEvidence, setCheckedEvidence] = useState(
    () => recoveredDraft?.checkedEvidence || [],
  );
  const [userNotes, setUserNotes] = useState(() => recoveredDraft?.userNotes || '');
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Submission / review forms
  const [draftForm, setDraftForm] = useState(EMPTY_DRAFT_FORM);
  const [submitResult, setSubmitResult] = useState(null);
  const [allowDuplicateOverride, setAllowDuplicateOverride] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [noteType, setNoteType] = useState('verification_note');
  const [reviewMessage, setReviewMessage] = useState('');
  const [statusTarget, setStatusTarget] = useState('verified');
  const [statusReason, setStatusReason] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const tabRefs = useRef({});
  const copy = getLocaleCopy(locale);
  const effectivelyOffline = isOffline || simulateOffline;

  useEffect(() => {
    function handleOnline() {
      setIsOffline(false);
    }
    function handleOffline() {
      setIsOffline(true);
    }
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Optional async catalog load when caller provides loadCatalog
  const retryLoad = async () => {
    setPhase('loading');
    setAnnouncement(copy.states.loading);
    try {
      if (typeof loadCatalog === 'function') {
        const data = await loadCatalog();
        const loadedRecords = Array.isArray(data?.records) ? data.records : [];
        setRecords(loadedRecords);
        setSelectedNoticeId(loadedRecords[0]?.id || '');
        setPhase(loadedRecords.length ? 'ready' : 'empty');
      } else {
        setRecords(INITIAL_NOTICE_RECORDS);
        setSelectedNoticeId(INITIAL_NOTICE_RECORDS[0]?.id || '');
        setPhase('ready');
      }
      setAnnouncement('Catalog loaded.');
    } catch {
      setPhase('error');
      setAnnouncement(copy.states.error);
    }
  };

  useEffect(() => {
    if (typeof loadCatalog === 'function' && initialPhase === 'loading') {
      retryLoad();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist workspace mutations locally
  useEffect(() => {
    if (phase === 'ready') {
      saveWorkspaceState({ records, reviewerNotes, auditLog });
    }
  }, [records, reviewerNotes, auditLog, phase]);

  // Persist citizen draft locally with automatic PII redaction
  useEffect(() => {
    const hasDraft =
      completedSteps.length > 0 || checkedEvidence.length > 0 || userNotes.trim().length > 0;
    if (hasDraft) {
      saveCitizenDraft({ selectedNoticeId, completedSteps, checkedEvidence, userNotes });
    }
  }, [selectedNoticeId, completedSteps, checkedEvidence, userNotes]);

  const kpis = useMemo(
    () => computeSummaryKpis(records, referenceNow),
    [records, referenceNow],
  );

  const authorities = useMemo(
    () => Array.from(new Set(records.map((r) => r.issuingAuthority))).sort(),
    [records],
  );

  const filteredRecords = useMemo(
    () => filterRecords(records, filters, referenceNow),
    [records, filters, referenceNow],
  );

  const activeRecord = useMemo(() => {
    const inFiltered = filteredRecords.find((r) => r.id === selectedNoticeId);
    if (inFiltered) return inFiltered;
    return filteredRecords[0] || null;
  }, [filteredRecords, selectedNoticeId]);

  const seriesHistory = useMemo(
    () => (activeRecord ? buildSeriesHistory(records, activeRecord.seriesId) : []),
    [records, activeRecord],
  );

  const activeNotes = useMemo(
    () => reviewerNotes.filter((n) => n.recordId === activeRecord?.id),
    [reviewerNotes, activeRecord],
  );

  const journeyProgress = useMemo(
    () => computeJourneyProgress(completedSteps, checkedEvidence),
    [completedSteps, checkedEvidence],
  );

  const userNotesSensitiveFindings = useMemo(() => detectSensitiveData(userNotes), [userNotes]);

  const summaryText = useMemo(
    () =>
      buildRedactedTextSummary({
        record: activeRecord,
        completedSteps,
        checkedEvidence,
        userNotes,
        now: referenceNow,
      }),
    [activeRecord, completedSteps, checkedEvidence, userNotes, referenceNow],
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return PLAIN_LANGUAGE_GLOSSARY;
    return PLAIN_LANGUAGE_GLOSSARY.filter((entry) =>
      `${entry.term} ${entry.plain} ${entry.hiPlain}`.toLowerCase().includes(q),
    );
  }, [glossaryQuery]);

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    else return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  };

  const toggleStep = (id) => {
    setCompletedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleEvidence = (id) => {
    setCheckedEvidence((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handlePrint = () => {
    document.body.classList.add('printing-brpce');
    try {
      window.print();
    } finally {
      document.body.classList.remove('printing-brpce');
    }
    setAnnouncement('Opened printable preparation summary.');
  };

  const handleDraftSubmit = (event) => {
    event.preventDefault();
    const stops = draftForm.affectedStopsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const outcome = submitDraftNotice({
      candidate: {
        ...draftForm,
        affectedStops: stops,
        lastVerifiedAt: draftForm.sourceUrl ? new Date(referenceNow).toISOString() : '',
      },
      existingRecords: records,
      actorRole,
      allowDuplicate: allowDuplicateOverride,
      now: referenceNow,
    });

    setSubmitResult(outcome);
    if (outcome.ok) {
      setRecords((prev) => [outcome.record, ...prev]);
      setAuditLog((prev) => [outcome.auditEntry, ...prev]);
      setSelectedNoticeId(outcome.record.id);
      setDraftForm(EMPTY_DRAFT_FORM);
      setAllowDuplicateOverride(false);
      setAnnouncement(
        `Draft notice ${outcome.record.referenceCode} saved.${
          outcome.wasRedacted ? ' Sensitive text was redacted.' : ''
        }`,
      );
    } else {
      setAnnouncement(outcome.error || 'Could not save draft notice.');
    }
  };

  const handleAddReviewerNote = (event) => {
    event.preventDefault();
    if (!activeRecord) return;
    const outcome = addReviewerNote({
      notes: reviewerNotes,
      recordId: activeRecord.id,
      actorRole,
      noteType,
      text: noteInput,
      now: referenceNow,
    });
    if (!outcome.ok) {
      setReviewMessage(outcome.error);
      setAnnouncement(outcome.error);
      return;
    }
    setReviewerNotes(outcome.notes);
    setAuditLog((prev) => [outcome.auditEntry, ...prev]);
    setNoteInput('');
    const msg = outcome.wasRedacted
      ? 'Reviewer note added (detected sensitive values were redacted).'
      : 'Reviewer note added to the audit trail.';
    setReviewMessage(msg);
    setAnnouncement(msg);
  };

  const handleStatusUpdate = (event) => {
    event.preventDefault();
    if (!activeRecord) return;
    const outcome = updateRecordVerificationStatus({
      records,
      recordId: activeRecord.id,
      actorRole,
      nextStatus: statusTarget,
      reason: statusReason,
      now: referenceNow,
    });
    if (!outcome.ok) {
      setReviewMessage(outcome.error);
      setAnnouncement(outcome.error);
      return;
    }
    setRecords(outcome.records);
    setAuditLog((prev) => [outcome.auditEntry, ...prev]);
    setStatusReason('');
    const msg = `Verification status updated to ${VERIFICATION_LABELS[statusTarget]}.`;
    setReviewMessage(msg);
    setAnnouncement(msg);
  };

  const handleDiscardDraft = () => {
    clearCitizenDraft();
    setRecoveredDraft(null);
    setDraftBannerOpen(false);
    setCompletedSteps([]);
    setCheckedEvidence([]);
    setUserNotes('');
    setAnnouncement('Local draft discarded.');
  };

  const handleResetWorkspace = () => {
    clearWorkspaceState();
    clearCitizenDraft();
    setRecords(INITIAL_NOTICE_RECORDS);
    setReviewerNotes(INITIAL_REVIEWER_NOTES);
    setAuditLog(INITIAL_AUDIT_LOG);
    setSelectedNoticeId(INITIAL_NOTICE_RECORDS[0]?.id || '');
    setFilters(EMPTY_FILTERS);
    setCompletedSteps([]);
    setCheckedEvidence([]);
    setUserNotes('');
    setDraftBannerOpen(false);
    setSubmitResult(null);
    setReviewMessage('Local workspace reset to baseline catalog.');
    setAnnouncement('Local workspace reset.');
  };

  const safePortalUrl = (raw) => safeHttpUrl(raw);

  return (
    <main className="brpce-root" lang={locale} aria-labelledby="brpce-main-title">
      <header className="brpce-header">
        <p className="brpce-eyebrow">{copy.eyebrow}</p>
        <h1 id="brpce-main-title" className="brpce-title">
          {copy.title}
        </h1>
        <p className="brpce-subtitle">{copy.subtitle}</p>
      </header>

      <section className="brpce-banner-grid" aria-label="Platform disclosures">
        <div className="brpce-banner brpce-banner-warning" role="note">
          <strong>{copy.disclaimerTitle}</strong>
          <span>{copy.disclaimerBody}</span>
        </div>
        <div className="brpce-banner brpce-banner-privacy" role="note">
          <strong>{copy.privacyTitle}</strong>
          <span>{copy.privacyBody}</span>
        </div>
      </section>

      {effectivelyOffline && (
        <div className="brpce-banner brpce-banner-offline" role="alert">
          <strong>Offline Mode</strong>
          <span>{copy.offlineBanner}</span>
        </div>
      )}

      {draftBannerOpen && recoveredDraft && (
        <div className="brpce-banner brpce-banner-draft" role="status">
          <div>
            <strong>Draft Recovered</strong>
            <span>{copy.labels.draftRecovered}</span>
          </div>
          <div className="brpce-toolbar-group">
            <button
              type="button"
              className="brpce-btn brpce-btn-primary"
              onClick={() => {
                setDraftBannerOpen(false);
                setActiveTab('journey');
                setAnnouncement('Restored local draft in Guided Journey.');
              }}
            >
              {copy.labels.restoreDraft}
            </button>
            <button type="button" className="brpce-btn" onClick={handleDiscardDraft}>
              {copy.labels.discardDraft}
            </button>
          </div>
        </div>
      )}

      <div className="brpce-toolbar">
        <div className="brpce-toolbar-group">
          <div className="brpce-inline-field">
            <label htmlFor="brpce-locale">{copy.labels.language}</label>
            <select
              id="brpce-locale"
              className="brpce-select"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
            >
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.label}
                </option>
              ))}
            </select>
          </div>

          <label className="brpce-inline-field">
            <input
              type="checkbox"
              checked={showPlainLanguage}
              onChange={(e) => setShowPlainLanguage(e.target.checked)}
            />
            <span>{copy.labels.plainLanguage}</span>
          </label>

          <label className="brpce-inline-field">
            <input
              type="checkbox"
              checked={simulateOffline}
              onChange={(e) => setSimulateOffline(e.target.checked)}
            />
            <span>Preview offline state</span>
          </label>
        </div>

        <div className="brpce-toolbar-group">
          <div className="brpce-inline-field">
            <label htmlFor="brpce-role">Role</label>
            <select
              id="brpce-role"
              className="brpce-select"
              value={actorRole}
              onChange={(e) => {
                setActorRole(e.target.value);
                setAnnouncement(`Switched active role view to ${e.target.value}.`);
              }}
            >
              {Object.values(ROLES).map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="brpce-btn" onClick={handleResetWorkspace}>
            {copy.labels.clearAllData}
          </button>
        </div>
      </div>

      <p className="brpce-status-line" role="status" aria-live="polite">
        {announcement || copy.labels.noLiveStatus}
      </p>

      {phase === 'loading' && (
        <section className="brpce-card" aria-busy="true" role="status">
          <p>{copy.states.loading}</p>
        </section>
      )}

      {phase === 'error' && (
        <section className="brpce-alert" role="alert">
          <p>{copy.states.error}</p>
          <button type="button" className="brpce-btn brpce-btn-primary" onClick={retryLoad}>
            {copy.states.retry}
          </button>
        </section>
      )}

      {phase === 'empty' && (
        <section className="brpce-card" role="status">
          <p>No records are currently loaded in the catalog.</p>
          <button type="button" className="brpce-btn brpce-btn-primary" onClick={retryLoad}>
            {copy.states.retry}
          </button>
        </section>
      )}

      {phase === 'ready' && (
        <>
          <div
            className="brpce-tablist"
            role="tablist"
            aria-label="Route permit explorer sections"
          >
            {TAB_KEYS.map((key, index) => (
              <button
                key={key}
                ref={(el) => {
                  tabRefs.current[key] = el;
                }}
                id={`brpce-tab-${key}`}
                type="button"
                role="tab"
                className="brpce-tab"
                aria-selected={activeTab === key}
                aria-controls={`brpce-panel-${key}`}
                tabIndex={activeTab === key ? 0 : -1}
                onClick={() => setActiveTab(key)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[key]}
              </button>
            ))}
          </div>

          {activeTab === 'explorer' && (
            <section
              id="brpce-panel-explorer"
              role="tabpanel"
              aria-labelledby="brpce-tab-explorer"
            >
              <div className="brpce-kpi-grid" aria-label="Catalog summary metrics">
                <div className="brpce-kpi">
                  <span className="brpce-kpi-value">{kpis.total}</span>
                  <span className="brpce-kpi-label">Total records</span>
                </div>
                <div className="brpce-kpi">
                  <span className="brpce-kpi-value">{kpis.freshCount}</span>
                  <span className="brpce-kpi-label">Fresh (&le;90 days)</span>
                </div>
                <div className="brpce-kpi">
                  <span className="brpce-kpi-value">{kpis.listedOpenWindowCount}</span>
                  <span className="brpce-kpi-label">Listed open windows</span>
                </div>
                <div className="brpce-kpi">
                  <span className="brpce-kpi-value">{kpis.flaggedCount}</span>
                  <span className="brpce-kpi-label">Flagged for review</span>
                </div>
                <div className="brpce-kpi">
                  <span className="brpce-kpi-value">{kpis.supersededCount}</span>
                  <span className="brpce-kpi-label">Superseded versions</span>
                </div>
              </div>

              <div
                className="brpce-jurisdiction-chips"
                role="group"
                aria-label="Filter by jurisdiction tier"
              >
                <button
                  type="button"
                  className="brpce-chip"
                  aria-pressed={filters.jurisdictionLevel === 'all'}
                  onClick={() => setFilters((f) => ({ ...f, jurisdictionLevel: 'all' }))}
                >
                  All tiers ({kpis.total})
                </button>
                {JURISDICTION_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    className="brpce-chip"
                    aria-pressed={filters.jurisdictionLevel === level}
                    onClick={() => setFilters((f) => ({ ...f, jurisdictionLevel: level }))}
                  >
                    {JURISDICTION_META[level].label} ({kpis.byJurisdiction[level] || 0})
                  </button>
                ))}
              </div>

              <div className="brpce-filters">
                <div className="brpce-field">
                  <label htmlFor="brpce-search">Search notices or stops</label>
                  <input
                    id="brpce-search"
                    type="search"
                    className="brpce-input"
                    value={filters.query}
                    placeholder="Route, stop, RTA, reference…"
                    onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  />
                </div>
                <div className="brpce-field">
                  <label htmlFor="brpce-change-type">Permit change type</label>
                  <select
                    id="brpce-change-type"
                    className="brpce-select"
                    value={filters.changeType}
                    onChange={(e) => setFilters((f) => ({ ...f, changeType: e.target.value }))}
                  >
                    <option value="all">All types</option>
                    {PERMIT_CHANGE_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {PERMIT_CHANGE_LABELS[type]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="brpce-field">
                  <label htmlFor="brpce-consult-status">Consultation status</label>
                  <select
                    id="brpce-consult-status"
                    className="brpce-select"
                    value={filters.consultationStatus}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, consultationStatus: e.target.value }))
                    }
                  >
                    <option value="all">All statuses</option>
                    {CONSULTATION_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {CONSULTATION_LABELS[status]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="brpce-field">
                  <label htmlFor="brpce-health-flag">Source health / flag</label>
                  <select
                    id="brpce-health-flag"
                    className="brpce-select"
                    value={filters.healthFlag}
                    onChange={(e) => setFilters((f) => ({ ...f, healthFlag: e.target.value }))}
                  >
                    <option value="all">All flags</option>
                    {Object.entries(HEALTH_FLAG_LABELS).map(([flag, label]) => (
                      <option key={flag} value={flag}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="brpce-field">
                  <label htmlFor="brpce-authority">Issuing authority</label>
                  <select
                    id="brpce-authority"
                    className="brpce-select"
                    value={filters.authority}
                    onChange={(e) => setFilters((f) => ({ ...f, authority: e.target.value }))}
                  >
                    <option value="all">All authorities</option>
                    {authorities.map((auth) => (
                      <option key={auth} value={auth}>
                        {auth}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="brpce-field" style={{ justifyContent: 'flex-end' }}>
                  <label className="brpce-inline-field">
                    <input
                      type="checkbox"
                      checked={filters.showSuperseded}
                      onChange={(e) =>
                        setFilters((f) => ({ ...f, showSuperseded: e.target.checked }))
                      }
                    />
                    <span>Show superseded</span>
                  </label>
                  <button
                    type="button"
                    className="brpce-btn"
                    onClick={() => {
                      setFilters(EMPTY_FILTERS);
                      setAnnouncement('Filters reset.');
                    }}
                  >
                    {copy.labels.resetFilters}
                  </button>
                </div>
              </div>

              {filteredRecords.length === 0 ? (
                <div className="brpce-card" role="status">
                  <p>{copy.states.empty}</p>
                  <button
                    type="button"
                    className="brpce-btn"
                    onClick={() => setFilters(EMPTY_FILTERS)}
                  >
                    {copy.labels.resetFilters}
                  </button>
                </div>
              ) : (
                <div className="brpce-layout">
                  <div className="brpce-list" role="region" aria-label="Matching route permit notices">
                    {filteredRecords.map((item) => {
                      const isSelected = activeRecord?.id === item.id;
                      return (
                        <article
                          key={item.id}
                          className={`brpce-card ${isSelected ? 'brpce-card-selected' : ''}`}
                        >
                          <div className="brpce-card-header">
                            <span className="brpce-badge brpce-badge-jurisdiction">
                              {JURISDICTION_META[item.jurisdictionLevel]?.label}
                            </span>
                            <span className={getHealthBadgeClass(item.health.primaryFlag)}>
                              {HEALTH_FLAG_LABELS[item.health.primaryFlag]}
                            </span>
                          </div>
                          <h2 className="brpce-card-title">{item.title}</h2>
                          <p className="brpce-meta">
                            <strong>{item.referenceCode}</strong> · v{item.version} ·{' '}
                            {item.routeCorridor}
                          </p>
                          <p className="brpce-meta">{item.issuingAuthority}</p>
                          <div className="brpce-badges">
                            <span className="brpce-badge brpce-badge-origin">
                              {RECORD_ORIGIN_LABELS[item.recordOrigin]}
                            </span>
                            <span className="brpce-badge brpce-badge-muted">
                              {CONSULTATION_LABELS[item.consultationStatus]}
                            </span>
                            {item.possibleDuplicates?.length > 0 && (
                              <span className="brpce-badge brpce-badge-warning">
                                Possible duplicate
                              </span>
                            )}
                          </div>
                          <div className="brpce-actions">
                            <button
                              type="button"
                              className={`brpce-btn ${isSelected ? 'brpce-btn-primary' : ''}`}
                              aria-pressed={isSelected}
                              onClick={() => {
                                setSelectedNoticeId(item.id);
                                setAnnouncement(`Selected notice ${item.referenceCode}.`);
                              }}
                            >
                              {isSelected ? 'Viewing details' : 'Inspect notice'}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>

                  {activeRecord && (
                    <aside
                      className="brpce-detail-panel"
                      aria-label={`Details for ${activeRecord.referenceCode}`}
                    >
                      <div>
                        <p className="brpce-eyebrow">
                          {JURISDICTION_META[activeRecord.jurisdictionLevel]?.label} ·{' '}
                          {activeRecord.jurisdictionLabel}
                        </p>
                        <h2 style={{ margin: '0.25rem 0' }}>{activeRecord.title}</h2>
                        <div className="brpce-badges">
                          <span className={getHealthBadgeClass(activeRecord.health.primaryFlag)}>
                            {HEALTH_FLAG_LABELS[activeRecord.health.primaryFlag]}
                          </span>
                          <span className="brpce-badge brpce-badge-origin">
                            {RECORD_ORIGIN_LABELS[activeRecord.recordOrigin]}
                          </span>
                          <span className="brpce-badge brpce-badge-muted">
                            {VERIFICATION_LABELS[activeRecord.verificationStatus]}
                          </span>
                        </div>
                      </div>

                      <div className="brpce-subpanel brpce-subpanel-official">
                        <h3>{copy.labels.officialSection}</h3>
                        <dl className="brpce-dl">
                          <dt>Reference / Version</dt>
                          <dd>
                            {activeRecord.referenceCode} (v{activeRecord.version})
                          </dd>
                          <dt>Issuing Authority</dt>
                          <dd>{activeRecord.issuingAuthority}</dd>
                          <dt>Change Type</dt>
                          <dd>{PERMIT_CHANGE_LABELS[activeRecord.changeType]}</dd>
                          <dt>Published Date</dt>
                          <dd>{activeRecord.publishedDate || 'Not published'}</dd>
                          <dt>Effective Date</dt>
                          <dd>{activeRecord.effectiveDate || 'Not published'}</dd>
                          <dt>Consultation Window</dt>
                          <dd>
                            {activeRecord.consultationOpenDate || 'Not published'} &rarr;{' '}
                            {activeRecord.consultationCloseDate || 'Not published'}
                          </dd>
                          <dt>Last Verified</dt>
                          <dd>
                            {activeRecord.lastVerifiedAt || 'Not verified'}
                            {activeRecord.health.ageDays !== null
                              ? ` (${activeRecord.health.ageDays} days ago)`
                              : ''}
                          </dd>
                          <dt>Source URL</dt>
                          <dd>
                            {activeRecord.sourceUnavailable ? (
                              <strong>Unavailable — check authority directly</strong>
                            ) : safePortalUrl(activeRecord.sourceUrl) ? (
                              <a
                                className="brpce-link"
                                href={safePortalUrl(activeRecord.sourceUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {activeRecord.sourceTitle || activeRecord.sourceUrl} &nearr;
                              </a>
                            ) : (
                              <span>Not published</span>
                            )}
                          </dd>
                        </dl>
                        {activeRecord.health.reasons.length > 0 && (
                          <ul className="brpce-diff-list">
                            {activeRecord.health.reasons.map((reason) => (
                              <li key={reason}>{reason}</li>
                            ))}
                          </ul>
                        )}
                        {activeRecord.conflictSummary && (
                          <p className="brpce-alert">
                            <strong>Conflict flagged:</strong> {activeRecord.conflictSummary}
                          </p>
                        )}
                      </div>

                      <div className="brpce-subpanel">
                        <h3>Summary &amp; Affected Stops</h3>
                        <p style={{ margin: '0.25rem 0' }}>{activeRecord.summary}</p>
                        {activeRecord.affectedStops?.length > 0 ? (
                          <p className="brpce-meta">
                            <strong>Stops listed:</strong> {activeRecord.affectedStops.join(' · ')}
                          </p>
                        ) : (
                          <p className="brpce-meta">No specific stop list published on this entry.</p>
                        )}
                      </div>

                      {activeRecord.authorityResponseSummary && (
                        <div className="brpce-subpanel brpce-subpanel-official">
                          <h3>{copy.labels.authorityResponse}</h3>
                          <p style={{ margin: 0 }}>{activeRecord.authorityResponseSummary}</p>
                        </div>
                      )}

                      {showPlainLanguage && (
                        <div className="brpce-subpanel brpce-subpanel-guidance">
                          <h3>{copy.labels.guidanceSection}</h3>
                          <p style={{ margin: 0 }}>{activeRecord.plainGuidance}</p>
                        </div>
                      )}

                      <div className="brpce-subpanel">
                        <h3>
                          {copy.labels.amendmentHistory} ({seriesHistory.length})
                        </h3>
                        {seriesHistory.map(({ record: ver, diffsFromPrevious }) => (
                          <div key={ver.id} style={{ marginTop: '0.5rem' }}>
                            <p style={{ margin: 0, fontSize: '0.88rem' }}>
                              <strong>
                                v{ver.version} · {ver.referenceCode}
                              </strong>{' '}
                              ({VERIFICATION_LABELS[ver.verificationStatus]})
                            </p>
                            {diffsFromPrevious.length > 0 && (
                              <ul className="brpce-diff-list">
                                {diffsFromPrevious.map((d) => (
                                  <li key={d.field}>
                                    <strong>{d.label}:</strong> {d.before} &rarr; {d.after}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="brpce-subpanel brpce-subpanel-user">
                        <h3>Reviewer Notes ({activeNotes.length})</h3>
                        {activeNotes.length === 0 ? (
                          <p className="brpce-meta">No reviewer notes recorded for this notice yet.</p>
                        ) : (
                          <ul className="brpce-diff-list">
                            {activeNotes.map((note) => (
                              <li key={note.id}>
                                <strong>[{note.authorRole}]</strong> {note.text} (
                                {note.createdAt.slice(0, 10)})
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="brpce-actions">
                        <button
                          type="button"
                          className="brpce-btn brpce-btn-primary"
                          onClick={() => setActiveTab('journey')}
                        >
                          Open Guided Journey
                        </button>
                        <button type="button" className="brpce-btn" onClick={handlePrint}>
                          {copy.labels.printSummary}
                        </button>
                      </div>
                    </aside>
                  )}
                </div>
              )}
            </section>
          )}

          {activeTab === 'journey' && (
            <section
              id="brpce-panel-journey"
              role="tabpanel"
              aria-labelledby="brpce-tab-journey"
            >
              <div className="brpce-card" style={{ marginBottom: '1rem' }}>
                <h2 style={{ marginTop: 0 }}>
                  Preparation Progress: {journeyProgress.overallPercent}%
                </h2>
                <div
                  className="brpce-progress-track"
                  role="progressbar"
                  aria-valuenow={journeyProgress.overallPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Citizen journey and evidence progress"
                >
                  <div
                    className="brpce-progress-fill"
                    style={{ width: `${journeyProgress.overallPercent}%` }}
                  />
                </div>
                <p className="brpce-meta">
                  Steps: {journeyProgress.stepsDone}/{journeyProgress.stepsTotal} · Required
                  evidence: {journeyProgress.requiredDone}/{journeyProgress.requiredTotal} ·
                  Optional evidence: {journeyProgress.optionalDone}/{journeyProgress.optionalTotal}
                </p>
                {activeRecord && (
                  <p className="brpce-meta">
                    Selected reference: <strong>{activeRecord.referenceCode}</strong> —{' '}
                    {activeRecord.routeCorridor}
                  </p>
                )}
              </div>

              <div className="brpce-grid-2">
                <div className="brpce-card">
                  <h2 style={{ marginTop: 0 }}>Plain-Language Citizen Steps</h2>
                  <ul className="brpce-checklist">
                    {CITIZEN_JOURNEY_STEPS.map((step, idx) => (
                      <li key={step.id}>
                        <label className="brpce-check-item">
                          <input
                            type="checkbox"
                            checked={completedSteps.includes(step.id)}
                            onChange={() => toggleStep(step.id)}
                          />
                          <span>
                            <strong>
                              {idx + 1}. {locale === 'hi' ? step.hiTitle : step.title}
                            </strong>
                            <span className="brpce-meta" style={{ display: 'block' }}>
                              {locale === 'hi' ? step.hiDetail : step.plainDetail}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="brpce-card">
                  <h2 style={{ marginTop: 0 }}>Required vs. Optional Evidence</h2>
                  <ul className="brpce-checklist">
                    {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                      <li key={item.id}>
                        <label className="brpce-check-item">
                          <input
                            type="checkbox"
                            checked={checkedEvidence.includes(item.id)}
                            onChange={() => toggleEvidence(item.id)}
                          />
                          <span>
                            <strong>{item.label}</strong>{' '}
                            <span
                              className={`brpce-badge ${
                                item.required ? 'brpce-badge-warning' : 'brpce-badge-muted'
                              }`}
                            >
                              {item.required ? 'Required' : 'Optional'}
                            </span>
                            <span className="brpce-meta" style={{ display: 'block' }}>
                              {item.note}
                            </span>
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="brpce-card brpce-subpanel-user" style={{ marginTop: '1rem' }}>
                <div className="brpce-card-header">
                  <h2 style={{ margin: 0 }}>{copy.labels.userNotesSection}</h2>
                  <span className="brpce-badge brpce-badge-warning">
                    Local Browser Only — Not Official Case Status
                  </span>
                </div>
                <div className="brpce-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="brpce-user-notes">
                    Personal preparation notes (auto-saved as local draft; PII auto-redacted)
                  </label>
                  <textarea
                    id="brpce-user-notes"
                    className="brpce-textarea"
                    maxLength={1200}
                    value={userNotes}
                    placeholder="Example: Compare stop list with District Hospital link; confirm hearing date on official RTA board."
                    onChange={(e) => setUserNotes(e.target.value)}
                  />
                </div>
                {userNotesSensitiveFindings.length > 0 && (
                  <p className="brpce-alert" role="alert">
                    Sensitive pattern detected ({userNotesSensitiveFindings.join(', ')}). Values
                    are automatically redacted in saved drafts, prints, and exports. Do not enter
                    personal IDs or credentials.
                  </p>
                )}
                <div className="brpce-actions">
                  <button type="button" className="brpce-btn brpce-btn-primary" onClick={handlePrint}>
                    {copy.labels.printSummary}
                  </button>
                  <button
                    type="button"
                    className="brpce-btn"
                    onClick={() => {
                      downloadFile(
                        'bus-route-permit-preparation-summary.txt',
                        summaryText,
                        'text/plain;charset=utf-8',
                      );
                      setAnnouncement('Downloaded redacted plain-text preparation summary.');
                    }}
                  >
                    {copy.labels.downloadSummary}
                  </button>
                  <button type="button" className="brpce-btn" onClick={handleDiscardDraft}>
                    {copy.labels.discardDraft}
                  </button>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'rules' && (
            <section id="brpce-panel-rules" role="tabpanel" aria-labelledby="brpce-tab-rules">
              <h2>Separated Rules by Jurisdiction Tier</h2>
              <p className="brpce-subtitle" style={{ marginBottom: '1rem' }}>
                National statutes, state rules, district RTA orders, municipal transport cells,
                and agency operational notices operate independently and are never merged.
              </p>
              <div className="brpce-grid-2">
                {JURISDICTION_RULES.map((rule) => (
                  <article key={rule.level} className="brpce-card">
                    <div className="brpce-card-header">
                      <span className="brpce-badge brpce-badge-jurisdiction">
                        {JURISDICTION_META[rule.level]?.label}
                      </span>
                      <span className="brpce-badge brpce-badge-origin">
                        {RECORD_ORIGIN_LABELS[rule.recordOrigin]}
                      </span>
                    </div>
                    <h3 style={{ margin: '0.35rem 0' }}>{rule.title}</h3>
                    <p className="brpce-meta">{rule.authority}</p>
                    <p>{rule.summary}</p>
                    <ul className="brpce-diff-list">
                      {rule.keyNotes.map((note) => (
                        <li key={note}>{note}</li>
                      ))}
                    </ul>
                    <p className="brpce-meta" style={{ marginTop: '0.5rem' }}>
                      Last verified: {rule.lastVerifiedAt}
                    </p>
                    {safePortalUrl(rule.sourceUrl) && (
                      <a
                        className="brpce-link"
                        href={safePortalUrl(rule.sourceUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official source &nearr;
                      </a>
                    )}
                  </article>
                ))}
              </div>

              <div className="brpce-card" style={{ marginTop: '1.25rem' }}>
                <h2 style={{ marginTop: 0 }}>Plain-Language Official Terminology Glossary</h2>
                <div className="brpce-field" style={{ maxWidth: '380px', marginBottom: '0.85rem' }}>
                  <label htmlFor="brpce-glossary-search">Search glossary terms</label>
                  <input
                    id="brpce-glossary-search"
                    type="search"
                    className="brpce-input"
                    value={glossaryQuery}
                    placeholder="Corrigendum, RTA, stage carriage…"
                    onChange={(e) => setGlossaryQuery(e.target.value)}
                  />
                </div>
                <div className="brpce-grid-2">
                  {filteredGlossary.map((entry) => (
                    <div key={entry.term} className="brpce-subpanel brpce-subpanel-guidance">
                      <h3>{entry.term}</h3>
                      <p style={{ margin: 0 }}>
                        {locale === 'hi' ? entry.hiPlain : entry.plain}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'review' && (
            <section id="brpce-panel-review" role="tabpanel" aria-labelledby="brpce-tab-review">
              <div className="brpce-grid-2">
                <form className="brpce-card" onSubmit={handleDraftSubmit} noValidate>
                  <h2 style={{ marginTop: 0 }}>Submit Draft Public Notice</h2>
                  <p className="brpce-meta">
                    Validates official HTTPS <code>.gov.in</code> / <code>.nic.in</code> source
                    URLs, checks for duplicates, and redacts sensitive personal data. Saved locally
                    as pending review — never published as verified official status.
                  </p>
                  <div className="brpce-form-grid" style={{ marginTop: '0.75rem' }}>
                    <div className="brpce-field">
                      <label htmlFor="brpce-ref-code">Reference code *</label>
                      <input
                        id="brpce-ref-code"
                        className="brpce-input"
                        value={draftForm.referenceCode}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, referenceCode: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-tier">Jurisdiction tier *</label>
                      <select
                        id="brpce-draft-tier"
                        className="brpce-select"
                        value={draftForm.jurisdictionLevel}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, jurisdictionLevel: e.target.value }))
                        }
                      >
                        {JURISDICTION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {JURISDICTION_META[level].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="brpce-field brpce-form-wide">
                      <label htmlFor="brpce-draft-title">Notice title *</label>
                      <input
                        id="brpce-draft-title"
                        className="brpce-input"
                        value={draftForm.title}
                        onChange={(e) => setDraftForm((f) => ({ ...f, title: e.target.value }))}
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-corridor">Route / corridor *</label>
                      <input
                        id="brpce-draft-corridor"
                        className="brpce-input"
                        value={draftForm.routeCorridor}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, routeCorridor: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-authority">Issuing authority *</label>
                      <input
                        id="brpce-draft-authority"
                        className="brpce-input"
                        value={draftForm.issuingAuthority}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, issuingAuthority: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-jurisdiction">Jurisdiction label *</label>
                      <input
                        id="brpce-draft-jurisdiction"
                        className="brpce-input"
                        value={draftForm.jurisdictionLabel}
                        placeholder="e.g., Sample District, State"
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, jurisdictionLabel: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-type">Permit change type</label>
                      <select
                        id="brpce-draft-type"
                        className="brpce-select"
                        value={draftForm.changeType}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, changeType: e.target.value }))
                        }
                      >
                        {PERMIT_CHANGE_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {PERMIT_CHANGE_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-pub">Published date</label>
                      <input
                        id="brpce-draft-pub"
                        type="date"
                        className="brpce-input"
                        value={draftForm.publishedDate}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, publishedDate: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-eff">Effective date</label>
                      <input
                        id="brpce-draft-eff"
                        type="date"
                        className="brpce-input"
                        value={draftForm.effectiveDate}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, effectiveDate: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-open">Consultation opens</label>
                      <input
                        id="brpce-draft-open"
                        type="date"
                        className="brpce-input"
                        value={draftForm.consultationOpenDate}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, consultationOpenDate: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field">
                      <label htmlFor="brpce-draft-close">Consultation closes</label>
                      <input
                        id="brpce-draft-close"
                        type="date"
                        className="brpce-input"
                        value={draftForm.consultationCloseDate}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, consultationCloseDate: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field brpce-form-wide">
                      <label htmlFor="brpce-draft-url">
                        Official source URL (HTTPS .gov.in / .nic.in) *
                      </label>
                      <input
                        id="brpce-draft-url"
                        type="url"
                        className="brpce-input"
                        placeholder="https://parivahan.gov.in/..."
                        value={draftForm.sourceUrl}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, sourceUrl: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field brpce-form-wide">
                      <label htmlFor="brpce-draft-stops">Affected stops (comma-separated)</label>
                      <input
                        id="brpce-draft-stops"
                        className="brpce-input"
                        value={draftForm.affectedStopsText}
                        onChange={(e) =>
                          setDraftForm((f) => ({ ...f, affectedStopsText: e.target.value }))
                        }
                      />
                    </div>
                    <div className="brpce-field brpce-form-wide">
                      <label htmlFor="brpce-draft-summary">Public summary (no personal data)</label>
                      <textarea
                        id="brpce-draft-summary"
                        className="brpce-textarea"
                        value={draftForm.summary}
                        onChange={(e) => setDraftForm((f) => ({ ...f, summary: e.target.value }))}
                      />
                    </div>
                  </div>
                  <label className="brpce-inline-field" style={{ marginTop: '0.6rem' }}>
                    <input
                      type="checkbox"
                      checked={allowDuplicateOverride}
                      onChange={(e) => setAllowDuplicateOverride(e.target.checked)}
                    />
                    <span>Allow saving even if a possible duplicate is flagged</span>
                  </label>
                  <div className="brpce-actions">
                    <button type="submit" className="brpce-btn brpce-btn-primary">
                      Validate &amp; Save Draft
                    </button>
                  </div>

                  {submitResult && !submitResult.ok && (
                    <div className="brpce-alert" role="alert">
                      <strong>{submitResult.error}</strong>
                      {submitResult.validationErrors?.length > 0 && (
                        <ul className="brpce-diff-list">
                          {submitResult.validationErrors.map((err) => (
                            <li key={err}>{err}</li>
                          ))}
                        </ul>
                      )}
                      {submitResult.duplicates?.length > 0 && (
                        <ul className="brpce-diff-list">
                          {submitResult.duplicates.map((dup) => (
                            <li key={dup.id}>
                              Duplicate match: <strong>{dup.referenceCode}</strong> — {dup.reason}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {submitResult?.ok && (
                    <div className="brpce-success" role="status">
                      Saved draft <strong>{submitResult.record.referenceCode}</strong> as pending
                      review.
                      {submitResult.wasRedacted ? ' Sensitive text was automatically redacted.' : ''}
                    </div>
                  )}
                </form>

                <div className="brpce-list">
                  <div className="brpce-card">
                    <h2 style={{ marginTop: 0 }}>Reviewer Notes &amp; Status Controls</h2>
                    <p className="brpce-meta">
                      Active role: <strong>{actorRole}</strong> · Selected notice:{' '}
                      <strong>{activeRecord?.referenceCode || 'None'}</strong>
                    </p>

                    <form onSubmit={handleAddReviewerNote} style={{ marginTop: '0.75rem' }}>
                      <div className="brpce-field">
                        <label htmlFor="brpce-note-type">Note category</label>
                        <select
                          id="brpce-note-type"
                          className="brpce-select"
                          value={noteType}
                          onChange={(e) => setNoteType(e.target.value)}
                          disabled={!canPerform(actorRole, 'add_reviewer_note')}
                        >
                          <option value="verification_note">Verification check</option>
                          <option value="conflict_flag">Conflict flag</option>
                          <option value="duplicate_review">Duplicate review</option>
                          <option value="staleness_check">Staleness check</option>
                        </select>
                      </div>
                      <div className="brpce-field" style={{ marginTop: '0.5rem' }}>
                        <label htmlFor="brpce-reviewer-note">Reviewer note</label>
                        <textarea
                          id="brpce-reviewer-note"
                          className="brpce-textarea"
                          value={noteInput}
                          disabled={!canPerform(actorRole, 'add_reviewer_note')}
                          placeholder={
                            canPerform(actorRole, 'add_reviewer_note')
                              ? 'Document official notice cross-check without PII.'
                              : 'Switch role to Civic Reviewer or Catalog Editor to add notes.'
                          }
                          onChange={(e) => setNoteInput(e.target.value)}
                        />
                      </div>
                      <div className="brpce-actions">
                        <button
                          type="submit"
                          className="brpce-btn brpce-btn-primary"
                          disabled={!canPerform(actorRole, 'add_reviewer_note') || !activeRecord}
                        >
                          Add Reviewer Note
                        </button>
                      </div>
                    </form>

                    <form
                      onSubmit={handleStatusUpdate}
                      style={{
                        marginTop: '1rem',
                        paddingTop: '0.85rem',
                        borderTop: '1px solid var(--border-main, rgba(255,255,255,0.16))',
                      }}
                    >
                      <div className="brpce-form-grid">
                        <div className="brpce-field">
                          <label htmlFor="brpce-status-target">Verification status (Editor)</label>
                          <select
                            id="brpce-status-target"
                            className="brpce-select"
                            value={statusTarget}
                            disabled={!canPerform(actorRole, 'update_verification_status')}
                            onChange={(e) => setStatusTarget(e.target.value)}
                          >
                            {VERIFICATION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {VERIFICATION_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="brpce-field">
                          <label htmlFor="brpce-status-reason">Change reason</label>
                          <input
                            id="brpce-status-reason"
                            className="brpce-input"
                            value={statusReason}
                            disabled={!canPerform(actorRole, 'update_verification_status')}
                            onChange={(e) => setStatusReason(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="brpce-actions">
                        <button
                          type="submit"
                          className="brpce-btn"
                          disabled={
                            !canPerform(actorRole, 'update_verification_status') || !activeRecord
                          }
                        >
                          Update Verification Status
                        </button>
                      </div>
                    </form>

                    {reviewMessage && (
                      <p className="brpce-status-line" role="status">
                        {reviewMessage}
                      </p>
                    )}
                  </div>

                  <div className="brpce-card">
                    <h2 style={{ marginTop: 0 }}>Export Sanitized Public Records</h2>
                    <p className="brpce-meta">
                      Exports exclude personal notes and redact sensitive text automatically.
                    </p>
                    <div className="brpce-actions">
                      <button
                        type="button"
                        className="brpce-btn"
                        onClick={() => {
                          downloadFile(
                            'bus-route-permit-notices.json',
                            exportPublicRecordsJson(records, referenceNow),
                            'application/json',
                          );
                          setAnnouncement('Exported sanitized JSON catalog.');
                        }}
                      >
                        Export JSON
                      </button>
                      <button
                        type="button"
                        className="brpce-btn"
                        onClick={() => {
                          downloadFile(
                            'bus-route-permit-notices.csv',
                            exportPublicRecordsCsv(records, referenceNow),
                            'text/csv;charset=utf-8',
                          );
                          setAnnouncement('Exported sanitized CSV catalog.');
                        }}
                      >
                        Export CSV
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="brpce-card" style={{ marginTop: '1rem' }}>
                <h2 style={{ marginTop: 0 }}>Auditable Change History ({auditLog.length})</h2>
                <ul className="brpce-diff-list">
                  {auditLog.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.timestamp.slice(0, 19).replace('T', ' ')}Z</strong> · [
                      {entry.actorRole}] · <code>{entry.action}</code> ({entry.recordId}) —{' '}
                      {entry.summary}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}

      {typeof document !== 'undefined' &&
        createPortal(
          <div className="brpce-print-portal" lang={locale}>
            <h1>{copy.title}</h1>
            <p>{copy.disclaimerTitle} — {copy.disclaimerBody}</p>
            <pre className="brpce-print-pre">{summaryText}</pre>
          </div>,
          document.body,
        )}
    </main>
  );
}
