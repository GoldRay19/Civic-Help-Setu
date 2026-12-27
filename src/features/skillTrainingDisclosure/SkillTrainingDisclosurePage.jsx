import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Download,
  ExternalLink,
  Printer,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import './disclosure.css';
import {
  CITIZEN_JOURNEY_STEPS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY_TERMS,
  INITIAL_DISCLOSURE_RECORDS,
  RELATED_CIVIC_GUIDES,
} from './dataset.js';
import {
  ACCESSIBILITY_FEATURE_KEYS,
  ACCESSIBILITY_FEATURE_LABELS,
  ACCESSIBILITY_STATE_LABELS,
  BATCH_STATUSES,
  BATCH_STATUS_LABELS,
  JURISDICTION_LEVELS,
  JURISDICTION_META,
  VERIFICATION_LABELS,
  VERIFICATION_STATUSES,
  detectDuplicates,
  diffVersions,
  isSafeExternalUrl,
} from './models.js';
import {
  ROLES,
  ROLE_LABELS,
  buildSafeExportPayload,
  hasPermission,
  redactSensitiveText,
} from './privacy.js';
import {
  addReviewerNote,
  buildAuditTrail,
  buildDisclosuresCsv,
  buildPrintableSummary,
  computeJourneyProgress,
  computeSummaryStats,
  enrichRecords,
  filterRecords,
  groupByJurisdiction,
  submitCandidateRecord,
  transitionVerificationStatus,
} from './disclosureEngine.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';
import { SUPPORTED_LOCALES, getMessages } from './translations.js';

const TAB_KEYS = ['directory', 'cancellations', 'journey', 'review', 'glossary'];

function badgeToneForVerification(status) {
  if (status === 'verified') return 'stdc-badge--verified';
  if (status === 'conflicting') return 'stdc-badge--danger';
  if (status === 'superseded') return 'stdc-badge--info';
  return 'stdc-badge--warn';
}

