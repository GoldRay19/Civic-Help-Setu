import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALLOWED_RETENTION_DAYS,
  CONSENT_STATUS,
  COUNTRY_MODELS,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_RETENTION_DAYS,
  LANGUAGE_MODELS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPES,
  RULE_LAYERS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  SHARE_SCOPES,
  TRANSLATION_PROVENANCE_STATUS,
  WORKFLOW_STATES,
} from '../data/internationalServicesAccessData';
import {
  ALLOWED_REVIEWER_ROLES,
  buildPrintableChecklistSummary,
  buildSafeAuditMetadata,
  evaluateShareGrantAccess,
  exportChecklistJson,
  exportChecklistMarkdown,
  internationalServicesReviewStore,
  safeRouteInternationalService,
  validateNoCredentialsOrSensitiveData,
} from '../services/internationalServicesAccessService';
import {
  getInternationalAccessConsent,
  issueStoredShareGrant,
  loadInternationalUserData,
  revokeAllInternationalAccessAndPurge,
  revokeStoredShareGrant,
  saveInternationalUserData,
  setInternationalAccessConsent,
} from '../services/internationalServicesAccessStorage';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import './InternationalServicesAccessPage.css';

const TAB_IDS = ['guidance', 'checklist', 'glossary', 'privacy', 'review'];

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

function provenanceBadgeClass(status) {
  if (status === TRANSLATION_PROVENANCE_STATUS.REVIEWED) return 'isa-badge isa-badge--reviewed';
  if (status === TRANSLATION_PROVENANCE_STATUS.MACHINE_TRANSLATED_NEEDS_REVIEW) {
    return 'isa-badge isa-badge--machine';
  }
  return 'isa-badge isa-badge--fallback';
}

