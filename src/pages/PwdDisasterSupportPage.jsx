import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  LifeBuoy,
  Loader2,
  Phone,
  RefreshCw,
  RotateCcw,
  Share2,
  ShieldAlert,
  Trash2,
  Volume2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { useAccessibility } from '../context/AccessibilityContext';
import { LanguageContext } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import { SUPPORTED_DOCUMENTS_CATALOG } from '../services/lostDocumentRecoveryNavigatorService';
import {
  ACCESSIBLE_ALERT_CHANNELS,
  INDIAN_STATES_AND_UTS,
  NON_GUARANTEE_DISCLAIMER,
  PRIVATE_DATA_OMITTED_NOTE,
  PWD_DISASTER_CATEGORIES,
  PWD_DISASTER_RULES,
  PWD_OFFICIAL_CONTACTS,
  PWD_PREPAREDNESS_CHECKLIST_ITEMS,
  PWD_STATE_PROVISIONS,
  PWD_SUPPORT_NEEDS,
  buildSafeAnalyticsEvent,
  buildSafeShareUrl,
  evaluatePwdAssistanceGuide,
  filterOfficialContacts,
  filterPwdDisasterRules,
  filterStateProvisions,
  formatAlertSummaryText,
  getEffectiveRuleState,
  getLocalizedRuleContent,
  hasSensitiveOrMedicalData,
  parseSafeFilterParams,
} from '../services/pwdDisasterSupportService';
import {
  DEFAULT_ALERT_PREFERENCES,
  deletePwdPreparednessData,
  exportPwdPreparednessJson,
  getPwdStorageConsent,
  readPwdPreparednessState,
  savePwdPreparednessState,
  setPwdStorageConsent,
} from '../services/pwdDisasterSupportStorage';
import { copyLinkToClipboard } from '../services/directoryShareLinkService';
import { safeHttpUrl, safeTelHref } from '../utils/safeContent';
import { FALLBACK_NOTE, isServiceContentTranslated } from '../utils/translationCoverage';
import './PwdDisasterSupportPage.css';

const STATUS_LABELS = {
  active: 'Active',
  expired: 'Expired',
  paused: 'Paused',
  unavailable: 'Unavailable',
  unverified: 'Unverified',
  needs_reverification: 'Needs re-verification',
};

const CATEGORY_TABS = [
  { id: 'all', label: 'All Topics' },
  ...PWD_DISASTER_CATEGORIES,
];

function formatJurisdiction(jurisdiction) {
  if (!jurisdiction || !jurisdiction.level) return 'Jurisdiction unverified';
  if (jurisdiction.level === 'national') return 'All India (National)';
  if (jurisdiction.level === 'state') return jurisdiction.states?.join(', ') || 'State / UT';
  return `${jurisdiction.districts?.join(', ') || ''} ${jurisdiction.states?.[0] || ''}`.trim();
}