function badgeToneForBatch(status) {
  if (status === 'cancelled') return 'stdc-badge--danger';
  if (status === 'suspended' || status === 'rescheduled') return 'stdc-badge--warn';
  if (status === 'completed') return 'stdc-badge--info';
  return 'stdc-badge--verified';
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function SkillTrainingDisclosurePage({
  initialRecords = INITIAL_DISCLOSURE_RECORDS,
  referenceDateIso = DEFAULT_REFERENCE_DATE,
  simulateInitialError = false,
  simulateInitialLoading = false,
}) {
  const [locale, setLocale] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [records, setRecords] = useState(initialRecords);
  const [loadState, setLoadState] = useState(
    simulateInitialError ? 'error' : simulateInitialLoading ? 'loading' : 'ready'
  );
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
  );

  // Filters
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [verificationFilter, setVerificationFilter] = useState('all');
  const [batchFilter, setBatchFilter] = useState('all');
  const [accessibilityFilter, setAccessibilityFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSuperseded, setShowSuperseded] = useState(true);

  // Citizen journey & private notes (strictly separated from official data)
  const [selectedRecordId, setSelectedRecordId] = useState(
    initialRecords[0]?.id || ''
  );
  const [checkedEvidenceIds, setCheckedEvidenceIds] = useState([]);
  const [userNotes, setUserNotes] = useState({
    deskVisitDate: '',
    nextStep: '',
    general: '',
  });
  const [pendingDraft, setPendingDraft] = useState(null);
  const [storageMode, setStorageMode] = useState('localStorage');
  const [lastSavedAt, setLastSavedAt] = useState('');
  const [journeyMessage, setJourneyMessage] = useState('');

  // Editorial review & audit state (client-side preview boundary only)
  const [activeRole, setActiveRole] = useState('public_viewer');
  const [reviewTargetId, setReviewTargetId] = useState(initialRecords[0]?.id || '');
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState('');
  const [candidateForm, setCandidateForm] = useState({
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: 'agency',
    jurisdictionLabel: '',
    centreCode: '',
    centreName: '',
    batchCode: '',
    courseTitle: '',
    sourceUrl: '',
    publicationDate: '',
    effectiveDate: '',
    batchStatus: 'scheduled',
    scheduleSummary: '',
  });
  const [candidateFeedback, setCandidateFeedback] = useState(null);

  const tabRefs = useRef({});
  const t = getMessages(locale);

  useEffect(() => {
    const { draft, storageMode: mode } = loadDraft();
    setStorageMode(mode);
    if (draft) {
      setPendingDraft(draft);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const enriched = useMemo(
    () => enrichRecords(records, referenceDateIso),
    [records, referenceDateIso]
  );

  const filtered = useMemo(
    () =>
      filterRecords(enriched, {
        jurisdiction: jurisdictionFilter,
        verificationStatus: verificationFilter,
        batchStatus: batchFilter,
        accessibilityFeature: accessibilityFilter,
        query: searchQuery,
        showSuperseded,
      }),
    [
      enriched,
      jurisdictionFilter,
      verificationFilter,
      batchFilter,
      accessibilityFilter,
      searchQuery,
      showSuperseded,
    ]
  );

  const groupedByJurisdiction = useMemo(
    () => groupByJurisdiction(filtered),
    [filtered]
  );

  const stats = useMemo(() => computeSummaryStats(enriched), [enriched]);
  const duplicatePairs = useMemo(() => detectDuplicates(records), [records]);
  const auditTrail = useMemo(() => buildAuditTrail(records), [records]);

  const cancellationRecords = useMemo(
    () =>
      enriched.filter(
        (r) =>
          r.batchStatus === 'cancelled' ||
          r.batchStatus === 'suspended' ||
          r.batchStatus === 'rescheduled' ||
          Boolean(r.supersededBy)
      ),
    [enriched]
  );

  const selectedRecord = useMemo(
    () => enriched.find((r) => r.id === selectedRecordId) || enriched[0] || null,
    [enriched, selectedRecordId]
  );

  const journeyProgress = useMemo(
    () => computeJourneyProgress(EVIDENCE_CHECKLIST_ITEMS, checkedEvidenceIds),
    [checkedEvidenceIds]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        selectedRecord,
        checklistItems: EVIDENCE_CHECKLIST_ITEMS,
        checkedIds: checkedEvidenceIds,
        userNotes,
        generatedAt: referenceDateIso,
      }),
    [selectedRecord, checkedEvidenceIds, userNotes, referenceDateIso]
  );

  const noteRedactionPreview = useMemo(
    () => redactSensitiveText(userNotes.general || ''),
    [userNotes.general]
  );

  function persistLocalDraft(nextState) {
    const res = saveDraft({
      selectedRecordId: nextState.selectedRecordId ?? selectedRecordId,
      checkedEvidenceIds: nextState.checkedEvidenceIds ?? checkedEvidenceIds,
      locale: nextState.locale ?? locale,
      userNotes: nextState.userNotes ?? userNotes,
    });
    setStorageMode(res.storageMode);
    setLastSavedAt(res.draft.savedAt);
  }

  function handleRestoreDraft() {
    if (!pendingDraft) return;
    if (pendingDraft.selectedRecordId) setSelectedRecordId(pendingDraft.selectedRecordId);
    setCheckedEvidenceIds(pendingDraft.checkedEvidenceIds || []);
    setUserNotes(
      pendingDraft.userNotes || { deskVisitDate: '', nextStep: '', general: '' }
    );
    setLocale(pendingDraft.locale || 'en');
    setLastSavedAt(pendingDraft.savedAt || '');
    setPendingDraft(null);
    setJourneyMessage('Local draft restored. Nothing has been submitted to any government portal.');
  }

  function handleClearDraft() {
    clearDraft();
    setPendingDraft(null);
    setCheckedEvidenceIds([]);
    setUserNotes({ deskVisitDate: '', nextStep: '', general: '' });
    setLastSavedAt('');
    setJourneyMessage('Local draft cleared from this device.');
  }

  function handleToggleEvidence(itemId) {
    const next = checkedEvidenceIds.includes(itemId)
      ? checkedEvidenceIds.filter((id) => id !== itemId)
      : [...checkedEvidenceIds, itemId];
    setCheckedEvidenceIds(next);
    persistLocalDraft({ checkedEvidenceIds: next });
  }

  function handleNoteChange(field, value) {
    const redacted = redactSensitiveText(value);
    const nextNotes = { ...userNotes, [field]: value };
    setUserNotes(nextNotes);
    persistLocalDraft({ userNotes: nextNotes });
    if (redacted.redactedCount > 0) {
      setJourneyMessage(
        `${redacted.redactedCount} sensitive item(s) detected and automatically redacted in your saved draft and exports.`
      );
    }
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextKey = TAB_KEYS[nextIndex];
    setActiveTab(nextKey);
    tabRefs.current[nextKey]?.focus();
  }

  function resetAllFilters() {
    setJurisdictionFilter('all');
    setVerificationFilter('all');
    setBatchFilter('all');
    setAccessibilityFilter('all');
    setSearchQuery('');
    setShowSuperseded(true);
  }

  function handleRetryLoad() {
    setLoadState('ready');
    setJourneyMessage('Directory reloaded from verified local snapshot.');
  }

  function handleExportCsv() {
    const csv = buildDisclosuresCsv(filtered);
    downloadTextFile('skill-training-disclosures.csv', csv, 'text/csv;charset=utf-8');
    setJourneyMessage('Exported formula-safe CSV of currently filtered source records.');
  }

  function handleExportJson() {
    const payload = buildSafeExportPayload({
      records,
      userNotes,
      includeUnverified: false,
      role: activeRole,
      exportedAt: referenceDateIso,
    });
    downloadTextFile(
      'skill-training-disclosures-safe.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
    setJourneyMessage(
      'Exported JSON with official records strictly separated from redacted private notes.'
    );
  }

  function handleAddReviewerNote(event) {
    event.preventDefault();
    const res = addReviewerNote({
      records,
      recordId: reviewTargetId,
      noteText: reviewNoteInput,
      role: activeRole,
      nowIso: new Date().toISOString(),
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      return;
    }
    setRecords(res.records);
    setReviewNoteInput('');
    setReviewFeedback(
      res.redactedCount > 0
        ? `Reviewer note saved (${res.redactedCount} sensitive item(s) redacted) and logged in audit trail.`
        : 'Reviewer note saved and logged in audit trail.'
    );
  }

  function handleStatusTransition(recordId, nextStatus) {
    const res = transitionVerificationStatus({
      records,
      recordId,
      nextStatus,
      reason: `Changed via Review & Audit console by ${activeRole}.`,
      role: activeRole,
      nowIso: new Date().toISOString(),
    });
    if (!res.ok) {
      setReviewFeedback(res.error);
      return;
    }
    setRecords(res.records);
    setReviewFeedback(`Record ${recordId} updated to "${nextStatus}" with audit entry.`);
  }

  function handleCandidateSubmit(event) {
    event.preventDefault();
    const res = submitCandidateRecord({
      candidate: candidateForm,
      existingRecords: records,
      role: activeRole,
      nowIso: new Date().toISOString(),
    });
    if (!res.ok) {
      setCandidateFeedback({ ok: false, error: res.error, validationErrors: res.validationErrors || [] });
      return;
    }
    setRecords((prev) => [res.record, ...prev]);
    setCandidateFeedback({
      ok: true,
      message: `Added unverified draft "${res.record.id}".${
        res.duplicates.length ? ` Warning: ${res.duplicates.length} potential duplicate pair(s) detected.` : ''
      }${res.redactedCount ? ` ${res.redactedCount} sensitive item(s) redacted.` : ''}`,
    });
    setCandidateForm({
      title: '',
      issuingAuthority: '',
      jurisdictionLevel: 'agency',
      jurisdictionLabel: '',
      centreCode: '',
      centreName: '',
      batchCode: '',
      courseTitle: '',
      sourceUrl: '',
      publicationDate: '',
      effectiveDate: '',
      batchStatus: 'scheduled',
      scheduleSummary: '',
    });
  }

  const supersededDiff = useMemo(() => {
    const oldRec = records.find((r) => r.id === 'STA-SSM-2026-010');
    const newRec = records.find((r) => r.id === 'STA-SSM-2026-011');
    if (!oldRec || !newRec) return [];
    return diffVersions(oldRec, newRec);
  }, [records]);

  return (
    <main className="stdc-root" aria-labelledby="stdc-page-title">
      <a href="#stdc-main-content" className="stdc-skip-link">
        Skip to disclosure content
      </a>

      <div className="stdc-top-bar">
        <Link to="/learn" className="stdc-back-link">
          <ArrowLeft size={16} aria-hidden="true" />
          Back to Learn directory
        </Link>
        <div className="stdc-locale-row">
          <label htmlFor="stdc-locale">{t.languageLabel}:</label>
          <select
            id="stdc-locale"
            className="stdc-select"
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
      </div>

      <header className="stdc-header">
        <p className="stdc-kicker">{t.kicker}</p>
        <h1 id="stdc-page-title">{t.title}</h1>
        <p className="stdc-subtitle">{t.subtitle}</p>

        <div className="stdc-banner" role="note">
          <strong>
            <ShieldCheck size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            {t.independentBannerTitle}
          </strong>
          {t.independentBannerBody}
        </div>

        <div className="stdc-banner stdc-banner--warn" role="note">
          <strong>Illustrative schema preview (Snapshot date: {referenceDateIso})</strong>
          {t.illustrativeNotice}
        </div>

        <div className="stdc-banner stdc-banner--privacy" role="note">
          <strong>{t.privacyBannerTitle}</strong>
          {t.privacyBannerBody}
        </div>

        {!isOnline && (
          <div className="stdc-banner stdc-banner--danger" role="alert">
            <strong>
              <WifiOff size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
              Offline mode active
            </strong>
            {t.offlineNotice}
          </div>
        )}

        {pendingDraft && (
          <div className="stdc-banner" role="status">
            <strong>Saved local draft found</strong>
            A personal checklist/note draft from {pendingDraft.savedAt} ({storageMode}) is available on this device.
            <div className="stdc-actions-row" style={{ marginTop: '0.5rem' }}>
              <button type="button" className="stdc-btn stdc-btn--primary" onClick={handleRestoreDraft}>
                Restore draft
              </button>
              <button type="button" className="stdc-btn" onClick={() => setPendingDraft(null)}>
                Keep current session
              </button>
              <button type="button" className="stdc-btn" onClick={handleClearDraft}>
                Delete draft
              </button>
            </div>
          </div>
        )}

        <div className="stdc-kpi-grid" aria-label="Directory summary counts">
          <div className="stdc-kpi">
            <span className="stdc-kpi-label">Total records</span>
            <span className="stdc-kpi-value">{stats.total}</span>
          </div>
          <div className="stdc-kpi">
            <span className="stdc-kpi-label">Verified sources</span>
            <span className="stdc-kpi-value">{stats.verified}</span>
          </div>
          <div className="stdc-kpi">
            <span className="stdc-kpi-label">Cancelled / suspended</span>
            <span className="stdc-kpi-value">{stats.cancelledOrSuspended}</span>
          </div>
          <div className="stdc-kpi">
            <span className="stdc-kpi-label">Flagged for review</span>
            <span className="stdc-kpi-value">{stats.needsReview}</span>
          </div>
          <div className="stdc-kpi">
            <span className="stdc-kpi-label">Duplicate alerts</span>
            <span className="stdc-kpi-value">{stats.duplicateAlerts}</span>
          </div>
        </div>
      </header>

      <nav className="stdc-tablist" role="tablist" aria-label="Disclosure workspace sections">
        {TAB_KEYS.map((key, index) => (
          <button
            key={key}
            id={`stdc-tab-${key}`}
            ref={(el) => {
              tabRefs.current[key] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            aria-controls={`stdc-panel-${key}`}
            tabIndex={activeTab === key ? 0 : -1}
            className="stdc-tab"
            onClick={() => setActiveTab(key)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {key === 'journey' && <ClipboardCheck size={16} aria-hidden="true" />}
            {key === 'glossary' && <BookOpen size={16} aria-hidden="true" />}
            {t.tabs[key]}
          </button>
        ))}
      </nav>

      <div id="stdc-main-content">
        {loadState === 'loading' && (
          <div className="stdc-empty" role="status" aria-live="polite">
            <p>Loading public disclosure snapshot…</p>
          </div>
        )}

        {loadState === 'error' && (
          <div className="stdc-error-box" role="alert">
            <h2>Unable to load directory snapshot</h2>
            <p>The disclosure view encountered a temporary error. Retry to reload the verified local snapshot.</p>
            <button type="button" className="stdc-btn stdc-btn--primary" onClick={handleRetryLoad}>
              <RefreshCw size={16} aria-hidden="true" />
              {t.retryButton}
            </button>
          </div>
        )}

        {loadState === 'ready' && activeTab === 'directory' && (
          <section
            id="stdc-panel-directory"
            role="tabpanel"
            aria-labelledby="stdc-tab-directory"
          >
            <div className="stdc-filters" aria-label="Filter training disclosures">
              <div className="stdc-field">
                <label htmlFor="stdc-search">Search centre, course, or authority</label>
                <input
                  id="stdc-search"
                  className="stdc-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Solar, Data Entry, District"
                />
              </div>

              <div className="stdc-field">
                <label htmlFor="stdc-jurisdiction-filter">Jurisdiction level</label>
                <select
                  id="stdc-jurisdiction-filter"
                  className="stdc-select"
                  value={jurisdictionFilter}
                  onChange={(e) => setJurisdictionFilter(e.target.value)}
                >
                  <option value="all">All jurisdictions (shown separately)</option>
                  {JURISDICTION_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {JURISDICTION_META[level].label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stdc-field">
                <label htmlFor="stdc-verification-filter">Verification / review flag</label>
                <select
                  id="stdc-verification-filter"
                  className="stdc-select"
                  value={verificationFilter}
                  onChange={(e) => setVerificationFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {VERIFICATION_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {VERIFICATION_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stdc-field">
                <label htmlFor="stdc-batch-filter">Batch status</label>
                <select
                  id="stdc-batch-filter"
                  className="stdc-select"
                  value={batchFilter}
                  onChange={(e) => setBatchFilter(e.target.value)}
                >
                  <option value="all">All batch states</option>
                  {BATCH_STATUSES.map((status) => (
                    <option key={status} value={status}>
                      {BATCH_STATUS_LABELS[status]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stdc-field">
                <label htmlFor="stdc-accessibility-filter">Accessibility feature</label>
                <select
                  id="stdc-accessibility-filter"
                  className="stdc-select"
                  value={accessibilityFilter}
                  onChange={(e) => setAccessibilityFilter(e.target.value)}
                >
                  <option value="all">Any feature status</option>
                  {ACCESSIBILITY_FEATURE_KEYS.map((key) => (
                    <option key={key} value={key}>
                      {ACCESSIBILITY_FEATURE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="stdc-field" style={{ justifyContent: 'flex-end' }}>
                <label className="stdc-checkbox-inline">
                  <input
                    type="checkbox"
                    checked={showSuperseded}
                    onChange={(e) => setShowSuperseded(e.target.checked)}
                  />
                  Show superseded history
                </label>
              </div>
            </div>

            <div className="stdc-actions-row" style={{ marginBottom: '0.75rem' }}>
              <button type="button" className="stdc-btn" onClick={resetAllFilters}>
                {t.resetFilters}
              </button>
              <button type="button" className="stdc-btn" onClick={handleExportCsv}>
                <Download size={16} aria-hidden="true" />
                Export CSV (formula-safe)
              </button>
              <button type="button" className="stdc-btn" onClick={handleExportJson}>
                <Download size={16} aria-hidden="true" />
                Export JSON (safe)
              </button>
            </div>

            <p className="stdc-sr-status" aria-live="polite">
              Showing {filtered.length} record(s) across {groupedByJurisdiction.length} jurisdiction tier(s).
            </p>

            {groupedByJurisdiction.length === 0 ? (
              <div className="stdc-empty" role="status">
                <h2>{t.emptyTitle}</h2>
                <p>{t.emptyBody}</p>
                <button type="button" className="stdc-btn stdc-btn--primary" onClick={resetAllFilters}>
                  {t.resetFilters}
                </button>
              </div>
            ) : (
              groupedByJurisdiction.map((group) => (
                <section
                  key={group.level}
                  className="stdc-jurisdiction-section"
                  aria-labelledby={`stdc-jur-${group.level}`}
                >
                  <div className="stdc-jurisdiction-header">
                    <h2 id={`stdc-jur-${group.level}`}>
                      {group.meta.label} ({group.records.length})
                    </h2>
                    <p>{group.meta.scopeNote}</p>
                  </div>

                  <div className="stdc-card-grid">
                    {group.records.map((rec) => (
                      <article key={rec.id} className="stdc-card">
                        <div className="stdc-badges">
                          <span className={`stdc-badge ${badgeToneForVerification(rec.verificationStatus)}`}>
                            {VERIFICATION_LABELS[rec.verificationStatus] || rec.verificationStatus}
                          </span>
                          <span className={`stdc-badge ${badgeToneForBatch(rec.batchStatus)}`}>
                            {BATCH_STATUS_LABELS[rec.batchStatus] || rec.batchStatus}
                          </span>
                          <span className="stdc-badge stdc-badge--neutral">
                            v{rec.sourceVersion || '0.0.0'}
                          </span>
                          {rec.isIllustrative && (
                            <span className="stdc-badge stdc-badge--info">Illustrative</span>
                          )}
                        </div>

                        <h3>{rec.title}</h3>
                        <p className="stdc-muted" style={{ margin: 0 }}>{rec.scheduleSummary}</p>

                        {rec.evaluation?.flags?.length > 0 && (
                          <div className="stdc-badges" aria-label="Review warnings">
                            {rec.evaluation.flags.map((flag) => (
                              <span
                                key={flag.code}
                                className={`stdc-badge ${
                                  flag.severity === 'danger'
                                    ? 'stdc-badge--danger'
                                    : flag.severity === 'warning'
                                      ? 'stdc-badge--warn'
                                      : 'stdc-badge--info'
                                }`}
                                title={flag.detail}
                              >
                                <AlertTriangle size={12} aria-hidden="true" style={{ marginRight: 4 }} />
                                {flag.label}
                              </span>
                            ))}
                          </div>
                        )}

                        <dl className="stdc-card-meta">
                          <dt>Authority</dt>
                          <dd>{rec.issuingAuthority}</dd>
                          <dt>Jurisdiction</dt>
                          <dd>{rec.jurisdiction.label}</dd>
                          <dt>Centre / Batch</dt>
                          <dd>{rec.centreName} · {rec.batchCode}</dd>
                          <dt>Published</dt>
                          <dd>{rec.publicationDate}</dd>
                          <dt>Effective</dt>
                          <dd>{rec.effectiveDate}</dd>
                          <dt>Last verified</dt>
                          <dd>
                            {rec.lastVerifiedAt}{' '}
                            <span className="stdc-muted">({rec.evaluation?.freshness?.message})</span>
                          </dd>
                          <dt>Grievance</dt>
                          <dd>{rec.grievanceChannel?.label || 'Verify on official portal'}</dd>
                        </dl>

                        <details>
                          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                            Accessibility features ({ACCESSIBILITY_FEATURE_KEYS.length} checks)
                          </summary>
                          <ul className="stdc-accessibility-list" style={{ marginTop: '0.5rem' }}>
                            {ACCESSIBILITY_FEATURE_KEYS.map((key) => {
                              const state = rec.accessibilityFeatures?.[key] || 'unverified';
                              return (
                                <li key={key}>
                                  <span>{ACCESSIBILITY_FEATURE_LABELS[key]}</span>
                                  <strong>{ACCESSIBILITY_STATE_LABELS[state] || state}</strong>
                                </li>
                              );
                            })}
                          </ul>
                        </details>

                        {rec.amendmentHistory?.length > 0 && (
                          <details>
                            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                              Source version & amendment history ({rec.amendmentHistory.length})
                            </summary>
                            <ul className="stdc-history-list">
                              {rec.amendmentHistory.map((item) => (
                                <li key={`${rec.id}-${item.version}`}>
                                  <strong>v{item.version}</strong> ({item.date}): {item.summary}
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}

                        <div className="stdc-actions-row">
                          {isSafeExternalUrl(rec.sourceUrl) && (
                            <a
                              href={rec.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="stdc-link"
                            >
                              Open official source <ExternalLink size={14} aria-hidden="true" />
                            </a>
                          )}
                          <button
                            type="button"
                            className="stdc-btn"
                            onClick={() => {
                              setSelectedRecordId(rec.id);
                              setActiveTab('journey');
                            }}
                          >
                            Use in citizen checklist
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              ))
            )}
          </section>
        )}

        {loadState === 'ready' && activeTab === 'cancellations' && (
          <section
            id="stdc-panel-cancellations"
            role="tabpanel"
            aria-labelledby="stdc-tab-cancellations"
          >
            <h2>Batch Cancellations, Suspensions & Rescheduling Notices</h2>
            <p className="stdc-muted">
              Original notices are preserved alongside newer corrigenda so learners can see what changed.
              Always confirm refund, transfer, or re-allotment terms in writing from the issuing authority.
            </p>

            <div className="stdc-table-wrap" style={{ marginBottom: '1.25rem' }}>
              <table className="stdc-table">
                <thead>
                  <tr>
                    <th scope="col">Notice ID / Version</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Course / Batch</th>
                    <th scope="col">Batch Status</th>
                    <th scope="col">Verification</th>
                    <th scope="col">Published Reason / Next Step</th>
                  </tr>
                </thead>
                <tbody>
                  {cancellationRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td>
                        <strong>{rec.id}</strong>
                        <div className="stdc-muted">v{rec.sourceVersion}</div>
                      </td>
                      <td>{JURISDICTION_META[rec.jurisdiction.level]?.label}</td>
                      <td>
                        {rec.courseTitle}
                        <div className="stdc-muted">{rec.batchCode}</div>
                      </td>
                      <td>
                        <span className={`stdc-badge ${badgeToneForBatch(rec.batchStatus)}`}>
                          {BATCH_STATUS_LABELS[rec.batchStatus]}
                        </span>
                      </td>
                      <td>
                        <span className={`stdc-badge ${badgeToneForVerification(rec.verificationStatus)}`}>
                          {VERIFICATION_LABELS[rec.verificationStatus]}
                        </span>
                      </td>
                      <td>
                        {rec.cancellationReason || rec.scheduleSummary}
                        {rec.supersededBy && (
                          <div className="stdc-muted">Replaced by: {rec.supersededBy}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {supersededDiff.length > 0 && (
              <div className="stdc-panel-box" style={{ marginBottom: '1.25rem' }}>
                <h3>Amendment Diff: STA-SSM-2026-010 (v1.0.0) → STA-SSM-2026-011 (v2.0.0)</h3>
                <div className="stdc-table-wrap">
                  <table className="stdc-table">
                    <thead>
                      <tr>
                        <th scope="col">Field</th>
                        <th scope="col">Original (v1.0.0)</th>
                        <th scope="col">Amended (v2.0.0)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supersededDiff.map((change) => (
                        <tr key={change.field}>
                          <td><code>{change.field}</code></td>
                          <td>{String(change.before ?? '—')}</td>
                          <td>{String(change.after ?? '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <h2>Published Learner Grievance Escalation Ladder</h2>
            <p className="stdc-muted">
              No unverified phone numbers or fabricated response deadlines are listed. Confirm active office contacts on each official portal.
            </p>
            <div className="stdc-card-grid">
              <article className="stdc-card">
                <h3>1. Training Provider / Agency Desk</h3>
                <p>First raise batch cancellations, missing classes, or accessibility gaps in writing with the centre coordinator and keep the dated acknowledgement.</p>
                <p className="stdc-muted">Jurisdiction: Agency / Training Provider</p>
              </article>
              <article className="stdc-card">
                <h3>2. District / Municipal Skill Office</h3>
                <p>If unresolved or notices conflict, ask the district skill office or municipal livelihood cell to confirm which signed circular governs your batch.</p>
                <p className="stdc-muted">Jurisdiction: District / Municipal</p>
              </article>
              <article className="stdc-card">
                <h3>3. State Skill Mission / National Portal</h3>
                <p>Escalate unresolved grievances with your non-sensitive ticket reference and notice copy to the state directorate or CPGRAMS.</p>
                <a href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer" className="stdc-link">
                  Open CPGRAMS portal <ExternalLink size={14} aria-hidden="true" />
                </a>
              </article>
            </div>
          </section>
        )}

        {loadState === 'ready' && activeTab === 'journey' && (
          <section
            id="stdc-panel-journey"
            role="tabpanel"
            aria-labelledby="stdc-tab-journey"
          >
            <h2>Guided Citizen Journey (Plain-Language Steps)</h2>
            <ol style={{ paddingLeft: '1.25rem' }}>
              {CITIZEN_JOURNEY_STEPS.map((step) => (
                <li key={step.id} style={{ marginBottom: '0.8rem' }}>
                  <strong>{step.title}</strong>{' '}
                  <span className="stdc-badge stdc-badge--info">Term: {step.officialTerm}</span>
                  <p style={{ margin: '0.2rem 0' }}>{step.plainLanguage}</p>
                  <p className="stdc-muted" style={{ margin: 0 }}>Next step: {step.nextAction}</p>
                </li>
              ))}
            </ol>

            <div className="stdc-panel-box" style={{ marginTop: '1rem' }}>
              <h3>Evidence Checklist (Required vs Optional)</h3>
              <p className="stdc-muted">
                Required items: {journeyProgress.requiredDone} / {journeyProgress.requiredTotal} ({journeyProgress.requiredPercent}%) ·
                Optional items: {journeyProgress.optionalDone} / {journeyProgress.optionalTotal} ·
                Overall: {journeyProgress.percent}%
              </p>
              <div
                className="stdc-progress-track"
                role="progressbar"
                aria-label="Evidence checklist progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={journeyProgress.percent}
              >
                <div
                  className="stdc-progress-fill"
                  style={{ width: `${journeyProgress.percent}%` }}
                />
              </div>
              {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                <label key={item.id} className="stdc-check-row">
                  <input
                    type="checkbox"
                    checked={checkedEvidenceIds.includes(item.id)}
                    onChange={() => handleToggleEvidence(item.id)}
                  />
                  <span>
                    <strong>{item.label}</strong>{' '}
                    <span className={`stdc-badge ${item.requirement === 'required' ? 'stdc-badge--warn' : 'stdc-badge--neutral'}`}>
                      {item.requirement === 'required' ? 'Required' : 'Optional'}
                    </span>
                    <div className="stdc-muted">{item.note}</div>
                  </span>
                </label>
              ))}
            </div>

            <div className="stdc-split-grid">
              <div className="stdc-panel-box">
                <h3>{t.officialLabel}</h3>
                <div className="stdc-field" style={{ marginBottom: '0.6rem' }}>
                  <label htmlFor="stdc-selected-record">Reference notice</label>
                  <select
                    id="stdc-selected-record"
                    className="stdc-select"
                    value={selectedRecord?.id || ''}
                    onChange={(e) => {
                      setSelectedRecordId(e.target.value);
                      persistLocalDraft({ selectedRecordId: e.target.value });
                    }}
                  >
                    {enriched.map((rec) => (
                      <option key={rec.id} value={rec.id}>
                        {rec.id} — {rec.title}
                      </option>
                    ))}
                  </select>
                </div>
                {selectedRecord && (
                  <dl className="stdc-card-meta">
                    <dt>Authority</dt>
                    <dd>{selectedRecord.issuingAuthority}</dd>
                    <dt>Jurisdiction</dt>
                    <dd>{JURISDICTION_META[selectedRecord.jurisdiction.level]?.label}</dd>
                    <dt>Status</dt>
                    <dd>{VERIFICATION_LABELS[selectedRecord.verificationStatus]}</dd>
                    <dt>Batch status</dt>
                    <dd>{BATCH_STATUS_LABELS[selectedRecord.batchStatus]}</dd>
                    <dt>Last verified</dt>
                    <dd>{selectedRecord.lastVerifiedAt}</dd>
                  </dl>
                )}
              </div>

              <div className="stdc-panel-box stdc-panel-box--private">
                <h3>{t.userNoteLabel}</h3>
                <p className="stdc-muted" style={{ marginTop: 0 }}>
                  Stored only in your browser ({storageMode}). Never treated as official confirmation or case status.
                  Do not enter passwords, OTPs, Aadhaar/PAN, bank credentials, or phone numbers.
                </p>
                <div className="stdc-field" style={{ marginBottom: '0.6rem' }}>
                  <label htmlFor="stdc-visit-date">Personal follow-up date</label>
                  <input
                    id="stdc-visit-date"
                    type="date"
                    className="stdc-input"
                    value={userNotes.deskVisitDate}
                    onChange={(e) => handleNoteChange('deskVisitDate', e.target.value)}
                  />
                </div>
                <div className="stdc-field" style={{ marginBottom: '0.6rem' }}>
                  <label htmlFor="stdc-next-step">Planned next step</label>
                  <input
                    id="stdc-next-step"
                    type="text"
                    className="stdc-input"
                    value={userNotes.nextStep}
                    onChange={(e) => handleNoteChange('nextStep', e.target.value)}
                    placeholder="e.g. Request written corrigendum copy"
                  />
                </div>
                <div className="stdc-field">
                  <label htmlFor="stdc-general-note">Private note (auto-redacted in draft & summary)</label>
                  <textarea
                    id="stdc-general-note"
                    className="stdc-textarea"
                    value={userNotes.general}
                    onChange={(e) => handleNoteChange('general', e.target.value)}
                    placeholder="Non-sensitive reminder only"
                  />
                </div>
                {noteRedactionPreview.redactedCount > 0 && (
                  <p className="stdc-error-text" role="alert">
                    Sensitive value(s) detected ({noteRedactionPreview.redactedCount}) — they are redacted in your saved draft and printable summary.
                  </p>
                )}
                <div className="stdc-actions-row" style={{ marginTop: '0.6rem' }}>
                  <button type="button" className="stdc-btn" onClick={handleClearDraft}>
                    Clear local draft
                  </button>
                  {lastSavedAt && (
                    <span className="stdc-muted">Draft saved locally at {lastSavedAt}</span>
                  )}
                </div>
              </div>
            </div>

            {journeyMessage && (
              <p className="stdc-sr-status" role="status" aria-live="polite">
                {journeyMessage}
              </p>
            )}

            <div className="stdc-panel-box" style={{ marginTop: '1rem' }}>
              <div className="stdc-actions-row" style={{ justifyContent: 'space-between', marginBottom: '0.6rem' }}>
                <h3 style={{ margin: 0 }}>Printable Summary</h3>
                <button
                  type="button"
                  className="stdc-btn stdc-btn--primary"
                  onClick={() => window.print()}
                >
                  <Printer size={16} aria-hidden="true" />
                  {t.printButton}
                </button>
              </div>
              <pre className="stdc-summary-pre">{printableSummary}</pre>
            </div>
          </section>
        )}

        {loadState === 'ready' && activeTab === 'review' && (
          <section
            id="stdc-panel-review"
            role="tabpanel"
            aria-labelledby="stdc-tab-review"
          >
            <div className="stdc-banner stdc-banner--warn" role="note">
              <strong>Editorial role boundary preview (client-side only)</strong>
              Switching roles below previews least-privilege UI gating. Production deployments must enforce authorization from server-verified identity claims.
            </div>

            <div className="stdc-field" style={{ maxWidth: 320, marginBottom: '1rem' }}>
              <label htmlFor="stdc-role-select">Preview role</label>
              <select
                id="stdc-role-select"
                className="stdc-select"
                value={activeRole}
                onChange={(e) => {
                  setActiveRole(e.target.value);
                  setReviewFeedback('');
                  setCandidateFeedback(null);
                }}
              >
                {ROLES.map((role) => (
                  <option key={role} value={role}>
                    {ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>

            <div className="stdc-split-grid">
              <div className="stdc-panel-box">
                <h3>Reviewer Notes & Status Flags</h3>
                {!hasPermission(activeRole, 'add_reviewer_note') ? (
                  <p className="stdc-muted">
                    Current role ({ROLE_LABELS[activeRole]}) has read-only review access. Select Editorial Reviewer or higher to add notes or flag records.
                  </p>
                ) : (
                  <form onSubmit={handleAddReviewerNote}>
                    <div className="stdc-field" style={{ marginBottom: '0.6rem' }}>
                      <label htmlFor="stdc-review-target">Target record</label>
                      <select
                        id="stdc-review-target"
                        className="stdc-select"
                        value={reviewTargetId}
                        onChange={(e) => setReviewTargetId(e.target.value)}
                      >
                        {records.map((rec) => (
                          <option key={rec.id} value={rec.id}>
                            {rec.id} ({VERIFICATION_LABELS[rec.verificationStatus]})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="stdc-field" style={{ marginBottom: '0.6rem' }}>
                      <label htmlFor="stdc-review-note">Reviewer note (sensitive values auto-redacted)</label>
                      <textarea
                        id="stdc-review-note"
                        className="stdc-textarea"
                        value={reviewNoteInput}
                        onChange={(e) => setReviewNoteInput(e.target.value)}
                        placeholder="Summarize source check or missing evidence"
                      />
                    </div>
                    <div className="stdc-actions-row">
                      <button type="submit" className="stdc-btn stdc-btn--primary">
                        Save reviewer note
                      </button>
                      <button
                        type="button"
                        className="stdc-btn"
                        onClick={() => handleStatusTransition(reviewTargetId, 'stale')}
                      >
                        Flag as stale
                      </button>
                      <button
                        type="button"
                        className="stdc-btn"
                        disabled={!hasPermission(activeRole, 'verify_record')}
                        onClick={() => handleStatusTransition(reviewTargetId, 'verified')}
                      >
                        Mark verified (Editor+)
                      </button>
                    </div>
                  </form>
                )}
                {reviewFeedback && (
                  <p className="stdc-sr-status" role="status" aria-live="polite">
                    {reviewFeedback}
                  </p>
                )}
              </div>

              <div className="stdc-panel-box">
                <h3>Duplicate Detection Report</h3>
                {duplicatePairs.length === 0 ? (
                  <p className="stdc-muted">No duplicate collisions detected.</p>
                ) : (
                  <ul className="stdc-history-list">
                    {duplicatePairs.map((pair) => (
                      <li key={pair.recordIds.join('-')}>
                        <strong>{pair.recordIds.join(' ↔ ')}</strong>{' '}
                        <span className={`stdc-badge ${pair.needsReview ? 'stdc-badge--danger' : 'stdc-badge--info'}`}>
                          {pair.needsReview ? 'Potential Duplicate' : 'Version Lineage'}
                        </span>
                        <div className="stdc-muted">{pair.reason}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="stdc-panel-box" style={{ marginTop: '1rem' }}>
              <h3>Submit & Validate Candidate Disclosure Record</h3>
              {!hasPermission(activeRole, 'submit_draft_record') ? (
                <p className="stdc-muted">
                  Switch to Community Contributor or higher to test record validation and duplicate detection.
                </p>
              ) : (
                <form onSubmit={handleCandidateSubmit}>
                  <div className="stdc-form-grid">
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-title">Title *</label>
                      <input
                        id="stdc-cand-title"
                        className="stdc-input"
                        value={candidateForm.title}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, title: e.target.value }))}
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-auth">Issuing authority *</label>
                      <input
                        id="stdc-cand-auth"
                        className="stdc-input"
                        value={candidateForm.issuingAuthority}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, issuingAuthority: e.target.value }))}
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-jur-level">Jurisdiction level *</label>
                      <select
                        id="stdc-cand-jur-level"
                        className="stdc-select"
                        value={candidateForm.jurisdictionLevel}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, jurisdictionLevel: e.target.value }))}
                      >
                        {JURISDICTION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {JURISDICTION_META[level].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-jur-label">Jurisdiction label *</label>
                      <input
                        id="stdc-cand-jur-label"
                        className="stdc-input"
                        value={candidateForm.jurisdictionLabel}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, jurisdictionLabel: e.target.value }))}
                        placeholder="e.g. Sample District"
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-url">Source URL (HTTPS) *</label>
                      <input
                        id="stdc-cand-url"
                        className="stdc-input"
                        value={candidateForm.sourceUrl}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, sourceUrl: e.target.value }))}
                        placeholder="https://www.msde.gov.in/"
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-pub">Publication date *</label>
                      <input
                        id="stdc-cand-pub"
                        type="date"
                        className="stdc-input"
                        value={candidateForm.publicationDate}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, publicationDate: e.target.value }))}
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-eff">Effective date *</label>
                      <input
                        id="stdc-cand-eff"
                        type="date"
                        className="stdc-input"
                        value={candidateForm.effectiveDate}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, effectiveDate: e.target.value }))}
                      />
                    </div>
                    <div className="stdc-field">
                      <label htmlFor="stdc-cand-batch">Batch code</label>
                      <input
                        id="stdc-cand-batch"
                        className="stdc-input"
                        value={candidateForm.batchCode}
                        onChange={(e) => setCandidateForm((f) => ({ ...f, batchCode: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="stdc-actions-row" style={{ marginTop: '0.75rem' }}>
                    <button type="submit" className="stdc-btn stdc-btn--primary">
                      Validate & add unverified draft
                    </button>
                  </div>
                </form>
              )}
              {candidateFeedback && (
                <div role={candidateFeedback.ok ? 'status' : 'alert'} style={{ marginTop: '0.6rem' }}>
                  {candidateFeedback.ok ? (
                    <p className="stdc-sr-status">{candidateFeedback.message}</p>
                  ) : (
                    <>
                      <p className="stdc-error-text">{candidateFeedback.error}</p>
                      <ul>
                        {candidateFeedback.validationErrors.map((err) => (
                          <li key={err} className="stdc-error-text">{err}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              )}
            </div>

            <div className="stdc-panel-box" style={{ marginTop: '1rem' }}>
              <h3>Auditable Change History ({auditTrail.length})</h3>
              {!hasPermission(activeRole, 'view_audit_log') ? (
                <p className="stdc-muted">
                  Switch to Editorial Reviewer or higher to inspect the detailed change log.
                </p>
              ) : (
                <ul className="stdc-history-list">
                  {auditTrail.map((entry) => (
                    <li key={`${entry.recordId}-${entry.id}`}>
                      <strong>{entry.recordId}</strong> · <span>{entry.action}</span> ·{' '}
                      <span className="stdc-muted">{entry.actorRole} @ {entry.at}</span>
                      <div>{entry.summary}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {loadState === 'ready' && activeTab === 'glossary' && (
          <section
            id="stdc-panel-glossary"
            role="tabpanel"
            aria-labelledby="stdc-tab-glossary"
          >
            <h2>Plain-Language Glossary of Official Terms</h2>
            <div className="stdc-card-grid" style={{ marginBottom: '1.25rem' }}>
              {GLOSSARY_TERMS.map((item) => (
                <article key={item.term} className="stdc-card">
                  <h3>{item.term}</h3>
                  <p style={{ margin: 0 }}>{item.plainLanguage}</p>
                </article>
              ))}
            </div>

            <h2>Related Civic Help Setu Guides (No Duplication)</h2>
            <div className="stdc-card-grid">
              {RELATED_CIVIC_GUIDES.map((guide) => (
                <article key={guide.path} className="stdc-card">
                  <h3>{guide.title}</h3>
                  <p style={{ margin: 0 }}>{guide.relationship}</p>
                  <Link to={guide.path} className="stdc-link">
                    Open related guide
                  </Link>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
