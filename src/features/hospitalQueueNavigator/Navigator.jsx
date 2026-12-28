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
  Hospital,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { getServiceFallbackStatus } from '../../utils/translationCoverage';
import {
  ACCESSIBILITY_CHECKS,
  ACCESSIBILITY_NEED_LABELS,
  ACCESSIBILITY_NEED_OPTIONS,
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  APPOINTMENT_CHANNEL_LABELS,
  APPOINTMENT_CHANNEL_OPTIONS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CHECKPOINT_STATUSES,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  DEFAULT_CHECKLIST_ITEMS,
  DEPARTMENT_SCOPE_LABELS,
  DEPARTMENT_SCOPE_OPTIONS,
  EVIDENCE_CHECKLIST_TAGS,
  FACILITY_CUSTODIAN_LABELS,
  FACILITY_CUSTODIAN_OPTIONS,
  OPD_CHECKPOINTS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  QUEUE_ISSUE_CATEGORIES,
  QUEUE_ISSUE_LABELS,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  USER_JOURNEY_STEPS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
  WORK_PROGRESS_STAGES,
} from '../../constants/hospitalQueueNavigator';
import {
  HOSPITAL_QUEUE_SOURCE_CATALOG,
  HOSPITAL_QUEUE_SUPPORTED_STATES,
} from '../../data/hospitalQueueNavigatorCatalog';
import {
  evaluateHospitalAccessPlan,
  generateHospitalAccessSummary,
  getHospitalQueueCatalog,
  mapHospitalAccessToAuthorities,
  scanForSensitiveInput,
  searchHospitalQueueRecords,
} from '../../services/hospitalQueueNavigatorEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  revokeEvidencePreviewUrls,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
} from '../../services/hospitalQueueNavigatorEvidenceService';
import {
  fetchHospitalQueueCatalog,
  submitHospitalQueueCorrection,
} from '../../services/hospitalQueueNavigatorClient';
import { safeHttpUrl } from '../../utils/safeContent';
import Checklist from './Checklist';
import HospitalSourceReviewQueue from './HospitalSourceReviewQueue';
import './navigator.css';

const TABS = [
  {
    id: 'navigator',
    key: 'hospitalQueueNavigator.tabs.navigator',
    fallback: '1. Queue, Appointments & Authority Map',
  },
  {
    id: 'sources',
    key: 'hospitalQueueNavigator.tabs.sources',
    fallback: '2. Official Sources & Appeals',
  },
  {
    id: 'evidence',
    key: 'hospitalQueueNavigator.tabs.evidence',
    fallback: '3. Private Evidence & Checklist',
  },
  {
    id: 'summary',
    key: 'hospitalQueueNavigator.tabs.summary',
    fallback: '4. Editable Summary & Export',
  },
];

