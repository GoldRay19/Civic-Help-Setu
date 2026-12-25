import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Flag,
  HeartHandshake,
  PhoneCall,
  Printer,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { INDIAN_STATES_AND_UTS } from '../data/jurisdictions';
import {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_MODES,
  CONSENT_AND_CONFIDENTIALITY_GUIDE,
  DEFAULT_REFERENCE_DATE,
  GLOSSARY_TERMS,
  INSTITUTION_TYPES,
  MATTER_CATEGORIES,
  MEDIATION_CENTRES,
  NO_LEGAL_DECISION_DISCLAIMER,
  OFFICIAL_SOURCES,
  PREPARATION_CHECKLIST_ITEMS,
  PROVIDER_DETERMINATION_NOTICE,
  REFERRAL_ROUTES,
  SAFETY_EXCLUSION_TRIGGERS,
  SOURCE_RECORD_KIND,
  SOURCE_REVIEW_STATES,
  buildPreparationAndConsentSummary,
  createDefaultDirectoryFilters,
  createMediationGovernanceEngine,
  evaluateDisputeSuitabilityTriage,
  exportMediationGuideBundle,
  hasForbiddenMediationPII,
  searchAndFilterMediationDirectory,
  validateTriageInput,
} from '../services/mediationDirectoryService';
import {
  clearMediationDirectoryState,
  loadMediationDirectoryState,
  saveMediationDirectoryState,
} from '../services/mediationDirectoryStorage';
import './MediationDirectoryWorkspace.css';

const TABS = Object.freeze([
  { id: 'directory', key: 'mediationDirectory.tabs.directory', fallback: '1. Verified Mediation Directory' },
  { id: 'triage', key: 'mediationDirectory.tabs.triage', fallback: '2. Suitability & Safety Triage' },
  { id: 'checklist', key: 'mediationDirectory.tabs.checklist', fallback: '3. Checklist & Consent Guide' },
  { id: 'governance', key: 'mediationDirectory.tabs.governance', fallback: '4. Freshness, Corrections & Glossary' },
]);

const JURISDICTIONS = Object.freeze([
  'All India',
  'Delhi',
  'Maharashtra',
  'Karnataka',
  'Tamil Nadu',
  'Uttar Pradesh',
  'West Bengal',
  ...INDIAN_STATES_AND_UTS.filter(
    (s) => !['Delhi', 'Maharashtra', 'Karnataka', 'Tamil Nadu', 'Uttar Pradesh', 'West Bengal'].includes(s)
  ),
]);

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