export default function InternationalServicesAccessPage({
  store = internationalServicesReviewStore,
  storage = browserStorage(),
  initialOnline,
  initialLowBandwidth = false,
  initialPlainLanguage = true,
  initialError = '',
  initialCountry = 'AE',
  initialLanguage = 'en',
  initialCategory = SERVICE_CATEGORIES.WORK_MIGRATION,
  initialReferenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const langContext = useContext(LanguageContext);
  const auth = useOptionalAuth();
  const [liveOnline, setLiveOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setLiveOnline(true);
    const handleOffline = () => setLiveOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const isOnline = initialOnline !== undefined ? Boolean(initialOnline) : liveOnline;
  const actorId = auth?.user?.id || auth?.user?.email || 'citizen_anon';

  const [selectedCountry, setSelectedCountry] = useState(initialCountry);
  const [selectedLanguage, setSelectedLanguage] = useState(
    initialLanguage || langContext?.language || 'en'
  );
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');
  const [plainLanguage, setPlainLanguage] = useState(Boolean(initialPlainLanguage));
  const [lowBandwidthMode, setLowBandwidthMode] = useState(Boolean(initialLowBandwidth));
  const [pageError, setPageError] = useState(initialError);
  const [statusMessage, setStatusMessage] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [activeTab, setActiveTab] = useState('guidance');
  const tabRefs = useRef([]);

  // Consent & User-Controlled Data (strictly opt-in; never loaded unless consented)
  const [consent, setConsent] = useState(() =>
    getInternationalAccessConsent({ storage, actorId })
  );
  const [initialLoaded] = useState(() => loadInternationalUserData({ storage, actorId }));
  const [checklistProgress, setChecklistProgress] = useState(
    () => initialLoaded.userData?.checklistProgress || {}
  );
  const [prepNotes, setPrepNotes] = useState(() => initialLoaded.userData?.prepNotes || []);
  const [shareGrants, setShareGrants] = useState(() => initialLoaded.userData?.shareGrants || []);
  const [retentionDays, setRetentionDays] = useState(
    () => consent.retentionDays || DEFAULT_RETENTION_DAYS
  );
  const [shareOptIn, setShareOptIn] = useState(() => Boolean(consent.shareOptIn));

  // Form states
  const [newNoteText, setNewNoteText] = useState('');
  const [shareLabel, setShareLabel] = useState('Family helper checklist');
  const [shareScope, setShareScope] = useState(SHARE_SCOPES.CHECKLIST_ONLY);
  const [shareTtlHours, setShareTtlHours] = useState(24);

  // Review queue state
  const [reviewRevision, setReviewRevision] = useState(0);
  const [reviewerRole, setReviewerRole] = useState('translation_reviewer');
  const [reviewerNote, setReviewerNote] = useState('');
  const [reviewedOverrideText, setReviewedOverrideText] = useState('');

  const routed = useMemo(() => {
    void reviewRevision;
    return safeRouteInternationalService({
      countryCode: selectedCountry,
      languageCode: selectedLanguage,
      serviceCategory: selectedCategory,
      plainLanguage,
      lowBandwidthMode,
      isOnline,
      referenceDate: initialReferenceDate,
      searchQuery,
      store,
    });
  }, [
    selectedCountry,
    selectedLanguage,
    selectedCategory,
    plainLanguage,
    lowBandwidthMode,
    isOnline,
    initialReferenceDate,
    searchQuery,
    store,
    reviewRevision,
  ]);

  const printableSummary = useMemo(
    () =>
      buildPrintableChecklistSummary({
        routedGuidance: routed,
        checklistProgress,
        prepNotes,
        includeNotes: true,
        now: initialReferenceDate,
      }),
    [routed, checklistProgress, prepNotes, initialReferenceDate]
  );

  const queueItems = useMemo(() => {
    void reviewRevision;
    return store.listQueue();
  }, [store, reviewRevision]);

  const auditHistory = useMemo(() => {
    void reviewRevision;
    return store.getAuditHistory();
  }, [store, reviewRevision]);

  const persistIfConsented = (nextProgress, nextNotes, nextGrants = shareGrants) => {
    if (!consent.storageConsentGranted) return;
    const res = saveInternationalUserData(
      {
        countryCode: selectedCountry,
        languageCode: selectedLanguage,
        serviceCategory: selectedCategory,
        checklistProgress: nextProgress,
        prepNotes: nextNotes,
        shareGrants: nextGrants,
      },
      { storage, actorId }
    );
    if (!res.saved) {
      setValidationError(`Could not save locally: ${res.reason}`);
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_IDS[nextIndex]);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleToggleChecklistItem = (itemId) => {
    const nextProgress = {
      ...checklistProgress,
      [itemId]: !checklistProgress[itemId],
    };
    setChecklistProgress(nextProgress);
    persistIfConsented(nextProgress, prepNotes);
  };

  const handleGrantConsent = ({ nextShareOptIn = shareOptIn, nextRetention = retentionDays } = {}) => {
    setValidationError('');
    const result = setInternationalAccessConsent({
      granted: true,
      shareOptIn: nextShareOptIn,
      retentionDays: nextRetention,
      storage,
      actorId,
    });
    setConsent(result.consent);
    setShareOptIn(Boolean(result.consent.shareOptIn));
    if (result.persisted) {
      saveInternationalUserData(
        {
          countryCode: selectedCountry,
          languageCode: selectedLanguage,
          serviceCategory: selectedCategory,
          checklistProgress,
          prepNotes,
          shareGrants,
        },
        { storage, actorId }
      );
      setStatusMessage(
        `Consent saved (${nextRetention}-day retention). Local checklist saving is enabled.`
      );
    }
  };

  const handleRevokeAllAndPurge = () => {
    const res = revokeAllInternationalAccessAndPurge({ storage, actorId });
    setConsent(res.consent);
    setShareOptIn(false);
    setChecklistProgress({});
    setPrepNotes([]);
    setShareGrants([]);
    setValidationError('');
    setStatusMessage('Consent revoked and all locally stored checklists, notes, and share grants were purged.');
  };

  const handleAddPrepNote = (event) => {
    event.preventDefault();
    setValidationError('');
    const trimmed = newNoteText.trim();
    if (!trimmed) {
      setValidationError('Please enter a short non-sensitive preparation note.');
      return;
    }
    const piiCheck = validateNoCredentialsOrSensitiveData({ text: trimmed });
    if (!piiCheck.safe) {
      setValidationError(
        `Blocked sensitive data (${piiCheck.violations.join(', ')}). Never enter passwords, OTPs, Aadhaar, PAN, passport/visa numbers, phone numbers, emails, or document scans.`
      );
      return;
    }
    const nextNotes = [
      { id: `note-${Date.now().toString(36)}`, text: trimmed, createdAt: new Date().toISOString() },
      ...prepNotes,
    ].slice(0, 5);
    setPrepNotes(nextNotes);
    setNewNoteText('');
    persistIfConsented(checklistProgress, nextNotes);
    setStatusMessage(
      consent.storageConsentGranted
        ? 'Preparation note saved locally.'
        : 'Note kept in current session only (enable storage consent to persist offline).'
    );
  };

  const handleCreateShareGrant = (event) => {
    event.preventDefault();
    setValidationError('');
    const res = issueStoredShareGrant({
      label: shareLabel,
      scope: shareScope,
      ttlHours: Number(shareTtlHours),
      storage,
      actorId,
    });
    if (!res.created) {
      setValidationError(`Share grant blocked: ${res.reason}`);
      return;
    }
    const loaded = loadInternationalUserData({ storage, actorId });
    setShareGrants(loaded.userData?.shareGrants || [res.grant]);
    setStatusMessage(`Created revocable share grant (${res.grant.grantId}) expiring at ${res.grant.expiresAt}.`);
  };

  const handleRevokeGrant = (grantId) => {
    const res = revokeStoredShareGrant({ grantId, storage, actorId });
    if (res.revoked) {
      setShareGrants(res.grants);
      setStatusMessage(`Share grant ${grantId} revoked immediately.`);
    }
  };

  const handleSpeakAudioSummary = () => {
    if (!routed.audioSummary.speechApiSupported) {
      setStatusMessage(
        'Browser speech synthesis is unavailable here; use the plain-language audio script below with your screen reader.'
      );
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      setStatusMessage('Audio summary stopped.');
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(routed.audioSummary.fullScript);
    utterance.lang = routed.language.code;
    utterance.rate = 0.92;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setIsSpeaking(true);
    setStatusMessage('Playing audio-friendly plain-language summary.');
  };

  const handleFlagRuleForReview = (rule) => {
    const res = store.submitFlag({
      itemType: rule.translationProvenance.humanReviewRequired
        ? REVIEW_QUEUE_TYPES.MACHINE_TRANSLATION_REVIEW
        : REVIEW_QUEUE_TYPES.TERMINOLOGY_ACCURACY,
      targetId: rule.ruleId,
      languageCode: selectedLanguage,
      countryCode: selectedCountry,
      summary: `User flagged rule "${rule.title}" (${rule.layer}) for translation/source review.`,
      submittedByRole: 'citizen',
    });
    if (res.submitted) {
      setReviewRevision((n) => n + 1);
      setStatusMessage('Flagged rule for human translation/source review.');
    } else {
      setStatusMessage(`Review queue notice: ${res.reason}`);
    }
  };

  const handleResolveReview = (item, decision) => {
    setValidationError('');
    const override =
      decision === REVIEW_QUEUE_STATUS.APPROVED &&
      item.itemType === REVIEW_QUEUE_TYPES.MACHINE_TRANSLATION_REVIEW &&
      reviewedOverrideText.trim()
        ? {
            title: reviewedOverrideText.trim(),
            plainText: reviewedOverrideText.trim(),
            transliteration: 'Human-verified translation',
          }
        : null;

    const res = store.resolveReviewItem({
      reviewId: item.reviewId,
      decision,
      reviewerRole,
      reviewerNote,
      reviewedTranslation: override,
    });
    if (!res.resolved) {
      setValidationError(`Review action blocked: ${res.reason}`);
      return;
    }
    setReviewRevision((n) => n + 1);
    setReviewerNote('');
    setReviewedOverrideText('');
    setStatusMessage(`Review item ${item.reviewId} updated to ${decision}.`);
  };

  const handleResetFilters = () => {
    setSelectedCountry('AE');
    setSelectedLanguage('en');
    setSelectedCategory(SERVICE_CATEGORIES.WORK_MIGRATION);
    setSearchQuery('');
    setPageError('');
    setValidationError('');
    setStatusMessage('Filters reset to safe verified defaults.');
  };

  const copy = routed.uiCopy;
  const safeMeta = buildSafeAuditMetadata({
    action: 'VIEW_ACCESS_LAYER',
    countryCode: routed.country.countryCode,
    languageCode: routed.language.code,
    workflowState: routed.workflow.state,
    lowBandwidthMode,
    plainLanguage,
  });

  const renderRuleCard = (rule) => {
    const { freshness, translationProvenance } = rule;
    const isWarning =
      freshness.humanVerificationRequired || translationProvenance.humanReviewRequired;
    return (
      <article
        key={rule.ruleId}
        className={`isa-card ${isWarning ? 'isa-card--warn' : ''}`}
        data-testid={`rule-card-${rule.ruleId}`}
      >
        <div className="isa-card-top">
          <div className="isa-badges">
            <span className="isa-badge">{rule.layer}</span>
            <span className={provenanceBadgeClass(translationProvenance.status)}>
              {copy.translationProvenanceBadge[translationProvenance.status] ||
                translationProvenance.status}
            </span>
            <span
              className={`isa-badge ${
                freshness.freshnessStatus === 'FRESH' ? 'isa-badge--reviewed' : 'isa-badge--stale'
              }`}
            >
              {freshness.freshnessStatus}
            </span>
            {freshness.hasConflict && (
              <span className="isa-badge isa-badge--conflict">CONFLICTING_SOURCES</span>
            )}
          </div>
          <button
            type="button"
            className="isa-btn isa-btn--sm isa-no-print"
            onClick={() => handleFlagRuleForReview(rule)}
          >
            Flag for Human Review
          </button>
        </div>

        <h4>{rule.title}</h4>
        <p>{rule.plainText}</p>

        {rule.transliteration && (
          <p className="isa-translit">
            <strong>Transliteration:</strong> {rule.transliteration}
          </p>
        )}

        <div className="isa-legal-box">
          <strong>Preserved Legal Meaning:</strong> {rule.legalTermPreserved}
          {translationProvenance.humanReviewRequired && rule.canonicalEnglishSummary && (
            <div>
              <strong>Canonical English Source:</strong> {rule.canonicalEnglishSummary}
            </div>
          )}
        </div>

        {translationProvenance.disclosure && (
          <div className="isa-alert isa-alert--warning" role="status">
            <strong>Translation Disclosure:</strong> {translationProvenance.disclosure}
          </div>
        )}

        <dl className="isa-meta-grid">
          <div>
            <dt>Issuing Authority</dt>
            <dd>{rule.authority?.name || 'UNKNOWN'}</dd>
          </div>
          <div>
            <dt>Effective Date</dt>
            <dd>{rule.source?.effectiveDate || 'UNKNOWN'}</dd>
          </div>
          <div>
            <dt>Last Verified</dt>
            <dd>
              {rule.source?.lastVerifiedAt || 'UNKNOWN'}
              {freshness.verificationAgeDays !== null
                ? ` (${freshness.verificationAgeDays} days ago)`
                : ''}
            </dd>
          </div>
          <div>
            <dt>Official Primary Source</dt>
            <dd>
              {rule.source?.canonicalUrl && !freshness.isStaleLink ? (
                <a href={rule.source.canonicalUrl} target="_blank" rel="noopener noreferrer">
                  {rule.source.title}
                </a>
              ) : (
                <span>
                  Canonical link unavailable or stale ({rule.source?.linkHealth || 'UNKNOWN'})
                </span>
              )}
            </dd>
          </div>
        </dl>

        {freshness.warningReasons.length > 0 && (
          <div className="isa-alert isa-alert--warning" role="status">
            <strong>Source Freshness / Conflict Warning:</strong>{' '}
            {freshness.warningReasons.join('; ')}
          </div>
        )}

        {!lowBandwidthMode && rule.source && (
          <details>
            <summary>
              Version History ({rule.source.version}) &amp; Reviewer Notes (
              {rule.source.reviewerNotes.length})
            </summary>
            <ul>
              {rule.source.versionHistory.map((v) => (
                <li key={`${rule.ruleId}-${v.version}`}>
                  <strong>v{v.version}</strong> ({v.changedAt}, {v.reviewedByRole}): {v.changeSummary}
                </li>
              ))}
            </ul>
            <ul>
              {rule.source.reviewerNotes.map((note) => (
                <li key={note.noteId}>
                  <strong>{note.authorRole}</strong> ({note.createdAt}): {note.note} [
                  {note.translationImpact}]
                </li>
              ))}
            </ul>
          </details>
        )}
      </article>
    );
  };

  return (
    <main
      className={`isa-page ${lowBandwidthMode ? 'isa-low-bandwidth' : ''}`}
      aria-labelledby="isa-page-title"
      data-workflow-state={safeMeta.workflowState}
    >
      <header className="isa-header">
        <h1 id="isa-page-title">{copy.pageTitle}</h1>
        <p className="isa-subtitle">{copy.subtitle}</p>

        <div className="isa-status-strip">
          <span className="isa-badge">State: {routed.workflow.state}</span>
          <span className="isa-badge">
            Estimated Payload: {routed.estimatedPayloadKb ?? 0} KB
          </span>
          <span className="isa-badge">
            Share-Safe URL Query: ?{routed.publicUrlQuery || 'country=AE'}
          </span>
        </div>

        <div className="isa-alert isa-alert--info" role="note">
          <strong>{routed.authoritativeBoundaryNotice}</strong>
        </div>
        <div className="isa-alert isa-alert--privacy" role="note">
          <strong>{routed.privacyMinimisationNotice}</strong>
        </div>

        {!isOnline && (
          <div className="isa-alert isa-alert--warning" role="status" data-testid="offline-banner">
            <strong>{copy.offlineBanner}</strong>
          </div>
        )}

        {pageError && (
          <div className="isa-alert isa-alert--error" role="alert" data-testid="error-banner">
            <strong>Recoverable Error:</strong> {pageError}{' '}
            <button type="button" className="isa-btn isa-btn--sm" onClick={handleResetFilters}>
              Reset &amp; Recover
            </button>
          </div>
        )}

        {statusMessage && (
          <div className="isa-alert isa-alert--success" role="status" aria-live="polite">
            {statusMessage}
          </div>
        )}

        {validationError && (
          <div className="isa-alert isa-alert--error" role="alert">
            {validationError}
          </div>
        )}
      </header>

      <section className="isa-controls-grid isa-no-print" aria-label="Jurisdiction, language and bandwidth controls">
        <div className="isa-field">
          <label htmlFor="isa-country-select">{copy.countryLabel}</label>
          <select
            id="isa-country-select"
            className="isa-select"
            value={selectedCountry}
            onChange={(e) => setSelectedCountry(e.target.value)}
          >
            {Object.values(COUNTRY_MODELS).map((c) => (
              <option key={c.countryCode} value={c.countryCode}>
                {c.name} [{c.supportStatus}]
              </option>
            ))}
          </select>
        </div>

        <div className="isa-field">
          <label htmlFor="isa-language-select">{copy.languageLabel}</label>
          <select
            id="isa-language-select"
            className="isa-select"
            value={selectedLanguage}
            onChange={(e) => setSelectedLanguage(e.target.value)}
          >
            {Object.values(LANGUAGE_MODELS).map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.name}) [{l.supportStatus}]
              </option>
            ))}
          </select>
        </div>

        <div className="isa-field">
          <label htmlFor="isa-category-select">{copy.categoryLabel}</label>
          <select
            id="isa-category-select"
            className="isa-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {Object.values(SERVICE_CATEGORIES).map((cat) => (
              <option key={cat} value={cat}>
                {SERVICE_CATEGORY_LABELS[cat]?.[selectedLanguage]?.title ||
                  SERVICE_CATEGORY_LABELS[cat]?.en?.title ||
                  cat}
              </option>
            ))}
          </select>
        </div>

        <div className="isa-field">
          <label htmlFor="isa-search-input">Filter Rules &amp; Glossary (Local Only)</label>
          <input
            id="isa-search-input"
            type="text"
            className="isa-input"
            value={searchQuery}
            placeholder="e.g. eMigrate, Apostille, PCC"
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="isa-toggles-row">
          <label className="isa-checkbox-label">
            <input
              type="checkbox"
              checked={plainLanguage}
              onChange={(e) => setPlainLanguage(e.target.checked)}
            />
            {copy.plainLanguageLabel}
          </label>
          <label className="isa-checkbox-label">
            <input
              type="checkbox"
              checked={lowBandwidthMode}
              onChange={(e) => setLowBandwidthMode(e.target.checked)}
            />
            {copy.lowBandwidthLabel}
          </label>
        </div>
      </section>

      {routed.workflow.warnings.length > 0 && (
        <section aria-label="Active workflow and source warnings">
          {routed.workflow.warnings.map((w) => (
            <div
              key={w.code}
              className={`isa-alert ${
                w.severity === 'ERROR'
                  ? 'isa-alert--error'
                  : w.severity === 'WARNING'
                    ? 'isa-alert--warning'
                    : 'isa-alert--info'
              }`}
              role="status"
              data-testid={`workflow-warning-${w.code}`}
            >
              <strong>{w.code}:</strong> {w.message}
            </div>
          ))}
        </section>
      )}

      <div
        className="isa-tabs isa-no-print"
        role="tablist"
        aria-label="International service access sections"
      >
        {TAB_IDS.map((tabId, idx) => (
          <button
            key={tabId}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`isa-tab-${tabId}`}
            type="button"
            role="tab"
            className="isa-tab"
            aria-selected={activeTab === tabId}
            aria-controls={`isa-panel-${tabId}`}
            tabIndex={activeTab === tabId ? 0 : -1}
            onClick={() => setActiveTab(tabId)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {copy.tabs[tabId]}
          </button>
        ))}
      </div>

      {activeTab === 'guidance' && (
        <section id="isa-panel-guidance" role="tabpanel" aria-labelledby="isa-tab-guidance">
          <div className="isa-panel" data-testid="audio-summary-card">
            <h2>Audio-Friendly Plain-Language Summary</h2>
            <p>
              <strong>Estimated Listen Time:</strong> ~{routed.audioSummary.estimatedReadSeconds}s (
              {routed.audioSummary.wordCount} words)
            </p>
            <p>{routed.audioSummary.fullScript}</p>
            <div className="isa-actions-row isa-no-print">
              <button type="button" className="isa-btn isa-btn--primary" onClick={handleSpeakAudioSummary}>
                {isSpeaking ? 'Stop Audio Summary' : 'Play Audio Summary'}
              </button>
            </div>
          </div>

          {routed.workflow.state === WORKFLOW_STATES.EMPTY ? (
            <div className="isa-panel" data-testid="empty-state-panel">
              <h2>No Matching Rules Found</h2>
              <p>
                No verified rules matched your local filter &ldquo;{searchQuery}&rdquo;. Clear the
                filter to view separated Indian, destination-country, and third-party guidance.
              </p>
              <button type="button" className="isa-btn isa-btn--primary" onClick={handleResetFilters}>
                Clear Filter
              </button>
            </div>
          ) : (
            <>
              <section className="isa-layer-section" data-testid="layer-indian">
                <h3 className="isa-layer-heading">
                  {copy.layerHeadings[RULE_LAYERS.INDIAN_AUTHORITY]}
                </h3>
                <div className="isa-card-list">
                  {routed.layers[RULE_LAYERS.INDIAN_AUTHORITY].map(renderRuleCard)}
                </div>
              </section>

              <section className="isa-layer-section" data-testid="layer-destination">
                <h3 className="isa-layer-heading">
                  {copy.layerHeadings[RULE_LAYERS.DESTINATION_GOVERNMENT]}
                </h3>
                <p>{routed.country.portalDisclaimer}</p>
                {routed.layers[RULE_LAYERS.DESTINATION_GOVERNMENT].length === 0 ? (
                  <div className="isa-alert isa-alert--warning" data-testid="destination-unknown-state">
                    <strong>UNKNOWN / UNSUPPORTED DESTINATION RULES:</strong> No destination-country
                    government rules are guessed or fabricated for {routed.country.name}. Check the
                    official embassy portal directly.
                  </div>
                ) : (
                  <div className="isa-card-list">
                    {routed.layers[RULE_LAYERS.DESTINATION_GOVERNMENT].map(renderRuleCard)}
                  </div>
                )}
              </section>

              <section className="isa-layer-section" data-testid="layer-third-party">
                <h3 className="isa-layer-heading">
                  {copy.layerHeadings[RULE_LAYERS.THIRD_PARTY_PROVIDER]}
                </h3>
                {routed.layers[RULE_LAYERS.THIRD_PARTY_PROVIDER].length === 0 ? (
                  <p>No third-party VAC provider rules applicable for this selection.</p>
                ) : (
                  <div className="isa-card-list">
                    {routed.layers[RULE_LAYERS.THIRD_PARTY_PROVIDER].map(renderRuleCard)}
                  </div>
                )}
              </section>
            </>
          )}
        </section>
      )}

      {activeTab === 'checklist' && (
        <section id="isa-panel-checklist" role="tabpanel" aria-labelledby="isa-tab-checklist">
          <div className="isa-panel">
            <h2>Offline Saved Checklist &amp; Print / Export</h2>
            {!consent.storageConsentGranted && (
              <div className="isa-alert isa-alert--warning isa-no-print">
                Local offline saving is currently OFF (privacy-by-default). Go to{' '}
                <strong>{copy.tabs.privacy}</strong> or click below to opt in.{' '}
                <button
                  type="button"
                  className="isa-btn isa-btn--sm isa-btn--primary"
                  onClick={() => handleGrantConsent()}
                >
                  Enable Consent-Gated Offline Saving
                </button>
              </div>
            )}

            <div className="isa-card-list">
              {routed.checklistItems.map((item) => (
                <label key={item.itemId} className="isa-checklist-item">
                  <input
                    type="checkbox"
                    checked={Boolean(checklistProgress[item.itemId])}
                    onChange={() => handleToggleChecklistItem(item.itemId)}
                  />
                  <div>
                    <div>
                      <strong>{item.label}</strong>{' '}
                      <span className="isa-badge">{item.layer}</span>
                    </div>
                    {item.transliteration && (
                      <div className="isa-translit">Transliteration: {item.transliteration}</div>
                    )}
                    <div className="isa-translit">
                      Legal Meaning Preserved: {item.legalTermPreserved}
                    </div>
                  </div>
                </label>
              ))}
            </div>

            <form onSubmit={handleAddPrepNote} className="isa-panel isa-no-print" style={{ marginTop: '1rem' }}>
              <h3>Add Non-Sensitive Local Preparation Note</h3>
              <div className="isa-field">
                <label htmlFor="isa-note-textarea">
                  Local Note (No passwords, OTPs, Aadhaar, PAN, passport/visa numbers, phone, or emails)
                </label>
                <textarea
                  id="isa-note-textarea"
                  className="isa-textarea"
                  value={newNoteText}
                  placeholder="e.g. Carry printed State HRD seal copy before VFS appointment"
                  onChange={(e) => setNewNoteText(e.target.value)}
                />
              </div>
              <div className="isa-actions-row">
                <button type="submit" className="isa-btn isa-btn--primary">
                  Save Preparation Note
                </button>
              </div>
            </form>

            {prepNotes.length > 0 && (
              <div className="isa-panel">
                <h3>Saved Non-Sensitive Notes ({prepNotes.length})</h3>
                <ul>
                  {prepNotes.map((n) => (
                    <li key={n.id}>{n.text}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="isa-panel" data-testid="printable-checklist-preview">
              <h3>Printable &amp; Exportable Summary</h3>
              <p>
                <strong>Corridor:</strong> {printableSummary.country} |{' '}
                <strong>Language:</strong> {printableSummary.language} |{' '}
                <strong>Completed:</strong> {printableSummary.completedCount}/
                {printableSummary.totalCount}
              </p>
              <p>
                <strong>Excluded from Export:</strong> {printableSummary.excludedFromExport.join(', ')}
              </p>
              <div className="isa-actions-row isa-no-print">
                <button
                  type="button"
                  className="isa-btn"
                  onClick={() => {
                    if (typeof window !== 'undefined' && typeof window.print === 'function') {
                      window.print();
                    }
                  }}
                >
                  Print Checklist
                </button>
                <button
                  type="button"
                  className="isa-btn"
                  onClick={() =>
                    triggerDownload(
                      'international-services-checklist.md',
                      exportChecklistMarkdown(printableSummary),
                      'text/markdown;charset=utf-8'
                    )
                  }
                >
                  Export Markdown (.md)
                </button>
                <button
                  type="button"
                  className="isa-btn"
                  onClick={() =>
                    triggerDownload(
                      'international-services-checklist.json',
                      exportChecklistJson(printableSummary),
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  Export JSON (.json)
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'glossary' && (
        <section id="isa-panel-glossary" role="tabpanel" aria-labelledby="isa-tab-glossary">
          <div className="isa-panel" data-testid="safety-warnings-section">
            <h2>Language-Specific Safety Warnings</h2>
            <div className="isa-card-list">
              {routed.safetyWarnings.map((warn) => (
                <article key={warn.id} className="isa-card isa-card--warn">
                  <div className="isa-card-top">
                    <span className="isa-badge isa-badge--stale">{warn.severity} SAFETY WARNING</span>
                    <span className={provenanceBadgeClass(warn.translationProvenance.status)}>
                      {copy.translationProvenanceBadge[warn.translationProvenance.status]}
                    </span>
                  </div>
                  <h3>{warn.title}</h3>
                  <p>{warn.message}</p>
                  {warn.transliteration && (
                    <p className="isa-translit">
                      <strong>Transliteration:</strong> {warn.transliteration}
                    </p>
                  )}
                  <div className="isa-legal-box">
                    <strong>Legal Protection Preserved:</strong> {warn.legalTermPreserved}
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="isa-panel" data-testid="glossary-section">
            <h2>Multilingual Plain-Language Glossary with Transliteration</h2>
            <div className="isa-card-list">
              {routed.glossaryItems.map((term) => (
                <article key={term.termId} className="isa-card">
                  <div className="isa-card-top">
                    <h3>{term.term}</h3>
                    <span className={provenanceBadgeClass(term.translationProvenance.status)}>
                      {copy.translationProvenanceBadge[term.translationProvenance.status]}
                    </span>
                  </div>
                  <p>{term.plainExplanation}</p>
                  <p className="isa-translit">
                    <strong>Transliteration:</strong> {term.transliteration}
                  </p>
                  <div className="isa-legal-box">
                    <strong>Legal Meaning Preserved:</strong> {term.legalTermPreserved}
                    {term.source && (
                      <div>
                        <strong>Source:</strong> {term.source.issuingAuthority} (Verified:{' '}
                        {term.source.lastVerifiedAt})
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'privacy' && (
        <section id="isa-panel-privacy" role="tabpanel" aria-labelledby="isa-tab-privacy">
          <div className="isa-panel" data-testid="consent-controls-panel">
            <h2>Data Minimisation, Consent, Retention &amp; Revocable Sharing</h2>
            <p>
              <strong>Consent Status:</strong> {consent.status} |{' '}
              <strong>Retention Window:</strong> {consent.retentionDays} days
              {consent.expiresAt ? ` (Expires: ${consent.expiresAt})` : ''}
            </p>

            <div className="isa-form-row">
              <div className="isa-field">
                <label htmlFor="isa-retention-select">Retention Control Window</label>
                <select
                  id="isa-retention-select"
                  className="isa-select"
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                >
                  {ALLOWED_RETENTION_DAYS.map((days) => (
                    <option key={days} value={days}>
                      {days} days auto-expiry
                    </option>
                  ))}
                </select>
              </div>
              <div className="isa-field">
                <label className="isa-checkbox-label">
                  <input
                    type="checkbox"
                    checked={shareOptIn}
                    onChange={(e) => setShareOptIn(e.target.checked)}
                  />
                  Opt in to scoped local checklist sharing (disabled by default)
                </label>
              </div>
            </div>

            <div className="isa-actions-row">
              <button
                type="button"
                className="isa-btn isa-btn--primary"
                onClick={() =>
                  handleGrantConsent({ nextShareOptIn: shareOptIn, nextRetention: retentionDays })
                }
              >
                {consent.status === CONSENT_STATUS.ACTIVE
                  ? 'Update Consent & Retention'
                  : 'Grant Opt-In Consent'}
              </button>
              <button
                type="button"
                className="isa-btn isa-btn--danger"
                onClick={handleRevokeAllAndPurge}
              >
                Revoke Consent &amp; Purge All Stored Data
              </button>
            </div>
          </div>

          <form onSubmit={handleCreateShareGrant} className="isa-panel">
            <h3>Create Scoped, Time-Limited Share Grant</h3>
            <div className="isa-form-row">
              <div className="isa-field">
                <label htmlFor="isa-share-label">Helper Label (No PII/phone/email)</label>
                <input
                  id="isa-share-label"
                  type="text"
                  className="isa-input"
                  value={shareLabel}
                  onChange={(e) => setShareLabel(e.target.value)}
                />
              </div>
              <div className="isa-field">
                <label htmlFor="isa-share-scope">Share Scope (Minimised)</label>
                <select
                  id="isa-share-scope"
                  className="isa-select"
                  value={shareScope}
                  onChange={(e) => setShareScope(e.target.value)}
                >
                  <option value={SHARE_SCOPES.CHECKLIST_ONLY}>Checklist Progress Only</option>
                  <option value={SHARE_SCOPES.CHECKLIST_AND_GLOSSARY}>
                    Checklist + Glossary Summary
                  </option>
                </select>
              </div>
              <div className="isa-field">
                <label htmlFor="isa-share-ttl">Access Expiry (Hours, max 168)</label>
                <input
                  id="isa-share-ttl"
                  type="number"
                  min={1}
                  max={168}
                  className="isa-input"
                  value={shareTtlHours}
                  onChange={(e) => setShareTtlHours(Number(e.target.value))}
                />
              </div>
            </div>
            <button type="submit" className="isa-btn isa-btn--primary">
              Create Revocable Share Grant
            </button>
          </form>

          <div className="isa-panel" data-testid="share-grants-list">
            <h3>Active &amp; Revoked Share Grants ({shareGrants.length})</h3>
            {shareGrants.length === 0 ? (
              <p>No share grants created yet.</p>
            ) : (
              <div className="isa-card-list">
                {shareGrants.map((grant) => {
                  const access = evaluateShareGrantAccess(grant);
                  return (
                    <article key={grant.grantId} className="isa-card">
                      <div className="isa-card-top">
                        <strong>{grant.label}</strong>
                        <span className="isa-badge">{access.status}</span>
                      </div>
                      <p>
                        Scope: {grant.scope} | Expires: {grant.expiresAt} | Corridor:{' '}
                        {grant.minimisedSnapshot?.countryCode}
                      </p>
                      {access.active && (
                        <button
                          type="button"
                          className="isa-btn isa-btn--danger isa-btn--sm"
                          onClick={() => handleRevokeGrant(grant.grantId)}
                        >
                          Revoke Access Now
                        </button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'review' && (
        <section id="isa-panel-review" role="tabpanel" aria-labelledby="isa-tab-review">
          <div className="isa-panel">
            <h2>Human Translation Review &amp; Source Freshness Queue</h2>
            <div className="isa-form-row">
              <div className="isa-field">
                <label htmlFor="isa-reviewer-role">Reviewer Role</label>
                <select
                  id="isa-reviewer-role"
                  className="isa-select"
                  value={reviewerRole}
                  onChange={(e) => setReviewerRole(e.target.value)}
                >
                  {ALLOWED_REVIEWER_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                  <option value="citizen">citizen (read-only / cannot approve)</option>
                </select>
              </div>
              <div className="isa-field">
                <label htmlFor="isa-reviewer-note">Mandatory Reviewer Note</label>
                <input
                  id="isa-reviewer-note"
                  type="text"
                  className="isa-input"
                  value={reviewerNote}
                  placeholder="e.g. Verified official portal URL and legal phrasing"
                  onChange={(e) => setReviewerNote(e.target.value)}
                />
              </div>
              <div className="isa-field">
                <label htmlFor="isa-reviewed-text">Reviewed Translation Text (Optional)</label>
                <input
                  id="isa-reviewed-text"
                  type="text"
                  className="isa-input"
                  value={reviewedOverrideText}
                  placeholder="Approved translation text for machine-translated item"
                  onChange={(e) => setReviewedOverrideText(e.target.value)}
                />
              </div>
            </div>

            <div className="isa-card-list" data-testid="review-queue-list">
              {queueItems.map((item) => (
                <article key={item.reviewId} className="isa-card">
                  <div className="isa-card-top">
                    <div className="isa-badges">
                      <span className="isa-badge">{item.itemType}</span>
                      <span className="isa-badge">{item.status}</span>
                      <span className="isa-badge">
                        {item.countryCode} / {item.languageCode}
                      </span>
                    </div>
                    {item.status === REVIEW_QUEUE_STATUS.PENDING && (
                      <div className="isa-actions-row">
                        <button
                          type="button"
                          className="isa-btn isa-btn--primary isa-btn--sm"
                          onClick={() => handleResolveReview(item, REVIEW_QUEUE_STATUS.APPROVED)}
                        >
                          Approve &amp; Mark Reviewed
                        </button>
                        <button
                          type="button"
                          className="isa-btn isa-btn--sm"
                          onClick={() => handleResolveReview(item, REVIEW_QUEUE_STATUS.REJECTED)}
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                  <p>{item.summary}</p>
                  {item.reviewerNote && (
                    <p>
                      <strong>Reviewer Note ({item.reviewedByRole}):</strong> {item.reviewerNote}
                    </p>
                  )}
                </article>
              ))}
            </div>

            {auditHistory.length > 0 && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Audit History ({auditHistory.length})</h3>
                <ul>
                  {auditHistory.map((ev) => (
                    <li key={ev.auditId}>
                      {ev.at} — {ev.action} ({ev.reviewId}) by {ev.actorRole}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
