import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  DISPUTE_PATHWAYS,
  DISPUTE_TRIAGE_QUESTIONS,
  EVIDENCE_CATEGORIES,
  EVIDENCE_STATUS,
  INDIAN_STATES_AND_UTS,
  MILESTONE_TYPES,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  SOURCE_GUIDANCE_TYPE,
  SUPPORTED_TENANT_LANGUAGES,
  TENANT_DEPOSIT_GLOSSARY,
  TENANT_TRANSLATIONS,
  USER_ENTRY_LABEL,
  USER_JOURNEY_STEPS,
} from '../data/tenantDepositDisputeData';
import {
  ALLOWED_REVIEWER_ROLES,
  DEFAULT_REFERENCE_DATE,
  buildLayeredDisputePlan,
  buildPrintableCaseSummary,
  detectDuplicateEvidenceItem,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  getChecklistProgress,
  tenantDepositDisputeStore,
} from '../services/tenantDepositDisputeService';
import {
  clearTenantWorkspaceState,
  getTenantStorageConsent,
  loadTenantWorkspaceDraftStatus,
  saveTenantWorkspaceState,
  setTenantStorageConsent,
} from '../services/tenantDepositDisputeStorage';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import TenantDepositRouteGuide from '../components/tenantDeposit/TenantDepositRouteGuide';
import './TenantDepositDisputePage.css';

const TAB_IDS = [
  'journey',
  'routes_rules',
  'evidence_checklist',
  'chronology',
  'summary',
  'glossary_review',
];

const SUGGESTED_DISTRICTS = [
  'Chennai',
  'Lucknow',
  'Mumbai City',
  'Pune',
  'New Delhi',
  'Bengaluru Urban',
  'Kolkata',
];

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

function badgeClassForStatus(status) {
  switch (status) {
    case 'VERIFIED':
      return 'tddp-badge tddp-badge--verified';
    case 'CONFLICTING':
      return 'tddp-badge tddp-badge--conflicting';
    case 'UNAVAILABLE':
      return 'tddp-badge tddp-badge--unavailable';
    case 'STALE':
      return 'tddp-badge tddp-badge--stale';
    case 'INCOMPLETE':
    case 'UNVERIFIED':
    default:
      return 'tddp-badge tddp-badge--incomplete';
  }
}

function ConsentNoticeCard({ copy, consentGranted, onToggle }) {
  return (
    <div className="tddp-card tddp-consent-box">
      <strong>Local Private Storage Consent:</strong>
      <p>{copy.consentPrompt}</p>
      {consentGranted ? (
        <button
          type="button"
          className="tddp-btn tddp-btn--danger"
          onClick={() => onToggle(false)}
        >
          {copy.revokeConsent}
        </button>
      ) : (
        <button
          type="button"
          className="tddp-btn tddp-btn--primary"
          onClick={() => onToggle(true)}
        >
          {copy.grantConsent}
        </button>
      )}
    </div>
  );
}