export default function MediationDirectoryWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <MediationDirectoryWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function MediationDirectoryWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialOffline,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const language = langCtx?.language || 'en';
  const t = useCallback(
    (path, fallback) => (langCtx?.t ? langCtx.t(path, fallback) : fallback || path),
    [langCtx]
  );

  const isReviewerOrAdmin = currentUser?.role === 'admin' || currentUser?.role === 'reviewer';

  const [plainLanguage, setPlainLanguage] = useState(Boolean(langCtx?.isPlainLanguage));
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [activeTab, setActiveTab] = useState('directory');
  const [liveMessage, setLiveMessage] = useState('');

  const [loadStatus, setLoadStatus] = useState(loadInitialData ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [isOffline, setIsOffline] = useState(() =>
    typeof initialOffline === 'boolean'
      ? initialOffline
      : typeof navigator !== 'undefined' && navigator.onLine === false
  );

  const [governanceEngine, setGovernanceEngine] = useState(() =>
    createMediationGovernanceEngine({
      initialCentres: MEDIATION_CENTRES,
      initialSources: OFFICIAL_SOURCES,
      enforceClientPermission: true,
    })
  );
  const [centres, setCentres] = useState(() => governanceEngine.listCentres());
  const [sources, setSources] = useState(() => governanceEngine.listSources());
  const [corrections, setCorrections] = useState(() => governanceEngine.listCorrections());

  const initialSaved = useMemo(
    () => loadMediationDirectoryState({ storage: customStorage, actorId }),
    [customStorage, actorId]
  );

  const [filters, setFilters] = useState(() => createDefaultDirectoryFilters());
  const [consentGranted, setConsentGranted] = useState(initialSaved.consentGranted);
  const [triageInput, setTriageInput] = useState(() => initialSaved.triageInput);
  const [checkedItemIds, setCheckedItemIds] = useState(() => initialSaved.checkedItemIds);
  const [privateNotes, setPrivateNotes] = useState(() => initialSaved.privateNotes);
  const [draftFeedback, setDraftFeedback] = useState('');

  // Public institution correction & lead forms
  const [correctionForm, setCorrectionForm] = useState({
    centreId: MEDIATION_CENTRES[0].id,
    submissionType: 'stale_hours_or_address',
    jurisdiction: 'All India',
    reportedIssue: '',
    proposedUrl: '',
  });
  const [correctionStatus, setCorrectionStatus] = useState('');
  const [leadForm, setLeadForm] = useState({
    name: '',
    institutionType: 'community_mediation',
    authority: '',
    authorityLevel: 'district',
    jurisdiction: 'Delhi',
    district: '',
    publishedScope: '',
    appointmentRequirements: '',
    officialSourceUrl: '',
  });
  const [leadStatus, setLeadStatus] = useState('');
  const [moderationReason, setModerationReason] = useState('');
  const [moderationStatus, setModerationStatus] = useState('');
  const [auditEntries, setAuditEntries] = useState([]);

  const tabRefs = useRef({});
  const announce = useCallback((msg) => setLiveMessage(msg), []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => {
      setIsOffline(false);
      announce('Connection restored. Mediation directory data is online.');
    };
    const onOffline = () => {
      setIsOffline(true);
      announce('Offline mode active. Using bundled mediation directory and local preparation notes.');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [announce]);

  const applyLoadedPayload = useCallback((payload) => {
    if (payload?.centres || payload?.sources) {
      const nextEngine = createMediationGovernanceEngine({
        initialCentres: payload.centres || MEDIATION_CENTRES,
        initialSources: payload.sources || OFFICIAL_SOURCES,
        initialCorrections: payload.corrections || [],
        enforceClientPermission: true,
      });
      setGovernanceEngine(nextEngine);
      setCentres(nextEngine.listCentres());
      setSources(nextEngine.listSources());
      setCorrections(nextEngine.listCorrections());
    }
    if (payload?.partial) {
      setLoadStatus('partial');
      setPartialNotice(
        payload.partialMessage ||
          'Some regional mediation centre rosters could not be refreshed and show verification cautions.'
      );
    } else {
      setLoadStatus('ready');
      setPartialNotice('');
    }
  }, []);

  const executeInitialLoad = useCallback(async () => {
    if (!loadInitialData) {
      setLoadStatus('ready');
      return;
    }
    setLoadStatus('loading');
    setLoadError('');
    try {
      const payload = await loadInitialData();
      applyLoadedPayload(payload);
    } catch (err) {
      setLoadStatus('failure');
      setLoadError(err?.message || 'Unable to load public mediation directory.');
    }
  }, [loadInitialData, applyLoadedPayload]);

  useEffect(() => {
    if (!loadInitialData) return undefined;
    let cancelled = false;
    Promise.resolve(loadInitialData())
      .then((payload) => {
        if (!cancelled) applyLoadedPayload(payload);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadStatus('failure');
          setLoadError(err?.message || 'Unable to load public mediation directory.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadInitialData, applyLoadedPayload]);

  const directoryResult = useMemo(
    () =>
      searchAndFilterMediationDirectory(filters, {
        centres,
        sources,
        asOfDate: referenceDate,
      }),
    [filters, centres, sources, referenceDate]
  );

  const triageValidation = useMemo(() => validateTriageInput(triageInput), [triageInput]);
  const triageResult = useMemo(
    () => evaluateDisputeSuitabilityTriage(triageInput, centres, referenceDate),
    [triageInput, centres, referenceDate]
  );
  const piiDetected = useMemo(
    () => hasForbiddenMediationPII({ triageInput, privateNotes }),
    [triageInput, privateNotes]
  );

  const handleTabKeyDown = (e, idx) => {
    let nextIdx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TABS.length - 1;
    else return;
    e.preventDefault();
    const target = TABS[nextIdx];
    setActiveTab(target.id);
    tabRefs.current[target.id]?.focus();
    announce(`Switched to ${t(target.key, target.fallback)}`);
  };

  const handleResetFilters = () => {
    setFilters(createDefaultDirectoryFilters());
    announce('All directory search and filter criteria reset.');
  };

  const toggleSafetyFlag = (flagId) => {
    setTriageInput((prev) => {
      const exists = prev.safetyFlags.includes(flagId);
      const nextFlags = exists
        ? prev.safetyFlags.filter((id) => id !== flagId)
        : [...prev.safetyFlags, flagId];
      return { ...prev, safetyFlags: nextFlags };
    });
  };

  const toggleAccessibilityNeed = (accId) => {
    setTriageInput((prev) => {
      const exists = prev.needsAccessibility.includes(accId);
      const nextAcc = exists
        ? prev.needsAccessibility.filter((id) => id !== accId)
        : [...prev.needsAccessibility, accId];
      return { ...prev, needsAccessibility: nextAcc };
    });
  };

  const toggleChecklistItem = (itemId) => {
    setCheckedItemIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const handleSaveLocally = () => {
    if (!consentGranted) {
      setDraftFeedback('Grant browser-local consent first before saving notes on this device.');
      return;
    }
    const res = saveMediationDirectoryState(
      {
        consentGranted,
        triageInput,
        checkedItemIds,
        privateNotes,
      },
      { storage: customStorage, actorId }
    );
    if (!res.ok) {
      setDraftFeedback(`Save skipped (${res.reason}). Remove any personal phone numbers, emails, or Aadhaar/PAN numbers.`);
    } else {
      setDraftFeedback('Preparation progress and triage notes saved on this device only.');
      announce('Preparation notes saved locally.');
    }
  };

  const handleClearLocal = () => {
    clearMediationDirectoryState({ storage: customStorage, actorId });
    setConsentGranted(false);
    setCheckedItemIds([]);
    setPrivateNotes('');
    setDraftFeedback('Saved local mediation notes cleared and consent withdrawn.');
    announce('Local mediation notes cleared.');
  };

  const handleExport = (format) => {
    const bundle = exportMediationGuideBundle({
      format,
      triageInput,
      triageResult,
      checkedItemIds,
      citedCentres: directoryResult.centres.slice(0, 6),
      citedSources: sources,
      asOfDate: referenceDate,
    });
    triggerDownload(bundle.filename, bundle.content, bundle.mimeType);
    announce(`Exported ${bundle.filename}`);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleFlagCentre = (centre) => {
    setCorrectionForm((prev) => ({
      ...prev,
      centreId: centre.id,
      jurisdiction: centre.jurisdiction || 'All India',
    }));
    setActiveTab('governance');
    announce(`Pre-filled institution correction form for ${centre.name}`);
  };

  const handleSubmitCorrection = (e) => {
    e.preventDefault();
    setCorrectionStatus('');
    try {
      const res = governanceEngine.submitInstitutionCorrection(correctionForm, {
        id: actorId || 'public_visitor',
        role: currentUser?.role || 'citizen',
      });
      setCorrections(governanceEngine.listCorrections());
      setCorrectionForm((prev) => ({ ...prev, reportedIssue: '', proposedUrl: '' }));
      setCorrectionStatus(
        `Correction queued (${res.correction.id}) as awaiting verification. Official listings remain unchanged until reviewed.`
      );
      announce('Institution correction submitted for verification.');
    } catch (err) {
      setCorrectionStatus(err?.message || 'Unable to submit correction.');
    }
  };

  const handleSubmitCentreLead = (e) => {
    e.preventDefault();
    setLeadStatus('');
    try {
      const res = governanceEngine.submitCentreLead(leadForm, {
        id: actorId || 'public_visitor',
        role: currentUser?.role || 'citizen',
      });
      setCentres(governanceEngine.listCentres());
      setLeadForm({
        name: '',
        institutionType: 'community_mediation',
        authority: '',
        authorityLevel: 'district',
        jurisdiction: 'Delhi',
        district: '',
        publishedScope: '',
        appointmentRequirements: '',
        officialSourceUrl: '',
      });
      setLeadStatus(
        `Centre lead "${res.centre.name}" queued as unverified submission (${res.centre.reviewStatus}).`
      );
      announce('Unverified centre lead submitted.');
    } catch (err) {
      setLeadStatus(err?.message || 'Unable to submit centre lead.');
    }
  };

  const handleModerate = (targetKind, targetId, decision) => {
    setModerationStatus('');
    try {
      const actor = {
        id: currentUser?.id || 'reviewer',
        role: currentUser?.role || 'citizen',
        username: currentUser?.username || 'Reviewer',
      };
      const res = governanceEngine.moderateItem(actor, {
        targetKind,
        targetId,
        decision,
        reason: moderationReason,
        asOfDate: referenceDate,
      });
      setCentres(governanceEngine.listCentres());
      setSources(governanceEngine.listSources());
      setCorrections(governanceEngine.listCorrections());
      setAuditEntries(governanceEngine.getAuditLog(actor));
      setModerationStatus(`Updated ${targetKind} ${targetId} to ${res.item.reviewStatus}.`);
    } catch (err) {
      setModerationStatus(err?.message || 'Moderation failed.');
    }
  };

  const handleLoadAudit = () => {
    try {
      const actor = {
        id: currentUser?.id || 'reviewer',
        role: currentUser?.role || 'citizen',
      };
      setAuditEntries(governanceEngine.getAuditLog(actor));
    } catch (err) {
      setModerationStatus(err?.message || 'Audit inspection blocked.');
    }
  };

  const packetPreview = useMemo(
    () =>
      buildPreparationAndConsentSummary({
        triageInput,
        triageResult,
        checkedItemIds,
        citedCentres: directoryResult.centres.slice(0, 4),
        citedSources: sources,
        asOfDate: referenceDate,
      }),
    [triageInput, triageResult, checkedItemIds, directoryResult.centres, sources, referenceDate]
  );

  return (
    <div className={`chs-med-workspace ${lowBandwidth ? 'chs-med-low-bandwidth' : ''}`}>
      <a className="chs-med-skip-link" href="#chs-med-main">
        Skip to mediation directory workspace
      </a>

      <div className="chs-med-sr-only" aria-live="polite">
        {liveMessage}
      </div>

      <StandardPageHeader
        eyebrow={t('mediationDirectory.eyebrow', 'Public ADR & Mediation Directory')}
        eyebrowIcon={<Scale size={16} />}
        badgeText={t(
          'mediationDirectory.badge',
          'Verified Sources • Safety-First Triage • Provider Determines Suitability'
        )}
        badgeType="accent"
        title={
          plainLanguage
            ? t(
                'mediationDirectory.plainTitle',
                'Find a Public Mediation Centre & Check Safety Before You Start'
              )
            : t(
                'mediationDirectory.title',
                'Public Community Mediation Centre Directory & Dispute Suitability Guide'
              )
        }
        subtitle={
          plainLanguage
            ? t(
                'mediationDirectory.subtitlePlain',
                'See local court and legal-aid mediation centres, check when safety help should come first, and prepare your notes before visiting.'
              )
            : t(
                'mediationDirectory.subtitle',
                'Explore verified mediation centres, Legal Services Authorities (NALSA/SLSA/DLSA), and court-connected programmes with safety-first exclusions and non-binding suitability guidance.'
              )
        }
      />

      {language !== 'en' && <UntranslatedBadge />}

      {language !== 'en' && (
        <div className="chs-med-banner chs-med-banner-info" role="note">
          <span>
            {t(
              'mediationDirectory.unofficialTranslationLabel',
              'Unofficial UI translation notice: interface labels are translated; statutory scope and official centre citations remain in English.'
            )}
          </span>
        </div>
      )}

      <div className="chs-med-toolbar" role="region" aria-label="Workspace accessibility and export tools">
        <div className="chs-med-toolbar-group">
          <button
            type="button"
            className="chs-med-btn"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((prev) => !prev)}
          >
            <BookOpen size={16} aria-hidden="true" />
            {plainLanguage ? 'Plain Language: On' : 'Plain Language: Off'}
          </button>
          <button
            type="button"
            className="chs-med-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? 'Low-Bandwidth Mode: On' : 'Low-Bandwidth Mode'}
          </button>
        </div>
        <div className="chs-med-toolbar-group">
          <button type="button" className="chs-med-btn" onClick={() => handleExport('markdown')}>
            <Download size={16} aria-hidden="true" />
            Export Checklist (.md)
          </button>
          <button type="button" className="chs-med-btn" onClick={() => handleExport('json')}>
            <Download size={16} aria-hidden="true" />
            Export Guide (.json)
          </button>
          <button type="button" className="chs-med-btn" onClick={handlePrint}>
            <Printer size={16} aria-hidden="true" />
            Print Guide
          </button>
        </div>
      </div>

      {isOffline && (
        <div
          className="chs-med-banner chs-med-banner-offline"
          role="status"
          data-testid="chs-med-offline-banner"
        >
          <div className="chs-med-toolbar-group">
            <WifiOff size={18} aria-hidden="true" />
            <span>
              <strong>Offline snapshot active:</strong> Showing bundled mediation directory records and local preparation tools. Confirm live timings before visiting.
            </span>
          </div>
        </div>
      )}

      {loadStatus === 'loading' && (
        <div className="chs-med-banner chs-med-banner-info" role="status" data-testid="chs-med-loading">
          <span>Loading verified mediation centres and official source status...</span>
        </div>
      )}

      {loadStatus === 'partial' && (
        <div className="chs-med-banner chs-med-banner-warning" role="status" data-testid="chs-med-partial-banner">
          <div className="chs-med-toolbar-group">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{partialNotice}</span>
          </div>
        </div>
      )}

      {loadStatus === 'failure' && (
        <div className="chs-med-banner chs-med-banner-danger" role="alert" data-testid="chs-med-failure-banner">
          <div>
            <strong>Could not refresh mediation directory:</strong> {loadError}
          </div>
          <button type="button" className="chs-med-btn" onClick={executeInitialLoad}>
            <RefreshCw size={16} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="chs-med-banner chs-med-banner-info" role="note" data-testid="chs-med-provider-notice">
        <div>
          <strong>Provider Determines Suitability (Informational Only):</strong> {PROVIDER_DETERMINATION_NOTICE}{' '}
          <span>{NO_LEGAL_DECISION_DISCLAIMER}</span>
        </div>
      </div>

      <main id="chs-med-main" tabIndex={-1}>
        <div className="chs-med-tablist" role="tablist" aria-label="Mediation directory sections">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              className="chs-med-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: VERIFIED DIRECTORY */}
        {activeTab === 'directory' && (
          <section
            id="panel-directory"
            role="tabpanel"
            aria-labelledby="tab-directory"
          >
            <div className="chs-med-card">
              <div className="chs-med-card-header">
                <h2>Find a Verified Public Mediation Service</h2>
                <button type="button" className="chs-med-btn" onClick={handleResetFilters}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Reset all filters
                </button>
              </div>
              <div className="chs-med-grid">
                <div className="chs-med-field">
                  <label htmlFor="med-search-query">Search centre, district, court, or helpline</label>
                  <input
                    id="med-search-query"
                    className="chs-med-input"
                    type="search"
                    value={filters.query}
                    placeholder="e.g., Samadhan, Pune, 15100, Consumer"
                    onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-jurisdiction">State / UT / Jurisdiction</label>
                  <select
                    id="med-filter-jurisdiction"
                    className="chs-med-select"
                    value={filters.jurisdiction}
                    onChange={(e) => setFilters((p) => ({ ...p, jurisdiction: e.target.value }))}
                  >
                    <option value="ALL">All Jurisdictions</option>
                    {JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-institution">Programme / Authority Type</label>
                  <select
                    id="med-filter-institution"
                    className="chs-med-select"
                    value={filters.institutionType}
                    onChange={(e) => setFilters((p) => ({ ...p, institutionType: e.target.value }))}
                  >
                    <option value="ALL">All Institution Types</option>
                    {INSTITUTION_TYPES.map((tItem) => (
                      <option key={tItem.id} value={tItem.id}>
                        {tItem.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-matter">Accepted Matter Category</label>
                  <select
                    id="med-filter-matter"
                    className="chs-med-select"
                    value={filters.matterCategory}
                    onChange={(e) => setFilters((p) => ({ ...p, matterCategory: e.target.value }))}
                  >
                    <option value="ALL">All Dispute Categories</option>
                    {MATTER_CATEGORIES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {plainLanguage ? m.plainLabel : m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-route">Referral Route</label>
                  <select
                    id="med-filter-route"
                    className="chs-med-select"
                    value={filters.referralRoute}
                    onChange={(e) => setFilters((p) => ({ ...p, referralRoute: e.target.value }))}
                  >
                    <option value="ALL">Any Referral Route</option>
                    {REFERRAL_ROUTES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {plainLanguage ? r.plainLabel : r.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-accessibility">Accessibility & Fee Support</label>
                  <select
                    id="med-filter-accessibility"
                    className="chs-med-select"
                    value={filters.accessibilityFeature}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, accessibilityFeature: e.target.value }))
                    }
                  >
                    <option value="ALL">Any Accessibility Feature</option>
                    {ACCESSIBILITY_FEATURES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-appointment">Appointment Requirement</label>
                  <select
                    id="med-filter-appointment"
                    className="chs-med-select"
                    value={filters.appointmentMode}
                    onChange={(e) => setFilters((p) => ({ ...p, appointmentMode: e.target.value }))}
                  >
                    <option value="ALL">Any Appointment Mode</option>
                    {APPOINTMENT_MODES.map((mode) => (
                      <option key={mode.id} value={mode.id}>
                        {mode.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="med-filter-verification">Verification & Source Filter</label>
                  <select
                    id="med-filter-verification"
                    className="chs-med-select"
                    value={filters.verificationFilter}
                    onChange={(e) =>
                      setFilters((p) => ({ ...p, verificationFilter: e.target.value }))
                    }
                  >
                    <option value="all_non_rejected">All Official + Unverified Leads (Flagged)</option>
                    <option value="verified_only">Strictly Current & Verified Official Only</option>
                    <option value="official_only">Official Authority Records Only</option>
                  </select>
                </div>
              </div>
              <p className="chs-med-field">
                <strong>Results:</strong> {directoryResult.totalCentres} listings ({directoryResult.officialCount} official authority records, {directoryResult.unverifiedCount} unverified leads). {directoryResult.rankingNote}
              </p>
            </div>

            {directoryResult.centres.length === 0 ? (
              <div className="chs-med-card" data-testid="chs-med-empty-directory">
                <h3>No matching mediation centres in current filters</h3>
                <p>
                  Try resetting filters or selecting All India / NALSA Helpline 15100 to locate your nearest District Legal Services Authority (DLSA) Front Office.
                </p>
                <button type="button" className="chs-med-btn chs-med-btn-primary" onClick={handleResetFilters}>
                  Reset all filters
                </button>
              </div>
            ) : (
              directoryResult.centres.map((centre) => (
                <article key={centre.id} className="chs-med-card" data-testid={`centre-card-${centre.id}`}>
                  <div className="chs-med-badges">
                    {centre.recordKind === SOURCE_RECORD_KIND.OFFICIAL_RECORD ? (
                      <span className="chs-med-badge chs-med-badge-official">Official Authority Record</span>
                    ) : (
                      <span className="chs-med-badge chs-med-badge-unverified">Unverified Submission Lead</span>
                    )}
                    {centre.freshness.isVerifiedOfficial ? (
                      <span className="chs-med-badge chs-med-badge-verified">
                        <ShieldCheck size={13} aria-hidden="true" />
                        Verified Fresh ({centre.lastCheckedAt})
                      </span>
                    ) : (
                      <span className="chs-med-badge chs-med-badge-caution">
                        <AlertTriangle size={13} aria-hidden="true" />
                        Verify Caution ({centre.reviewStatus})
                      </span>
                    )}
                    <span className="chs-med-badge">{centre.jurisdiction}</span>
                  </div>

                  <h3>{centre.name}</h3>
                  <p>{centre.publishedScope}</p>

                  {centre.freshness.requiresCaution && (
                    <div className="chs-med-banner chs-med-banner-warning" role="note">
                      <span>
                        <strong>Verification caution:</strong> {centre.freshness.warnings.join(' ')}
                      </span>
                    </div>
                  )}

                  <ul className="chs-med-meta-list">
                    <li>
                      <strong>Controlling Authority:</strong> {centre.authority}
                    </li>
                    <li>
                      <strong>Coverage / Location:</strong> {centre.district} ({centre.city})
                    </li>
                    <li>
                      <strong>Appointment:</strong> {centre.appointmentRequirements}
                    </li>
                    <li>
                      <strong>Fee Schedule:</strong> {centre.feeSummary}
                    </li>
                    <li>
                      <strong>Accessibility:</strong> {centre.accessibilityNotes}
                    </li>
                    <li>
                      <strong>Exclusions:</strong> {centre.exclusionsSummary}
                    </li>
                    <li>
                      <strong>Helpline:</strong> {centre.helpline || '15100 (NALSA)'}
                    </li>
                    <li>
                      <strong>Match Notes:</strong> {centre.reasons.join(' · ')}
                    </li>
                  </ul>

                  <div className="chs-med-toolbar-group">
                    {centre.officialSourceUrl && (
                      <a
                        className="chs-med-btn chs-med-btn-primary"
                        href={centre.officialSourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official Source <ExternalLink size={15} aria-hidden="true" />
                      </a>
                    )}
                    <button
                      type="button"
                      className="chs-med-btn"
                      onClick={() => handleFlagCentre(centre)}
                    >
                      <Flag size={15} aria-hidden="true" />
                      Report Update / Correction
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* TAB 2: SUITABILITY & SAFETY TRIAGE */}
        {activeTab === 'triage' && (
          <section id="panel-triage" role="tabpanel" aria-labelledby="tab-triage">
            <div className="chs-med-card chs-med-card-urgent">
              <div className="chs-med-card-header">
                <h2>
                  <ShieldAlert size={18} aria-hidden="true" /> Step 1: Safety-First Pre-Screen (Check Any That Apply)
                </h2>
              </div>
              <p>
                Mediation requires free, safe, and voluntary consent. If any situation below applies, routine mediation is unsafe or excluded and urgent protection/legal-aid support comes first.
              </p>
              <ul className="chs-med-check-list">
                {SAFETY_EXCLUSION_TRIGGERS.map((trigger) => (
                  <li key={trigger.id} className="chs-med-check-item">
                    <input
                      id={`safety-${trigger.id}`}
                      type="checkbox"
                      checked={triageInput.safetyFlags.includes(trigger.id)}
                      onChange={() => toggleSafetyFlag(trigger.id)}
                    />
                    <label htmlFor={`safety-${trigger.id}`}>
                      <strong>{plainLanguage ? trigger.plainLabel : trigger.label}</strong>
                      <div>{trigger.rationale}</div>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="chs-med-card">
              <h2>Step 2: Non-Binding Dispute Context (No Legal Rights Decided)</h2>
              {piiDetected && (
                <div className="chs-med-banner chs-med-banner-danger" role="alert">
                  <span>
                    Personal identifiers detected (phone, email, Aadhaar, PAN, IFSC, or account digits). Remove personal details before saving or sharing.
                  </span>
                </div>
              )}
              {!triageValidation.ok && (
                <div className="chs-med-banner chs-med-banner-warning" role="alert">
                  <span>{triageValidation.errors.join(' ')}</span>
                </div>
              )}
              <div className="chs-med-grid">
                <div className="chs-med-field">
                  <label htmlFor="triage-jurisdiction">State / UT</label>
                  <select
                    id="triage-jurisdiction"
                    className="chs-med-select"
                    value={triageInput.jurisdiction}
                    onChange={(e) =>
                      setTriageInput((p) => ({ ...p, jurisdiction: e.target.value }))
                    }
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="triage-district">District / City (Optional)</label>
                  <input
                    id="triage-district"
                    className="chs-med-input"
                    type="text"
                    value={triageInput.district === 'Not specified' ? '' : triageInput.district}
                    placeholder="e.g., New Delhi, Pune, Bengaluru"
                    onChange={(e) => setTriageInput((p) => ({ ...p, district: e.target.value }))}
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="triage-matter">Dispute Category</label>
                  <select
                    id="triage-matter"
                    className="chs-med-select"
                    value={triageInput.matterCategory}
                    onChange={(e) =>
                      setTriageInput((p) => ({ ...p, matterCategory: e.target.value }))
                    }
                  >
                    <option value="">Select dispute category</option>
                    {MATTER_CATEGORIES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {plainLanguage ? m.plainLabel : m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="triage-route">Preferred Referral Route</label>
                  <select
                    id="triage-route"
                    className="chs-med-select"
                    value={triageInput.preferredRoute}
                    onChange={(e) =>
                      setTriageInput((p) => ({ ...p, preferredRoute: e.target.value }))
                    }
                  >
                    <option value="ALL">Any Suitable Route</option>
                    {REFERRAL_ROUTES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {plainLanguage ? r.plainLabel : r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="chs-med-field">
                <label htmlFor="triage-summary">
                  Neutral Issue Summary (optional, omit names, phone numbers, Aadhaar, or addresses)
                </label>
                <textarea
                  id="triage-summary"
                  className="chs-med-textarea"
                  value={triageInput.disputeSummary}
                  onChange={(e) =>
                    setTriageInput((p) => ({ ...p, disputeSummary: e.target.value }))
                  }
                  placeholder="Describe the dispute factually (e.g., landlord security deposit return delay after vacating)."
                />
              </div>

              <fieldset className="chs-med-card">
                <legend>Accessibility & Accommodation Preferences</legend>
                <div className="chs-med-grid">
                  {ACCESSIBILITY_FEATURES.map((acc) => (
                    <label key={acc.id} className="chs-med-check-item">
                      <input
                        type="checkbox"
                        checked={triageInput.needsAccessibility.includes(acc.id)}
                        onChange={() => toggleAccessibilityNeed(acc.id)}
                      />
                      <span>{acc.label}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            {/* TRIAGE OUTCOME OUTPUT */}
            {triageResult.routineMediationSuppressed ? (
              <div
                className="chs-med-card chs-med-card-urgent"
                role="region"
                aria-label="Urgent safety escalation guidance"
                data-testid="chs-med-urgent-safety"
              >
                <h2>
                  <PhoneCall size={18} aria-hidden="true" /> Urgent Safety Exclusion: Routine Mediation Not Routed
                </h2>
                {triageResult.guidanceNotes.map((note, idx) => (
                  <p key={idx}>{note}</p>
                ))}
                <div className="chs-med-grid">
                  {triageResult.urgentEscalationChannels.map((ch) => (
                    <div key={ch.id} className="chs-med-card">
                      <h3>
                        {ch.name} — <strong>{ch.helpline}</strong>
                      </h3>
                      <p>{ch.whenToUse}</p>
                      <p>
                        <small>
                          {ch.authority} ({ch.availability})
                        </small>
                      </p>
                      <a
                        className="chs-med-btn chs-med-btn-primary"
                        href={ch.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Official Portal <ExternalLink size={15} aria-hidden="true" />
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className="chs-med-card"
                role="region"
                aria-label="Informational mediation triage guidance"
                data-testid="chs-med-informational-triage"
              >
                <h2>Informational Triage Summary (Provider Determines Final Suitability)</h2>
                <div className="chs-med-banner chs-med-banner-info" role="note">
                  <span>{triageResult.providerDeterminationNotice}</span>
                </div>
                <ul>
                  {triageResult.guidanceNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
                {triageResult.matchingCentres.length > 0 && (
                  <div>
                    <h3>Potentially Relevant Official Services ({triageResult.matchingCentres.length})</h3>
                    {triageResult.matchingCentres.map((centre) => (
                      <div key={centre.id} className="chs-med-card">
                        <strong>{centre.name}</strong> ({centre.jurisdiction})
                        <p>{centre.appointmentRequirements}</p>
                        {centre.missingRequestedAccessibility.length > 0 && (
                          <p>
                            <em>
                              Confirm requested accessibility directly: {centre.missingRequestedAccessibility.join(', ')}
                            </em>
                          </p>
                        )}
                        {centre.officialSourceUrl && (
                          <a
                            className="chs-med-btn"
                            href={centre.officialSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            Verify Official Scope <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: PREPARATION CHECKLIST & CONSENT GUIDE */}
        {activeTab === 'checklist' && (
          <section id="panel-checklist" role="tabpanel" aria-labelledby="tab-checklist">
            <div className="chs-med-card">
              <h2>
                <HeartHandshake size={18} aria-hidden="true" /> Informed Consent & Confidentiality Guide
              </h2>
              <div className="chs-med-grid">
                {CONSENT_AND_CONFIDENTIALITY_GUIDE.map((item) => (
                  <article key={item.id} className="chs-med-card">
                    <h3>{item.title}</h3>
                    <p>{item.plainSummary}</p>
                    <small>{item.legalReference}</small>
                  </article>
                ))}
              </div>
            </div>

            <div className="chs-med-card">
              <h2>Plain-Language Preparation Checklist ({checkedItemIds.length}/{PREPARATION_CHECKLIST_ITEMS.length} Ready)</h2>
              <ul className="chs-med-check-list">
                {PREPARATION_CHECKLIST_ITEMS.map((item) => (
                  <li key={item.id} className="chs-med-check-item">
                    <input
                      id={`prep-${item.id}`}
                      type="checkbox"
                      checked={checkedItemIds.includes(item.id)}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <label htmlFor={`prep-${item.id}`}>
                      <strong>[{item.stage}]</strong> {plainLanguage ? item.plainLabel : item.label}
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div className="chs-med-card">
              <h2>Optional Local Notes (Consent-Gated & PII-Blocked)</h2>
              <div className="chs-med-check-item">
                <input
                  id="med-local-consent"
                  type="checkbox"
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                />
                <label htmlFor="med-local-consent">
                  I consent to storing my checklist progress and non-identifying notes in this browser for my current account session only.
                </label>
              </div>
              <div className="chs-med-field">
                <label htmlFor="med-private-notes">Preparation Notes (no Aadhaar, PAN, phone, or email)</label>
                <textarea
                  id="med-private-notes"
                  className="chs-med-textarea"
                  value={privateNotes}
                  onChange={(e) => setPrivateNotes(e.target.value)}
                  placeholder="Note questions to ask the DLSA Front Office or accessibility requests to confirm."
                />
              </div>
              {draftFeedback && (
                <p role="status" data-testid="chs-med-draft-feedback">
                  {draftFeedback}
                </p>
              )}
              <div className="chs-med-toolbar-group">
                <button type="button" className="chs-med-btn chs-med-btn-primary" onClick={handleSaveLocally}>
                  <CheckCircle2 size={16} aria-hidden="true" />
                  Save Locally
                </button>
                <button type="button" className="chs-med-btn chs-med-btn-danger" onClick={handleClearLocal}>
                  <Trash2 size={16} aria-hidden="true" />
                  Clear Local Notes
                </button>
              </div>
              <details>
                <summary>Preview Exportable Preparation & Consent Summary</summary>
                <pre>{packetPreview}</pre>
              </details>
            </div>
          </section>
        )}

        {/* TAB 4: SOURCE FRESHNESS, INSTITUTION CORRECTIONS & GLOSSARY */}
        {activeTab === 'governance' && (
          <section id="panel-governance" role="tabpanel" aria-labelledby="tab-governance">
            <div className="chs-med-card">
              <h2>Official Source Freshness & Statutory References</h2>
              {directoryResult.sources.map((src) => (
                <div key={src.id} className="chs-med-card">
                  <div className="chs-med-badges">
                    <span
                      className={`chs-med-badge ${
                        src.freshness.isVerifiedOfficial ? 'chs-med-badge-verified' : 'chs-med-badge-caution'
                      }`}
                    >
                      {src.freshness.isVerifiedOfficial ? 'Verified Fresh' : 'Caution / Review Needed'}
                    </span>
                    <span className="chs-med-badge">{src.reviewStatus}</span>
                    <span className="chs-med-badge">{src.jurisdiction}</span>
                  </div>
                  <h3>{src.sourceName}</h3>
                  <p>{src.summary}</p>
                  <p>
                    <small>
                      Authority: {src.authority} | Issued: {src.issueDate || 'Missing'} | Last Checked: {src.lastCheckedAt || 'Missing'}
                    </small>
                  </p>
                  {src.freshness.requiresCaution && (
                    <p>
                      <strong>Caution:</strong> {src.freshness.warnings.join(' ')}
                    </p>
                  )}
                  {src.url && (
                    <a
                      className="chs-med-btn"
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Official Document <ExternalLink size={14} aria-hidden="true" />
                    </a>
                  )}
                </div>
              ))}
            </div>

            <div className="chs-med-grid">
              <form className="chs-med-card" onSubmit={handleSubmitCorrection}>
                <h2>Report an Institution Correction or Outdated Link</h2>
                <div className="chs-med-field">
                  <label htmlFor="corr-centre">Target Centre / Programme</label>
                  <select
                    id="corr-centre"
                    className="chs-med-select"
                    value={correctionForm.centreId}
                    onChange={(e) => setCorrectionForm((p) => ({ ...p, centreId: e.target.value }))}
                  >
                    {centres.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="corr-type">Correction Type</label>
                  <select
                    id="corr-type"
                    className="chs-med-select"
                    value={correctionForm.submissionType}
                    onChange={(e) =>
                      setCorrectionForm((p) => ({ ...p, submissionType: e.target.value }))
                    }
                  >
                    <option value="stale_hours_or_address">Outdated Walk-In Hours / Desk Location</option>
                    <option value="broken_or_changed_url">Broken or Changed Official URL</option>
                    <option value="accessibility_update">Accessibility / Ramp / Video Update</option>
                    <option value="scope_mismatch">Accepted Matter Scope Correction</option>
                    <option value="closed_or_suspended">Centre Closed or Suspended</option>
                    <option value="duplicate_listing">Duplicate Listing</option>
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="corr-issue">What needs correction? (min 10 chars, zero PII)</label>
                  <textarea
                    id="corr-issue"
                    className="chs-med-textarea"
                    value={correctionForm.reportedIssue}
                    onChange={(e) =>
                      setCorrectionForm((p) => ({ ...p, reportedIssue: e.target.value }))
                    }
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="corr-url">Official Supporting HTTPS URL (optional)</label>
                  <input
                    id="corr-url"
                    className="chs-med-input"
                    type="url"
                    value={correctionForm.proposedUrl}
                    placeholder="https://nalsa.gov.in/"
                    onChange={(e) =>
                      setCorrectionForm((p) => ({ ...p, proposedUrl: e.target.value }))
                    }
                  />
                </div>
                {correctionStatus && (
                  <p role="status" data-testid="chs-med-correction-status">
                    {correctionStatus}
                  </p>
                )}
                <button type="submit" className="chs-med-btn chs-med-btn-primary">
                  Submit Correction for Review
                </button>
              </form>

              <form className="chs-med-card" onSubmit={handleSubmitCentreLead}>
                <h2>Suggest an Official Mediation Centre Lead (Queued Unverified)</h2>
                <div className="chs-med-field">
                  <label htmlFor="lead-name">Centre Name</label>
                  <input
                    id="lead-name"
                    className="chs-med-input"
                    value={leadForm.name}
                    onChange={(e) => setLeadForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="lead-authority">Controlling Authority</label>
                  <input
                    id="lead-authority"
                    className="chs-med-input"
                    value={leadForm.authority}
                    onChange={(e) => setLeadForm((p) => ({ ...p, authority: e.target.value }))}
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="lead-jurisdiction">State / UT</label>
                  <select
                    id="lead-jurisdiction"
                    className="chs-med-select"
                    value={leadForm.jurisdiction}
                    onChange={(e) => setLeadForm((p) => ({ ...p, jurisdiction: e.target.value }))}
                  >
                    {JURISDICTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-med-field">
                  <label htmlFor="lead-scope">Published Scope</label>
                  <textarea
                    id="lead-scope"
                    className="chs-med-textarea"
                    value={leadForm.publishedScope}
                    onChange={(e) =>
                      setLeadForm((p) => ({ ...p, publishedScope: e.target.value }))
                    }
                  />
                </div>
                <div className="chs-med-field">
                  <label htmlFor="lead-url">Official HTTPS Source URL</label>
                  <input
                    id="lead-url"
                    className="chs-med-input"
                    type="url"
                    value={leadForm.officialSourceUrl}
                    placeholder="https://pune.dcourts.gov.in/"
                    onChange={(e) =>
                      setLeadForm((p) => ({ ...p, officialSourceUrl: e.target.value }))
                    }
                  />
                </div>
                {leadStatus && (
                  <p role="status" data-testid="chs-med-lead-status">
                    {leadStatus}
                  </p>
                )}
                <button type="submit" className="chs-med-btn chs-med-btn-primary">
                  Submit Unverified Centre Lead
                </button>
              </form>
            </div>

            {isReviewerOrAdmin && (
              <div className="chs-med-card" data-testid="chs-med-reviewer-panel">
                <h2>Reviewer Moderation Queue ({corrections.length} Pending Corrections)</h2>
                <div className="chs-med-field">
                  <label htmlFor="mod-reason">Neutral Moderation Reason (min 5 chars)</label>
                  <input
                    id="mod-reason"
                    className="chs-med-input"
                    value={moderationReason}
                    onChange={(e) => setModerationReason(e.target.value)}
                    placeholder="Verified against official SLSA / High Court circular"
                  />
                </div>
                {moderationStatus && <p role="status">{moderationStatus}</p>}
                {corrections.map((corr) => (
                  <div key={corr.id} className="chs-med-card">
                    <strong>{corr.centreId}</strong> — {corr.reportedIssue} ({corr.reviewStatus})
                    <div className="chs-med-toolbar-group">
                      <button
                        type="button"
                        className="chs-med-btn chs-med-btn-primary"
                        onClick={() =>
                          handleModerate('correction', corr.id, SOURCE_REVIEW_STATES.APPROVED)
                        }
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="chs-med-btn"
                        onClick={() =>
                          handleModerate('correction', corr.id, SOURCE_REVIEW_STATES.REJECTED)
                        }
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
                <button type="button" className="chs-med-btn" onClick={handleLoadAudit}>
                  Load Audit Trail ({auditEntries.length})
                </button>
              </div>
            )}

            <div className="chs-med-card">
              <h2>Plain-Language Mediation Glossary</h2>
              <div className="chs-med-grid">
                {GLOSSARY_TERMS.map((g) => (
                  <article key={g.term} className="chs-med-card">
                    <h3>{g.term}</h3>
                    <p>{g.plainMeaning}</p>
                    <small>{g.context}</small>
                  </article>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
