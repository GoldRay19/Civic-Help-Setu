import { useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  AUTHORITATIVE_GUARDRAIL_NOTICE,
  CLAIM_PATHWAYS,
  COMPENSATION_CHANNELS,
  CROP_INVENTORY_STATUS,
  CROP_LOSS_GLOSSARY,
  CROP_SEASONS,
  CROP_STAGES,
  CROP_TRANSLATIONS,
  EVIDENCE_CATEGORIES,
  EVIDENCE_STATUS,
  INDIAN_STATES_AND_UTS,
  MILESTONE_TYPES,
  PERIL_TYPES,
  PRIVACY_GUARDRAIL_NOTICE,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  SOURCE_GUIDANCE_TYPE,
  SUPPORTED_CROP_LANGUAGES,
  TRIAGE_QUESTIONS,
  USER_JOURNEY_STEPS,
} from '../data/cropLossCompensationData.js';
import {
  ALLOWED_REVIEWER_ROLES,
  DEFAULT_REFERENCE_DATE,
  buildLayeredCropLossPlan,
  buildPrintableCaseSummary,
  cropLossCompensationStore,
  detectDuplicateCropLossItem,
  detectDuplicateEvidenceItem,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  getChecklistProgress,
} from '../services/cropLossCompensationService.js';
import {
  getCropLossStorageConsent,
  loadCropLossWorkspaceDraftStatus,
  saveCropLossWorkspaceState,
  setCropLossStorageConsent,
} from '../services/cropLossCompensationStorage.js';
import { LanguageContext } from '../context/LanguageContext.jsx';
import { useOptionalAuth } from '../context/AuthContext.jsx';
import './CropLossCompensationTrackerPage.css';

const TAB_IDS = [
  'journey',
  'routes_rules',
  'inventory_checklist',
  'chronology',
  'summary',
  'glossary_review',
];

const SUGGESTED_DISTRICTS = [
  'Nagpur',
  'Nashik',
  'Ranchi',
  'Lucknow',
  'Varanasi',
  'Jaipur',
  'Thanjavur',
  'Patna',
  'Bardhaman',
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
      return 'clct-badge clct-badge--verified';
    case 'CONFLICTING':
    case 'INCOMPLETE':
    case 'UNVERIFIED':
      return 'clct-badge clct-badge--conflicting';
    case 'UNAVAILABLE':
      return 'clct-badge clct-badge--unavailable';
    case 'STALE':
    default:
      return 'clct-badge clct-badge--stale';
  }
}

function ConsentNoticeCard({ copy, consentGranted, onToggle }) {
  return (
    <div className="clct-card clct-consent-box">
      <strong>Local Private Storage Consent:</strong>
      <p>{copy.consentPrompt}</p>
      {consentGranted ? (
        <button
          type="button"
          className="clct-btn clct-btn--danger"
          onClick={() => onToggle(false)}
        >
          {copy.revokeConsent}
        </button>
      ) : (
        <button
          type="button"
          className="clct-btn clct-btn--primary"
          onClick={() => onToggle(true)}
        >
          {copy.grantConsent}
        </button>
      )}
    </div>
  );
}

