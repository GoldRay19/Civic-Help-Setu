import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  TrafficCone,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { getServiceFallbackStatus } from '../../utils/translationCoverage';
import {
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  CROSSING_SAFETY_CHECKS,
  DEFAULT_CHECKLIST_ITEMS,
  EVIDENCE_CHECKLIST_TAGS,
  FRESHNESS_MAX_AGE_DAYS,
  FRESHNESS_TIERS,
  FRESHNESS_TIER_LABELS,
  INCIDENT_CATEGORIES,
  INCIDENT_CATEGORY_LABELS,
  JUNCTION_ARMS,
  OBSERVATION_TIME_WINDOWS,
  OBSERVATION_TIME_WINDOW_LABELS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  REPAIR_PROGRESS_STAGES,
  ROAD_OWNER_LABELS,
  ROAD_OWNER_OPTIONS,
  SIGNAL_ARM_STATES,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  USER_JOURNEY_STEPS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/trafficSignalSafety';
import {
  SIGNAL_SAFETY_SOURCE_CATALOG,
  SIGNAL_SAFETY_SUPPORTED_STATES,
} from '../../data/trafficSignalSafetyCatalog';
import {
  evaluateJunctionSafetyIncident,
  evaluateRecordFreshness,
  generateSignalSafetySummary,
  getSignalSafetyCatalog,
  getSignalSafetyLocalAreas,
  mapJunctionIssueToAuthorities,
  scanForSensitiveInput,
  searchSignalSafetyRecords,
} from '../../services/trafficSignalSafetyEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  revokeEvidencePreviewUrls,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
} from '../../services/trafficSignalSafetyEvidenceService';
import {
  fetchSignalSafetyCatalog,
  submitSignalSafetyCorrection,
} from '../../services/trafficSignalSafetyClient';
import { safeHttpUrl } from '../../utils/safeContent';
import JunctionSafetyChecklist from './JunctionSafetyChecklist';
import JunctionSafetyReviewQueue from './JunctionSafetyReviewQueue';
import './coordinator.css';

const TABS = [
  { id: 'coordinator', key: 'trafficSignalSafety.tabs.coordinator', fallback: '1. Junction Faults & Authority Map' },
  { id: 'sources', key: 'trafficSignalSafety.tabs.sources', fallback: '2. Official Sources & Appeals' },
  { id: 'evidence', key: 'trafficSignalSafety.tabs.evidence', fallback: '3. Private Evidence & Checklist' },
  { id: 'summary', key: 'trafficSignalSafety.tabs.summary', fallback: '4. Editable Summary & Export' },
];