function renderRuleCard(rule, plainLanguage, onFlagRule, copy = TENANT_TRANSLATIONS.en) {
  const { evaluation } = rule;
  const showWarning = evaluation.humanVerificationRequired;
  const isGeneralGuidance = rule.guidanceType === SOURCE_GUIDANCE_TYPE.GENERAL_GUIDANCE;

  return (
    <article
      key={rule.id}
      className={`tddp-card ${showWarning ? 'tddp-card--warn' : ''}`}
      data-testid={`rule-card-${rule.id}`}
    >
      <div className="tddp-card-top">
        <div className="tddp-badges-row">
          <span className="tddp-badge tddp-badge--tier">{rule.scopeTier}</span>
          {rule.jurisdictionLayerLabel && (
            <span className="tddp-badge tddp-badge--layer">{rule.jurisdictionLayerLabel}</span>
          )}
          {rule.municipalBody && (
            <span className="tddp-badge tddp-badge--layer">Municipal: {rule.municipalBody}</span>
          )}
          <span className={badgeClassForStatus(evaluation.authoritativeStatus)}>
            {evaluation.authoritativeStatus}
          </span>
          <span className="tddp-badge">
            {isGeneralGuidance ? copy.generalGuidanceBadge : copy.officialSourceBadge}
          </span>
          {evaluation.sourceExpiryWarning !== 'NONE' && (
            <span className="tddp-badge tddp-badge--expiry">
              {evaluation.sourceExpiryWarning}
            </span>
          )}
        </div>
        <button
          type="button"
          className="tddp-btn tddp-btn--sm"
          onClick={() => onFlagRule(rule)}
        >
          Flag for Human Review
        </button>
      </div>

      <h3>{rule.title}</h3>
      <p>{plainLanguage ? rule.plainSummary : rule.ruleSummary}</p>

      <dl className="tddp-meta-grid">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{rule.authority?.name || 'UNKNOWN'}</dd>
        </div>
        <div>
          <dt>Receiving / Appellate Forum</dt>
          <dd>{evaluation.canExposeMetrics ? rule.authority?.officeRole || 'UNKNOWN' : 'Confirm with the authority'}</dd>
        </div>
        <div>
          <dt>Source Version</dt>
          <dd>v{rule.version || '1.0'}</dd>
        </div>
        <div>
          <dt>Publication Date</dt>
          <dd>{rule.publicationDate || rule.officialSource?.publicationDate || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>Effective Date</dt>
          <dd>{rule.effectivePeriod?.effectiveDate || 'MISSING'}</dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>
            {rule.effectivePeriod?.lastVerifiedAt || 'MISSING'}
            {evaluation.verificationAgeDays !== null
              ? ` (${evaluation.verificationAgeDays} days ago)`
              : ''}
          </dd>
        </div>
        <div>
          <dt>Official Source</dt>
          <dd>
            {rule.officialSource?.citation || 'MISSING'} —{' '}
            {evaluation.safeSourceUrl &&
            evaluation.sourceExpiryWarning !== 'STALE_LINK' &&
            evaluation.authoritativeStatus !== 'UNAVAILABLE' ? (
              <a href={evaluation.safeSourceUrl} target="_blank" rel="noopener noreferrer">
                {rule.officialSource?.publisher || 'Official Portal'}
              </a>
            ) : (
              <span className="tddp-unavailable">
                Link unavailable or stale ({rule.officialSource?.linkHealth || 'UNKNOWN'})
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Deposit Cap / Refund / Fee / Eligibility</dt>
          <dd>
            {evaluation.canExposeMetrics ? (
              <>
                {rule.displayedDepositCapInfo ? `${rule.displayedDepositCapInfo} ` : ''}
                {rule.displayedRefundTimelineDays
                  ? `Refund target: ${rule.displayedRefundTimelineDays} day(s). `
                  : ''}
                {rule.displayedAppealWindowDays
                  ? `Appeal window: ${rule.displayedAppealWindowDays} days. `
                  : ''}
                {rule.displayedFeeInfo || ''}
              </>
            ) : (
              <span className="tddp-unavailable">
                UNAVAILABLE — human verification of dated official source required
              </span>
            )}
          </dd>
        </div>
      </dl>

      {Array.isArray(rule.amendmentHistory) && rule.amendmentHistory.length > 0 && (
        <details className="tddp-details">
          <summary>{copy.amendmentHistoryLabel} ({rule.amendmentHistory.length})</summary>
          <ul className="tddp-history-list">
            {rule.amendmentHistory.map((rev, idx) => (
              <li key={`${rule.id}-rev-${idx}`}>
                <strong>v{rev.version}</strong> ({rev.date || 'undated'}): {rev.summary}
                {rev.sourceCitation ? ` — ${rev.sourceCitation}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}

      {evaluation.warningReasons.length > 0 && (
        <div className="tddp-alert tddp-alert--warning" role="status">
          <strong>Verification / Source-Expiry Warning:</strong>{' '}
          {evaluation.warningReasons.join('; ')}
          {evaluation.supersededByRule
            ? ` — Replaced by: ${evaluation.supersededByRule.title}`
            : ''}
        </div>
      )}
    </article>
  );
}

export default function TenantDepositDisputePage({
  store = tenantDepositDisputeStore,
  storage = browserStorage(),
  initialOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  initialLowBandwidth = false,
  initialLoading = false,
  initialError = '',
  initialState = '',
  initialDistrict = '',
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  onRetry = null,
}) {
  const langContext = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const actorId = auth?.user?.id || auth?.user?.email || 'citizen_anon';

  const [localLang, setLocalLang] = useState(langContext?.language || 'en');
  const [plainLanguage, setPlainLanguage] = useState(Boolean(langContext?.isPlainLanguage));
  const activeLang = TENANT_TRANSLATIONS[localLang] ? localLang : 'en';
  const copy = TENANT_TRANSLATIONS[activeLang] || TENANT_TRANSLATIONS.en;

  const [isOnline] = useState(initialOnline);
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [lowBandwidth, setLowBandwidth] = useState(Boolean(initialLowBandwidth));
  const [pageError, setPageError] = useState(initialError);
  const [statusMessage, setStatusMessage] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState('');

  const [activeTab, setActiveTab] = useState('journey');
  const tabRefs = useRef([]);

  const [selectedState, setSelectedState] = useState(initialState);
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [selectedPathway, setSelectedPathway] = useState('DEPOSIT_WITHHELD_AFTER_VACATING');
  const [arrangement, setArrangement] = useState('unknown');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);

  const [triageAnswers, setTriageAnswers] = useState({
    hasEssentialServiceShutoff: false,
    hasWrittenRegisteredAgreement: null,
    isPreLitigationMediationPreferred: false,
    isOutsideRentActThreshold: false,
  });

  const initialDraftStatus = useMemo(
    () => loadTenantWorkspaceDraftStatus({ storage, actorId }),
    [storage, actorId]
  );
  const [draftRecovered, setDraftRecovered] = useState(initialDraftStatus.recovered);
  const [draftCorrupted, setDraftCorrupted] = useState(initialDraftStatus.corrupted);

  const [consentGranted, setConsentGranted] = useState(() => {
    const granted = getTenantStorageConsent(storage, actorId);
    if (granted && initialDraftStatus.workspaceState) {
      try {
        store.hydrateWorkspace(initialDraftStatus.workspaceState);
      } catch {
        // Handled via draftCorrupted notice
      }
    }
    return granted;
  });

  const [workspaceVersion, setWorkspaceVersion] = useState(0);
  const bumpWorkspace = useCallback(() => setWorkspaceVersion((v) => v + 1), []);

  // Evidence Ledger form state
  const [evCategory, setEvCategory] = useState('HANDOVER_INVENTORY_MEDIA');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evStatus, setEvStatus] = useState('COLLECTED');
  const [evRefCode, setEvRefCode] = useState('');
  const [evPrivateNote, setEvPrivateNote] = useState('');

  // Chronology / Manual tracker form state
  const [appRefNumber, setAppRefNumber] = useState('');
  const [appAuthority, setAppAuthority] = useState('');
  const [appFiledDate, setAppFiledDate] = useState('');
  const [appStatus, setAppStatus] = useState('Filed / Pending Response');

  const [msType, setMsType] = useState('DEMAND_NOTICE_SENT');
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [msDueDate, setMsDueDate] = useState('');
  const [msSummary, setMsSummary] = useState('');

  const [privateNoteText, setPrivateNoteText] = useState('');
  const [includeNotesInPrint, setIncludeNotesInPrint] = useState(false);
  const [caseTitle, setCaseTitle] = useState('Tenant Deposit Dispute Evidence & Chronology Dossier');

  // Glossary & Review queue states
  const [glossarySearch, setGlossarySearch] = useState('');
  const [revType, setRevType] = useState(REVIEW_QUEUE_TYPE.CORRECTION);
  const [revTargetRuleId, setRevTargetRuleId] = useState('');
  const [revSummary, setRevSummary] = useState('');
  const [revUrl, setRevUrl] = useState('');
  const [reviewerRole, setReviewerRole] = useState('reviewer');
  const [resolutionRationale, setResolutionRationale] = useState('');
  const [reviewerNoteInput, setReviewerNoteInput] = useState('');

  const persistIfConsented = useCallback(() => {
    if (!consentGranted) return;
    saveTenantWorkspaceState(store.exportWorkspaceState(), { storage, actorId });
  }, [consentGranted, store, storage, actorId]);

  const disputePlan = useMemo(
    () =>
      buildLayeredDisputePlan({
        state: selectedState,
        district: selectedDistrict,
        pathway: selectedPathway,
        triageInput: { ...triageAnswers, arrangement },
        referenceDate: initialReferenceDate,
        includeSuperseded,
        rules: store.rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedState, selectedDistrict, selectedPathway, triageAnswers, arrangement, initialReferenceDate, includeSuperseded, store, workspaceVersion]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableCaseSummary({
        disputePlan,
        trackerState: store.exportWorkspaceState(),
        caseTitle,
        plainLanguage,
        includePrivateNotes: includeNotesInPrint,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [disputePlan, store, workspaceVersion, caseTitle, plainLanguage, includeNotesInPrint]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    if (!q) return TENANT_DEPOSIT_GLOSSARY;
    return TENANT_DEPOSIT_GLOSSARY.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.plainMeaning.toLowerCase().includes(q) ||
        item.caution.toLowerCase().includes(q)
    );
  }, [glossarySearch]);

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    const nextTab = TAB_IDS[nextIdx];
    setActiveTab(nextTab);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleConsentToggle = (grant) => {
    setPageError('');
    if (grant) {
      const res = setTenantStorageConsent(true, storage, actorId);
      setConsentGranted(res.consentGranted);
      if (res.persisted) {
        saveTenantWorkspaceState(store.exportWorkspaceState(), { storage, actorId });
        setStatusMessage('Local private saving enabled with explicit consent.');
      }
    } else {
      clearTenantWorkspaceState({ storage, actorId });
      store.resetUserWorkspace();
      setConsentGranted(false);
      setDraftRecovered(false);
      setDraftCorrupted(false);
      setDuplicateWarning('');
      bumpWorkspace();
      setStatusMessage('Consent withdrawn and local private ledger purged.');
    }
  };

  const handleTriageToggle = (id) => {
    setTriageAnswers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleToggleChecklist = (itemId, checked) => {
    store.toggleChecklistItem(itemId, checked);
    persistIfConsented();
    bumpWorkspace();
    setStatusMessage(`Checklist item ${checked ? 'completed' : 'unchecked'}.`);
  };

  const handleAddEvidence = (e) => {
    e.preventDefault();
    setPageError('');
    setDuplicateWarning('');
    try {
      const duplicate = detectDuplicateEvidenceItem(
        {
          category: evCategory,
          title: evTitle,
          eventDate: evDate,
          referenceCode: evRefCode,
        },
        store.evidenceLedger
      );
      if (duplicate) {
        setDuplicateWarning(
          `Possible duplicate evidence detected (matches "${duplicate.title}"${duplicate.referenceCode ? ` • Ref: ${duplicate.referenceCode}` : ''}). Review your ledger before adding a duplicate.`
        );
        return;
      }
      store.addEvidenceItem({
        category: evCategory,
        title: evTitle,
        eventDate: evDate,
        status: evStatus,
        referenceCode: evRefCode,
        privateNote: evPrivateNote,
      });
      setEvTitle('');
      setEvDate('');
      setEvRefCode('');
      setEvPrivateNote('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Private evidence entry added to local ledger.');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleUpdateEvidenceStatus = (evidenceId, status) => {
    setPageError('');
    try {
      store.updateEvidenceStatus(evidenceId, status);
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage(`Evidence status updated to ${status}.`);
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleAddAppRef = (e) => {
    e.preventDefault();
    setPageError('');
    try {
      store.addApplicationRef({
        refNumber: appRefNumber,
        authorityOrPortal: appAuthority,
        filedDate: appFiledDate,
        status: appStatus,
      });
      setAppRefNumber('');
      setAppAuthority('');
      setAppFiledDate('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Application reference logged in local chronology.');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleAddMilestone = (e) => {
    e.preventDefault();
    setPageError('');
    try {
      store.addMilestone({
        type: msType,
        title: msTitle,
        date: msDate,
        dueDate: msDueDate,
        summary: msSummary,
      });
      setMsTitle('');
      setMsDate('');
      setMsDueDate('');
      setMsSummary('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Notice / response / appeal milestone added to chronology.');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleAddPrivateNote = (e) => {
    e.preventDefault();
    setPageError('');
    try {
      store.addPrivateNote(privateNoteText);
      setPrivateNoteText('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Private local note saved (device-only, never shared).');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleFlagRuleForReview = (rule) => {
    setRevTargetRuleId(rule.id);
    setRevType(
      rule.evaluation?.sourceExpiryWarning === 'STALE_LINK'
        ? REVIEW_QUEUE_TYPE.BROKEN_LINK
        : rule.evaluation?.authoritativeStatus === 'CONFLICTING'
          ? REVIEW_QUEUE_TYPE.CONFLICT
          : REVIEW_QUEUE_TYPE.STALE_SOURCE
    );
    setRevSummary(
      `Flagged rule '${rule.title}' (${rule.evaluation?.sourceExpiryWarning || rule.evaluation?.authoritativeStatus}) for human verification.`
    );
    setActiveTab('glossary_review');
    setStatusMessage(`Pre-filled human review form for ${rule.id}.`);
  };

  const handleSubmitReview = (e) => {
    e.preventDefault();
    setPageError('');
    try {
      const res = store.submitReviewItem({
        type: revType,
        targetRuleId: revTargetRuleId,
        state: selectedState,
        district: selectedDistrict,
        summary: revSummary,
        proposedSourceUrl: revUrl,
      });
      setRevSummary('');
      setRevUrl('');
      bumpWorkspace();
      setStatusMessage(
        res.created
          ? 'Submitted item to human correction/verification queue.'
          : `Duplicate pending item detected (${res.duplicateOf}).`
      );
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleAddReviewerNote = (itemId) => {
    setPageError('');
    try {
      store.addReviewerNote({
        itemId,
        note: reviewerNoteInput,
        actorRole: reviewerRole,
      });
      setReviewerNoteInput('');
      bumpWorkspace();
      setStatusMessage(`Reviewer note added to ${itemId}.`);
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleRetry = () => {
    setPageError('');
    if (typeof onRetry === 'function') {
      onRetry();
    }
    const nextDraft = loadTenantWorkspaceDraftStatus({ storage, actorId });
    setDraftCorrupted(nextDraft.corrupted);
    setDraftRecovered(nextDraft.recovered);
    setIsLoading(false);
    setStatusMessage('Guidance reloaded.');
  };

  const handleResolveReview = (itemId, decision, markVerified = false) => {
    setPageError('');
    try {
      store.resolveReviewItem({
        itemId,
        decision,
        rationale: resolutionRationale,
        actorRole: reviewerRole,
        markTargetVerified: markVerified,
        verifiedDate: initialReferenceDate,
      });
      setResolutionRationale('');
      bumpWorkspace();
      setStatusMessage(`Review item ${itemId} marked ${decision}.`);
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const workspaceState = store.exportWorkspaceState();
  const chronology = store.getChronology();
  const checklistProgress = getChecklistProgress(
    disputePlan.documentChecklist,
    workspaceState.checklistProgress
  );

  if (isLoading) {
    return (
      <main className={`tddp-page ${lowBandwidth ? 'tddp-low-bandwidth' : ''}`} lang={activeLang}>
        <div
          className="tddp-container tddp-loading-card"
          role="status"
          aria-busy="true"
          data-testid="tddp-loading-state"
        >
          <p>{copy.loadingMessage}</p>
          <div className="tddp-skeleton-bar" aria-hidden="true" />
          <div className="tddp-skeleton-bar tddp-skeleton-bar--short" aria-hidden="true" />
        </div>
      </main>
    );
  }

  return (
    <main className={`tddp-page ${lowBandwidth ? 'tddp-low-bandwidth' : ''}`} lang={activeLang}>
      <div className="tddp-container">
        <header className="tddp-header">
          <span className="tddp-eyebrow">Civic Housing &amp; Legal Aid Navigation • #3807</span>
          <h1>{copy.title}</h1>
          <p className="tddp-subtitle">{copy.subtitle}</p>

          <div className="tddp-toolbar" role="region" aria-label="Interface preferences">
            <label className="tddp-control-group">
              <span>Language:</span>
              <select
                aria-label="Language"
                className="tddp-select"
                value={activeLang}
                onChange={(e) => setLocalLang(e.target.value)}
              >
                {SUPPORTED_TENANT_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label})
                  </option>
                ))}
              </select>
            </label>

            <label className="tddp-control-group">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{copy.plainToggle}</span>
            </label>

            <label className="tddp-control-group">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{copy.lowBandwidthToggle}</span>
            </label>

            <span className={`tddp-net-badge ${isOnline ? 'tddp-net-online' : 'tddp-net-offline'}`}>
              {isOnline ? copy.onlineBadge : copy.offlineBadge}
            </span>
          </div>
        </header>

        <div className="tddp-alert tddp-alert--guardrail" role="note">
          <strong>Informational Guidance Only:</strong> {AUTHORITATIVE_GUARDRAIL_NOTICE}
        </div>

        <div className="tddp-alert tddp-alert--privacy" role="note">
          <strong>Privacy Guardrail:</strong> {PRIVACY_GUARDRAIL_NOTICE}
        </div>

        {draftRecovered && (
          <div className="tddp-alert tddp-alert--info" role="status" data-testid="draft-recovery-banner">
            <strong>Draft Recovered:</strong> {copy.draftRecovered}
          </div>
        )}

        {draftCorrupted && (
          <div className="tddp-alert tddp-alert--warning" role="alert" data-testid="draft-corrupted-banner">
            <span>
              <strong>Draft Recovery Issue:</strong> {copy.draftCorrupted}
            </span>
            <div className="tddp-btn-row">
              <button type="button" className="tddp-btn tddp-btn--sm" onClick={handleRetry}>
                {copy.retryButton}
              </button>
              <button
                type="button"
                className="tddp-btn tddp-btn--sm tddp-btn--danger"
                onClick={() => {
                  clearTenantWorkspaceState({ storage, actorId });
                  setDraftCorrupted(false);
                  setConsentGranted(false);
                  setStatusMessage('Corrupted local draft cleared.');
                }}
              >
                Clear Saved Draft
              </button>
            </div>
          </div>
        )}

        {pageError && (
          <div className="tddp-alert tddp-alert--error" role="alert">
            <span>
              <strong>Action Blocked / Error:</strong> {pageError}
            </span>
            <div className="tddp-btn-row">
              <button type="button" className="tddp-btn tddp-btn--sm" onClick={handleRetry}>
                {copy.retryButton}
              </button>
              <button
                type="button"
                className="tddp-btn tddp-btn--sm"
                onClick={() => setPageError('')}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="sr-only" aria-live="polite" data-testid="tddp-live-region">
          {statusMessage}
        </div>

        <section className="tddp-scope-bar" aria-label="Jurisdiction and dispute pathway selection">
          <label className="tddp-field">
            <span>State / UT</span>
            <select
              aria-label="State or Union Territory"
              className="tddp-select"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict('');
                setArrangement('unknown');
                setTriageAnswers((prev) => ({ ...prev, hasWrittenRegisteredAgreement: null }));
                setStatusMessage(`Selected state: ${e.target.value}`);
              }}
            >
              <option value="">Select a state or territory</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="tddp-field">
            <span>District / City (Optional)</span>
            <input
              type="text"
              aria-label="District"
              list="tddp-district-suggestions"
              className="tddp-input"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              placeholder="e.g. Chennai, Lucknow, Pune, New Delhi"
            />
            <datalist id="tddp-district-suggestions">
              {SUGGESTED_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>

          <label className="tddp-field">
            <span>Deposit Dispute Pathway</span>
            <select
              aria-label="Dispute Pathway"
              className="tddp-select"
              value={selectedPathway}
              onChange={(e) => setSelectedPathway(e.target.value)}
            >
              {Object.values(DISPUTE_PATHWAYS).map((p) => (
                <option key={p.id} value={p.id}>
                  {plainLanguage ? p.plainLabel : p.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        <TenantDepositRouteGuide
          state={selectedState}
          district={selectedDistrict}
          agreement={triageAnswers.hasWrittenRegisteredAgreement}
          arrangement={arrangement}
          onArrangementChange={setArrangement}
          onAgreementChange={(value) => setTriageAnswers((prev) => ({ ...prev, hasWrittenRegisteredAgreement: value }))}
          onDownload={(letter) => triggerDownload('deposit-letter.txt', letter, 'text/plain;charset=utf-8')}
        />

        <div className="tddp-tablist" role="tablist" aria-label="Tenant Deposit Dispute Sections">
          {TAB_IDS.map((tabId, idx) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`tddp-tab-${tabId}`}
              role="tab"
              type="button"
              aria-selected={activeTab === tabId}
              aria-controls={`tddp-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className={`tddp-tab ${activeTab === tabId ? 'tddp-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>

        {/* TAB 1: CLASSIFY & USER JOURNEY */}
        <section
          id="tddp-panel-journey"
          role="tabpanel"
          aria-labelledby="tddp-tab-journey"
          hidden={activeTab !== 'journey'}
          className="tddp-panel"
        >
          <h2>Classify Your Deposit Dispute Route</h2>
          <p>
            Answer these non-PII screening checks to understand whether your situation points to a
            State Rent Authority, Rent Controller / Competent Authority, DLSA pre-litigation mediation,
            or essential-service protection.
          </p>

          <div className="tddp-triage-grid">
            {DISPUTE_TRIAGE_QUESTIONS.filter((q) => q.id !== 'hasWrittenRegisteredAgreement').map((q) => (
              <label key={q.id} className="tddp-triage-item">
                <input
                  type="checkbox"
                  checked={Boolean(triageAnswers[q.id])}
                  onChange={() => handleTriageToggle(q.id)}
                />
                <div>
                  <strong>{q.question}</strong>
                  <span className="tddp-muted">{q.yesHint}</span>
                </div>
              </label>
            ))}
          </div>

          <div className="tddp-card tddp-card--highlight" data-testid="dispute-classification-result">
            <span className="tddp-badge tddp-badge--tier">Forum Classification</span>
            <h3>
              {plainLanguage
                ? disputePlan.classification.plainLabel
                : disputePlan.classification.label}
            </h3>
            <p>{disputePlan.classification.guidanceNote}</p>
            <p>
              <strong>Typical Forum Scope (Informational):</strong>{' '}
              {disputePlan.classification.competentForum}
            </p>
          </div>

          <h2>Step-by-Step User Journey</h2>
          <ol className="tddp-journey-list">
            {USER_JOURNEY_STEPS.map((step) => (
              <li key={step.stepNumber} className="tddp-journey-step">
                <div className="tddp-card-top">
                  <strong>
                    Step {step.stepNumber}: {step.title}
                  </strong>
                  {step.targetTab && step.targetTab !== 'journey' && (
                    <button
                      type="button"
                      className="tddp-btn tddp-btn--sm"
                      onClick={() => setActiveTab(step.targetTab)}
                    >
                      Open Step
                    </button>
                  )}
                </div>
                <p>{step.plainSummary}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* TAB 2: RULES & RENT AUTHORITY + LEGAL AID ROUTES */}
        <section
          id="tddp-panel-routes_rules"
          role="tabpanel"
          aria-labelledby="tddp-tab-routes_rules"
          hidden={activeTab !== 'routes_rules'}
          className="tddp-panel"
        >
          {disputePlan.warnings.humanVerificationRequired && (
            <div
              className="tddp-alert tddp-alert--warning"
              role="alert"
              data-testid="human-verification-banner"
            >
              <strong>Human Verification Required:</strong> {copy.humanVerificationBanner}
            </div>
          )}

          {disputePlan.warnings.missingDataFlags.map((flag) => (
            <div key={flag.code} className="tddp-alert tddp-alert--warning" role="status">
              <strong>{flag.code}:</strong> {flag.message}
            </div>
          ))}

          {disputePlan.warnings.changedRuleAlerts.length > 0 && (
            <div className="tddp-alert tddp-alert--info" role="status">
              <strong>Changed / Superseded Rule Notice:</strong>{' '}
              {disputePlan.warnings.changedRuleAlerts.map((r) => (
                <span key={r.id}>
                  {r.title}
                  {r.evaluation.supersededByRule
                    ? ` (superseded by ${r.evaluation.supersededByRule.title})`
                    : ''}
                  .{' '}
                </span>
              ))}
              <label className="tddp-inline-check">
                <input
                  type="checkbox"
                  checked={includeSuperseded}
                  onChange={(e) => setIncludeSuperseded(e.target.checked)}
                />
                Show superseded rules
              </label>
            </div>
          )}

          <div className="tddp-two-col">
            <div className="tddp-card" data-testid="rent-authority-route-card">
              <span className="tddp-badge tddp-badge--tier">
                {disputePlan.rentAuthorityRoute.routingStatus}
              </span>
              <h2>Official Rent Authority / Forum Route ({disputePlan.state})</h2>
              <dl className="tddp-meta-grid">
                <div>
                  <dt>Primary Authority / Forum</dt>
                  <dd>{disputePlan.rentAuthorityRoute.primaryAuthority}</dd>
                </div>
                <div>
                  <dt>Official State Portal</dt>
                  <dd>
                    {disputePlan.rentAuthorityRoute.portalUrl ? (
                      <a
                        href={disputePlan.rentAuthorityRoute.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {disputePlan.rentAuthorityRoute.portalName}
                      </a>
                    ) : (
                      <span>{disputePlan.rentAuthorityRoute.portalName}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Deposit Cap Guidance</dt>
                  <dd>{disputePlan.rentAuthorityRoute.depositCapGuidance}</dd>
                </div>
                <div>
                  <dt>Appellate Forum &amp; Appeal Window</dt>
                  <dd>
                    {disputePlan.rentAuthorityRoute.appealForum} —{' '}
                    {disputePlan.rentAuthorityRoute.appealWindowDays !== null
                      ? `${disputePlan.rentAuthorityRoute.appealWindowDays} days`
                      : 'UNKNOWN — verify dated state rule'}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="tddp-card" data-testid="legal-aid-route-card">
              <span className="tddp-badge tddp-badge--tier">
                {disputePlan.legalAidRoute.stateSpecificVerified
                  ? 'STATE_LEGAL_AID_VERIFIED'
                  : 'CENTRAL_BASELINE_ONLY'}
              </span>
              <h2>Legal Aid &amp; Lok Adalat Route</h2>
              <dl className="tddp-meta-grid">
                <div>
                  <dt>Legal Services Authority</dt>
                  <dd>{disputePlan.legalAidRoute.stateAuthority}</dd>
                </div>
                <div>
                  <dt>Official Helpline &amp; Portal</dt>
                  <dd>
                    Helpline: {disputePlan.legalAidRoute.helpline}{' '}
                    {disputePlan.legalAidRoute.portalUrl && (
                      <>
                        —{' '}
                        <a
                          href={disputePlan.legalAidRoute.portalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Official Legal Services Portal
                        </a>
                      </>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Mediation Channel</dt>
                  <dd>{disputePlan.legalAidRoute.mediationChannel}</dd>
                </div>
                <div>
                  <dt>Eligibility Scope</dt>
                  <dd>{disputePlan.legalAidRoute.eligibilitySummary}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="tddp-card" data-testid="jurisdiction-breakdown">
            <strong>Jurisdiction Layers Loaded:</strong>{' '}
            <span className="tddp-badge tddp-badge--layer">
              National: {disputePlan.jurisdictionBreakdown?.national?.length || 0}
            </span>
            <span className="tddp-badge tddp-badge--layer">
              State: {disputePlan.jurisdictionBreakdown?.state?.length || 0}
            </span>
            <span className="tddp-badge tddp-badge--layer">
              District: {disputePlan.jurisdictionBreakdown?.district?.length || 0}
            </span>
            <span className="tddp-badge tddp-badge--layer">
              Municipal: {disputePlan.jurisdictionBreakdown?.municipal?.length || 0}
            </span>
            <span className="tddp-badge tddp-badge--layer">
              Agency-specific: {disputePlan.jurisdictionBreakdown?.agency?.length || 0}
            </span>
          </div>

          {disputePlan.warnings.unavailableAlerts?.length > 0 && (
            <div className="tddp-alert tddp-alert--warning" role="status">
              <strong>Unavailable Official Source:</strong> One or more source links for this
              jurisdiction are currently unreachable or unavailable. Unverified claims are hidden
              pending human review.
            </div>
          )}

          <h2>Central Rules (Advisory Model Framework &amp; Statutory Baselines)</h2>
          <div className="tddp-stack" data-testid="central-rules-list">
            {disputePlan.layeredRules.centralRules.map((rule) =>
              renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
            )}
          </div>

          <h2>State Rules ({selectedState})</h2>
          <div className="tddp-stack" data-testid="state-rules-list">
            {disputePlan.layeredRules.stateRules.length === 0 ? (
              <p className="tddp-empty">
                UNKNOWN: No verified state tenancy or deposit rule fixture is loaded for{' '}
                {selectedState}. Use the Human Review Queue to submit a dated official state
                statute or portal URL.
              </p>
            ) : (
              disputePlan.layeredRules.stateRules.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>

          <h2>Local Procedures ({selectedDistrict || 'District-level'})</h2>
          <div className="tddp-stack" data-testid="local-rules-list">
            {disputePlan.layeredRules.localProcedures.length === 0 ? (
              <p className="tddp-empty">
                No verified district Rent Authority or DLSA local counter fixture matched. Confirm
                filing hours directly with the District Collectorate or DLSA Front Office.
              </p>
            ) : (
              disputePlan.layeredRules.localProcedures.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>
        </section>

        {/* TAB 3: DOCUMENT CHECKLIST & PRIVATE EVIDENCE LEDGER */}
        <section
          id="tddp-panel-evidence_checklist"
          role="tabpanel"
          aria-labelledby="tddp-tab-evidence_checklist"
          hidden={activeTab !== 'evidence_checklist'}
          className="tddp-panel"
        >
          <ConsentNoticeCard
            copy={copy}
            consentGranted={consentGranted}
            onToggle={handleConsentToggle}
          />

          <h2>Document Checklist — {disputePlan.pathwayLabel}</h2>
          <p>
            Verify which records to gather before filing or attending pre-litigation mediation.
            Never upload document scans or enter Aadhaar, PAN, OTPs, or bank account numbers.
          </p>

          <div className="tddp-card" data-testid="checklist-progress">
            <div className="tddp-card-top">
              <strong>{copy.progressLabel}</strong>
              <span>
                {checklistProgress.completed}/{checklistProgress.total} ({checklistProgress.percentComplete}%) ·{' '}
                {copy.requiredLabel}: {checklistProgress.requiredCompleted}/{checklistProgress.requiredTotal} ·{' '}
                {copy.optionalLabel}: {checklistProgress.optionalCompleted}/{checklistProgress.optionalTotal}
              </span>
            </div>
            <div
              className="tddp-progress-track"
              role="progressbar"
              aria-label={copy.progressLabel}
              aria-valuenow={checklistProgress.percentComplete}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="tddp-progress-fill"
                style={{ width: `${checklistProgress.percentComplete}%` }}
              />
            </div>
          </div>

          <ul className="tddp-checklist">
            {disputePlan.documentChecklist.map((item) => {
              const checked = Boolean(workspaceState.checklistProgress[item.id]);
              return (
                <li key={item.id} className="tddp-checklist-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
                    />
                    <div>
                      <strong>{item.title}</strong>
                      <div className="tddp-badges-row">
                        <span className="tddp-badge tddp-badge--tier">{item.scopeTier}</span>
                        <span className="tddp-badge">
                          {item.required ? copy.requiredLabel : copy.optionalLabel}
                        </span>
                        <span className="tddp-badge">Source: {item.sourceStatus}</span>
                      </div>
                      <p className="tddp-muted">{item.plainNote}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>

          <h2>Private Evidence Ledger (Metadata-Only, Local Device)</h2>
          {duplicateWarning && (
            <div className="tddp-alert tddp-alert--warning" role="alert" data-testid="duplicate-evidence-warning">
              <strong>Duplicate Check:</strong> {duplicateWarning}
            </div>
          )}
          <form className="tddp-form-card" onSubmit={handleAddEvidence}>
            <div className="tddp-two-col">
              <label className="tddp-field">
                <span>Evidence Category</span>
                <select
                  aria-label="Evidence Category"
                  className="tddp-select"
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value)}
                >
                  {EVIDENCE_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="tddp-field">
                <span>Possession Status</span>
                <select
                  aria-label="Evidence Status"
                  className="tddp-select"
                  value={evStatus}
                  onChange={(e) => setEvStatus(e.target.value)}
                >
                  {Object.values(EVIDENCE_STATUS).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="tddp-two-col">
              <label className="tddp-field">
                <span>Evidence Title / Description</span>
                <input
                  type="text"
                  aria-label="Evidence Title"
                  className="tddp-input"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g. Move-out wall and meter photo album"
                />
              </label>

              <label className="tddp-field">
                <span>Record / Event Date</span>
                <input
                  type="date"
                  aria-label="Evidence Event Date"
                  className="tddp-input"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                />
              </label>
            </div>

            <label className="tddp-field">
              <span>Non-PII Reference / File Label (optional; no Aadhaar/PAN/bank numbers)</span>
              <input
                type="text"
                aria-label="Evidence Reference Label"
                className="tddp-input"
                value={evRefCode}
                onChange={(e) => setEvRefCode(e.target.value)}
                placeholder="e.g. Local Folder: MoveOut-2026-11-30 / TR-2026-0091"
              />
            </label>

            <label className="tddp-field">
              <span>Private Device-Only Note (optional; never enter OTPs, passwords, or phones)</span>
              <textarea
                rows={2}
                aria-label="Evidence Private Note"
                className="tddp-textarea"
                value={evPrivateNote}
                onChange={(e) => setEvPrivateNote(e.target.value)}
                placeholder="e.g. Electricity meter read 4120 kWh at 11:30 AM handover."
              />
            </label>

            <button type="submit" className="tddp-btn tddp-btn--primary">
              Add to Evidence Ledger
            </button>
          </form>

          <div className="tddp-card" data-testid="evidence-ledger-list">
            <h3>Logged Evidence Entries ({workspaceState.evidenceLedger.length})</h3>
            {workspaceState.evidenceLedger.length === 0 ? (
              <p className="tddp-muted">No private evidence entries logged yet.</p>
            ) : (
              <ul className="tddp-checklist">
                {workspaceState.evidenceLedger.map((ev) => (
                  <li key={ev.id} className="tddp-card">
                    <div className="tddp-card-top">
                      <div>
                        <span className="tddp-badge tddp-badge--user">{copy.userEnteredBadge}</span>
                        <span className="tddp-badge tddp-badge--tier">{ev.visibility}</span>
                        <span className="tddp-badge">{ev.category}</span>
                        <span className="tddp-badge">{ev.status}</span>
                      </div>
                      <select
                        aria-label={`Update status for ${ev.title}`}
                        className="tddp-select"
                        style={{ width: 'auto' }}
                        value={ev.status}
                        onChange={(e) => handleUpdateEvidenceStatus(ev.id, e.target.value)}
                      >
                        {Object.values(EVIDENCE_STATUS).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <strong>{ev.title}</strong>
                    <p className="tddp-muted">
                      Date: {ev.eventDate || 'Undated'}
                      {ev.referenceCode ? ` • Ref: ${ev.referenceCode}` : ''}
                    </p>
                    {ev.privateNote && <p>{ev.privateNote}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* TAB 4: EVENT CHRONOLOGY, REFERENCES, NOTICES & APPEALS */}
        <section
          id="tddp-panel-chronology"
          role="tabpanel"
          aria-labelledby="tddp-tab-chronology"
          hidden={activeTab !== 'chronology'}
          className="tddp-panel"
        >
          <ConsentNoticeCard
            copy={copy}
            consentGranted={consentGranted}
            onToggle={handleConsentToggle}
          />

          <div className="tddp-card" data-testid="timeline-guidance-card">
            <h2>Refund, Notice &amp; Appeal Timeline Guidance ({disputePlan.state})</h2>
            <p>
              <strong>Fee Guidance:</strong> {disputePlan.timelineAndNotices.feeGuidance}
            </p>
            <p>
              <strong>Statutory Refund Window:</strong>{' '}
              {disputePlan.timelineAndNotices.refundTimelineDays !== null
                ? `${disputePlan.timelineAndNotices.refundTimelineDays} day(s)`
                : 'UNKNOWN (verify dated state rule)'}
            </p>
            <ol>
              {disputePlan.timelineAndNotices.noticesSequence.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="tddp-two-col">
            <form className="tddp-form-card" onSubmit={handleAddAppRef}>
              <h3>Log Application / Legal Aid Reference</h3>
              <label className="tddp-field">
                <span>Reference / Petition / DLSA ID (non-PII)</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={appRefNumber}
                  onChange={(e) => setAppRefNumber(e.target.value)}
                  placeholder="e.g. TN-RA-2026-00412"
                />
              </label>
              <label className="tddp-field">
                <span>Authority / Portal / DLSA Desk</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={appAuthority}
                  onChange={(e) => setAppAuthority(e.target.value)}
                  placeholder="e.g. Chennai Rent Authority / DLSA"
                />
              </label>
              <label className="tddp-field">
                <span>Filing Date</span>
                <input
                  type="date"
                  className="tddp-input"
                  value={appFiledDate}
                  onChange={(e) => setAppFiledDate(e.target.value)}
                />
              </label>
              <label className="tddp-field">
                <span>Current Status</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value)}
                />
              </label>
              <button type="submit" className="tddp-btn tddp-btn--primary">
                Add Reference
              </button>
            </form>

            <form className="tddp-form-card" onSubmit={handleAddMilestone}>
              <h3>Log Notice, Response, Hearing or Appeal Milestone</h3>
              <label className="tddp-field">
                <span>Milestone Type</span>
                <select
                  className="tddp-select"
                  value={msType}
                  onChange={(e) => setMsType(e.target.value)}
                >
                  {MILESTONE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="tddp-field">
                <span>Milestone Title</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g. Written Deposit Demand Sent / First Appeal Filed"
                />
              </label>
              <label className="tddp-field">
                <span>Event Date</span>
                <input
                  type="date"
                  className="tddp-input"
                  value={msDate}
                  onChange={(e) => setMsDate(e.target.value)}
                />
              </label>
              <label className="tddp-field">
                <span>Response / Appeal Due Date (optional)</span>
                <input
                  type="date"
                  className="tddp-input"
                  value={msDueDate}
                  onChange={(e) => setMsDueDate(e.target.value)}
                />
              </label>
              <label className="tddp-field">
                <span>Summary (no OTPs, Aadhaar, PAN, phones, or bank numbers)</span>
                <textarea
                  rows={2}
                  className="tddp-textarea"
                  value={msSummary}
                  onChange={(e) => setMsSummary(e.target.value)}
                />
              </label>
              <button type="submit" className="tddp-btn tddp-btn--primary">
                Add Milestone
              </button>
            </form>
          </div>

          <form className="tddp-form-card" onSubmit={handleAddPrivateNote}>
            <h3>Private Local Case Notes (Device-Only)</h3>
            <p className="tddp-muted">
              Kept strictly private on your device. Never published to the review queue and never
              accepts OTPs, passwords, Aadhaar, PAN, phone, email, or bank details.
            </p>
            <textarea
              aria-label="Private case note"
              rows={3}
              className="tddp-textarea"
              value={privateNoteText}
              onChange={(e) => setPrivateNoteText(e.target.value)}
              placeholder="e.g. Bring printed meter baseline and postal receipt to DLSA Front Office."
            />
            <button type="submit" className="tddp-btn">
              Save Private Note
            </button>
          </form>

          <div className="tddp-card" data-testid="event-chronology-list">
            <h3>Unified Event Chronology ({chronology.length} events)</h3>
            {chronology.length === 0 ? (
              <p className="tddp-muted">
                No dated evidence records, application references, or milestones logged yet.
              </p>
            ) : (
              <ol className="tddp-chronology-list">
                {chronology.map((entry) => (
                  <li key={entry.id} className="tddp-chronology-item">
                    <span className="tddp-badge tddp-badge--user">
                      {entry.originLabel || USER_ENTRY_LABEL}
                    </span>{' '}
                    <strong>
                      {entry.date || 'Undated'} [{entry.kind}] {entry.title}
                    </strong>
                    {entry.dueDate && <span> (Due: {entry.dueDate})</span>}
                    {entry.detail && <p className="tddp-muted">{entry.detail}</p>}
                  </li>
                ))}
              </ol>
            )}
            {workspaceState.privateNotes.length > 0 && (
              <>
                <h4>Private Notes ({workspaceState.privateNotes.length})</h4>
                <ul>
                  {workspaceState.privateNotes.map((n) => (
                    <li key={n.id}>
                      <em>[LOCAL_PRIVATE]</em> {n.text}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>

        {/* TAB 5: PRINTABLE CASE SUMMARY */}
        <section
          id="tddp-panel-summary"
          role="tabpanel"
          aria-labelledby="tddp-tab-summary"
          hidden={activeTab !== 'summary'}
          className="tddp-panel"
        >
          <div className="tddp-summary-actions no-print">
            <label className="tddp-field">
              <span>Case Summary Title</span>
              <input
                type="text"
                className="tddp-input"
                value={caseTitle}
                onChange={(e) => setCaseTitle(e.target.value)}
              />
            </label>
            <label className="tddp-control-group">
              <input
                type="checkbox"
                checked={includeNotesInPrint}
                onChange={(e) => setIncludeNotesInPrint(e.target.checked)}
              />
              <span>Include Private Local Notes in Print/Export</span>
            </label>
            <div className="tddp-btn-row">
              <button type="button" className="tddp-btn tddp-btn--primary" onClick={handlePrint}>
                {copy.printButton}
              </button>
              <button
                type="button"
                className="tddp-btn"
                onClick={() =>
                  triggerDownload(
                    'tenant-deposit-dispute-summary.md',
                    exportCaseSummaryMarkdown(printableSummary),
                    'text/markdown;charset=utf-8'
                  )
                }
              >
                {copy.exportMdButton}
              </button>
              <button
                type="button"
                className="tddp-btn"
                onClick={() =>
                  triggerDownload(
                    'tenant-deposit-dispute-ledger.json',
                    exportCaseSummaryJson(printableSummary),
                    'application/json;charset=utf-8'
                  )
                }
              >
                {copy.exportJsonButton}
              </button>
            </div>
          </div>

          <article className="tddp-print-sheet" data-testid="printable-case-summary">
            <h2>{printableSummary.caseTitle}</h2>
            <p className="tddp-alert tddp-alert--guardrail">{printableSummary.disclaimer}</p>
            <p>
              <strong>Jurisdiction:</strong> {printableSummary.jurisdiction.state} /{' '}
              {printableSummary.jurisdiction.district}
            </p>
            <p>
              <strong>Forum Classification:</strong> {printableSummary.classification?.label}
            </p>
            <p>
              <strong>Dispute Pathway:</strong> {printableSummary.pathway}
            </p>
            <p>
              <strong>Primary Rent Authority / Forum:</strong>{' '}
              {printableSummary.rentAuthorityRoute?.primaryAuthority}
            </p>
            <p>
              <strong>Legal Aid Route:</strong> {printableSummary.legalAidRoute?.stateAuthority} (
              {printableSummary.legalAidRoute?.helpline})
            </p>

            <h3>Checklist Progress</h3>
            <ul>
              {printableSummary.checklist.map((c) => (
                <li key={c.id}>
                  [{c.checked ? 'Done' : 'Pending'}] {c.title} ({c.scopeTier} • {c.sourceStatus})
                </li>
              ))}
            </ul>

            <h3>Document Index</h3>
            {printableSummary.documentIndex.length > 0 && <ol>
              {printableSummary.documentIndex.map((item) => <li key={item.id}>
                {item.date || 'Undated'} · {item.category} · {item.title} · {item.status}
              </li>)}
            </ol>}
            <h3>Evidence Ledger ({copy.userEnteredBadge})</h3>
            {printableSummary.evidenceLedger.length === 0 ? (
              <p className="tddp-muted">No evidence records logged yet.</p>
            ) : (
              <ul>
                {printableSummary.evidenceLedger.map((ev) => (
                  <li key={ev.id}>
                    {ev.eventDate || 'Undated'} [{ev.category}] {ev.title} — {ev.status}
                    {ev.referenceCode ? ` (${ev.referenceCode})` : ''}
                    {ev.privateNote ? ` — Note: ${ev.privateNote}` : ''}
                  </li>
                ))}
              </ul>
            )}

            <h3>Chronology, References &amp; Appeal Milestones ({copy.userEnteredBadge})</h3>
            {printableSummary.chronology.length === 0 ? (
              <p className="tddp-muted">No dated chronology events logged yet.</p>
            ) : (
              <ul>
                {printableSummary.chronology.map((entry) => (
                  <li key={entry.id}>
                    {entry.date || 'Undated'} [{entry.kind}] {entry.label}
                    {entry.dueDate ? ` (Due: ${entry.dueDate})` : ''}
                  </li>
                ))}
              </ul>
            )}
          </article>
        </section>

        {/* TAB 6: GLOSSARY & HUMAN REVIEW QUEUE */}
        <section
          id="tddp-panel-glossary_review"
          role="tabpanel"
          aria-labelledby="tddp-tab-glossary_review"
          hidden={activeTab !== 'glossary_review'}
          className="tddp-panel"
        >
          <h2>Plain-Language Tenancy &amp; Deposit Glossary</h2>
          <label className="tddp-field">
            <span>Filter Glossary Terms</span>
            <input
              type="search"
              className="tddp-input"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              placeholder="Search e.g. Rent Authority, Wear and Tear, Leave and Licence..."
            />
          </label>
          <div className="tddp-glossary-grid">
            {filteredGlossary.map((entry) => (
              <article key={entry.term} className="tddp-card">
                <h3>{entry.term}</h3>
                <p>{entry.plainMeaning}</p>
                <p className="tddp-muted">
                  <strong>Caution:</strong> {entry.caution}
                </p>
              </article>
            ))}
          </div>

          <h2>Human Correction &amp; Source-Verification Queue</h2>
          <form className="tddp-form-card" onSubmit={handleSubmitReview}>
            <h3>Submit Rule Correction, Conflict, Stale Link, or Missing State Rule</h3>
            <div className="tddp-two-col">
              <label className="tddp-field">
                <span>Report Type</span>
                <select
                  className="tddp-select"
                  value={revType}
                  onChange={(e) => setRevType(e.target.value)}
                >
                  {Object.values(REVIEW_QUEUE_TYPE).map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="tddp-field">
                <span>Target Rule ID (optional)</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={revTargetRuleId}
                  onChange={(e) => setRevTargetRuleId(e.target.value)}
                  placeholder="e.g. local-ka-bengaluru-stale-link"
                />
              </label>
            </div>
            <label className="tddp-field">
              <span>Summary of Issue or Correction</span>
              <textarea
                rows={2}
                className="tddp-textarea"
                value={revSummary}
                onChange={(e) => setRevSummary(e.target.value)}
              />
            </label>
            <label className="tddp-field">
              <span>Proposed Official Government URL (http/https only)</span>
              <input
                type="url"
                className="tddp-input"
                value={revUrl}
                onChange={(e) => setRevUrl(e.target.value)}
                placeholder="https://www.tenancy.tn.gov.in/"
              />
            </label>
            <button type="submit" className="tddp-btn tddp-btn--primary">
              Submit to Human Review Queue
            </button>
          </form>

          <div className="tddp-card">
            <h3>Reviewer Resolution Controls</h3>
            <div className="tddp-two-col">
              <label className="tddp-field">
                <span>Acting Role</span>
                <select
                  aria-label="Acting Reviewer Role"
                  className="tddp-select"
                  value={reviewerRole}
                  onChange={(e) => setReviewerRole(e.target.value)}
                >
                  <option value="citizen">citizen (read-only)</option>
                  {ALLOWED_REVIEWER_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="tddp-field">
                <span>Mandatory Resolution Rationale</span>
                <input
                  type="text"
                  className="tddp-input"
                  value={resolutionRationale}
                  onChange={(e) => setResolutionRationale(e.target.value)}
                  placeholder="e.g. Confirmed updated official Rent Authority URL and effective date."
                />
              </label>
            </div>
            <label className="tddp-field">
              <span>{copy.reviewerNotesLabel} (for authorized reviewers)</span>
              <input
                type="text"
                aria-label="Reviewer note input"
                className="tddp-input"
                value={reviewerNoteInput}
                onChange={(e) => setReviewerNoteInput(e.target.value)}
                placeholder="e.g. Pending gazette PDF confirmation from state housing department."
              />
            </label>
          </div>

          <div className="tddp-stack" data-testid="review-queue-list">
            {store.reviewQueue.map((item) => (
              <article key={item.id} className="tddp-card">
                <div className="tddp-card-top">
                  <div>
                    <span className="tddp-badge tddp-badge--tier">{item.type}</span>
                    <span className="tddp-badge">{item.status}</span>
                    {item.state && <span className="tddp-badge">{item.state}</span>}
                  </div>
                  <div className="tddp-btn-row">
                    <button
                      type="button"
                      className="tddp-btn tddp-btn--sm"
                      onClick={() => handleAddReviewerNote(item.id)}
                    >
                      Add Reviewer Note
                    </button>
                    {item.status === REVIEW_QUEUE_STATUS.PENDING_REVIEW && (
                      <>
                        <button
                          type="button"
                          className="tddp-btn tddp-btn--sm tddp-btn--primary"
                          onClick={() =>
                            handleResolveReview(item.id, REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED, true)
                          }
                        >
                          Accept &amp; Mark Verified
                        </button>
                        <button
                          type="button"
                          className="tddp-btn tddp-btn--sm"
                          onClick={() =>
                            handleResolveReview(item.id, REVIEW_QUEUE_STATUS.RESOLVED_REJECTED, false)
                          }
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <p>{item.summary}</p>
                {Array.isArray(item.reviewerNotes) && item.reviewerNotes.length > 0 && (
                  <div className="tddp-reviewer-notes">
                    <strong>{copy.reviewerNotesLabel}:</strong>
                    <ul className="tddp-history-list">
                      {item.reviewerNotes.map((rn, idx) => (
                        <li key={`${item.id}-rn-${idx}`}>
                          <strong>{rn.actorRole}</strong> ({rn.at}): {rn.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.resolutionRationale && (
                  <p className="tddp-muted">
                    <strong>Resolution ({item.resolvedByRole}):</strong> {item.resolutionRationale}
                  </p>
                )}
                {Array.isArray(item.auditHistory) && item.auditHistory.length > 0 && (
                  <details className="tddp-details" data-testid={`audit-history-${item.id}`}>
                    <summary>{copy.auditHistoryLabel} ({item.auditHistory.length})</summary>
                    <ul className="tddp-history-list">
                      {item.auditHistory.map((ev, idx) => (
                        <li key={`${item.id}-audit-${idx}`}>
                          <strong>{ev.action}</strong> by {ev.actorRole} ({ev.at}): {ev.rationale}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