function renderRuleCard(rule, plainLanguage, onFlagRule, copy = CROP_TRANSLATIONS.en) {
  const { evaluation } = rule;
  const showWarning = evaluation.humanVerificationRequired;
  const isGeneralGuidance = rule.guidanceType === SOURCE_GUIDANCE_TYPE.GENERAL_GUIDANCE;

  return (
    <article
      key={rule.id}
      className={`clct-card ${showWarning ? 'clct-card--warn' : ''}`}
      data-testid={`rule-card-${rule.id}`}
    >
      <div className="clct-card-top">
        <div className="clct-badges-row">
          <span className="clct-badge clct-badge--tier">{rule.scopeTier}</span>
          {rule.channelLabel && (
            <span className="clct-badge clct-badge--channel">{rule.channelLabel}</span>
          )}
          {rule.jurisdictionLayerLabel && (
            <span className="clct-badge clct-badge--layer">{rule.jurisdictionLayerLabel}</span>
          )}
          <span className={badgeClassForStatus(evaluation.authoritativeStatus)}>
            {evaluation.authoritativeStatus}
          </span>
          <span className="clct-badge">
            {isGeneralGuidance ? copy.generalGuidanceBadge : copy.officialSourceBadge}
          </span>
          {evaluation.sourceExpiryWarning !== 'NONE' && (
            <span className="clct-badge clct-badge--expiry">
              {evaluation.sourceExpiryWarning}
            </span>
          )}
        </div>
        <button
          type="button"
          className="clct-btn clct-btn--sm"
          onClick={() => onFlagRule(rule)}
        >
          Flag for Human Review
        </button>
      </div>

      <h3>{rule.title}</h3>
      <p>{plainLanguage ? rule.plainSummary : rule.ruleSummary}</p>

      <dl className="clct-meta-grid">
        <div>
          <dt>Issuing Authority</dt>
          <dd>{rule.authority?.name || 'UNKNOWN'}</dd>
        </div>
        <div>
          <dt>Season &amp; Source Edition</dt>
          <dd>
            v{rule.version || '1.0'} · {rule.seasonScope?.seasonYear || 'All seasons'} (
            {rule.publicationDate || 'Not recorded'})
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
              <span className="clct-unavailable">
                Link unavailable or stale ({rule.officialSource?.linkHealth || 'UNKNOWN'})
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Eligibility &amp; Appellate Forum</dt>
          <dd>
            {evaluation.canExposeMetrics ? (
              <>
                {rule.displayedEligibilityCriteria} · Forum: {rule.appealForum}
              </>
            ) : (
              <span className="clct-unavailable">
                UNAVAILABLE — human verification of dated official source required
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Deadline, Fee &amp; Relief / Benefit Norm</dt>
          <dd>
            {evaluation.canExposeMetrics ? (
              <>
                {rule.displayedDeadlineInfo} | {rule.displayedFeeInfo} |{' '}
                {rule.displayedBenefitAmountInfo}
              </>
            ) : (
              <span className="clct-unavailable">
                UNAVAILABLE — human verification of dated official source required
              </span>
            )}
          </dd>
        </div>
      </dl>

      {evaluation.warningReasons.length > 0 && (
        <p className="clct-muted">
          <strong>Verification Flags:</strong> {evaluation.warningReasons.join(' • ')}
        </p>
      )}

      {Array.isArray(rule.versionDiffs) && rule.versionDiffs.length > 0 && (
        <details className="clct-details">
          <summary>Changes from Prior Season Edition ({rule.versionDiffs.length})</summary>
          <ul className="clct-history-list">
            {rule.versionDiffs.map((diff) => (
              <li key={diff.field}>
                <strong>{diff.field}:</strong> {diff.previous} → {diff.current}
              </li>
            ))}
          </ul>
        </details>
      )}

      {Array.isArray(rule.amendmentHistory) && rule.amendmentHistory.length > 0 && (
        <details className="clct-details">
          <summary>
            {copy.amendmentHistoryLabel} ({rule.amendmentHistory.length})
          </summary>
          <ul className="clct-history-list">
            {rule.amendmentHistory.map((hist, idx) => (
              <li key={`${rule.id}-hist-${idx}`}>
                <strong>v{hist.version}</strong> ({hist.date}
                {hist.seasonYear ? ` · ${hist.seasonYear}` : ''}): {hist.summary} —{' '}
                <em>{hist.sourceCitation}</em>
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export default function CropLossCompensationTrackerPage({
  store = cropLossCompensationStore,
  storage = browserStorage(),
  initialState = 'Maharashtra',
  initialDistrict = 'Nagpur',
  initialSeason = 'KHARIF',
  initialSeasonYear = '2026-27',
  initialPathway = 'LOCALISED_INDIVIDUAL_LOSS',
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialLoading = false,
  onRetry = null,
}) {
  const langCtx = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const actorId = auth?.user?.id || 'guest';

  const [localLang, setLocalLang] = useState(
    langCtx?.language && CROP_TRANSLATIONS[langCtx.language] ? langCtx.language : 'en'
  );
  const activeLang = CROP_TRANSLATIONS[localLang] ? localLang : 'en';
  const copy = CROP_TRANSLATIONS[activeLang] || CROP_TRANSLATIONS.en;

  const [selectedState, setSelectedState] = useState(initialState);
  const [selectedDistrict, setSelectedDistrict] = useState(initialDistrict);
  const [selectedSeason, setSelectedSeason] = useState(initialSeason);
  const [selectedSeasonYear, setSelectedSeasonYear] = useState(initialSeasonYear);
  const [selectedPathway, setSelectedPathway] = useState(initialPathway);
  const [selectedCropStage, setSelectedCropStage] = useState('STANDING');
  const [selectedPeril, setSelectedPeril] = useState('HAILSTORM');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);

  const [triageAnswers, setTriageAnswers] = useState({
    hasCropInsuranceEnrolment: true,
    isNotifiedDisasterOrRevenueSurvey: false,
    hasStateCropReliefScheme: false,
    involvesRejectionOrOverdueSurvey: false,
  });

  const [activeTab, setActiveTab] = useState('journey');
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [isOnline] = useState(() =>
    typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
      ? navigator.onLine
      : true
  );
  const [isLoading, setIsLoading] = useState(initialLoading);

  const [initialDraftStatus] = useState(() => {
    const draftStatus = loadCropLossWorkspaceDraftStatus({ storage, actorId });
    if (draftStatus.consentGranted && draftStatus.workspaceState) {
      try {
        store.hydrateWorkspace(draftStatus.workspaceState);
      } catch {
        return { ...draftStatus, corrupted: true, recovered: false };
      }
    }
    return draftStatus;
  });

  const [consentGranted, setConsentGranted] = useState(() =>
    getCropLossStorageConsent(storage, actorId)
  );
  const [draftRecovered, setDraftRecovered] = useState(initialDraftStatus.recovered);
  const [draftCorrupted, setDraftCorrupted] = useState(initialDraftStatus.corrupted);

  const [workspaceTick, setWorkspaceTick] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [pageError, setPageError] = useState('');
  const [duplicateWarning, setDuplicateWarning] = useState('');
  const [glossaryFilter, setGlossaryFilter] = useState('');

  // Crop-loss inventory form state
  const [invCrop, setInvCrop] = useState('');
  const [invParcel, setInvParcel] = useState('');
  const [invStage, setInvStage] = useState('STANDING');
  const [invPeril, setInvPeril] = useState('HAILSTORM');
  const [invLossDate, setInvLossDate] = useState('');
  const [invArea, setInvArea] = useState('');
  const [invAreaUnit, setInvAreaUnit] = useState('hectare');
  const [invChannel, setInvChannel] = useState('CROP_INSURANCE_PMFBY');

  // Evidence form state
  const [evCategory, setEvCategory] = useState(EVIDENCE_CATEGORIES[0].id);
  const [evChannel, setEvChannel] = useState('CROP_INSURANCE_PMFBY');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('');
  const [evStatus, setEvStatus] = useState(EVIDENCE_STATUS.COLLECTED);
  const [evRefCode, setEvRefCode] = useState('');
  const [evPrivateNote, setEvPrivateNote] = useState('');

  // Application ref & chronology milestone form state
  const [appRefNumber, setAppRefNumber] = useState('');
  const [appAuthority, setAppAuthority] = useState('');
  const [appChannel, setAppChannel] = useState('CROP_INSURANCE_PMFBY');
  const [appFiledDate, setAppFiledDate] = useState('');
  const [appStatus, setAppStatus] = useState('Logged / Pending Inspection');

  const [msType, setMsType] = useState(MILESTONE_TYPES[1]);
  const [msChannel, setMsChannel] = useState('CROP_INSURANCE_PMFBY');
  const [msTitle, setMsTitle] = useState('');
  const [msDate, setMsDate] = useState('');
  const [msDueDate, setMsDueDate] = useState('');
  const [msSummary, setMsSummary] = useState('');

  const [privateNoteText, setPrivateNoteText] = useState('');
  const [caseTitle, setCaseTitle] = useState('Crop-Loss Compensation Evidence & Multi-Agency Dossier');
  const [includePrivateInExport, setIncludePrivateInExport] = useState(false);

  // Human review queue state
  const [revType, setRevType] = useState(REVIEW_QUEUE_TYPE.CORRECTION);
  const [revTargetRuleId, setRevTargetRuleId] = useState('');
  const [revSummary, setRevSummary] = useState('');
  const [revUrl, setRevUrl] = useState('');
  const [reviewerRole, setReviewerRole] = useState('citizen');
  const [reviewerNoteInput, setReviewerNoteInput] = useState('');
  const [resolutionRationale, setResolutionRationale] = useState('');

  const tabRefs = useRef([]);

  const bumpWorkspace = useCallback(() => {
    setWorkspaceTick((t) => t + 1);
  }, []);

  const persistIfConsented = useCallback(() => {
    if (!consentGranted || !storage) return;
    const res = saveCropLossWorkspaceState(store.exportWorkspaceState(), { storage, actorId });
    if (!res.saved && res.reason) {
      setPageError(`Could not save locally: ${res.reason}`);
    }
  }, [consentGranted, storage, actorId, store]);

  const handleConsentToggle = (nextGranted) => {
    setPageError('');
    const result = setCropLossStorageConsent(nextGranted, storage, actorId);
    setConsentGranted(result.consentGranted);
    if (!nextGranted) {
      store.resetUserWorkspace();
      setDraftRecovered(false);
      setDraftCorrupted(false);
      bumpWorkspace();
      setStatusMessage('Local consent withdrawn and stored workspace records purged.');
    } else {
      persistIfConsented();
      setDraftCorrupted(false);
      setStatusMessage('Local opt-in consent enabled for this device.');
    }
  };

  const claimPlan = useMemo(
    () =>
      buildLayeredCropLossPlan({
        state: selectedState,
        district: selectedDistrict,
        season: selectedSeason,
        seasonYear: selectedSeasonYear,
        pathway: selectedPathway,
        cropStage: selectedCropStage,
        perilType: selectedPeril,
        triageInput: triageAnswers,
        referenceDate: initialReferenceDate,
        includeSuperseded,
        rules: store.rules,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store.rules updates tracked via workspaceTick
    [
      selectedState,
      selectedDistrict,
      selectedSeason,
      selectedSeasonYear,
      selectedPathway,
      selectedCropStage,
      selectedPeril,
      triageAnswers,
      initialReferenceDate,
      includeSuperseded,
      store,
      workspaceTick,
    ]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableCaseSummary({
        claimPlan,
        trackerState: store.exportWorkspaceState(),
        caseTitle,
        plainLanguage,
        includePrivateNotes: includePrivateInExport,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- store.exportWorkspaceState updates tracked via workspaceTick
    [claimPlan, store, caseTitle, plainLanguage, includePrivateInExport, workspaceTick]
  );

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

  const handleAddCropLossEntry = (e) => {
    e.preventDefault();
    setPageError('');
    setDuplicateWarning('');
    const dup = detectDuplicateCropLossItem(
      {
        cropName: invCrop,
        parcelLabel: invParcel,
        season: selectedSeason,
        seasonYear: selectedSeasonYear,
        lossDate: invLossDate,
      },
      store.cropLossInventory
    );
    if (dup) {
      setDuplicateWarning(
        `Possible duplicate plot entry for "${dup.cropName}" (${dup.lossDate || 'undated'}). Saved separately; review if redundant.`
      );
    }
    try {
      store.addCropLossEntry({
        cropName: invCrop,
        parcelLabel: invParcel,
        season: selectedSeason,
        seasonYear: selectedSeasonYear,
        cropStage: invStage,
        perilType: invPeril,
        lossDate: invLossDate,
        affectedArea: invArea,
        areaUnit: invAreaUnit,
        channel: invChannel,
      });
      setInvCrop('');
      setInvParcel('');
      setInvLossDate('');
      setInvArea('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Crop-loss entry added to your local inventory.');
    } catch (err) {
      setPageError(err.message);
    }
  };

  const handleUpdateInventoryStatus = (id, status) => {
    try {
      store.updateCropLossInventoryStatus(id, status);
      persistIfConsented();
      bumpWorkspace();
    } catch (err) {
      setPageError(err.message);
    }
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
        `Possible duplicate evidence entry of "${dup.title}" (${dup.eventDate || 'undated'}). Saved separately; review if redundant.`
      );
    }
    try {
      store.addEvidenceItem({
        category: evCategory,
        channel: evChannel,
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
        channel: appChannel,
        filedDate: appFiledDate,
        status: appStatus,
      });
      setAppRefNumber('');
      setAppAuthority('');
      setAppFiledDate('');
      persistIfConsented();
      bumpWorkspace();
      setStatusMessage('Application/docket reference logged locally.');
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
        channel: msChannel,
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
      setStatusMessage('Inspection, notice, or appeal milestone added to chronology.');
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
    const nextDraft = loadCropLossWorkspaceDraftStatus({ storage, actorId });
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
    claimPlan.documentChecklist,
    workspaceState.checklistProgress
  );
  const filteredGlossary = CROP_LOSS_GLOSSARY.filter((item) => {
    if (!glossaryFilter.trim()) return true;
    const q = glossaryFilter.trim().toLowerCase();
    return (
      item.term.toLowerCase().includes(q) ||
      item.plainMeaning.toLowerCase().includes(q)
    );
  });

  if (isLoading) {
    return (
      <main className={`clct-page ${lowBandwidth ? 'clct-low-bandwidth' : ''}`} lang={activeLang}>
        <div
          className="clct-container clct-loading-card"
          role="status"
          aria-busy="true"
          data-testid="clct-loading-state"
        >
          <p>{copy.loadingMessage}</p>
          <div className="clct-skeleton-bar" aria-hidden="true" />
          <div className="clct-skeleton-bar clct-skeleton-bar--short" aria-hidden="true" />
        </div>
      </main>
    );
  }

  return (
    <main className={`clct-page ${lowBandwidth ? 'clct-low-bandwidth' : ''}`} lang={activeLang}>
      <div className="clct-container">
        <header className="clct-header">
          <span className="clct-eyebrow">Agricultural Compensation &amp; Multi-Agency Claims • #3805</span>
          <h1>{copy.title}</h1>
          <p className="clct-subtitle">{copy.subtitle}</p>

          <div className="clct-toolbar" role="region" aria-label="Interface preferences">
            <label className="clct-control-group">
              <span>Language:</span>
              <select
                aria-label="Language"
                className="clct-select"
                value={activeLang}
                onChange={(e) => setLocalLang(e.target.value)}
              >
                {SUPPORTED_CROP_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="clct-control-group">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{copy.plainToggle}</span>
            </label>

            <label className="clct-control-group">
              <input
                type="checkbox"
                checked={lowBandwidth}
                onChange={(e) => setLowBandwidth(e.target.checked)}
              />
              <span>{copy.lowBandwidthToggle}</span>
            </label>

            <span className={`clct-net-badge ${isOnline ? 'clct-net-online' : 'clct-net-offline'}`}>
              {isOnline ? copy.onlineBadge : copy.offlineBadge}
            </span>
          </div>
        </header>

        <div className="clct-alert clct-alert--guardrail" role="note">
          <strong>Informational Guidance Only:</strong> {AUTHORITATIVE_GUARDRAIL_NOTICE}
        </div>

        <div className="clct-alert clct-alert--privacy" role="note">
          <strong>Privacy Guardrail:</strong> {PRIVACY_GUARDRAIL_NOTICE}
        </div>

        {draftRecovered && (
          <div
            className="clct-alert clct-alert--info"
            role="status"
            data-testid="draft-recovery-banner"
          >
            <strong>Draft Recovered:</strong> {copy.draftRecovered}
          </div>
        )}

        {draftCorrupted && (
          <div
            className="clct-alert clct-alert--warning"
            role="alert"
            data-testid="draft-corrupted-banner"
          >
            <span>
              <strong>Draft Recovery Warning:</strong> {copy.draftCorrupted}
            </span>
            <div className="clct-btn-row">
              <button type="button" className="clct-btn clct-btn--sm" onClick={handleRetry}>
                {copy.retryButton}
              </button>
              <button
                type="button"
                className="clct-btn clct-btn--sm clct-btn--danger"
                onClick={() => handleConsentToggle(false)}
              >
                {copy.revokeConsent}
              </button>
            </div>
          </div>
        )}

        {claimPlan.warnings.humanVerificationRequired && (
          <div
            className="clct-alert clct-alert--warning"
            role="status"
            data-testid="human-verification-banner"
          >
            <strong>Human Verification Needed:</strong> {copy.humanVerificationBanner}
          </div>
        )}

        <section className="clct-scope-bar" aria-label="State, district, season, and pathway scope">
          <label className="clct-field">
            State / Union Territory
            <select
              aria-label="State or Union Territory"
              className="clct-select"
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
            >
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </label>

          <label className="clct-field">
            District (optional)
            <input
              type="text"
              aria-label="District"
              className="clct-input"
              list="clct-district-list"
              placeholder="e.g., Nagpur, Nashik, Ranchi, Lucknow"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
            />
            <datalist id="clct-district-list">
              {SUGGESTED_DISTRICTS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </label>

          <label className="clct-field">
            Crop Season
            <select
              aria-label="Crop Season"
              className="clct-select"
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
            >
              {Object.values(CROP_SEASONS).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="clct-field">
            Season Year / Edition
            <select
              aria-label="Season Year"
              className="clct-select"
              value={selectedSeasonYear}
              onChange={(e) => setSelectedSeasonYear(e.target.value)}
            >
              <option value="2026-27">2026-27</option>
              <option value="2025-26">2025-26</option>
              <option value="2027-28">2027-28</option>
            </select>
          </label>

          <label className="clct-field">
            Primary Claim Pathway
            <select
              aria-label="Claim Pathway"
              className="clct-select"
              value={selectedPathway}
              onChange={(e) => setSelectedPathway(e.target.value)}
            >
              {Object.values(CLAIM_PATHWAYS).map((pw) => (
                <option key={pw.id} value={pw.id}>
                  {plainLanguage ? pw.plainLabel : pw.label}
                </option>
              ))}
            </select>
          </label>

          <label className="clct-field">
            Crop Stage
            <select
              aria-label="Crop Stage"
              className="clct-select"
              value={selectedCropStage}
              onChange={(e) => setSelectedCropStage(e.target.value)}
            >
              {Object.values(CROP_STAGES).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </label>

          <label className="clct-field">
            Peril / Cause
            <select
              aria-label="Peril Type"
              className="clct-select"
              value={selectedPeril}
              onChange={(e) => setSelectedPeril(e.target.value)}
            >
              {Object.values(PERIL_TYPES).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>

          <label className="clct-control-group">
            <input
              type="checkbox"
              checked={includeSuperseded}
              onChange={(e) => setIncludeSuperseded(e.target.checked)}
            />
            <span>Show superseded season editions</span>
          </label>
        </section>

        <ConsentNoticeCard
          copy={copy}
          consentGranted={consentGranted}
          onToggle={handleConsentToggle}
        />

        {pageError && (
          <div className="clct-alert clct-alert--error" role="alert" data-testid="page-error">
            <span>{pageError}</span>
            <button type="button" className="clct-btn clct-btn--sm" onClick={handleRetry}>
              {copy.retryButton}
            </button>
          </div>
        )}

        {duplicateWarning && (
          <div className="clct-alert clct-alert--warning" role="status" data-testid="duplicate-warning">
            {duplicateWarning}
          </div>
        )}

        {statusMessage && (
          <div className="clct-alert clct-alert--info" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        <div className="clct-tablist" role="tablist" aria-label="Crop-Loss Tracker Sections">
          {TAB_IDS.map((tabId, idx) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`clct-tab-${tabId}`}
              aria-selected={activeTab === tabId}
              aria-controls={`clct-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className={`clct-tab ${activeTab === tabId ? 'clct-tab--active' : ''}`}
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>

        {/* TAB 1: PATHWAY & JOURNEY */}
        <section
          id="clct-panel-journey"
          role="tabpanel"
          aria-labelledby="clct-tab-journey"
          hidden={activeTab !== 'journey'}
          className="clct-panel"
        >
          <h2>Multi-Agency Pathway Classification &amp; Separation</h2>
          <p className="clct-muted">
            Check the situations that apply to separate commercial crop insurance (PMFBY),
            Revenue disaster relief (SDRF/NDRF), and state crop relief schemes.
          </p>

          <div className="clct-triage-grid">
            {TRIAGE_QUESTIONS.map((q) => (
              <label key={q.id} className="clct-triage-item">
                <input
                  type="checkbox"
                  checked={Boolean(triageAnswers[q.id])}
                  onChange={() => handleTriageToggle(q.id)}
                />
                <div>
                  <strong>{plainLanguage ? q.plainLabel : q.label}</strong>
                </div>
              </label>
            ))}
          </div>

          <div
            className="clct-card clct-card--highlight"
            data-testid="case-classification-result"
          >
            <span className="clct-badge clct-badge--tier">
              {claimPlan.classification.classificationId}
            </span>
            <h3>
              {plainLanguage
                ? claimPlan.classification.plainLabel
                : claimPlan.classification.label}
            </h3>
            <p>{claimPlan.classification.guidanceNote}</p>
            <p>
              <strong>Responsible Agencies / Escalation Path:</strong>{' '}
              {claimPlan.classification.competentForum}
            </p>
            <div className="clct-btn-row">
              <button
                type="button"
                className="clct-btn clct-btn--sm"
                onClick={() => setActiveTab('routes_rules')}
              >
                Inspect Separated Agency Rules
              </button>
              <button
                type="button"
                className="clct-btn clct-btn--sm"
                onClick={() => setActiveTab('inventory_checklist')}
              >
                Log Crop-Loss Inventory &amp; Checklist
              </button>
            </div>
          </div>

          <h2>Step-by-Step Citizen Journey</h2>
          <ol className="clct-journey-list">
            {USER_JOURNEY_STEPS.map((step) => (
              <li key={step.step} className="clct-journey-step">
                <strong>
                  Step {step.step}: {step.title}
                </strong>
                <p>{step.plainText}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* TAB 2: RULES & AGENCY SEPARATION */}
        <section
          id="clct-panel-routes_rules"
          role="tabpanel"
          aria-labelledby="clct-tab-routes_rules"
          hidden={activeTab !== 'routes_rules'}
          className="clct-panel"
        >
          <h2>Separated Compensation Channels (Insurance vs Disaster Relief vs State Relief)</h2>
          <div className="clct-three-col">
            <div className="clct-card clct-card--insurance" data-testid="insurance-route-card">
              <span className="clct-badge clct-badge--channel">TRACK A: CROP INSURANCE</span>
              <h3>{claimPlan.cropInsuranceRoute.channelLabel}</h3>
              <dl className="clct-meta-grid">
                <div>
                  <dt>Authority</dt>
                  <dd>{claimPlan.cropInsuranceRoute.primaryAuthority}</dd>
                </div>
                <div>
                  <dt>Portal &amp; Helpline</dt>
                  <dd>
                    {claimPlan.cropInsuranceRoute.portalUrl ? (
                      <a
                        href={claimPlan.cropInsuranceRoute.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {claimPlan.cropInsuranceRoute.portalName}
                      </a>
                    ) : (
                      'UNAVAILABLE'
                    )}{' '}
                    ({claimPlan.cropInsuranceRoute.helpline})
                  </dd>
                </div>
                <div>
                  <dt>Season Deadlines</dt>
                  <dd>{claimPlan.cropInsuranceRoute.deadlineSummary}</dd>
                </div>
                <div>
                  <dt>Grievance Ladder</dt>
                  <dd>{claimPlan.cropInsuranceRoute.appealForum}</dd>
                </div>
              </dl>
            </div>

            <div className="clct-card clct-card--disaster" data-testid="disaster-route-card">
              <span className="clct-badge clct-badge--expiry">TRACK B: DISASTER RELIEF</span>
              <h3>{claimPlan.disasterReliefRoute.channelLabel}</h3>
              <dl className="clct-meta-grid">
                <div>
                  <dt>Revenue / DDMA Authority</dt>
                  <dd>{claimPlan.disasterReliefRoute.primaryAuthority}</dd>
                </div>
                <div>
                  <dt>Portal &amp; Helpline</dt>
                  <dd>
                    {claimPlan.disasterReliefRoute.portalUrl ? (
                      <a
                        href={claimPlan.disasterReliefRoute.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {claimPlan.disasterReliefRoute.portalName}
                      </a>
                    ) : (
                      'UNAVAILABLE'
                    )}{' '}
                    ({claimPlan.disasterReliefRoute.helpline})
                  </dd>
                </div>
                <div>
                  <dt>Survey &amp; Relief Windows</dt>
                  <dd>{claimPlan.disasterReliefRoute.deadlineSummary}</dd>
                </div>
                <div>
                  <dt>Input Subsidy Norm</dt>
                  <dd>{claimPlan.disasterReliefRoute.benefitGuidance}</dd>
                </div>
              </dl>
            </div>

            <div className="clct-card clct-card--state" data-testid="state-relief-route-card">
              <span className="clct-badge clct-badge--layer">TRACK C: STATE RELIEF &amp; ESCALATION</span>
              <h3>{claimPlan.stateReliefRoute.channelLabel}</h3>
              <dl className="clct-meta-grid">
                <div>
                  <dt>State Crop Relief Authority</dt>
                  <dd>{claimPlan.stateReliefRoute.primaryAuthority}</dd>
                </div>
                <div>
                  <dt>State Portal</dt>
                  <dd>
                    {claimPlan.stateReliefRoute.portalUrl ? (
                      <a
                        href={claimPlan.stateReliefRoute.portalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {claimPlan.stateReliefRoute.portalName}
                      </a>
                    ) : (
                      'UNAVAILABLE'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>State Relief Norms</dt>
                  <dd>{claimPlan.stateReliefRoute.benefitGuidance}</dd>
                </div>
                <div>
                  <dt>CPGRAMS &amp; NALSA Legal Aid</dt>
                  <dd>{claimPlan.escalationRoute.helpline}</dd>
                </div>
              </dl>
            </div>
          </div>

          <div className="clct-card" data-testid="jurisdiction-breakdown">
            <strong>Jurisdiction Layers Loaded:</strong>{' '}
            <span className="clct-badge clct-badge--layer">
              National: {claimPlan.jurisdictionBreakdown?.national?.length || 0}
            </span>
            <span className="clct-badge clct-badge--layer">
              State: {claimPlan.jurisdictionBreakdown?.state?.length || 0}
            </span>
            <span className="clct-badge clct-badge--layer">
              District: {claimPlan.jurisdictionBreakdown?.district?.length || 0}
            </span>
            <span className="clct-badge clct-badge--layer">
              Block / Tehsil / Local: {claimPlan.jurisdictionBreakdown?.municipal?.length || 0}
            </span>
            <span className="clct-badge clct-badge--layer">
              Agency-specific: {claimPlan.jurisdictionBreakdown?.agency?.length || 0}
            </span>
          </div>

          {claimPlan.warnings.changedRuleAlerts.length > 0 && (
            <div className="clct-alert clct-alert--warning" data-testid="changed-rule-alerts">
              <strong>Changed / Superseded Season Rules Detected:</strong>{' '}
              {claimPlan.warnings.changedRuleAlerts.map((r) => r.title).join('; ')}
            </div>
          )}

          {claimPlan.warnings.seasonVersionWarnings.length > 0 && (
            <div className="clct-alert clct-alert--warning" data-testid="season-version-alerts">
              <strong>Source-Season Version Mismatch:</strong> One or more loaded sources were
              published for a different season or year than {selectedSeason} {selectedSeasonYear}.
              Confirm current-season circulars before relying on deadlines or payout norms.
            </div>
          )}

          <h2>Central Rules (PMFBY Guidelines, MHA SDRF/NDRF &amp; CPGRAMS/NALSA)</h2>
          <div className="clct-stack" data-testid="central-rules-list">
            {claimPlan.layeredRules.centralRules.map((rule) =>
              renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
            )}
          </div>

          <h2>State Rules ({selectedState || 'None selected'} — Insurance, Relief &amp; Land Records)</h2>
          <div className="clct-stack" data-testid="state-rules-list">
            {claimPlan.layeredRules.stateRules.length === 0 ? (
              <p className="clct-empty">
                UNKNOWN: No verified state-specific crop-insurance notification or crop-relief
                circular fixture is loaded for {selectedState || 'this state'}. Use the Human Review
                Queue to submit a dated official state circular or portal URL.
              </p>
            ) : (
              claimPlan.layeredRules.stateRules.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>

          <h2>Local Procedures ({selectedDistrict || 'District / Tehsil / Block level'})</h2>
          <div className="clct-stack" data-testid="local-rules-list">
            {claimPlan.layeredRules.localProcedures.length === 0 ? (
              <p className="clct-empty">
                No verified district Agriculture or Tehsil Revenue procedure fixture matched.
                Confirm local panchnama and DGRC schedules directly at the District Collectorate or
                Block Agriculture Office.
              </p>
            ) : (
              claimPlan.layeredRules.localProcedures.map((rule) =>
                renderRuleCard(rule, plainLanguage, handleFlagRuleForReview, copy)
              )
            )}
          </div>
        </section>

        {/* TAB 3: CROP INVENTORY & EVIDENCE */}
        <section
          id="clct-panel-inventory_checklist"
          role="tabpanel"
          aria-labelledby="clct-tab-inventory_checklist"
          hidden={activeTab !== 'inventory_checklist'}
          className="clct-panel"
        >
          <h2>Pathway Document Checklist</h2>
          <div className="clct-card" data-testid="checklist-progress-card">
            <div className="clct-card-top">
              <strong>
                {copy.progressLabel}: {checklistProgress.completed} / {checklistProgress.total}{' '}
                ({checklistProgress.percentComplete}%)
              </strong>
              <span className="clct-muted">
                {copy.requiredLabel}: {checklistProgress.requiredCompleted}/
                {checklistProgress.requiredTotal} · {copy.optionalLabel}:{' '}
                {checklistProgress.optionalCompleted}/{checklistProgress.optionalTotal}
              </span>
            </div>
            <div
              className="clct-progress-track"
              role="progressbar"
              aria-label={copy.progressLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={checklistProgress.percentComplete}
            >
              <div
                className="clct-progress-fill"
                style={{ width: `${checklistProgress.percentComplete}%` }}
              />
            </div>
          </div>

          <ul className="clct-checklist">
            {claimPlan.documentChecklist.map((item) => {
              const checked = Boolean(workspaceState.checklistProgress[item.id]);
              return (
                <li key={item.id} className="clct-checklist-item">
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => handleToggleChecklist(item.id, e.target.checked)}
                    />
                    <div>
                      <strong>{item.title}</strong>
                      <div className="clct-badges-row">
                        <span className="clct-badge clct-badge--tier">{item.scopeTier}</span>
                        <span className="clct-badge">
                          {item.required ? copy.requiredLabel : copy.optionalLabel}
                        </span>
                        <span className={badgeClassForStatus(item.sourceStatus)}>
                          {item.sourceStatus}
                        </span>
                      </div>
                      <p className="clct-muted">
                        {item.plainNote} (Source: {item.sourceCitation})
                      </p>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="clct-two-col">
            <form className="clct-form-card" onSubmit={handleAddCropLossEntry}>
              <h2>Crop-Loss Inventory (Metadata Only)</h2>
              <p className="clct-muted">
                Log affected crop, plot nickname, peril, and separate agency track. Never enter
                Aadhaar, bank account numbers, KCC IDs, or exact GPS coordinates.
              </p>

              <label className="clct-field">
                Crop Name
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., Soybean, Paddy, Wheat"
                  value={invCrop}
                  onChange={(e) => setInvCrop(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Plot / Parcel Nickname (Non-PII)
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., East canal plot (avoid Aadhaar/full Khata PII)"
                  value={invParcel}
                  onChange={(e) => setInvParcel(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Compensation Channel Track
                <select
                  aria-label="Inventory Channel"
                  className="clct-select"
                  value={invChannel}
                  onChange={(e) => setInvChannel(e.target.value)}
                >
                  {Object.values(COMPENSATION_CHANNELS).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Crop Stage
                <select
                  aria-label="Inventory Crop Stage"
                  className="clct-select"
                  value={invStage}
                  onChange={(e) => setInvStage(e.target.value)}
                >
                  {Object.values(CROP_STAGES).map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Peril / Cause
                <select
                  aria-label="Inventory Peril"
                  className="clct-select"
                  value={invPeril}
                  onChange={(e) => setInvPeril(e.target.value)}
                >
                  {Object.values(PERIL_TYPES).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Date of Crop Loss
                <input
                  type="date"
                  className="clct-input"
                  value={invLossDate}
                  onChange={(e) => setInvLossDate(e.target.value)}
                />
              </label>

              <div className="clct-two-col">
                <label className="clct-field">
                  Affected Area
                  <input
                    type="text"
                    inputMode="decimal"
                    className="clct-input"
                    placeholder="e.g., 1.25"
                    value={invArea}
                    onChange={(e) => setInvArea(e.target.value)}
                  />
                </label>

                <label className="clct-field">
                  Unit
                  <select
                    aria-label="Area Unit"
                    className="clct-select"
                    value={invAreaUnit}
                    onChange={(e) => setInvAreaUnit(e.target.value)}
                  >
                    <option value="hectare">Hectare</option>
                    <option value="acre">Acre</option>
                  </select>
                </label>
              </div>

              <button type="submit" className="clct-btn clct-btn--primary">
                Add to Crop-Loss Inventory
              </button>
            </form>

            <form className="clct-form-card" onSubmit={handleAddEvidence}>
              <h2>Add Evidence Record (Zero File Uploads)</h2>
              <p className="clct-muted">
                Track possession status and docket metadata. Keep 7/12 extracts, photos, and
                passbooks offline on your own device.
              </p>

              <label className="clct-field">
                Evidence Category
                <select
                  className="clct-select"
                  value={evCategory}
                  onChange={(e) => setEvCategory(e.target.value)}
                >
                  {EVIDENCE_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Agency Channel
                <select
                  className="clct-select"
                  value={evChannel}
                  onChange={(e) => setEvChannel(e.target.value)}
                >
                  {Object.values(COMPENSATION_CHANNELS).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Document / Evidence Title
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., 72-hr hailstorm intimation acknowledgement"
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Document or Event Date
                <input
                  type="date"
                  className="clct-input"
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Possession / Verification Status
                <select
                  className="clct-select"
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

              <label className="clct-field">
                Non-PII Reference / Docket Label (optional)
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., PMFBY-DOCKET-2026-441"
                  value={evRefCode}
                  onChange={(e) => setEvRefCode(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Private Device-Only Note (excluded from summary by default)
                <textarea
                  className="clct-textarea"
                  rows={2}
                  value={evPrivateNote}
                  onChange={(e) => setEvPrivateNote(e.target.value)}
                />
              </label>

              <button type="submit" className="clct-btn clct-btn--primary">
                Add to Evidence Ledger
              </button>
            </form>
          </div>

          <div className="clct-two-col">
            <div className="clct-card">
              <h3>Crop-Loss Inventory ({workspaceState.cropLossInventory.length})</h3>
              {workspaceState.cropLossInventory.length === 0 ? (
                <p className="clct-empty">No crop-loss inventory plots logged yet.</p>
              ) : (
                <ul className="clct-chronology-list" data-testid="crop-inventory-list">
                  {workspaceState.cropLossInventory.map((item) => (
                    <li key={item.id} className="clct-chronology-item">
                      <span className="clct-badge clct-badge--user">{copy.userEnteredBadge}</span>
                      <span className="clct-badge clct-badge--channel">
                        {COMPENSATION_CHANNELS[item.channel]?.label || item.channel}
                      </span>
                      <br />
                      <strong>
                        {item.cropName} ({item.affectedArea || '?'} {item.areaUnit})
                      </strong>{' '}
                      · {item.season} {item.seasonYear}
                      {item.parcelLabel ? ` · ${item.parcelLabel}` : ''}
                      <div className="clct-muted">
                        Loss Date: {item.lossDate || 'Undated'} ·{' '}
                        {CROP_STAGES[item.cropStage]?.label || item.cropStage} ·{' '}
                        {PERIL_TYPES[item.perilType]?.label || item.perilType}
                      </div>
                      <label className="clct-field">
                        Inventory Status
                        <select
                          aria-label={`Status for ${item.cropName}`}
                          className="clct-select"
                          value={item.status}
                          onChange={(e) => handleUpdateInventoryStatus(item.id, e.target.value)}
                        >
                          {Object.values(CROP_INVENTORY_STATUS).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="clct-card">
              <h3>Private Evidence Ledger ({workspaceState.evidenceLedger.length})</h3>
              {workspaceState.evidenceLedger.length === 0 ? (
                <p className="clct-empty">No evidence items logged yet.</p>
              ) : (
                <ul className="clct-chronology-list" data-testid="evidence-ledger-list">
                  {workspaceState.evidenceLedger.map((ev) => (
                    <li key={ev.id} className="clct-chronology-item">
                      <span className="clct-badge clct-badge--user">{copy.userEnteredBadge}</span>
                      <span className="clct-badge clct-badge--channel">
                        {COMPENSATION_CHANNELS[ev.channel]?.label || ev.channel}
                      </span>
                      <br />
                      <strong>{ev.title}</strong> ({ev.category})
                      <div className="clct-muted">
                        Date: {ev.eventDate || 'Undated'}
                        {ev.referenceCode ? ` · Ref: ${ev.referenceCode}` : ''}
                      </div>
                      <label className="clct-field">
                        Status
                        <select
                          aria-label={`Status for ${ev.title}`}
                          className="clct-select"
                          value={ev.status}
                          onChange={(e) => handleUpdateEvidenceStatus(ev.id, e.target.value)}
                        >
                          {Object.values(EVIDENCE_STATUS).map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>

        {/* TAB 4: NOTICES, INSPECTIONS & APPEALS CHRONOLOGY */}
        <section
          id="clct-panel-chronology"
          role="tabpanel"
          aria-labelledby="clct-tab-chronology"
          hidden={activeTab !== 'chronology'}
          className="clct-panel"
        >
          <h2>Manual Application References, Inspections, Notices &amp; Appeal Tracker</h2>
          <div className="clct-two-col">
            <form className="clct-form-card" onSubmit={handleAddAppRef}>
              <h3>Log Masked Application / Docket Reference</h3>
              <label className="clct-field">
                Masked Reference / Docket Number
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., PMFBY-MH-2026-0419 or TEHSIL-PAN-88"
                  value={appRefNumber}
                  onChange={(e) => setAppRefNumber(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Agency Channel
                <select
                  aria-label="Application Channel"
                  className="clct-select"
                  value={appChannel}
                  onChange={(e) => setAppChannel(e.target.value)}
                >
                  {Object.values(COMPENSATION_CHANNELS).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Authority / Portal / Office
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., Notified Insurer / Tehsildar Office / JRFRY"
                  value={appAuthority}
                  onChange={(e) => setAppAuthority(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Filed / Logged Date
                <input
                  type="date"
                  className="clct-input"
                  value={appFiledDate}
                  onChange={(e) => setAppFiledDate(e.target.value)}
                />
              </label>

              <label className="clct-field">
                Current Status (User-Recorded)
                <input
                  type="text"
                  className="clct-input"
                  value={appStatus}
                  onChange={(e) => setAppStatus(e.target.value)}
                />
              </label>

              <button type="submit" className="clct-btn clct-btn--primary">
                Save Reference
              </button>
            </form>

            <form className="clct-form-card" onSubmit={handleAddMilestone}>
              <h3>Add Inspection, Notice, Response, or Appeal Milestone</h3>
              <label className="clct-field">
                Milestone Type
                <select
                  aria-label="Milestone Type"
                  className="clct-select"
                  value={msType}
                  onChange={(e) => setMsType(e.target.value)}
                >
                  {MILESTONE_TYPES.map((mt) => (
                    <option key={mt} value={mt}>
                      {mt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Agency Channel
                <select
                  aria-label="Milestone Channel"
                  className="clct-select"
                  value={msChannel}
                  onChange={(e) => setMsChannel(e.target.value)}
                >
                  {Object.values(COMPENSATION_CHANNELS).map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Milestone Summary Title
                <input
                  type="text"
                  className="clct-input"
                  placeholder="e.g., Joint field survey conducted / DGRC appeal submitted"
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                />
              </label>

              <div className="clct-two-col">
                <label className="clct-field">
                  Event Date
                  <input
                    type="date"
                    className="clct-input"
                    value={msDate}
                    onChange={(e) => setMsDate(e.target.value)}
                  />
                </label>

                <label className="clct-field">
                  Response / Appeal Due Date (optional)
                  <input
                    type="date"
                    className="clct-input"
                    value={msDueDate}
                    onChange={(e) => setMsDueDate(e.target.value)}
                  />
                </label>
              </div>

              <label className="clct-field">
                Non-Sensitive Event Notes (optional)
                <textarea
                  className="clct-textarea"
                  rows={2}
                  value={msSummary}
                  onChange={(e) => setMsSummary(e.target.value)}
                />
              </label>

              <button type="submit" className="clct-btn clct-btn--primary">
                Add Milestone to Chronology
              </button>
            </form>
          </div>

          <form className="clct-form-card" onSubmit={handleAddPrivateNote}>
            <h3>Private Local Notes (Device-Only)</h3>
            <label className="clct-field">
              Private Note (never sent to server; excluded from summary unless opted in)
              <textarea
                className="clct-textarea"
                rows={2}
                placeholder="e.g., Ask Taluka Agriculture Officer for copy of joint survey register"
                value={privateNoteText}
                onChange={(e) => setPrivateNoteText(e.target.value)}
              />
            </label>
            <button type="submit" className="clct-btn">
              Save Private Note Locally
            </button>
          </form>

          <h3>Unified Inspection, Notification &amp; Appeal Chronology ({chronology.length})</h3>
          {chronology.length === 0 ? (
            <p className="clct-empty">
              No dated crop-loss entries, evidence items, application references, or milestones logged
              yet.
            </p>
          ) : (
            <ol className="clct-chronology-list" data-testid="chronology-list">
              {chronology.map((entry) => (
                <li key={entry.id} className="clct-chronology-item">
                  <span className="clct-badge clct-badge--user">
                    {entry.originLabel || copy.userEnteredBadge}
                  </span>{' '}
                  <strong>{entry.date || 'Undated'}</strong> · [{entry.kind}] {entry.title}
                  {entry.dueDate ? ` · Due: ${entry.dueDate}` : ''}
                  {entry.detail ? <div className="clct-muted">{entry.detail}</div> : null}
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* TAB 5: PRINTABLE CASE SUMMARY */}
        <section
          id="clct-panel-summary"
          role="tabpanel"
          aria-labelledby="clct-tab-summary"
          hidden={activeTab !== 'summary'}
          className="clct-panel"
        >
          <div className="clct-form-card no-print">
            <h2>Printable &amp; Downloadable Multi-Agency Case Summary</h2>
            <label className="clct-field">
              Case Summary Heading
              <input
                type="text"
                className="clct-input"
                value={caseTitle}
                onChange={(e) => setCaseTitle(e.target.value)}
              />
            </label>

            <div className="clct-btn-row">
              <button type="button" className="clct-btn clct-btn--primary" onClick={handlePrint}>
                {copy.printButton}
              </button>
              <button
                type="button"
                className="clct-btn"
                onClick={() =>
                  triggerDownload(
                    'crop-loss-case-summary.md',
                    exportCaseSummaryMarkdown(printableSummary),
                    'text/markdown;charset=utf-8'
                  )
                }
              >
                {copy.exportMdButton}
              </button>
              <button
                type="button"
                className="clct-btn"
                onClick={() =>
                  triggerDownload(
                    'crop-loss-case-ledger.json',
                    exportCaseSummaryJson(printableSummary),
                    'application/json;charset=utf-8'
                  )
                }
              >
                {copy.exportJsonButton}
              </button>

              <label className="clct-inline-check">
                <input
                  type="checkbox"
                  checked={includePrivateInExport}
                  onChange={(e) => setIncludePrivateInExport(e.target.checked)}
                />
                <span>Include private local notes in printout/export</span>
              </label>
            </div>
          </div>

          <article className="clct-print-sheet" data-testid="printable-summary-sheet">
            <h2>{printableSummary.caseTitle}</h2>
            <p className="clct-muted">
              <strong>Informational Guidance Only (Not Official Submission / Not Legal Advice):</strong>{' '}
              {printableSummary.disclaimer}
            </p>
            <p>
              <strong>Jurisdiction &amp; Season:</strong> {printableSummary.jurisdiction.state}
              {printableSummary.jurisdiction.district !== 'Not specified'
                ? ` / ${printableSummary.jurisdiction.district}`
                : ''}{' '}
              · {printableSummary.jurisdiction.season} ({printableSummary.jurisdiction.seasonYear})
              {' · '}
              <strong>Pathway:</strong> {printableSummary.classification?.label}
            </p>
            <p>
              <strong>Track A (Crop Insurance):</strong>{' '}
              {printableSummary.cropInsuranceRoute?.primaryAuthority} ·{' '}
              {printableSummary.cropInsuranceRoute?.appealForum}
              <br />
              <strong>Track B (Disaster Relief):</strong>{' '}
              {printableSummary.disasterReliefRoute?.primaryAuthority} ·{' '}
              {printableSummary.disasterReliefRoute?.benefitGuidance}
            </p>

            <h3>Crop-Loss Inventory ({printableSummary.cropLossInventory.length})</h3>
            {printableSummary.cropLossInventory.length === 0 ? (
              <p className="clct-muted">No crop-loss inventory plots added.</p>
            ) : (
              <ul>
                {printableSummary.cropLossInventory.map((item) => (
                  <li key={item.id}>
                    [{COMPENSATION_CHANNELS[item.channel]?.label || item.channel}] {item.cropName} (
                    {item.affectedArea || '?'} {item.areaUnit}) — {item.lossDate || 'Undated'} (
                    {item.status})
                  </li>
                ))}
              </ul>
            )}

            <h3>Checklist Progress ({checklistProgress.completed}/{checklistProgress.total})</h3>
            <ul>
              {printableSummary.checklist.map((c) => (
                <li key={c.id}>
                  [{c.checked ? 'x' : ' '}] {c.title} ({c.sourceStatus})
                </li>
              ))}
            </ul>

            <h3>Application References ({printableSummary.applicationRefs.length})</h3>
            {printableSummary.applicationRefs.length === 0 ? (
              <p className="clct-muted">No application or docket references logged.</p>
            ) : (
              <ul>
                {printableSummary.applicationRefs.map((ref) => (
                  <li key={ref.id}>
                    [{COMPENSATION_CHANNELS[ref.channel]?.label || ref.channel}] {ref.refNumber} —{' '}
                    {ref.authorityOrPortal} ({ref.filedDate || 'N/A'}) [{copy.userEnteredBadge}]
                  </li>
                ))}
              </ul>
            )}

            <h3>Chronology ({printableSummary.chronology.length})</h3>
            {printableSummary.chronology.length === 0 ? (
              <p className="clct-muted">No dated events logged.</p>
            ) : (
              <ol>
                {printableSummary.chronology.map((entry) => (
                  <li key={entry.id}>
                    {entry.date || 'Undated'} · [{entry.kind}] {entry.label}
                    {entry.dueDate ? ` (Due: ${entry.dueDate})` : ''} — {entry.originLabel}
                  </li>
                ))}
              </ol>
            )}

            {printableSummary.privateNotes.length > 0 && (
              <>
                <h3>Private Local Notes (Opted In)</h3>
                <ul>
                  {printableSummary.privateNotes.map((n) => (
                    <li key={n.id}>{n.text}</li>
                  ))}
                </ul>
              </>
            )}
          </article>
        </section>

        {/* TAB 6: GLOSSARY & HUMAN REVIEW */}
        <section
          id="clct-panel-glossary_review"
          role="tabpanel"
          aria-labelledby="clct-tab-glossary_review"
          hidden={activeTab !== 'glossary_review'}
          className="clct-panel"
        >
          <h2>Plain-Language Glossary</h2>
          <label className="clct-field">
            Filter Glossary Terms
            <input
              type="search"
              className="clct-input"
              placeholder="Search PMFBY, SDRF, CCE, panchnama, 72 hours..."
              value={glossaryFilter}
              onChange={(e) => setGlossaryFilter(e.target.value)}
            />
          </label>
          <div className="clct-glossary-grid">
            {filteredGlossary.map((g) => (
              <article key={g.term} className="clct-card">
                <h3>{g.term}</h3>
                <p>{g.plainMeaning}</p>
                <span className="clct-muted">Source ref: {g.sourceRuleId}</span>
              </article>
            ))}
          </div>

          <h2>Human Correction &amp; Source-Verification Queue</h2>
          <div className="clct-two-col">
            <form className="clct-form-card" onSubmit={handleSubmitReview}>
              <h3>Report Missing, Stale, Broken, or Conflicting Rule</h3>
              <label className="clct-field">
                Issue Type
                <select
                  className="clct-select"
                  value={revType}
                  onChange={(e) => setRevType(e.target.value)}
                >
                  {Object.values(REVIEW_QUEUE_TYPE).map((rt) => (
                    <option key={rt} value={rt}>
                      {rt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Rule ID (optional)
                <input
                  type="text"
                  className="clct-input"
                  value={revTargetRuleId}
                  onChange={(e) => setRevTargetRuleId(e.target.value)}
                  placeholder="e.g., local-up-varanasi-stale-link"
                />
              </label>

              <label className="clct-field">
                Summary of Correction or Missing Official Source
                <textarea
                  className="clct-textarea"
                  rows={3}
                  value={revSummary}
                  onChange={(e) => setRevSummary(e.target.value)}
                  placeholder="Describe missing state circular, changed season deadline, broken link, or conflicting office notice"
                />
              </label>

              <label className="clct-field">
                Official Source URL (https://*.gov.in or http/https)
                <input
                  type="url"
                  className="clct-input"
                  value={revUrl}
                  onChange={(e) => setRevUrl(e.target.value)}
                  placeholder="https://pmfby.gov.in/"
                />
              </label>

              <button type="submit" className="clct-btn clct-btn--primary">
                Submit to Human Review Queue
              </button>
            </form>

            <div className="clct-form-card">
              <h3>Reviewer Controls (Role-Gated)</h3>
              <label className="clct-field">
                Active Role (for testing/moderation)
                <select
                  aria-label="Reviewer Role"
                  className="clct-select"
                  value={reviewerRole}
                  onChange={(e) => setReviewerRole(e.target.value)}
                >
                  <option value="citizen">citizen (read/submit only)</option>
                  {ALLOWED_REVIEWER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>

              <label className="clct-field">
                Reviewer Note (for role-gated audit trail)
                <input
                  type="text"
                  className="clct-input"
                  value={reviewerNoteInput}
                  onChange={(e) => setReviewerNoteInput(e.target.value)}
                  placeholder="e.g., Checked active district Agriculture notification"
                />
              </label>

              <label className="clct-field">
                Mandatory Written Resolution Rationale
                <textarea
                  className="clct-textarea"
                  rows={3}
                  value={resolutionRationale}
                  onChange={(e) => setResolutionRationale(e.target.value)}
                  placeholder="Document verified official circular citation & date before resolving"
                />
              </label>
            </div>
          </div>

          <div className="clct-stack" data-testid="review-queue-list">
            {store.reviewQueue.map((item) => (
              <article key={item.id} className="clct-card">
                <div className="clct-card-top">
                  <div>
                    <span className="clct-badge clct-badge--tier">{item.type}</span>
                    <span className="clct-badge">{item.status}</span>
                    {item.state && <span className="clct-badge">{item.state}</span>}
                    {item.district && <span className="clct-badge">{item.district}</span>}
                  </div>
                  <span className="clct-muted">{item.id}</span>
                </div>
                <p>{item.summary}</p>
                {item.resolutionRationale && (
                  <p className="clct-muted">
                    <strong>Resolution ({item.resolvedByRole}):</strong> {item.resolutionRationale}
                  </p>
                )}

                {Array.isArray(item.reviewerNotes) && item.reviewerNotes.length > 0 && (
                  <div className="clct-reviewer-notes">
                    <strong>{copy.reviewerNotesLabel}:</strong>
                    <ul className="clct-history-list">
                      {item.reviewerNotes.map((rn, idx) => (
                        <li key={`${item.id}-rn-${idx}`}>
                          <strong>{rn.actorRole}</strong> ({rn.at}): {rn.note}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(item.auditHistory) && item.auditHistory.length > 0 && (
                  <details className="clct-details">
                    <summary>
                      {copy.auditHistoryLabel} ({item.auditHistory.length})
                    </summary>
                    <ul className="clct-history-list">
                      {item.auditHistory.map((audit, idx) => (
                        <li key={`${item.id}-audit-${idx}`}>
                          <strong>{audit.action}</strong> by {audit.actorRole} at {audit.at} —{' '}
                          {audit.rationale}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {item.status === REVIEW_QUEUE_STATUS.PENDING_REVIEW && (
                  <div className="clct-btn-row">
                    <button
                      type="button"
                      className="clct-btn clct-btn--sm"
                      onClick={() => handleAddReviewerNote(item.id)}
                    >
                      Add Reviewer Note
                    </button>
                    <button
                      type="button"
                      className="clct-btn clct-btn--sm clct-btn--primary"
                      onClick={() =>
                        handleResolveReview(
                          item.id,
                          REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
                          true
                        )
                      }
                    >
                      Accept &amp; Mark Source Verified
                    </button>
                    <button
                      type="button"
                      className="clct-btn clct-btn--sm clct-btn--danger"
                      onClick={() =>
                        handleResolveReview(
                          item.id,
                          REVIEW_QUEUE_STATUS.RESOLVED_REJECTED,
                          false
                        )
                      }
                    >
                      Reject Report
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
