import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BENEFIT_CATEGORIES,
  BOCW_CHECKLISTS,
  BOCW_GLOSSARY,
  BOCW_TRANSLATIONS,
  CHECKLIST_KINDS,
  CONTENT_KIND,
  EVIDENCE_LOG_LABELS,
  EVIDENCE_LOG_TYPES,
  GUIDED_JOURNEY_STEPS,
  INDIAN_STATES_AND_UTS,
  NO_GUARANTEE_NOTICE,
  NO_SENSITIVE_UPLOAD_NOTICE,
  SOURCE_CORRECTION_TYPES,
  SUPPORTED_LANGUAGES,
  WORK_HISTORY_ISSUERS,
} from '../data/bocwBenefitReconciliationData';
import {
  BocwEvidenceLogStore,
  BocwSourceCorrectionQueue,
  buildPrintableChronology,
  exportChronologyJson,
  exportChronologyMarkdown,
  exportSourceCorrectionDrafts,
  getCessNavigationInfo,
  listBenefitRules,
  reconcileWorkerRegistrationAndBenefits,
  validateNoCredentialsOrSensitivePII,
} from '../services/bocwBenefitReconciliationService';
import {
  clearBocwWorkspaceState,
  getBocwStorageConsent,
  loadBocwWorkspaceStateWithStatus,
  saveBocwWorkspaceState,
  setBocwStorageConsent,
} from '../services/bocwBenefitReconciliationStorage';
import { LanguageContext } from '../context/LanguageContext';
import './BocwBenefitReconciliationPage.css';

const TAB_IDS = ['reconcile', 'benefits', 'cess', 'checklists', 'evidence', 'review'];

const DEFAULT_WORKER_INPUT = {
  state: 'Uttar Pradesh',
  district: '',
  workerAge: '34',
  registrationDate: '2024-06-15',
  lastRenewalDate: '2026-06-15',
  contributionPaidUntil: '',
  daysWorkedLast12Months: '110',
  workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
  hasContributionReceipt: true,
  targetBenefitCategory: 'ALL',
};

function browserStorage() {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(href);
}

