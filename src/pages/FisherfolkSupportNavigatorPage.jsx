import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  EMERGENCY_SEA_SAFETY_NOTICE,
  EVIDENCE_CATEGORIES,
  EVIDENCE_STATUS,
  FISHERFOLK_GLOSSARY,
  FISHERFOLK_PATHWAYS,
  FISHERFOLK_TRANSLATIONS,
  INDIAN_STATES_AND_UTS,
  MILESTONE_TYPES,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  SOURCE_GUIDANCE_TYPE,
  SUPPORTED_FISHERFOLK_LANGUAGES,
  TRIAGE_QUESTIONS,
  USER_ENTRY_LABEL,
  USER_JOURNEY_STEPS,
  VESSEL_CRAFT_TYPES,
} from '../data/fisherfolkSupportNavigatorData.js';
import {
  ALLOWED_REVIEWER_ROLES,
  DEFAULT_REFERENCE_DATE,
  buildLayeredFisherfolkPlan,
  buildPrintableCaseSummary,
  detectDuplicateEvidenceItem,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  fisherfolkSupportNavigatorStore,
  getChecklistProgress,
} from '../services/fisherfolkSupportNavigatorService.js';
import {
  clearFisherfolkWorkspaceState,
  getFisherfolkStorageConsent,
  loadFisherfolkWorkspaceDraftStatus,
  saveFisherfolkWorkspaceState,
  setFisherfolkStorageConsent,
} from '../services/fisherfolkSupportNavigatorStorage.js';
import { LanguageContext } from '../context/LanguageContext.jsx';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import './FisherfolkSupportNavigatorPage.css';

const TAB_IDS = [
  'journey',
  'routes_rules',
  'evidence_checklist',
  'chronology',
  'summary',
  'glossary_review',
];

const SUGGESTED_HARBOUR_DISTRICTS = [
  'Chennai',
  'Ernakulam',
  'North Goa',
  'Puri',
  'Mumbai Suburban',
  'Ratnagiri',
  'Dakshina Kannada',
  'Visakhapatnam',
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
      return 'fsnp-badge fsnp-badge--verified';
    case 'CONFLICTING':
    case 'INCOMPLETE':
    case 'UNVERIFIED':
      return 'fsnp-badge fsnp-badge--conflicting';
    case 'UNAVAILABLE':
      return 'fsnp-badge fsnp-badge--unavailable';
    case 'STALE':
    default:
      return 'fsnp-badge fsnp-badge--stale';
  }
}

function ConsentNoticeCard({ copy, consentGranted, onToggle }) {
  return (
    <div className="fsnp-card fsnp-consent-box">
      <strong>Local Private Storage Consent:</strong>
      <p>{copy.consentPrompt}</p>
      {consentGranted ? (
        <button
          type="button"
          className="fsnp-btn fsnp-btn--danger"
          onClick={() => onToggle(false)}
        >
          {copy.revokeConsent}
        </button>
      ) : (
        <button
          type="button"
          className="fsnp-btn fsnp-btn--primary"
          onClick={() => onToggle(true)}
        >
          {copy.grantConsent}
        </button>
      )}
    </div>
  );
}

