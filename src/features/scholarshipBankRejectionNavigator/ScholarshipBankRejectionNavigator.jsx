/**
 * @file ScholarshipBankRejectionNavigator.jsx
 * @description Accessible, jurisdiction-aware, versioned navigator helping residents
 * distinguish scholarship bank validation failures from eligibility decisions and
 * prepare privacy-safe correction follow-ups (Issue #6098).
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AUTHORITY_DISCLAIMER,
  DATA_MINIMIZATION_NOTICE,
  DEFAULT_CHECKLIST_ITEMS,
  INITIAL_RECORDS,
  JURISDICTION_LEVELS,
  REFERENCE_DATE,
  RELATED_CIVIC_TOOLS,
  STALE_AFTER_DAYS,
} from './catalog.js';
import {
  buildCsvExport,
  buildJsonExport,
  buildPrintableSummary,
  canPerformReviewAction,
  classifyRejectionSituation,
  createEvidenceEntry,
  detectDuplicates,
  filterRecords,
  getJourneyProgress,
  getRecordHealth,
  transitionReviewStatus,
} from './engine.js';
import { isSafeHttpsUrl, scanAndRedactSensitiveText } from './privacy.js';
import {
  DEFAULT_WORKSPACE_KEY,
  clearDraft,
  loadDraft,
  saveDraft,
} from './storage.js';
import { SUPPORTED_LOCALES, getCopy } from './translations.js';
import './navigator.css';

const TAB_IDS = ['triage', 'rules', 'evidence', 'glossary', 'governance', 'summary'];

function triggerDownload(content, filename, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function healthBadgeClass(primaryStatus) {
  if (primaryStatus === 'current') return 'sbrn-badge sbrn-badge-current';
  if (primaryStatus === 'unavailable' || primaryStatus === 'conflicting') {
    return 'sbrn-badge sbrn-badge-danger';
  }
  return 'sbrn-badge sbrn-badge-warn';
}

function categoryBadgeClass(category) {
  if (category === 'bank_validation_failure') return 'sbrn-badge sbrn-badge-bank';
  if (category === 'eligibility_or_merit_decision') return 'sbrn-badge sbrn-badge-elig';
  return 'sbrn-badge sbrn-badge-warn';
}

function initStateFromDraft(workspaceKey) {
  const loaded = loadDraft(workspaceKey);
  const saved = loaded.state || {};
  return {
    storageMode: loaded.storageMode,
    draftRecovered: loaded.recovered,
    draftError: loaded.error,
    savedAt: loaded.savedAt || null,
    locale: saved.locale === 'hi' ? 'hi' : 'en',
    lowBandwidth: Boolean(saved.lowBandwidth),
    triageAnswers: saved.triageAnswers || {
      sanctionStatus: 'unsure',
      reportedIssue: 'name_mismatch',
      jurisdictionLevel: 'national',
    },
    completedIds: Array.isArray(saved.completedIds) ? saved.completedIds : [],
    chronology: Array.isArray(saved.chronology) ? saved.chronology : [],
    privateNotes: typeof saved.privateNotes === 'string' ? saved.privateNotes : '',
  };
}

export default function ScholarshipBankRejectionNavigator({
  initialRecords = INITIAL_RECORDS,
  workspaceKey = DEFAULT_WORKSPACE_KEY,
  referenceDate = REFERENCE_DATE,
  initialLoading = false,
  initialError = '',
  initialOffline = false,
  initialTab = 'triage',
}) {
  const initial = useMemo(() => initStateFromDraft(workspaceKey), [workspaceKey]);

  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'triage'
  );
  const [records, setRecords] = useState(initialRecords);
  const [loading, setLoading] = useState(initialLoading);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [isOffline, setIsOffline] = useState(() => {
    if (initialOffline) return true;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [locale, setLocale] = useState(initial.locale);
  const [lowBandwidth, setLowBandwidth] = useState(initial.lowBandwidth);
  const [triageAnswers, setTriageAnswers] = useState(initial.triageAnswers);
  const [completedIds, setCompletedIds] = useState(initial.completedIds);
  const [chronology, setChronology] = useState(initial.chronology);
  const [privateNotes, setPrivateNotes] = useState(initial.privateNotes);

  const [storageMode, setStorageMode] = useState(initial.storageMode);
  const [draftNotice, setDraftNotice] = useState(
    initial.draftError
      ? initial.draftError
      : initial.draftRecovered
        ? getCopy(initial.locale).draftRecovered
        : ''
  );
  const [announcement, setAnnouncement] = useState('');

  // Filters for Rules & Sources
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState([]);

  // Evidence chronology form state
  const [evDate, setEvDate] = useState(referenceDate);
  const [evChannel, setEvChannel] = useState('Official scheme portal');
  const [evRefLabel, setEvRefLabel] = useState('');
  const [evKind, setEvKind] = useState('required');
  const [evSummary, setEvSummary] = useState('');
  const [evError, setEvError] = useState('');
  const [redactionWarning, setRedactionWarning] = useState('');

  // Governance / review state
  const [actorRole, setActorRole] = useState('viewer');
  const [selectedReviewId, setSelectedReviewId] = useState(
    initialRecords[0]?.id || ''
  );
  const [reviewNextStatus, setReviewNextStatus] = useState('conflicting');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState({ type: '', text: '' });

  const tabRefs = useRef({});
  const copy = useMemo(() => getCopy(locale), [locale]);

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

  useEffect(() => {
    const safeNotes = scanAndRedactSensitiveText(privateNotes).redactedText;
    const result = saveDraft(workspaceKey, {
      locale,
      lowBandwidth,
      triageAnswers,
      completedIds,
      chronology,
      privateNotes: safeNotes,
    });
    setStorageMode(result.storageMode);
  }, [workspaceKey, locale, lowBandwidth, triageAnswers, completedIds, chronology, privateNotes]);

  const triageResult = useMemo(
    () => classifyRejectionSituation(triageAnswers),
    [triageAnswers]
  );

  const progress = useMemo(
    () => getJourneyProgress(DEFAULT_CHECKLIST_ITEMS, completedIds),
    [completedIds]
  );

  const filteredRecords = useMemo(
    () =>
      filterRecords(
        records,
        {
          jurisdiction: jurisdictionFilter,
          category: categoryFilter,
          health: healthFilter,
          query: searchQuery,
        },
        referenceDate
      ),
    [records, jurisdictionFilter, categoryFilter, healthFilter, searchQuery, referenceDate]
  );

  const groupedByJurisdiction = useMemo(() => {
    const groups = {};
    for (const level of JURISDICTION_LEVELS) {
      const items = filteredRecords.filter((r) => r.jurisdictionLevel === level);
      if (items.length > 0) groups[level] = items;
    }
    return groups;
  }, [filteredRecords]);

  const duplicateReport = useMemo(() => detectDuplicates(records), [records]);

  const reviewQueue = useMemo(
    () =>
      records
        .map((record) => ({
          record,
          health: getRecordHealth(record, records, referenceDate),
        }))
        .filter(({ health }) => health.needsReview),
    [records, referenceDate]
  );

  const referencedRecords = useMemo(
    () =>
      records.filter((r) => triageResult.suggestedRecordCodes.includes(r.code)),
    [records, triageResult.suggestedRecordCodes]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummary({
        triageAnswers,
        triageResult,
        checklistItems: DEFAULT_CHECKLIST_ITEMS,
        completedIds,
        chronology,
        privateNotes,
        referencedRecords,
        generatedAt: referenceDate,
      }),
    [triageAnswers, triageResult, completedIds, chronology, privateNotes, referencedRecords, referenceDate]
  );

  const privateNotesScan = useMemo(
    () => scanAndRedactSensitiveText(privateNotes),
    [privateNotes]
  );

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TAB_IDS[nextIndex];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    }
  }

  function toggleChecklistItem(id) {
    setCompletedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function toggleHistory(id) {
    setExpandedHistoryIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAddEvidence(event) {
    event.preventDefault();
    setEvError('');
    setRedactionWarning('');
    const result = createEvidenceEntry(
      {
        date: evDate,
        channel: evChannel,
        referenceLabel: evRefLabel,
        evidenceKind: evKind,
        summary: evSummary,
      },
      chronology
    );
    if (!result.ok) {
      setEvError(result.error);
      return;
    }
    setChronology((prev) => [result.entry, ...prev]);
    setEvRefLabel('');
    setEvSummary('');
    if (result.hadSensitiveData) {
      setRedactionWarning(
        `Sensitive values were automatically redacted (${result.redactedFindings
          .map((f) => f.label)
          .join(', ')}). Never enter passwords, OTPs, full Aadhaar/PAN, or account numbers.`
      );
    }
    setAnnouncement('User-entered evidence note added locally.');
  }

  function handleReviewSubmit(event) {
    event.preventDefault();
    const target = records.find((r) => r.id === selectedReviewId);
    if (!target) {
      setReviewFeedback({ type: 'error', text: 'Select a valid record to review.' });
      return;
    }
    const result = transitionReviewStatus(target, {
      nextStatus: reviewNextStatus,
      actorRole,
      reviewerNote: reviewNote,
      timestamp: `${referenceDate}T12:00:00Z`,
    });
    if (!result.ok) {
      setReviewFeedback({ type: 'error', text: result.error });
      return;
    }
    setRecords((prev) =>
      prev.map((rec) => (rec.id === target.id ? result.record : rec))
    );
    setReviewNote('');
    setReviewFeedback({
      type: 'ok',
      text: result.redactedSensitiveData
        ? 'Review transition logged with audit history. Sensitive text in the note was redacted.'
        : 'Review transition logged with audit history.',
    });
  }

  function handleClearDraft() {
    clearDraft(workspaceKey);
    setCompletedIds([]);
    setChronology([]);
    setPrivateNotes('');
    setTriageAnswers({
      sanctionStatus: 'unsure',
      reportedIssue: 'name_mismatch',
      jurisdictionLevel: 'national',
    });
    setDraftNotice('Local draft cleared.');
    setAnnouncement('Local draft cleared.');
  }

  function handleRetryLoad() {
    setErrorMsg('');
    setLoading(false);
    setRecords(initialRecords);
    setAnnouncement('Reference records reloaded.');
  }

  const selectedReviewRecord = records.find((r) => r.id === selectedReviewId) || records[0];

  return (
    <main
      className={`sbrn-page${lowBandwidth ? ' sbrn-low-bw' : ''}`}
      aria-labelledby="sbrn-page-title"
    >
      <div className="sbrn-sr-only" aria-live="polite">
        {announcement}
      </div>

      <header className="sbrn-hero">
        <div className="sbrn-hero-top">
          <span className="sbrn-kicker">{copy.kicker}</span>
          <div className="sbrn-controls-inline sbrn-no-print">
            <label className="sbrn-toggle-label" htmlFor="sbrn-locale">
              <span>Language</span>
              <select
                id="sbrn-locale"
                className="sbrn-select"
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeLabel}
                  </option>
                ))}
              </select>
            </label>
            <label className="sbrn-toggle-label">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{copy.lowBandwidthToggle}</span>
            </label>
          </div>
        </div>

        <h1 id="sbrn-page-title">{copy.title}</h1>
        <p className="sbrn-subtitle">{copy.subtitle}</p>

        <div className="sbrn-callout sbrn-callout-info" role="note">
          <strong>Authority boundary: </strong>
          {copy.independentNotice}
        </div>
        <div className="sbrn-callout sbrn-callout-warn" role="note">
          <strong>Privacy safeguard: </strong>
          {copy.privacyBanner}
        </div>
        {isOffline && (
          <div className="sbrn-callout sbrn-callout-danger" role="status">
            <strong>Offline mode: </strong>
            {copy.offlineBanner}
          </div>
        )}

        <div className="sbrn-status-strip">
          <span>
            Journey checklist:{' '}
            <strong>
              {progress.completed}/{progress.total} ({progress.percent}%)
            </strong>{' '}
            · Required: {progress.requiredCompleted}/{progress.requiredTotal}
          </span>
          <span aria-live="polite">
            {storageMode === 'localStorage' ? copy.draftSaved : copy.draftMemoryOnly}
            {draftNotice ? ` — ${draftNotice}` : ''}
          </span>
        </div>
        <div
          className="sbrn-progress-track"
          role="progressbar"
          aria-label="Correction preparation checklist progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.percent}
        >
          <div
            className="sbrn-progress-fill"
            style={{ width: `${progress.percent}%` }}
          />
        </div>
      </header>

      {loading ? (
        <section className="sbrn-card" role="status" aria-live="polite">
          <h2>{copy.loadingTitle}</h2>
          <p className="sbrn-muted">
            Checking jurisdiction rules, freshness windows, and local draft recovery.
          </p>
        </section>
      ) : errorMsg ? (
        <section className="sbrn-card sbrn-callout-danger" role="alert">
          <h2>{copy.errorTitle}</h2>
          <p>{errorMsg}</p>
          <p className="sbrn-muted">{copy.errorBody}</p>
          <button type="button" className="sbrn-btn" onClick={handleRetryLoad}>
            {copy.retryButton}
          </button>
        </section>
      ) : (
        <>
          <div
            className="sbrn-tablist sbrn-no-print"
            role="tablist"
            aria-label="Scholarship bank rejection navigator sections"
          >
            {TAB_IDS.map((tabId, index) => (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                id={`sbrn-tab-${tabId}`}
                type="button"
                role="tab"
                className="sbrn-tab"
                aria-selected={activeTab === tabId}
                aria-controls={`sbrn-panel-${tabId}`}
                tabIndex={activeTab === tabId ? 0 : -1}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {copy.tabs[tabId]}
              </button>
            ))}
          </div>

          {activeTab === 'triage' && (
            <section
              id="sbrn-panel-triage"
              role="tabpanel"
              aria-labelledby="sbrn-tab-triage"
            >
              <div className="sbrn-grid-2">
                <article className="sbrn-card">
                  <h2>Step 1: Describe what the official portal shows</h2>
                  <p className="sbrn-muted">
                    Select non-sensitive status categories only. Nothing is sent to any server.
                  </p>
                  <div className="sbrn-fields">
                    <label className="sbrn-field" htmlFor="sbrn-sanction-status">
                      <span>Application approval / sanction stage</span>
                      <select
                        id="sbrn-sanction-status"
                        className="sbrn-select"
                        value={triageAnswers.sanctionStatus}
                        onChange={(e) =>
                          setTriageAnswers((prev) => ({
                            ...prev,
                            sanctionStatus: e.target.value,
                          }))
                        }
                      >
                        <option value="unsure">Not sure / not shown</option>
                        <option value="approved_or_sanctioned">
                          Approved or sanctioned, payment failed/returned
                        </option>
                        <option value="defective_or_rejected">
                          Marked defective or rejected before sanction
                        </option>
                        <option value="pending_verification">
                          Still pending institute or district verification
                        </option>
                      </select>
                    </label>

                    <label className="sbrn-field" htmlFor="sbrn-reported-issue">
                      <span>Reported error / reason category</span>
                      <select
                        id="sbrn-reported-issue"
                        className="sbrn-select"
                        value={triageAnswers.reportedIssue}
                        onChange={(e) =>
                          setTriageAnswers((prev) => ({
                            ...prev,
                            reportedIssue: e.target.value,
                          }))
                        }
                      >
                        <option value="name_mismatch">
                          Name mismatch between scheme and bank
                        </option>
                        <option value="aadhaar_not_seeded">
                          Aadhaar not seeded / inactive NPCI DBT mapping
                        </option>
                        <option value="dormant_kyc_limit">
                          Account dormant, frozen, closed, or KYC/limit cap
                        </option>
                        <option value="ifsc_changed">
                          Invalid or retired IFSC after bank merger
                        </option>
                        <option value="duplicate_scheme">
                          Duplicate application / overlapping scholarship
                        </option>
                        <option value="document_defect">
                          Income / caste / domicile document defect
                        </option>
                        <option value="income_caste_attendance">
                          Eligibility rule (income, merit, attendance)
                        </option>
                        <option value="unsure">Unclear wording / status unavailable</option>
                      </select>
                    </label>

                    <label className="sbrn-field" htmlFor="sbrn-triage-jurisdiction">
                      <span>Scheme jurisdiction level</span>
                      <select
                        id="sbrn-triage-jurisdiction"
                        className="sbrn-select"
                        value={triageAnswers.jurisdictionLevel}
                        onChange={(e) =>
                          setTriageAnswers((prev) => ({
                            ...prev,
                            jurisdictionLevel: e.target.value,
                          }))
                        }
                      >
                        {JURISDICTION_LEVELS.map((level) => (
                          <option key={level} value={level}>
                            {copy.jurisdictionLabels[level]}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </article>

                <article className="sbrn-card" aria-live="polite">
                  <h2>Step 2: Guidance result (not an official decision)</h2>
                  <div className="sbrn-badges">
                    <span className={categoryBadgeClass(triageResult.classification)}>
                      {copy.categoryLabels[triageResult.classification]}
                    </span>
                    <span className="sbrn-badge">
                      {copy.jurisdictionLabels[triageResult.jurisdictionLevel]}
                    </span>
                  </div>
                  <h3>{triageResult.headline}</h3>
                  <p>{triageResult.plainExplanation}</p>
                  <p>
                    <strong>Likely responsible body: </strong>
                    {triageResult.recommendedOwner}
                  </p>
                  <div className="sbrn-callout sbrn-callout-warn">
                    {triageResult.disclaimer}
                  </div>
                </article>
              </div>

              <div className="sbrn-grid-2">
                <article className="sbrn-card">
                  <h3>Required vs optional evidence</h3>
                  <p className="sbrn-muted">
                    Present sensitive originals only directly to your bank branch or official authority — never upload them here.
                  </p>
                  <h4>{copy.evidenceKindLabels.required}</h4>
                  <ul className="sbrn-list">
                    {triageResult.requiredEvidence.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <h4>{copy.evidenceKindLabels.optional}</h4>
                  <ul className="sbrn-list">
                    {triageResult.optionalEvidence.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </article>

                <article className="sbrn-card">
                  <h3>Matching published references</h3>
                  {referencedRecords.length === 0 ? (
                    <p className="sbrn-muted">
                      Browse the Rules &amp; Sources tab for all jurisdiction-separated records.
                    </p>
                  ) : (
                    referencedRecords.map((rec) => {
                      const health = getRecordHealth(rec, records, referenceDate);
                      return (
                        <div key={rec.id} className="sbrn-callout">
                          <strong>{rec.title}</strong>
                          <div className="sbrn-badges">
                            <span className={healthBadgeClass(health.primaryStatus)}>
                              {copy.healthLabels[health.primaryStatus]}
                            </span>
                            <span className="sbrn-badge">
                              {copy.sourceTypeLabels[rec.sourceType]}
                            </span>
                          </div>
                          <p className="sbrn-muted">
                            {rec.issuingAuthority} · Verified: {rec.lastVerifiedAt}
                          </p>
                          {isSafeHttpsUrl(rec.sourceUrl) && (
                            <a
                              className="sbrn-link"
                              href={rec.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {rec.sourceLabel || 'Open official source'}
                            </a>
                          )}
                        </div>
                      );
                    })
                  )}
                </article>
              </div>

              <article className="sbrn-card">
                <h3>Related Civic Help Setu scholarship tools (no duplication)</h3>
                <div className="sbrn-grid-2">
                  {RELATED_CIVIC_TOOLS.map((tool) => (
                    <div key={tool.to} className="sbrn-callout">
                      <Link className="sbrn-link" to={tool.to}>
                        <strong>{tool.title}</strong>
                      </Link>
                      <p className="sbrn-muted">{tool.description}</p>
                    </div>
                  ))}
                </div>
              </article>
            </section>
          )}

          {activeTab === 'rules' && (
            <section
              id="sbrn-panel-rules"
              role="tabpanel"
              aria-labelledby="sbrn-tab-rules"
            >
              <article className="sbrn-card sbrn-no-print">
                <h2>Filter jurisdiction-separated rules and sources</h2>
                <p className="sbrn-muted">
                  Reference review date: {referenceDate}. Records older than {STALE_AFTER_DAYS} days are flagged stale.
                </p>
                <div className="sbrn-fields">
                  <label className="sbrn-field" htmlFor="sbrn-search">
                    <span>Search rules or authorities</span>
                    <input
                      id="sbrn-search"
                      className="sbrn-input"
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="e.g. name mismatch, PFMS, IFSC, MahaDBT"
                    />
                  </label>
                  <label className="sbrn-field" htmlFor="sbrn-filter-jurisdiction">
                    <span>Jurisdiction</span>
                    <select
                      id="sbrn-filter-jurisdiction"
                      className="sbrn-select"
                      value={jurisdictionFilter}
                      onChange={(e) => setJurisdictionFilter(e.target.value)}
                    >
                      <option value="all">All jurisdictions</option>
                      {JURISDICTION_LEVELS.map((level) => (
                        <option key={level} value={level}>
                          {copy.jurisdictionLabels[level]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="sbrn-field" htmlFor="sbrn-filter-category">
                    <span>Issue category</span>
                    <select
                      id="sbrn-filter-category"
                      className="sbrn-select"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="all">All categories</option>
                      <option value="bank_validation_failure">Bank validation failure</option>
                      <option value="eligibility_or_merit_decision">
                        Eligibility / verification decision
                      </option>
                      <option value="unclear_needs_triage">Unclear / local triage</option>
                    </select>
                  </label>
                  <label className="sbrn-field" htmlFor="sbrn-filter-health">
                    <span>Freshness / review status</span>
                    <select
                      id="sbrn-filter-health"
                      className="sbrn-select"
                      value={healthFilter}
                      onChange={(e) => setHealthFilter(e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      <option value="current">Current &amp; verified</option>
                      <option value="needs_review">Needs review</option>
                      <option value="stale">Stale</option>
                      <option value="conflicting">Conflicting</option>
                      <option value="incomplete">Incomplete</option>
                      <option value="unavailable">Unavailable</option>
                      <option value="superseded">Superseded history</option>
                    </select>
                  </label>
                </div>
                <div className="sbrn-actions">
                  <button
                    type="button"
                    className="sbrn-btn sbrn-btn-secondary"
                    onClick={() => {
                      setJurisdictionFilter('all');
                      setCategoryFilter('all');
                      setHealthFilter('all');
                      setSearchQuery('');
                    }}
                  >
                    {copy.resetFilters}
                  </button>
                  <span className="sbrn-muted" aria-live="polite">
                    Showing {filteredRecords.length} of {records.length} record(s)
                  </span>
                </div>
              </article>

              {filteredRecords.length === 0 ? (
                <article className="sbrn-card" role="status">
                  <h3>{copy.emptyTitle}</h3>
                  <p className="sbrn-muted">{copy.emptyBody}</p>
                </article>
              ) : (
                Object.entries(groupedByJurisdiction).map(([level, levelRecords]) => (
                  <div key={level} className="sbrn-jurisdiction-section">
                    <h2 className="sbrn-jurisdiction-heading">
                      {copy.jurisdictionLabels[level]} rules ({levelRecords.length})
                    </h2>
                    {levelRecords.map((rec) => {
                      const health = getRecordHealth(rec, records, referenceDate);
                      const isExpanded = expandedHistoryIds.includes(rec.id);
                      return (
                        <article key={rec.id} className="sbrn-card">
                          <h3>
                            {rec.title}{' '}
                            <span className="sbrn-muted">(v{rec.version})</span>
                          </h3>
                          <div className="sbrn-badges">
                            <span className={categoryBadgeClass(rec.category)}>
                              {copy.categoryLabels[rec.category]}
                            </span>
                            <span className={healthBadgeClass(health.primaryStatus)}>
                              {copy.healthLabels[health.primaryStatus]}
                            </span>
                            <span className="sbrn-badge">
                              {copy.sourceTypeLabels[rec.sourceType]}
                            </span>
                            <span className="sbrn-badge">
                              {copy.jurisdictionLabels[rec.jurisdictionLevel]}
                            </span>
                          </div>

                          <p>{rec.plainLanguageSummary}</p>
                          <p>
                            <strong>What this does not mean: </strong>
                            {rec.whatItDoesNotMean}
                          </p>

                          {health.reasons.length > 0 && (
                            <div className="sbrn-callout sbrn-callout-warn" role="note">
                              <strong>Status flags: </strong>
                              <ul className="sbrn-list">
                                {health.reasons.map((reason) => (
                                  <li key={reason}>{reason}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <dl className="sbrn-meta-grid">
                            <div>
                              <dt>Issuing authority</dt>
                              <dd>{rec.issuingAuthority}</dd>
                            </div>
                            <div>
                              <dt>Owning correction body</dt>
                              <dd>{rec.owningCorrectionBody}</dd>
                            </div>
                            <div>
                              <dt>Published / Effective</dt>
                              <dd>
                                {rec.publicationDate || 'Not recorded'} /{' '}
                                {rec.effectiveDate || 'Not verified'}
                              </dd>
                            </div>
                            <div>
                              <dt>Last verified</dt>
                              <dd>
                                {rec.lastVerifiedAt || 'Not verified'}
                                {health.freshness.ageDays !== null
                                  ? ` (${health.freshness.ageDays}d ago)`
                                  : ''}
                              </dd>
                            </div>
                          </dl>

                          <div className="sbrn-grid-2">
                            <div>
                              <h4>Required evidence (official channel only)</h4>
                              <ul className="sbrn-list">
                                {rec.requiredEvidence.map((item) => (
                                  <li key={item}>{item}</li>
                                ))}
                              </ul>
                            </div>
                            <div>
                              <h4>Official next steps</h4>
                              <ol className="sbrn-list">
                                {rec.nextOfficialSteps.map((step) => (
                                  <li key={step}>{step}</li>
                                ))}
                              </ol>
                            </div>
                          </div>

                          <div className="sbrn-actions">
                            {isSafeHttpsUrl(rec.sourceUrl) && (
                              <a
                                className="sbrn-btn sbrn-btn-secondary"
                                href={rec.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {rec.sourceLabel || 'Open official portal'}
                              </a>
                            )}
                            <button
                              type="button"
                              className="sbrn-btn sbrn-btn-secondary"
                              aria-expanded={isExpanded}
                              onClick={() => toggleHistory(rec.id)}
                            >
                              {isExpanded ? 'Hide version history' : 'Show version & audit history'}
                            </button>
                          </div>

                          {isExpanded && (
                            <div className="sbrn-callout">
                              <p>
                                <strong>Record ID:</strong> {rec.id} ·{' '}
                                <strong>Supersedes:</strong> {rec.supersedesId || 'None'} ·{' '}
                                <strong>Superseded by:</strong> {rec.supersededById || 'Current'}
                              </p>
                              <h4>Change history</h4>
                              <ul className="sbrn-list">
                                {(rec.changeHistory || []).map((entry) => (
                                  <li key={entry.id}>
                                    v{entry.version} · {entry.action} ({entry.actorRole},{' '}
                                    {entry.timestamp}) — {entry.reason}
                                  </li>
                                ))}
                              </ul>
                              {(rec.reviewerNotes || []).length > 0 && (
                                <>
                                  <h4>Reviewer notes</h4>
                                  <ul className="sbrn-list">
                                    {rec.reviewerNotes.map((rn) => (
                                      <li key={rn.id}>
                                        [{rn.authorRole} · {rn.createdAt}] {rn.note}
                                      </li>
                                    ))}
                                  </ul>
                                </>
                              )}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                ))
              )}
            </section>
          )}

          {activeTab === 'evidence' && (
            <section
              id="sbrn-panel-evidence"
              role="tabpanel"
              aria-labelledby="sbrn-tab-evidence"
            >
              <article className="sbrn-card">
                <div className="sbrn-badges">
                  <span className="sbrn-badge sbrn-badge-user">{copy.userEnteredBadge}</span>
                </div>
                <h2>Preparation checklist</h2>
                <p className="sbrn-muted">
                  Tick items as you prepare. Checklist progress is saved only in your browser and never updates any government portal.
                </p>
                <ul className="sbrn-checklist">
                  {DEFAULT_CHECKLIST_ITEMS.map((item) => {
                    const checked = completedIds.includes(item.id);
                    return (
                      <li key={item.id}>
                        <label className={`sbrn-check-row${checked ? ' done' : ''}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleChecklistItem(item.id)}
                          />
                          <span>
                            <strong>
                              [{item.kind === 'required' ? 'Required' : 'Optional'}] {item.label}
                            </strong>
                            <br />
                            <span className="sbrn-muted">{item.detail}</span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </article>

              <div className="sbrn-grid-2">
                <article className="sbrn-card">
                  <h2>Add evidence / follow-up chronology entry</h2>
                  <p className="sbrn-muted">{DATA_MINIMIZATION_NOTICE}</p>
                  <form onSubmit={handleAddEvidence}>
                    <div className="sbrn-fields">
                      <label className="sbrn-field" htmlFor="sbrn-ev-date">
                        <span>Date checked / submitted</span>
                        <input
                          id="sbrn-ev-date"
                          className="sbrn-input"
                          type="date"
                          value={evDate}
                          onChange={(e) => setEvDate(e.target.value)}
                          required
                        />
                      </label>
                      <label className="sbrn-field" htmlFor="sbrn-ev-channel">
                        <span>Channel</span>
                        <select
                          id="sbrn-ev-channel"
                          className="sbrn-select"
                          value={evChannel}
                          onChange={(e) => setEvChannel(e.target.value)}
                        >
                          <option>Official scheme portal</option>
                          <option>Bank branch / official bank desk</option>
                          <option>Institute nodal officer</option>
                          <option>District / state welfare office</option>
                          <option>Official grievance portal</option>
                        </select>
                      </label>
                      <label className="sbrn-field" htmlFor="sbrn-ev-ref">
                        <span>Masked reference label (optional)</span>
                        <input
                          id="sbrn-ev-ref"
                          className="sbrn-input"
                          type="text"
                          value={evRefLabel}
                          onChange={(e) => setEvRefLabel(e.target.value)}
                          placeholder="e.g. BANK-TKT-01 or APP-****42"
                          maxLength={40}
                        />
                      </label>
                      <label className="sbrn-field" htmlFor="sbrn-ev-kind">
                        <span>Evidence type</span>
                        <select
                          id="sbrn-ev-kind"
                          className="sbrn-select"
                          value={evKind}
                          onChange={(e) => setEvKind(e.target.value)}
                        >
                          <option value="required">Required evidence / receipt</option>
                          <option value="optional">Optional supporting note</option>
                        </select>
                      </label>
                      <label className="sbrn-field sbrn-field-wide" htmlFor="sbrn-ev-summary">
                        <span>Non-sensitive summary of status or reply</span>
                        <textarea
                          id="sbrn-ev-summary"
                          className="sbrn-textarea"
                          rows={3}
                          maxLength={600}
                          value={evSummary}
                          onChange={(e) => setEvSummary(e.target.value)}
                          placeholder="Record only non-sensitive wording. Do NOT enter OTP, password, Aadhaar, PAN, or full account number."
                        />
                      </label>
                    </div>
                    {evError && (
                      <div className="sbrn-callout sbrn-callout-danger" role="alert">
                        {evError}
                      </div>
                    )}
                    {redactionWarning && (
                      <div className="sbrn-callout sbrn-callout-warn" role="alert">
                        {redactionWarning}
                      </div>
                    )}
                    <div className="sbrn-actions">
                      <button type="submit" className="sbrn-btn">
                        Add user-entered note
                      </button>
                    </div>
                  </form>
                </article>

                <article className="sbrn-card">
                  <h2>Private follow-up notes (local only)</h2>
                  <div className="sbrn-badges">
                    <span className="sbrn-badge sbrn-badge-user">{copy.userEnteredBadge}</span>
                  </div>
                  <label className="sbrn-field" htmlFor="sbrn-private-notes">
                    <span>Questions to ask the bank or nodal officer</span>
                    <textarea
                      id="sbrn-private-notes"
                      className="sbrn-textarea"
                      rows={5}
                      maxLength={1000}
                      value={privateNotes}
                      onChange={(e) => setPrivateNotes(e.target.value)}
                      placeholder="Example: Confirm whether scheme uses APBS or account/IFSC routing."
                    />
                  </label>
                  {privateNotesScan.hadSensitiveData && (
                    <div className="sbrn-callout sbrn-callout-warn" role="alert">
                      Sensitive patterns detected ({privateNotesScan.findings.map((f) => f.label).join(', ')}). They are automatically redacted in saved drafts and exports.
                    </div>
                  )}
                  <p className="sbrn-muted">{privateNotes.length}/1000 characters.</p>
                </article>
              </div>

              <article className="sbrn-card">
                <h2>Recorded evidence chronology ({chronology.length})</h2>
                {chronology.length === 0 ? (
                  <p className="sbrn-muted">
                    No chronology entries yet. Add dated enquiries or receipts above.
                  </p>
                ) : (
                  <div className="sbrn-table-wrap">
                    <table className="sbrn-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Channel</th>
                          <th>Masked Ref</th>
                          <th>Summary</th>
                          <th>Source Label</th>
                        </tr>
                      </thead>
                      <tbody>
                        {chronology.map((entry) => (
                          <tr key={entry.id}>
                            <td>{entry.date}</td>
                            <td>{entry.channel}</td>
                            <td>{entry.referenceLabel || '—'}</td>
                            <td>
                              {entry.summary}
                              {entry.redactedSensitiveData && (
                                <span className="sbrn-badge sbrn-badge-warn">
                                  {' '}
                                  Auto-redacted
                                </span>
                              )}
                            </td>
                            <td>
                              <span className="sbrn-badge sbrn-badge-user">
                                {copy.userEnteredBadge}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </article>
            </section>
          )}

          {activeTab === 'glossary' && (
            <section
              id="sbrn-panel-glossary"
              role="tabpanel"
              aria-labelledby="sbrn-tab-glossary"
            >
              <article className="sbrn-card">
                <h2>Plain-language terminology guide</h2>
                <p className="sbrn-muted">
                  Official terms explained without specialist jargon. Verified source summaries are distinguished from general preparation guidance.
                </p>
                <div className="sbrn-grid-2">
                  {copy.glossary.map((item) => (
                    <article key={item.term} className="sbrn-callout">
                      <h3>{item.term}</h3>
                      <span className="sbrn-badge">
                        {copy.sourceTypeLabels[item.sourceType] || item.sourceType}
                      </span>
                      <p>{item.plainMeaning}</p>
                      <p className="sbrn-muted">
                        <strong>Why it matters: </strong>
                        {item.whyItMatters}
                      </p>
                    </article>
                  ))}
                </div>
              </article>
            </section>
          )}

          {activeTab === 'governance' && (
            <section
              id="sbrn-panel-governance"
              role="tabpanel"
              aria-labelledby="sbrn-tab-governance"
            >
              <div className="sbrn-grid-2">
                <article className="sbrn-card">
                  <h2>Duplicate detection report</h2>
                  {duplicateReport.length === 0 ? (
                    <p className="sbrn-muted">
                      No duplicate active record IDs, composite keys, or titles detected across {records.length} records.
                    </p>
                  ) : (
                    <ul className="sbrn-list">
                      {duplicateReport.map((dup) => (
                        <li key={`${dup.type}-${dup.key}`}>{dup.message}</li>
                      ))}
                    </ul>
                  )}
                </article>

                <article className="sbrn-card">
                  <h2>Editorial review queue ({reviewQueue.length})</h2>
                  <ul className="sbrn-list">
                    {reviewQueue.map(({ record, health }) => (
                      <li key={record.id}>
                        <strong>{record.title}</strong> ({record.jurisdictionLevel}) —{' '}
                        {health.flags.join(', ')}
                      </li>
                    ))}
                  </ul>
                </article>
              </div>

              <article className="sbrn-card">
                <h2>Reviewer action &amp; permission simulation</h2>
                <p className="sbrn-muted">
                  Residents/viewers can inspect audit trails but cannot change record verification status. Editorial reviewers can flag records; maintainers can mark verified or amend versions.
                </p>
                <form onSubmit={handleReviewSubmit}>
                  <div className="sbrn-fields">
                    <label className="sbrn-field" htmlFor="sbrn-actor-role">
                      <span>Active role</span>
                      <select
                        id="sbrn-actor-role"
                        className="sbrn-select"
                        value={actorRole}
                        onChange={(e) => {
                          setActorRole(e.target.value);
                          setReviewFeedback({ type: '', text: '' });
                        }}
                      >
                        <option value="viewer">Resident / Viewer (read-only)</option>
                        <option value="reviewer">Editorial Reviewer</option>
                        <option value="maintainer">Maintainer</option>
                      </select>
                    </label>
                    <label className="sbrn-field" htmlFor="sbrn-review-record">
                      <span>Record</span>
                      <select
                        id="sbrn-review-record"
                        className="sbrn-select"
                        value={selectedReviewId}
                        onChange={(e) => setSelectedReviewId(e.target.value)}
                      >
                        {records.map((r) => (
                          <option key={r.id} value={r.id}>
                            [{r.jurisdictionLevel}] {r.title} (v{r.version})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="sbrn-field" htmlFor="sbrn-review-status">
                      <span>Target status</span>
                      <select
                        id="sbrn-review-status"
                        className="sbrn-select"
                        value={reviewNextStatus}
                        onChange={(e) => setReviewNextStatus(e.target.value)}
                      >
                        <option value="conflicting">Flag conflicting</option>
                        <option value="stale">Flag stale</option>
                        <option value="incomplete">Mark incomplete</option>
                        <option value="unavailable">Mark unavailable</option>
                        <option value="unverified">Mark unverified</option>
                        <option value="verified">Mark verified (maintainer only)</option>
                      </select>
                    </label>
                    <label className="sbrn-field sbrn-field-wide" htmlFor="sbrn-review-note">
                      <span>Reviewer note (auto-redacted before audit log)</span>
                      <textarea
                        id="sbrn-review-note"
                        className="sbrn-textarea"
                        rows={2}
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="State what was verified or why the record is flagged."
                      />
                    </label>
                  </div>
                  {!canPerformReviewAction(actorRole, 'flag_conflict') && (
                    <div className="sbrn-callout sbrn-callout-info" role="note">
                      Read-only role active: status changes require Editorial Reviewer or Maintainer permission.
                    </div>
                  )}
                  {reviewFeedback.text && (
                    <div
                      className={`sbrn-callout ${
                        reviewFeedback.type === 'error'
                          ? 'sbrn-callout-danger'
                          : 'sbrn-callout-ok'
                      }`}
                      role={reviewFeedback.type === 'error' ? 'alert' : 'status'}
                    >
                      {reviewFeedback.text}
                    </div>
                  )}
                  <div className="sbrn-actions">
                    <button type="submit" className="sbrn-btn">
                      Apply review status
                    </button>
                  </div>
                </form>

                {selectedReviewRecord && (
                  <div className="sbrn-callout">
                    <h3>Audit trail: {selectedReviewRecord.title}</h3>
                    <ul className="sbrn-list">
                      {(selectedReviewRecord.changeHistory || []).map((entry) => (
                        <li key={entry.id}>
                          v{entry.version} · {entry.action} · {entry.actorRole} ·{' '}
                          {entry.timestamp} — {entry.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            </section>
          )}

          {activeTab === 'summary' && (
            <section
              id="sbrn-panel-summary"
              role="tabpanel"
              aria-labelledby="sbrn-tab-summary"
            >
              <article className="sbrn-card">
                <h2>Printable summary &amp; safe exports</h2>
                <p className="sbrn-muted">
                  Official published reference info and user-entered preparation notes are strictly separated in every view and export.
                </p>
                <div className="sbrn-actions sbrn-no-print">
                  <button
                    type="button"
                    className="sbrn-btn"
                    onClick={() => {
                      if (typeof window !== 'undefined' && window.print) window.print();
                    }}
                  >
                    Print summary
                  </button>
                  <button
                    type="button"
                    className="sbrn-btn sbrn-btn-secondary"
                    onClick={() =>
                      triggerDownload(
                        printableSummary,
                        'scholarship-bank-rejection-summary.txt',
                        'text/plain;charset=utf-8'
                      )
                    }
                  >
                    Download .txt summary
                  </button>
                  <button
                    type="button"
                    className="sbrn-btn sbrn-btn-secondary"
                    onClick={() =>
                      triggerDownload(
                        buildJsonExport({
                          records,
                          triageAnswers,
                          triageResult,
                          completedIds,
                          chronology,
                          privateNotes,
                        }),
                        'scholarship-bank-rejection-navigator.json',
                        'application/json;charset=utf-8'
                      )
                    }
                  >
                    Export JSON
                  </button>
                  <button
                    type="button"
                    className="sbrn-btn sbrn-btn-secondary"
                    onClick={() =>
                      triggerDownload(
                        buildCsvExport(records, referenceDate),
                        'scholarship-bank-rejection-rules.csv',
                        'text/csv;charset=utf-8'
                      )
                    }
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    className="sbrn-btn sbrn-btn-secondary"
                    onClick={handleClearDraft}
                  >
                    Clear local draft
                  </button>
                </div>

                <pre className="sbrn-summary-pre" aria-label="Printable summary preview">
                  {printableSummary}
                </pre>

                <p className="sbrn-muted">{AUTHORITY_DISCLAIMER}</p>
              </article>
            </section>
          )}
        </>
      )}
    </main>
  );
}
