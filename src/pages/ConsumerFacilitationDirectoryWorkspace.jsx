import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Flag,
  Layers,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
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
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../utils/printHtml';
import { safeHttpUrl } from '../utils/safeContent';
import {
  ACCESSIBILITY_FEATURES,
  APPOINTMENT_CHANNELS,
  AUTHORITY_LEVELS,
  CHRONOLOGY_EVENT_TYPES,
  CITIZEN_JOURNEY_STEPS,
  COMPLAINT_CATEGORIES,
  CONTENT_SCOPES,
  DATA_MINIMIZATION_NOTICE,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  FACILITATION_CENTRES,
  GLOSSARY_TERMS,
  INDEPENDENT_PLATFORM_DISCLAIMER,
  NO_FABRICATION_NOTICE,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  buildPrintableSummaryText,
  classifyRecordFlags,
  createChronologyEntry,
  createConsumerFacilitationGovernanceEngine,
  createDefaultDirectoryFilters,
  createDefaultWorkspaceState,
  detectDuplicateRecords,
  evaluateJourneyProgress,
  getJurisdictionSeparatedRules,
  getJurisdictionTierReference,
  hasForbiddenConsumerPII,
  searchAndFilterCentres,
  sortChronologyEntries,
} from '../services/consumerFacilitationService';
import {
  clearConsumerFacilitationState,
  loadConsumerFacilitationState,
  saveConsumerFacilitationState,
} from '../services/consumerFacilitationStorage';
import './ConsumerFacilitationDirectoryWorkspace.css';

const TABS = Object.freeze([
  { id: 'directory', key: 'consumerFacilitation.tabs.directory', fallback: '1. Directory & Coverage' },
  { id: 'rules', key: 'consumerFacilitation.tabs.rules', fallback: '2. Rules by Authority Level' },
  { id: 'journey', key: 'consumerFacilitation.tabs.journey', fallback: '3. Guided Journey & Chronology' },
  { id: 'sources', key: 'consumerFacilitation.tabs.sources', fallback: '4. Sources, Review & Glossary' },
]);

const FLAG_META = Object.freeze({
  verified: { label: 'Verified source', cls: 'chs-cfd-badge-ok' },
  unverified: { label: 'Unverified', cls: 'chs-cfd-badge-warn' },
  stale: { label: 'Stale', cls: 'chs-cfd-badge-warn' },
  future_dated: { label: 'Future-dated', cls: 'chs-cfd-badge-danger' },
  superseded: { label: 'Superseded', cls: 'chs-cfd-badge-warn' },
  conflicting: { label: 'Conflicting', cls: 'chs-cfd-badge-danger' },
  incomplete: { label: 'Incomplete', cls: 'chs-cfd-badge-warn' },
  unavailable: { label: 'Unavailable', cls: 'chs-cfd-badge-danger' },
});

const CHANNEL_LABEL = Object.fromEntries(APPOINTMENT_CHANNELS.map((c) => [c.id, c.label]));
const ACCESS_LABEL = Object.fromEntries(ACCESSIBILITY_FEATURES.map((a) => [a.id, a.label]));
const CATEGORY_LABEL = Object.fromEntries(COMPLAINT_CATEGORIES.map((c) => [c.id, c.label]));
const LEVEL_LABEL = Object.fromEntries(AUTHORITY_LEVELS.map((l) => [l.id, l.label]));
const EVENT_TYPE_LABEL = Object.fromEntries(CHRONOLOGY_EVENT_TYPES.map((e) => [e.id, e.label]));

const STATE_OPTIONS = Object.freeze(['all', ...INDIAN_STATES_AND_UTS]);