export default function PwdDisasterSupportPage({
  loadingOverride = false,
  offlineOverride,
  serviceUnavailableOverride = false,
  loadProvisionsSnapshot,
  referenceDate,
} = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialUrlFilters = useMemo(() => parseSafeFilterParams(searchParams), [searchParams]);
  const langCtx = useContext(LanguageContext);
  const language = langCtx?.language || 'en';
  const contextPlainLang = langCtx?.isPlainLanguage || false;
  const toggleContextPlainLang = langCtx?.togglePlainLanguage;
  const t = (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback);

  const a11y = useAccessibility();
  const network = useNetwork();
  const [browserOffline, setBrowserOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );
  const isOffline =
    typeof offlineOverride === 'boolean'
      ? offlineOverride
      : network
        ? network.isOnline === false
        : browserOffline;

  const [defaultToday] = useState(() => new Date().toISOString().slice(0, 10));
  const effectiveRefDate = referenceDate || defaultToday;

  const [rulesData, setRulesData] = useState(() => PWD_DISASTER_RULES);
  const [stateProvisionsData, setStateProvisionsData] = useState(() => PWD_STATE_PROVISIONS);
  const [contactsData, setContactsData] = useState(() => PWD_OFFICIAL_CONTACTS);
  const [isLoading, setIsLoading] = useState(Boolean(loadingOverride || loadProvisionsSnapshot));
  const [serviceUnavailable, setServiceUnavailable] = useState(Boolean(serviceUnavailableOverride));
  const [plainLanguageLocal, setPlainLanguageLocal] = useState(false);
  const plainLanguageMode = contextPlainLang || plainLanguageLocal;
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);

  // Filters synced to safe URL query parameters (never private notes, medical details, or locations)
  const [categoryFilter, setCategoryFilter] = useState(() => initialUrlFilters.category);
  const [stateFilter, setStateFilter] = useState(() => initialUrlFilters.state);
  const [statusFilter, setStatusFilter] = useState(() => initialUrlFilters.status);
  const [needFilter, setNeedFilter] = useState(() => initialUrlFilters.need);
  const [hideStale, setHideStale] = useState(false);
  const [queryFilter, setQueryFilter] = useState(() => initialUrlFilters.q);

  // Assistance Guide form state
  const [guideState, setGuideState] = useState('All India');
  const [guideNeed, setGuideNeed] = useState('mobility_wheelchair');
  const [guidePhase, setGuidePhase] = useState('post_disaster');
  const [lostDocuments, setLostDocuments] = useState('no');
  const [lostDocType, setLostDocType] = useState('DOC_AADHAAR');
  const [deviceDamaged, setDeviceDamaged] = useState('no');
  const [guideResult, setGuideResult] = useState(null);
  const [guideError, setGuideError] = useState('');

  // Optional local storage consent, checklist, alert preferences & private notes
  const [consentGranted, setConsentGranted] = useState(() => getPwdStorageConsent());
  const [initialLoaded] = useState(() => readPwdPreparednessState());
  const [completedChecklist, setCompletedChecklist] = useState(
    () => initialLoaded.completedChecklist || {}
  );
  const [alertPreferences, setAlertPreferences] = useState(
    () => initialLoaded.alertPreferences || DEFAULT_ALERT_PREFERENCES
  );
  const [privateNote, setPrivateNote] = useState(() => initialLoaded.privateNote || '');
  const [noteError, setNoteError] = useState('');
  const [storageStatus, setStorageStatus] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');
  const [alertCopied, setAlertCopied] = useState(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState(() =>
    initialUrlFilters.queryBlockedForPrivacy
      ? 'Text resembling personal details was removed from the search parameter.'
      : ''
  );
  const [exportPreview, setExportPreview] = useState('');

  const tabRefs = useRef([]);

  const applySnapshot = useCallback((snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') {
      throw new Error('Empty snapshot');
    }
    if (Array.isArray(snapshot.rules) && snapshot.rules.length > 0) {
      setRulesData(snapshot.rules);
    }
    if (Array.isArray(snapshot.provisions) && snapshot.provisions.length > 0) {
      setStateProvisionsData(snapshot.provisions);
    }
    if (Array.isArray(snapshot.contacts) && snapshot.contacts.length > 0) {
      setContactsData(snapshot.contacts);
    }
    setServiceUnavailable(false);
    setLiveAnnouncement('Disaster relief and assistive-device records loaded.');
  }, []);

  const syncProvisions = useCallback(async () => {
    if (!loadProvisionsSnapshot) {
      setRulesData(PWD_DISASTER_RULES);
      setStateProvisionsData(PWD_STATE_PROVISIONS);
      setContactsData(PWD_OFFICIAL_CONTACTS);
      setIsLoading(false);
      setServiceUnavailable(false);
      setLiveAnnouncement('Showing verified offline and local records.');
      return;
    }
    setIsLoading(true);
    setServiceUnavailable(false);
    try {
      const snapshot = await loadProvisionsSnapshot();
      applySnapshot(snapshot);
    } catch {
      setRulesData(PWD_DISASTER_RULES);
      setStateProvisionsData(PWD_STATE_PROVISIONS);
      setContactsData(PWD_OFFICIAL_CONTACTS);
      setServiceUnavailable(true);
      setLiveAnnouncement('Live portal sync unavailable. Bundled verified and unverified records shown.');
    } finally {
      setIsLoading(false);
    }
  }, [loadProvisionsSnapshot, applySnapshot]);

  useEffect(() => {
    if (!loadProvisionsSnapshot) return undefined;
    let active = true;
    Promise.resolve()
      .then(() => loadProvisionsSnapshot())
      .then((snapshot) => {
        if (!active) return;
        applySnapshot(snapshot);
        setIsLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setRulesData(PWD_DISASTER_RULES);
        setStateProvisionsData(PWD_STATE_PROVISIONS);
        setContactsData(PWD_OFFICIAL_CONTACTS);
        setServiceUnavailable(true);
        setLiveAnnouncement('Live portal sync unavailable. Bundled verified and unverified records shown.');
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadProvisionsSnapshot, applySnapshot]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setBrowserOffline(false);
    const onOffline = () => setBrowserOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const rulesFiltered = useMemo(
    () =>
      filterPwdDisasterRules({
        rules: rulesData,
        category: categoryFilter,
        status: statusFilter,
        state: stateFilter,
        supportNeed: needFilter,
        query: queryFilter,
        hideStale,
        referenceDate: effectiveRefDate,
      }),
    [rulesData, categoryFilter, statusFilter, stateFilter, needFilter, queryFilter, hideStale, effectiveRefDate]
  );

  const statesFiltered = useMemo(
    () =>
      filterStateProvisions({
        provisions: stateProvisionsData,
        state: stateFilter,
        status: statusFilter,
        query: queryFilter,
        referenceDate: effectiveRefDate,
      }),
    [stateProvisionsData, stateFilter, statusFilter, queryFilter, effectiveRefDate]
  );

  const contactsFiltered = useMemo(
    () =>
      filterOfficialContacts({
        contacts: contactsData,
        state: stateFilter,
        query: queryFilter,
        referenceDate: effectiveRefDate,
      }),
    [contactsData, stateFilter, queryFilter, effectiveRefDate]
  );

  const checklistCompletedCount = useMemo(
    () => PWD_PREPAREDNESS_CHECKLIST_ITEMS.filter((item) => Boolean(completedChecklist[item.id])).length,
    [completedChecklist]
  );

  const alertSummaryText = useMemo(
    () =>
      formatAlertSummaryText({
        selectedChannels: alertPreferences.channels,
        state: guideState || 'All India',
        supportNeed: guideNeed,
      }),
    [alertPreferences.channels, guideState, guideNeed]
  );

  const handleTogglePlainLanguage = () => {
    if (toggleContextPlainLang) {
      toggleContextPlainLang();
    } else {
      setPlainLanguageLocal((prev) => !prev);
    }
    setLiveAnnouncement(
      `Plain-language mode ${!plainLanguageMode ? 'enabled' : 'disabled'}.`
    );
  };

  const handleRetrySync = () => {
    syncProvisions();
  };

  const handleGuideSubmit = (event) => {
    event.preventDefault();
    const res = evaluatePwdAssistanceGuide({
      state: guideState,
      supportNeed: guideNeed,
      disasterPhase: guidePhase,
      lostDocuments,
      lostDocType,
      deviceDamaged,
      referenceDate: effectiveRefDate,
    });
    if (res.validationError) {
      setGuideError(res.validationError);
      setGuideResult(null);
      return;
    }
    setGuideError('');
    setGuideResult(res);
    buildSafeAnalyticsEvent('pwd_disaster_guide_evaluate', {
      state: guideState,
      need: guideNeed,
      locale: language,
    });
    setLiveAnnouncement(res.headline);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % CATEGORY_TABS.length;
    else if (event.key === 'ArrowLeft')
      nextIndex = (index - 1 + CATEGORY_TABS.length) % CATEGORY_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = CATEGORY_TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = CATEGORY_TABS[nextIndex];
      setCategoryFilter(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
      setLiveAnnouncement(`Filtered rules to ${nextTab.label}.`);
    }
  };

  const handleResetFilters = () => {
    setCategoryFilter('all');
    setStateFilter('all');
    setStatusFilter('all');
    setNeedFilter('all');
    setHideStale(false);
    setQueryFilter('');
    setSearchParams(new URLSearchParams(), { replace: true });
    setLiveAnnouncement('All filters reset.');
  };

  const handleCopyShareLink = async () => {
    const share = buildSafeShareUrl('/pwd-disaster-support', {
      category: categoryFilter,
      state: stateFilter,
      status: statusFilter,
      need: needFilter,
      q: queryFilter,
      privateNote,
      completedChecklist,
      alertPreferences,
    });
    const fullUrl =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}${share.path}`
        : share.path;
    const copied = await copyLinkToClipboard(fullUrl);
    setShareFeedback(
      copied
        ? `Copied safe filter link (${share.path}). ${PRIVATE_DATA_OMITTED_NOTE}`
        : `Safe filter path: ${share.path}. ${PRIVATE_DATA_OMITTED_NOTE}`
    );
  };

  const handleToggleConsent = (nextGranted) => {
    setNoteError('');
    try {
      const res = setPwdStorageConsent(nextGranted, {
        completedChecklist,
        alertPreferences: {
          ...alertPreferences,
          plainLanguagePreferred: plainLanguageMode,
          lowBandwidthPreferred: lowBandwidthMode,
        },
        privateNote,
      });
      setConsentGranted(res.consentGranted);
      setStorageStatus(
        nextGranted
          ? 'Local-device storage consent enabled. Preparedness checklist and alert preferences saved on this browser only.'
          : 'Local storage consent withdrawn and saved preparedness data purged from this browser.'
      );
      setLiveAnnouncement(
        nextGranted ? 'Local browser storage enabled.' : 'Local browser data purged.'
      );
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const persistIfConsented = (nextChecklist, nextAlerts, nextNote) => {
    if (!consentGranted) return;
    try {
      savePwdPreparednessState({
        completedChecklist: nextChecklist,
        alertPreferences: nextAlerts,
        privateNote: nextNote,
      });
      setNoteError('');
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const handleToggleChecklistItem = (id) => {
    const next = { ...completedChecklist, [id]: !completedChecklist[id] };
    setCompletedChecklist(next);
    persistIfConsented(next, alertPreferences, privateNote);
  };

  const handleToggleAlertChannel = (channelId) => {
    const exists = alertPreferences.channels.includes(channelId);
    const nextChannels = exists
      ? alertPreferences.channels.filter((id) => id !== channelId)
      : [...alertPreferences.channels, channelId];
    const nextPrefs = {
      ...alertPreferences,
      channels: nextChannels,
      plainLanguagePreferred: plainLanguageMode,
      lowBandwidthPreferred: lowBandwidthMode,
    };
    setAlertPreferences(nextPrefs);
    persistIfConsented(completedChecklist, nextPrefs, privateNote);
    setLiveAnnouncement('Accessible alert preferences updated.');
  };

  const handleSaveLocalPreparedness = (event) => {
    event.preventDefault();
    setNoteError('');
    if (hasSensitiveOrMedicalData(privateNote)) {
      setNoteError(
        'Blocked for privacy: do not enter Aadhaar, UDID numbers, phone numbers, home addresses, PIN codes, GPS coordinates, or medical diagnoses in local notes.'
      );
      return;
    }
    try {
      if (!consentGranted) {
        const res = setPwdStorageConsent(true, {
          completedChecklist,
          alertPreferences: {
            ...alertPreferences,
            plainLanguagePreferred: plainLanguageMode,
            lowBandwidthPreferred: lowBandwidthMode,
          },
          privateNote,
        });
        setConsentGranted(res.consentGranted);
      } else {
        savePwdPreparednessState({
          completedChecklist,
          alertPreferences: {
            ...alertPreferences,
            plainLanguagePreferred: plainLanguageMode,
            lowBandwidthPreferred: lowBandwidthMode,
          },
          privateNote,
        });
      }
      setStorageStatus('Preparedness checklist, alert preferences, and private note saved locally in this browser.');
      setLiveAnnouncement('Saved locally on this device.');
    } catch (err) {
      setNoteError(err.message);
    }
  };

  const handleExportLocal = () => {
    const json = exportPwdPreparednessJson({
      completedChecklist,
      alertPreferences,
      privateNote,
    });
    setExportPreview(json);
    if (typeof document !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pwd-disaster-preparedness-local.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }
    setStorageStatus('Exported sanitized JSON preparedness summary.');
  };

  const handleDeleteAllLocal = () => {
    deletePwdPreparednessData();
    setConsentGranted(false);
    setCompletedChecklist({});
    setAlertPreferences(DEFAULT_ALERT_PREFERENCES);
    setPrivateNote('');
    setExportPreview('');
    setNoteError('');
    setStorageStatus('Deleted all saved PwD disaster preparedness data from this browser.');
    setLiveAnnouncement('All local preparedness data deleted.');
  };

  const handleCopyAlertSummary = async () => {
    const ok = await copyLinkToClipboard(alertSummaryText);
    setAlertCopied(ok);
    setLiveAnnouncement('Copied accessible emergency alert summary.');
  };

  const handleReadAloud = () => {
    if (a11y.isSpeaking) {
      a11y.stopSpeaking();
      setLiveAnnouncement('Stopped spoken summary.');
    } else {
      a11y.speakText(guideResult ? `${guideResult.headline}. ${alertSummaryText}` : alertSummaryText);
      setLiveAnnouncement('Reading alert summary aloud.');
    }
  };

  const isHighContrastAlertPreferred = alertPreferences.channels.includes('visual_high_contrast');
  const isReducedSensoryPreferred = alertPreferences.channels.includes('reduced_sensory');

  return (
    <div
      className="section pwd-disaster-page"
      data-reduced-sensory={isReducedSensoryPreferred ? 'true' : undefined}
    >
      <div className="container">
        <nav className="pwd-skip-links" aria-label="Section skip links">
          <a className="pwd-skip-link" href="#pwd-guide-form">
            Jump to assistance guide
          </a>
          <a className="pwd-skip-link" href="#pwd-rules-section">
            Jump to scheme &amp; statutory rules
          </a>
          <a className="pwd-skip-link" href="#pwd-state-provisions">
            Jump to state provisions
          </a>
          <a className="pwd-skip-link" href="#pwd-contacts-section">
            Jump to official contacts
          </a>
          <a className="pwd-skip-link" href="#pwd-checklist-section">
            Jump to personal checklist &amp; alerts
          </a>
        </nav>

        <StandardPageHeader
          eyebrow={t('pwdDisasterSupport.eyebrow', 'Emergency & Assistive-Device Support')}
          eyebrowIcon={<LifeBuoy size={16} />}
          badgeText="Source-Verified & Privacy-First"
          badgeType="accent"
          title={t(
            'pwdDisasterSupport.title',
            'Disaster Relief & Assistive-Device Support Guide for Persons with Disabilities'
          )}
          subtitle={t(
            'pwdDisasterSupport.subtitle',
            'Check state disaster authority provisions for accessible evacuation, relief access, lost-document replacement, and repair or replacement of essential assistive devices—without exposing home addresses or medical details.'
          )}
          align="left"
        />

        {/* Accessibility & Display Toolbar */}
        <div className="pwd-a11y-bar" role="region" aria-label="Accessibility and display preferences">
          <button
            type="button"
            className="pwd-btn"
            aria-pressed={plainLanguageMode}
            onClick={handleTogglePlainLanguage}
          >
            {plainLanguageMode ? 'Plain Language: ON' : 'Plain Language: OFF'}
          </button>

          <button
            type="button"
            className="pwd-btn"
            aria-pressed={a11y.isHighContrast}
            onClick={a11y.toggleHighContrast}
          >
            {a11y.isHighContrast ? 'High Contrast: ON' : 'High Contrast: OFF'}
          </button>

          <label className="pwd-label" htmlFor="pwd-text-scale" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
            Text Size
            <select
              id="pwd-text-scale"
              className="pwd-select"
              style={{ width: 'auto' }}
              value={a11y.fontSizeScale}
              onChange={(e) => a11y.setFontSizeScale(e.target.value)}
            >
              <option value="normal">Normal (100%)</option>
              <option value="large">Large (118%)</option>
              <option value="xlarge">Extra Large (135%)</option>
            </select>
          </label>

          <button
            type="button"
            className="pwd-btn"
            aria-pressed={lowBandwidthMode}
            onClick={() => setLowBandwidthMode((v) => !v)}
          >
            {lowBandwidthMode ? 'Low-Bandwidth Text: ON' : 'Low-Bandwidth Text: OFF'}
          </button>

          <button
            type="button"
            className="pwd-btn"
            aria-pressed={a11y.isSpeaking}
            onClick={handleReadAloud}
          >
            <Volume2 size={16} aria-hidden="true" />
            <span>{a11y.isSpeaking ? 'Stop Reading Aloud' : 'Read Summary Aloud'}</span>
          </button>
        </div>

        {/* Language Fallback Notice */}
        {!isServiceContentTranslated(language) && (
          <div className="pwd-banner pwd-banner--warning" role="status">
            <div className="pwd-banner__body">
              <UntranslatedBadge />
              <span>
                Language fallback active ({language}): {FALLBACK_NOTE}
              </span>
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading && (
          <div className="pwd-banner" role="status" aria-live="polite">
            <div className="pwd-banner__body">
              <Loader2 size={18} aria-hidden="true" />
              <span>Loading disaster relief and assistive-device records…</span>
            </div>
          </div>
        )}

        {/* Offline State */}
        {isOffline && (
          <div className="pwd-banner pwd-banner--offline" role="status">
            <div className="pwd-banner__body">
              <WifiOff size={18} aria-hidden="true" />
              <span>
                <strong>Offline mode:</strong> Verified emergency helplines (112, 1070, 1077, 1800 180 5129), bundled provisions, preparedness checklist, and device-local notes remain available without network connectivity.
              </span>
            </div>
          </div>
        )}

        {/* Service Unavailable State */}
        {serviceUnavailable && (
          <div className="pwd-banner pwd-banner--error" role="alert">
            <div className="pwd-banner__body">
              <ShieldAlert size={18} aria-hidden="true" />
              <span>
                <strong>Live portal sync unavailable:</strong> External SDMA/DEPwD portals could not be reached. Showing locally bundled verified and unverified records instead.
              </span>
            </div>
            <button type="button" className="pwd-btn" onClick={handleRetrySync}>
              <RefreshCw size={16} aria-hidden="true" />
              <span>Retry sync</span>
            </button>
          </div>
        )}

        {/* Privacy & Non-Guarantee Banner */}
        <div className="pwd-banner pwd-banner--privacy" role="note">
          <div className="pwd-banner__body">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{NON_GUARANTEE_DISCLAIMER}</span>
          </div>
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {liveAnnouncement}
        </p>

        {/* Section 1: Post-Disaster & Preparedness Assistance Guide */}
        <section id="pwd-guide-form" className="pwd-section" aria-labelledby="pwd-guide-heading">
          <h2 id="pwd-guide-heading" className="pwd-section-title">
            1. Emergency Preparedness &amp; Post-Disaster Assistance Guide
          </h2>
          <p className="pwd-section-subtitle">
            Choose coarse non-identifying options to check evacuation access, disaster relief, lost-document exemptions, and assistive-device repair/replacement routes. Never enter medical diagnoses or home addresses.
          </p>

          <form onSubmit={handleGuideSubmit} noValidate>
            <div className="pwd-grid">
              <div className="pwd-field">
                <label className="pwd-label" htmlFor="pwd-guide-state">
                  State / Union Territory
                </label>
                <select
                  id="pwd-guide-state"
                  className="pwd-select"
                  value={guideState}
                  onChange={(e) => setGuideState(e.target.value)}
                >
                  <option value="">-- Select State / UT --</option>
                  <option value="All India">All India (National Framework)</option>
                  {INDIAN_STATES_AND_UTS.map((stateName) => (
                    <option key={stateName} value={stateName}>
                      {stateName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pwd-field">
                <label className="pwd-label" htmlFor="pwd-guide-need">
                  Functional Access Need (Non-Medical)
                </label>
                <select
                  id="pwd-guide-need"
                  className="pwd-select"
                  value={guideNeed}
                  onChange={(e) => setGuideNeed(e.target.value)}
                >
                  {PWD_SUPPORT_NEEDS.map((need) => (
                    <option key={need.id} value={need.id}>
                      {need.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pwd-field">
                <label className="pwd-label" htmlFor="pwd-guide-phase">
                  Situation Stage
                </label>
                <select
                  id="pwd-guide-phase"
                  className="pwd-select"
                  value={guidePhase}
                  onChange={(e) => setGuidePhase(e.target.value)}
                >
                  <option value="post_disaster">Post-disaster / Active emergency</option>
                  <option value="preparedness">Pre-disaster emergency preparedness</option>
                </select>
              </div>

              <div className="pwd-field">
                <label className="pwd-label" htmlFor="pwd-guide-lost-docs">
                  Lost UDID or Identity Documents?
                </label>
                <select
                  id="pwd-guide-lost-docs"
                  className="pwd-select"
                  value={lostDocuments}
                  onChange={(e) => setLostDocuments(e.target.value)}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — damaged or lost in disaster</option>
                </select>
              </div>

              {lostDocuments === 'yes' && (
                <div className="pwd-field">
                  <label className="pwd-label" htmlFor="pwd-guide-doc-type">
                    Identity Document to Recover (Alongside UDID)
                  </label>
                  <select
                    id="pwd-guide-doc-type"
                    className="pwd-select"
                    value={lostDocType}
                    onChange={(e) => setLostDocType(e.target.value)}
                  >
                    {SUPPORTED_DOCUMENTS_CATALOG.map((doc) => (
                      <option key={doc.documentId} value={doc.documentId}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="pwd-field">
                <label className="pwd-label" htmlFor="pwd-guide-device">
                  Assistive Device Lost or Damaged?
                </label>
                <select
                  id="pwd-guide-device"
                  className="pwd-select"
                  value={deviceDamaged}
                  onChange={(e) => setDeviceDamaged(e.target.value)}
                >
                  <option value="no">No</option>
                  <option value="yes">Yes — needs repair or replacement</option>
                </select>
              </div>
            </div>

            <div className="pwd-actions">
              <button type="submit" className="pwd-btn pwd-btn--primary">
                Check Guidance &amp; Integrated Workflows
              </button>
            </div>
          </form>

          {guideError && (
            <div className="pwd-alert" role="alert">
              {guideError}
            </div>
          )}

          {guideResult && (
            <div className="pwd-result-box" role="status">
              <h3 className="pwd-card-title">{guideResult.headline}</h3>
              {guideResult.warnings.map((w, i) => (
                <p key={i} className="pwd-alert" style={{ marginBottom: '0.6rem' }}>
                  {w}
                </p>
              ))}
              <ol className="pwd-step-list">
                {guideResult.steps.map((step, idx) => (
                  <li key={idx}>
                    <strong>{step.title}:</strong> {step.detail}{' '}
                    {step.linkedRoute && (
                      <Link className="pwd-link" style={{ minHeight: 'auto' }} to={step.linkedRoute}>
                        {step.linkedLabel}
                      </Link>
                    )}
                  </li>
                ))}
              </ol>
              <p className="pwd-meta">{guideResult.disclaimer}</p>
            </div>
          )}

          {/* Integrated existing Civic Help Setu workflows */}
          <div className="pwd-cross-links" aria-label="Integrated Civic Help Setu workflows">
            <Link className="pwd-btn" to="/disaster-relief-board">
              Relief Camp &amp; Entitlement Board
            </Link>
            <Link className="pwd-btn" to="/relief-readiness">
              SDRF/NDRF Document Check
            </Link>
            <Link className="pwd-btn" to="/udid-journey-navigator">
              UDID Journey Navigator
            </Link>
            <Link className="pwd-btn" to="/accessible-routes">
              Accessible Evacuation Routes
            </Link>
            <Link className="pwd-btn" to="/offline-emergency-card">
              Offline Emergency Card
            </Link>
          </div>
        </section>

        {/* Section 2: Jurisdiction-Aware Scheme Rules & Filters */}
        <section id="pwd-rules-section" className="pwd-section" aria-labelledby="pwd-rules-heading">
          <h2 id="pwd-rules-heading" className="pwd-section-title">
            2. Verified Scheme Rules, Expirations &amp; Coverage Gaps
          </h2>
          <p className="pwd-section-subtitle">
            Every rule records its issuing authority, official source URL, publication/effective date, jurisdiction, and last-verified date. Active, expired, paused, unavailable, and unverified records are labeled explicitly.
          </p>

          <div className="pwd-tabs" role="tablist" aria-label="Rule category tabs">
            {CATEGORY_TABS.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                className="pwd-tab"
                aria-selected={categoryFilter === tab.id}
                onClick={() => setCategoryFilter(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="pwd-grid">
            <div className="pwd-field">
              <label className="pwd-label" htmlFor="pwd-filter-state">
                Jurisdiction (State / UT)
              </label>
              <select
                id="pwd-filter-state"
                className="pwd-select"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All Jurisdictions</option>
                {INDIAN_STATES_AND_UTS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="pwd-field">
              <label className="pwd-label" htmlFor="pwd-filter-status">
                Verification Status
              </label>
              <select
                id="pwd-filter-status"
                className="pwd-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="expired">Expired</option>
                <option value="paused">Paused</option>
                <option value="unavailable">Unavailable</option>
                <option value="unverified">Unverified</option>
              </select>
            </div>

            <div className="pwd-field">
              <label className="pwd-label" htmlFor="pwd-filter-need">
                Access Support Need
              </label>
              <select
                id="pwd-filter-need"
                className="pwd-select"
                value={needFilter}
                onChange={(e) => setNeedFilter(e.target.value)}
              >
                <option value="all">All support needs</option>
                {PWD_SUPPORT_NEEDS.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="pwd-field">
              <label className="pwd-label" htmlFor="pwd-filter-query">
                Keyword Search (No PII / Address / Medical Info)
              </label>
              <input
                id="pwd-filter-query"
                type="search"
                className="pwd-input"
                placeholder="Search ADIP, UDID, evacuation, Delhi..."
                value={queryFilter}
                onChange={(e) => setQueryFilter(e.target.value)}
              />
            </div>
          </div>

          <div className="pwd-actions">
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', minHeight: '44px' }}>
              <input
                type="checkbox"
                checked={hideStale}
                onChange={(e) => setHideStale(e.target.checked)}
              />
              <span>Hide stale records (&gt; 180 days since verification)</span>
            </label>
            <button type="button" className="pwd-btn" onClick={handleResetFilters}>
              <RotateCcw size={16} aria-hidden="true" />
              <span>Reset all filters</span>
            </button>
            <button type="button" className="pwd-btn" onClick={handleCopyShareLink}>
              <Share2 size={16} aria-hidden="true" />
              <span>Copy safe share link</span>
            </button>
          </div>

          {shareFeedback && (
            <p className="pwd-meta" role="status">
              {shareFeedback}
            </p>
          )}

          {rulesFiltered.validationError && (
            <div className="pwd-alert" role="alert">
              {rulesFiltered.validationError}
            </div>
          )}

          {!rulesFiltered.validationError && rulesFiltered.items.length === 0 ? (
            <div className="pwd-result-box" role="status">
              <p>
                <strong>No matching PwD disaster rules found.</strong> Clear filters or reset to inspect all verified, expired, paused, unavailable, and unverified records.
              </p>
              <button type="button" className="pwd-btn" onClick={handleResetFilters}>
                Reset all filters
              </button>
            </div>
          ) : (
            <div className="pwd-cards" style={{ marginTop: '1rem' }}>
              {rulesFiltered.items.map((rule) => {
                const eff = getEffectiveRuleState(rule, effectiveRefDate);
                const loc = getLocalizedRuleContent(rule, language, plainLanguageMode);
                return (
                  <article key={rule.id} className="pwd-card">
                    <div className="pwd-card-header">
                      <h3 className="pwd-card-title">{loc.title}</h3>
                      <div className="pwd-badges">
                        <span className={`pwd-badge pwd-badge--${eff.effectiveLabel}`}>
                          {STATUS_LABELS[eff.effectiveLabel] || eff.effectiveLabel}
                        </span>
                      </div>
                    </div>

                    {loc.fallbackNotice && (
                      <p className="pwd-meta">{loc.fallbackNotice}</p>
                    )}

                    <p style={{ margin: 0, lineHeight: 1.5 }}>{loc.body}</p>

                    {eff.transparencyNotice && (
                      <div className="pwd-alert" role="note">
                        {eff.transparencyNotice}
                      </div>
                    )}

                    <div className="pwd-meta">
                      <span>
                        <strong>Authority:</strong> {rule.issuingAuthority}
                      </span>
                      <span>
                        <strong>Jurisdiction:</strong> {formatJurisdiction(rule.jurisdiction)}
                      </span>
                      <span>
                        <strong>Published / Effective:</strong>{' '}
                        {rule.publicationDate || 'Not printed'} / {rule.effectiveDate || 'Not specified'}{' '}
                        {rule.dateBasis ? `(${rule.dateBasis})` : ''}
                      </span>
                      <span>
                        <strong>Last verified:</strong> {rule.lastVerifiedAt}
                        {rule.expiresAt ? ` • Stated end date: ${rule.expiresAt}` : ''}
                      </span>
                    </div>

                    <div className="pwd-actions" style={{ marginTop: '0.25rem' }}>
                      {safeHttpUrl(rule.officialSourceUrl) && (
                        <a
                          className="pwd-link"
                          href={safeHttpUrl(rule.officialSourceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>Official Source</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      )}
                      {rule.linkedRoute && (
                        <Link className="pwd-btn" to={rule.linkedRoute}>
                          {rule.linkedRouteLabel}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 3: State Disaster Authority Provisions */}
        <section id="pwd-state-provisions" className="pwd-section" aria-labelledby="pwd-states-heading">
          <h2 id="pwd-states-heading" className="pwd-section-title">
            3. State &amp; UT Disaster Authority Provision Status ({statesFiltered.items.length} shown)
          </h2>
          <p className="pwd-section-subtitle">
            States without an individually verified SDMA circular are explicitly shown as Unverified—missing amounts, deadlines, or local transport contacts are never guessed.
          </p>

          {statesFiltered.items.length === 0 ? (
            <div className="pwd-result-box" role="status">
              <p>No state provisions match your current filters.</p>
              <button type="button" className="pwd-btn" onClick={handleResetFilters}>
                Reset all filters
              </button>
            </div>
          ) : lowBandwidthMode ? (
            <ul className="pwd-step-list">
              {statesFiltered.items.map((st) => {
                const eff = getEffectiveRuleState(st, effectiveRefDate);
                return (
                  <li key={st.id}>
                    <strong>{st.stateName}</strong> [{STATUS_LABELS[eff.effectiveLabel]}]: {st.evacuationProvision} | {st.assistiveDeviceProvision} (Verified: {st.lastVerifiedAt})
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="pwd-table-wrap">
              <table className="pwd-table">
                <thead>
                  <tr>
                    <th scope="col">State / UT</th>
                    <th scope="col">Status</th>
                    <th scope="col">Evacuation &amp; Relief Provision</th>
                    <th scope="col">Lost Docs &amp; Assistive Devices</th>
                    <th scope="col">Authority &amp; Source</th>
                  </tr>
                </thead>
                <tbody>
                  {statesFiltered.items.map((st) => {
                    const eff = getEffectiveRuleState(st, effectiveRefDate);
                    return (
                      <tr key={st.id}>
                        <td>
                          <strong>{st.stateName}</strong>
                        </td>
                        <td>
                          <span className={`pwd-badge pwd-badge--${eff.effectiveLabel}`}>
                            {STATUS_LABELS[eff.effectiveLabel] || eff.effectiveLabel}
                          </span>
                        </td>
                        <td>
                          <p style={{ margin: '0 0 0.4rem' }}>{st.evacuationProvision}</p>
                          <p style={{ margin: 0, fontSize: '0.84rem' }}>{st.reliefAccessProvision}</p>
                        </td>
                        <td>
                          <p style={{ margin: '0 0 0.4rem' }}>{st.lostDocumentProvision}</p>
                          <p style={{ margin: 0, fontSize: '0.84rem' }}>{st.assistiveDeviceProvision}</p>
                        </td>
                        <td>
                          <div>{st.issuingAuthority}</div>
                          <div style={{ fontSize: '0.82rem', marginTop: '0.25rem' }}>
                            Verified: {st.lastVerifiedAt}
                            {st.expiresAt ? ` • Ended: ${st.expiresAt}` : ''}
                          </div>
                          {safeHttpUrl(st.officialSourceUrl) && (
                            <a
                              className="pwd-link"
                              href={safeHttpUrl(st.officialSourceUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              <span>Official Portal</span>
                              <ExternalLink size={14} aria-hidden="true" />
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Section 4: Official Relief & Assistive-Device Contacts */}
        <section id="pwd-contacts-section" className="pwd-section" aria-labelledby="pwd-contacts-heading">
          <h2 id="pwd-contacts-heading" className="pwd-section-title">
            4. Official Emergency Relief &amp; Assistive-Device Contacts
          </h2>
          <p className="pwd-section-subtitle">
            Only verified public institutional helplines are listed. Confirm office working hours on the official portal when calling state or agency desks.
          </p>

          {contactsFiltered.validationError && (
            <div className="pwd-alert" role="alert">
              {contactsFiltered.validationError}
            </div>
          )}

          {!contactsFiltered.validationError &&
            (contactsFiltered.items.length === 0 ? (
              <div className="pwd-result-box" role="status">
                <p>No official relief contacts match your current filters.</p>
                <button type="button" className="pwd-btn" onClick={handleResetFilters}>
                  Reset all filters
                </button>
              </div>
            ) : (
              <div className="pwd-cards">
                {contactsFiltered.items.map((contact) => (
                  <article key={contact.id} className="pwd-card">
                    <div className="pwd-card-header">
                      <h3 className="pwd-card-title">{contact.label}</h3>
                      <span className={`pwd-badge pwd-badge--${contact.effectiveState.effectiveLabel}`}>
                        {STATUS_LABELS[contact.effectiveState.effectiveLabel]}
                      </span>
                    </div>
                    <p style={{ margin: 0 }}>{contact.scope}</p>
                    <div className="pwd-meta">
                      <span>
                        <strong>Authority:</strong> {contact.issuingAuthority}
                      </span>
                      <span>
                        <strong>Hours:</strong> {contact.hours}
                      </span>
                      <span>
                        <strong>Last verified:</strong> {contact.lastVerifiedAt}
                      </span>
                    </div>
                    <div className="pwd-actions">
                      {safeTelHref(contact.number) && (
                        <a className="pwd-btn pwd-btn--primary" href={safeTelHref(contact.number)}>
                          <Phone size={15} aria-hidden="true" />
                          <span>Call {contact.displayNumber || contact.number}</span>
                        </a>
                      )}
                      {safeHttpUrl(contact.officialSourceUrl) && (
                        <a
                          className="pwd-link"
                          href={safeHttpUrl(contact.officialSourceUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <span>Verify on source</span>
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ))}
        </section>

        {/* Section 5: Optional Personal Preparedness Checklist, Alert Preferences & Local-Only Notes */}
        <section id="pwd-checklist-section" className="pwd-section" aria-labelledby="pwd-checklist-heading">
          <h2 id="pwd-checklist-heading" className="pwd-section-title">
            5. Optional Personal Preparedness Checklist &amp; Accessible Alert Preferences (Local Only)
          </h2>
          <p className="pwd-section-subtitle">
            Everything here stays in memory unless you opt in to save on this device. Home locations, GPS coordinates, Aadhaar/UDID numbers, and medical diagnoses are blocked from saving and excluded from links and analytics.
          </p>

          <div className="pwd-banner pwd-banner--privacy" style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', fontWeight: 600 }}>
              <input
                id="pwd-storage-consent"
                type="checkbox"
                className="pwd-checkbox"
                checked={consentGranted}
                onChange={(e) => handleToggleConsent(e.target.checked)}
              />
              <span>
                Save my optional preparedness checklist, alert preferences, and non-identifying notes locally on this browser only
              </span>
            </label>
          </div>

          <fieldset style={{ border: '1px solid var(--border-main)', borderRadius: '0.75rem', padding: '1rem', marginBottom: '1.25rem' }}>
            <legend style={{ fontWeight: 700, padding: '0 0.4rem' }}>
              Personal Preparedness Checklist ({checklistCompletedCount} of {PWD_PREPAREDNESS_CHECKLIST_ITEMS.length} ready)
            </legend>
            <ul className="pwd-checklist">
              {PWD_PREPAREDNESS_CHECKLIST_ITEMS.map((item) => (
                <li key={item.id} className="pwd-checklist-item">
                  <input
                    id={`pwd-check-${item.id}`}
                    type="checkbox"
                    className="pwd-checkbox"
                    checked={Boolean(completedChecklist[item.id])}
                    onChange={() => handleToggleChecklistItem(item.id)}
                  />
                  <label htmlFor={`pwd-check-${item.id}`} style={{ cursor: 'pointer', flex: 1 }}>
                    <strong>{item.label}</strong>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      Source: {item.sourceLabel} {item.essential ? '• Essential' : '• Optional'}
                    </div>
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          <fieldset style={{ border: '1px solid var(--border-main)', borderRadius: '0.75rem', padding: '1rem', marginBottom: '1.25rem' }}>
            <legend style={{ fontWeight: 700, padding: '0 0.4rem' }}>
              Accessible Alert Format Preferences
            </legend>
            <div className="pwd-grid">
              {ACCESSIBLE_ALERT_CHANNELS.map((ch) => (
                <label
                  key={ch.id}
                  htmlFor={`pwd-alert-${ch.id}`}
                  className="pwd-checklist-item"
                  style={{ cursor: 'pointer' }}
                >
                  <input
                    id={`pwd-alert-${ch.id}`}
                    type="checkbox"
                    className="pwd-checkbox"
                    checked={alertPreferences.channels.includes(ch.id)}
                    onChange={() => handleToggleAlertChannel(ch.id)}
                  />
                  <span>
                    <strong>{ch.label}</strong>
                    <span style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                      {ch.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>

            <div
              className={[
                'pwd-alert-preview',
                isHighContrastAlertPreferred ? 'pwd-alert-preview--high-contrast' : '',
                isReducedSensoryPreferred ? 'pwd-alert-preview--reduced-sensory' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              data-alert-high-contrast={isHighContrastAlertPreferred ? 'true' : 'false'}
              data-reduced-sensory={isReducedSensoryPreferred ? 'true' : 'false'}
              role="region"
              aria-label="Accessible emergency alert preview"
            >
              {alertSummaryText}
            </div>
            <div className="pwd-actions">
              <button type="button" className="pwd-btn" onClick={handleCopyAlertSummary}>
                <Copy size={15} aria-hidden="true" />
                <span>{alertCopied ? 'Alert Summary Copied' : 'Copy SMS-Ready Alert Summary'}</span>
              </button>
            </div>
          </fieldset>

          <form onSubmit={handleSaveLocalPreparedness} noValidate>
            <div className="pwd-field">
              <label className="pwd-label" htmlFor="pwd-private-note">
                Private Preparedness Reminder Note (Optional — No Address, Phone, Aadhaar, or Medical Details)
              </label>
              <textarea
                id="pwd-private-note"
                className="pwd-textarea"
                placeholder="Example: Keep spare wheelchair charger and waterproof bag near front shelf."
                value={privateNote}
                onChange={(e) => setPrivateNote(e.target.value)}
              />
            </div>

            <div className="pwd-actions">
              <button type="submit" className="pwd-btn pwd-btn--primary">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>Save locally</span>
              </button>
              <button type="button" className="pwd-btn" onClick={handleExportLocal}>
                <Download size={16} aria-hidden="true" />
                <span>Export JSON</span>
              </button>
              <button type="button" className="pwd-btn pwd-btn--danger" onClick={handleDeleteAllLocal}>
                <Trash2 size={16} aria-hidden="true" />
                <span>Delete all local data</span>
              </button>
            </div>
          </form>

          {noteError && (
            <div className="pwd-alert" role="alert">
              {noteError}
            </div>
          )}

          {storageStatus && (
            <p className="pwd-meta" role="status" aria-live="polite">
              {storageStatus}
            </p>
          )}

          {exportPreview && (
            <pre className="pwd-alert-preview" aria-label="Exported local JSON preview">
              {exportPreview}
            </pre>
          )}
        </section>
      </div>
    </div>
  );
}