const STATE_OPTIONS = [...HOSPITAL_QUEUE_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

const INITIAL_FORM = {
  state: 'Maharashtra',
  facilityCustodian: 'district_hospital',
  appointmentChannel: 'online_ors_portal',
  departmentScope: 'general_medicine_opd',
  issueCategory: 'not_selected',
  accessibilityNeed: 'general_opd_visitor',
  facilityLabel: '',
  channelCheck: 'Unchecked',
  registrationCounter: 'Unchecked',
  queueDisplay: 'Unchecked',
  departmentBoard: 'Unchecked',
  grievanceBoard: 'Unchecked',
  accessibilityChecks: [],
  evidenceTags: [],
  progress: 'Preparing visit',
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

function QueueFlowDiagram({ draft }) {
  const summaryText = OPD_CHECKPOINTS.map(
    (cp) => `${cp.label}: ${draft[cp.key] || 'Unchecked'}`
  ).join('; ');

  return (
    <figure className="hqn-sketch-box">
      <svg
        viewBox="0 0 640 120"
        role="img"
        aria-label={`Schematic OPD visit & queue transparency checkpoints. ${summaryText}`}
      >
        {OPD_CHECKPOINTS.map((cp, idx) => {
          const x = 16 + idx * 124;
          const val = draft[cp.key] || 'Unchecked';
          const isOk = val === 'Published & observed';
          const isGap = ['Unclear / unposted', 'Counter closed / paused', 'Token quota exhausted'].includes(val);
          const stroke = isOk ? '#047857' : isGap ? '#b91c1c' : '#475569';
          const fill = isOk ? '#ecfdf5' : isGap ? '#fef2f2' : '#ffffff';
          const symbol = isOk ? '✓' : isGap ? '!' : val === 'Not applicable' ? '—' : '?';

          return (
            <g key={cp.key}>
              {idx < OPD_CHECKPOINTS.length - 1 && (
                <line
                  x1={x + 106}
                  y1={56}
                  x2={x + 124}
                  y2={56}
                  stroke="#64748b"
                  strokeWidth="3"
                />
              )}
              <rect
                x={x}
                y={16}
                width={106}
                height={80}
                rx={10}
                fill={fill}
                stroke={stroke}
                strokeWidth="2.5"
              />
              <text x={x + 53} y={40} textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f172a">
                Step {idx + 1}
              </text>
              <text x={x + 53} y={66} textAnchor="middle" fontSize="20" fontWeight="800" fill={stroke}>
                {symbol}
              </text>
              <text x={x + 53} y={86} textAnchor="middle" fontSize="10" fill="#334155">
                {cp.group.toUpperCase()}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>
        Schematic visit checkpoint guide (not live hospital telemetry) · ? unchecked · ✓ notice
        observed · ! transparency or counter gap · — not applicable
      </figcaption>
    </figure>
  );
}

export default function Navigator(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <NavigatorWorkspace key={userId || 'guest'} userId={userId} {...props} />;
}

function NavigatorWorkspace({
  userId,
  initialTab = 'navigator',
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

  const [catalogRecords, setCatalogRecords] = useState(() =>
    initialRecords || getHospitalQueueCatalog({ records: HOSPITAL_QUEUE_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(
    skipLiveFetch ? 'partial_offline' : !isOnline ? 'partial_offline' : 'loading'
  );
  const [catalogNotice, setCatalogNotice] = useState(() =>
    !isOnline
      ? 'Offline mode: showing bundled authoritative hospital access sources. Live review updates are unavailable.'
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
    initialDraft ? 'Loaded saved private visit draft for your current session.' : ''
  );

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [submissionKind, setSubmissionKind] = useState('source_correction');
  const [appealTarget, setAppealTarget] = useState('authority_mapping');
  const [correctionRecordId, setCorrectionRecordId] = useState('HQN-IN-ORSP-001');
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
      setCatalogRecords(data.items);
      setCatalogLoadState(data.liveReviewStatus === 'connected' ? 'live' : 'partial_offline');
      setCatalogNotice(
        data.liveReviewStatus === 'connected'
          ? `Loaded ${data.items.length} authoritative source records with live maintainer review status.`
          : 'Partial data: bundled official sources loaded while live review store is unavailable. Confirm counter schedules directly with the hospital.'
      );
    } else {
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Partial data returned; displaying bundled official references. Confirm current timings directly with the hospital.'
      );
    }
  }, []);

  const handleCatalogError = useCallback((err) => {
    setCatalogRecords(getHospitalQueueCatalog({ records: HOSPITAL_QUEUE_SOURCE_CATALOG }));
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
      setCatalogRecords(getHospitalQueueCatalog({ records: HOSPITAL_QUEUE_SOURCE_CATALOG }));
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Offline mode: showing bundled authoritative hospital access sources. Live review updates are unavailable.'
      );
      return;
    }
    setCatalogLoadState('loading');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await fetchHospitalQueueCatalog({ signal: controller.signal });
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
    fetchHospitalQueueCatalog({ signal: controller.signal })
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
  const authorityMap = useMemo(
    () => mapHospitalAccessToAuthorities(caseForm, catalogRecords),
    [caseForm, catalogRecords]
  );
  const evaluation = useMemo(() => evaluateHospitalAccessPlan(caseForm), [caseForm]);
  const searchResult = useMemo(
    () => searchHospitalQueueRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const generatedSummary = useMemo(
    () =>
      generateHospitalAccessSummary({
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
    setAnnouncement(
      `Added local evidence item "${result.item.fileName}". Raw bytes remain in your browser.`
    );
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
    setAnnouncement('Cleared your local visit draft and evidence inventory.');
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
      setAnnouncement('Reviewed hospital access observation summary copied to clipboard.');
    } catch {
      setAnnouncement('Clipboard copy unavailable; use Download summary (.txt) instead.');
    }
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    setCorrectionSubmitting(true);
    setCorrectionStatus(null);
    try {
      const res = await submitHospitalQueueCorrection({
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
    <main className="hqn-root" aria-labelledby="hqn-page-title">
      <div className="hqn-top-nav">
        <div className="hqn-nav-links">
          <Link to="/services" className="hqn-back-link">
            ← {t('hospitalQueueNavigator.backServices', 'All Services')}
          </Link>
          <Link to="/learn/public-hospital-department-opd-schedule-directory" className="hqn-back-link">
            {t('hospitalQueueNavigator.opdGuideLink', 'OPD Schedule Checklist')}
          </Link>
          <Link to="/hospital-grievance-escalation" className="hqn-back-link">
            {t('hospitalQueueNavigator.grievanceGuideLink', 'Hospital Grievance Guide')}
          </Link>
          <Link to="/patient-rights-workflow" className="hqn-back-link">
            {t('hospitalQueueNavigator.patientRightsLink', 'Patient Rights & Records')}
          </Link>
        </div>
        <div className="hqn-mode-controls">
          <label htmlFor="hqn-plain-toggle" className="hqn-toggle-pill">
            <input
              id="hqn-plain-toggle"
              type="checkbox"
              checked={plainMode}
              onChange={(e) => setPlainMode(e.target.checked)}
            />
            <span>Plain language</span>
          </label>
          <label htmlFor="hqn-lowbw-toggle" className="hqn-toggle-pill">
            <input
              id="hqn-lowbw-toggle"
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>Low-bandwidth mode</span>
          </label>
        </div>
      </div>

      <header className="hqn-hero">
        <p className="hqn-eyebrow">
          <Hospital size={15} aria-hidden="true" />{' '}
          {t('hospitalQueueNavigator.eyebrow', 'Public Hospital OPD & Appointment Access')}
        </p>
        <span className="hqn-badge">
          {t('hospitalQueueNavigator.badge', 'No account required · Zero patient PII')}
        </span>
        <h1 id="hqn-page-title">
          {t(
            'hospitalQueueNavigator.title',
            'Government Hospital Queue Transparency & Appointment Access Navigator'
          )}
        </h1>
        <p className="hqn-subtitle">
          {plainMode
            ? t(
                'hospitalQueueNavigator.subtitlePlain',
                'Check how hospital appointments, morning tokens, department days, wheelchair desks, and complaints work across India without sharing patient names, Aadhaar, ABHA numbers, or medical records.'
              )
            : t(
                'hospitalQueueNavigator.subtitle',
                'Explore official OPD appointment channels, token processes, department schedule scope, accessibility accommodations, and separated Central, State, District, Municipal, and Institutional complaint routes while avoiding exposure of patient information.'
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
          <span>Official legal and hospital procedural wording stays in English without silent machine translation.</span>
        </aside>
      )}

      <div className="hqn-banner hqn-banner-danger" role="note">
        <AlertTriangle size={16} aria-hidden="true" />{' '}
        <div>
          <strong>Medical Emergency Boundary:</strong>{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.emergencyBoundary}
        </div>
      </div>

      <div className="hqn-banner hqn-banner-caution" role="note">
        <ShieldAlert size={16} aria-hidden="true" />{' '}
        <div>
          <strong>Non-Submission &amp; Privacy Notice:</strong>{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.privacyMinimization}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.translationBoundary}
        </div>
      </div>

      <ol className="hqn-journey-strip" aria-label="4-step hospital access journey">
        {USER_JOURNEY_STEPS.map((item) => (
          <li key={item.step} className="hqn-journey-step">
            <span className="hqn-step-num">Step {item.step}</span>
            <strong>{item.title}</strong>
            <span>{item.description}</span>
          </li>
        ))}
      </ol>

      <div className="hqn-sr-live" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="hqn-tablist" role="tablist" aria-label="Hospital queue navigator sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`hqn-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`hqn-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`hqn-tab-btn${isSelected ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Queue, Appointments & 5-Tier Authority Map */}
      {activeTab === 'navigator' && (
        <div
          id="hqn-panel-navigator"
          role="tabpanel"
          aria-labelledby="hqn-tab-navigator"
          className="hqn-stack"
        >
          <section className="hqn-card hqn-stack" aria-labelledby="hqn-access-heading">
            <h2 id="hqn-access-heading">
              <ClipboardCheck size={18} aria-hidden="true" /> Prepare hospital visit, token checks
              &amp; accessibility plan
            </h2>
            <p className="hqn-muted">
              {PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation} Keep patient names, diagnoses,
              Aadhaar, ABHA IDs, and OPD slip numbers out of this worksheet.
            </p>

            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-state">State / UT</label>
                <select
                  id="hqn-state"
                  value={caseForm.state}
                  onChange={(e) => updateForm({ state: e.target.value })}
                >
                  {STATE_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-custodian">Hospital governing category</label>
                <select
                  id="hqn-custodian"
                  value={caseForm.facilityCustodian}
                  onChange={(e) => updateForm({ facilityCustodian: e.target.value })}
                >
                  {FACILITY_CUSTODIAN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {FACILITY_CUSTODIAN_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-channel">Appointment / registration channel</label>
                <select
                  id="hqn-channel"
                  value={caseForm.appointmentChannel}
                  onChange={(e) => updateForm({ appointmentChannel: e.target.value })}
                >
                  {APPOINTMENT_CHANNEL_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {APPOINTMENT_CHANNEL_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-department">Department / counter scope</label>
                <select
                  id="hqn-department"
                  value={caseForm.departmentScope}
                  onChange={(e) => updateForm({ departmentScope: e.target.value })}
                >
                  {DEPARTMENT_SCOPE_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {DEPARTMENT_SCOPE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-issue-cat">Queue or appointment access concern</label>
                <select
                  id="hqn-issue-cat"
                  value={caseForm.issueCategory}
                  onChange={(e) => updateForm({ issueCategory: e.target.value })}
                >
                  {QUEUE_ISSUE_CATEGORIES.map((opt) => (
                    <option key={opt} value={opt}>
                      {QUEUE_ISSUE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-access-need">Accessibility / priority focus</label>
                <select
                  id="hqn-access-need"
                  value={caseForm.accessibilityNeed}
                  onChange={(e) => updateForm({ accessibilityNeed: e.target.value })}
                >
                  {ACCESSIBILITY_NEED_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {ACCESSIBILITY_NEED_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!authorityMap.isKnownState && (
              <div className="hqn-banner hqn-banner-warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />{' '}
                <strong>Unlisted State / UT:</strong> No verified state or municipal hospital
                portal is bundled for this selection. Confirm the official State Health Department
                portal or hospital noticeboard directly before travelling or escalating.
              </div>
            )}

            {!lowBandwidth && <QueueFlowDiagram draft={caseForm} />}

            <fieldset className="hqn-fieldset">
              <legend>OPD queue &amp; schedule transparency checkpoints</legend>
              <div className="hqn-links-grid">
                {OPD_CHECKPOINTS.map((cp) => {
                  const id = `hqn-cp-${cp.key}`;
                  return (
                    <div key={cp.key}>
                      <label htmlFor={id}>{cp.label}</label>
                      <select
                        id={id}
                        value={caseForm[cp.key]}
                        onChange={(e) => updateForm({ [cp.key]: e.target.value })}
                      >
                        {CHECKPOINT_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="hqn-fieldset">
              <legend>Hospital physical &amp; communication accessibility checks</legend>
              <div className="hqn-checks-grid">
                {ACCESSIBILITY_CHECKS.map((chk) => {
                  const chkId = `hqn-acc-${chk.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <label key={chk} htmlFor={chkId} className="hqn-check-label">
                      <input
                        id={chkId}
                        type="checkbox"
                        checked={caseForm.accessibilityChecks.includes(chk)}
                        onChange={() => toggleFormArray('accessibilityChecks', chk)}
                      />
                      <span>{chk}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="hqn-grid-4">
              <div>
                <label htmlFor="hqn-progress">Follow-up stage</label>
                <select
                  id="hqn-progress"
                  value={caseForm.progress}
                  onChange={(e) => updateForm({ progress: e.target.value })}
                >
                  {WORK_PROGRESS_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {stage}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-observed-date">Observation / visit date</label>
                <input
                  id="hqn-observed-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.observationDate}
                  onChange={(e) => updateForm({ observationDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="hqn-reported-date">Helpdesk / grievance date</label>
                <input
                  id="hqn-reported-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.reportedDate}
                  onChange={(e) => updateForm({ reportedDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="hqn-rechecked-date">Revisit date</label>
                <input
                  id="hqn-rechecked-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.recheckedDate}
                  onChange={(e) => updateForm({ recheckedDate: e.target.value })}
                />
              </div>
            </div>

            <fieldset className="hqn-fieldset">
              <legend>Non-identifying evidence notes collected locally</legend>
              <div className="hqn-checks-grid">
                {EVIDENCE_CHECKLIST_TAGS.map((tag) => {
                  const tagId = `hqn-evtag-${tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <label key={tag} htmlFor={tagId} className="hqn-check-label">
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

            <div className="hqn-grid-2">
              <div>
                <label htmlFor="hqn-facility-label">
                  Public hospital &amp; OPD hall label (no patient names or UHID/MRN)
                </label>
                <input
                  id="hqn-facility-label"
                  type="text"
                  maxLength={140}
                  value={caseForm.facilityLabel}
                  onChange={(e) => updateForm({ facilityLabel: e.target.value })}
                  placeholder="e.g. District Hospital OPD Block A, Ground Floor Registration"
                />
              </div>
              <div>
                <label htmlFor="hqn-user-notes">
                  Neutral administrative observation note (no clinical details)
                </label>
                <textarea
                  id="hqn-user-notes"
                  rows={2}
                  maxLength={600}
                  value={caseForm.userNotes}
                  onChange={(e) => updateForm({ userNotes: e.target.value })}
                  placeholder="Note whether token cutoff board, ramp, or helpdesk info was displayed without naming staff or patients."
                />
              </div>
            </div>

            {!evaluation.valid ? (
              <div role="alert" className="hqn-banner hqn-banner-danger">
                <strong>Check entered fields:</strong> {evaluation.validationErrors.join(' ')}
              </div>
            ) : (
              <div className="hqn-banner hqn-banner-info" role="status" aria-live="polite">
                <div>
                  <strong>
                    Visit readiness &amp; queue clarity cues (visitor observation — not live hospital
                    status):
                  </strong>
                  <ul className="hqn-bullet-list">
                    {evaluation.findings.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                  <p className="hqn-muted">{evaluation.liveAvailabilityDisclaimer}</p>
                </div>
              </div>
            )}
          </section>

          <section className="hqn-card" aria-labelledby="hqn-authority-map-title">
            <h2 id="hqn-authority-map-title">
              <Landmark size={18} aria-hidden="true" /> 5-tier jurisdiction &amp; complaint
              responsibility map
            </h2>
            <p className="hqn-muted">
              Central, State, District, Municipal, and Institutional responsibilities are strictly
              separated. Unverified local contacts are shown as unavailable rather than invented.
            </p>
            <div className="hqn-tier-grid">
              {authorityMap.tiers.map((tier) => (
                <article
                  key={tier.level}
                  className={`hqn-mini-card${tier.appliesNow ? ' hqn-tier-active' : ''}`}
                >
                  <div className="hqn-row-between">
                    <span className="hqn-badge-tier">{tier.level.toUpperCase()}</span>
                    <span className={`hqn-badge-status hqn-status-${tier.availability}`}>
                      {tier.availability.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3>{tier.title}</h3>
                  <p>{tier.responsibility}</p>
                  <p className="hqn-muted">{tier.note}</p>
                  {tier.linkedRecord?.source?.url &&
                    tier.linkedRecord?.freshness?.canPresentAsCurrentVerified && (
                      <a
                        href={safeHttpUrl(tier.linkedRecord.source.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hqn-ext-link"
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

      {/* TAB 2: Official Sources, Freshness Policy & Appeals */}
      {activeTab === 'sources' && (
        <div
          id="hqn-panel-sources"
          role="tabpanel"
          aria-labelledby="hqn-tab-sources"
          className="hqn-stack"
        >
          <section className="hqn-card hqn-stack" aria-labelledby="hqn-sources-heading">
            <div className="hqn-row-between">
              <div>
                <h2 id="hqn-sources-heading">
                  Authoritative public sources &amp; volatility-based freshness policy
                </h2>
                <p className="hqn-muted">
                  Official rules, explanatory tips, observation boundaries, maintainer notes, and
                  limitations are separated. Stale records cannot appear as current verified facts.
                </p>
              </div>
              <button
                type="button"
                className="hqn-btn hqn-btn-secondary"
                onClick={refreshCatalog}
              >
                <RefreshCw size={15} aria-hidden="true" /> Retry live sync
              </button>
            </div>

            {catalogNotice && (
              <div
                role={['server_error', 'network_error'].includes(catalogLoadState) ? 'alert' : 'status'}
                aria-live="polite"
                className={`hqn-banner ${
                  ['server_error', 'network_error'].includes(catalogLoadState)
                    ? 'hqn-banner-warning'
                    : 'hqn-banner-info'
                }`}
              >
                {catalogNotice}
              </div>
            )}

            <div className="hqn-filter-grid">
              <div>
                <label htmlFor="hqn-search-q">Search phrase, authority, location, or ID</label>
                <input
                  id="hqn-search-q"
                  type="search"
                  maxLength={100}
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="e.g. ORS, token, wheelchair, AIIMS, BMC, HQN-IN-ORSP-001"
                />
              </div>
              <div>
                <label htmlFor="hqn-filter-state">State / UT</label>
                <select
                  id="hqn-filter-state"
                  value={filters.state}
                  onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                >
                  <option value="">All bundled States &amp; Central</option>
                  {HOSPITAL_QUEUE_SUPPORTED_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hqn-filter-tier">Authority tier</label>
                <select
                  id="hqn-filter-tier"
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
                <label htmlFor="hqn-filter-cat">Category</label>
                <select
                  id="hqn-filter-cat"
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
                <label htmlFor="hqn-filter-status">Verification status</label>
                <select
                  id="hqn-filter-status"
                  value={filters.verificationStatus}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, verificationStatus: e.target.value }))
                  }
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
                <label htmlFor="hqn-filter-fresh">Freshness policy filter</label>
                <select
                  id="hqn-filter-fresh"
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
                <label htmlFor="hqn-filter-id">Record ID filter</label>
                <input
                  id="hqn-filter-id"
                  type="text"
                  maxLength={30}
                  value={filters.recordId}
                  onChange={(e) => setFilters((f) => ({ ...f, recordId: e.target.value }))}
                  placeholder="e.g. HQN-TN-CMCL"
                />
              </div>
              <div>
                <label htmlFor="hqn-filter-sort">Result ordering</label>
                <select
                  id="hqn-filter-sort"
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

            <div className="hqn-row-between">
              <p role="status" aria-live="polite" className="hqn-muted">
                Showing {searchResult.totalCount} source record(s). {searchResult.rankingExplanation}
              </p>
              <button
                type="button"
                className="hqn-btn hqn-btn-ghost"
                onClick={() => {
                  setFilters(INITIAL_FILTERS);
                  setAnnouncement('Catalog filters reset; your hospital visit plan remains preserved.');
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />{' '}
                {t('hospitalQueueNavigator.resetFilters', 'Reset filters')}
              </button>
            </div>

            {searchResult.items.length === 0 ? (
              <div className="hqn-banner hqn-banner-warning" role="status">
                No official sources matched these combined filters. Click{' '}
                <strong>Reset filters</strong> above or broaden your search phrase without losing
                your current visit plan.
              </div>
            ) : (
              <div className="hqn-source-list">
                {searchResult.items.map((rec) => {
                  const isStale = Boolean(rec.freshness?.isStale);
                  const canVerify = Boolean(rec.freshness?.canPresentAsCurrentVerified);
                  const safeUrl = safeHttpUrl(rec.source?.url);

                  return (
                    <article key={rec.id} className="hqn-source-card">
                      <div className="hqn-row-between">
                        <div className="hqn-badge-row">
                          <span className="hqn-badge-tier">{rec.authorityLevel.toUpperCase()}</span>
                          <span className="hqn-code-pill">{rec.id}</span>
                          <span
                            className={`hqn-badge-status ${
                              isStale ? 'hqn-status-stale' : `hqn-status-${rec.verificationStatus}`
                            }`}
                          >
                            {isStale
                              ? `STALE · ${rec.freshness.label}`
                              : VERIFICATION_STATUS_LABELS[rec.verificationStatus]}
                          </span>
                        </div>
                        <span className="hqn-muted">v{rec.recordVersion}</span>
                      </div>

                      <h3>{rec.title}</h3>
                      <p className="hqn-cite">
                        <strong>Issuing authority:</strong> {rec.source?.issuingAuthority} ·{' '}
                        <strong>Jurisdiction:</strong> {rec.source?.jurisdiction} ·{' '}
                        <strong>Published:</strong>{' '}
                        {rec.source?.publicationDate || 'Publication date unavailable'} ·{' '}
                        <strong>Last verified:</strong> {rec.source?.lastVerifiedDate}
                      </p>

                      {isStale && (
                        <div className="hqn-banner hqn-banner-danger" role="note">
                          <AlertTriangle size={15} aria-hidden="true" />{' '}
                          <strong>Stale record warning:</strong> This record has exceeded its
                          freshness window ({rec.freshness?.maxAgeDays} days) and is blocked from
                          being presented as a current verified fact. Confirm directly with the
                          issuing authority or hospital.
                        </div>
                      )}

                      <p>
                        <strong>Official requirement / scope:</strong> {rec.officialRequirement}
                      </p>
                      <p className="hqn-muted">
                        <strong>Explanatory visitor tip (non-statutory):</strong>{' '}
                        {rec.explanatoryTip}
                      </p>
                      <p className="hqn-muted">
                        <strong>Observation boundary:</strong> {rec.communityObservationBoundary}
                      </p>
                      <p className="hqn-muted">
                        <strong>Maintainer note:</strong> {rec.maintainerNote}
                      </p>
                      <p className="hqn-muted">
                        <strong>Scope limitation:</strong> {rec.limitationNotice}
                      </p>

                      <div className="hqn-row-between">
                        {safeUrl && canVerify ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hqn-ext-link"
                          >
                            Open {rec.source?.title} (leaves Civic Help Setu){' '}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : safeUrl ? (
                          <span className="hqn-muted">
                            Reference link (confirm current status directly):{' '}
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              {rec.source?.title} (leaves Civic Help Setu)
                            </a>
                          </span>
                        ) : (
                          <span className="hqn-muted">
                            Official URL unavailable locally — confirm on your State Health portal
                            or hospital noticeboard.
                          </span>
                        )}

                        <button
                          type="button"
                          className="hqn-btn hqn-btn-ghost"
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

          <section className="hqn-card hqn-stack" aria-labelledby="hqn-appeal-heading">
            <h2 id="hqn-appeal-heading">
              <Flag size={18} aria-hidden="true" /> Request source correction or appeal
              classification
            </h2>
            <p className="hqn-muted">
              Report broken links, wrong hospital jurisdiction tiers, stale procedures, or appeal an
              automated authority or readiness cue. Never enter patient names, Aadhaar, ABHA IDs,
              phone numbers, or medical records.
            </p>

            <form onSubmit={handleCorrectionSubmit} className="hqn-stack">
              <div className="hqn-grid-2">
                <div>
                  <label htmlFor="hqn-corr-kind">Request type</label>
                  <select
                    id="hqn-corr-kind"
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
                  <label htmlFor="hqn-corr-target">Target scope</label>
                  <select
                    id="hqn-corr-target"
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

              <div className="hqn-grid-2">
                {submissionKind === 'source_correction' && (
                  <div>
                    <label htmlFor="hqn-corr-rec">Catalog record ID</label>
                    <select
                      id="hqn-corr-rec"
                      value={correctionRecordId}
                      onChange={(e) => setCorrectionRecordId(e.target.value)}
                    >
                      {HOSPITAL_QUEUE_SOURCE_CATALOG.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.id} — {rec.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="hqn-corr-reason-select">Structured reason</label>
                  <select
                    id="hqn-corr-reason-select"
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
                <label htmlFor="hqn-corr-note">Non-personal explanation (required)</label>
                <textarea
                  id="hqn-corr-note"
                  rows={3}
                  required
                  minLength={8}
                  maxLength={500}
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="Describe the official source field, custodian tier, or queue cue that needs review."
                />
              </div>

              <div>
                <label htmlFor="hqn-corr-url">Suggested HTTPS official URL (optional)</label>
                <input
                  id="hqn-corr-url"
                  type="url"
                  value={correctionUrl}
                  onChange={(e) => setCorrectionUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <button
                type="submit"
                className="hqn-btn hqn-btn-primary"
                disabled={correctionSubmitting}
              >
                {correctionSubmitting ? 'Sending request…' : 'Send to maintainer queue'}
              </button>
            </form>

            {correctionStatus && (
              <p
                role={correctionStatus.ok ? 'status' : 'alert'}
                aria-live="polite"
                className={`hqn-banner ${
                  correctionStatus.ok ? 'hqn-banner-success' : 'hqn-banner-danger'
                }`}
              >
                {correctionStatus.text}
              </p>
            )}
          </section>

          <HospitalSourceReviewQueue onCatalogUpdated={refreshCatalog} />
        </div>
      )}

      {/* TAB 3: Private Evidence & Checklist */}
      {activeTab === 'evidence' && (
        <div
          id="hqn-panel-evidence"
          role="tabpanel"
          aria-labelledby="hqn-tab-evidence"
          className="hqn-stack"
        >
          <Checklist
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
                'hospital-queue-navigator-checklist.json',
                'application/json;charset=utf-8'
              );
              setAnnouncement('Downloaded private JSON checklist backup with verified citations.');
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
          id="hqn-panel-summary"
          role="tabpanel"
          aria-labelledby="hqn-tab-summary"
          className="hqn-stack"
        >
          <section className="hqn-card hqn-stack" aria-labelledby="hqn-summary-heading">
            <h2 id="hqn-summary-heading">Review &amp; edit summary before copying or exporting</h2>
            <p className="hqn-muted">
              Generated summaries contain your access category, appointment channel, dates,
              evidence metadata inventory, and current verified official sources. Edit freely and
              confirm review before copying, downloading, or printing.
            </p>

            {!evaluation.valid && (
              <div role="alert" className="hqn-banner hqn-banner-danger">
                Fix the validation issues in Tab 1 first: {evaluation.validationErrors.join(' ')}
              </div>
            )}
            {summaryPiiCheck.hasSensitive && (
              <div role="alert" className="hqn-banner hqn-banner-danger">
                Remove personal or patient identifiers (
                {summaryPiiCheck.hits.map((h) => h.label).join(', ')}) from your edited summary
                before copying or downloading.
              </div>
            )}

            <div className="hqn-stack">
              <label htmlFor="hqn-editable-summary">Editable hospital access summary</label>
              <textarea
                id="hqn-editable-summary"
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
                  className="hqn-btn hqn-btn-ghost"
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

            <div className="hqn-confirm-box">
              <label htmlFor="hqn-review-confirm" className="hqn-check-label">
                <input
                  id="hqn-review-confirm"
                  type="checkbox"
                  checked={reviewConfirmed}
                  disabled={!evaluation.valid || summaryPiiCheck.hasSensitive}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                />
                <span>
                  <CheckCircle2 size={15} aria-hidden="true" /> I reviewed this summary, verified
                  the official source citations, and removed any patient or personal identifying
                  information.
                </span>
              </label>
            </div>

            <div className="hqn-btn-row hqn-no-print">
              <button
                type="button"
                className="hqn-btn hqn-btn-primary"
                disabled={!summaryAllowed}
                onClick={handleCopySummary}
              >
                <Copy size={15} aria-hidden="true" /> Copy reviewed summary
              </button>
              <button
                type="button"
                className="hqn-btn hqn-btn-secondary"
                disabled={!summaryAllowed}
                onClick={() => {
                  triggerSafeDownload(
                    activeSummaryText,
                    'hospital-queue-navigator-summary.txt',
                    'text/plain;charset=utf-8'
                  );
                  setAnnouncement('Downloaded reviewed hospital access summary (.txt).');
                }}
              >
                <Download size={15} aria-hidden="true" /> Download summary (.txt)
              </button>
              <button
                type="button"
                className="hqn-btn hqn-btn-ghost"
                disabled={!summaryAllowed}
                onClick={() => window.print()}
              >
                <Printer size={15} aria-hidden="true" /> Print summary
              </button>
            </div>

            <div className="hqn-banner hqn-banner-caution" role="note">
              <ShieldAlert size={16} aria-hidden="true" />{' '}
              <strong>Official booking &amp; submission happen outside Civic Help Setu:</strong>{' '}
              Open the responsible hospital, ORS, state health, or grievance destination in Tab 2
              (marked <em>leaves Civic Help Setu</em>) to book an appointment or submit a formal
              grievance directly.
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