function triggerDownload(filename, text, mimeType = 'text/plain;charset=utf-8') {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([text], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(href);
}

export default function ConsumerFacilitationDirectoryWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <ConsumerFacilitationDirectoryWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function ConsumerFacilitationDirectoryWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialOffline,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback || key),
    [langCtx]
  );

  const isReviewerOrAdmin = currentUser?.role === 'admin' || currentUser?.role === 'reviewer';

  const [activeTab, setActiveTab] = useState('directory');
  const [statusMessage, setStatusMessage] = useState('');
  const [loadState, setLoadState] = useState(loadInitialData ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    return typeof navigator !== 'undefined' ? navigator.onLine === false : false;
  });

  const [sourcesData, setSourcesData] = useState(OFFICIAL_SOURCES);
  const [centresData, setCentresData] = useState(FACILITATION_CENTRES);

  const engineRef = useRef(null);
  if (!engineRef.current) {
    engineRef.current = createConsumerFacilitationGovernanceEngine({
      initialSources: OFFICIAL_SOURCES,
      initialCentres: FACILITATION_CENTRES,
      enforceClientPermission: false,
      referenceDate,
    });
  }
  const [governanceVersion, setGovernanceVersion] = useState(0);

  const [filters, setFilters] = useState(createDefaultDirectoryFilters);
  const [considerationInput, setConsiderationInput] = useState('');

  // Saved / consent-gated draft state
  const [draftState, setDraftState] = useState(() =>
    loadConsumerFacilitationState({ storage: customStorage, actorId })
  );
  const [hasRecoveredDraft, setHasRecoveredDraft] = useState(() => {
    const loaded = loadConsumerFacilitationState({ storage: customStorage, actorId });
    return Boolean(
      loaded.consentGranted &&
        (loaded.completedStepIds.length || loaded.checkedEvidenceIds.length || loaded.chronology.length)
    );
  });

  // Chronology entry form
  const [eventType, setEventType] = useState('purchase');
  const [eventDate, setEventDate] = useState('');
  const [eventSummary, setEventSummary] = useState('');
  const [eventRefLabel, setEventRefLabel] = useState('');
  const [chronologyError, setChronologyError] = useState('');

  // Public correction / staleness flag form
  const [flagTitle, setFlagTitle] = useState('');
  const [flagTargetId, setFlagTargetId] = useState('');
  const [flagLevel, setFlagLevel] = useState('district');
  const [flagJurisdiction, setFlagJurisdiction] = useState('');
  const [flagUrl, setFlagUrl] = useState('');
  const [flagType, setFlagType] = useState('stale');
  const [flagReason, setFlagReason] = useState('');
  const [flagFeedback, setFlagFeedback] = useState(null);

  // Reviewer moderation form
  const [reviewTargetId, setReviewTargetId] = useState('');
  const [reviewDecision, setReviewDecision] = useState('needs_correction');
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState(null);

  const tabRefs = useRef([]);

  const fetchData = useCallback(async () => {
    if (!loadInitialData) {
      setLoadState('ready');
      return;
    }
    setLoadState('loading');
    setLoadError('');
    try {
      const result = await loadInitialData();
      if (Array.isArray(result?.sources)) setSourcesData(result.sources);
      if (Array.isArray(result?.centres)) setCentresData(result.centres);
      setLoadState('ready');
      setStatusMessage('Directory data loaded.');
    } catch (err) {
      setLoadError(err?.message || 'Unable to load consumer facilitation directory right now.');
      setLoadState('error');
      setStatusMessage('Failed to load directory data. You can retry or view cached draft notes.');
    }
  }, [loadInitialData]);

  useEffect(() => {
    if (loadInitialData) fetchData();
  }, [loadInitialData, fetchData]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Persist draft automatically only when consent is granted
  const persistDraft = useCallback(
    (next) => {
      setDraftState(next);
      if (next.consentGranted) {
        const res = saveConsumerFacilitationState(next, { storage: customStorage, actorId });
        if (!res.ok && res.reason === 'PII_BLOCKED') {
          setStatusMessage('Draft save blocked because sensitive personal data was detected.');
        }
      }
    },
    [actorId, customStorage]
  );

  const effectiveSources = useMemo(() => {
    if (governanceVersion === 0) return sourcesData;
    return engineRef.current.getSources();
  }, [sourcesData, governanceVersion]);

  const effectiveCentres = useMemo(() => {
    if (governanceVersion === 0) return centresData;
    return engineRef.current.getCentres();
  }, [centresData, governanceVersion]);

  const filteredCentres = useMemo(
    () =>
      searchAndFilterCentres(filters, {
        centres: effectiveCentres,
        sources: effectiveSources,
        referenceDate,
      }),
    [filters, effectiveCentres, effectiveSources, referenceDate]
  );

  const separatedRules = useMemo(
    () =>
      getJurisdictionSeparatedRules({
        sources: effectiveSources,
        referenceDate,
      }),
    [effectiveSources, referenceDate]
  );

  const duplicateGroups = useMemo(
    () => detectDuplicateRecords(effectiveSources),
    [effectiveSources]
  );

  const journeyProgress = useMemo(
    () =>
      evaluateJourneyProgress({
        completedStepIds: draftState.completedStepIds,
        checkedEvidenceIds: draftState.checkedEvidenceIds,
        chronology: draftState.chronology,
      }),
    [draftState]
  );

  const sortedChronology = useMemo(
    () => sortChronologyEntries(draftState.chronology),
    [draftState.chronology]
  );

  const printableSummary = useMemo(
    () =>
      buildPrintableSummaryText({
        selectedCategoryId: draftState.selectedCategoryId,
        selectedState: draftState.selectedState,
        selectedDistrictLabel: draftState.selectedDistrictLabel,
        completedStepIds: draftState.completedStepIds,
        checkedEvidenceIds: draftState.checkedEvidenceIds,
        chronology: draftState.chronology,
        sources: effectiveSources,
        referenceDate,
      }),
    [draftState, effectiveSources, referenceDate]
  );

  const tierReference = useMemo(() => {
    if (considerationInput === '') return null;
    return getJurisdictionTierReference(considerationInput, referenceDate);
  }, [considerationInput, referenceDate]);

  const districtLabelHasPii = useMemo(
    () => Boolean(draftState.selectedDistrictLabel && hasForbiddenConsumerPII(draftState.selectedDistrictLabel)),
    [draftState.selectedDistrictLabel]
  );

  const reviewQueue = useMemo(() => {
    void governanceVersion;
    if (!isReviewerOrAdmin) return null;
    try {
      return engineRef.current.getReviewQueue(currentUser);
    } catch {
      return null;
    }
  }, [isReviewerOrAdmin, currentUser, governanceVersion]);

  const auditEntries = useMemo(() => {
    void governanceVersion;
    if (!isReviewerOrAdmin) return [];
    try {
      return engineRef.current.getAuditLog(currentUser);
    } catch {
      return [];
    }
  }, [isReviewerOrAdmin, currentUser, governanceVersion]);

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex >= 0) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const toggleConsent = (checked) => {
    if (!checked) {
      clearConsumerFacilitationState({ storage: customStorage, actorId });
      setDraftState(createDefaultWorkspaceState({ actorId }));
      setHasRecoveredDraft(false);
      setStatusMessage('Local draft storage cleared and consent withdrawn.');
      return;
    }
    const next = { ...draftState, consentGranted: true, updatedAt: new Date().toISOString() };
    persistDraft(next);
    setStatusMessage('Local draft saving enabled for this device (no personal identifiers stored).');
  };

  const toggleStep = (stepId) => {
    const exists = draftState.completedStepIds.includes(stepId);
    const completedStepIds = exists
      ? draftState.completedStepIds.filter((id) => id !== stepId)
      : [...draftState.completedStepIds, stepId];
    persistDraft({ ...draftState, completedStepIds, updatedAt: new Date().toISOString() });
  };

  const toggleEvidence = (evidenceId) => {
    const exists = draftState.checkedEvidenceIds.includes(evidenceId);
    const checkedEvidenceIds = exists
      ? draftState.checkedEvidenceIds.filter((id) => id !== evidenceId)
      : [...draftState.checkedEvidenceIds, evidenceId];
    persistDraft({ ...draftState, checkedEvidenceIds, updatedAt: new Date().toISOString() });
  };

  const handleAddChronology = (event) => {
    event.preventDefault();
    setChronologyError('');
    const result = createChronologyEntry({
      eventType,
      date: eventDate,
      summary: eventSummary,
      referenceLabel: eventRefLabel,
    });
    if (!result.ok) {
      setChronologyError(result.error);
      setStatusMessage(result.error);
      return;
    }
    const next = {
      ...draftState,
      chronology: [...draftState.chronology, result.entry],
      updatedAt: new Date().toISOString(),
    };
    persistDraft(next);
    setEventDate('');
    setEventSummary('');
    setEventRefLabel('');
    setStatusMessage('Added private user-entered note to timeline (NOT official case status).');
  };

  const handleRemoveChronology = (entryId) => {
    const next = {
      ...draftState,
      chronology: draftState.chronology.filter((e) => e.id !== entryId),
      updatedAt: new Date().toISOString(),
    };
    persistDraft(next);
    setStatusMessage('Removed timeline entry.');
  };

  const handleClearDraft = () => {
    clearConsumerFacilitationState({ storage: customStorage, actorId });
    setDraftState(createDefaultWorkspaceState({ actorId }));
    setHasRecoveredDraft(false);
    setStatusMessage('Draft and timeline cleared.');
  };

  const handlePrintSummary = () => {
    if (typeof window === 'undefined' || typeof window.open !== 'function') return;
    const win = window.open('', '_blank');
    if (!win) {
      setStatusMessage('Pop-up blocked. Use Download summary to save or print.');
      return;
    }
    fillTextPrintWindow(
      win,
      'Consumer Facilitation Preparation Summary — Civic Help Setu',
      printableSummary.text,
      PETITION_PRINT_BODY_STYLE
    );
    if (typeof win.print === 'function') win.print();
    setStatusMessage('Opened printable preparation summary.');
  };

  const handleFlagSubmit = (event) => {
    event.preventDefault();
    const res = engineRef.current.submitCorrectionFlag(
      {
        title: flagTitle,
        targetId: flagTargetId,
        authorityLevel: flagLevel,
        jurisdiction: flagJurisdiction,
        sourceUrl: flagUrl,
        flagType,
        reason: flagReason,
      },
      currentUser
    );
    setFlagFeedback(res);
    if (res.ok) {
      setGovernanceVersion((v) => v + 1);
      setFlagTitle('');
      setFlagTargetId('');
      setFlagJurisdiction('');
      setFlagUrl('');
      setFlagReason('');
      setStatusMessage(
        res.possibleDuplicate
          ? 'Review flag queued with a possible duplicate warning.'
          : 'Review flag submitted to the awaiting verification queue.'
      );
    } else {
      setStatusMessage(res.error);
    }
  };

  const handleModerationSubmit = (event) => {
    event.preventDefault();
    const targetKind = reviewTargetId.startsWith('sub-') ? 'submission' : 'source';
    try {
      const res = engineRef.current.moderateItem(currentUser, {
        targetKind,
        targetId: reviewTargetId,
        decision: reviewDecision,
        reason: reviewNote,
      });
      setReviewFeedback(res);
      if (res.ok) {
        setGovernanceVersion((v) => v + 1);
        setReviewNote('');
        setStatusMessage(`Moderation recorded (${reviewDecision}) and appended to audit history.`);
      } else {
        setStatusMessage(res.error);
      }
    } catch (err) {
      const message = err?.message || 'Reviewer permission required.';
      setReviewFeedback({ ok: false, error: message });
      setStatusMessage(message);
    }
  };

  const renderFlags = (flags = []) => (
    <div className="chs-cfd-badges">
      {flags.map((flag) => {
        const meta = FLAG_META[flag] || { label: flag, cls: '' };
        return (
          <span key={flag} className={`chs-cfd-badge ${meta.cls}`}>
            {meta.label}
          </span>
        );
      })}
    </div>
  );

  return (
    <main className="chs-cfd-workspace" aria-label="District Consumer Facilitation Centre Directory">
      <a className="chs-cfd-skip-link" href="#chs-cfd-main-panel">
        Skip to directory content
      </a>

      <StandardPageHeader
        eyebrow="Consumer Redressal · Independent Directory"
        eyebrowIcon={<Layers size={16} />}
        badgeText="No official filing here"
        badgeType="warning"
        align="left"
        title={t(
          'consumerFacilitation.title',
          'District Consumer Facilitation Centre Service Coverage & Appointment Directory'
        )}
        subtitle={t(
          'consumerFacilitation.subtitle',
          'Compare verified consumer facilitation services, appointment channels, accessibility notes, complaint categories, and source freshness across national, state, district, municipal, and agency tiers.'
        )}
      />

      <UntranslatedBadge />

      <div className="chs-cfd-banner chs-cfd-banner-info" role="note">
        <div>
          <strong>Independent civic-information platform:</strong> {INDEPENDENT_PLATFORM_DISCLAIMER}
        </div>
      </div>

      {isOffline && (
        <div className="chs-cfd-banner chs-cfd-banner-warning" role="status">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <WifiOff size={18} aria-hidden="true" />
            <span>
              <strong>Offline mode:</strong> Live official portals cannot be reached right now. Cached directory data and any local draft remain readable. Re-verify source URLs when back online.
            </span>
          </div>
        </div>
      )}

      {hasRecoveredDraft && (
        <div className="chs-cfd-banner chs-cfd-banner-info" role="status">
          <span>
            <strong>Saved draft recovered:</strong> Your previous local checklist ({journeyProgress.completedSteps}/{journeyProgress.totalSteps} steps, {journeyProgress.chronologyCount} timeline notes) was restored from browser storage.
          </span>
          <button type="button" className="chs-cfd-btn" onClick={() => setHasRecoveredDraft(false)}>
            Dismiss
          </button>
        </div>
      )}

      <div className="chs-cfd-sr-only" aria-live="polite" role="status">
        {statusMessage}
      </div>

      {loadState === 'loading' && (
        <section className="chs-cfd-panel" aria-busy="true" role="status">
          <p>Loading consumer facilitation directory and source provenance records…</p>
        </section>
      )}

      {loadState === 'error' && (
        <section className="chs-cfd-panel chs-cfd-banner-danger" role="alert">
          <p>
            <strong>Unable to load directory data:</strong> {loadError}
          </p>
          <button type="button" className="chs-cfd-btn chs-cfd-btn-primary" onClick={fetchData}>
            <RefreshCw size={15} aria-hidden="true" />
            Retry loading
          </button>
        </section>
      )}

      {loadState === 'ready' && (
        <>
          <div className="chs-cfd-tabs" role="tablist" aria-label="Consumer facilitation sections">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`chs-cfd-tab-${tab.id}`}
                type="button"
                role="tab"
                className="chs-cfd-tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`chs-cfd-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {t(tab.key, tab.fallback)}
              </button>
            ))}
          </div>

          <div id="chs-cfd-main-panel">
            {/* TAB 1: DIRECTORY & COVERAGE */}
            {activeTab === 'directory' && (
              <section
                id="chs-cfd-panel-directory"
                role="tabpanel"
                aria-labelledby="chs-cfd-tab-directory"
                className="chs-cfd-panel"
              >
                <h2>Service Coverage &amp; Appointment Directory</h2>
                <p className="chs-cfd-muted">{NO_FABRICATION_NOTICE}</p>

                <div className="chs-cfd-filters">
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-search">Search directory</label>
                    <input
                      id="cfd-search"
                      type="search"
                      value={filters.query}
                      placeholder="e.g., e-Jagriti, helpline, district, BIS"
                      onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                    />
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-level">Authority level</label>
                    <select
                      id="cfd-level"
                      value={filters.authorityLevel}
                      onChange={(e) => setFilters((f) => ({ ...f, authorityLevel: e.target.value }))}
                    >
                      <option value="all">All levels (shown separately)</option>
                      {AUTHORITY_LEVELS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-state">State / UT</label>
                    <select
                      id="cfd-state"
                      value={filters.state}
                      onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                    >
                      {STATE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st === 'all' ? 'All India' : st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-category">Complaint category</label>
                    <select
                      id="cfd-category"
                      value={filters.category}
                      onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                    >
                      <option value="all">All categories</option>
                      {COMPLAINT_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-channel">Appointment channel</label>
                    <select
                      id="cfd-channel"
                      value={filters.appointmentChannel}
                      onChange={(e) => setFilters((f) => ({ ...f, appointmentChannel: e.target.value }))}
                    >
                      <option value="all">All channels</option>
                      {APPOINTMENT_CHANNELS.map((ch) => (
                        <option key={ch.id} value={ch.id}>
                          {ch.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-access">Accessibility feature</label>
                    <select
                      id="cfd-access"
                      value={filters.accessibilityFeature}
                      onChange={(e) => setFilters((f) => ({ ...f, accessibilityFeature: e.target.value }))}
                    >
                      <option value="all">Any accessibility feature</option>
                      {ACCESSIBILITY_FEATURES.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-flag">Verification / freshness flag</label>
                    <select
                      id="cfd-flag"
                      value={filters.flagFilter}
                      onChange={(e) => setFilters((f) => ({ ...f, flagFilter: e.target.value }))}
                    >
                      <option value="all">All statuses</option>
                      <option value="verified">Verified &amp; fresh</option>
                      <option value="unverified">Unverified</option>
                      <option value="stale">Stale</option>
                      <option value="superseded">Superseded</option>
                      <option value="conflicting">Conflicting</option>
                      <option value="incomplete">Incomplete</option>
                      <option value="unavailable">Unavailable</option>
                    </select>
                  </div>
                </div>

                <div className="chs-cfd-actions" style={{ marginBottom: '1rem' }}>
                  <span className="chs-cfd-muted">
                    Showing <strong>{filteredCentres.length}</strong> of {effectiveCentres.length} directory entries
                  </span>
                  <button
                    type="button"
                    className="chs-cfd-btn"
                    onClick={() => setFilters(createDefaultDirectoryFilters())}
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    Reset filters
                  </button>
                </div>

                {!filteredCentres.length ? (
                  <div className="chs-cfd-empty" role="status">
                    <p>No directory entries match your current filters.</p>
                    <button
                      type="button"
                      className="chs-cfd-btn chs-cfd-btn-primary"
                      onClick={() => setFilters(createDefaultDirectoryFilters())}
                    >
                      Clear all filters
                    </button>
                  </div>
                ) : (
                  <div className="chs-cfd-grid">
                    {filteredCentres.map((item) => {
                      const safeUrl = safeHttpUrl(item.source?.sourceUrl || '');
                      return (
                        <article key={item.id} className="chs-cfd-card">
                          <div className="chs-cfd-badges">
                            <span className="chs-cfd-badge chs-cfd-badge-level">
                              {LEVEL_LABEL[item.authorityLevel] || item.authorityLevel}
                            </span>
                            <span className="chs-cfd-badge">
                              {item.contentScope === CONTENT_SCOPES.VERIFIED_SOURCE
                                ? 'Verified source link'
                                : 'General guidance'}
                            </span>
                          </div>
                          {renderFlags(item.flags)}
                          <h3>{item.name}</h3>
                          <p className="chs-cfd-meta">{item.coverageSummary}</p>
                          <div className="chs-cfd-meta">
                            <div>
                              <strong>Issuing authority:</strong> {item.issuingAuthority}
                            </div>
                            <div>
                              <strong>Jurisdiction:</strong> {item.jurisdiction} ({item.state} · {item.district})
                            </div>
                            <div>
                              <strong>Hours / availability:</strong> {item.hoursNote}
                            </div>
                            <div>
                              <strong>Appointment note:</strong> {item.appointmentNote}
                            </div>
                            <div>
                              <strong>Fees:</strong> {item.feeNote}
                            </div>
                            <div>
                              <strong>Last verified:</strong> {item.source?.lastVerifiedAt || 'Not stated'} · {item.freshness.label}
                            </div>
                            <div>
                              <strong>Publication / effective:</strong> {item.source?.publicationDate || 'Not stated'} / {item.source?.effectiveDate || 'Not stated'} · Version {item.source?.version || 'n/a'}
                            </div>
                          </div>

                          {item.source?.hasConflict && item.source?.conflictNote && (
                            <div className="chs-cfd-banner chs-cfd-banner-danger" role="note" style={{ margin: 0 }}>
                              <AlertTriangle size={16} aria-hidden="true" />
                              <span>
                                <strong>Conflict notice:</strong> {item.source.conflictNote}
                              </span>
                            </div>
                          )}

                          <div className="chs-cfd-meta">
                            <strong>Appointment channels:</strong>{' '}
                            {item.appointmentChannels.map((ch) => CHANNEL_LABEL[ch] || ch).join(', ')}
                          </div>
                          <div className="chs-cfd-meta">
                            <strong>Accessibility (confirm locally):</strong>{' '}
                            {item.accessibilityFeatures.map((a) => ACCESS_LABEL[a] || a).join(', ')}
                          </div>
                          <div className="chs-cfd-meta">
                            <strong>Complaint categories:</strong>{' '}
                            {item.complaintCategories.map((c) => CATEGORY_LABEL[c] || c).join(', ')}
                          </div>

                          {safeUrl ? (
                            <a
                              className="chs-cfd-source-link"
                              href={safeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open official source <ExternalLink size={14} aria-hidden="true" />
                            </a>
                          ) : (
                            <span className="chs-cfd-muted">
                              Official source URL unavailable — confirm via your local authority website.
                            </span>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 2: RULES BY AUTHORITY LEVEL */}
            {activeTab === 'rules' && (
              <section
                id="chs-cfd-panel-rules"
                role="tabpanel"
                aria-labelledby="chs-cfd-tab-rules"
                className="chs-cfd-panel"
              >
                <h2>National, State, District, Municipal &amp; Agency Rules (Kept Separate)</h2>
                <p className="chs-cfd-muted">
                  Each administrative tier is shown separately so central guidance is never blended with unverified state, district, municipal, or agency-specific rules.
                </p>

                {AUTHORITY_LEVELS.map((lvl) => (
                  <div key={lvl.id} style={{ marginTop: '1.25rem' }}>
                    <h3>
                      {lvl.order}. {lvl.label}
                    </h3>
                    <p className="chs-cfd-muted">{lvl.description}</p>
                    <div className="chs-cfd-grid">
                      {(separatedRules[lvl.id] || []).map((rule) => {
                        const safeUrl = safeHttpUrl(rule.source?.sourceUrl || '');
                        return (
                          <article key={rule.id} className="chs-cfd-card">
                            {renderFlags(rule.flags)}
                            <h3>{rule.title}</h3>
                            <p className="chs-cfd-meta">{rule.summary}</p>
                            <p className="chs-cfd-meta">
                              <strong>Jurisdiction:</strong> {rule.jurisdiction} ·{' '}
                              <strong>Effective:</strong> {rule.effectiveDate || 'Not stated'} ·{' '}
                              <strong>Scope:</strong>{' '}
                              {rule.contentScope === CONTENT_SCOPES.VERIFIED_SOURCE
                                ? 'Verified source'
                                : 'General guidance'}
                            </p>
                            <p className="chs-cfd-meta">
                              <strong>Caveat:</strong> {rule.caveat}
                            </p>
                            {safeUrl ? (
                              <a
                                className="chs-cfd-source-link"
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Authoritative source <ExternalLink size={14} aria-hidden="true" />
                              </a>
                            ) : (
                              <span className="chs-cfd-muted">No verified source URL recorded.</span>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="chs-cfd-panel" style={{ marginTop: '1.5rem' }}>
                  <h3>Informational Pecuniary Jurisdiction Reference (Non-Binding)</h3>
                  <p className="chs-cfd-muted">
                    Enter an approximate amount paid as consideration (INR) to see which published pecuniary band it sits in under the 2021 Rules (G.S.R. 912(E)). This is NOT a legal or eligibility determination.
                  </p>
                  <div className="chs-cfd-field" style={{ maxWidth: '320px' }}>
                    <label htmlFor="cfd-consideration">Consideration paid (INR)</label>
                    <input
                      id="cfd-consideration"
                      type="number"
                      min="0"
                      step="100"
                      value={considerationInput}
                      placeholder="e.g., 25000"
                      onChange={(e) => setConsiderationInput(e.target.value)}
                    />
                  </div>
                  {tierReference && tierReference.ok && (
                    <div className="chs-cfd-banner chs-cfd-banner-info" style={{ marginTop: '0.85rem' }} role="status">
                      <div>
                        <strong>Published band reference:</strong> {tierReference.tierLabel} ({tierReference.versionUsed.title}, effective {tierReference.versionUsed.effectiveFrom}).
                        {tierReference.nearBoundary && (
                          <span>
                            {' '}
                            <strong>Near boundary:</strong> Your amount is within 10% of a threshold — confirm how consideration is counted with the registry or DLSA.
                          </span>
                        )}
                        <div className="chs-cfd-muted" style={{ marginTop: '0.25rem' }}>
                          {tierReference.disclaimer}
                        </div>
                      </div>
                    </div>
                  )}
                  {tierReference && !tierReference.ok && (
                    <p role="alert" className="chs-cfd-muted" style={{ color: '#fecaca' }}>
                      {tierReference.error}
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* TAB 3: GUIDED CITIZEN JOURNEY & CHRONOLOGY */}
            {activeTab === 'journey' && (
              <section
                id="chs-cfd-panel-journey"
                role="tabpanel"
                aria-labelledby="chs-cfd-tab-journey"
                className="chs-cfd-panel"
              >
                <h2>Guided Citizen Journey, Evidence Checklist &amp; Private Timeline</h2>
                <div className="chs-cfd-banner chs-cfd-banner-warning" role="note">
                  <ShieldAlert size={18} aria-hidden="true" />
                  <span>
                    <strong>Privacy reminder:</strong> {DATA_MINIMIZATION_NOTICE}
                  </span>
                </div>

                <div className="chs-cfd-card" style={{ marginBottom: '1rem' }}>
                  <label style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={draftState.consentGranted}
                      onChange={(e) => toggleConsent(e.target.checked)}
                    />
                    <span>
                      <strong>Enable consent-gated draft saving on this device</strong> (stores non-sensitive checklist &amp; timeline notes only; unchecking deletes your saved draft)
                    </span>
                  </label>
                  <div className="chs-cfd-meta" style={{ marginTop: '0.5rem' }}>
                    <strong>Progress:</strong> {journeyProgress.completedSteps}/{journeyProgress.totalSteps} steps ({journeyProgress.stepPercent}%) · Required evidence: {journeyProgress.requiredChecked}/{journeyProgress.requiredTotal} · Optional evidence: {journeyProgress.optionalChecked}/{journeyProgress.optionalTotal}
                  </div>
                  <div className="chs-cfd-progress-track" aria-hidden="true">
                    <div
                      className="chs-cfd-progress-fill"
                      style={{ width: `${journeyProgress.stepPercent}%` }}
                    />
                  </div>
                </div>

                <div className="chs-cfd-filters">
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-draft-cat">Complaint category</label>
                    <select
                      id="cfd-draft-cat"
                      value={draftState.selectedCategoryId}
                      onChange={(e) =>
                        persistDraft({
                          ...draftState,
                          selectedCategoryId: e.target.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                    >
                      <option value="">Select a category…</option>
                      {COMPLAINT_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-draft-state">State / UT</label>
                    <select
                      id="cfd-draft-state"
                      value={draftState.selectedState}
                      onChange={(e) =>
                        persistDraft({
                          ...draftState,
                          selectedState: e.target.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                    >
                      {STATE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st === 'all' ? 'All India' : st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-draft-district">District label (non-sensitive)</label>
                    <input
                      id="cfd-draft-district"
                      type="text"
                      maxLength={80}
                      value={draftState.selectedDistrictLabel}
                      placeholder="e.g., Pune District (no full address)"
                      onChange={(e) =>
                        persistDraft({
                          ...draftState,
                          selectedDistrictLabel: e.target.value,
                          updatedAt: new Date().toISOString(),
                        })
                      }
                    />
                    {districtLabelHasPii && (
                      <span role="alert" style={{ color: '#fecaca', fontSize: '0.8rem' }}>
                        Remove phone, email, ID, or credential-like text before saving.
                      </span>
                    )}
                  </div>
                </div>

                <h3>Step-by-Step Citizen Journey</h3>
                <ul className="chs-cfd-list" style={{ marginBottom: '1.25rem' }}>
                  {CITIZEN_JOURNEY_STEPS.map((step) => {
                    const checked = draftState.completedStepIds.includes(step.id);
                    return (
                      <li key={step.id}>
                        <label className="chs-cfd-check-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleStep(step.id)}
                          />
                          <div>
                            <strong>{step.title}</strong>
                            <div className="chs-cfd-meta">{step.detail}</div>
                            <div className="chs-cfd-meta">
                              <strong>Official next step:</strong> {step.officialNextStep}
                            </div>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <h3>Evidence Checklist (Required vs Optional)</h3>
                <ul className="chs-cfd-list" style={{ marginBottom: '1.25rem' }}>
                  {EVIDENCE_CHECKLIST_ITEMS.map((item) => {
                    const checked = draftState.checkedEvidenceIds.includes(item.id);
                    return (
                      <li key={item.id}>
                        <label className="chs-cfd-check-item">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleEvidence(item.id)}
                          />
                          <div>
                            <div className="chs-cfd-badges" style={{ marginBottom: '0.2rem' }}>
                              <span
                                className={`chs-cfd-badge ${
                                  item.required ? 'chs-cfd-badge-warn' : ''
                                }`}
                              >
                                {item.required ? 'Required' : 'Optional'}
                              </span>
                            </div>
                            <strong>{item.label}</strong>
                            <div className="chs-cfd-meta">{item.plainLanguage}</div>
                          </div>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                <h3>Private Evidence Chronology (User-Entered — NOT Official Case Status)</h3>
                <p className="chs-cfd-muted">
                  Entries you add here stay clearly marked as personal user-entered notes. They are never treated as officially confirmed case status, receipts, or rulings.
                </p>
                <form onSubmit={handleAddChronology} className="chs-cfd-card" style={{ marginBottom: '1rem' }}>
                  <div className="chs-cfd-filters">
                    <div className="chs-cfd-field">
                      <label htmlFor="cfd-ev-type">Event type</label>
                      <select
                        id="cfd-ev-type"
                        value={eventType}
                        onChange={(e) => setEventType(e.target.value)}
                      >
                        {CHRONOLOGY_EVENT_TYPES.map((tItem) => (
                          <option key={tItem.id} value={tItem.id}>
                            {tItem.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-cfd-field">
                      <label htmlFor="cfd-ev-date">Date (YYYY-MM-DD)</label>
                      <input
                        id="cfd-ev-date"
                        type="date"
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="chs-cfd-field">
                      <label htmlFor="cfd-ev-ref">Short non-sensitive label (optional)</label>
                      <input
                        id="cfd-ev-ref"
                        type="text"
                        maxLength={80}
                        value={eventRefLabel}
                        placeholder="e.g., Store receipt A"
                        onChange={(e) => setEventRefLabel(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="chs-cfd-field">
                    <label htmlFor="cfd-ev-summary">Factual note (do NOT include OTPs, passwords, Aadhaar, PAN, phones, or emails)</label>
                    <textarea
                      id="cfd-ev-summary"
                      rows={2}
                      maxLength={500}
                      value={eventSummary}
                      onChange={(e) => setEventSummary(e.target.value)}
                      placeholder="Short factual summary of what happened on this date…"
                      required
                    />
                  </div>
                  {chronologyError && (
                    <p role="alert" style={{ color: '#fecaca', margin: 0, fontSize: '0.88rem' }}>
                      {chronologyError}
                    </p>
                  )}
                  <div className="chs-cfd-actions">
                    <button type="submit" className="chs-cfd-btn chs-cfd-btn-primary">
                      <Plus size={15} aria-hidden="true" />
                      Add timeline note
                    </button>
                  </div>
                </form>

                {!sortedChronology.length ? (
                  <p className="chs-cfd-muted">No user-entered timeline notes yet.</p>
                ) : (
                  <ul className="chs-cfd-list" style={{ marginBottom: '1.25rem' }}>
                    {sortedChronology.map((entry) => (
                      <li key={entry.id} className="chs-cfd-card">
                        <div className="chs-cfd-badges">
                          <span className="chs-cfd-badge chs-cfd-badge-user">
                            User-entered note · NOT official status
                          </span>
                          <span className="chs-cfd-badge">{entry.date}</span>
                          <span className="chs-cfd-badge">
                            {EVENT_TYPE_LABEL[entry.eventType] || entry.eventType}
                          </span>
                        </div>
                        <p style={{ margin: 0 }}>
                          {entry.referenceLabel && <strong>[{entry.referenceLabel}] </strong>}
                          {entry.summary}
                        </p>
                        <div className="chs-cfd-actions">
                          <button
                            type="button"
                            className="chs-cfd-btn chs-cfd-btn-danger"
                            onClick={() => handleRemoveChronology(entry.id)}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                            Remove note
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <h3>Printable &amp; Redacted Preparation Summary</h3>
                <p className="chs-cfd-muted">
                  {OFFICIAL_HANDOFF_NOTICE} Redactions applied automatically: <strong>{printableSummary.redactionsApplied}</strong>.
                </p>
                <pre className="chs-cfd-summary-pre" aria-label="Printable preparation summary preview">
                  {printableSummary.text}
                </pre>
                <div className="chs-cfd-actions" style={{ marginTop: '0.85rem' }}>
                  <button
                    type="button"
                    className="chs-cfd-btn chs-cfd-btn-primary"
                    onClick={handlePrintSummary}
                  >
                    <Printer size={15} aria-hidden="true" />
                    Print summary
                  </button>
                  <button
                    type="button"
                    className="chs-cfd-btn"
                    onClick={() =>
                      triggerDownload(
                        'consumer-facilitation-preparation-summary.txt',
                        printableSummary.text
                      )
                    }
                  >
                    <Download size={15} aria-hidden="true" />
                    Download summary (.txt)
                  </button>
                  <button type="button" className="chs-cfd-btn chs-cfd-btn-danger" onClick={handleClearDraft}>
                    <Trash2 size={15} aria-hidden="true" />
                    Clear draft
                  </button>
                </div>
              </section>
            )}

            {/* TAB 4: SOURCES, REVIEW QUEUE & GLOSSARY */}
            {activeTab === 'sources' && (
              <section
                id="chs-cfd-panel-sources"
                role="tabpanel"
                aria-labelledby="chs-cfd-tab-sources"
                className="chs-cfd-panel"
              >
                <h2>Source Provenance, Amendment History &amp; Review Flags</h2>
                <p className="chs-cfd-muted">
                  Every public claim tracks issuing authority, jurisdiction, HTTPS source URL, publication/effective dates, last-verified date, version history, and data-quality flags.
                </p>

                {duplicateGroups.length > 0 && (
                  <div className="chs-cfd-banner chs-cfd-banner-warning" role="note">
                    <span>
                      <strong>Potential duplicates detected ({duplicateGroups.length}):</strong> Review before publishing changes.
                    </span>
                  </div>
                )}

                <div className="chs-cfd-table-wrap">
                  <table className="chs-cfd-table">
                    <thead>
                      <tr>
                        <th>Source &amp; Authority</th>
                        <th>Level / Jurisdiction</th>
                        <th>Dates &amp; Version</th>
                        <th>Flags &amp; Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {effectiveSources.map((src) => {
                        const { flags, freshness } = classifyRecordFlags(src, src, referenceDate);
                        const safeUrl = safeHttpUrl(src.sourceUrl || '');
                        return (
                          <tr key={src.id}>
                            <td>
                              <strong>{src.title}</strong>
                              <div className="chs-cfd-muted">{src.issuingAuthority}</div>
                              {safeUrl ? (
                                <a
                                  className="chs-cfd-source-link"
                                  href={safeUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  {safeUrl} <ExternalLink size={12} aria-hidden="true" />
                                </a>
                              ) : (
                                <span className="chs-cfd-muted">Source URL missing / unavailable</span>
                              )}
                            </td>
                            <td>
                              <span className="chs-cfd-badge chs-cfd-badge-level">
                                {LEVEL_LABEL[src.authorityLevel] || src.authorityLevel}
                              </span>
                              <div className="chs-cfd-muted">{src.jurisdiction}</div>
                            </td>
                            <td>
                              <div>Pub: {src.publicationDate || 'Not stated'}</div>
                              <div>Eff: {src.effectiveDate || 'Not stated'}</div>
                              <div>Verified: {src.lastVerifiedAt || 'Not stated'}</div>
                              <div className="chs-cfd-muted">
                                {src.version} · {freshness.label}
                              </div>
                              {src.amendmentHistory?.length > 0 && (
                                <details>
                                  <summary>Amendment history ({src.amendmentHistory.length})</summary>
                                  <ul>
                                    {src.amendmentHistory.map((h) => (
                                      <li key={`${src.id}-${h.version}-${h.date}`}>
                                        <strong>{h.version}</strong> ({h.date}): {h.summary}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                            </td>
                            <td>
                              {renderFlags(flags)}
                              {src.supersededBy && (
                                <div className="chs-cfd-muted">Superseded by: {src.supersededBy}</div>
                              )}
                              {src.conflictNote && (
                                <div className="chs-cfd-muted">Conflict: {src.conflictNote}</div>
                              )}
                              {src.reviewerNotes && (
                                <div className="chs-cfd-muted">Reviewer note: {src.reviewerNotes}</div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="chs-cfd-panel" style={{ marginTop: '1.25rem' }}>
                  <h3>
                    <Flag size={16} aria-hidden="true" /> Flag a Stale, Conflicting, or Incomplete Record
                  </h3>
                  <p className="chs-cfd-muted">
                    Flags enter the <strong>awaiting verification</strong> review queue and never overwrite verified records automatically. Do not enter personal data.
                  </p>
                  <form onSubmit={handleFlagSubmit}>
                    <div className="chs-cfd-filters">
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-title">Title</label>
                        <input
                          id="cfd-flag-title"
                          type="text"
                          value={flagTitle}
                          onChange={(e) => setFlagTitle(e.target.value)}
                          placeholder="e.g., District desk link updated"
                          required
                        />
                      </div>
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-target">Related source ID (optional)</label>
                        <select
                          id="cfd-flag-target"
                          value={flagTargetId}
                          onChange={(e) => setFlagTargetId(e.target.value)}
                        >
                          <option value="">General / new record</option>
                          {effectiveSources.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.id} — {s.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-type">Issue type</label>
                        <select
                          id="cfd-flag-type"
                          value={flagType}
                          onChange={(e) => setFlagType(e.target.value)}
                        >
                          <option value="stale">Stale / expired</option>
                          <option value="conflicting">Conflicting source</option>
                          <option value="broken_link">Broken / redirected link</option>
                          <option value="incomplete">Incomplete fields</option>
                          <option value="amendment">New amendment published</option>
                          <option value="other">Other</option>
                        </select>
                      </div>
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-level">Authority level</label>
                        <select
                          id="cfd-flag-level"
                          value={flagLevel}
                          onChange={(e) => setFlagLevel(e.target.value)}
                        >
                          {AUTHORITY_LEVELS.map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-jur">Jurisdiction</label>
                        <input
                          id="cfd-flag-jur"
                          type="text"
                          value={flagJurisdiction}
                          onChange={(e) => setFlagJurisdiction(e.target.value)}
                          placeholder="e.g., All India / State / District"
                        />
                      </div>
                      <div className="chs-cfd-field">
                        <label htmlFor="cfd-flag-url">Official .gov.in / .nic.in URL (optional)</label>
                        <input
                          id="cfd-flag-url"
                          type="url"
                          value={flagUrl}
                          onChange={(e) => setFlagUrl(e.target.value)}
                          placeholder="https://e-jagriti.gov.in/"
                        />
                      </div>
                    </div>
                    <div className="chs-cfd-field">
                      <label htmlFor="cfd-flag-reason">Reason for review</label>
                      <textarea
                        id="cfd-flag-reason"
                        rows={2}
                        value={flagReason}
                        onChange={(e) => setFlagReason(e.target.value)}
                        placeholder="Describe what changed or looks outdated (no personal data)…"
                        required
                      />
                    </div>
                    <div className="chs-cfd-actions" style={{ marginTop: '0.75rem' }}>
                      <button type="submit" className="chs-cfd-btn chs-cfd-btn-primary">
                        <ClipboardCheck size={15} aria-hidden="true" />
                        Submit review flag
                      </button>
                    </div>
                    {flagFeedback && (
                      <p
                        role={flagFeedback.ok ? 'status' : 'alert'}
                        className="chs-cfd-meta"
                        style={{ color: flagFeedback.ok ? '#a7f3d0' : '#fecaca', marginTop: '0.5rem' }}
                      >
                        {flagFeedback.ok
                          ? flagFeedback.possibleDuplicate
                            ? `Queued as ${flagFeedback.submission.id} (possible duplicate flagged for reviewer).`
                            : `Queued as ${flagFeedback.submission.id} awaiting verification.`
                          : flagFeedback.error}
                      </p>
                    )}
                  </form>
                </div>

                {/* Reviewer-only moderation & audit panel */}
                <div className="chs-cfd-panel">
                  <h3>
                    <ShieldCheck size={16} aria-hidden="true" /> Reviewer Moderation &amp; Audit History
                  </h3>
                  {!isReviewerOrAdmin ? (
                    <p className="chs-cfd-muted">
                      Reviewer/admin permissions are required to moderate public directory records or inspect the auditable change history.
                    </p>
                  ) : (
                    <>
                      <p className="chs-cfd-muted">
                        Flagged sources awaiting attention: <strong>{reviewQueue?.flaggedSources?.length || 0}</strong> · Community flags: <strong>{reviewQueue?.submissions?.length || 0}</strong>
                      </p>
                      <form onSubmit={handleModerationSubmit} className="chs-cfd-card" style={{ marginBottom: '1rem' }}>
                        <div className="chs-cfd-filters">
                          <div className="chs-cfd-field">
                            <label htmlFor="cfd-rev-target">Record to review</label>
                            <select
                              id="cfd-rev-target"
                              value={reviewTargetId}
                              onChange={(e) => setReviewTargetId(e.target.value)}
                              required
                            >
                              <option value="">Select source or submission…</option>
                              {effectiveSources.map((s) => (
                                <option key={s.id} value={s.id}>
                                  [Source] {s.id} — {s.title}
                                </option>
                              ))}
                              {(reviewQueue?.submissions || []).map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                  [Flag] {sub.id} — {sub.title}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="chs-cfd-field">
                            <label htmlFor="cfd-rev-decision">Decision</label>
                            <select
                              id="cfd-rev-decision"
                              value={reviewDecision}
                              onChange={(e) => setReviewDecision(e.target.value)}
                            >
                              <option value="verified">Mark verified</option>
                              <option value="needs_correction">Needs correction</option>
                              <option value="rejected">Reject</option>
                              <option value="retired">Retire / supersede</option>
                            </select>
                          </div>
                        </div>
                        <div className="chs-cfd-field">
                          <label htmlFor="cfd-rev-note">Reviewer notes (required, non-PII)</label>
                          <textarea
                            id="cfd-rev-note"
                            rows={2}
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            placeholder="Document the source check and reason for this decision…"
                            required
                          />
                        </div>
                        <div className="chs-cfd-actions" style={{ marginTop: '0.6rem' }}>
                          <button type="submit" className="chs-cfd-btn chs-cfd-btn-primary">
                            <CheckCircle2 size={15} aria-hidden="true" />
                            Record decision
                          </button>
                        </div>
                        {reviewFeedback && (
                          <p
                            role={reviewFeedback.ok ? 'status' : 'alert'}
                            className="chs-cfd-meta"
                            style={{ color: reviewFeedback.ok ? '#a7f3d0' : '#fecaca', marginTop: '0.5rem' }}
                          >
                            {reviewFeedback.ok
                              ? `Recorded audit entry ${reviewFeedback.auditEntry.id} (hash ${reviewFeedback.auditEntry.entryHash}).`
                              : reviewFeedback.error}
                          </p>
                        )}
                      </form>

                      <h4>Auditable Change History ({auditEntries.length})</h4>
                      {!auditEntries.length ? (
                        <p className="chs-cfd-muted">No moderation changes recorded in this session.</p>
                      ) : (
                        <ul className="chs-cfd-list">
                          {auditEntries.map((entry) => (
                            <li key={entry.id} className="chs-cfd-card">
                              <div className="chs-cfd-badges">
                                <span className="chs-cfd-badge">{entry.action}</span>
                                <span className="chs-cfd-badge">{entry.targetId}</span>
                                <span className="chs-cfd-badge">{entry.entryHash}</span>
                              </div>
                              <div className="chs-cfd-meta">{entry.summary}</div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  )}
                </div>

                <h3>
                  <BookOpen size={16} aria-hidden="true" /> Plain-Language Glossary
                </h3>
                <div className="chs-cfd-grid">
                  {GLOSSARY_TERMS.map((item) => (
                    <article key={item.term} className="chs-cfd-card">
                      <h3>{item.term}</h3>
                      <p className="chs-cfd-meta">{item.plainLanguage}</p>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        </>
      )}
    </main>
  );
}
