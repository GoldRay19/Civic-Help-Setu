import FamilyHandoff from '../components/familyHandoff/FamilyHandoff';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  BENEFIT_CATEGORIES,
  DEFAULT_REFERENCE_DATE,
  HANDOVER_ITEM_TYPES,
  HANDOVER_STATUSES,
  INDIAN_STATES_AND_UTS,
  MIGRANT_PORTABILITY_TRANSLATIONS,
  NO_AUTO_TRANSFER_NOTICE,
  NO_CREDENTIALS_NOTICE,
  RULE_VERIFICATION_STATUS,
  SAMPLE_MIGRANT_FIXTURES,
  SOURCE_REVIEW_PENDING_STATUS,
  SOURCE_REVIEW_ISSUE_TYPES,
  SUPPORTED_LANGUAGES,
  TRANSFER_MODES,
} from '../data/migrantWelfarePortabilityData';
import {
  buildMultilingualDocumentChecklist,
  buildPrintableCaseSummary,
  buildUpdateChecklist,
  compareStatePortability,
  createHandoverEntry,
  createSourceReviewDraft,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  exportSourceReviewDraftsJson,
  summarizeHandoverTracker,
  updateHandoverEntryStatus,
  validateNoCredentialsOrSensitivePII,
} from '../services/migrantWelfarePortabilityService';
import {
  clearMigrantPortabilityState,
  getMigrantPortabilityStorageConsent,
  loadMigrantPortabilityState,
  saveMigrantPortabilityState,
  setMigrantPortabilityStorageConsent,
} from '../services/migrantWelfarePortabilityStorage';
import { LanguageContext } from '../context/LanguageContext';
import FamilyServiceHandoff from '../components/migrantHandoff/FamilyServiceHandoff';
import { handoffText } from '../data/familyServiceHandoffCopy';
import { initialHandoff } from '../services/familyServiceHandoff';
import './MigrantWelfarePortabilityPage.css';

const TAB_IDS = ['comparison', 'checklists', 'documents', 'handover', 'graph', 'source_review'];

const TRANSFER_MODE_LABELS = {
  [TRANSFER_MODES.PORTABLE_NO_REREGISTRATION]: 'Portable Nationwide (No Re-Registration)',
  [TRANSFER_MODES.REQUIRES_ADDRESS_UPDATE]: 'Portable — Address / Branch Update Needed',
  [TRANSFER_MODES.REQUIRES_REREGISTRATION]: 'Re-Registration Required (No Auto Transfer)',
  [TRANSFER_MODES.ORIGIN_ONLY_NO_TRANSFER]: 'Origin State Only (Does Not Auto-Transfer)',
  [TRANSFER_MODES.REQUIRES_HUMAN_VERIFICATION]: 'Requires Human Verification',
};