export default function BocwBenefitReconciliationPage({
  storage: customStorage,
  initialState,
  initialLanguage,
  initialTab = 'reconcile',
  referenceDate = new Date().toISOString().slice(0, 10),
  initialEvidenceEntries = [],
} = {}) {
  const storage = customStorage !== undefined ? customStorage : browserStorage();
  const langCtx = useContext(LanguageContext);

  const initialLangCode =
    initialLanguage ||
    (langCtx?.language && BOCW_TRANSLATIONS[langCtx.language] ? langCtx.language : 'en');

  const [language, setLanguage] = useState(initialLangCode);
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'reconcile'
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [formError, setFormError] = useState('');

  const [consentGranted, setConsentGranted] = useState(() => getBocwStorageConsent(storage));
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean' ? !navigator.onLine : false
  );
  const [benefitReviewFilter, setBenefitReviewFilter] = useState('all');
  const [reviewerNoteDrafts, setReviewerNoteDrafts] = useState({});
  const [draftRetryTick, setDraftRetryTick] = useState(0);

  const recoveryResult = useMemo(() => {
    void draftRetryTick;
    return loadBocwWorkspaceStateWithStatus({ storage });
  }, [storage, draftRetryTick]);

  const savedSnapshot = useMemo(() => {
    if (!consentGranted) return null;
    return recoveryResult.state;
  }, [consentGranted, recoveryResult]);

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

  const [workerInput, setWorkerInput] = useState(() => ({
    ...DEFAULT_WORKER_INPUT,
    ...(savedSnapshot?.workerInput || {}),
    ...(initialState ? { state: initialState } : {}),
  }));

  const [checklistProgress, setChecklistProgress] = useState(
    () => savedSnapshot?.checklistProgress || {}
  );

  const [evidenceEntries, setEvidenceEntries] = useState(() => {
    if (Array.isArray(savedSnapshot?.evidenceLog) && savedSnapshot.evidenceLog.length > 0) {
      return savedSnapshot.evidenceLog;
    }
    return initialEvidenceEntries;
  });

  const [sourceCorrectionReports, setSourceCorrectionReports] = useState(
    () => savedSnapshot?.sourceCorrectionReports || []
  );

  const [newEvidence, setNewEvidence] = useState({
    eventType: 'BENEFIT_APPLICATION',
    eventDate: referenceDate,
    title: '',
    authorityOrOffice: '',
    maskedReference: '',
    notes: '',
    evidenceVerifiedByWorker: true,
  });

  const [newSourceCorrection, setNewSourceCorrection] = useState({
    ruleId: '',
    issueType: SOURCE_CORRECTION_TYPES[0],
    sourceUrl: '',
    notes: '',
  });

  const tabRefs = useRef({});
  const t = BOCW_TRANSLATIONS[language] || BOCW_TRANSLATIONS.en;

  const persistIfConsented = useCallback(
    (nextWorkerInput, nextChecklistProgress, nextEvidenceLog, nextSourceReports) => {
      if (!consentGranted || !storage) return;
      saveBocwWorkspaceState(
        {
          workerInput: nextWorkerInput,
          checklistProgress: nextChecklistProgress,
          evidenceLog: nextEvidenceLog,
          sourceCorrectionReports: nextSourceReports ?? sourceCorrectionReports,
        },
        { storage }
      );
    },
    [consentGranted, storage, sourceCorrectionReports]
  );

  const reconciliation = useMemo(() => {
    const check = validateNoCredentialsOrSensitivePII(workerInput);
    if (!check.safe) {
      return {
        error: `Sensitive identity or credential data detected (${check.violations.join(', ')}). Remove Aadhaar, PAN, phone, email, IFSC, OTP, or passwords.`,
      };
    }
    try {
      return {
        result: reconcileWorkerRegistrationAndBenefits(workerInput, referenceDate),
        error: null,
      };
    } catch (err) {
      return { error: err.message || 'Unable to evaluate worker dates.' };
    }
  }, [workerInput, referenceDate]);

  const stateAllBenefits = useMemo(
    () =>
      listBenefitRules({
        state: workerInput.state,
        category: workerInput.targetBenefitCategory,
        includeSuperseded: true,
        referenceDate,
      }),
    [workerInput.state, workerInput.targetBenefitCategory, referenceDate]
  );

  const filteredBenefits = useMemo(() => {
    if (benefitReviewFilter === 'needs_review') {
      return stateAllBenefits.filter(
        (rule) => rule.requiresHumanVerification || (rule.recordReviewFlags?.length ?? 0) > 0
      );
    }
    if (benefitReviewFilter === 'verified') {
      return stateAllBenefits.filter(
        (rule) => !rule.requiresHumanVerification && (rule.recordReviewFlags?.length ?? 0) === 0
      );
    }
    return stateAllBenefits;
  }, [stateAllBenefits, benefitReviewFilter]);

  const cessInfo = useMemo(() => getCessNavigationInfo(referenceDate), [referenceDate]);

  const checklistProgressStats = useMemo(() => {
    let total = 0;
    let done = 0;
    for (const kind of CHECKLIST_KINDS) {
      const items = BOCW_CHECKLISTS[kind].items;
      const checkedIds = Array.isArray(checklistProgress[kind]) ? checklistProgress[kind] : [];
      total += items.length;
      done += items.filter((item) => checkedIds.includes(item.id)).length;
    }
    return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
  }, [checklistProgress]);

  const chronology = useMemo(() => {
    if (!reconciliation.result) return null;
    return buildPrintableChronology({
      reconciliation: reconciliation.result,
      evidenceLog: evidenceEntries,
      checklistProgress,
    });
  }, [reconciliation.result, evidenceEntries, checklistProgress]);

  const handleWorkerFieldChange = (field, value) => {
    const next = { ...workerInput, [field]: value };
    setWorkerInput(next);
    setFormError('');
    persistIfConsented(next, checklistProgress, evidenceEntries, sourceCorrectionReports);
  };

  const handleChecklistToggle = (kind, itemId) => {
    const existing = Array.isArray(checklistProgress[kind]) ? checklistProgress[kind] : [];
    const nextKindItems = existing.includes(itemId)
      ? existing.filter((id) => id !== itemId)
      : [...existing, itemId];
    const nextProgress = { ...checklistProgress, [kind]: nextKindItems };
    setChecklistProgress(nextProgress);
    persistIfConsented(workerInput, nextProgress, evidenceEntries, sourceCorrectionReports);
    setLiveAnnouncement(`Updated ${kind} checklist item.`);
  };

  const handleAddEvidence = (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const store = new BocwEvidenceLogStore(evidenceEntries);
      const created = store.addEntry(newEvidence);
      const nextEntries = store.listEntries();
      setEvidenceEntries(nextEntries);
      setNewEvidence({
        eventType: 'BENEFIT_APPLICATION',
        eventDate: referenceDate,
        title: '',
        authorityOrOffice: '',
        maskedReference: '',
        notes: '',
        evidenceVerifiedByWorker: true,
      });
      persistIfConsented(workerInput, checklistProgress, nextEntries, sourceCorrectionReports);
      setLiveAnnouncement(`Added grievance evidence entry: ${created.title}`);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleRemoveEvidence = (entryId) => {
    const nextEntries = evidenceEntries.filter((item) => item.id !== entryId);
    setEvidenceEntries(nextEntries);
    persistIfConsented(workerInput, checklistProgress, nextEntries, sourceCorrectionReports);
    setLiveAnnouncement('Removed grievance evidence entry.');
  };

  const handleAddSourceCorrection = (e) => {
    e.preventDefault();
    setFormError('');
    try {
      const queue = new BocwSourceCorrectionQueue(sourceCorrectionReports);
      const report = queue.addReport({
        ...newSourceCorrection,
        state: workerInput.state,
        district: workerInput.district,
      });
      const nextReports = queue.listReports();
      setSourceCorrectionReports(nextReports);
      setNewSourceCorrection({ ruleId: '', issueType: SOURCE_CORRECTION_TYPES[0], sourceUrl: '', notes: '' });
      persistIfConsented(workerInput, checklistProgress, evidenceEntries, nextReports);
      setLiveAnnouncement(`Added private source review draft for ${report.ruleId}.`);
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleRemoveSourceCorrection = (reportId) => {
    const queue = new BocwSourceCorrectionQueue(sourceCorrectionReports);
    queue.removeReport(reportId);
    const nextReports = queue.listReports();
    setSourceCorrectionReports(nextReports);
    persistIfConsented(workerInput, checklistProgress, evidenceEntries, nextReports);
    setLiveAnnouncement('Removed private source review draft.');
  };

  const handleAddReviewerNote = (e, reportId) => {
    e.preventDefault();
    setFormError('');
    const noteText = reviewerNoteDrafts[reportId] || '';
    try {
      const queue = new BocwSourceCorrectionQueue(sourceCorrectionReports);
      queue.addReviewerNote(reportId, { note: noteText, actorScope: 'local-reviewer' });
      const nextReports = queue.listReports();
      setSourceCorrectionReports(nextReports);
      setReviewerNoteDrafts((prev) => ({ ...prev, [reportId]: '' }));
      persistIfConsented(workerInput, checklistProgress, evidenceEntries, nextReports);
      setLiveAnnouncement('Added local reviewer note and updated change history.');
    } catch (err) {
      setFormError(err.message);
    }
  };

  const handleRetryDraftLoad = () => {
    setDraftRetryTick((n) => n + 1);
    setLiveAnnouncement('Retried reading saved local draft.');
  };

  const handleToggleConsent = (checked) => {
    const res = setBocwStorageConsent(checked, storage);
    setConsentGranted(res.consentGranted);
    if (res.consentGranted) {
      saveBocwWorkspaceState(
        {
          workerInput,
          checklistProgress,
          evidenceLog: evidenceEntries,
          sourceCorrectionReports,
        },
        { storage }
      );
      setLiveAnnouncement('Local browser storage consent enabled.');
    } else {
      setLiveAnnouncement('Local browser storage consent withdrawn and saved data cleared.');
    }
  };

  const handleClearSavedData = () => {
    clearBocwWorkspaceState({ storage });
    setConsentGranted(false);
    setChecklistProgress({});
    setEvidenceEntries([]);
    setSourceCorrectionReports([]);
    setWorkerInput({
      ...DEFAULT_WORKER_INPUT,
      ...(initialState ? { state: initialState } : {}),
    });
    setLiveAnnouncement('Cleared all saved BOCW workspace data.');
  };

  const handleTabKeyDown = (e, currentIndex) => {
    let targetIndex = null;
    if (e.key === 'ArrowRight') targetIndex = (currentIndex + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') targetIndex = (currentIndex - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') targetIndex = 0;
    else if (e.key === 'End') targetIndex = TAB_IDS.length - 1;

    if (targetIndex !== null) {
      e.preventDefault();
      const targetId = TAB_IDS[targetIndex];
      setActiveTab(targetId);
      tabRefs.current[targetId]?.focus();
    }
  };

  const rec = reconciliation.result;
  const evidenceLabels = {
    ...EVIDENCE_LOG_LABELS,
    APPLICATION_REFERENCE_RECORDED: t.evidenceApplicationReference,
    BOARD_NOTICE_RECEIVED: t.evidenceBoardNotice,
    RESPONSE_SUBMITTED: t.evidenceResponse,
    APPEAL_MILESTONE: t.evidenceAppealMilestone,
  };

  return (
    <div className={`bocw-page ${lowBandwidth ? 'bocw-page--low-bw' : ''}`}>
      <div className="bocw-container">
        <header className="bocw-header">
          <span className="bocw-eyebrow">{t.eyebrow}</span>
          <h1>{t.pageTitle}</h1>
          <p className="bocw-subtitle">{t.pageSubtitle}</p>
          <div className="bocw-cross-links no-print">
            <a href={`/learn/construction-worker-claims?state=${encodeURIComponent(workerInput.state)}`}>
              Compare documents with a board response and plan follow-up
            </a>
            {' · '}
            <a href="/learn/workspaces/construction-worker-welfare-board">
              Track work certificates, contribution receipts &amp; cess queries
            </a>
          </div>

          <div className="bocw-toolbar no-print">
            <label className="bocw-control-group" htmlFor="bocw-lang-select">
              <span>Language</span>
              <select
                id="bocw-lang-select"
                value={language}
                onChange={(e) => {
                  const nextLang = e.target.value;
                  setLanguage(nextLang);
                  if (langCtx?.changeLanguage && ['en', 'hi', 'bn', 'ta'].includes(nextLang)) {
                    langCtx.changeLanguage(nextLang);
                  }
                }}
              >
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="bocw-control-group" htmlFor="bocw-plain-toggle">
              <input
                id="bocw-plain-toggle"
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{t.plainLanguageLabel}</span>
            </label>

            <label className="bocw-control-group" htmlFor="bocw-lowbw-toggle">
              <input
                id="bocw-lowbw-toggle"
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{t.lowBandwidthLabel}</span>
            </label>

            <label className="bocw-control-group" htmlFor="bocw-consent-toggle">
              <input
                id="bocw-consent-toggle"
                type="checkbox"
                checked={consentGranted}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              <span>Save non-sensitive draft locally (opt-in)</span>
            </label>

            <button
              type="button"
              className="bocw-btn bocw-btn--ghost"
              onClick={handleClearSavedData}
            >
              Reset / Clear Local Data
            </button>
          </div>
        </header>

        <div className="bocw-alert bocw-alert--guardrail" role="note" data-testid="no-guarantee-banner">
          <strong>No Approval Predictions or Legal Guarantees:</strong> {NO_GUARANTEE_NOTICE}
        </div>

        <div className="bocw-alert bocw-alert--privacy" role="note" data-testid="no-upload-banner">
          <strong>No Mandatory Sensitive-Data Upload:</strong> {NO_SENSITIVE_UPLOAD_NOTICE}
        </div>

        {isOffline && (
          <div className="bocw-alert bocw-alert--warning" role="status" data-testid="offline-banner">
            <strong>Offline mode:</strong> {t.offlineNotice}
          </div>
        )}

        {recoveryResult.recovered && consentGranted && (
          <div className="bocw-alert bocw-alert--info" role="status" data-testid="draft-recovered-notice">
            {t.draftRecoveredNotice}
          </div>
        )}

        {recoveryResult.corrupted && (
          <div className="bocw-alert bocw-alert--warning" role="alert" data-testid="draft-corrupted-notice">
            <span>{t.draftCorruptedNotice} </span>
            <button type="button" className="bocw-btn bocw-btn--sm" onClick={handleRetryDraftLoad}>
              {t.retryButton}
            </button>{' '}
            <button type="button" className="bocw-btn bocw-btn--sm" onClick={handleClearSavedData}>
              Reset / Clear Local Data
            </button>
          </div>
        )}

        <div className="sr-only" aria-live="polite" data-testid="live-announcer">
          {liveAnnouncement}
        </div>

        <section className="bocw-scope-bar no-print" aria-label="State and benefit category selection">
          <div className="bocw-field">
            <label htmlFor="bocw-state-select">State / Union Territory BOCW Board</label>
            <select
              id="bocw-state-select"
              value={workerInput.state}
              onChange={(e) => handleWorkerFieldChange('state', e.target.value)}
            >
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="bocw-field">
            <label htmlFor="bocw-district-input">{t.districtLabel}</label>
            <input
              id="bocw-district-input"
              type="text"
              maxLength={80}
              value={workerInput.district}
              onChange={(e) => handleWorkerFieldChange('district', e.target.value)}
              aria-describedby="bocw-district-help"
            />
            <span id="bocw-district-help" className="bocw-help">{t.districtHelp}</span>
          </div>

          <div className="bocw-field">
            <label htmlFor="bocw-category-select">Benefit Category</label>
            <select
              id="bocw-category-select"
              value={workerInput.targetBenefitCategory}
              onChange={(e) => handleWorkerFieldChange('targetBenefitCategory', e.target.value)}
            >
              <option value="ALL">All 5 Categories (Education, Maternity, Accident, Housing, Pension)</option>
              {BENEFIT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="bocw-tablist no-print" role="tablist" aria-label="BOCW reconciliation sections">
          {TAB_IDS.map((tabId, idx) => {
            const labelMap = {
              reconcile: t.tabReconcile,
              benefits: t.tabBenefits,
              cess: t.tabCess,
              checklists: t.tabChecklists,
              evidence: t.tabEvidence,
              review: t.tabReview,
            };
            const isSelected = activeTab === tabId;
            return (
              <button
                key={tabId}
                ref={(el) => {
                  tabRefs.current[tabId] = el;
                }}
                id={`bocw-tab-${tabId}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`bocw-panel-${tabId}`}
                tabIndex={isSelected ? 0 : -1}
                className={`bocw-tab ${isSelected ? 'bocw-tab--active' : ''}`}
                onClick={() => setActiveTab(tabId)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {labelMap[tabId]}
              </button>
            );
          })}
        </div>

        {reconciliation.error && (
          <div className="bocw-alert bocw-alert--error" role="alert" data-testid="reconciliation-error">
            {reconciliation.error}
          </div>
        )}

        {/* TAB 1: DATE & WORK-HISTORY RECONCILIATION */}
        <section
          id="bocw-panel-reconcile"
          role="tabpanel"
          aria-labelledby="bocw-tab-reconcile"
          hidden={activeTab !== 'reconcile'}
          className="bocw-panel"
        >
          <div className="bocw-card bocw-journey no-print" data-testid="guided-journey">
            <div className="bocw-card-top">
              <h3>{t.journeyTitle}</h3>
              <span className="bocw-badge">{t.generalGuidanceBadge}</span>
            </div>
            <div className="bocw-progress-block">
              <div className="bocw-progress-label">
                <span>{t.journeyProgressLabel}</span>
                <strong>{checklistProgressStats.done}/{checklistProgressStats.total} ({checklistProgressStats.percent}%)</strong>
              </div>
              <div
                className="bocw-progress-track"
                role="progressbar"
                aria-label={t.journeyProgressLabel}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={checklistProgressStats.percent}
              >
                <span className="bocw-progress-fill" style={{ width: `${checklistProgressStats.percent}%` }} />
              </div>
            </div>
            <ol className="bocw-journey-list">
              {GUIDED_JOURNEY_STEPS.map((step) => (
                <li key={step.id} className="bocw-journey-step">
                  <div className="bocw-card-top">
                    <strong>{step.stepNumber}. {step.title}</strong>
                    <span className={`bocw-badge ${step.evidenceStatus === 'required' ? 'bocw-badge--warn' : ''}`}>
                      {step.evidenceStatus === 'required' ? t.requiredBadge : t.optionalBadge}
                    </span>
                  </div>
                  <p>{step.plainSummary}</p>
                  <p className="bocw-meta-line">
                    <strong>Official next step:</strong> {step.officialNextStep}
                  </p>
                  <button
                    type="button"
                    className="bocw-btn bocw-btn--sm"
                    onClick={() => setActiveTab(step.targetTab)}
                  >
                    Open step
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <h2>Compare Worker Registration Dates &amp; 90-Day Work Evidence</h2>
          <p className="bocw-help">
            Enter dates manually below. No file upload or identity document number is required.
          </p>

          <form
            className="bocw-form-grid"
            onSubmit={(e) => e.preventDefault()}
            aria-label="Worker registration and work-history reconciliation form"
          >
            <div className="bocw-field">
              <label htmlFor="bocw-worker-age">Worker Age (years)</label>
              <input
                id="bocw-worker-age"
                type="number"
                min="14"
                max="99"
                value={workerInput.workerAge}
                onChange={(e) => handleWorkerFieldChange('workerAge', e.target.value)}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="bocw-reg-date">Initial Registration Date</label>
              <input
                id="bocw-reg-date"
                type="date"
                value={workerInput.registrationDate}
                onChange={(e) => handleWorkerFieldChange('registrationDate', e.target.value)}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="bocw-renewal-date">Last Renewal Date (if renewed)</label>
              <input
                id="bocw-renewal-date"
                type="date"
                value={workerInput.lastRenewalDate}
                onChange={(e) => handleWorkerFieldChange('lastRenewalDate', e.target.value)}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="bocw-paid-until">Contribution Paid-Through Date (optional)</label>
              <input
                id="bocw-paid-until"
                type="date"
                value={workerInput.contributionPaidUntil}
                onChange={(e) => handleWorkerFieldChange('contributionPaidUntil', e.target.value)}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="bocw-days-worked">Construction Work Days (Last 12 Months)</label>
              <input
                id="bocw-days-worked"
                type="number"
                min="0"
                max="366"
                value={workerInput.daysWorkedLast12Months}
                onChange={(e) => handleWorkerFieldChange('daysWorkedLast12Months', e.target.value)}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="bocw-work-issuer">90-Day Work-History Certificate Issuer</label>
              <select
                id="bocw-work-issuer"
                value={workerInput.workHistoryIssuer}
                onChange={(e) => handleWorkerFieldChange('workHistoryIssuer', e.target.value)}
              >
                {WORK_HISTORY_ISSUERS.map((issuer) => (
                  <option key={issuer.id} value={issuer.id}>
                    {issuer.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="bocw-field bocw-field--checkbox">
              <label htmlFor="bocw-receipt-check">
                <input
                  id="bocw-receipt-check"
                  type="checkbox"
                  checked={Boolean(workerInput.hasContributionReceipt)}
                  onChange={(e) =>
                    handleWorkerFieldChange('hasContributionReceipt', e.target.checked)
                  }
                />
                <span>Fee / renewal contribution challan receipt available offline</span>
              </label>
            </div>
          </form>

          {rec && (
            <div className="bocw-results" data-testid="reconciliation-summary">
              <div className="bocw-summary-cards">
                <article className="bocw-card">
                  <span className="bocw-badge bocw-badge--status">{rec.overallStatus}</span>
                  <h3>Registration &amp; Renewal Date Check</h3>
                  <p>{rec.dateEvaluation.reason}</p>
                  <dl className="bocw-meta-grid">
                    <div>
                      <dt>Board</dt>
                      <dd>{rec.board.boardName}</dd>
                    </div>
                    <div>
                      <dt>Date Status</dt>
                      <dd>{rec.dateEvaluation.status}</dd>
                    </div>
                    <div>
                      <dt>Membership Tenure</dt>
                      <dd>{rec.dateEvaluation.membershipMonths} months</dd>
                    </div>
                    <div>
                      <dt>Computed Renewal Due</dt>
                      <dd>{rec.dateEvaluation.computedExpiryDate || 'UNAVAILABLE'}</dd>
                    </div>
                  </dl>
                </article>

                <article className="bocw-card">
                  <span
                    className={`bocw-badge ${
                      rec.workHistoryEvaluation.isComplete ? 'bocw-badge--ok' : 'bocw-badge--warn'
                    }`}
                  >
                    {rec.workHistoryEvaluation.status}
                  </span>
                  <h3>90-Day Work-History Evidence Check</h3>
                  {rec.workHistoryEvaluation.isComplete ? (
                    <p>
                      Recorded {rec.workHistoryEvaluation.daysWorkedLast12Months} days with{' '}
                      {rec.workHistoryEvaluation.workHistoryIssuer} certificate selected. Keep
                      originals for board inspection.
                    </p>
                  ) : (
                    <ul className="bocw-list-warn">
                      {rec.workHistoryEvaluation.missingItems.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  )}
                </article>

                <article className="bocw-card" data-testid="bocw-authority-scope">
                  <span className="bocw-badge bocw-badge--warn">{t.districtNeedsConfirmation}</span>
                  <h3>{t.jurisdictionTitle}</h3>
                  <p>{t.jurisdictionIntro}</p>
                  <dl className="bocw-meta-grid">
                    <div>
                      <dt>{t.centralReference}</dt>
                      <dd>
                        <a href={rec.jurisdictionScope.centralFramework.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {rec.jurisdictionScope.centralFramework.authority}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt>{t.stateAuthority}</dt>
                      <dd>
                        {rec.jurisdictionScope.stateBoard ? (
                          <a href={rec.jurisdictionScope.stateBoard.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {rec.jurisdictionScope.stateBoard.authority}
                          </a>
                        ) : 'Unverified for this state / UT'}
                      </dd>
                    </div>
                    <div>
                      <dt>{t.districtContext}</dt>
                      <dd>{rec.district || t.districtNotProvided} · official route not mapped</dd>
                    </div>
                    <div>
                      <dt>{t.municipalityContext}</dt>
                      <dd>
                        <a href={rec.jurisdictionScope.municipal.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {rec.jurisdictionScope.municipal.authority}
                        </a>{' '}
                        · confirm locally
                      </dd>
                    </div>
                    <div>
                      <dt>{t.agencyContext}</dt>
                      <dd>
                        <a href={rec.jurisdictionScope.agency.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {rec.jurisdictionScope.agency.authority}
                        </a>{' '}
                        · separate from statutory board
                      </dd>
                    </div>
                  </dl>
                </article>
              </div>

              {rec.circularAlerts.length > 0 && (
                <div className="bocw-alert bocw-alert--warning" data-testid="circular-alerts-banner">
                  <strong>Overlapping / Superseded Circular Flags ({rec.circularAlerts.length}):</strong>
                  <ul>
                    {rec.circularAlerts.slice(0, 4).map((alert) => (
                      <li key={alert.id}>
                        <strong>[{alert.circularStatus}]</strong> {alert.title} — {alert.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <h3>Benefit-by-Benefit Condition Reconciliation</h3>
              {rec.benefitEvaluations.length === 0 ? (
                <div className="bocw-alert bocw-alert--warning" data-testid="unmapped-state-notice">
                  No verified benefit rule records are currently mapped for <strong>{rec.state}</strong>.
                  Verify active benefit circulars directly on the official State Labour Department portal.
                </div>
              ) : (
                <div className="bocw-grid" data-testid="benefit-reconciliation-list">
                  {rec.benefitEvaluations.map((item) => (
                    <article
                      key={item.ruleId}
                      className="bocw-card"
                      data-testid={`reconciled-benefit-${item.ruleId}`}
                    >
                      <div className="bocw-card-top">
                        <span className="bocw-badge">{item.category.toUpperCase()}</span>
                        <span className="bocw-badge bocw-badge--status">{item.matchStatus}</span>
                        <span className="bocw-badge">{item.circularStatus}</span>
                      </div>
                      <h4>{item.title}</h4>
                      <p>{item.documentedAssistanceSummary}</p>
                      <p className="bocw-meta-line">
                        <strong>Issuing authority:</strong> {item.issuingAuthority} · <strong>State:</strong> {item.state} · <strong>Effective:</strong>{' '}
                        {item.effectiveDate} · <strong>Verification:</strong> {item.verificationStatus}
                        {' · '}<strong>Last checked:</strong> {item.lastVerifiedAt || 'Unknown'}
                        {' · '}
                        {item.safeSourceUrl ? (
                          <a href={item.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                            Official Source
                          </a>
                        ) : (
                          'Source unavailable'
                        )}
                      </p>
                      {item.freshnessStatus !== 'CURRENT' && (
                        <div className="bocw-alert bocw-alert--warning" role="note" data-testid={`rule-freshness-${item.ruleId}`}>
                          {item.freshnessStatus === 'STALE'
                            ? t.sourceStale
                            : item.freshnessStatus === 'FUTURE_DATED'
                              ? t.sourceFuture
                              : t.sourceUnknown}
                        </div>
                      )}
                      {item.blockers.length > 0 && (
                        <ul className="bocw-list-warn">
                          {item.blockers.map((b) => (
                            <li key={b}>{b}</li>
                          ))}
                        </ul>
                      )}
                      {item.cautions.length > 0 && (
                        <ul className="bocw-list-caution">
                          {item.cautions.map((c) => (
                            <li key={c}>{c}</li>
                          ))}
                        </ul>
                      )}
                      <p className="bocw-disclaimer-inline">
                        Approval prediction: {item.approvalPrediction} · Only the statutory State BOCW
                        Board decides sanction.
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* TAB 2: STATE BOARD REQUIREMENTS, BENEFIT CATALOGUE & CIRCULARS */}
        <section
          id="bocw-panel-benefits"
          role="tabpanel"
          aria-labelledby="bocw-tab-benefits"
          hidden={activeTab !== 'benefits'}
          className="bocw-panel"
        >
          {rec && (
            <>
              <h2>State Board Registration, Renewal &amp; Contribution Requirements</h2>
              <article className="bocw-card" data-testid="state-board-profile">
                <div className="bocw-card-top">
                  <span className="bocw-badge">{rec.board.shortCode}</span>
                  <span className="bocw-badge bocw-badge--status">
                    {rec.board.verificationStatus}
                  </span>
                </div>
                <h3>{rec.board.boardName}</h3>
                <dl className="bocw-meta-grid">
                  <div>
                    <dt>Age &amp; Work Rule</dt>
                    <dd>
                      {rec.board.registration.minAgeYears}–{rec.board.registration.maxAgeYears}{' '}
                      years; min {rec.board.registration.minWorkDaysLast12Months} days in 12 months
                    </dd>
                  </div>
                  <div>
                    <dt>Registration Fee</dt>
                    <dd>{rec.board.registration.registrationFeeSummary}</dd>
                  </div>
                  <div>
                    <dt>Renewal Cycle &amp; Grace</dt>
                    <dd>
                      {rec.board.renewalAndContribution.renewalCycleMonths
                        ? `${rec.board.renewalAndContribution.renewalCycleMonths} months`
                        : 'UNAVAILABLE'}
                      {' · Grace: '}
                      {rec.board.renewalAndContribution.gracePeriodDays !== null
                        ? `${rec.board.renewalAndContribution.gracePeriodDays} days`
                        : 'UNVERIFIED'}
                    </dd>
                  </div>
                  <div>
                    <dt>Annual Contribution</dt>
                    <dd>{rec.board.renewalAndContribution.annualContributionSummary}</dd>
                  </div>
                  <div>
                    <dt>Revival / Lapse Rule</dt>
                    <dd>{rec.board.renewalAndContribution.revivalNote}</dd>
                  </div>
                  <div>
                    <dt>Appellate Hierarchy</dt>
                    <dd>
                      {rec.board.appellateHierarchy.firstOfficer} →{' '}
                      {rec.board.appellateHierarchy.appellateOfficer}
                    </dd>
                  </div>
                </dl>
                <p className="bocw-meta-line" data-testid="board-source-provenance">
                  <strong>Registration and renewal source:</strong>{' '}
                  {rec.board.safeSourceUrl ? (
                    <a href={rec.board.safeSourceUrl} target="_blank" rel="noopener noreferrer">{rec.board.boardName}</a>
                  ) : 'Unavailable'}
                  {' · Effective: '}{rec.board.registration.effectiveDate || 'Unknown'}
                  {' · Last verified: '}{rec.board.registration.lastVerifiedAt || 'Unknown'}
                </p>
                {rec.board.sourceFreshness?.needsHumanReview && (
                  <div className="bocw-alert bocw-alert--warning" role="note" data-testid="board-source-staleness">
                    {rec.board.sourceFreshness.status === 'STALE'
                      ? t.sourceStale
                      : rec.board.sourceFreshness.status === 'FUTURE_DATED'
                        ? t.sourceFuture
                        : t.sourceUnknown}
                  </div>
                )}
              </article>

              <div className="bocw-toolbar no-print">
                <h3>
                  Documented Benefit Catalogue ({workerInput.state})
                </h3>
                <label className="bocw-control-group" htmlFor="bocw-review-filter">
                  <span>{t.reviewFilterLabel}</span>
                  <select
                    id="bocw-review-filter"
                    value={benefitReviewFilter}
                    onChange={(e) => setBenefitReviewFilter(e.target.value)}
                  >
                    <option value="all">All records ({stateAllBenefits.length})</option>
                    <option value="needs_review">Needs review</option>
                    <option value="verified">Verified only</option>
                  </select>
                </label>
              </div>
              <div className="bocw-grid" data-testid="state-benefits-catalogue">
                {stateAllBenefits.length === 0 ? (
                  <p>No officially verified benefit rules mapped for {workerInput.state}.</p>
                ) : filteredBenefits.length === 0 ? (
                  <div className="bocw-alert bocw-alert--warning" data-testid="benefits-filter-empty">
                    <p>{t.reviewEmptyFilter}</p>
                    <button
                      type="button"
                      className="bocw-btn bocw-btn--sm"
                      onClick={() => setBenefitReviewFilter('all')}
                    >
                      Reset filter
                    </button>
                  </div>
                ) : (
                  filteredBenefits.map((rule) => (
                    <article key={rule.id} className="bocw-card">
                      <div className="bocw-card-top">
                        <span className="bocw-badge">{rule.category.toUpperCase()}</span>
                        <span className="bocw-badge bocw-badge--status">
                          {rule.verificationStatus}
                        </span>
                        <span className="bocw-badge">{rule.circularStatus}</span>
                        <span className={`bocw-badge ${rule.contentKind === CONTENT_KIND.VERIFIED_SOURCE ? 'bocw-badge--ok' : 'bocw-badge--warn'}`}>
                          {rule.contentKind === CONTENT_KIND.VERIFIED_SOURCE
                            ? t.verifiedSourceBadge
                            : t.generalGuidanceBadge}
                        </span>
                      </div>
                      <h4>{rule.title}</h4>
                      <p>{plainLanguage ? rule.plainSummary : rule.ruleSummary}</p>
                      {rule.recordReviewFlags?.length > 0 && (
                        <p className="bocw-meta-line" data-testid={`rule-flags-${rule.id}`}>
                          <strong>Review flags:</strong> {rule.recordReviewFlags.join(', ')}
                        </p>
                      )}
                      <dl className="bocw-meta-grid">
                        <div>
                          <dt>State / Jurisdiction</dt>
                          <dd>{rule.state} ({rule.jurisdictionLevel})</dd>
                        </div>
                        <div>
                          <dt>Version / Publication Date</dt>
                          <dd>v{rule.version} · {rule.publicationDate || 'Not published separately'}</dd>
                        </div>
                        <div>
                          <dt>Effective Date</dt>
                          <dd>{rule.effectiveDate}</dd>
                        </div>
                        <div>
                          <dt>Last Verified</dt>
                          <dd>{rule.lastVerifiedAt}</dd>
                        </div>
                        <div>
                          <dt>Official Source</dt>
                          <dd>
                            {rule.safeSourceUrl ? (
                              <a
                                href={rule.safeSourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                {rule.circularReference}
                              </a>
                            ) : (
                              'UNAVAILABLE'
                            )}
                          </dd>
                        </div>
                      </dl>
                      {rule.amendmentHistory?.length > 0 && (
                        <details className="bocw-details" data-testid={`amendment-history-${rule.id}`}>
                          <summary>{t.amendmentHistoryLabel} ({rule.amendmentHistory.length})</summary>
                          <ul className="bocw-history-list">
                            {rule.amendmentHistory.map((entry, idx) => (
                              <li key={`${rule.id}-v-${idx}`}>
                                <strong>v{entry.version}</strong> ({entry.effectiveDate || 'Date unavailable'}) ·{' '}
                                <span className="bocw-badge">{entry.status}</span> — {entry.note}
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                      {rule.freshnessStatus !== 'CURRENT' && (
                        <div className="bocw-alert bocw-alert--warning" role="note" data-testid={`catalogue-freshness-${rule.id}`}>
                          {rule.freshnessStatus === 'STALE'
                            ? t.sourceStale
                            : rule.freshnessStatus === 'FUTURE_DATED'
                              ? t.sourceFuture
                              : t.sourceUnknown}
                        </div>
                      )}
                    </article>
                  ))
                )}
              </div>

              <h3>Overlapping &amp; Superseded Circular Flags</h3>
              <div className="bocw-grid" data-testid="circular-catalogue">
                {rec.circularAlerts.map((alert) => (
                  <article key={alert.id} className="bocw-card bocw-card--warn">
                    <div className="bocw-card-top">
                      <span className="bocw-badge">{alert.circularStatus}</span>
                      <span className="bocw-badge bocw-badge--status">
                        {alert.verificationStatus}
                      </span>
                    </div>
                    <h4>{alert.title}</h4>
                    <p>{alert.summary}</p>
                    <p className="bocw-meta-line">
                      <strong>State:</strong> {alert.state} · <strong>Effective:</strong>{' '}
                      {alert.effectiveDate} · <strong>Last verified:</strong> {alert.lastVerifiedAt || 'Unknown'}
                      {' · '}
                      {alert.safeSourceUrl ? (
                        <a href={alert.safeSourceUrl} target="_blank" rel="noopener noreferrer">Official source</a>
                      ) : 'Source unavailable'}
                      {alert.supersededBy ? ` · Superseded by: ${alert.supersededBy}` : ''}
                    </p>
                    {alert.needsHumanReview && (
                      <div className="bocw-alert bocw-alert--warning" role="note">
                        {alert.status === 'STALE'
                          ? t.sourceStale
                          : alert.status === 'FUTURE_DATED'
                            ? t.sourceFuture
                            : t.sourceUnknown}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </>
          )}
        </section>

        {/* TAB: CESS BENEFIT & OFFICIAL GRIEVANCE ROUTES */}
        <section
          id="bocw-panel-cess"
          role="tabpanel"
          aria-labelledby="bocw-tab-cess"
          hidden={activeTab !== 'cess'}
          className="bocw-panel"
          data-testid="cess-grievance-panel"
        >
          <h2>{t.cessTitle}</h2>
          <article className="bocw-card">
            <div className="bocw-card-top">
              <span className="bocw-badge bocw-badge--ok">{t.verifiedSourceBadge}</span>
              <span className="bocw-badge">{cessInfo.verificationStatus}</span>
            </div>
            <h3>{cessInfo.title}</h3>
            <p>{cessInfo.summary}</p>
            <p className="bocw-meta-line">
              <strong>Issuing authority:</strong> {cessInfo.issuingAuthority} ·{' '}
              <strong>Publication/Effective:</strong> {cessInfo.publicationDate} ·{' '}
              <strong>Last verified:</strong> {cessInfo.lastVerifiedAt} ·{' '}
              {cessInfo.safeSourceUrl && (
                <a href={cessInfo.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                  India Code Source
                </a>
              )}
            </p>
            <div className="bocw-alert bocw-alert--guardrail" role="note">
              {cessInfo.disclaimer}
            </div>
          </article>

          <h3>Jurisdiction Breakdown (National, State, District, Municipal, Agency)</h3>
          <div className="bocw-grid" data-testid="cess-jurisdiction-grid">
            {cessInfo.jurisdictionBreakdown.map((tier) => (
              <article key={tier.level} className="bocw-card">
                <div className="bocw-card-top">
                  <span className="bocw-badge bocw-badge--status">{tier.level.toUpperCase()}</span>
                  <span className="bocw-badge">{tier.verificationStatus}</span>
                </div>
                <h4>{tier.label}</h4>
                <p><strong>Authority:</strong> {tier.authority}</p>
                <p>{tier.role}</p>
                <p className="bocw-meta-line">
                  <strong>Published:</strong> {tier.publicationDate || 'Not listed'} ·{' '}
                  <strong>Verified:</strong> {tier.lastVerifiedAt || 'Unavailable'}{' '}
                  {tier.safeSourceUrl && (
                    <>
                      ·{' '}
                      <a href={tier.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                        Official link
                      </a>
                    </>
                  )}
                </p>
              </article>
            ))}
          </div>

          <h3>Official Grievance &amp; Escalation Routes</h3>
          <div className="bocw-grid" data-testid="official-grievance-routes">
            {cessInfo.grievanceRoutes.map((route) => (
              <article key={route.id} className="bocw-card">
                <div className="bocw-card-top">
                  <span className="bocw-badge bocw-badge--status">{route.level.toUpperCase()}</span>
                  <span className={`bocw-badge ${route.contentKind === CONTENT_KIND.VERIFIED_SOURCE ? 'bocw-badge--ok' : 'bocw-badge--warn'}`}>
                    {route.contentKind === CONTENT_KIND.VERIFIED_SOURCE
                      ? t.verifiedSourceBadge
                      : t.generalGuidanceBadge}
                  </span>
                  <span className="bocw-badge">{route.verificationStatus}</span>
                </div>
                <h4>{route.title}</h4>
                <p><strong>Authority:</strong> {route.authority}</p>
                <p>{route.whenToUse}</p>
                <p className="bocw-meta-line">
                  {route.safeSourceUrl ? (
                    <a href={route.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                      Open official channel
                    </a>
                  ) : (
                    'Official local link unavailable — confirm directly with your State board.'
                  )}
                </p>
              </article>
            ))}
          </div>

          <details className="bocw-card bocw-details" data-testid="bocw-glossary">
            <summary><strong>{t.glossaryTitle} ({BOCW_GLOSSARY.length} terms)</strong></summary>
            <dl className="bocw-glossary-list">
              {BOCW_GLOSSARY.map((item) => (
                <div key={item.id} className="bocw-glossary-item">
                  <dt>
                    {item.term}{' '}
                    <span className={`bocw-badge ${item.contentKind === CONTENT_KIND.VERIFIED_SOURCE ? 'bocw-badge--ok' : ''}`}>
                      {item.contentKind === CONTENT_KIND.VERIFIED_SOURCE
                        ? t.verifiedSourceBadge
                        : t.generalGuidanceBadge}
                    </span>
                  </dt>
                  <dd>{item.plainMeaning}</dd>
                </div>
              ))}
            </dl>
          </details>
        </section>

        {/* TAB 3: SEPARATE CHECKLISTS FOR APPLICATION, RENEWAL, REJECTION, APPEAL */}
        <section
          id="bocw-panel-checklists"
          role="tabpanel"
          aria-labelledby="bocw-tab-checklists"
          hidden={activeTab !== 'checklists'}
          className="bocw-panel"
        >
          <h2>Separate Checklists: Application, Renewal, Rejection &amp; Appeal</h2>
          <p className="bocw-help">
            Recommended focus based on your date &amp; evidence check:{' '}
            <strong>{rec?.recommendedChecklistKinds?.join(', ') || 'application'}</strong>
          </p>

          <div className="bocw-grid" data-testid="four-checklists-grid">
            {CHECKLIST_KINDS.map((kind) => {
              const def = BOCW_CHECKLISTS[kind];
              const checkedIds = Array.isArray(checklistProgress[kind])
                ? checklistProgress[kind]
                : [];
              const completed = def.items.filter((item) => checkedIds.includes(item.id)).length;
              const pct = def.items.length ? Math.round((completed / def.items.length) * 100) : 0;
              const isRecommended = rec?.recommendedChecklistKinds?.includes(kind);
              return (
                <article
                  key={kind}
                  className={`bocw-card ${isRecommended ? 'bocw-card--recommended' : ''}`}
                  data-testid={`checklist-${kind}`}
                >
                  <div className="bocw-card-top">
                    <span className="bocw-badge">{kind.toUpperCase()}</span>
                    {isRecommended && (
                      <span className="bocw-badge bocw-badge--ok">Recommended</span>
                    )}
                    <span className="bocw-meta-line">
                      {completed}/{def.items.length} done ({pct}%)
                    </span>
                  </div>
                  <h3>{plainLanguage ? def.plainTitle : def.title}</h3>
                  <div
                    className="bocw-progress-track"
                    role="progressbar"
                    aria-label={`${kind} checklist progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <span className="bocw-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <ul className="bocw-checklist">
                    {def.items.map((item) => {
                      const inputId = `ck-${kind}-${item.id}`;
                      return (
                        <li key={item.id}>
                          <label htmlFor={inputId}>
                            <input
                              id={inputId}
                              type="checkbox"
                              checked={checkedIds.includes(item.id)}
                              onChange={() => handleChecklistToggle(kind, item.id)}
                            />
                            <span>
                              {item.label}{' '}
                              <span className={`bocw-badge ${item.requiredForEvidence ? 'bocw-badge--warn' : ''}`}>
                                {item.requiredForEvidence ? t.requiredBadge : t.optionalBadge}
                              </span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* TAB 4: GRIEVANCE EVIDENCE LOG & PRINTABLE CHRONOLOGY */}
        <section
          id="bocw-panel-evidence"
          role="tabpanel"
          aria-labelledby="bocw-tab-evidence"
          hidden={activeTab !== 'evidence'}
          className="bocw-panel"
        >
          <h2>Grievance Evidence Log &amp; Printable Chronology</h2>

          {formError && (
            <div className="bocw-alert bocw-alert--error" role="alert" data-testid="evidence-error">
              {formError}
            </div>
          )}

          <form
            className="bocw-form-grid no-print"
            onSubmit={handleAddEvidence}
            aria-label="Add grievance evidence log entry"
          >
            <div className="bocw-field">
              <label htmlFor="ev-type">Evidence Event Type</label>
              <select
                id="ev-type"
                value={newEvidence.eventType}
                onChange={(e) => setNewEvidence({ ...newEvidence, eventType: e.target.value })}
              >
                {EVIDENCE_LOG_TYPES.map((type) => (
                <option key={type} value={type}>
                  {evidenceLabels[type] || type}
                  </option>
                ))}
              </select>
            </div>

            <div className="bocw-field">
              <label htmlFor="ev-date">Event Date</label>
              <input
                id="ev-date"
                type="date"
                value={newEvidence.eventDate}
                onChange={(e) => setNewEvidence({ ...newEvidence, eventDate: e.target.value })}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="ev-title">Summary Title</label>
              <input
                id="ev-title"
                type="text"
                placeholder="e.g., Submitted 90-day contractor work certificate"
                value={newEvidence.title}
                onChange={(e) => setNewEvidence({ ...newEvidence, title: e.target.value })}
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="ev-office">Office / Authority</label>
              <input
                id="ev-office"
                type="text"
                placeholder="e.g., District Labour Office, Lucknow"
                value={newEvidence.authorityOrOffice}
                onChange={(e) =>
                  setNewEvidence({ ...newEvidence, authorityOrOffice: e.target.value })
                }
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="ev-ref">Masked Receipt / Docket Reference</label>
              <input
                id="ev-ref"
                type="text"
                placeholder="e.g., UPBOCW-****-4419"
                value={newEvidence.maskedReference}
                onChange={(e) =>
                  setNewEvidence({ ...newEvidence, maskedReference: e.target.value })
                }
              />
            </div>

            <div className="bocw-field">
              <label htmlFor="ev-notes">Non-Sensitive Notes</label>
              <input
                id="ev-notes"
                type="text"
                placeholder="e.g., Deficiency notice asked for signed employer stamp"
                value={newEvidence.notes}
                onChange={(e) => setNewEvidence({ ...newEvidence, notes: e.target.value })}
              />
            </div>

            <div className="bocw-field bocw-field--actions">
              <button type="submit" className="bocw-btn bocw-btn--primary">
                Add to Evidence Log
              </button>
            </div>
          </form>

          <div className="bocw-toolbar no-print">
            <button
              type="button"
              className="bocw-btn bocw-btn--primary"
              onClick={() => {
                if (typeof window !== 'undefined' && typeof window.print === 'function') {
                  window.print();
                }
              }}
            >
              {t.printButton}
            </button>
            {chronology && (
              <>
                <button
                  type="button"
                  className="bocw-btn"
                  onClick={() =>
                    triggerDownload(
                      'bocw-reconciliation-chronology.md',
                      exportChronologyMarkdown(chronology),
                      'text/markdown;charset=utf-8'
                    )
                  }
                >
                  {t.exportMdButton}
                </button>
                <button
                  type="button"
                  className="bocw-btn"
                  onClick={() =>
                    triggerDownload(
                      'bocw-reconciliation-chronology.json',
                      exportChronologyJson(chronology),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  {t.exportJsonButton}
                </button>
              </>
            )}
          </div>

          <div className="bocw-print-area" data-testid="printable-chronology">
            <h3>Printable Chronology ({chronology?.chronologyEvents?.length || 0} events)</h3>
            <p>
              <strong>Jurisdiction:</strong> {chronology?.state || workerInput.state}
              {chronology?.district ? ` / ${chronology.district}` : ' · district not provided'}
              {' · District route requires official confirmation'}
            </p>
            {chronology?.jurisdictionScope && (
              <p>
                <strong>Source scope:</strong>{' '}
                <a href={chronology.jurisdictionScope.centralFramework.sourceUrl} target="_blank" rel="noopener noreferrer">Central framework</a>
                {' · '}
                {chronology.jurisdictionScope.stateBoard?.sourceUrl ? (
                  <a href={chronology.jurisdictionScope.stateBoard.sourceUrl} target="_blank" rel="noopener noreferrer">State board</a>
                ) : 'State board source unavailable'}
                {' · Sources are informational; confirm current rules with the authority.'}
              </p>
            )}
            {chronology?.chronologyEvents?.length ? (
              <ol className="bocw-chronology-list">
                {chronology.chronologyEvents.map((ev, index) => (
                  <li key={`${ev.date}-${ev.kind}-${index}`} className="bocw-chronology-item">
                    <strong>{ev.date}</strong> — <span className="bocw-badge">{ev.kind}</span>{' '}
                    {ev.provenance === CONTENT_KIND.USER_ENTERED && (
                      <span className="bocw-badge bocw-badge--warn">{t.userEnteredBadge}</span>
                    )}{' '}
                    <strong>{ev.title}</strong>
                    {ev.detail && <p>{ev.detail}</p>}
                  </li>
                ))}
              </ol>
            ) : (
              <p>No dated events yet.</p>
            )}

            {evidenceEntries.length > 0 && (
              <div className="no-print">
                <h4>Logged Grievance Evidence Entries</h4>
                <ul className="bocw-evidence-list" data-testid="evidence-log-list">
                  {evidenceEntries.map((entry) => (
                    <li key={entry.id} className="bocw-card">
                      <div className="bocw-card-top">
                        <span>
                          <strong>{entry.eventDate}</strong> · {evidenceLabels[entry.eventType] || entry.eventType}{' '}
                          <span className="bocw-badge bocw-badge--warn">{t.userEnteredBadge}</span> — {entry.title}
                        </span>
                        <button
                          type="button"
                          className="bocw-btn bocw-btn--sm"
                          onClick={() => handleRemoveEvidence(entry.id)}
                        >
                          Remove
                        </button>
                      </div>
                      {entry.maskedReference && <p>Ref: {entry.maskedReference}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        <section
          id="bocw-panel-review"
          role="tabpanel"
          aria-labelledby="bocw-tab-review"
          hidden={activeTab !== 'review'}
          className="bocw-panel"
          data-testid="source-review-worklist"
        >
          <h2>{t.reviewTitle}</h2>
          <p className="bocw-help">{t.reviewIntro}</p>
          <div className="bocw-alert bocw-alert--warning" role="note">
            {t.reviewLocalWarning}
          </div>
          {formError && (
            <div className="bocw-alert bocw-alert--error" role="alert" data-testid="source-review-error">
              {formError}
            </div>
          )}
          <form
            className="bocw-form-grid no-print"
            onSubmit={handleAddSourceCorrection}
            aria-label="Prepare a private BOCW source correction note"
          >
            <div className="bocw-field">
              <label htmlFor="bocw-review-record">{t.reviewRecord}</label>
              <select
                id="bocw-review-record"
                value={newSourceCorrection.ruleId}
                onChange={(e) => setNewSourceCorrection({ ...newSourceCorrection, ruleId: e.target.value })}
                required
              >
                <option value="">Choose a record</option>
                <option value="board-profile">State board registration / renewal profile</option>
                {stateAllBenefits.map((rule) => (
                  <option key={rule.id} value={rule.id}>{rule.title}</option>
                ))}
              </select>
            </div>
            <div className="bocw-field">
              <label htmlFor="bocw-review-type">{t.reviewType}</label>
              <select
                id="bocw-review-type"
                value={newSourceCorrection.issueType}
                onChange={(e) => setNewSourceCorrection({ ...newSourceCorrection, issueType: e.target.value })}
              >
                {SOURCE_CORRECTION_TYPES.map((issueType) => (
                  <option key={issueType} value={issueType}>{t.sourceIssueTypeLabels[issueType] || issueType.replaceAll('_', ' ')}</option>
                ))}
              </select>
            </div>
            <div className="bocw-field">
              <label htmlFor="bocw-review-url">{t.reviewUrl}</label>
              <input
                id="bocw-review-url"
                type="url"
                maxLength={500}
                value={newSourceCorrection.sourceUrl}
                onChange={(e) => setNewSourceCorrection({ ...newSourceCorrection, sourceUrl: e.target.value })}
              />
            </div>
            <div className="bocw-field">
              <label htmlFor="bocw-review-notes">{t.reviewNotes}</label>
              <textarea
                id="bocw-review-notes"
                rows="3"
                maxLength={600}
                value={newSourceCorrection.notes}
                onChange={(e) => setNewSourceCorrection({ ...newSourceCorrection, notes: e.target.value })}
                required
              />
            </div>
            <div className="bocw-field bocw-field--actions">
              <button type="submit" className="bocw-btn bocw-btn--primary">{t.reviewAdd}</button>
            </div>
          </form>

          <div className="bocw-toolbar no-print">
            <button
              type="button"
              className="bocw-btn"
              disabled={sourceCorrectionReports.length === 0}
              onClick={() => triggerDownload(
                'bocw-source-review-drafts.json',
                exportSourceCorrectionDrafts(sourceCorrectionReports),
                'application/json;charset=utf-8'
              )}
            >
              {t.reviewExport}
            </button>
          </div>

          {sourceCorrectionReports.length === 0 ? (
            <p data-testid="source-review-empty">{t.reviewEmpty}</p>
          ) : (
            <ul className="bocw-evidence-list" aria-label="Private source review notes">
              {sourceCorrectionReports.map((report) => (
                <li key={report.id} className="bocw-card">
                  <div className="bocw-card-top">
                    <span className="bocw-badge bocw-badge--warn">{t.reviewStatus}</span>
                    <button type="button" className="bocw-btn bocw-btn--sm" onClick={() => handleRemoveSourceCorrection(report.id)}>
                      {t.reviewRemove}
                    </button>
                  </div>
                  <h3>{t.sourceIssueTypeLabels[report.issueType] || report.issueType.replaceAll('_', ' ')}</h3>
                  <p><strong>Record:</strong> {report.ruleId} · <strong>Jurisdiction:</strong> {report.state}{report.district ? ` / ${report.district}` : ''}</p>
                  {report.sourceUrl && <p><strong>Additional source:</strong> <a href={report.sourceUrl} target="_blank" rel="noopener noreferrer">{report.sourceUrl}</a></p>}
                  <p>{report.notes}</p>
                  <small>Created {report.createdAt.slice(0, 10)}</small>

                  <div className="bocw-reviewer-section" data-testid={`review-history-${report.id}`}>
                    <h4>{t.reviewerNotesTitle}</h4>
                    {report.reviewerNotes?.length > 0 && (
                      <ul className="bocw-history-list">
                        {report.reviewerNotes.map((rn) => (
                          <li key={rn.id}>
                            <span className="bocw-badge bocw-badge--warn">{t.userEnteredBadge}</span>{' '}
                            {rn.note} <small>({rn.actorScope} · {rn.at.slice(0, 10)})</small>
                          </li>
                        ))}
                      </ul>
                    )}
                    {report.changeHistory?.length > 0 && (
                      <details className="bocw-details">
                        <summary>Change history ({report.changeHistory.length})</summary>
                        <ul className="bocw-history-list">
                          {report.changeHistory.map((ch, idx) => (
                            <li key={`${report.id}-ch-${idx}`}>
                              <strong>{ch.action}</strong> · {ch.actorScope} · {ch.at.slice(0, 10)} — {ch.reason}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                    <form
                      className="bocw-inline-note-form no-print"
                      onSubmit={(e) => handleAddReviewerNote(e, report.id)}
                    >
                      <label htmlFor={`note-${report.id}`}>{t.addReviewerNoteLabel}</label>
                      <input
                        id={`note-${report.id}`}
                        type="text"
                        maxLength={400}
                        value={reviewerNoteDrafts[report.id] || ''}
                        onChange={(e) =>
                          setReviewerNoteDrafts((prev) => ({
                            ...prev,
                            [report.id]: e.target.value,
                          }))
                        }
                        placeholder="e.g., Checked portal notice number; awaiting state update"
                      />
                      <button type="submit" className="bocw-btn bocw-btn--sm">
                        {t.addReviewerNoteButton}
                      </button>
                    </form>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