function renderRuleCard(rule, plainLanguage, onFlagRule, copy = FISHERFOLK_TRANSLATIONS.en) {
  const { evaluation } = rule;
  const showWarning = evaluation.humanVerificationRequired;
  const isGeneralGuidance = rule.guidanceType === SOURCE_GUIDANCE_TYPE.GENERAL_GUIDANCE;

  return (
    <article
      key={rule.id}
      className={`fsnp-card ${showWarning ? 'fsnp-card--warn' : ''}`}
      data-testid={`rule-card-${rule.id}`}
    >
      <div className="fsnp-card-top">
        <div className="fsnp-badges-row">
          <span className="fsnp-badge fsnp-badge--tier">{rule.scopeTier}</span>
          {rule.jurisdictionLayerLabel && (
            <span className="fsnp-badge fsnp-badge--layer">{rule.jurisdictionLayerLabel}</span>
          )}
          {rule.harbourOrLocalBody && (
            <span className="fsnp-badge fsnp-badge--layer">
              Harbour / Local: {rule.harbourOrLocalBody}
            </span>
          )}
          <span className={badgeClassForStatus(evaluation.authoritativeStatus)}>
            {evaluation.authoritativeStatus}
          </span>
          <span className="fsnp-badge">
            {isGeneralGuidance ? copy.generalGuidanceBadge : copy.officialSourceBadge}
          </span>
          {evaluation.sourceExpiryWarning !== 'NONE' && (
            <span className="fsnp-badge fsnp-badge--expiry">
              {evaluation.sourceExpiryWarning}
            </span>
          )}
        </div>
        <button
          type="button"
          className="fsnp-btn fsnp-btn--sm"
          onClick={() => onFlagRule(rule)}
        >
          Flag for Human Review
        </button>
      </div>

      <h3>{rule.title}</h3>
      <p>{plainLanguage ? rule.plainSummary : rule.ruleSummary}</p>

      <dl className="fsnp-meta-grid">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{rule.authority?.name || 'UNKNOWN'}</dd>
        </div>
        <div>
          <dt>Office / Appellate Route</dt>
          <dd>
            {evaluation.canExposeMetrics
              ? rule.authority?.officeRole || 'UNKNOWN'
              : 'Confirm with the State Fisheries office'}
          </dd>
        </div>
        <div>
          <dt>Source Version &amp; Publication</dt>
          <dd>
            v{rule.version || '1.0'} ({rule.publicationDate || 'Not recorded'})
          </dd>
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
              <span className="fsnp-unavailable">
                Link unavailable or stale ({rule.officialSource?.linkHealth || 'UNKNOWN'})
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Closure Scope &amp; Eligibility</dt>
          <dd>
            {evaluation.canExposeMetrics ? (
              <>
                {rule.displayedClosureWindowInfo} — {rule.displayedEligibilityCriteria}
              </>
            ) : (
              <span className="fsnp-unavailable">
                UNAVAILABLE — human verification of dated official source required
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Deadline, Fee &amp; Benefit Amount</dt>
          <dd>
            {evaluation.canExposeMetrics ? (
              <>
                {rule.displayedDeadlineInfo} | {rule.displayedFeeInfo} |{' '}
                {rule.displayedBenefitAmountInfo}
              </>
            ) : (
              <span className="fsnp-unavailable">
                UNAVAILABLE — human verification of dated official source required
              </span>
            )}
          </dd>
        </div>
      </dl>

      {evaluation.warningReasons.length > 0 && (
        <p className="fsnp-muted">
          <strong>Verification Flags:</strong> {evaluation.warningReasons.join(' • ')}
        </p>
      )}

      {Array.isArray(rule.amendmentHistory) && rule.amendmentHistory.length > 0 && (
        <details className="fsnp-details">
          <summary>
            {copy.amendmentHistoryLabel} ({rule.amendmentHistory.length})
          </summary>
          <ul className="fsnp-history-list">
            {rule.amendmentHistory.map((rev, idx) => (
              <li key={`${rule.id}-rev-${idx}`}>
                <strong>v{rev.version}</strong> ({rev.date || 'undated'}): {rev.summary}
                {rev.sourceCitation ? ` — ${rev.sourceCitation}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export default function FisherfolkSupportNavigatorPage({
  store = fisherfolkSupportNavigatorStore,
  storage = browserStorage(),
  initialState = 'Tamil Nadu',
  initialDistrict = 'Chennai',
  initialPathway = 'SEASONAL_CLOSURE_NOTICE',
  initialVesselCraftType = 'MOTORISED_OUTBOARD',
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialOnline = typeof navigator !== 'undefined' ? navigator.onLine : true,
  initialLoading = false,
  initialError = '',
  onRetry = null,
}) {
  const langCtx = useContext(LanguageContext);
  const authCtx = useOptionalAuth();
  const actorId = authCtx?.user?.id || 'guest';

  const [localLang, setLocalLang] = useState(
    () =>
      SUPPORTED_FISHERFOLK_LANGUAGES.find((l) => l.code === langCtx?.language)?.code || 'en'
  );
  const activeLang = FISHERFOLK_TRANSLATIONS[localLang] ? localLang : 'en';
  const copy = FISHERFOLK_TRANSLATIONS[activeLang];

  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [isOnline] = useState(Boolean(initialOnline));
  const [isLoading, setIsLoading] = useState(Boolean(initialLoading));
  const [activeTab, setActiveTab] = useState('journey');

  const [selectedState, setSelectedState] = useState(initialState);
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [selectedPathway, setSelectedPathway] = useState(initialPathway);
  const [vesselCraftType, setVesselCraftType] = useState(initialVesselCraftType);
  const [includeSuperseded, setIncludeSuperseded] = useState(false);

  const [triageAnswers, setTriageAnswers] = useState({
    isImmediateSeaDangerOrInjury: false,
    fishesBeyondTerritorialWaters: false,
    hasClosureNoticeOnly: true,
    involvesAccidentOrVesselLoss: false,
  });

  const [initialDraftStatus] = useState(() =>
    loadFisherfolkWorkspaceDraftStatus({ storage, actorId })
  );
  const [consentGranted, setConsentGranted] = useState(() =>
    getFisherfolkStorageConsent(storage, actorId)
  );
  const [draftRecovered, setDraftRecovered] = useState(() =>
    Boolean(initialDraftStatus.recovered)
  );
  const [draftCorrupted, setDraftCorrupted] = useState(() =>
    Boolean(initialDraftStatus.corrupted)
  );

  const [, setWorkspaceTick] = useState(0);
  const bumpWorkspace = useCallback(() => setWorkspaceTick((n) => n + 1), []);

  useState(() => {
    if (initialDraftStatus.workspaceState) {
      try {
        store.hydrateWorkspace(initialDraftStatus.workspaceState);
      } catch {
        // Ignore invalid persisted payload safely
      }
    }
  });

  const [pageError, setPageError] = useState(initialError);
  const [statusMessage, setStatusMessage] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState('');

  // Evidence Ledger form state (metadata-only, zero file uploads, zero PII)
  const [evCategory, setEvCategory] = useState('CLOSURE_NOTICE_COPY');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evStatus, setEvStatus] = useState(EVIDENCE_STATUS.COLLECTED);
  const [evRefCode, setEvRefCode] = useState('');
  const [evPrivateNote, setEvPrivateNote] = useState('');

  // Application Ref form state
  const [appRefNumber, setAppRefNumber] = useState('');
  const [appAuthority, setAppAuthority] = useState('');
  const [appFiledDate, setAppFiledDate] = useState('');
  const [appStatus, setAppStatus] = useState('Submitted / Pending Fisheries Review');

  // Milestone form state
  const [msType, setMsType] = useState('CLOSURE_NOTICE_RECORDED');
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [msDueDate, setMsDueDate] = useState('');
  const [msSummary, setMsSummary] = useState('');

  // Private note form state
  const [privateNoteText, setPrivateNoteText] = useState('');

  // Printable summary options
  const [caseTitle, setCaseTitle] = useState(
    'Fisherfolk Closure Relief & Marine Support Case Summary'
  );
  const [includeNotesInPrint, setIncludeNotesInPrint] = useState(false);

  // Glossary & Human Review Queue state
  const [glossarySearch, setGlossarySearch] = useState('');
  const [revType, setRevType] = useState(REVIEW_QUEUE_TYPE.CORRECTION);
  const [revTargetRuleId, setRevTargetRuleId] = useState('');
  const [revSummary, setRevSummary] = useState('');
  const [revUrl, setRevUrl] = useState('');
  const [reviewerRole, setReviewerRole] = useState('reviewer');
  const [resolutionRationale, setResolutionRationale] = useState('');
  const [reviewerNoteInput, setReviewerNoteInput] = useState('');

  const tabRefs = useRef([]);

  const fisherfolkPlan = useMemo(
    () =>
      buildLayeredFisherfolkPlan({
        state: selectedState,
        district: selectedDistrict,
        pathway: selectedPathway,
        vesselCraftType,
        triageInput: triageAnswers,
        referenceDate: initialReferenceDate,
        includeSuperseded,
        rules: store.rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store.rules updates alongside workspace ticks
    [
      selectedState,
      selectedDistrict,
      selectedPathway,
      vesselCraftType,
      triageAnswers,
      initialReferenceDate,
      includeSuperseded,
      store,
      store.rules,
    ]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableCaseSummary({
        plan: fisherfolkPlan,
        trackerState: store.exportWorkspaceState(),
        caseTitle,
        plainLanguage,
        includePrivateNotes: includeNotesInPrint,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store exports workspace state on render
    [fisherfolkPlan, store, store.evidenceLedger, store.applicationRefs, store.milestones, store.privateNotes, store.checklistProgress, caseTitle, plainLanguage, includeNotesInPrint]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossarySearch.trim().toLowerCase();
    if (!q) return FISHERFOLK_GLOSSARY;
    return FISHERFOLK_GLOSSARY.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.plainMeaning.toLowerCase().includes(q) ||
        g.caution.toLowerCase().includes(q)
    );
  }, [glossarySearch]);

  const persistIfConsented = useCallback(() => {
    if (!consentGranted) return;
    const res = saveFisherfolkWorkspaceState(store.exportWorkspaceState(), { storage, actorId });
    if (!res.saved && res.reason && !res.reason.includes('consent_required')) {
      setPageError(`Local save blocked: ${res.reason}`);
    }
  }, [consentGranted, store, storage, actorId]);

  const handleConsentToggle = (nextGranted) => {
    setPageError('');
    if (!nextGranted) {
      clearFisherfolkWorkspaceState({ storage, actorId });
      store.resetUserWorkspace();
      setConsentGranted(false);
      setDraftRecovered(false);
      bumpWorkspace();
      setStatusMessage('Local storage consent withdrawn and private device data purged.');
      return;
    }
    const res = setFisherfolkStorageConsent(true, storage, actorId);
    setConsentGranted(res.consentGranted);
    if (res.consentGranted) {
      saveFisherfolkWorkspaceState(store.exportWorkspaceState(), { storage, actorId });
      setStatusMessage('Local private storage enabled on this device.');
    }
  };

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_IDS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveTab(TAB_IDS[nextIdx]);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleTriageToggle = (key) => {
    setTriageAnswers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleChecklist = (itemId, checked) => {
    store.toggleChecklistItem(itemId, checked);
    persistIfConsented();
    bumpWorkspace();
  };

  const handleAddEvidence = (e) => {
    e.preventDefault();
    setPageError('');
    setDuplicateWarning('');
    const dup = detectDuplicateEvidenceItem(
      {
        category: evCategory,
        title: evTitle,
        eventDate: evDate,
        referenceCode: evRefCode,
      },
      store.evidenceLedger
    );
    if (dup) {
      setDuplicateWarning(
        `Possible duplicate entry of "${dup.title}" (${dup.eventDate || 'undated'}). Saved separately; review if redundant.`
      );
    }
    try {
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
      setStatusMessage('Evidence record added to your private ledger.');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleUpdateEvidenceStatus = (id, status) => {
    try {
      store.updateEvidenceStatus(id, status);
      persistIfConsented();
      bumpWorkspace();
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
      setStatusMessage('Application reference logged locally.');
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
      setStatusMessage('Notice/response/appeal milestone added to chronology.');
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
    const nextDraft = loadFisherfolkWorkspaceDraftStatus({ storage, actorId });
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
    fisherfolkPlan.documentChecklist,
    workspaceState.checklistProgress
  );

  if (isLoading) {
    return (
      <main className={`fsnp-page ${lowBandwidth ? 'fsnp-low-bandwidth' : ''}`} lang={activeLang}>
        <div
          className="fsnp-container fsnp-loading-card"
          role="status"
          aria-busy="true"
          data-testid="fsnp-loading-state"
        >
          <p>{copy.loadingMessage}</p>
          <div className="fsnp-skeleton-bar" aria-hidden="true" />
          <div className="fsnp-skeleton-bar fsnp-skeleton-bar--short" aria-hidden="true" />
        </div>
      </main>
    );
  }

  return (
    <main className={`fsnp-page ${lowBandwidth ? 'fsnp-low-bandwidth' : ''}`} lang={activeLang}>
      <div className="fsnp-container">
        <header className="fsnp-header">
          <span className="fsnp-eyebrow">Coastal Livelihood &amp; Marine Support • #3806</span>
          <h1>{copy.title}</h1>
          <p className="fsnp-subtitle">{copy.subtitle}</p>

          <div className="fsnp-toolbar" role="region" aria-label="Interface preferences">
            <label className="fsnp-control-group">
              <span>Language:</span>
              <select
                aria-label="Language"
                className="fsnp-select"
                value={activeLang}
                onChange={(e) => setLocalLang(e.target.value)}
              >
                {SUPPORTED_FISHERFOLK_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeLabel} ({l.label})
                  </option>
                ))}
              </select>
            </label>

            <label className="fsnp-control-group">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{copy.plainToggle}</span>
            </label>

            <label className="fsnp-control-group">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{copy.lowBandwidthToggle}</span>
            </label>

            <span className={`fsnp-net-badge ${isOnline ? 'fsnp-net-online' : 'fsnp-net-offline'}`}>
              {isOnline ? copy.onlineBadge : copy.offlineBadge}
            </span>
          </div>
        </header>

        <div className="fsnp-alert fsnp-alert--emergency" role="note">
          <strong>Sea &amp; Medical Emergency:</strong> {EMERGENCY_SEA_SAFETY_NOTICE}
        </div>

        <div className="fsnp-alert fsnp-alert--guardrail" role="note">
          <strong>Informational Guidance Only:</strong> {AUTHORITATIVE_GUARDRAIL_NOTICE}
        </div>

        <div className="fsnp-alert fsnp-alert--privacy" role="note">
          <strong>Privacy Guardrail:</strong> {PRIVACY_GUARDRAIL_NOTICE}
        </div>

        {draftRecovered && (
          <div
            className="fsnp-alert fsnp-alert--info"
            role="status"
            data-testid="draft-recovery-banner"
          >
            <strong>Draft Recovered:</strong> {copy.draftRecovered}
          </div>
        )}

        {draftCorrupted && (
          <div
            className="fsnp-alert fsnp-alert--warning"
            role="alert"
            data-testid="draft-corrupted-banner"
          >
            <span>
              <strong>Draft Recovery Issue:</strong> {copy.draftCorrupted}
            </span>
            <div className="fsnp-btn-row">
              <button type="button" className="fsnp-btn fsnp-btn--sm" onClick={handleRetry}>
                {copy.retryButton}
              </button>
              <button
                type="button"
                className="fsnp-btn fsnp-btn--sm fsnp-btn--danger"
                onClick={() => {
                  clearFisherfolkWorkspaceState({ storage, actorId });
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
          <div className="fsnp-alert fsnp-alert--error" role="alert">
            <span>
              <strong>Action Blocked / Error:</strong> {pageError}
            </span>
            <div className="fsnp-btn-row">
              <button type="button" className="fsnp-btn fsnp-btn--sm" onClick={handleRetry}>
                {copy.retryButton}
              </button>
              <button
                type="button"
                className="fsnp-btn fsnp-btn--sm"
                onClick={() => setPageError('')}
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="sr-only" aria-live="polite" data-testid="fsnp-live-region">
          {statusMessage}
        </div>

        <section
          className="fsnp-scope-bar"
          aria-label="Coastal state, district, vessel craft, and pathway selection"
        >
          <label className="fsnp-field">
            <span>Coastal State / UT</span>
            <select
              aria-label="State or Union Territory"
              className="fsnp-select"
              value={selectedState}
              onChange={(e) => {
                setSelectedState(e.target.value);
                setSelectedDistrict('');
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

          <label className="fsnp-field">
            <span>District / Harbour (Optional)</span>
            <input
              type="text"
              aria-label="District"
              list="fsnp-district-suggestions"
              className="fsnp-input"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              placeholder="e.g. Chennai, Ernakulam, Puri, Ratnagiri"
            />
            <datalist id="fsnp-district-suggestions">
              {SUGGESTED_HARBOUR_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>

          <label className="fsnp-field">
            <span>Vessel / Craft Category</span>
            <select
              aria-label="Vessel or Craft Type"
              className="fsnp-select"
              value={vesselCraftType}
              onChange={(e) => setVesselCraftType(e.target.value)}
            >
              {Object.values(VESSEL_CRAFT_TYPES).map((craft) => (
                <option key={craft.id} value={craft.id}>
                  {plainLanguage ? craft.plainLabel : craft.label}
                </option>
              ))}
            </select>
          </label>

          <label className="fsnp-field">
            <span>Support Pathway</span>
            <select
              aria-label="Support Pathway"
              className="fsnp-select"
              value={selectedPathway}
              onChange={(e) => setSelectedPathway(e.target.value)}
            >
              {Object.values(FISHERFOLK_PATHWAYS).map((p) => (
                <option key={p.id} value={p.id}>
                  {plainLanguage ? p.plainLabel : p.label}
                </option>
              ))}
            </select>
          </label>
        </section>

        <div className="fsnp-tablist" role="tablist" aria-label="Fisherfolk Support Sections">
          {TAB_IDS.map((tabId, idx) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`fsnp-tab-${tabId}`}
              role="tab"
              type="button"
              aria-selected={activeTab === tabId}
              aria-controls={`fsnp-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className={`fsnp-tab ${activeTab === tabId ? 'fsnp-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>

        {/* TAB 1: PATHWAY TRIAGE & USER JOURNEY */}
        <section
          id="fsnp-panel-journey"
          role="tabpanel"
          aria-labelledby="fsnp-tab-journey"
          hidden={activeTab !== 'journey'}
          className="fsnp-panel"
        >
          <h2>Triage Your Fisherfolk &amp; Maritime Support Pathway</h2>
          <p>
            Answer these non-identifying prompts to separate emergency sea rescue, State territorial
            closures vs Central EEZ closures, registration renewals, and post-incident relief
            enquiries.
          </p>

          <div className="fsnp-triage-grid">
            {TRIAGE_QUESTIONS.map((q) => (
              <label key={q.id} className="fsnp-triage-item">
                <input
                  type="checkbox"
                  checked={Boolean(triageAnswers[q.id])}
                  onChange={() => handleTriageToggle(q.id)}
                />
                <div>
                  <strong>{q.question}</strong>
                  <span className="fsnp-muted">{q.yesHint}</span>
                </div>
              </label>
            ))}
          </div>

          <div
            className={`fsnp-card ${
              fisherfolkPlan.classification.urgentEmergencyAlert
                ? 'fsnp-card--emergency'
                : 'fsnp-card--highlight'
            }`}
            data-testid="case-classification-result"
          >
            <span className="fsnp-badge fsnp-badge--tier">Pathway Classification</span>
            <h3>
              {plainLanguage
                ? fisherfolkPlan.classification.plainLabel
                : fisherfolkPlan.classification.label}
            </h3>
            <p>{fisherfolkPlan.classification.guidanceNote}</p>
            <p>
              <strong>Responsible Forum / Emergency Channel (Informational):</strong>{' '}
              {fisherfolkPlan.classification.competentForum}
            </p>
          </div>

          <h2>Step-by-Step User Journey</h2>
          <ol className="fsnp-journey-list">
            {USER_JOURNEY_STEPS.map((step) => (
              <li key={step.stepNumber} className="fsnp-journey-step">
                <div className="fsnp-card-top">
                  <strong>
                    Step {step.stepNumber}: {step.title}
                  </strong>
                  {step.targetTab && step.targetTab !== 'journey' && (
                    <button
                      type="button"
                      className="fsnp-btn fsnp-btn--sm"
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

        {/* TAB 2: CENTRAL / STATE / LOCAL RULES & AUTHORITY ROUTES */}
        <section
          id="fsnp-panel-routes_rules"
          role="tabpanel"
          aria-labelledby="fsnp-tab-routes_rules"
          hidden={activeTab !== 'routes_rules'}
          className="fsnp-panel"
        >
          {fisherfolkPlan.warnings.humanVerificationRequired && (
            <div
              className="fsnp-alert fsnp-alert--warning"
              role="alert"
              data-testid="human-verification-banner"
            >
              <strong>Human Verification Required:</strong> {copy.humanVerificationBanner}
            </div>
          )}

          {fisherfolkPlan.warnings.missingDataFlags.map((flag) => (
            <div key={flag.code} className="fsnp-alert fsnp-alert--warning" role="status">
              <strong>{flag.code}:</strong> {flag.message}
            </div>
          ))}

          {fisherfolkPlan.warnings.changedRuleAlerts.length > 0 && (
            <div className="fsnp-alert fsnp-alert--info" role="status">
              <strong>Changed / Superseded Rule Notice:</strong>{' '}
              {fisherfolkPlan.warnings.changedRuleAlerts.map((r) => (
                <span key={r.id}>
                  {r.title}
                  {r.evaluation.supersededByRule
                    ? ` (superseded by ${r.evaluation.supersededByRule.title})`
                    : ''}
                  .{' '}
                </span>
              ))}
              <label className="fsnp-inline-check">
                <input
                  type="checkbox"
                  checked={includeSuperseded}
                  onChange={(e) => setIncludeSuperseded(e.target.checked)}
                />
                Show superseded rules
              </label>
            </div>
          )}

          {fisherfolkPlan.warnings.unavailableAlerts?.length > 0 && (
            <div className="fsnp-alert fsnp-alert--warning" role="status">
              <strong>Unavailable Official Source / PDF:</strong> One or more source links or
              order PDFs are unreachable or unavailable. Unverified closure dates, deadlines, fees,
              and relief amounts are hidden pending human review.
            </div>
          )}

          <div className="fsnp-two-col">
            <div className="fsnp-card" data-testid="authority-route-card">
              <span className="fsnp-badge fsnp-badge--tier">
                {fisherfolkPlan.authorityRoute.routingStatus}
              </span>
              <h2>Official Fisheries Authority Route ({fisherfolkPlan.state || 'Unselected'})</h2>
              <dl className="fsnp-meta-grid">
                <div>
                  <dt>Primary Fisheries Desk</dt>
                  <dd>{fisherfolkPlan.authorityRoute.primaryAuthority}</dd>
                </div>
                <div>
                  <dt>Official State Portal</dt>
                  <dd>
                    {fisherfolkPlan.authorityRoute.portalUrl ? (
                      <a
                        href={fisherfolkPlan.authorityRoute.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {fisherfolkPlan.authorityRoute.portalName}
                      </a>
                    ) : (
                      <span>{fisherfolkPlan.authorityRoute.portalName}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Closure &amp; Eligibility Guidance</dt>
                  <dd>
                    {fisherfolkPlan.authorityRoute.closureGuidance} —{' '}
                    {fisherfolkPlan.authorityRoute.eligibilityGuidance}
                  </dd>
                </div>
                <div>
                  <dt>Deadlines, Fees &amp; Benefit Scope</dt>
                  <dd>
                    {fisherfolkPlan.authorityRoute.deadlineGuidance} |{' '}
                    {fisherfolkPlan.authorityRoute.feeGuidance} |{' '}
                    {fisherfolkPlan.authorityRoute.benefitAmountGuidance}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="fsnp-card" data-testid="emergency-weather-card">
              <span className="fsnp-badge fsnp-badge--tier">MARITIME_SAFETY_AND_WEATHER</span>
              <h2>Maritime Search &amp; Rescue and Official Weather Portals</h2>
              <dl className="fsnp-meta-grid">
                <div>
                  <dt>Maritime Rescue &amp; National Emergency</dt>
                  <dd>{fisherfolkPlan.emergencyAndWeatherRoute.maritimeSarHelpline}</dd>
                </div>
                <div>
                  <dt>State Control Room Reference</dt>
                  <dd>{fisherfolkPlan.emergencyAndWeatherRoute.stateControlRoom}</dd>
                </div>
                <div>
                  <dt>Live Ocean &amp; Cyclone Advisories</dt>
                  <dd>
                    {fisherfolkPlan.emergencyAndWeatherRoute.weatherPortals.map((wp, idx) => (
                      <span key={wp.url}>
                        {idx > 0 ? ' · ' : ''}
                        <a href={wp.url} target="_blank" rel="noopener noreferrer">
                          {wp.label}
                        </a>
                      </span>
                    ))}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="fsnp-card" data-testid="jurisdiction-breakdown">
            <strong>Jurisdiction Layers Loaded:</strong>{' '}
            <span className="fsnp-badge fsnp-badge--layer">
              National: {fisherfolkPlan.jurisdictionBreakdown?.national?.length || 0}
            </span>
            <span className="fsnp-badge fsnp-badge--layer">
              State: {fisherfolkPlan.jurisdictionBreakdown?.state?.length || 0}
            </span>
            <span className="fsnp-badge fsnp-badge--layer">
              District: {fisherfolkPlan.jurisdictionBreakdown?.district?.length || 0}
            </span>
            <span className="fsnp-badge fsnp-badge--layer">
              Harbour / Local Body: {fisherfolkPlan.jurisdictionBreakdown?.municipal?.length || 0}
            </span>
            <span className="fsnp-badge fsnp-badge--layer">
              Agency-specific: {fisherfolkPlan.jurisdictionBreakdown?.agency?.length || 0}
            </span>
          </div>

          <h2>Central Rules (EEZ &gt;12 NM, PMMSY Baseline &amp; Maritime SAR / Weather)</h2>
          <div className="fsnp-stack" data-testid="central-rules-list">
            {fisherfolkPlan.layeredRules.centralRules.map((rule) =>
              renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
            )}
          </div>

          <h2>State Rules ({selectedState || 'None selected'} — Territorial Waters &amp; Schemes)</h2>
          <div className="fsnp-stack" data-testid="state-rules-list">
            {fisherfolkPlan.layeredRules.stateRules.length === 0 ? (
              <p className="fsnp-empty">
                UNKNOWN: No verified state fisheries closure, registration, or relief rule fixture
                is loaded for {selectedState || 'this state'}. Use the Human Review Queue to
                submit a dated official state circular or portal URL.
              </p>
            ) : (
              fisherfolkPlan.layeredRules.stateRules.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>

          <h2>Local Procedures ({selectedDistrict || 'District / Harbour level'})</h2>
          <div className="fsnp-stack" data-testid="local-rules-list">
            {fisherfolkPlan.layeredRules.localProcedures.length === 0 ? (
              <p className="fsnp-empty">
                No verified district fisheries office or harbour procedure fixture matched. Confirm
                local inspection/submission hours directly with your District Fisheries Officer.
              </p>
            ) : (
              fisherfolkPlan.layeredRules.localProcedures.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>
        </section>

        {/* TAB 3: DOCUMENT CHECKLIST & PRIVATE EVIDENCE LEDGER */}
        <section
          id="fsnp-panel-evidence_checklist"
          role="tabpanel"
          aria-labelledby="fsnp-tab-evidence_checklist"
          hidden={activeTab !== 'evidence_checklist'}
          className="fsnp-panel"
        >
          <ConsentNoticeCard
            copy={copy}
            consentGranted={consentGranted}
            onToggle={handleConsentToggle}
          />

          <h2>Document Checklist — {fisherfolkPlan.pathwayLabel}</h2>
          <p>
            Check off preparation records before visiting the District Fisheries Office or
            harbour desk. Never upload document scans or enter Aadhaar, PAN, OTPs, vessel
            registration numbers, exact GPS coordinates, or bank account numbers.
          </p>

          <div className="fsnp-card" data-testid="checklist-progress">
            <div className="fsnp-card-top">
              <strong>{copy.progressLabel}</strong>
              <span>
                {checklistProgress.completed}/{checklistProgress.total} (
                {checklistProgress.percentComplete}%) · {copy.requiredLabel}:{' '}
                {checklistProgress.requiredCompleted}/{checklistProgress.requiredTotal} ·{' '}
                {copy.optionalLabel}: {checklistProgress.optionalCompleted}/
                {checklistProgress.optionalTotal}
              </span>
            </div>
            <div
              className="fsnp-progress-track"
              role="progressbar"
              aria-label={copy.progressLabel}
              aria-valuenow={checklistProgress.percentComplete}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="fsnp-progress-fill"
                style={{ width: `${checklistProgress.percentComplete}%` }}
              />
            </div>
          </div>

          <ul className="fsnp-checklist">
            {fisherfolkPlan.documentChecklist.map((item) => {
              const checked = Boolean(workspaceState.checklistProgress[item.id]);
              return (
                <li key={item.id} className="fsnp-checklist-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
                    />
                    <div>
                      <strong>{item.title}</strong>
                      <div className="fsnp-badges-row">
                        <span className="fsnp-badge fsnp-badge--tier">{item.scopeTier}</span>
                        <span className="fsnp-badge">
                          {item.required ? copy.requiredLabel : copy.optionalLabel}
                        </span>
                        <span className="fsnp-badge">Source: {item.sourceStatus}</span>
                      </div>
                      <p className="fsnp-muted">{item.plainNote}</p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>

          <h2>Private Evidence Ledger (Metadata-Only, Local Device)</h2>
          {duplicateWarning && (
            <div
              className="fsnp-alert fsnp-alert--warning"
              role="alert"
              data-testid="duplicate-evidence-warning"
            >
              <strong>Duplicate Check:</strong> {duplicateWarning}
            </div>
          )}
          <form className="fsnp-form-card" onSubmit={handleAddEvidence}>
            <div className="fsnp-two-col">
              <label className="fsnp-field">
                <span>Evidence Category</span>
                <select
                  aria-label="Evidence Category"
                  className="fsnp-select"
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

              <label className="fsnp-field">
                <span>Possession Status</span>
                <select
                  aria-label="Evidence Status"
                  className="fsnp-select"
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

            <div className="fsnp-two-col">
              <label className="fsnp-field">
                <span>Evidence Title / Description</span>
                <input
                  type="text"
                  aria-label="Evidence Title"
                  className="fsnp-input"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="e.g. Seasonal closure order reference / damage survey log"
                />
              </label>

              <label className="fsnp-field">
                <span>Record / Event Date</span>
                <input
                  type="date"
                  aria-label="Evidence Event Date"
                  className="fsnp-input"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                />
              </label>
            </div>

            <label className="fsnp-field">
              <span>Non-PII Reference / File Label (optional; no vessel ID/Aadhaar/bank)</span>
              <input
                type="text"
                aria-label="Evidence Reference Label"
                className="fsnp-input"
                value={evRefCode}
                onChange={(e) => setEvRefCode(e.target.value)}
                placeholder="e.g. GO-2026-06 / Harbour-Receipt-Folder"
              />
            </label>

            <label className="fsnp-field">
              <span>Private Device-Only Note (optional; never enter OTPs, phones, or GPS)</span>
              <textarea
                rows={2}
                aria-label="Evidence Private Note"
                className="fsnp-textarea"
                value={evPrivateNote}
                onChange={(e) => setEvPrivateNote(e.target.value)}
                placeholder="e.g. Society stamp verified by secretary at landing centre."
              />
            </label>

            <button type="submit" className="fsnp-btn fsnp-btn--primary">
              Add to Evidence Ledger
            </button>
          </form>

          <div className="fsnp-card" data-testid="evidence-ledger-list">
            <h3>Logged Evidence Entries ({workspaceState.evidenceLedger.length})</h3>
            {workspaceState.evidenceLedger.length === 0 ? (
              <p className="fsnp-muted">No private evidence entries logged yet.</p>
            ) : (
              <ul className="fsnp-checklist">
                {workspaceState.evidenceLedger.map((ev) => (
                  <li key={ev.id} className="fsnp-card">
                    <div className="fsnp-card-top">
                      <div>
                        <span className="fsnp-badge fsnp-badge--user">
                          {copy.userEnteredBadge}
                        </span>
                        <span className="fsnp-badge fsnp-badge--tier">{ev.visibility}</span>
                        <span className="fsnp-badge">{ev.category}</span>
                        <span className="fsnp-badge">{ev.status}</span>
                      </div>
                      <select
                        aria-label={`Update status for ${ev.title}`}
                        className="fsnp-select"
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
                    <p className="fsnp-muted">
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

        {/* TAB 4: APPLICATION REFERENCES, NOTICES, RESPONSES & APPEAL MILESTONES */}
        <section
          id="fsnp-panel-chronology"
          role="tabpanel"
          aria-labelledby="fsnp-tab-chronology"
          hidden={activeTab !== 'chronology'}
          className="fsnp-panel"
        >
          <ConsentNoticeCard
            copy={copy}
            consentGranted={consentGranted}
            onToggle={handleConsentToggle}
          />

          <div className="fsnp-card" data-testid="timeline-guidance-card">
            <h2>Notice, Relief &amp; Appeal Procedure Guidance ({fisherfolkPlan.state})</h2>
            <p>
              <strong>Deadline Guidance:</strong> {fisherfolkPlan.timelineAndNotices.deadlineGuidance}
            </p>
            <p>
              <strong>Fee Guidance:</strong> {fisherfolkPlan.timelineAndNotices.feeGuidance}
            </p>
            <p>
              <strong>Appellate Forum:</strong> {fisherfolkPlan.timelineAndNotices.appealForum}
            </p>
            <ol>
              {fisherfolkPlan.timelineAndNotices.noticesSequence.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <div className="fsnp-two-col">
            <form className="fsnp-form-card" onSubmit={handleAddAppRef}>
              <h3>Log Application / Relief / Claim Reference</h3>
              <label className="fsnp-field">
                <span>Acknowledgement / Reference ID (non-PII)</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={appRefNumber}
                  onChange={(e) => setAppRefNumber(e.target.value)}
                  placeholder="e.g. TN-FISH-2026-0412"
                />
              </label>
              <label className="fsnp-field">
                <span>Fisheries Office / Authority Desk</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={appAuthority}
                  onChange={(e) => setAppAuthority(e.target.value)}
                  placeholder="e.g. Assistant Director of Fisheries, Chennai"
                />
              </label>
              <label className="fsnp-field">
                <span>Submission Date</span>
                <input
                  type="date"
                  className="fsnp-input"
                  value={appFiledDate}
                  onChange={(e) => setAppFiledDate(e.target.value)}
                />
              </label>
              <label className="fsnp-field">
                <span>Status Reported (User-Entered)</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value)}
                />
              </label>
              <button type="submit" className="fsnp-btn fsnp-btn--primary">
                Add Reference
              </button>
            </form>

            <form className="fsnp-form-card" onSubmit={handleAddMilestone}>
              <h3>Log Closure Notice, Inspection, Response or Appeal Milestone</h3>
              <label className="fsnp-field">
                <span>Milestone Type</span>
                <select
                  className="fsnp-select"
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
              <label className="fsnp-field">
                <span>Milestone Title</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="e.g. Closure Notice Logged / First Appeal Filed"
                />
              </label>
              <label className="fsnp-field">
                <span>Event Date</span>
                <input
                  type="date"
                  className="fsnp-input"
                  value={msDate}
                  onChange={(e) => setMsDate(e.target.value)}
                />
              </label>
              <label className="fsnp-field">
                <span>Response / Appeal Due Date (optional)</span>
                <input
                  type="date"
                  className="fsnp-input"
                  value={msDueDate}
                  onChange={(e) => setMsDueDate(e.target.value)}
                />
              </label>
              <label className="fsnp-field">
                <span>Summary (no OTPs, Aadhaar, vessel IDs, phones, or bank numbers)</span>
                <textarea
                  rows={2}
                  className="fsnp-textarea"
                  value={msSummary}
                  onChange={(e) => setMsSummary(e.target.value)}
                />
              </label>
              <button type="submit" className="fsnp-btn fsnp-btn--primary">
                Add Milestone
              </button>
            </form>
          </div>

          <form className="fsnp-form-card" onSubmit={handleAddPrivateNote}>
            <h3>Private Local Case Notes (Device-Only)</h3>
            <p className="fsnp-muted">
              Kept strictly private on your device. Never published to the review queue and never
              accepts OTPs, passwords, Aadhaar, PAN, vessel IDs, exact GPS, phone, email, or bank
              details.
            </p>
            <textarea
              aria-label="Private case note"
              rows={3}
              className="fsnp-textarea"
              value={privateNoteText}
              onChange={(e) => setPrivateNoteText(e.target.value)}
              placeholder="e.g. Bring laminated cooperative card and dated inspection slip to fisheries counter."
            />
            <button type="submit" className="fsnp-btn">
              Save Private Note
            </button>
          </form>

          <div className="fsnp-card" data-testid="event-chronology-list">
            <h3>Unified Event Chronology ({chronology.length} events)</h3>
            {chronology.length === 0 ? (
              <p className="fsnp-muted">
                No dated evidence records, application references, or milestones logged yet.
              </p>
            ) : (
              <ol className="fsnp-chronology-list">
                {chronology.map((entry) => (
                  <li key={entry.id} className="fsnp-chronology-item">
                    <span className="fsnp-badge fsnp-badge--user">
                      {entry.originLabel || USER_ENTRY_LABEL}
                    </span>{' '}
                    <strong>
                      {entry.date || 'Undated'} [{entry.kind}] {entry.title}
                    </strong>
                    {entry.dueDate && <span> (Due: {entry.dueDate})</span>}
                    {entry.detail && <p className="fsnp-muted">{entry.detail}</p>}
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
          id="fsnp-panel-summary"
          role="tabpanel"
          aria-labelledby="fsnp-tab-summary"
          hidden={activeTab !== 'summary'}
          className="fsnp-panel"
        >
          <div className="fsnp-summary-actions no-print">
            <label className="fsnp-field">
              <span>Case Summary Title</span>
              <input
                type="text"
                className="fsnp-input"
                value={caseTitle}
                onChange={(e) => setCaseTitle(e.target.value)}
              />
            </label>
            <label className="fsnp-control-group">
              <input
                type="checkbox"
                checked={includeNotesInPrint}
                onChange={(e) => setIncludeNotesInPrint(e.target.checked)}
              />
              <span>Include Private Local Notes in Print/Export</span>
            </label>
            <div className="fsnp-btn-row">
              <button type="button" className="fsnp-btn fsnp-btn--primary" onClick={handlePrint}>
                {copy.printButton}
              </button>
              <button
                type="button"
                className="fsnp-btn"
                onClick={() =>
                  triggerDownload(
                    'fisherfolk-support-summary.md',
                    exportCaseSummaryMarkdown(printableSummary),
                    'text/markdown;charset=utf-8'
                  )
                }
              >
                {copy.exportMdButton}
              </button>
              <button
                type="button"
                className="fsnp-btn"
                onClick={() =>
                  triggerDownload(
                    'fisherfolk-support-ledger.json',
                    exportCaseSummaryJson(printableSummary),
                    'application/json;charset=utf-8'
                  )
                }
              >
                {copy.exportJsonButton}
              </button>
            </div>
          </div>

          <article className="fsnp-print-sheet" data-testid="printable-case-summary">
            <h2>{printableSummary.caseTitle}</h2>
            <p className="fsnp-alert fsnp-alert--guardrail">{printableSummary.disclaimer}</p>
            <p className="fsnp-alert fsnp-alert--emergency">{printableSummary.emergencyNotice}</p>
            <p>
              <strong>Jurisdiction &amp; Craft:</strong> {printableSummary.jurisdiction.state} /{' '}
              {printableSummary.jurisdiction.district} ({printableSummary.jurisdiction.vesselCraftType})
            </p>
            <p>
              <strong>Pathway Classification:</strong> {printableSummary.classification?.label}
            </p>
            <p>
              <strong>Support Pathway:</strong> {printableSummary.pathway}
            </p>
            <p>
              <strong>Primary Fisheries Desk:</strong>{' '}
              {printableSummary.authorityRoute?.primaryAuthority}
            </p>
            <p>
              <strong>Maritime Emergency &amp; Weather:</strong>{' '}
              {printableSummary.emergencyAndWeatherRoute?.maritimeSarHelpline}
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
            {printableSummary.documentIndex.length > 0 && (
              <ol>
                {printableSummary.documentIndex.map((item) => (
                  <li key={item.id}>
                    {item.date || 'Undated'} · {item.category} · {item.title} · {item.status}
                  </li>
                ))}
              </ol>
            )}

            <h3>Evidence Ledger ({copy.userEnteredBadge})</h3>
            {printableSummary.evidenceLedger.length === 0 ? (
              <p className="fsnp-muted">No evidence records logged yet.</p>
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
              <p className="fsnp-muted">No dated chronology events logged yet.</p>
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
          id="fsnp-panel-glossary_review"
          role="tabpanel"
          aria-labelledby="fsnp-tab-glossary_review"
          hidden={activeTab !== 'glossary_review'}
          className="fsnp-panel"
        >
          <h2>Plain-Language Fisherfolk &amp; Maritime Glossary</h2>
          <label className="fsnp-field">
            <span>Filter Glossary Terms</span>
            <input
              type="search"
              className="fsnp-input"
              value={glossarySearch}
              onChange={(e) => setGlossarySearch(e.target.value)}
              placeholder="Search e.g. Territorial Waters, EEZ, Saving-cum-Relief, Panchnama..."
            />
          </label>
          <div className="fsnp-glossary-grid">
            {filteredGlossary.map((entry) => (
              <article key={entry.term} className="fsnp-card">
                <h3>{entry.term}</h3>
                <p>{entry.plainMeaning}</p>
                <p className="fsnp-muted">
                  <strong>Caution:</strong> {entry.caution}
                </p>
              </article>
            ))}
          </div>

          <h2>Human Correction &amp; Source-Verification Queue</h2>
          <form className="fsnp-form-card" onSubmit={handleSubmitReview}>
            <h3>Submit Rule Correction, Conflict, Stale Link, or Missing State Rule</h3>
            <div className="fsnp-two-col">
              <label className="fsnp-field">
                <span>Report Type</span>
                <select
                  className="fsnp-select"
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
              <label className="fsnp-field">
                <span>Target Rule ID (optional)</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={revTargetRuleId}
                  onChange={(e) => setRevTargetRuleId(e.target.value)}
                  placeholder="e.g. local-ka-mangaluru-stale-link"
                />
              </label>
            </div>
            <label className="fsnp-field">
              <span>Summary of Issue or Correction</span>
              <textarea
                rows={2}
                className="fsnp-textarea"
                value={revSummary}
                onChange={(e) => setRevSummary(e.target.value)}
              />
            </label>
            <label className="fsnp-field">
              <span>Proposed Official Government URL (http/https only)</span>
              <input
                type="url"
                className="fsnp-input"
                value={revUrl}
                onChange={(e) => setRevUrl(e.target.value)}
                placeholder="https://www.fisheries.tn.gov.in/"
              />
            </label>
            <button type="submit" className="fsnp-btn fsnp-btn--primary">
              Submit to Human Review Queue
            </button>
          </form>

          <div className="fsnp-card">
            <h3>Reviewer Resolution Controls</h3>
            <div className="fsnp-two-col">
              <label className="fsnp-field">
                <span>Acting Role</span>
                <select
                  aria-label="Acting Reviewer Role"
                  className="fsnp-select"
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
              <label className="fsnp-field">
                <span>Mandatory Resolution Rationale</span>
                <input
                  type="text"
                  className="fsnp-input"
                  value={resolutionRationale}
                  onChange={(e) => setResolutionRationale(e.target.value)}
                  placeholder="e.g. Confirmed updated official Fisheries portal URL and effective date."
                />
              </label>
            </div>
            <label className="fsnp-field">
              <span>{copy.reviewerNotesLabel} (for authorized reviewers)</span>
              <input
                type="text"
                aria-label="Reviewer note input"
                className="fsnp-input"
                value={reviewerNoteInput}
                onChange={(e) => setReviewerNoteInput(e.target.value)}
                placeholder="e.g. Awaiting district fisheries circular PDF confirmation."
              />
            </label>
          </div>

          <div className="fsnp-stack" data-testid="review-queue-list">
            {store.reviewQueue.map((item) => (
              <article key={item.id} className="fsnp-card">
                <div className="fsnp-card-top">
                  <div>
                    <span className="fsnp-badge fsnp-badge--tier">{item.type}</span>
                    <span className="fsnp-badge">{item.status}</span>
                    {item.state && <span className="fsnp-badge">{item.state}</span>}
                  </div>
                  <div className="fsnp-btn-row">
                    <button
                      type="button"
                      className="fsnp-btn fsnp-btn--sm"
                      onClick={() => handleAddReviewerNote(item.id)}
                    >
                      Add Reviewer Note
                    </button>
                    {item.status === REVIEW_QUEUE_STATUS.PENDING_REVIEW && (
                      <>
                        <button
                          type="button"
                          className="fsnp-btn fsnp-btn--sm fsnp-btn--primary"
                          onClick={() =>
                            handleResolveReview(item.id, REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED, true)
                          }
                        >
                          Accept &amp; Mark Verified
                        </button>
                        <button
                          type="button"
                          className="fsnp-btn fsnp-btn--sm"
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
                  <div className="fsnp-reviewer-notes">
                    <strong>{copy.reviewerNotesLabel}:</strong>
                    <ul className="fsnp-history-list">
                      {item.reviewerNotes.map((rn, idx) => (
                        <li key={`${item.id}-rn-${idx}`}>
                          <strong>{rn.actorRole}</strong> ({rn.at}): {rn.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.resolutionRationale && (
                  <p className="fsnp-muted">
                    <strong>Resolution ({item.resolvedByRole}):</strong> {item.resolutionRationale}
                  </p>
                )}
                {Array.isArray(item.auditHistory) && item.auditHistory.length > 0 && (
                  <details className="fsnp-details" data-testid={`audit-history-${item.id}`}>
                    <summary>
                      {copy.auditHistoryLabel} ({item.auditHistory.length})
                    </summary>
                    <ul className="fsnp-history-list">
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