const VERIFICATION_STATUS_LABELS = {
  [RULE_VERIFICATION_STATUS.VERIFIED]: 'Verified Official Source',
  [RULE_VERIFICATION_STATUS.EXPIRED_SOURCE]: 'Expired Source (>90 Days) — Verify',
  [RULE_VERIFICATION_STATUS.CONFLICTING]: 'Conflicting Rules — Human Verification',
  [RULE_VERIFICATION_STATUS.UNKNOWN]: 'Unknown Rule — Human Verification',
  [RULE_VERIFICATION_STATUS.MISSING_SOURCE]: 'Missing Source — Human Verification',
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

function RuleCard({ rule, plainLanguage }) {
  const statusLabel = VERIFICATION_STATUS_LABELS[rule.evaluatedStatus] || rule.evaluatedStatus;
  const transferLabel = TRANSFER_MODE_LABELS[rule.transferMode] || rule.transferMode;

  return (
    <article
      className={`mwp-rule-card ${rule.requiresHumanVerification ? 'mwp-rule-card--flagged' : ''}`}
      data-testid={`rule-card-${rule.id}`}
    >
      <div className="mwp-rule-header">
        <h4 className="mwp-rule-title">{rule.title}</h4>
        <div className="mwp-badge-row">
          <span
            className={`mwp-badge ${
              rule.requiresHumanVerification ? 'mwp-badge--warn' : 'mwp-badge--ok'
            }`}
          >
            {statusLabel}
          </span>
          <span
            className={`mwp-badge ${
              rule.requiresReRegistration ? 'mwp-badge--rereg' : 'mwp-badge--info'
            }`}
          >
            {transferLabel}
          </span>
        </div>
      </div>

      <p className="mwp-rule-summary">
        {plainLanguage ? rule.reRegistrationExplanation : rule.summary}
      </p>

      <div className="mwp-rereg-box">
        <strong>
          {rule.requiresReRegistration
            ? 'Re-Registration / Handover Rule:'
            : 'Portability & Update Rule:'}
        </strong>{' '}
        <span>{rule.reRegistrationExplanation}</span>
      </div>

      {rule.requiresHumanVerification && (
        <div className="mwp-flag-alert" role="note">
          <strong>Human Verification Required:</strong>{' '}
          {rule.conflictDetails ||
            `Flagged (${rule.flagReasons.join(', ')}). Confirm directly with the official portal or district officer before taking irreversible steps.`}
        </div>
      )}

      <dl className="mwp-rule-meta">
        <div>
          <dt>Official Source</dt>
          <dd>
            {rule.sourceUrl ? (
              <a href={rule.sourceUrl} target="_blank" rel="noopener noreferrer">
                {rule.sourceName || rule.sourceUrl}
              </a>
            ) : (
              <span>{rule.sourceName || 'Missing official source URL'}</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Last Verified</dt>
          <dd>{rule.lastVerifiedAt || 'Not dated'}</dd>
        </div>
        <div>
          <dt>Category</dt>
          <dd>{rule.category.replace('_', ' ')}</dd>
        </div>
      </dl>

      <div className="mwp-caveats">
        <strong>Caveats & Conditions:</strong>
        <ul>
          {rule.caveats.map((caveat, idx) => (
            <li key={`${rule.id}-cav-${idx}`}>{caveat}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export default function MigrantWelfarePortabilityPage({
  storage: customStorage,
  initialOriginState = 'Uttar Pradesh',
  initialDestinationState = 'Maharashtra',
  initialBenefitCategory = 'ALL',
  initialLanguage,
  initialTab = 'comparison',
  referenceDate = DEFAULT_REFERENCE_DATE,
  customRules = null,
  offlineOverride = null,
} = {}) {
  const storage = customStorage !== undefined ? customStorage : browserStorage();
  const langCtx = useContext(LanguageContext);

  const initialLangCode =
    initialLanguage ||
    (langCtx?.language && MIGRANT_PORTABILITY_TRANSLATIONS[langCtx.language]
      ? langCtx.language
      : 'en');

  const [language, setLanguage] = useState(initialLangCode);
  const [plainLanguage, setPlainLanguage] = useState(false);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState(
    TAB_IDS.includes(initialTab) ? initialTab : 'comparison'
  );
  const [isOfflineState, setIsOfflineState] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const isOffline = typeof offlineOverride === 'boolean' ? offlineOverride : isOfflineState;
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [handoverError, setHandoverError] = useState('');
  const [corridorInputError, setCorridorInputError] = useState('');
  const [sourceReviewError, setSourceReviewError] = useState('');
  const [submittingSourceReviewId, setSubmittingSourceReviewId] = useState('');

  const [consentGranted, setConsentGranted] = useState(() =>
    getMigrantPortabilityStorageConsent(storage)
  );

  const savedSnapshot = useMemo(() => {
    if (!consentGranted) return null;
    return loadMigrantPortabilityState({ storage });
  }, [consentGranted, storage]);

  const [originState, setOriginState] = useState(
    () => savedSnapshot?.originState ?? initialOriginState
  );
  const [destinationState, setDestinationState] = useState(
    () => savedSnapshot?.destinationState ?? initialDestinationState
  );
  const [originDistrict, setOriginDistrict] = useState(() => savedSnapshot?.originDistrict || '');
  const [destinationDistrict, setDestinationDistrict] = useState(
    () => savedSnapshot?.destinationDistrict || ''
  );
  const [benefitCategory, setBenefitCategory] = useState(
    () => savedSnapshot?.benefitCategory ?? initialBenefitCategory
  );
  const [checklistProgress, setChecklistProgress] = useState(
    () => savedSnapshot?.checklistProgress || {}
  );
  const [documentProgress, setDocumentProgress] = useState(
    () => savedSnapshot?.documentProgress || {}
  );
  const [handoverItems, setHandoverItems] = useState(
    () => savedSnapshot?.handoverItems || SAMPLE_MIGRANT_FIXTURES[0].handoverItems
  );
  const [sourceReviewDrafts, setSourceReviewDrafts] = useState(
    () => savedSnapshot?.sourceReviewDrafts || []
  );
  const [familyHandoff, setFamilyHandoff] = useState(() => initialHandoff(savedSnapshot?.familyHandoff));

  const [newHandover, setNewHandover] = useState({
    title: '',
    type: 'pending_application',
    category: 'worker_board',
    maskedReferenceId: '',
    originOffice: '',
    destinationOffice: '',
    status: 'pending_origin',
    nextAction: '',
  });
  const [reviewRuleId, setReviewRuleId] = useState('central_onorc_ration');
  const [reviewIssueType, setReviewIssueType] = useState(SOURCE_REVIEW_ISSUE_TYPES.STALE_SOURCE);
  const [reviewSourceUrl, setReviewSourceUrl] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const tabRefs = useRef([]);

  useEffect(() => {
    if (typeof offlineOverride === 'boolean' || typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOfflineState(false);
    const handleOffline = () => setIsOfflineState(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [offlineOverride]);

  const copy = useMemo(() => {
    const base = MIGRANT_PORTABILITY_TRANSLATIONS[language] || MIGRANT_PORTABILITY_TRANSLATIONS.en;
    if (!langCtx?.t) return base;
    return {
      ...base,
      eyebrow: langCtx.t('migrantWelfarePortability.eyebrow', base.eyebrow),
      title: langCtx.t('migrantWelfarePortability.title', base.title),
      plainTitle: langCtx.t('migrantWelfarePortability.plainTitle', base.plainTitle),
    };
  }, [langCtx, language]);

  const comparison = useMemo(
    () =>
      compareStatePortability({
        originState,
        originDistrict,
        destinationState,
        destinationDistrict,
        benefitCategory,
        referenceDate,
        customRules,
      }),
    [originState, originDistrict, destinationState, destinationDistrict, benefitCategory, referenceDate, customRules]
  );

  const checklist = useMemo(
    () => buildUpdateChecklist({ benefitCategory, checklistProgress }),
    [benefitCategory, checklistProgress]
  );

  const documents = useMemo(
    () =>
      buildMultilingualDocumentChecklist({
        language,
        benefitCategory,
        documentProgress,
      }),
    [language, benefitCategory, documentProgress]
  );

  const handoverSummary = useMemo(
    () => summarizeHandoverTracker(handoverItems),
    [handoverItems]
  );
  const sourceReviewOptions = useMemo(
    () => [...comparison.centralRules, ...comparison.originRules, ...comparison.destinationRules],
    [comparison]
  );
  const selectedReviewRuleId = sourceReviewOptions.some((rule) => rule.id === reviewRuleId)
    ? reviewRuleId
    : sourceReviewOptions[0]?.id || '';

  const printableSummary = useMemo(
    () =>
      buildPrintableCaseSummary({
        comparison,
        checklist,
        documents,
        handoverItems,
        language,
        referenceDate,
      }),
    [comparison, checklist, documents, handoverItems, language, referenceDate]
  );

  const persistIfConsented = useCallback(
    (nextPartial = {}) => {
      if (!consentGranted) return;
      saveMigrantPortabilityState(
        {
          originState,
          originDistrict,
          destinationState,
          destinationDistrict,
          benefitCategory,
          checklistProgress,
          documentProgress,
          handoverItems,
          sourceReviewDrafts,
          familyHandoff,
          ...nextPartial,
        },
        { storage }
      );
    },
    [
      consentGranted,
      originState,
      originDistrict,
      destinationState,
      destinationDistrict,
      benefitCategory,
      checklistProgress,
      documentProgress,
      handoverItems,
      sourceReviewDrafts,
      familyHandoff,
      storage,
    ]
  );

  useEffect(() => {
    if (consentGranted) persistIfConsented({ familyHandoff });
  }, [consentGranted, familyHandoff, persistIfConsented]);

  const handleFamilyChange = (next) => {
    setFamilyHandoff(next);
    persistIfConsented({ familyHandoff: next });
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    if (langCtx?.setLanguage) {
      langCtx.setLanguage(nextLang);
    }
    setLiveAnnouncement(`Language switched to ${nextLang}.`);
  };

  const handleOriginChange = (nextOrigin) => {
    setOriginState(nextOrigin);
    setOriginDistrict('');
    persistIfConsented({ originState: nextOrigin, originDistrict: '' });
    setLiveAnnouncement(`Origin state updated to ${nextOrigin || 'none'}.`);
  };

  const handleOriginDistrictChange = (value) => {
    const district = value.slice(0, 80);
    if (!validateNoCredentialsOrSensitivePII({ district }).safe) {
      setCorridorInputError('District fields are for place names only. Remove personal, contact, and identity details.');
      return;
    }
    setCorridorInputError('');
    setOriginDistrict(district);
    persistIfConsented({ originDistrict: district });
  };

  const handleDestinationDistrictChange = (value) => {
    const district = value.slice(0, 80);
    if (!validateNoCredentialsOrSensitivePII({ district }).safe) {
      setCorridorInputError('District fields are for place names only. Remove personal, contact, and identity details.');
      return;
    }
    setCorridorInputError('');
    setDestinationDistrict(district);
    persistIfConsented({ destinationDistrict: district });
  };

  const handleDestinationChange = (nextDest) => {
    setDestinationState(nextDest);
    setDestinationDistrict('');
    persistIfConsented({ destinationState: nextDest, destinationDistrict: '' });
    setLiveAnnouncement(`Destination state updated to ${nextDest || 'none'}.`);
  };

  const handleSwapStates = () => {
    setOriginState(destinationState);
    setDestinationState(originState);
    setOriginDistrict(destinationDistrict);
    setDestinationDistrict(originDistrict);
    persistIfConsented({
      originState: destinationState,
      destinationState: originState,
      originDistrict: destinationDistrict,
      destinationDistrict: originDistrict,
    });
    setLiveAnnouncement(
      `Swapped states: origin is now ${destinationState || 'none'}, destination is ${originState || 'none'}.`
    );
  };

  const handleLoadFixture = (fixtureId) => {
    const found = SAMPLE_MIGRANT_FIXTURES.find((f) => f.id === fixtureId);
    if (!found) return;
    setOriginState(found.originState);
    setDestinationState(found.destinationState);
    setOriginDistrict('');
    setDestinationDistrict('');
    setBenefitCategory(found.benefitCategory);
    setHandoverItems(found.handoverItems);
    persistIfConsented({
      originState: found.originState,
      destinationState: found.destinationState,
      originDistrict: '',
      destinationDistrict: '',
      benefitCategory: found.benefitCategory,
      handoverItems: found.handoverItems,
    });
    setLiveAnnouncement(`Loaded sample fixture: ${found.label}`);
  };

  const handleToggleChecklistItem = (itemId) => {
    const next = {
      ...checklistProgress,
      [itemId]: !checklistProgress[itemId],
    };
    setChecklistProgress(next);
    persistIfConsented({ checklistProgress: next });
  };

  const handleToggleDocumentItem = (docId) => {
    const next = {
      ...documentProgress,
      [docId]: !documentProgress[docId],
    };
    setDocumentProgress(next);
    persistIfConsented({ documentProgress: next });
  };

  const handleToggleConsent = () => {
    const nextConsent = !consentGranted;
    const res = setMigrantPortabilityStorageConsent(nextConsent, storage);
    setConsentGranted(res.consentGranted);
    if (res.consentGranted) {
      saveMigrantPortabilityState(
        {
          originState,
          originDistrict,
          destinationState,
          destinationDistrict,
          benefitCategory,
          checklistProgress,
          documentProgress,
          handoverItems,
          sourceReviewDrafts,
          familyHandoff,
        },
        { storage }
      );
      setLiveAnnouncement('Local browser storage consent granted.');
    } else {
      setChecklistProgress({});
      setDocumentProgress({});
      setHandoverItems([]);
      setOriginDistrict('');
      setDestinationDistrict('');
      setSourceReviewDrafts([]);
      setReviewSourceUrl('');
      setReviewNote('');
      setFamilyHandoff(initialHandoff());
      setLiveAnnouncement('Local browser storage cleared and consent withdrawn.');
    }
  };

  const handlePurgeLocalData = () => {
    clearMigrantPortabilityState({ storage });
    setConsentGranted(false);
    setChecklistProgress({});
    setDocumentProgress({});
    setHandoverItems([]);
    setOriginDistrict('');
    setDestinationDistrict('');
    setSourceReviewDrafts([]);
    setReviewSourceUrl('');
    setReviewNote('');
    setFamilyHandoff(initialHandoff());
    setLiveAnnouncement('All local case handover and checklist drafts deleted.');
  };

  const handleAddHandover = (e) => {
    e.preventDefault();
    setHandoverError('');
    const result = createHandoverEntry(newHandover, handoverItems);
    if (!result.ok) {
      setHandoverError(result.error);
      return;
    }
    setHandoverItems(result.entries);
    persistIfConsented({ handoverItems: result.entries });
    setNewHandover({
      title: '',
      type: 'pending_application',
      category: 'worker_board',
      maskedReferenceId: '',
      originOffice: '',
      destinationOffice: '',
      status: 'pending_origin',
      nextAction: '',
    });
    setLiveAnnouncement(`Added handover item: ${result.entry.title}`);
  };

  const handleHandoverStatusChange = (entryId, nextStatus) => {
    const next = updateHandoverEntryStatus(handoverItems, entryId, nextStatus);
    setHandoverItems(next);
    persistIfConsented({ handoverItems: next });
  };

  const handleRemoveHandover = (entryId) => {
    const next = handoverItems.filter((item) => item.id !== entryId);
    setHandoverItems(next);
    persistIfConsented({ handoverItems: next });
  };

  const handleAddSourceReviewDraft = (event) => {
    event.preventDefault();
    setSourceReviewError('');
    const result = createSourceReviewDraft(
      {
        ruleId: selectedReviewRuleId,
        issueType: reviewIssueType,
        originState,
        originDistrict,
        destinationState,
        destinationDistrict,
        sourceUrl: reviewSourceUrl,
        note: reviewNote,
      },
      sourceReviewDrafts
    );
    if (!result.ok) {
      setSourceReviewError(result.error);
      return;
    }
    if (result.duplicate) {
      setLiveAnnouncement('An equivalent source review draft is already in this workspace.');
      return;
    }
    const nextDrafts = [...sourceReviewDrafts, result.entry];
    setSourceReviewDrafts(nextDrafts);
    persistIfConsented({ sourceReviewDrafts: nextDrafts });
    setReviewSourceUrl('');
    setReviewNote('');
    setLiveAnnouncement('Source review draft added locally. It has not been submitted.');
  };

  const handleRemoveSourceReviewDraft = (draftId) => {
    const nextDrafts = sourceReviewDrafts.filter((draft) => draft.id !== draftId);
    setSourceReviewDrafts(nextDrafts);
    persistIfConsented({ sourceReviewDrafts: nextDrafts });
    setLiveAnnouncement('Source review draft removed from this workspace.');
  };

  const handleSubmitSourceReviewDraft = async (draftId) => {
    const draft = sourceReviewDrafts.find((entry) => entry.id === draftId);
    if (!draft || draft.submitted || submittingSourceReviewId) return;
    setSourceReviewError('');
    if (isOffline) {
      setSourceReviewError(copy.sourceReviewSubmitOffline);
      return;
    }

    setSubmittingSourceReviewId(draftId);
    try {
      const response = await fetch('/api/migrant-portability-source-reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ruleId: draft.ruleId,
          issueType: draft.issueType,
          originState: draft.corridor?.originState || originState,
          originDistrict: draft.corridor?.originDistrict || '',
          destinationState: draft.corridor?.destinationState || destinationState,
          destinationDistrict: draft.corridor?.destinationDistrict || '',
          sourceUrl: draft.sourceUrl || '',
          note: draft.note || '',
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || copy.sourceReviewSubmitFailure);
      const nextDrafts = sourceReviewDrafts.map((entry) => entry.id === draftId
        ? { ...entry, submitted: true, status: SOURCE_REVIEW_PENDING_STATUS, submittedAt: new Date().toISOString() }
        : entry);
      setSourceReviewDrafts(nextDrafts);
      persistIfConsented({ sourceReviewDrafts: nextDrafts });
      setLiveAnnouncement(copy.sourceReviewSubmitSuccess);
    } catch {
      setSourceReviewError(copy.sourceReviewSubmitFailure);
    } finally {
      setSubmittingSourceReviewId('');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    setActiveTab(TAB_IDS[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <main
      className={`mwp-page ${lowBandwidth ? 'mwp-page--low-bandwidth' : ''}`}
      aria-label="Migrant Worker Welfare Entitlement Portability and Interstate Case Handover"
    >
      <div className="mwp-live-sr" aria-live="polite" role="status">
        {liveAnnouncement}
      </div>

      <header className="mwp-hero">
        <div className="mwp-hero-top">
          <span className="mwp-eyebrow">{copy.eyebrow}</span>
          <span
            className={`mwp-conn-badge ${isOffline ? 'mwp-conn-badge--offline' : 'mwp-conn-badge--online'}`}
            data-testid="network-status-badge"
          >
            {isOffline ? copy.offlineBadge : copy.onlineBadge}
          </span>
        </div>

        <h1 className="mwp-title">{plainLanguage ? copy.plainTitle : copy.title}</h1>
        <a href="/learn/welfare-continuity">Plan welfare services and address updates after an interstate move</a>
        <p className="mwp-subtitle">{copy.subtitle}</p>

        <div className="mwp-controls-bar">
          <div className="mwp-field">
            <label htmlFor="mwp-language">{copy.languageLabel}</label>
            <select
              id="mwp-language"
              value={language}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`mwp-toggle-btn ${plainLanguage ? 'is-active' : ''}`}
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((p) => !p)}
          >
            {copy.plainLanguageLabel}: {plainLanguage ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            className={`mwp-toggle-btn ${lowBandwidth ? 'is-active' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((b) => !b)}
          >
            {copy.lowBandwidthLabel}: {lowBandwidth ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="mwp-guardrail-grid">
          <div className="mwp-notice mwp-notice--privacy" role="note">
            {NO_CREDENTIALS_NOTICE}
          </div>
          <div className="mwp-notice mwp-notice--rereg" role="note">
            {NO_AUTO_TRANSFER_NOTICE}
          </div>
        </div>
      </header>

      <section className="mwp-corridor-panel" aria-labelledby="corridor-heading">
        <h2 id="corridor-heading" className="mwp-section-title">
          Select State-to-State Relocation Corridor
        </h2>

        <div className="mwp-corridor-grid">
          <div className="mwp-field">
            <label htmlFor="mwp-origin-state">{copy.originStateLabel}</label>
            <select
              id="mwp-origin-state"
              value={originState}
              onChange={(e) => handleOriginChange(e.target.value)}
            >
              <option value="">-- Select Origin State --</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={`orig-${st}`} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="mwp-field">
            <label htmlFor="mwp-origin-district">{copy.originDistrictLabel}</label>
            <input
              id="mwp-origin-district"
              type="text"
              maxLength={80}
              value={originDistrict}
              placeholder={copy.districtPlaceholder}
              aria-describedby="mwp-district-hint"
              aria-invalid={Boolean(corridorInputError)}
              onChange={(event) => handleOriginDistrictChange(event.target.value)}
            />
          </div>

          <div className="mwp-swap-wrap">
            <button
              type="button"
              className="mwp-secondary-btn"
              onClick={handleSwapStates}
              aria-label="Swap origin and destination states"
            >
              ⇄ Swap States
            </button>
          </div>

          <div className="mwp-field">
            <label htmlFor="mwp-destination-state">{copy.destinationStateLabel}</label>
            <select
              id="mwp-destination-state"
              value={destinationState}
              onChange={(e) => handleDestinationChange(e.target.value)}
            >
              <option value="">-- Select Destination State --</option>
              {INDIAN_STATES_AND_UTS.map((st) => (
                <option key={`dest-${st}`} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="mwp-field">
            <label htmlFor="mwp-destination-district">{copy.destinationDistrictLabel}</label>
            <input
              id="mwp-destination-district"
              type="text"
              maxLength={80}
              value={destinationDistrict}
              placeholder={copy.districtPlaceholder}
              aria-describedby="mwp-district-hint"
              aria-invalid={Boolean(corridorInputError)}
              onChange={(event) => handleDestinationDistrictChange(event.target.value)}
            />
          </div>

          <div className="mwp-field">
            <label htmlFor="mwp-benefit-category">{copy.benefitCategoryLabel}</label>
            <select
              id="mwp-benefit-category"
              value={benefitCategory}
              onChange={(e) => {
                setBenefitCategory(e.target.value);
                persistIfConsented({ benefitCategory: e.target.value });
              }}
            >
              <option value="ALL">All Categories (Ration, Social Security, Worker Board)</option>
              {BENEFIT_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p id="mwp-district-hint" className="mwp-district-hint">{copy.districtHint}</p>
        {corridorInputError && (
          <div className="mwp-flag-alert" role="alert" data-testid="corridor-input-error">
            {corridorInputError}
          </div>
        )}
        <FamilyHandoff origin={originState} destination={destinationState} language={language}
          conflicts={comparison.stats.conflictingCount} />

        <div className="mwp-fixture-bar">
          <span className="mwp-fixture-label">{copy.sampleFixtureLabel}:</span>
          <div className="mwp-fixture-buttons">
            {SAMPLE_MIGRANT_FIXTURES.map((fixture) => (
              <button
                key={fixture.id}
                type="button"
                className="mwp-chip-btn"
                onClick={() => handleLoadFixture(fixture.id)}
              >
                {fixture.label}
              </button>
            ))}
          </div>
        </div>

        {comparison.requiresHumanVerification && (
          <div
            className="mwp-human-verify-banner"
            role="alert"
            data-testid="human-verification-banner"
          >
            <strong>{copy.humanVerificationHeading}:</strong>{' '}
            <span>
              {comparison.missingDataWarnings.length > 0
                ? comparison.missingDataWarnings.map((w) => w.message).join(' ')
                : `${comparison.stats.humanVerificationCount} rule(s) in this corridor have expired sources (>90 days), missing data, or conflicting official guidance and must be verified with the designated office.`}
            </span>
          </div>
        )}
      </section>

      <div className="mwp-tabs" role="tablist" aria-label="Portability workflow sections">
        {[
          { id: 'comparison', label: copy.tabComparison },
          { id: 'checklists', label: copy.tabChecklists },
          { id: 'documents', label: copy.tabDocuments },
          { id: 'handover', label: `${copy.tabHandover} (${handoverSummary.total})` },
          { id: 'graph', label: handoffText(language)('title') },
          { id: 'source_review', label: copy.tabSourceReview },
        ].map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`mwp-tab-btn ${isSelected ? 'is-selected' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'comparison' && (
        <section
          id="panel-comparison"
          role="tabpanel"
          aria-labelledby="tab-comparison"
          className="mwp-panel"
        >
          <div className="mwp-stats-strip">
            <div className="mwp-stat-box">
              <span className="mwp-stat-val">{comparison.stats.verifiedCount}</span>
              <span className="mwp-stat-lbl">Verified Rules</span>
            </div>
            <div className="mwp-stat-box">
              <span className="mwp-stat-val">{comparison.stats.reRegistrationRequiredCount}</span>
              <span className="mwp-stat-lbl">Re-Registration Needed</span>
            </div>
            <div className="mwp-stat-box mwp-stat-box--warn">
              <span className="mwp-stat-val">{comparison.stats.humanVerificationCount}</span>
              <span className="mwp-stat-lbl">Human Verification Flags</span>
            </div>
          </div>

          <div className="mwp-portals-comparison">
            <div className="mwp-portal-box">
              <h3>
                Origin Offices & Official Portals ({comparison.originState || 'Not Selected'})
              </h3>
              {comparison.originProfile ? (
                <ul>
                  {Object.entries(comparison.originProfile.portals).map(([cat, info]) => (
                    <li key={`orig-portal-${cat}`}>
                      <strong>{cat.replace('_', ' ')}:</strong> {info.officeName} —{' '}
                      {info.portalUrl ? (
                        <a href={info.portalUrl} target="_blank" rel="noopener noreferrer">
                          {info.portalUrl}
                        </a>
                      ) : (
                        <span>Verify at district office</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mwp-muted">
                  No verified offline portal directory entry for origin state. Confirm at the
                  District Labour or Supply Office.
                </p>
              )}
            </div>

            <div className="mwp-portal-box">
              <h3>
                Destination Offices & Official Portals (
                {comparison.destinationState || 'Not Selected'})
              </h3>
              {comparison.destinationProfile ? (
                <ul>
                  {Object.entries(comparison.destinationProfile.portals).map(([cat, info]) => (
                    <li key={`dest-portal-${cat}`}>
                      <strong>{cat.replace('_', ' ')}:</strong> {info.officeName} —{' '}
                      {info.portalUrl ? (
                        <a href={info.portalUrl} target="_blank" rel="noopener noreferrer">
                          {info.portalUrl}
                        </a>
                      ) : (
                        <span>Verify at district office</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mwp-muted">
                  No verified offline portal directory entry for destination state. Confirm at the
                  District Labour or Supply Office.
                </p>
              )}
            </div>
          </div>

          <div className="mwp-layer-block" data-testid="layer-central">
            <h3>{copy.layerCentral}</h3>
            <div className="mwp-rules-list">
              {comparison.centralRules.map((rule) => (
                <RuleCard key={rule.id} rule={rule} plainLanguage={plainLanguage} />
              ))}
            </div>
          </div>

          <div className="mwp-layer-block" data-testid="layer-origin">
            <h3>
              {copy.layerOrigin}: {comparison.originState || 'None'}
            </h3>
            {comparison.originRules.length === 0 ? (
              <p className="mwp-muted">Select an origin state to inspect origin-state rules.</p>
            ) : (
              <div className="mwp-rules-list">
                {comparison.originRules.map((rule) => (
                  <RuleCard key={rule.id} rule={rule} plainLanguage={plainLanguage} />
                ))}
              </div>
            )}
          </div>

          <div className="mwp-layer-block" data-testid="layer-destination">
            <h3>
              {copy.layerDestination}: {comparison.destinationState || 'None'}
            </h3>
            {comparison.destinationRules.length === 0 ? (
              <p className="mwp-muted">
                Select a destination state to inspect destination-state rules.
              </p>
            ) : (
              <div className="mwp-rules-list">
                {comparison.destinationRules.map((rule) => (
                  <RuleCard key={rule.id} rule={rule} plainLanguage={plainLanguage} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'checklists' && (
        <section
          id="panel-checklists"
          role="tabpanel"
          aria-labelledby="tab-checklists"
          className="mwp-panel"
        >
          <div className="mwp-section-header">
            <h2>
              Address, Registration & Identity Update Checklist ({checklist.completedCount}/
              {checklist.totalCount})
            </h2>
          </div>

          <div className="mwp-checklist-groups">
            {checklist.groups.map((group) => (
              <div key={group.id} className="mwp-checklist-card">
                <h3>
                  {group.label} ({group.completedCount}/{group.totalCount})
                </h3>
                <ul className="mwp-check-list">
                  {group.items.map((item) => (
                    <li key={item.id} className="mwp-check-item">
                      <label className="mwp-check-label">
                        <input
                          type="checkbox"
                          checked={item.completed}
                          onChange={() => handleToggleChecklistItem(item.id)}
                        />
                        <span>
                          <strong>{item.title}</strong>
                          <span className="mwp-check-guidance">{item.guidance}</span>
                          {item.officialPortalUrl && (
                            <a
                              href={item.officialPortalUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mwp-inline-link"
                            >
                              Official Portal: {item.officialPortalUrl}
                            </a>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'documents' && (
        <section
          id="panel-documents"
          role="tabpanel"
          aria-labelledby="tab-documents"
          className="mwp-panel"
        >
          <div className="mwp-section-header">
            <h2>
              Multilingual Document Checklist ({documents.readyCount}/{documents.totalCount})
            </h2>
            <div className="mwp-action-row">
              <button
                type="button"
                className="mwp-primary-btn"
                onClick={() => typeof window !== 'undefined' && window.print?.()}
              >
                {copy.printSummaryBtn}
              </button>
              <button
                type="button"
                className="mwp-secondary-btn"
                onClick={() =>
                  triggerDownload(
                    'migrant-portability-case-summary.md',
                    exportCaseSummaryMarkdown(printableSummary),
                    'text/markdown'
                  )
                }
              >
                {copy.exportMarkdownBtn}
              </button>
              <button
                type="button"
                className="mwp-secondary-btn"
                onClick={() =>
                  triggerDownload(
                    'migrant-portability-case-summary.json',
                    exportCaseSummaryJson(printableSummary),
                    'application/json'
                  )
                }
              >
                {copy.exportJsonBtn}
              </button>
            </div>
          </div>

          <ul className="mwp-doc-list" data-testid="multilingual-doc-list">
            {documents.items.map((doc) => (
              <li key={doc.id} className="mwp-doc-item">
                <label className="mwp-check-label">
                  <input
                    type="checkbox"
                    checked={doc.ready}
                    onChange={() => handleToggleDocumentItem(doc.id)}
                  />
                  <span>
                    <strong>{doc.title}</strong>
                    {doc.requiresReRegistration && (
                      <span className="mwp-badge mwp-badge--rereg">Re-Registration Item</span>
                    )}
                    <span className="mwp-check-guidance">{doc.note}</span>
                    {doc.officialPortalUrl && (
                      <a
                        href={doc.officialPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mwp-inline-link"
                      >
                        Official Portal: {doc.officialPortalUrl}
                      </a>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <div className="mwp-print-summary" data-testid="printable-case-summary">
            <h3>Printable Interstate Case Summary</h3>
            <p>
              <strong>Corridor:</strong> {printableSummary.corridor.originState} →{' '}
              {printableSummary.corridor.destinationState} | <strong>Date:</strong>{' '}
              {printableSummary.generatedOn} | <strong>Human Verification Needed:</strong>{' '}
              {printableSummary.corridor.requiresHumanVerification ? 'Yes' : 'No'}
            </p>
            <p>
              <strong>District Context:</strong>{' '}
              {printableSummary.corridor.originDistrict || 'Origin not provided'} →{' '}
              {printableSummary.corridor.destinationDistrict || 'Destination not provided'}.
              {' '}District-specific rules and offices are not verified by this guide.
            </p>
            <p>
              <strong>Update Checklist:</strong> {printableSummary.checklistSummary.completedCount}/
              {printableSummary.checklistSummary.totalCount} | <strong>Documents Ready:</strong>{' '}
              {printableSummary.documentsSummary.readyCount}/
              {printableSummary.documentsSummary.totalCount} | <strong>Handover Cases:</strong>{' '}
              {printableSummary.handoverSummary.total}
            </p>
          </div>
        </section>
      )}

      {activeTab === 'handover' && (
        <section
          id="panel-handover"
          role="tabpanel"
          aria-labelledby="tab-handover"
          className="mwp-panel"
        >
          <h2>Interstate Case Handover Tracker (Pending Applications & Grievances)</h2>

          <div className="mwp-consent-card">
            <div>
              <strong>{copy.consentHeading}:</strong>{' '}
              <span>
                {consentGranted
                  ? 'Enabled — sanitized drafts stay on this device only.'
                  : 'Disabled — nothing is saved in browser storage until you opt in.'}
              </span>
            </div>
            <div className="mwp-action-row">
              <button
                type="button"
                className="mwp-secondary-btn"
                onClick={handleToggleConsent}
              >
                {consentGranted ? 'Withdraw Consent & Clear' : 'Enable Local Offline Save'}
              </button>
              <button
                type="button"
                className="mwp-danger-btn"
                onClick={handlePurgeLocalData}
              >
                Purge Local Drafts
              </button>
            </div>
          </div>

          <form className="mwp-handover-form" onSubmit={handleAddHandover}>
            <h3>Add Pending Application or Grievance</h3>
            {handoverError && (
              <div className="mwp-flag-alert" role="alert" data-testid="handover-error">
                {handoverError}
              </div>
            )}

            <div className="mwp-form-grid">
              <div className="mwp-field">
                <label htmlFor="ho-title">Case / Application Title</label>
                <input
                  id="ho-title"
                  type="text"
                  value={newHandover.title}
                  onChange={(e) => setNewHandover((s) => ({ ...s, title: e.target.value }))}
                  placeholder="e.g., Pending Origin BOCW Maternity Claim"
                />
              </div>

              <div className="mwp-field">
                <label htmlFor="ho-type">Case Type</label>
                <select
                  id="ho-type"
                  value={newHandover.type}
                  onChange={(e) => setNewHandover((s) => ({ ...s, type: e.target.value }))}
                >
                  {HANDOVER_ITEM_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mwp-field">
                <label htmlFor="ho-category">Benefit Category</label>
                <select
                  id="ho-category"
                  value={newHandover.category}
                  onChange={(e) => setNewHandover((s) => ({ ...s, category: e.target.value }))}
                >
                  {BENEFIT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mwp-field">
                <label htmlFor="ho-ref">Masked Reference ID (No Aadhaar / Bank / IFSC)</label>
                <input
                  id="ho-ref"
                  type="text"
                  value={newHandover.maskedReferenceId}
                  onChange={(e) =>
                    setNewHandover((s) => ({ ...s, maskedReferenceId: e.target.value }))
                  }
                  placeholder="e.g., UPBOCW-****-4821"
                />
              </div>

              <div className="mwp-field">
                <label htmlFor="ho-origin-office">Origin Office / Portal</label>
                <input
                  id="ho-origin-office"
                  type="text"
                  value={newHandover.originOffice}
                  onChange={(e) =>
                    setNewHandover((s) => ({ ...s, originOffice: e.target.value }))
                  }
                  placeholder="e.g., ALC Office, Prayagraj"
                />
              </div>

              <div className="mwp-field">
                <label htmlFor="ho-dest-office">Destination Office / Portal</label>
                <input
                  id="ho-dest-office"
                  type="text"
                  value={newHandover.destinationOffice}
                  onChange={(e) =>
                    setNewHandover((s) => ({ ...s, destinationOffice: e.target.value }))
                  }
                  placeholder="e.g., MBOCWWB WFC, Pune"
                />
              </div>

              <div className="mwp-field mwp-field--full">
                <label htmlFor="ho-next-action">Next Handover Action</label>
                <input
                  id="ho-next-action"
                  type="text"
                  value={newHandover.nextAction}
                  onChange={(e) =>
                    setNewHandover((s) => ({ ...s, nextAction: e.target.value }))
                  }
                  placeholder="e.g., Follow up on pending origin order before fresh destination filing"
                />
              </div>
            </div>

            <button type="submit" className="mwp-primary-btn">
              Add to Handover Tracker
            </button>
          </form>

          <div className="mwp-handover-list" data-testid="handover-list">
            {handoverItems.length === 0 ? (
              <p className="mwp-muted">No pending handover cases logged yet.</p>
            ) : (
              handoverItems.map((item) => (
                <article key={item.id} className="mwp-handover-card">
                  <div className="mwp-rule-header">
                    <h4>{item.title}</h4>
                    <span className="mwp-badge mwp-badge--info">{item.maskedReferenceId}</span>
                  </div>
                  <p className="mwp-handover-route">
                    <strong>Origin:</strong> {item.originOffice} → <strong>Destination:</strong>{' '}
                    {item.destinationOffice}
                  </p>
                  {item.nextAction && (
                    <p className="mwp-handover-action">
                      <strong>Next Step:</strong> {item.nextAction}
                    </p>
                  )}
                  <div className="mwp-handover-controls">
                    <label htmlFor={`status-${item.id}`}>Status:</label>
                    <select
                      id={`status-${item.id}`}
                      value={item.status}
                      onChange={(e) => handleHandoverStatusChange(item.id, e.target.value)}
                    >
                      {HANDOVER_STATUSES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="mwp-danger-btn"
                      onClick={() => handleRemoveHandover(item.id)}
                    >
                      Remove
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      )}
      <section id="panel-graph" role="tabpanel" aria-labelledby="tab-graph" hidden={activeTab !== 'graph'} className="mwp-panel">
        <FamilyServiceHandoff origin={originState} destination={destinationState} language={language}
          state={familyHandoff} onChange={handleFamilyChange} consent={consentGranted} onToggleConsent={handleToggleConsent} />
      </section>
      <section
        id="panel-source_review"
        role="tabpanel"
        aria-labelledby="tab-source_review"
        hidden={activeTab !== 'source_review'}
        className="mwp-panel"
        data-testid="source-review-workspace"
      >
        <h2>{copy.sourceReviewTitle}</h2>
        <p>{copy.sourceReviewIntro}</p>
        <div className="mwp-human-verify-banner" role="note">{copy.sourceReviewNotice}</div>
        <form className="mwp-handover-form" onSubmit={handleAddSourceReviewDraft}>
          {sourceReviewError && (
            <div className="mwp-flag-alert" role="alert" data-testid="source-review-error">
              {sourceReviewError}
            </div>
          )}
          <div className="mwp-form-grid">
            <div className="mwp-field">
              <label htmlFor="mwp-review-rule">{copy.sourceReviewRuleLabel}</label>
              <select
                id="mwp-review-rule"
                value={selectedReviewRuleId}
                onChange={(event) => setReviewRuleId(event.target.value)}
              >
                {sourceReviewOptions.length === 0 && <option value="">No rule records in this corridor</option>}
                {sourceReviewOptions.map((rule) => (
                  <option key={rule.id} value={rule.id}>{rule.title}</option>
                ))}
              </select>
            </div>
            <div className="mwp-field">
              <label htmlFor="mwp-review-type">{copy.sourceReviewIssueLabel}</label>
              <select
                id="mwp-review-type"
                value={reviewIssueType}
                onChange={(event) => setReviewIssueType(event.target.value)}
              >
                {Object.values(SOURCE_REVIEW_ISSUE_TYPES).map((issueType) => (
                  <option key={issueType} value={issueType}>{copy.sourceReviewIssueTypes[issueType]}</option>
                ))}
              </select>
            </div>
            <div className="mwp-field">
              <label htmlFor="mwp-review-url">{copy.sourceReviewUrlLabel}</label>
              <input
                id="mwp-review-url"
                type="url"
                value={reviewSourceUrl}
                onChange={(event) => setReviewSourceUrl(event.target.value)}
              />
            </div>
            <div className="mwp-field mwp-field--full">
              <label htmlFor="mwp-review-note">{copy.sourceReviewNoteLabel}</label>
              <textarea
                id="mwp-review-note"
                rows={3}
                maxLength={800}
                value={reviewNote}
                onChange={(event) => setReviewNote(event.target.value)}
              />
            </div>
          </div>
          <div className="mwp-action-row">
            <button type="submit" className="mwp-primary-btn" disabled={!sourceReviewOptions.length}>
              {copy.sourceReviewAdd}
            </button>
            <button
              type="button"
              className="mwp-secondary-btn"
              onClick={() => triggerDownload(
                'migrant-portability-source-review-drafts.json',
                exportSourceReviewDraftsJson(sourceReviewDrafts),
                'application/json'
              )}
            >
              {copy.sourceReviewExport}
            </button>
          </div>
        </form>
        <div className="mwp-handover-list" data-testid="source-review-queue">
          {sourceReviewDrafts.length === 0 ? (
            <p className="mwp-muted">{copy.sourceReviewEmpty}</p>
          ) : sourceReviewDrafts.map((draft) => (
            <article className="mwp-handover-card" key={draft.id}>
              <div className="mwp-rule-header">
                <h3>{copy.sourceReviewIssueTypes[draft.issueType] || draft.issueType}</h3>
                <span className={`mwp-badge ${draft.submitted ? 'mwp-badge--info' : 'mwp-badge--warn'}`}>
                  {draft.submitted ? copy.sourceReviewQueued : copy.sourceReviewStatus}
                </span>
              </div>
              <p>
                {draft.corridor?.originState || 'Origin not selected'}
                {draft.corridor?.originDistrict ? ` / ${draft.corridor.originDistrict}` : ''}
                {' → '}
                {draft.corridor?.destinationState || 'Destination not selected'}
                {draft.corridor?.destinationDistrict ? ` / ${draft.corridor.destinationDistrict}` : ''}
              </p>
              <p><strong>Rule:</strong> {sourceReviewOptions.find((rule) => rule.id === draft.ruleId)?.title || draft.ruleId}</p>
              {draft.sourceUrl && <p><a href={draft.sourceUrl} target="_blank" rel="noopener noreferrer">{draft.sourceUrl}</a></p>}
              {draft.note && <p>{draft.note}</p>}
              {!draft.submitted && (
                <button
                  type="button"
                  className="mwp-primary-btn"
                  onClick={() => handleSubmitSourceReviewDraft(draft.id)}
                  disabled={submittingSourceReviewId === draft.id}
                >
                  {submittingSourceReviewId === draft.id ? copy.sourceReviewSubmitting : copy.sourceReviewSubmit}
                </button>
              )}
              <button
                type="button"
                className="mwp-danger-btn"
                onClick={() => handleRemoveSourceReviewDraft(draft.id)}
              >
                {copy.sourceReviewRemove}
              </button>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
