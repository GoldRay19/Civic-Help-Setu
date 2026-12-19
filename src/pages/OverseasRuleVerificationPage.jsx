import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALLOWED_RETENTION_DAYS,
  CONSENT_STATUS,
  COUNTRY_MODELS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_RETENTION_DAYS,
  LANGUAGE_MODELS,
  MAX_NOTE_LENGTH,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SHARE_SCOPES,
  SOURCE_REGISTRY,
  TRANSLATION_PROVENANCE_STATUS,
  WORKFLOW_STATES,
} from '../data/overseasRuleVerificationData';
import {
  ALLOWED_REVIEWER_ROLES,
  buildPrintableVerificationSummary,
  buildPublicShareUrlQueryString,
  buildSafeAuditMetadata,
  evaluateShareGrantAccess,
  exportVerificationJson,
  exportVerificationMarkdown,
  getSourceVersionTimeline,
  overseasRuleVerificationStore,
  safeRouteOverseasRuleVerification,
  validateNoCredentialsOrSensitiveData,
} from '../services/overseasRuleVerificationService';
import {
  getOverseasVerificationConsent,
  issueStoredShareGrant,
  loadOverseasVerificationUserData,
  revokeAllOverseasRuleDataAndPurge,
  revokeStoredShareGrant,
  saveOverseasVerificationUserData,
  setOverseasVerificationConsent,
} from '../services/overseasRuleVerificationStorage';
import { purgeCitizenStorageOnConsentWithdrawal } from '../services/sensitiveStorageGuardService';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import './OverseasRuleVerificationPage.css';

const TAB_IDS = ['registry', 'diffs', 'checklist', 'privacy', 'review'];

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

function verificationBadgeClass(verification) {
  if (!verification || verification.suppressed) return 'orv-badge orv-badge--danger';
  if (verification.freshnessStatus === 'EXPIRING_SOON') return 'orv-badge orv-badge--warn';
  return 'orv-badge orv-badge--verified';
}

function translationBadgeClass(status) {
  if (status === TRANSLATION_PROVENANCE_STATUS.REVIEWED) return 'orv-badge orv-badge--verified';
  if (status === TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW) {
    return 'orv-badge orv-badge--warn';
  }
  return 'orv-badge orv-badge--info';
}

function renderRuleCard(rule, copy, lowBandwidthMode) {
  const { verification, sourceCitation, issuingAuthority } = rule;
  const translationLabel =
    rule.translationStatus === TRANSLATION_PROVENANCE_STATUS.REVIEWED
      ? copy.translationReviewed
      : rule.translationStatus === TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW
        ? copy.translationMachine
        : copy.translationFallback;

  return (
    <article
      key={rule.id}
      className={`orv-card ${verification.suppressed ? 'orv-card--suppressed' : ''}`}
      data-testid={`rule-card-${rule.id}`}
    >
      <div className="orv-card-header">
        <h3>{rule.title}</h3>
        <div className="orv-badges">
          <span className={verificationBadgeClass(verification)}>
            {verification.suppressed
              ? `SUPPRESSED (${verification.suppressionReasons.join(', ')})`
              : `${verification.freshnessStatus} • ${sourceCitation?.reviewerStatus}`}
          </span>
          <span className="orv-badge orv-badge--info">Impact: {rule.impactLevel}</span>
          <span className={translationBadgeClass(rule.translationStatus)}>{translationLabel}</span>
        </div>
      </div>

      <p>{rule.explanation}</p>
      <p>
        <strong>Canonical Term:</strong> {rule.legalTermPreserved}
      </p>

      <div
        className={`orv-actionable-box ${
          verification.suppressed ? 'orv-actionable-box--suppressed' : ''
        }`}
        data-testid={`actionable-${rule.id}`}
      >
        {rule.actionableNotice}
      </div>

      {sourceCitation && (
        <div className="orv-meta-grid">
          <div>
            <strong>Issuing Authority:</strong> {issuingAuthority?.name || 'Unknown'}
          </div>
          <div>
            <strong>Effective Date:</strong> {sourceCitation.effectiveDate}
          </div>
          <div>
            <strong>Last Checked:</strong> {sourceCitation.lastCheckedAt}
          </div>
          <div>
            <strong>Last Verified:</strong> {sourceCitation.lastVerifiedAt}
          </div>
          <div>
            <strong>Version:</strong> {sourceCitation.version}
          </div>
          <div>
            <strong>Link Health:</strong> {sourceCitation.linkHealth}
          </div>
          <div>
            <strong>Primary Source:</strong>{' '}
            {sourceCitation.canonicalUrl ? (
              <a href={sourceCitation.canonicalUrl} target="_blank" rel="noopener noreferrer">
                {sourceCitation.canonicalUrl}
              </a>
            ) : (
              'Unavailable'
            )}
          </div>
        </div>
      )}

      {issuingAuthority?.boundaryNotice && (
        <p className="orv-subtitle">
          <small>{issuingAuthority.boundaryNotice}</small>
        </p>
      )}

      {rule.timeline?.reviewerNotes?.length > 0 && (
        <details open={!lowBandwidthMode}>
          <summary>
            Reviewer Notes ({rule.timeline.reviewerNotes.length}) &amp; Version History (
            {rule.timeline.versionHistory.length})
          </summary>
          <ul>
            {rule.timeline.reviewerNotes.map((note, idx) => (
              <li key={`${rule.id}-note-${idx}`}>
                <strong>{note.authorRole}</strong> ({note.reviewedAt}, {note.decision}): {note.note}
              </li>
            ))}
          </ul>
        </details>
      )}
    </article>
  );
}