const STATE_OPTIONS = [...SIGNAL_SAFETY_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

const INITIAL_FORM = {
  state: 'Maharashtra',
  district: '',
  municipality: '',
  roadOwner: 'municipal',
  incidentCategory: 'not_selected',
  timeWindow: 'morning_peak',
  corridorNote: '',
  north: 'Unchecked',
  south: 'Unchecked',
  east: 'Unchecked',
  west: 'Unchecked',
  pedestrian: 'Unchecked',
  safetyChecks: [],
  evidenceTags: [],
  progress: 'Preparing observation',
  observationDate: '',
  reportedDate: '',
  recheckedDate: '',
  userNotes: '',
};

const INITIAL_FILTERS = {
  query: '',
  state: '',
  authorityLevel: '',
  category: '',
  recordId: '',
  verificationStatus: '',
  freshnessState: '',
  sortBy: 'relevance',
};

function armVisualMeta(val) {
  if (!val || val === 'Unchecked') return { color: '#475569', symbol: '?' };
  if (val === 'Operating normally') return { color: '#047857', symbol: '✓' };
  if (val === 'Showing green simultaneously') return { color: '#b91c1c', symbol: '⚡' };
  return { color: '#b45309', symbol: '×' };
}

function JunctionDiagram({ draft, hasConflictingDirections }) {
  const description = JUNCTION_ARMS.map(
    (arm) => `${arm.label}: ${draft[arm.key] || 'Unchecked'}`
  ).join('; ');

  const armPositions = [
    { key: 'north', label: 'N', x: 185, y: 26 },
    { key: 'south', label: 'S', x: 185, y: 174 },
    { key: 'west', label: 'W', x: 65, y: 100 },
    { key: 'east', label: 'E', x: 305, y: 100 },
    { key: 'pedestrian', label: 'PED', x: 185, y: 100 },
  ];

  return (
    <figure className="tsj-junction-box">
      <svg
        viewBox="0 0 370 200"
        role="img"
        aria-label={`Schematic intersection safety diagram. ${description}${hasConflictingDirections ? ' Conflicting directions reported.' : ''}`}
      >
        <rect x="150" y="10" width="70" height="180" rx="8" fill="#e2e8f0" />
        <rect x="20" y="65" width="330" height="70" rx="8" fill="#e2e8f0" />
        <rect
          x="150"
          y="65"
          width="70"
          height="70"
          fill={hasConflictingDirections ? '#fee2e2' : '#cbd5e1'}
          stroke={hasConflictingDirections ? '#b91c1c' : '#64748b'}
          strokeWidth="2"
        />
        {armPositions.map((pos) => {
          const val = draft[pos.key] || 'Unchecked';
          const meta = armVisualMeta(val);
          return (
            <g key={pos.key} transform={`translate(${pos.x} ${pos.y})`}>
              <circle r="19" fill="#ffffff" stroke={meta.color} strokeWidth="3" />
              <text textAnchor="middle" y="-2" fontSize="10" fontWeight="700" fill="#0f172a">
                {pos.label}
              </text>
              <text textAnchor="middle" y="12" fontSize="13" fontWeight="800" fill={meta.color}>
                {meta.symbol}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        Schematic intersection only (no GPS tracking) · ? unchecked · ✓ operating normally · ×
        signal/crossing fault · ⚡ simultaneous green conflict
      </figcaption>
    </figure>
  );
}

export default function JunctionSafetyCoordinator(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <JunctionCoordinatorWorkspace key={userId || 'guest'} userId={userId} {...props} />;
}

function JunctionCoordinatorWorkspace({
  userId,
  initialTab = 'coordinator',
  skipLiveFetch = false,
  initialRecords = null,
}) {
  const langCtx = useContext(LanguageContext);
  const t = useCallback(
    (key, fallback) => (langCtx?.t ? langCtx.t(key, fallback) : fallback),
    [langCtx]
  );
  const fallbackStatus = useMemo(
    () => getServiceFallbackStatus(langCtx?.language || 'en'),
    [langCtx?.language]
  );

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [lowBandwidth, setLowBandwidth] = useState(() =>
    typeof navigator !== 'undefined' ? Boolean(navigator.connection?.saveData) : false
  );
  const [plainMode, setPlainMode] = useState(() => Boolean(langCtx?.isPlainLanguage));

  const initialDraft = useMemo(() => loadPrivateDraft(userId), [userId]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);
  const evidenceRef = useRef([]);

  const [freshnessIntervals, setFreshnessIntervals] = useState(() => ({
    ...FRESHNESS_MAX_AGE_DAYS,
  }));
  const [showFreshnessConfig, setShowFreshnessConfig] = useState(false);

  const [baseCatalogRecords, setBaseCatalogRecords] = useState(() =>
    initialRecords || getSignalSafetyCatalog({ records: SIGNAL_SAFETY_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(
    skipLiveFetch ? 'partial_offline' : !isOnline ? 'partial_offline' : 'loading'
  );
  const [catalogNotice, setCatalogNotice] = useState(() =>
    !isOnline
      ? 'Offline mode: showing bundled authoritative traffic signal and road-safety sources. Live review updates are unavailable.'
      : ''
  );

  const [caseForm, setCaseForm] = useState(() => ({
    ...INITIAL_FORM,
    ...(initialDraft?.caseForm || {}),
  }));
  const [checkedIds, setCheckedIds] = useState(() => initialDraft?.checkedIds || {});
  const [evidenceItems, setEvidenceItems] = useState(() => initialDraft?.evidenceItems || []);
  const [evidenceError, setEvidenceError] = useState('');
  const [summaryDraft, setSummaryDraft] = useState(() => initialDraft?.customSummary || '');
  const [summaryEdited, setSummaryEdited] = useState(() => Boolean(initialDraft?.customSummary));
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [announcement, setAnnouncement] = useState(() =>
    initialDraft ? 'Loaded saved private draft for your current session.' : ''
  );

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [submissionKind, setSubmissionKind] = useState('source_correction');
  const [appealTarget, setAppealTarget] = useState('source_record');
  const [correctionRecordId, setCorrectionRecordId] = useState('TSJ-MH-MCGM-009');
  const [correctionReason, setCorrectionReason] = useState('broken_official_link');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionUrl, setCorrectionUrl] = useState('');
  const [correctionStatus, setCorrectionStatus] = useState(null);
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);

  useEffect(() => {
    evidenceRef.current = evidenceItems;
  }, [evidenceItems]);

  useEffect(
    () => () => {
      revokeEvidencePreviewUrls(evidenceRef.current);
    },
    []
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const applyCatalogData = useCallback((data) => {
    if (Array.isArray(data?.items) && data.items.length > 0) {
      setBaseCatalogRecords(data.items);
      setCatalogLoadState(data.liveReviewStatus === 'connected' ? 'live' : 'partial_offline');
      setCatalogNotice(
        data.liveReviewStatus === 'connected'
          ? `Loaded ${data.items.length} authoritative source records with live maintainer review status.`
          : 'Partial data: bundled official sources loaded while live review store is unavailable. Confirm directly with the road or traffic authority.'
      );
    } else {
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Partial data returned; displaying bundled official references. Verify directly with Traffic Police or the road authority.'
      );
    }
  }, []);

  const handleCatalogError = useCallback((err) => {
    setBaseCatalogRecords(getSignalSafetyCatalog({ records: SIGNAL_SAFETY_SOURCE_CATALOG }));
    if (err?.status >= 500) {
      setCatalogLoadState('server_error');
      setCatalogNotice(
        `Server error (${err.status}) while checking live reviews. Showing verified bundled sources with safe fallback.`
      );
    } else {
      setCatalogLoadState('network_error');
      setCatalogNotice(
        'Network error while checking live review updates. Showing bundled authoritative sources locally.'
      );
    }
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (initialRecords) return;
    if (!isOnline) {
      setBaseCatalogRecords(getSignalSafetyCatalog({ records: SIGNAL_SAFETY_SOURCE_CATALOG }));
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Offline mode: showing bundled authoritative traffic safety sources. Live review updates are unavailable.'
      );
      return;
    }
    setCatalogLoadState('loading');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await fetchSignalSafetyCatalog({ signal: controller.signal });
      applyCatalogData(data);
    } catch (err) {
      handleCatalogError(err);
    } finally {
      clearTimeout(timer);
    }
  }, [initialRecords, isOnline, applyCatalogData, handleCatalogError]);

  useEffect(() => {
    if (skipLiveFetch || initialRecords || !isOnline) return undefined;
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    fetchSignalSafetyCatalog({ signal: controller.signal })
      .then((data) => {
        if (active) applyCatalogData(data);
      })
      .catch((err) => {
        if (active) handleCatalogError(err);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [skipLiveFetch, initialRecords, isOnline, applyCatalogData, handleCatalogError]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const catalogRecords = useMemo(
    () =>
      baseCatalogRecords.map((rec) => ({
        ...rec,
        freshness: evaluateRecordFreshness(rec, {
          referenceDate: todayIso,
          freshnessMaxAgeDays: freshnessIntervals,
        }),
      })),
    [baseCatalogRecords, todayIso, freshnessIntervals]
  );

  const localAreas = useMemo(
    () => getSignalSafetyLocalAreas(caseForm.state, catalogRecords, caseForm.district),
    [caseForm.state, caseForm.district, catalogRecords]
  );

  const authorityMap = useMemo(
    () => mapJunctionIssueToAuthorities(caseForm, catalogRecords),
    [caseForm, catalogRecords]
  );
  const evaluation = useMemo(() => evaluateJunctionSafetyIncident(caseForm), [caseForm]);
  const searchResult = useMemo(
    () => searchSignalSafetyRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const generatedSummary = useMemo(
    () =>
      generateSignalSafetySummary({
        caseForm,
        evaluation,
        authorityMap,
        evidenceItems,
        checkedItems: checkedIds,
        checklistItems: DEFAULT_CHECKLIST_ITEMS,
        catalog: catalogRecords,
        generatedDate: todayIso,
      }),
    [caseForm, evaluation, authorityMap, evidenceItems, checkedIds, catalogRecords, todayIso]
  );

  const activeSummaryText = summaryEdited ? summaryDraft : generatedSummary;
  const summaryPiiCheck = useMemo(() => scanForSensitiveInput(activeSummaryText), [activeSummaryText]);
  const summaryAllowed = reviewConfirmed && evaluation.valid && !summaryPiiCheck.hasSensitive;

  const updateForm = (patch) => {
    setCaseForm((prev) => ({ ...prev, ...patch }));
    setReviewConfirmed(false);
  };

  const toggleFormArray = (field, value) => {
    setCaseForm((prev) => {
      const current = Array.isArray(prev[field]) ? prev[field] : [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
    setReviewConfirmed(false);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSelectEvidenceFile = async (file) => {
    setEvidenceError('');
    const result = await validateAndPrepareEvidenceFile(file, {
      existingCount: evidenceItems.length,
    });
    if (!result.ok) {
      setEvidenceError(result.error);
      setAnnouncement(result.error);
      return;
    }
    setEvidenceItems((prev) => [...prev, result.item]);
    setReviewConfirmed(false);
    setAnnouncement(`Added local evidence item "${result.item.fileName}". Raw bytes remain in your browser.`);
  };

  const handleRemoveEvidenceItem = (id) => {
    setEvidenceItems((prev) => {
      const removed = prev.filter((item) => item.id === id);
      revokeEvidencePreviewUrls(removed);
      return prev.filter((item) => item.id !== id);
    });
    setReviewConfirmed(false);
    setAnnouncement('Removed local evidence item.');
  };

  const handleSaveDraft = () => {
    const res = savePrivateDraft(
      {
        caseForm,
        checkedIds,
        evidenceItems,
        customSummary: summaryEdited ? summaryDraft : '',
      },
      userId
    );
    setAnnouncement(
      res.ok
        ? 'Private draft saved locally in this browser (isolated per account/guest).'
        : res.error || 'Could not save draft.'
    );
  };

  const handleClearDraft = () => {
    revokeEvidencePreviewUrls(evidenceItems);
    clearPrivateDraft(userId);
    setCaseForm(INITIAL_FORM);
    setCheckedIds({});
    setEvidenceItems([]);
    setEvidenceError('');
    setSummaryDraft('');
    setSummaryEdited(false);
    setReviewConfirmed(false);
    setAnnouncement('Cleared your local draft and evidence inventory.');
  };

  const handleImportJson = async (file) => {
    const res = await parseChecklistImport(file);
    if (!res.ok) {
      setEvidenceError(res.error);
      setAnnouncement(res.error);
      return;
    }
    setEvidenceError('');
    setCaseForm({ ...INITIAL_FORM, ...res.draft.caseForm });
    setCheckedIds(res.draft.checkedIds || {});
    setSummaryEdited(false);
    setReviewConfirmed(false);
    setAnnouncement('Restored saved checklist with current authoritative source citations.');
  };

  const handleCopySummary = async () => {
    if (!summaryAllowed) return;
    try {
      await navigator.clipboard?.writeText(activeSummaryText);
      setAnnouncement('Reviewed observation summary copied to clipboard.');
    } catch {
      setAnnouncement('Clipboard copy unavailable; use Download summary (.txt) instead.');
    }
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    setCorrectionSubmitting(true);
    setCorrectionStatus(null);
    try {
      const res = await submitSignalSafetyCorrection({
        submissionKind,
        appealTarget,
        recordId: submissionKind === 'classification_appeal' ? 'CASE-CLASSIFICATION' : correctionRecordId,
        reason: correctionReason,
        note: correctionNote,
        suggestedUrl: correctionUrl || null,
      });
      setCorrectionStatus({
        ok: true,
        text: `${res.message} Reference receipt: ${res.receiptCode}.`,
      });
      setCorrectionNote('');
      setCorrectionUrl('');
      setAnnouncement(`Queued request with receipt ${res.receiptCode}.`);
    } catch (err) {
      setCorrectionStatus({
        ok: false,
        text: err?.message || 'Unable to submit correction or appeal.',
      });
    } finally {
      setCorrectionSubmitting(false);
    }
  };

  return (
    <main className="tsj-root" aria-labelledby="tsj-page-title">
      <div className="tsj-top-nav">
        <div className="tsj-nav-links">
          <Link to="/services" className="tsj-back-link">
            ← {t('trafficSignalSafety.backServices', 'All Services')}
          </Link>
          <Link to="/signal-outage-reports" className="tsj-back-link">
            {t('trafficSignalSafety.outageQueueLink', 'Municipal Signal Outage Queue')}
          </Link>
          <Link to="/learn/pedestrian-crossing-signal-fault-hub" className="tsj-back-link">
            {t('trafficSignalSafety.crossingHubLink', 'Pedestrian Crossing Fault Hub')}
          </Link>
          <Link to="/road-safety" className="tsj-back-link">
            {t('trafficSignalSafety.roadSafetyLink', 'Road Safety Blackspots')}
          </Link>
        </div>
        <div className="tsj-mode-controls">
          <label htmlFor="tsj-plain-toggle" className="tsj-toggle-pill">
            <input
              id="tsj-plain-toggle"
              type="checkbox"
              checked={plainMode}
              onChange={(e) => setPlainMode(e.target.checked)}
            />
            <span>Plain language</span>
          </label>
          <label htmlFor="tsj-lowbw-toggle" className="tsj-toggle-pill">
            <input
              id="tsj-lowbw-toggle"
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>Low-bandwidth mode</span>
          </label>
        </div>
      </div>

      <header className="tsj-hero">
        <p className="tsj-eyebrow">
          <TrafficCone size={15} aria-hidden="true" />{' '}
          {t('trafficSignalSafety.eyebrow', 'Junction Safety & Signal Coordination')}
        </p>
        <span className="tsj-badge">
          {t('trafficSignalSafety.badge', 'No account required · Local-only evidence')}
        </span>
        <h1 id="tsj-page-title">
          {t(
            'trafficSignalSafety.title',
            'Traffic Signal Failure & Junction Safety Incident Coordination System'
          )}
        </h1>
        <p className="tsj-subtitle">
          {plainMode
            ? t(
                'trafficSignalSafety.subtitlePlain',
                'Record dead signals, unsafe crossings, or clashing green lights with dates and time windows, check whether 112 or a local road/traffic office applies, strip photo metadata on your device, and keep personal or vehicle details private.'
              )
            : t(
                'trafficSignalSafety.subtitle',
                'Coordinate time-bounded observations of non-functioning signals, unsafe crossings, conflicting traffic directions, and repair status across separated Central, State, District, Municipal, and Institutional authorities without auto-filing.'
              )}
        </p>
      </header>

      {fallbackStatus.usesEnglishServiceFallback && (
        <aside
          className="untranslated-badge"
          role="note"
          aria-label={`Service guidance remains in English. ${fallbackStatus.interfaceCoverage.percent}% of interface labels are available in the selected language.`}
        >
          <strong>Service guidance shown in English</strong>
          <span aria-hidden="true"> · </span>
          <span>{fallbackStatus.interfaceCoverage.percent}% interface translation coverage.</span>{' '}
          <span>Original official wording is not replaced by an unreviewed translation.</span>
        </aside>
      )}

      <div className="tsj-banner tsj-banner-caution" role="note">
        <ShieldAlert size={16} aria-hidden="true" />{' '}
        <div>
          <strong>Boundary &amp; Privacy Notice:</strong> {PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.privacyMinimization}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.translationBoundary}
        </div>
      </div>

      <ol className="tsj-journey-strip" aria-label="4-step coordination workflow">
        {USER_JOURNEY_STEPS.map((item) => (
          <li key={item.step} className="tsj-journey-step">
            <span className="tsj-step-num">Step {item.step}</span>
            <strong>{item.title}</strong>
            <span>{item.description}</span>
          </li>
        ))}
      </ol>

      <div className="tsj-sr-live" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="tsj-tablist" role="tablist" aria-label="Junction safety coordinator sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`tsj-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`tsj-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`tsj-tab-btn${isSelected ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Junction Faults & 5-Tier Authority Map */}
      {activeTab === 'coordinator' && (
        <div
          id="tsj-panel-coordinator"
          role="tabpanel"
          aria-labelledby="tsj-tab-coordinator"
          className="tsj-stack"
        >
          <section className="tsj-card tsj-stack" aria-labelledby="tsj-sketch-heading">
            <h2 id="tsj-sketch-heading">
              <ClipboardCheck size={18} aria-hidden="true" /> Log time-bounded signal &amp; junction
              safety observations
            </h2>
            <p className="tsj-muted">
              {PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation} Observe only from a safe footpath
              and omit names, phone numbers, and vehicle registration numbers.
            </p>

            <div className="tsj-grid-2">
              <div>
                <label htmlFor="tsj-state">State / UT</label>
                <select
                  id="tsj-state"
                  value={caseForm.state}
                  onChange={(e) => updateForm({ state: e.target.value, district: '', municipality: '' })}
                >
                  {STATE_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-road-owner">Junction road &amp; signal custodian</label>
                <select
                  id="tsj-road-owner"
                  value={caseForm.roadOwner}
                  onChange={(e) => updateForm({ roadOwner: e.target.value })}
                >
                  {ROAD_OWNER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {ROAD_OWNER_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="tsj-grid-2">
              <div>
                <label htmlFor="tsj-district">District / listed local area</label>
                <select id="tsj-district" value={caseForm.district || ''}
                  onChange={(e) => updateForm({ district: e.target.value, municipality: '' })}>
                  <option value="">Unknown or unlisted</option>
                  {localAreas.districts.map((district) => <option key={district} value={district}>{district}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-municipality">Municipal authority</label>
                <select id="tsj-municipality" value={caseForm.municipality || ''}
                  onChange={(e) => updateForm({ municipality: e.target.value })}>
                  <option value="">Unknown or unlisted</option>
                  {localAreas.municipalities.map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </div>
            </div>
            <p className="tsj-muted">Select the authority only if it owns the junction. Local links are not inferred from the state.</p>

            <div className="tsj-grid-2">
              <div>
                <label htmlFor="tsj-incident-category">Signal or junction safety category</label>
                <select
                  id="tsj-incident-category"
                  value={caseForm.incidentCategory}
                  onChange={(e) => updateForm({ incidentCategory: e.target.value })}
                >
                  {INCIDENT_CATEGORIES.map((opt) => (
                    <option key={opt} value={opt}>
                      {INCIDENT_CATEGORY_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-time-window">Observation time window</label>
                <select
                  id="tsj-time-window"
                  value={caseForm.timeWindow}
                  onChange={(e) => updateForm({ timeWindow: e.target.value })}
                >
                  {OBSERVATION_TIME_WINDOWS.map((opt) => (
                    <option key={opt} value={opt}>
                      {OBSERVATION_TIME_WINDOW_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!authorityMap.isKnownState && (
              <div className="tsj-banner tsj-banner-warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />{' '}
                <div>
                  <strong>Unlisted State / UT:</strong> No verified municipal or state signal
                  portal is bundled for this selection. Confirm your local Traffic Police and ULB
                  portals directly rather than filing under another city.
                </div>
              </div>
            )}

            <JunctionDiagram
              draft={caseForm}
              hasConflictingDirections={evaluation.hasConflictingDirections}
            />

            <fieldset className="tsj-fieldset">
              <legend>Junction arms &amp; pedestrian crossing states (schematic observation)</legend>
              <div className="tsj-arms-grid">
                {JUNCTION_ARMS.map((arm) => {
                  const id = `tsj-arm-${arm.key}`;
                  return (
                    <div key={arm.key}>
                      <label htmlFor={id}>{arm.label}</label>
                      <select
                        id={id}
                        value={caseForm[arm.key]}
                        onChange={(e) => updateForm({ [arm.key]: e.target.value })}
                      >
                        {SIGNAL_ARM_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="tsj-fieldset">
              <legend>Sidewalk observation &amp; pedestrian crossing safety checks</legend>
              <div className="tsj-checks-grid">
                {CROSSING_SAFETY_CHECKS.map((chk) => {
                  const chkId = `tsj-safe-${chk.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <label key={chk} htmlFor={chkId} className="tsj-check-label">
                      <input
                        id={chkId}
                        type="checkbox"
                        checked={caseForm.safetyChecks.includes(chk)}
                        onChange={() => toggleFormArray('safetyChecks', chk)}
                      />
                      <span>{chk}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="tsj-grid-4">
              <div>
                <label htmlFor="tsj-progress">Repair status progression</label>
                <select
                  id="tsj-progress"
                  value={caseForm.progress}
                  onChange={(e) => updateForm({ progress: e.target.value })}
                >
                  {REPAIR_PROGRESS_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-observed-date">Observation date</label>
                <input
                  id="tsj-observed-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.observationDate}
                  onChange={(e) => updateForm({ observationDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="tsj-reported-date">Reported / submission date</label>
                <input
                  id="tsj-reported-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.reportedDate}
                  onChange={(e) => updateForm({ reportedDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="tsj-rechecked-date">Revisit / repair check date</label>
                <input
                  id="tsj-rechecked-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.recheckedDate}
                  onChange={(e) => updateForm({ recheckedDate: e.target.value })}
                />
              </div>
            </div>

            <fieldset className="tsj-fieldset">
              <legend>Evidence &amp; follow-up items gathered locally</legend>
              <div className="tsj-checks-grid">
                {EVIDENCE_CHECKLIST_TAGS.map((tag) => {
                  const tagId = `tsj-evtag-${tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <label key={tag} htmlFor={tagId} className="tsj-check-label">
                      <input
                        id={tagId}
                        type="checkbox"
                        checked={caseForm.evidenceTags.includes(tag)}
                        onChange={() => toggleFormArray('evidenceTags', tag)}
                      />
                      <span>{tag}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="tsj-grid-2">
              <div>
                <label htmlFor="tsj-corridor-note">
                  Public intersection / landmark (no names or plate numbers)
                </label>
                <input
                  id="tsj-corridor-note"
                  type="text"
                  maxLength={140}
                  value={caseForm.corridorNote}
                  onChange={(e) => updateForm({ corridorNote: e.target.value })}
                  placeholder="e.g. Station Road × Hospital Gate junction"
                />
              </div>
              <div>
                <label htmlFor="tsj-user-notes">
                  Editable observation note (neutral signal &amp; crossing facts only)
                </label>
                <textarea
                  id="tsj-user-notes"
                  rows={2}
                  maxLength={600}
                  value={caseForm.userNotes}
                  onChange={(e) => updateForm({ userNotes: e.target.value })}
                  placeholder="Describe blank lamps, simultaneous greens, or broken pedestrian push-button without naming drivers or plates."
                />
              </div>
            </div>

            {!evaluation.valid ? (
              <div role="alert" className="tsj-banner tsj-banner-danger">
                <strong>Check entered fields:</strong> {evaluation.validationErrors.join(' ')}
              </div>
            ) : (
              <div
                className={`tsj-banner ${
                  evaluation.hasConflictingDirections ||
                  evaluation.escalationBoundary === 'immediate_112_candidate'
                    ? 'tsj-banner-danger'
                    : 'tsj-banner-info'
                }`}
                role="status"
                aria-live="polite"
              >
                <div>
                  <strong>
                    Junction coordination cues (unverified resident observation — not official
                    telemetry):
                  </strong>
                  <ul className="tsj-bullet-list">
                    {evaluation.findings.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          <section className="tsj-card" aria-labelledby="tsj-authority-map-title">
            <h2 id="tsj-authority-map-title">
              <Landmark size={18} aria-hidden="true" /> 5-tier jurisdiction &amp; escalation
              boundary map
            </h2>
            <p className="tsj-muted">
              Central, State, District, Municipal, and Institutional responsibilities stay strictly
              separated. Missing local directories are flagged explicitly rather than guessed.
            </p>
            <div className="tsj-tier-grid">
              {authorityMap.tiers.map((tier) => (
                <article
                  key={tier.level}
                  className={`tsj-mini-card${tier.appliesNow ? ' tsj-tier-active' : ''}`}
                >
                  <div className="tsj-row-between">
                    <span className="tsj-badge-tier">{tier.level.toUpperCase()}</span>
                    <span className={`tsj-badge-status tsj-status-${tier.availability}`}>
                      {tier.availability.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3>{tier.title}</h3>
                  <p>{tier.responsibility}</p>
                  <p className="tsj-muted">{tier.note}</p>
                  {tier.linkedRecord?.source?.url &&
                    tier.linkedRecord?.freshness?.canPresentAsCurrentVerified && (
                      <a
                        href={safeHttpUrl(tier.linkedRecord.source.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tsj-ext-link"
                      >
                        Open {tier.linkedRecord.source.issuingAuthority} (leaves Civic Help Setu){' '}
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Official Sources, Configurable Freshness & Appeals */}
      {activeTab === 'sources' && (
        <div
          id="tsj-panel-sources"
          role="tabpanel"
          aria-labelledby="tsj-tab-sources"
          className="tsj-stack"
        >
          <section className="tsj-card tsj-stack" aria-labelledby="tsj-sources-heading">
            <div className="tsj-row-between">
              <div>
                <h2 id="tsj-sources-heading">Authoritative public sources &amp; freshness policy</h2>
                <p className="tsj-muted">
                  Official requirements, explanatory tips, community observation boundaries,
                  maintainer notes, and scope limits stay separated. Stale records cannot appear as
                  current verified facts.
                </p>
              </div>
              <div className="tsj-btn-row">
                <button
                  type="button"
                  className="tsj-btn tsj-btn-ghost"
                  onClick={() => setShowFreshnessConfig((v) => !v)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" /> Freshness policy (days)
                </button>
                <button
                  type="button"
                  className="tsj-btn tsj-btn-secondary"
                  onClick={refreshCatalog}
                >
                  <RefreshCw size={15} aria-hidden="true" /> Retry live sync
                </button>
              </div>
            </div>

            {showFreshnessConfig && (
              <div className="tsj-subcard tsj-stack" aria-label="Configurable freshness thresholds">
                <div className="tsj-row-between">
                  <h3>Configurable volatility review intervals (days)</h3>
                  <button
                    type="button"
                    className="tsj-btn tsj-btn-ghost"
                    onClick={() => setFreshnessIntervals({ ...FRESHNESS_MAX_AGE_DAYS })}
                  >
                    Reset interval defaults
                  </button>
                </div>
                <div className="tsj-grid-2">
                  {FRESHNESS_TIERS.map((tierKey) => {
                    const inputId = `tsj-fresh-tier-${tierKey}`;
                    return (
                      <div key={tierKey}>
                        <label htmlFor={inputId}>{FRESHNESS_TIER_LABELS[tierKey]}</label>
                        <input
                          id={inputId}
                          type="number"
                          min={1}
                          max={365}
                          value={freshnessIntervals[tierKey] ?? FRESHNESS_MAX_AGE_DAYS[tierKey]}
                          onChange={(e) => {
                            const val = Math.max(1, Math.min(365, Number(e.target.value) || 1));
                            setFreshnessIntervals((prev) => ({ ...prev, [tierKey]: val }));
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {catalogNotice && (
              <div
                role={['server_error', 'network_error'].includes(catalogLoadState) ? 'alert' : 'status'}
                aria-live="polite"
                className={`tsj-banner ${
                  ['server_error', 'network_error'].includes(catalogLoadState)
                    ? 'tsj-banner-warning'
                    : 'tsj-banner-info'
                }`}
              >
                {catalogNotice}
              </div>
            )}

            <div className="tsj-filter-grid">
              <div>
                <label htmlFor="tsj-search-q">Search phrase, authority, location, or ID</label>
                <input
                  id="tsj-search-q"
                  type="search"
                  maxLength={100}
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="e.g. blackout, 112, 1913, conflicting, TSJ-IN-ERSS-001"
                />
              </div>
              <div>
                <label htmlFor="tsj-filter-state">State / UT</label>
                <select
                  id="tsj-filter-state"
                  value={filters.state}
                  onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                >
                  <option value="">All bundled States &amp; Central</option>
                  {SIGNAL_SAFETY_SUPPORTED_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-filter-tier">Authority tier</label>
                <select
                  id="tsj-filter-tier"
                  value={filters.authorityLevel}
                  onChange={(e) => setFilters((f) => ({ ...f, authorityLevel: e.target.value }))}
                >
                  <option value="">All authority tiers</option>
                  {AUTHORITY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {AUTHORITY_LEVEL_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-filter-cat">Category</label>
                <select
                  id="tsj-filter-cat"
                  value={filters.category}
                  onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="">All categories</option>
                  {RECORD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {RECORD_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-filter-status">Verification status</label>
                <select
                  id="tsj-filter-status"
                  value={filters.verificationStatus}
                  onChange={(e) => setFilters((f) => ({ ...f, verificationStatus: e.target.value }))}
                >
                  <option value="">All statuses</option>
                  {VERIFICATION_STATUSES.filter((s) => s !== 'retired').map((st) => (
                    <option key={st} value={st}>
                      {VERIFICATION_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tsj-filter-fresh">Freshness policy filter</label>
                <select
                  id="tsj-filter-fresh"
                  value={filters.freshnessState}
                  onChange={(e) => setFilters((f) => ({ ...f, freshnessState: e.target.value }))}
                >
                  <option value="">All records</option>
                  <option value="fresh_only">Fresh within review window</option>
                  <option value="stale_only">Stale / expired review window</option>
                  <option value="review_queue">Flagged / unverified</option>
                </select>
              </div>
              <div>
                <label htmlFor="tsj-filter-id">Record ID filter</label>
                <input
                  id="tsj-filter-id"
                  type="text"
                  maxLength={30}
                  value={filters.recordId}
                  onChange={(e) => setFilters((f) => ({ ...f, recordId: e.target.value }))}
                  placeholder="e.g. TSJ-TN-GCC"
                />
              </div>
              <div>
                <label htmlFor="tsj-filter-sort">Result ordering</label>
                <select
                  id="tsj-filter-sort"
                  value={filters.sortBy}
                  onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {SORT_OPTION_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="tsj-row-between">
              <p role="status" aria-live="polite" className="tsj-muted">
                Showing {searchResult.totalCount} source record(s). {searchResult.rankingExplanation}
              </p>
              <button
                type="button"
                className="tsj-btn tsj-btn-ghost"
                onClick={() => {
                  setFilters(INITIAL_FILTERS);
                  setAnnouncement('Catalog filters reset; your junction draft remains preserved.');
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />{' '}
                {t('trafficSignalSafety.resetFilters', 'Reset filters')}
              </button>
            </div>

            {searchResult.items.length === 0 ? (
              <div className="tsj-banner tsj-banner-warning" role="status">
                No official sources matched these combined filters. Click{' '}
                <strong>Reset filters</strong> above or broaden your search phrase without losing
                your junction observation draft.
              </div>
            ) : (
              <div className="tsj-source-list">
                {searchResult.items.map((rec) => {
                  const isStale = Boolean(rec.freshness?.isStale);
                  const canVerify = Boolean(rec.freshness?.canPresentAsCurrentVerified);
                  const safeUrl = safeHttpUrl(rec.source?.url);

                  return (
                    <article key={rec.id} className="tsj-source-card">
                      <div className="tsj-row-between">
                        <div className="tsj-badge-row">
                          <span className="tsj-badge-tier">{rec.authorityLevel.toUpperCase()}</span>
                          <span className="tsj-code-pill">{rec.id}</span>
                          <span
                            className={`tsj-badge-status ${
                              isStale
                                ? 'tsj-status-stale'
                                : `tsj-status-${rec.verificationStatus}`
                            }`}
                          >
                            {isStale
                              ? `STALE · ${rec.freshness.label}`
                              : VERIFICATION_STATUS_LABELS[rec.verificationStatus]}
                          </span>
                        </div>
                        <span className="tsj-muted">v{rec.recordVersion}</span>
                      </div>

                      <h3>{rec.title}</h3>
                      <p className="tsj-cite">
                        <strong>Issuing authority:</strong> {rec.source?.issuingAuthority} ·{' '}
                        <strong>Jurisdiction:</strong> {rec.source?.jurisdiction} ·{' '}
                        <strong>Published:</strong>{' '}
                        {rec.source?.publicationDate || 'Publication date unavailable'} ·{' '}
                        <strong>Last verified:</strong> {rec.source?.lastVerifiedDate}
                      </p>

                      {isStale && (
                        <div className="tsj-banner tsj-banner-danger" role="note">
                          <AlertTriangle size={15} aria-hidden="true" />{' '}
                          <div>
                            <strong>Stale record warning:</strong> This record has exceeded its
                            freshness window ({rec.freshness?.maxAgeDays} days) and is blocked from
                            being presented as a current verified fact. Confirm directly with the
                            issuing authority.
                          </div>
                        </div>
                      )}

                      <p>
                        <strong>Official requirement / scope:</strong> {rec.officialRequirement}
                      </p>
                      <p className="tsj-muted">
                        <strong>Explanatory coordination tip (non-statutory):</strong>{' '}
                        {rec.explanatoryTip}
                      </p>
                      <p className="tsj-muted">
                        <strong>Community observation boundary:</strong>{' '}
                        {rec.communityObservationBoundary}
                      </p>
                      <p className="tsj-muted">
                        <strong>Maintainer note:</strong> {rec.maintainerNote}
                      </p>
                      <p className="tsj-muted">
                        <strong>Scope limitation:</strong> {rec.limitationNotice}
                      </p>

                      <div className="tsj-row-between">
                        {safeUrl && canVerify ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="tsj-ext-link"
                          >
                            Open {rec.source?.title} (leaves Civic Help Setu){' '}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : safeUrl ? (
                          <span className="tsj-muted">
                            Reference link (confirm current status on authority portal):{' '}
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              {rec.source?.title} (leaves Civic Help Setu)
                            </a>
                          </span>
                        ) : (
                          <span className="tsj-muted">
                            Official URL unavailable locally — confirm on your State or Traffic
                            Police portal.
                          </span>
                        )}

                        <button
                          type="button"
                          className="tsj-btn tsj-btn-ghost"
                          onClick={() => {
                            setSubmissionKind('source_correction');
                            setAppealTarget('source_record');
                            setCorrectionRecordId(rec.id);
                            setAnnouncement(`Selected ${rec.id} for source correction feedback.`);
                          }}
                        >
                          <Flag size={14} aria-hidden="true" /> Flag issue
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="tsj-card tsj-stack" aria-labelledby="tsj-appeal-heading">
            <h2 id="tsj-appeal-heading">
              <Flag size={18} aria-hidden="true" /> Request source correction or appeal
              classification
            </h2>
            <p className="tsj-muted">
              Report broken links, wrong jurisdiction mappings, stale entries, or appeal an
              automated custodian/safety-boundary cue. Do not include personal details, Aadhaar, or
              vehicle registration numbers.
            </p>

            <form onSubmit={handleCorrectionSubmit} className="tsj-stack">
              <div className="tsj-grid-2">
                <div>
                  <label htmlFor="tsj-corr-kind">Request type</label>
                  <select
                    id="tsj-corr-kind"
                    value={submissionKind}
                    onChange={(e) => setSubmissionKind(e.target.value)}
                  >
                    {SUBMISSION_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {SUBMISSION_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="tsj-corr-target">Target scope</label>
                  <select
                    id="tsj-corr-target"
                    value={appealTarget}
                    onChange={(e) => setAppealTarget(e.target.value)}
                  >
                    {APPEAL_TARGETS.map((tgt) => (
                      <option key={tgt} value={tgt}>
                        {APPEAL_TARGET_LABELS[tgt]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="tsj-grid-2">
                {submissionKind === 'source_correction' && (
                  <div>
                    <label htmlFor="tsj-corr-rec">Catalog record ID</label>
                    <select
                      id="tsj-corr-rec"
                      value={correctionRecordId}
                      onChange={(e) => setCorrectionRecordId(e.target.value)}
                    >
                      {SIGNAL_SAFETY_SOURCE_CATALOG.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.id} — {rec.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="tsj-corr-reason-select">Structured reason</label>
                  <select
                    id="tsj-corr-reason-select"
                    value={correctionReason}
                    onChange={(e) => setCorrectionReason(e.target.value)}
                  >
                    {CORRECTION_REASONS.map((rsn) => (
                      <option key={rsn} value={rsn}>
                        {CORRECTION_REASON_LABELS[rsn]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="tsj-corr-note">Non-personal explanation (required)</label>
                <textarea
                  id="tsj-corr-note"
                  rows={3}
                  required
                  minLength={8}
                  maxLength={500}
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="Explain what source field, road custodian tier, or safety cue appears inaccurate."
                />
              </div>

              <div>
                <label htmlFor="tsj-corr-url">Suggested HTTPS official URL (optional)</label>
                <input
                  id="tsj-corr-url"
                  type="url"
                  value={correctionUrl}
                  onChange={(e) => setCorrectionUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <button
                type="submit"
                className="tsj-btn tsj-btn-primary"
                disabled={correctionSubmitting}
              >
                {correctionSubmitting ? 'Sending request…' : 'Send to maintainer queue'}
              </button>
            </form>

            {correctionStatus && (
              <p
                role={correctionStatus.ok ? 'status' : 'alert'}
                aria-live="polite"
                className={`tsj-banner ${
                  correctionStatus.ok ? 'tsj-banner-success' : 'tsj-banner-danger'
                }`}
              >
                {correctionStatus.text}
              </p>
            )}
          </section>

          <JunctionSafetyReviewQueue onCatalogUpdated={refreshCatalog} />
        </div>
      )}

      {/* TAB 3: Private Evidence & Checklist */}
      {activeTab === 'evidence' && (
        <div
          id="tsj-panel-evidence"
          role="tabpanel"
          aria-labelledby="tsj-tab-evidence"
          className="tsj-stack"
        >
          <JunctionSafetyChecklist
            caseForm={caseForm}
            checkedIds={checkedIds}
            onToggleCheck={(id) => {
              setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
              setReviewConfirmed(false);
            }}
            evidenceItems={evidenceItems}
            evidenceError={evidenceError}
            onSelectEvidenceFile={handleSelectEvidenceFile}
            onRemoveEvidenceItem={handleRemoveEvidenceItem}
            onSaveDraft={handleSaveDraft}
            onDownloadJson={() => {
              const verifiedRefs = catalogRecords
                .filter((r) => r.freshness?.canPresentAsCurrentVerified)
                .map((r) => `${r.id}: ${r.source.title} (${r.source.url})`);
              const json = buildJsonChecklistExport({
                caseForm,
                checkedIds,
                evidenceItems,
                references: verifiedRefs,
              });
              triggerSafeDownload(
                json,
                'traffic-signal-safety-checklist.json',
                'application/json;charset=utf-8'
              );
              setAnnouncement('Downloaded private JSON checklist backup.');
            }}
            onImportJson={handleImportJson}
            onClearDraft={handleClearDraft}
            statusNotice={announcement}
            lowBandwidth={lowBandwidth}
          />
        </div>
      )}

      {/* TAB 4: Editable Summary & Export */}
      {activeTab === 'summary' && (
        <div
          id="tsj-panel-summary"
          role="tabpanel"
          aria-labelledby="tsj-tab-summary"
          className="tsj-stack"
        >
          <section className="tsj-card tsj-stack" aria-labelledby="tsj-summary-heading">
            <h2 id="tsj-summary-heading">Review &amp; edit summary before copying or exporting</h2>
            <p className="tsj-muted">
              Generated summaries include your incident category, time-bounded observation dates and
              window, junction arm states, repair status, escalation boundary, evidence metadata
              inventory, and current verified official sources. Edit freely and confirm review
              before copying, downloading, or printing.
            </p>

            {!evaluation.valid && (
              <div role="alert" className="tsj-banner tsj-banner-danger">
                Fix the validation issues in Tab 1 first: {evaluation.validationErrors.join(' ')}
              </div>
            )}
            {summaryPiiCheck.hasSensitive && (
              <div role="alert" className="tsj-banner tsj-banner-danger">
                Remove personal or vehicle identifiers (
                {summaryPiiCheck.hits.map((h) => h.label).join(', ')}) from your edited summary
                before copying or downloading.
              </div>
            )}

            <div className="tsj-stack">
              <label htmlFor="tsj-editable-summary">Editable observation summary</label>
              <textarea
                id="tsj-editable-summary"
                rows={16}
                value={activeSummaryText}
                onChange={(e) => {
                  setSummaryDraft(e.target.value);
                  setSummaryEdited(true);
                  setReviewConfirmed(false);
                }}
                onCopy={(e) => {
                  if (!summaryAllowed) {
                    e.preventDefault();
                    setAnnouncement('Confirm the review checkbox before copying this summary.');
                  }
                }}
              />
              {summaryEdited && (
                <button
                  type="button"
                  className="tsj-btn tsj-btn-ghost"
                  onClick={() => {
                    setSummaryEdited(false);
                    setSummaryDraft('');
                    setReviewConfirmed(false);
                    setAnnouncement('Restored automatically generated summary.');
                  }}
                >
                  <RotateCcw size={14} aria-hidden="true" /> Reset summary text to current form
                </button>
              )}
            </div>

            <div className="tsj-confirm-box">
              <label htmlFor="tsj-review-confirm" className="tsj-check-label">
                <input
                  id="tsj-review-confirm"
                  type="checkbox"
                  checked={reviewConfirmed}
                  disabled={!evaluation.valid || summaryPiiCheck.hasSensitive}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                />
                <span>
                  <CheckCircle2 size={15} aria-hidden="true" /> I reviewed this summary, verified
                  the source citations, and removed any personal or vehicle identifying information.
                </span>
              </label>
            </div>

            <div className="tsj-btn-row tsj-no-print">
              <button
                type="button"
                className="tsj-btn tsj-btn-primary"
                disabled={!summaryAllowed}
                onClick={handleCopySummary}
              >
                <Copy size={15} aria-hidden="true" /> Copy reviewed summary
              </button>
              <button
                type="button"
                className="tsj-btn tsj-btn-secondary"
                disabled={!summaryAllowed}
                onClick={() => {
                  triggerSafeDownload(
                    activeSummaryText,
                    'traffic-signal-safety-summary.txt',
                    'text/plain;charset=utf-8'
                  );
                  setAnnouncement('Downloaded reviewed junction safety summary (.txt).');
                }}
              >
                <Download size={15} aria-hidden="true" /> Download summary (.txt)
              </button>
              <button
                type="button"
                className="tsj-btn tsj-btn-ghost"
                disabled={!summaryAllowed}
                onClick={() => window.print()}
              >
                <Printer size={15} aria-hidden="true" /> Print summary
              </button>
            </div>

            <div className="tsj-banner tsj-banner-caution" role="note">
              <ShieldAlert size={16} aria-hidden="true" />{' '}
              <div>
                <strong>Official submission happens outside Civic Help Setu:</strong> Open the
                responsible Traffic Police, Municipal, PWD, NHAI, or 112 channel in Tab 2 to submit
                directly and keep your reference number privately.
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