export default function OverseasRuleVerificationPage({
  store = overseasRuleVerificationStore,
  storage: injectedStorage,
  initialOnline,
  initialLowBandwidth = false,
  initialPlainLanguage = true,
  initialCountry = 'AE',
  initialLanguage = 'en',
  initialCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
  initialError = '',
} = {}) {
  const langCtx = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const activeStorage = injectedStorage !== undefined ? injectedStorage : browserStorage();
  const actorId = auth?.user?.id || 'citizen_anon';

  const [liveOnline, setLiveOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setLiveOnline(true);
    const onOffline = () => setLiveOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const isOnline = initialOnline !== undefined ? Boolean(initialOnline) : liveOnline;

  const initialSaved = useMemo(
    () =>
      loadOverseasVerificationUserData({
        storage: activeStorage,
        actorId,
        now: `${initialReferenceDate}T12:00:00.000Z`,
      }),
    [activeStorage, actorId, initialReferenceDate]
  );

  const [selectedCountry, setSelectedCountry] = useState(
    () => initialSaved.data?.countryCode || initialCountry
  );
  const [selectedLanguage, setSelectedLanguage] = useState(
    () => initialSaved.data?.languageCode || initialLanguage || langCtx?.language || 'en'
  );
  const [selectedCategory, setSelectedCategory] = useState(
    () => initialSaved.data?.serviceCategory || initialCategory
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [plainLanguage, setPlainLanguage] = useState(Boolean(initialPlainLanguage));
  const [lowBandwidthMode, setLowBandwidthMode] = useState(Boolean(initialLowBandwidth));
  const [activeTab, setActiveTab] = useState('registry');
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [validationError, setValidationError] = useState('');
  const [pageError] = useState(initialError);

  const [consentState, setConsentState] = useState(() =>
    getOverseasVerificationConsent({
      storage: activeStorage,
      actorId,
      now: `${initialReferenceDate}T12:00:00.000Z`,
    })
  );
  const [retentionDays, setRetentionDays] = useState(
    () => consentState.retentionDays || DEFAULT_RETENTION_DAYS
  );
  const [shareOptIn, setShareOptIn] = useState(() => Boolean(consentState.shareOptIn));
  const [checklistProgress, setChecklistProgress] = useState(
    () => initialSaved.data?.checklistProgress || {}
  );
  const [prepNotes, setPrepNotes] = useState(() => initialSaved.data?.prepNotes || '');
  const [shareGrants, setShareGrants] = useState(() => initialSaved.data?.shareGrants || []);
  const [shareScope, setShareScope] = useState(SHARE_SCOPES.CHECKLIST_ONLY);
  const [shareTtlHours, setShareTtlHours] = useState(24);

  const [selectedDiffSourceId, setSelectedDiffSourceId] = useState('src-ae-mohre-contract');
  const [storeRevision, setStoreRevision] = useState(0);

  // Governance / Human Review inputs
  const [proposalSourceId, setProposalSourceId] = useState('src-ae-mohre-contract');
  const [proposalFieldKey, setProposalFieldKey] = useState('contractVerificationChannel');
  const [proposalFieldValue, setProposalFieldValue] = useState('');
  const [proposalCircularRef, setProposalCircularRef] = useState('');
  const [proposalEffectiveDate, setProposalEffectiveDate] = useState(initialReferenceDate);
  const [proposalSummary, setProposalSummary] = useState('');
  const [proposalImpact, setProposalImpact] = useState('HIGH');

  const [issueSourceId, setIssueSourceId] = useState('src-sa-mofa-stale');
  const [issueType, setIssueType] = useState(REVIEW_QUEUE_TYPES.STALE_SOURCE);
  const [issueSummary, setIssueSummary] = useState('');
  const [issueCircularRef, setIssueCircularRef] = useState('');

  const [reviewerRole, setReviewerRole] = useState(ALLOWED_REVIEWER_ROLES[1]);
  const [reviewRationale, setReviewRationale] = useState('');
  const [rollbackTargetVersion, setRollbackTargetVersion] = useState('1.0.0');
  const [rollbackCircularRef, setRollbackCircularRef] = useState('');
  const [rollbackRationale, setRollbackRationale] = useState('');

  const tabRefs = useRef([]);

  const routed = useMemo(() => {
    void storeRevision;
    if (pageError) {
      return {
        ...safeRouteOverseasRuleVerification({
          countryCode: selectedCountry,
          languageCode: selectedLanguage,
          serviceCategory: selectedCategory,
          isOnline,
          lowBandwidthMode,
          plainLanguage,
          referenceDate: initialReferenceDate,
          store,
        }),
        workflowState: WORKFLOW_STATES.ERROR,
        statusBanners: [
          {
            severity: 'error',
            code: WORKFLOW_STATES.ERROR,
            message: pageError,
          },
        ],
      };
    }
    return safeRouteOverseasRuleVerification({
      countryCode: selectedCountry,
      languageCode: selectedLanguage,
      serviceCategory: selectedCategory,
      searchQuery,
      isOnline,
      lowBandwidthMode,
      plainLanguage,
      referenceDate: initialReferenceDate,
      store,
    });
  }, [
    storeRevision,
    pageError,
    selectedCountry,
    selectedLanguage,
    selectedCategory,
    searchQuery,
    isOnline,
    lowBandwidthMode,
    plainLanguage,
    initialReferenceDate,
    store,
  ]);

  const sourcesList = useMemo(() => {
    void storeRevision;
    return store.listSources();
  }, [store, storeRevision]);

  const selectedSourceTimeline = useMemo(() => {
    void storeRevision;
    return getSourceVersionTimeline(selectedDiffSourceId, store.getSourcesMap());
  }, [store, selectedDiffSourceId, storeRevision]);

  const reviewQueue = useMemo(() => {
    void storeRevision;
    return store.listReviewQueue();
  }, [store, storeRevision]);

  const copy = routed.uiCopy;

  const publicShareQuery = useMemo(
    () =>
      buildPublicShareUrlQueryString({
        country: selectedCountry,
        lang: selectedLanguage,
        cat: selectedCategory,
        lowBw: lowBandwidthMode ? '1' : '',
        plain: plainLanguage ? '1' : '0',
        tab: activeTab,
      }),
    [selectedCountry, selectedLanguage, selectedCategory, lowBandwidthMode, plainLanguage, activeTab]
  );

  function announce(msg) {
    setLiveAnnouncement(msg);
  }

  function persistIfConsented(nextOverrides = {}) {
    const nextData = {
      countryCode: nextOverrides.countryCode ?? selectedCountry,
      languageCode: nextOverrides.languageCode ?? selectedLanguage,
      serviceCategory: nextOverrides.serviceCategory ?? selectedCategory,
      checklistProgress: nextOverrides.checklistProgress ?? checklistProgress,
      prepNotes: nextOverrides.prepNotes ?? prepNotes,
      shareGrants: nextOverrides.shareGrants ?? shareGrants,
    };

    const safety = validateNoCredentialsOrSensitiveData(nextData);
    if (!safety.valid) {
      setValidationError(
        `Blocked local input containing prohibited sensitive data (${safety.violations.join(', ')}). Never enter passwords, OTPs, Aadhaar, PAN, passport numbers, or ID scans.`
      );
      return false;
    }
    setValidationError('');

    if (consentState.status !== CONSENT_STATUS.ACTIVE) return true;

    const saved = saveOverseasVerificationUserData({
      userData: nextData,
      storage: activeStorage,
      actorId,
      now: `${initialReferenceDate}T12:00:00.000Z`,
    });
    if (!saved.saved) {
      setValidationError(saved.reason || 'Could not persist local data.');
      return false;
    }
    return true;
  }

  function handleToggleConsent(nextGranted) {
    setValidationError('');
    if (!nextGranted) {
      revokeAllOverseasRuleDataAndPurge({
        storage: activeStorage,
        actorId,
        now: `${initialReferenceDate}T12:00:00.000Z`,
      });
      if (activeStorage) purgeCitizenStorageOnConsentWithdrawal(activeStorage);
      setConsentState({
        ...getOverseasVerificationConsent({ storage: activeStorage, actorId }),
        status: CONSENT_STATUS.REVOKED,
      });
      setShareOptIn(false);
      setChecklistProgress({});
      setPrepNotes('');
      setShareGrants([]);
      announce('Local storage consent revoked and all local data purged.');
      return;
    }

    const res = setOverseasVerificationConsent({
      granted: true,
      shareOptIn,
      retentionDays,
      storage: activeStorage,
      actorId,
      now: `${initialReferenceDate}T12:00:00.000Z`,
    });
    setConsentState(res.consent);
    persistIfConsented();
    announce(`Consent granted for ${res.consent.retentionDays} days.`);
  }

  function handleToggleShareOptIn(nextShareOptIn) {
    setShareOptIn(nextShareOptIn);
    if (consentState.status === CONSENT_STATUS.ACTIVE) {
      const res = setOverseasVerificationConsent({
        granted: true,
        shareOptIn: nextShareOptIn,
        retentionDays,
        storage: activeStorage,
        actorId,
        now: `${initialReferenceDate}T12:00:00.000Z`,
      });
      setConsentState(res.consent);
      announce(nextShareOptIn ? 'Opt-in sharing enabled.' : 'Opt-in sharing disabled.');
    }
  }

  function handleCreateShareGrant() {
    setValidationError('');
    const res = issueStoredShareGrant({
      scope: shareScope,
      ttlHours: shareTtlHours,
      storage: activeStorage,
      actorId,
      now: `${initialReferenceDate}T12:00:00.000Z`,
    });
    if (!res.issued) {
      setValidationError(
        res.reason === 'CONSENT_REQUIRED'
          ? 'Grant local storage consent before creating a revocable share grant.'
          : 'Enable opt-in sharing before generating a revocable share grant.'
      );
      return;
    }
    setShareGrants(res.data?.shareGrants || []);
    announce(`Issued ${res.grant.scope} share grant expiring at ${res.grant.expiresAt}.`);
  }

  function handleRevokeShareGrant(grantId) {
    const res = revokeStoredShareGrant({
      grantId,
      storage: activeStorage,
      actorId,
      now: `${initialReferenceDate}T12:00:00.000Z`,
    });
    if (res.revoked) {
      setShareGrants(res.data?.shareGrants || []);
      announce(`Revoked share grant ${grantId}.`);
    }
  }

  function handleChecklistToggle(itemId, checked) {
    const nextProgress = { ...checklistProgress, [itemId]: checked };
    setChecklistProgress(nextProgress);
    persistIfConsented({ checklistProgress: nextProgress });
  }

  function handleNotesChange(value) {
    const trimmed = value.slice(0, MAX_NOTE_LENGTH);
    const safety = validateNoCredentialsOrSensitiveData({ prepNotes: trimmed });
    if (!safety.valid) {
      setValidationError(
        `Rejected note containing sensitive pattern (${safety.violations.join(', ')}).`
      );
      return;
    }
    setValidationError('');
    setPrepNotes(trimmed);
  }

  function handleSaveNotes() {
    if (consentState.status !== CONSENT_STATUS.ACTIVE) {
      setValidationError('Opt in to local storage consent under the Privacy tab to save notes.');
      return;
    }
    if (persistIfConsented({ prepNotes })) {
      announce('Saved minimised preparation notes locally.');
    }
  }

  function handleExport(format) {
    setValidationError('');
    try {
      const summary = buildPrintableVerificationSummary({
        routedResult: routed,
        checklistProgress,
        prepNotes,
      });
      if (format === 'md') {
        triggerDownload(
          `overseas-rule-verification-${routed.country.code.toLowerCase()}.md`,
          exportVerificationMarkdown(summary),
          'text/markdown;charset=utf-8'
        );
      } else {
        triggerDownload(
          `overseas-rule-verification-${routed.country.code.toLowerCase()}.json`,
          exportVerificationJson(summary),
          'application/json;charset=utf-8'
        );
      }
      const auditMeta = buildSafeAuditMetadata({
        action: `EXPORT_${format.toUpperCase()}`,
        countryCode: routed.country.code,
        languageCode: routed.language.code,
        serviceCategory: selectedCategory,
        workflowState: routed.workflowState,
        itemCount: summary.checklist.length,
      });
      announce(`Exported ${auditMeta.action} summary cleanly.`);
    } catch (err) {
      setValidationError(err.message);
    }
  }

  function handleSubmitRuleProposal(e) {
    e.preventDefault();
    setValidationError('');
    try {
      const existing = store.getSource(proposalSourceId);
      const baseSnap =
        existing?.versionHistory?.[existing.versionHistory.length - 1]?.ruleSnapshot || {};
      const res = store.submitRuleChangeProposal({
        sourceId: proposalSourceId,
        proposedSnapshot: {
          ...baseSnap,
          [proposalFieldKey.trim() || 'amendedClause']: proposalFieldValue.trim(),
        },
        circularRef: proposalCircularRef,
        effectiveDate: proposalEffectiveDate,
        changeSummary: proposalSummary,
        impactLevel: proposalImpact,
        submitterRole: 'policy_moderator',
        submittedAt: initialReferenceDate,
      });
      setStoreRevision((v) => v + 1);
      setProposalFieldValue('');
      setProposalCircularRef('');
      setProposalSummary('');
      announce(
        res.requiresHumanReview
          ? `High-impact rule change queued for human review (${res.queueItem.id}).`
          : `Updated source ${proposalSourceId} cleanly.`
      );
    } catch (err) {
      setValidationError(err.message);
    }
  }

  function handleSubmitIssueReport(e) {
    e.preventDefault();
    setValidationError('');
    try {
      const res = store.submitVerificationIssueReport({
        sourceId: issueSourceId,
        type: issueType,
        summary: issueSummary,
        circularRef: issueCircularRef,
        actorRole: 'citizen',
        submittedAt: initialReferenceDate,
      });
      setStoreRevision((v) => v + 1);
      setIssueSummary('');
      setIssueCircularRef('');
      announce(
        res.duplicate
          ? 'Duplicate pending verification report already exists.'
          : `Submitted ${res.queueItem.type} report to human review queue.`
      );
    } catch (err) {
      setValidationError(err.message);
    }
  }

  function handleReviewDecision(reviewId, decision) {
    setValidationError('');
    try {
      const res = store.reviewQueueDecision({
        reviewId,
        decision,
        reviewerRole,
        rationale: reviewRationale,
        reviewedAt: initialReferenceDate,
      });
      setStoreRevision((v) => v + 1);
      setReviewRationale('');
      announce(`Recorded ${decision} decision for ${res.source.id} (v${res.source.version}).`);
    } catch (err) {
      setValidationError(err.message);
    }
  }

  function handleRollback(e) {
    e.preventDefault();
    setValidationError('');
    try {
      const updated = store.rollbackSourceToHistoricalVersion({
        sourceId: selectedDiffSourceId,
        targetVersion: rollbackTargetVersion,
        reviewerRole,
        circularRef: rollbackCircularRef,
        rationale: rollbackRationale,
        reviewedAt: initialReferenceDate,
      });
      setStoreRevision((v) => v + 1);
      setRollbackCircularRef('');
      setRollbackRationale('');
      announce(
        `Non-destructive rollback created new version ${updated.version} restoring ${rollbackTargetVersion}.`
      );
    } catch (err) {
      setValidationError(err.message);
    }
  }

  function handleTabKeyDown(e, index) {
    let nextIndex = null;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = TAB_IDS.length - 1;

    if (nextIndex !== null) {
      e.preventDefault();
      const nextId = TAB_IDS[nextIndex];
      setActiveTab(nextId);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  const diffPreview = selectedSourceTimeline?.latestDiff;

  return (
    <div
      className={`orv-page ${lowBandwidthMode ? 'orv-low-bw' : ''}`}
      lang={routed.effectiveUiLanguage}
      dir={routed.language.direction || 'ltr'}
    >
      <div className="orv-container">
        <div className="orv-sr-live" aria-live="polite" role="status">
          {liveAnnouncement}
        </div>

        <header className="orv-header">
          <span className="orv-eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p className="orv-subtitle">{copy.subtitle}</p>

          <div className="orv-toolbar" role="region" aria-label="Connectivity and display controls">
            <span
              className={`orv-net-pill ${isOnline ? 'orv-net-pill--online' : 'orv-net-pill--offline'}`}
              data-testid="network-status-pill"
            >
              {isOnline ? copy.onlineLabel : copy.offlineLabel}
            </span>

            <span className="orv-state-pill" data-testid="workflow-state-pill">
              State: {routed.workflowState}
            </span>

            <label className="orv-control-inline">
              <input
                type="checkbox"
                checked={plainLanguage}
                onChange={(e) => setPlainLanguage(e.target.checked)}
              />
              <span>{copy.plainModeLabel}</span>
            </label>

            <label className="orv-control-inline">
              <input
                type="checkbox"
                checked={lowBandwidthMode}
                onChange={(e) => setLowBandwidthMode(e.target.checked)}
              />
              <span>{copy.lowBwLabel}</span>
            </label>
          </div>
        </header>

        <section aria-label="Authoritative and privacy notices">
          <div className="orv-alert orv-alert--guardrail" role="note">
            {routed.authoritativeBoundaryNotice}
          </div>
          <div className="orv-alert orv-alert--privacy" role="note">
            {routed.privacyMinimisationNotice}
          </div>

          {routed.statusBanners.map((banner, idx) => (
            <div
              key={`${banner.code}-${idx}`}
              className={`orv-alert orv-alert--${banner.severity}`}
              role={banner.severity === 'error' ? 'alert' : 'status'}
              data-testid={`banner-${banner.code}`}
            >
              {banner.message}
            </div>
          ))}

          {validationError && (
            <div className="orv-alert orv-alert--error" role="alert" data-testid="validation-error">
              {validationError}
            </div>
          )}
        </section>

        <section className="orv-filters" aria-label="Country, language, and service filters">
          <div className="orv-field">
            <label htmlFor="orv-country-select">{copy.countryLabel}</label>
            <select
              id="orv-country-select"
              value={selectedCountry}
              onChange={(e) => {
                setSelectedCountry(e.target.value);
                persistIfConsented({ countryCode: e.target.value });
              }}
            >
              {Object.values(COUNTRY_MODELS).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.nativeNames?.[routed.effectiveUiLanguage] || c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>

          <div className="orv-field">
            <label htmlFor="orv-language-select">{copy.languageLabel}</label>
            <select
              id="orv-language-select"
              value={selectedLanguage}
              onChange={(e) => {
                setSelectedLanguage(e.target.value);
                persistIfConsented({ languageCode: e.target.value });
              }}
            >
              {Object.values(LANGUAGE_MODELS).map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName} ({l.name})
                </option>
              ))}
            </select>
          </div>

          <div className="orv-field">
            <label htmlFor="orv-category-select">{copy.categoryLabel}</label>
            <select
              id="orv-category-select"
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                persistIfConsented({ serviceCategory: e.target.value });
              }}
            >
              {Object.values(SERVICE_CATEGORIES).map((cat) => (
                <option key={cat} value={cat}>
                  {SERVICE_CATEGORY_LABELS[cat]?.[routed.effectiveUiLanguage] ||
                    SERVICE_CATEGORY_LABELS[cat]?.en ||
                    cat}
                </option>
              ))}
            </select>
          </div>

          <div className="orv-field">
            <label htmlFor="orv-search-input">{copy.searchLabel}</label>
            <input
              id="orv-search-input"
              type="search"
              value={searchQuery}
              placeholder={copy.searchPlaceholder}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </section>

        <div className="orv-tablist" role="tablist" aria-label="Rule Verification Sections">
          {TAB_IDS.map((tabId, index) => (
            <button
              key={tabId}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`orv-tab-${tabId}`}
              aria-selected={activeTab === tabId}
              aria-controls={`orv-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className="orv-tab"
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>

        <section
          id="orv-panel-registry"
          role="tabpanel"
          aria-labelledby="orv-tab-registry"
          hidden={activeTab !== 'registry'}
        >
          {activeTab === 'registry' && (
            <div className="orv-layers-grid">
              <div className="orv-alert orv-alert--info" role="note">
                <strong>Country Context ({routed.country.code}):</strong>{' '}
                {routed.country.portalDisclaimer}
              </div>

              <section className="orv-layer-section" data-testid="layer-indian">
                <h2>{copy.layerIndian}</h2>
                {routed.layers.indianRules.length === 0 ? (
                  <p>No Indian authority rules match your current filter.</p>
                ) : (
                  <div className="orv-card-list">
                    {routed.layers.indianRules.map((rule) =>
                      renderRuleCard(rule, copy, lowBandwidthMode)
                    )}
                  </div>
                )}
              </section>

              <section className="orv-layer-section" data-testid="layer-destination">
                <h2>{copy.layerDestination}</h2>
                {routed.layers.destinationRules.length === 0 ? (
                  <p data-testid="empty-destination-rules">
                    No destination-country government rules are available for this corridor/filter.
                    Foreign rules are never fabricated.
                  </p>
                ) : (
                  <div className="orv-card-list">
                    {routed.layers.destinationRules.map((rule) =>
                      renderRuleCard(rule, copy, lowBandwidthMode)
                    )}
                  </div>
                )}
              </section>

              <section className="orv-layer-section" data-testid="layer-third-party">
                <h2>{copy.layerThirdParty}</h2>
                {routed.layers.thirdPartyPolicies.length === 0 ? (
                  <p>No third-party provider policies match your current filter.</p>
                ) : (
                  <div className="orv-card-list">
                    {routed.layers.thirdPartyPolicies.map((rule) =>
                      renderRuleCard(rule, copy, lowBandwidthMode)
                    )}
                  </div>
                )}
              </section>
            </div>
          )}
        </section>

        <section
          id="orv-panel-diffs"
          role="tabpanel"
          aria-labelledby="orv-tab-diffs"
          hidden={activeTab !== 'diffs'}
        >
          {activeTab === 'diffs' && (
            <div className="orv-layer-section">
              <h2>Rule Change Diffs &amp; Immutable Version History</h2>
              <div className="orv-alert orv-alert--info" role="note">
                {routed.retroactiveSafeguardNotice}
              </div>

              <div className="orv-field">
                <label htmlFor="orv-diff-source-select">Inspect Source Version Timeline</label>
                <select
                  id="orv-diff-source-select"
                  value={selectedDiffSourceId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedDiffSourceId(nextId);
                    const nextSrc = store.getSource(nextId);
                    if (nextSrc?.versionHistory?.[0]) {
                      setRollbackTargetVersion(nextSrc.versionHistory[0].version);
                    }
                  }}
                >
                  {sourcesList.map((src) => (
                    <option key={src.id} value={src.id}>
                      [{src.jurisdictionCode}] {src.title} (v{src.version} • {src.reviewerStatus})
                    </option>
                  ))}
                </select>
              </div>

              {selectedSourceTimeline && (
                <div>
                  <h3>
                    Change Diff: {selectedSourceTimeline.comparisonLabel} (
                    {selectedSourceTimeline.reviewerStatus})
                  </h3>

                  {diffPreview && (
                    <div data-testid="source-diff-viewer">
                      <p>
                        Added: {diffPreview.summary.addedCount} • Modified:{' '}
                        {diffPreview.summary.modifiedCount} • Removed:{' '}
                        {diffPreview.summary.removedCount} • Unchanged:{' '}
                        {diffPreview.summary.unchangedCount}
                      </p>

                      {diffPreview.added.map((d) => (
                        <div key={`add-${d.field}`} className="orv-diff-item orv-diff-item--added">
                          <strong>[ADDED] {d.field}:</strong> {d.currentValue}
                        </div>
                      ))}
                      {diffPreview.modified.map((d) => (
                        <div
                          key={`mod-${d.field}`}
                          className="orv-diff-item orv-diff-item--modified"
                        >
                          <strong>[MODIFIED] {d.field}:</strong>{' '}
                          <span>Previous: {d.previousValue}</span> →{' '}
                          <span>Current: {d.currentValue}</span>
                        </div>
                      ))}
                      {diffPreview.removed.map((d) => (
                        <div key={`rem-${d.field}`} className="orv-diff-item orv-diff-item--removed">
                          <strong>[REMOVED] {d.field}:</strong> {d.previousValue}
                        </div>
                      ))}
                    </div>
                  )}

                  <h3>Immutable Historical Snapshots</h3>
                  <ul data-testid="version-history-list">
                    {selectedSourceTimeline.versionHistory.map((snap) => (
                      <li key={snap.version}>
                        <strong>v{snap.version}</strong> ({snap.reviewerStatus}) — Circular:{' '}
                        {snap.circularRef} • Effective: {snap.effectiveDate} • Checked:{' '}
                        {snap.lastCheckedAt} • Verified: {snap.lastVerifiedAt}
                        <div>{snap.changeSummary}</div>
                      </li>
                    ))}
                  </ul>

                  <form onSubmit={handleRollback} className="orv-no-print">
                    <h3>Non-Destructive Historical Version Rollback</h3>
                    <p>
                      Creates a new incremented version restoring a prior verified snapshot without
                      overwriting historical records.
                    </p>
                    <div className="orv-filters">
                      <div className="orv-field">
                        <label htmlFor="orv-rollback-version">Target Historical Version</label>
                        <select
                          id="orv-rollback-version"
                          value={rollbackTargetVersion}
                          onChange={(e) => setRollbackTargetVersion(e.target.value)}
                        >
                          {selectedSourceTimeline.versionHistory.map((snap) => (
                            <option key={snap.version} value={snap.version}>
                              v{snap.version} ({snap.circularRef})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="orv-field">
                        <label htmlFor="orv-rollback-circular">Superseding Circular Ref</label>
                        <input
                          id="orv-rollback-circular"
                          value={rollbackCircularRef}
                          onChange={(e) => setRollbackCircularRef(e.target.value)}
                          placeholder="e.g., MEA-CANCEL-2026-12"
                        />
                      </div>
                      <div className="orv-field">
                        <label htmlFor="orv-rollback-rationale">Rollback Rationale</label>
                        <input
                          id="orv-rollback-rationale"
                          value={rollbackRationale}
                          onChange={(e) => setRollbackRationale(e.target.value)}
                          placeholder="Cite superseding official notice"
                        />
                      </div>
                    </div>
                    <button type="submit" className="orv-btn orv-btn--primary">
                      Restore Version as New Snapshot
                    </button>
                  </form>
                </div>
              )}

              <h3>Plain-Language Legal &amp; Governance Glossary</h3>
              <ul>
                {routed.glossary.map((g) => (
                  <li key={g.id}>
                    <strong>{g.term}:</strong> {g.definition}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section
          id="orv-panel-checklist"
          role="tabpanel"
          aria-labelledby="orv-tab-checklist"
          hidden={activeTab !== 'checklist'}
        >
          {activeTab === 'checklist' && (
            <div className="orv-layer-section">
              <h2>Printable Preparation Checklist &amp; Change Impact</h2>
              <div className="orv-btn-row">
                <button
                  type="button"
                  className="orv-btn orv-btn--primary"
                  onClick={() => typeof window !== 'undefined' && window.print?.()}
                >
                  {copy.printBtn}
                </button>
                <button type="button" className="orv-btn" onClick={() => handleExport('md')}>
                  {copy.exportMdBtn}
                </button>
                <button type="button" className="orv-btn" onClick={() => handleExport('json')}>
                  {copy.exportJsonBtn}
                </button>
              </div>

              {routed.checklist.map((item) => (
                <div key={item.id} className="orv-checklist-item">
                  <label className="orv-checklist-label">
                    <input
                      type="checkbox"
                      checked={Boolean(checklistProgress[item.id])}
                      onChange={(e) => handleChecklistToggle(item.id, e.target.checked)}
                    />
                    <span>{item.label}</span>
                  </label>
                  <div className="orv-badges">
                    <span className="orv-badge orv-badge--info">{item.impactBadge}</span>
                    {item.circularRef && (
                      <span className="orv-badge orv-badge--warn">{item.circularRef}</span>
                    )}
                  </div>
                  <small>{item.impactDescription}</small>
                </div>
              ))}

              <div className="orv-field">
                <label htmlFor="orv-prep-notes">
                  Minimised Non-PII Preparation Notes ({prepNotes.length}/{MAX_NOTE_LENGTH})
                </label>
                <textarea
                  id="orv-prep-notes"
                  rows={3}
                  value={prepNotes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  placeholder="Optional non-sensitive reminders only (no passport numbers, OTPs, Aadhaar, emails, or phones)"
                />
              </div>
              <div className="orv-btn-row">
                <button type="button" className="orv-btn" onClick={handleSaveNotes}>
                  Save Notes Locally (Consent Required)
                </button>
              </div>
            </div>
          )}
        </section>

        <section
          id="orv-panel-privacy"
          role="tabpanel"
          aria-labelledby="orv-tab-privacy"
          hidden={activeTab !== 'privacy'}
        >
          {activeTab === 'privacy' && (
            <div className="orv-layer-section">
              <h2>Privacy, Consent, Retention &amp; Revocable Sharing</h2>
              <p>
                <strong>Consent Status:</strong>{' '}
                <span data-testid="consent-status-value">{consentState.status}</span>
                {consentState.expiresAt && ` (Expires: ${consentState.expiresAt})`}
              </p>

              <div className="orv-filters">
                <div className="orv-field">
                  <label htmlFor="orv-retention-select">Retention Window</label>
                  <select
                    id="orv-retention-select"
                    value={retentionDays}
                    onChange={(e) => setRetentionDays(Number(e.target.value))}
                  >
                    {ALLOWED_RETENTION_DAYS.map((days) => (
                      <option key={days} value={days}>
                        {days} days
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="orv-btn-row">
                <button
                  type="button"
                  className="orv-btn orv-btn--primary"
                  onClick={() => handleToggleConsent(true)}
                >
                  Grant Local Storage Consent
                </button>
                <button
                  type="button"
                  className="orv-btn orv-btn--danger"
                  onClick={() => handleToggleConsent(false)}
                >
                  Revoke Consent &amp; Purge All Local Data
                </button>
              </div>

              <hr />

              <h3>Opt-In Revocable Sharing</h3>
              <label className="orv-control-inline">
                <input
                  type="checkbox"
                  checked={shareOptIn}
                  onChange={(e) => handleToggleShareOptIn(e.target.checked)}
                />
                <span>Opt in to create time-bounded, revocable checklist share grants</span>
              </label>

              <div className="orv-filters">
                <div className="orv-field">
                  <label htmlFor="orv-share-scope">Share Scope</label>
                  <select
                    id="orv-share-scope"
                    value={shareScope}
                    onChange={(e) => setShareScope(e.target.value)}
                  >
                    <option value={SHARE_SCOPES.CHECKLIST_ONLY}>Checklist Progress Only</option>
                    <option value={SHARE_SCOPES.RULE_DIFF_SUMMARY}>
                      Checklist &amp; Rule Diff Summary
                    </option>
                  </select>
                </div>
                <div className="orv-field">
                  <label htmlFor="orv-share-ttl">Grant Expiry (Hours, 1–168)</label>
                  <input
                    id="orv-share-ttl"
                    type="number"
                    min={1}
                    max={168}
                    value={shareTtlHours}
                    onChange={(e) => setShareTtlHours(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="orv-btn-row">
                <button type="button" className="orv-btn" onClick={handleCreateShareGrant}>
                  Issue Revocable Share Grant
                </button>
              </div>

              <p>
                <strong>Sanitized Public URL Parameters:</strong>{' '}
                <code data-testid="sanitized-url-preview">{publicShareQuery || '?'}</code>
              </p>

              {shareGrants.length > 0 && (
                <ul data-testid="share-grants-list">
                  {shareGrants.map((grant) => {
                    const access = evaluateShareGrantAccess(grant, `${initialReferenceDate}T12:00:00.000Z`);
                    return (
                      <li key={grant.id}>
                        <strong>{grant.id}</strong> — Scope: {grant.scope} • Status: {access.status}{' '}
                        • Expires: {grant.expiresAt}{' '}
                        {access.allowed && (
                          <button
                            type="button"
                            className="orv-btn"
                            onClick={() => handleRevokeShareGrant(grant.id)}
                          >
                            Revoke Grant
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        <section
          id="orv-panel-review"
          role="tabpanel"
          aria-labelledby="orv-tab-review"
          hidden={activeTab !== 'review'}
        >
          {activeTab === 'review' && (
            <div className="orv-layer-section">
              <h2>Human Review Queue &amp; High-Impact Rule Governance</h2>

              <div className="orv-filters">
                <div className="orv-field">
                  <label htmlFor="orv-reviewer-role">Reviewer Role</label>
                  <select
                    id="orv-reviewer-role"
                    value={reviewerRole}
                    onChange={(e) => setReviewerRole(e.target.value)}
                  >
                    {ALLOWED_REVIEWER_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="orv-field">
                  <label htmlFor="orv-review-rationale">Mandatory Review Rationale</label>
                  <input
                    id="orv-review-rationale"
                    value={reviewRationale}
                    onChange={(e) => setReviewRationale(e.target.value)}
                    placeholder="Document official primary circular verification findings"
                  />
                </div>
              </div>

              <div className="orv-card-list" data-testid="review-queue-list">
                {reviewQueue.map((item) => (
                  <article key={item.id} className="orv-card">
                    <div className="orv-card-header">
                      <h3>
                        [{item.type}] {item.sourceId}
                      </h3>
                      <div className="orv-badges">
                        <span className="orv-badge orv-badge--info">{item.status}</span>
                        <span className="orv-badge orv-badge--warn">
                          Impact: {item.impactLevel}
                        </span>
                      </div>
                    </div>
                    <p>{item.summary}</p>
                    <p>
                      <small>
                        Circular: {item.circularRef} • Jurisdiction: {item.jurisdictionCode} •
                        Submitted: {item.submittedAt}
                      </small>
                    </p>
                    {item.status === REVIEW_QUEUE_STATUS.PENDING && (
                      <div className="orv-btn-row">
                        <button
                          type="button"
                          className="orv-btn orv-btn--primary"
                          onClick={() => handleReviewDecision(item.id, REVIEW_QUEUE_STATUS.APPROVED)}
                        >
                          Approve &amp; Verify
                        </button>
                        <button
                          type="button"
                          className="orv-btn"
                          onClick={() =>
                            handleReviewDecision(item.id, REVIEW_QUEUE_STATUS.CHANGES_REQUESTED)
                          }
                        >
                          Request Update
                        </button>
                        <button
                          type="button"
                          className="orv-btn orv-btn--danger"
                          onClick={() => handleReviewDecision(item.id, REVIEW_QUEUE_STATUS.REJECTED)}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </article>
                ))}
              </div>

              <hr />

              <form onSubmit={handleSubmitRuleProposal}>
                <h3>Propose Source Rule Change (High-Impact Changes Enter Human Review)</h3>
                <div className="orv-filters">
                  <div className="orv-field">
                    <label htmlFor="orv-prop-source">Target Source</label>
                    <select
                      id="orv-prop-source"
                      value={proposalSourceId}
                      onChange={(e) => setProposalSourceId(e.target.value)}
                    >
                      {Object.values(SOURCE_REGISTRY).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id} — {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-prop-field">Rule Snapshot Clause Key</label>
                    <input
                      id="orv-prop-field"
                      value={proposalFieldKey}
                      onChange={(e) => setProposalFieldKey(e.target.value)}
                    />
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-prop-value">Updated Clause Text</label>
                    <input
                      id="orv-prop-value"
                      value={proposalFieldValue}
                      onChange={(e) => setProposalFieldValue(e.target.value)}
                      placeholder="New verified requirement summary"
                    />
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-prop-circular">Official Circular Ref</label>
                    <input
                      id="orv-prop-circular"
                      value={proposalCircularRef}
                      onChange={(e) => setProposalCircularRef(e.target.value)}
                      placeholder="e.g., MOHRE-CIRC-2026-12"
                    />
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-prop-date">Effective Date</label>
                    <input
                      id="orv-prop-date"
                      type="date"
                      value={proposalEffectiveDate}
                      onChange={(e) => setProposalEffectiveDate(e.target.value)}
                    />
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-prop-impact">Impact Level</label>
                    <select
                      id="orv-prop-impact"
                      value={proposalImpact}
                      onChange={(e) => setProposalImpact(e.target.value)}
                    >
                      <option value="HIGH">HIGH (Requires Human Review)</option>
                      <option value="MEDIUM">MEDIUM</option>
                      <option value="LOW">LOW</option>
                    </select>
                  </div>
                </div>
                <div className="orv-field">
                  <label htmlFor="orv-prop-summary">Change Summary</label>
                  <input
                    id="orv-prop-summary"
                    value={proposalSummary}
                    onChange={(e) => setProposalSummary(e.target.value)}
                    placeholder="Explain what changed in the official notice"
                  />
                </div>
                <div className="orv-btn-row">
                  <button type="submit" className="orv-btn orv-btn--primary">
                    Submit Rule Change Proposal
                  </button>
                </div>
              </form>

              <hr />

              <form onSubmit={handleSubmitIssueReport}>
                <h3>Report Stale, Conflicting, or Broken Official Source</h3>
                <div className="orv-filters">
                  <div className="orv-field">
                    <label htmlFor="orv-issue-source">Source</label>
                    <select
                      id="orv-issue-source"
                      value={issueSourceId}
                      onChange={(e) => setIssueSourceId(e.target.value)}
                    >
                      {Object.values(SOURCE_REGISTRY).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id} — {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-issue-type">Issue Type</label>
                    <select
                      id="orv-issue-type"
                      value={issueType}
                      onChange={(e) => setIssueType(e.target.value)}
                    >
                      <option value={REVIEW_QUEUE_TYPES.STALE_SOURCE}>STALE_SOURCE</option>
                      <option value={REVIEW_QUEUE_TYPES.BROKEN_LINK}>BROKEN_LINK</option>
                      <option value={REVIEW_QUEUE_TYPES.CONFLICTING_SOURCE}>
                        CONFLICTING_SOURCE
                      </option>
                      <option value={REVIEW_QUEUE_TYPES.CORRECTION_REPORT}>
                        CORRECTION_REPORT
                      </option>
                    </select>
                  </div>
                  <div className="orv-field">
                    <label htmlFor="orv-issue-circular">Reference / Circular (Optional)</label>
                    <input
                      id="orv-issue-circular"
                      value={issueCircularRef}
                      onChange={(e) => setIssueCircularRef(e.target.value)}
                    />
                  </div>
                </div>
                <div className="orv-field">
                  <label htmlFor="orv-issue-summary">Observation Summary (No PII/Credentials)</label>
                  <input
                    id="orv-issue-summary"
                    value={issueSummary}
                    onChange={(e) => setIssueSummary(e.target.value)}
                    placeholder="Describe stale date, broken link, or conflicting policy"
                  />
                </div>
                <div className="orv-btn-row">
                  <button type="submit" className="orv-btn">
                    Submit Verification Report
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
