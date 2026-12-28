import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Car,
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
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { getServiceFallbackStatus } from '../../utils/translationCoverage';
import {
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CHALLAN_ISSUE_LABELS,
  CHALLAN_ISSUE_TYPES,
  CHALLAN_ISSUER_LABELS,
  CHALLAN_ISSUER_OPTIONS,
  CHALLAN_PROGRESS_STAGES,
  CHALLAN_TERMINOLOGY_GLOSSARY,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  COURT_REFERRAL_OPTIONS,
  DEFAULT_CHECKLIST_ITEMS,
  EVIDENCE_CHECKLIST_TAGS,
  LOCATION_COMPARISON_OPTIONS,
  OFFENCE_CATEGORIES,
  OFFENCE_CATEGORY_LABELS,
  OWNERSHIP_COMPARISON_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  SIGNAGE_VISIBILITY_OPTIONS,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  USER_JOURNEY_STEPS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/trafficChallanReview';
import {
  CHALLAN_SOURCE_CATALOG,
  CHALLAN_SUPPORTED_STATES,
} from '../../data/trafficChallanReviewCatalog';
import {
  evaluateChallanReviewPlan,
  generateChallanSummary,
  getChallanCatalog,
  mapChallanToAuthorities,
  scanForSensitiveInput,
  searchChallanRecords,
} from '../../services/trafficChallanReviewEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  revokeEvidencePreviewUrls,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
} from '../../services/trafficChallanReviewEvidenceService';
import {
  fetchChallanCatalog,
  submitChallanCorrection,
} from '../../services/trafficChallanReviewClient';
import { safeHttpUrl } from '../../utils/safeContent';
import Checklist from './Checklist';
import ChallanSourceReviewQueue from './ChallanSourceReviewQueue';
import './navigator.css';

const TABS = [
  { id: 'builder', key: 'challanReview.tabs.builder', fallback: '1. Notice & Authority Map' },
  { id: 'sources', key: 'challanReview.tabs.sources', fallback: '2. Official Sources & Appeals' },
  { id: 'evidence', key: 'challanReview.tabs.evidence', fallback: '3. Private Evidence & Checklist' },
  { id: 'summary', key: 'challanReview.tabs.summary', fallback: '4. Editable Summary & Export' },
];

const STATE_OPTIONS = [...CHALLAN_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

const INITIAL_FORM = {
  state: 'Delhi',
  issuerTier: 'state_traffic_police',
  issueType: 'not_selected',
  offenceCategory: 'not_recorded',
  ownershipComparison: 'Not compared',
  locationComparison: 'Not compared',
  signageVisibility: 'Not recorded',
  paymentStatus: 'Unknown',
  courtReferral: 'Unknown',
  progress: 'Preparing evidence',
  incidentDate: '',
  noticeDate: '',
  paymentDate: '',
  followupDate: '',
  locationLandmark: '',
  evidenceTags: [],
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

export default function Navigator(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <NavigatorWorkspace key={userId || 'guest'} userId={userId} {...props} />;
}

function NavigatorWorkspace({
  userId,
  initialTab = 'builder',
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
    initialRecords || getChallanCatalog({ records: CHALLAN_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(
    skipLiveFetch ? 'partial_offline' : !isOnline ? 'partial_offline' : 'loading'
  );
  const [catalogNotice, setCatalogNotice] = useState(() =>
    !isOnline
      ? 'Offline mode: showing bundled authoritative traffic e-challan sources. Live review updates are unavailable.'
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
  const [appealTarget, setAppealTarget] = useState('authority_mapping');
  const [correctionRecordId, setCorrectionRecordId] = useState('ECR-IN-MORT-001');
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
          : 'Partial data: bundled official sources loaded while live review store is unavailable. Confirm directly with the issuing authority.'
      );
    } else {
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Partial data returned; displaying bundled official references. Verify directly with the issuing authority.'
      );
    }
  }, []);

  const handleCatalogError = useCallback((err) => {
    setCatalogRecords(getChallanCatalog({ records: CHALLAN_SOURCE_CATALOG }));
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
      setCatalogRecords(getChallanCatalog({ records: CHALLAN_SOURCE_CATALOG }));
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Offline mode: showing bundled authoritative traffic e-challan sources. Live review updates are unavailable.'
      );
      return;
    }
    setCatalogLoadState('loading');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await fetchChallanCatalog({ signal: controller.signal });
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
    fetchChallanCatalog({ signal: controller.signal })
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
    () => mapChallanToAuthorities(caseForm, catalogRecords),
    [caseForm, catalogRecords]
  );
  const evaluation = useMemo(() => evaluateChallanReviewPlan(caseForm), [caseForm]);
  const searchResult = useMemo(
    () => searchChallanRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const generatedSummary = useMemo(
    () =>
      generateChallanSummary({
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

  const toggleEvidenceTag = (value) => {
    setCaseForm((prev) => {
      const current = Array.isArray(prev.evidenceTags) ? prev.evidenceTags : [];
      const next = current.includes(value)
        ? current.filter((v) => v !== value)
        : [...current, value];
      return { ...prev, evidenceTags: next };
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
      const res = await submitChallanCorrection({
        submissionKind,
        appealTarget,
        recordId:
          submissionKind === 'classification_appeal' ? 'CASE-CLASSIFICATION' : correctionRecordId,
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
    <main className="ecr-root" aria-labelledby="ecr-page-title">
      <div className="ecr-top-nav">
        <div className="ecr-nav-links">
          <Link to="/services" className="ecr-back-link">
            ← {t('challanReview.backServices', 'All Services')}
          </Link>
          <Link to="/traffic-echallan-workspace" className="ecr-back-link">
            {t('challanReview.defectWorkspaceLink', 'Rule 167A & Section 208 Defect Scorer')}
          </Link>
          <Link
            to="/learn/traffic-e-challan-wrong-vehicle-or-duplicate-payment-dispute-guide"
            className="ecr-back-link"
          >
            {t('challanReview.wrongVehicleGuideLink', 'Wrong Vehicle / Duplicate Payment Guide')}
          </Link>
        </div>
        <div className="ecr-mode-controls">
          <label htmlFor="ecr-plain-toggle" className="ecr-toggle-pill">
            <input
              id="ecr-plain-toggle"
              type="checkbox"
              checked={plainMode}
              onChange={(e) => setPlainMode(e.target.checked)}
            />
            <span>Plain language</span>
          </label>
          <label htmlFor="ecr-lowbw-toggle" className="ecr-toggle-pill">
            <input
              id="ecr-lowbw-toggle"
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            <span>Low-bandwidth mode</span>
          </label>
        </div>
      </div>

      <header className="ecr-hero">
        <p className="ecr-eyebrow">
          <Car size={15} aria-hidden="true" />{' '}
          {t('challanReview.eyebrow', 'Traffic Enforcement Evidence & Official Contest Guidance')}
        </p>
        <span className="ecr-badge">
          {t('challanReview.badge', 'No account required · Local-only evidence')}
        </span>
        <h1 id="ecr-page-title">
          {t(
            'challanReview.title',
            'Traffic E-Challan Evidence Review & Grievance Preparation Workspace'
          )}
        </h1>
        <p className="ecr-subtitle">
          {plainMode
            ? t(
                'challanReview.subtitlePlain',
                'Check your traffic notice, vehicle ownership, road signage, and payment receipt privately on your device, keep Aadhaar and card numbers out of this page, and find the official Traffic Police, Parivahan, or Virtual Court link without filing anything here.'
              )
            : t(
                'challanReview.subtitle',
                'Organise challan notice details, vehicle-owner comparison, signage and location context, payment records, and verified official contest routes across Central, State, District, Municipal, and Institutional tiers without advising penalty evasion.'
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

      <div className="ecr-banner ecr-banner-caution" role="note">
        <ShieldAlert size={16} aria-hidden="true" />{' '}
        <div>
          <strong>Boundary, Non-Evasion &amp; Privacy Notice:</strong>{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.nonEvasion} {PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.privacyMinimization}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.translationBoundary}
        </div>
      </div>

      <ol className="ecr-journey-strip" aria-label="4-step e-challan review workflow">
        {USER_JOURNEY_STEPS.map((item) => (
          <li key={item.step} className="ecr-journey-step">
            <span className="ecr-step-num">Step {item.step}</span>
            <strong>{item.title}</strong>
            <span>{item.description}</span>
          </li>
        ))}
      </ol>

      <div className="ecr-sr-live" role="status" aria-live="polite">
        {announcement}
      </div>

      <div className="ecr-tablist" role="tablist" aria-label="Traffic e-challan workspace sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`ecr-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`ecr-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`ecr-tab-btn${isSelected ? ' is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Notice Details, Evidence Context & 5-Tier Authority Map */}
      {activeTab === 'builder' && (
        <div
          id="ecr-panel-builder"
          role="tabpanel"
          aria-labelledby="ecr-tab-builder"
          className="ecr-stack"
        >
          <section className="ecr-card ecr-stack" aria-labelledby="ecr-details-heading">
            <h2 id="ecr-details-heading">
              <ClipboardCheck size={18} aria-hidden="true" /> Organise notice details, vehicle,
              signage &amp; payment records
            </h2>
            <p className="ecr-muted">
              {PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation} Keep full number plates, names,
              addresses, Aadhaar, and UPI/card credentials out of free-text fields.
            </p>

            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-state">State / UT on challan notice</label>
                <select
                  id="ecr-state"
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
                <label htmlFor="ecr-issuer-tier">Issuing authority / responsibility context</label>
                <select
                  id="ecr-issuer-tier"
                  value={caseForm.issuerTier}
                  onChange={(e) => updateForm({ issuerTier: e.target.value })}
                >
                  {CHALLAN_ISSUER_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {CHALLAN_ISSUER_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-issue-type">Primary review / discrepancy category</label>
                <select
                  id="ecr-issue-type"
                  value={caseForm.issueType}
                  onChange={(e) => updateForm({ issueType: e.target.value })}
                >
                  {CHALLAN_ISSUE_TYPES.map((opt) => (
                    <option key={opt} value={opt}>
                      {CHALLAN_ISSUE_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-offence-cat">Alleged offence category on notice</label>
                <select
                  id="ecr-offence-cat"
                  value={caseForm.offenceCategory}
                  onChange={(e) => updateForm({ offenceCategory: e.target.value })}
                >
                  {OFFENCE_CATEGORIES.map((opt) => (
                    <option key={opt} value={opt}>
                      {OFFENCE_CATEGORY_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!authorityMap.isKnownState && (
              <div className="ecr-banner ecr-banner-warning" role="alert">
                <AlertTriangle size={16} aria-hidden="true" />{' '}
                <strong>Unlisted State / UT:</strong> No verified state traffic portal is bundled
                for this selection. Confirm the issuing Traffic Police or Parivahan portal on your
                original notice rather than filing under another state.
              </div>
            )}

            <div className="ecr-grid-3">
              <div>
                <label htmlFor="ecr-ownership">Vehicle &amp; ownership comparison</label>
                <select
                  id="ecr-ownership"
                  value={caseForm.ownershipComparison}
                  onChange={(e) => updateForm({ ownershipComparison: e.target.value })}
                >
                  {OWNERSHIP_COMPARISON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-location-comp">Location &amp; route comparison</label>
                <select
                  id="ecr-location-comp"
                  value={caseForm.locationComparison}
                  onChange={(e) => updateForm({ locationComparison: e.target.value })}
                >
                  {LOCATION_COMPARISON_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-signage">Road signage &amp; markings observed</label>
                <select
                  id="ecr-signage"
                  value={caseForm.signageVisibility}
                  onChange={(e) => updateForm({ signageVisibility: e.target.value })}
                >
                  {SIGNAGE_VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ecr-grid-3">
              <div>
                <label htmlFor="ecr-payment-status">Payment record status</label>
                <select
                  id="ecr-payment-status"
                  value={caseForm.paymentStatus}
                  onChange={(e) => updateForm({ paymentStatus: e.target.value })}
                >
                  {PAYMENT_STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-court-referral">Court / Virtual Court status</label>
                <select
                  id="ecr-court-referral"
                  value={caseForm.courtReferral}
                  onChange={(e) => updateForm({ courtReferral: e.target.value })}
                >
                  {COURT_REFERRAL_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-progress">Preparation progress stage</label>
                <select
                  id="ecr-progress"
                  value={caseForm.progress}
                  onChange={(e) => updateForm({ progress: e.target.value })}
                >
                  {CHALLAN_PROGRESS_STAGES.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="ecr-grid-4">
              <div>
                <label htmlFor="ecr-incident-date">Incident / camera date</label>
                <input
                  id="ecr-incident-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.incidentDate}
                  onChange={(e) => updateForm({ incidentDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="ecr-notice-date">Notice / challan issue date</label>
                <input
                  id="ecr-notice-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.noticeDate}
                  onChange={(e) => updateForm({ noticeDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="ecr-payment-date">Transaction / payment date</label>
                <input
                  id="ecr-payment-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.paymentDate}
                  onChange={(e) => updateForm({ paymentDate: e.target.value })}
                />
              </div>
              <div>
                <label htmlFor="ecr-followup-date">Grievance / court follow-up date</label>
                <input
                  id="ecr-followup-date"
                  type="date"
                  max={todayIso}
                  value={caseForm.followupDate}
                  onChange={(e) => updateForm({ followupDate: e.target.value })}
                />
              </div>
            </div>

            <fieldset className="ecr-fieldset">
              <legend>Evidence gathered privately</legend>
              <div className="ecr-checks-grid">
                {EVIDENCE_CHECKLIST_TAGS.map((tag) => {
                  const tagId = `ecr-evtag-${tag.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
                  return (
                    <label key={tag} htmlFor={tagId} className="ecr-check-label">
                      <input
                        id={tagId}
                        type="checkbox"
                        checked={caseForm.evidenceTags.includes(tag)}
                        onChange={() => toggleEvidenceTag(tag)}
                      />
                      <span>{tag}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <div className="ecr-grid-2">
              <div>
                <label htmlFor="ecr-location-landmark">
                  Public road stretch / junction (no home addresses or vehicle plates)
                </label>
                <input
                  id="ecr-location-landmark"
                  type="text"
                  maxLength={140}
                  value={caseForm.locationLandmark}
                  onChange={(e) => updateForm({ locationLandmark: e.target.value })}
                  placeholder="e.g. Ring Road junction near Metro Gate 2 (northbound)"
                />
              </div>
              <div>
                <label htmlFor="ecr-user-notes">
                  Editable factual notes (non-identifying observations only)
                </label>
                <textarea
                  id="ecr-user-notes"
                  rows={2}
                  maxLength={600}
                  value={caseForm.userNotes}
                  onChange={(e) => updateForm({ userNotes: e.target.value })}
                  placeholder="Note vehicle class mismatch, missing speed sign, or pending payment date without personal IDs."
                />
              </div>
            </div>

            {!evaluation.valid ? (
              <div role="alert" className="ecr-banner ecr-banner-danger">
                <strong>Check entered fields:</strong> {evaluation.validationErrors.join(' ')}
              </div>
            ) : (
              <div className="ecr-banner ecr-banner-info" role="status" aria-live="polite">
                <div>
                  <strong>Preparation &amp; discrepancy cues (observation only):</strong>
                  <ul className="ecr-bullet-list">
                    {evaluation.findings.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </section>

          <section className="ecr-card" aria-labelledby="ecr-authority-map-title">
            <h2 id="ecr-authority-map-title">
              <Landmark size={18} aria-hidden="true" /> 5-tier jurisdiction &amp; contest route map
            </h2>
            <p className="ecr-muted">
              Central, State, District, Municipal, and Institutional responsibilities stay strictly
              separated. Missing district court schedules are flagged rather than guessed.
            </p>
            <div className="ecr-tier-grid">
              {authorityMap.tiers.map((tier) => (
                <article
                  key={tier.level}
                  className={`ecr-mini-card${tier.appliesNow ? ' ecr-tier-active' : ''}`}
                >
                  <div className="ecr-row-between">
                    <span className="ecr-badge-tier">{tier.level.toUpperCase()}</span>
                    <span className={`ecr-badge-status ecr-status-${tier.availability}`}>
                      {tier.availability.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3>{tier.title}</h3>
                  <p>{tier.responsibility}</p>
                  <p className="ecr-muted">{tier.note}</p>
                  {tier.linkedRecord?.source?.url &&
                    tier.linkedRecord?.freshness?.canPresentAsCurrentVerified && (
                      <a
                        href={safeHttpUrl(tier.linkedRecord.source.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ecr-ext-link"
                      >
                        Open {tier.linkedRecord.source.issuingAuthority} (leaves Civic Help Setu){' '}
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                </article>
              ))}
            </div>
          </section>

          <details className="ecr-card">
            <summary className="ecr-summary-toggle">
              Plain-language e-challan &amp; court terminology guide
            </summary>
            <dl className="ecr-glossary">
              {CHALLAN_TERMINOLOGY_GLOSSARY.map((entry) => (
                <div key={entry.term}>
                  <dt>{entry.term}</dt>
                  <dd>{entry.plainMeaning}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      )}

      {/* TAB 2: Official Sources, Freshness Policy & Appeals */}
      {activeTab === 'sources' && (
        <div
          id="ecr-panel-sources"
          role="tabpanel"
          aria-labelledby="ecr-tab-sources"
          className="ecr-stack"
        >
          <section className="ecr-card ecr-stack" aria-labelledby="ecr-sources-heading">
            <div className="ecr-row-between">
              <div>
                <h2 id="ecr-sources-heading">Authoritative public sources &amp; freshness policy</h2>
                <p className="ecr-muted">
                  Official rules, explanatory tips, maintainer notes, and limitations are separated.
                  Stale records cannot appear as current verified facts.
                </p>
              </div>
              <button
                type="button"
                className="ecr-btn ecr-btn-secondary"
                onClick={refreshCatalog}
              >
                <RefreshCw size={15} aria-hidden="true" /> Retry live sync
              </button>
            </div>

            {catalogNotice && (
              <div
                role={['server_error', 'network_error'].includes(catalogLoadState) ? 'alert' : 'status'}
                aria-live="polite"
                className={`ecr-banner ${
                  ['server_error', 'network_error'].includes(catalogLoadState)
                    ? 'ecr-banner-warning'
                    : 'ecr-banner-info'
                }`}
              >
                {catalogNotice}
              </div>
            )}

            <div className="ecr-filter-grid">
              <div>
                <label htmlFor="ecr-search-q">Search phrase, authority, location, or ID</label>
                <input
                  id="ecr-search-q"
                  type="search"
                  maxLength={100}
                  value={filters.query}
                  onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  placeholder="e.g. wrong vehicle, virtual court, Delhi, ECR-IN-PAYM-002"
                />
              </div>
              <div>
                <label htmlFor="ecr-filter-state">State / UT</label>
                <select
                  id="ecr-filter-state"
                  value={filters.state}
                  onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
                >
                  <option value="">All bundled States &amp; Central</option>
                  {CHALLAN_SUPPORTED_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="ecr-filter-tier">Authority tier</label>
                <select
                  id="ecr-filter-tier"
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
                <label htmlFor="ecr-filter-cat">Category</label>
                <select
                  id="ecr-filter-cat"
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
                <label htmlFor="ecr-filter-status">Verification status</label>
                <select
                  id="ecr-filter-status"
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
                <label htmlFor="ecr-filter-fresh">Freshness policy filter</label>
                <select
                  id="ecr-filter-fresh"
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
                <label htmlFor="ecr-filter-id">Record ID filter</label>
                <input
                  id="ecr-filter-id"
                  type="text"
                  maxLength={30}
                  value={filters.recordId}
                  onChange={(e) => setFilters((f) => ({ ...f, recordId: e.target.value }))}
                  placeholder="e.g. ECR-DL-DTP"
                />
              </div>
              <div>
                <label htmlFor="ecr-filter-sort">Result ordering</label>
                <select
                  id="ecr-filter-sort"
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

            <div className="ecr-row-between">
              <p role="status" aria-live="polite" className="ecr-muted">
                Showing {searchResult.totalCount} source record(s). {searchResult.rankingExplanation}
              </p>
              <button
                type="button"
                className="ecr-btn ecr-btn-ghost"
                onClick={() => {
                  setFilters(INITIAL_FILTERS);
                  setAnnouncement('Catalog filters reset; your challan preparation draft remains preserved.');
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />{' '}
                {t('challanReview.reset', 'Reset filters')}
              </button>
            </div>

            {searchResult.items.length === 0 ? (
              <div className="ecr-banner ecr-banner-warning" role="status">
                No official sources matched these combined filters. Click{' '}
                <strong>Reset filters</strong> above or broaden your search without losing your
                preparation draft.
              </div>
            ) : (
              <div className="ecr-source-list">
                {searchResult.items.map((rec) => {
                  const isStale = Boolean(rec.freshness?.isStale);
                  const canVerify = Boolean(rec.freshness?.canPresentAsCurrentVerified);
                  const safeUrl = safeHttpUrl(rec.source?.url);

                  return (
                    <article key={rec.id} className="ecr-source-card">
                      <div className="ecr-row-between">
                        <div className="ecr-badge-row">
                          <span className="ecr-badge-tier">{rec.authorityLevel.toUpperCase()}</span>
                          <span className="ecr-code-pill">{rec.id}</span>
                          <span
                            className={`ecr-badge-status ${
                              isStale
                                ? 'ecr-status-stale'
                                : `ecr-status-${rec.verificationStatus}`
                            }`}
                          >
                            {isStale
                              ? `STALE · ${rec.freshness.label}`
                              : VERIFICATION_STATUS_LABELS[rec.verificationStatus]}
                          </span>
                        </div>
                        <span className="ecr-muted">v{rec.recordVersion}</span>
                      </div>

                      <h3>{rec.title}</h3>
                      <p className="ecr-cite">
                        <strong>Issuing authority:</strong> {rec.source?.issuingAuthority} ·{' '}
                        <strong>Jurisdiction:</strong> {rec.source?.jurisdiction} ·{' '}
                        <strong>Published:</strong>{' '}
                        {rec.source?.publicationDate || 'Publication date unavailable'} ·{' '}
                        <strong>Last verified:</strong> {rec.source?.lastVerifiedDate}
                      </p>

                      {isStale && (
                        <div className="ecr-banner ecr-banner-danger" role="note">
                          <AlertTriangle size={15} aria-hidden="true" />{' '}
                          <strong>Stale record warning:</strong> This record has exceeded its
                          freshness window ({rec.freshness?.maxAgeDays} days) and is blocked from
                          being presented as a current verified fact. Confirm directly with the
                          issuing authority.
                        </div>
                      )}

                      <p>
                        <strong>Official procedure / scope:</strong> {rec.officialRequirement}
                      </p>
                      <p className="ecr-muted">
                        <strong>Explanatory planning tip (non-statutory):</strong>{' '}
                        {rec.explanatoryTip}
                      </p>
                      <p className="ecr-muted">
                        <strong>Maintainer note:</strong> {rec.maintainerNote}
                      </p>
                      <p className="ecr-muted">
                        <strong>Scope limitation:</strong> {rec.limitationNotice}
                      </p>

                      <div className="ecr-row-between">
                        {safeUrl && canVerify ? (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ecr-ext-link"
                          >
                            Open {rec.source?.title} (leaves Civic Help Setu){' '}
                            <ExternalLink size={14} aria-hidden="true" />
                          </a>
                        ) : safeUrl ? (
                          <span className="ecr-muted">
                            Reference link (confirm current scope on official portal):{' '}
                            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
                              {rec.source?.title} (leaves Civic Help Setu)
                            </a>
                          </span>
                        ) : (
                          <span className="ecr-muted">
                            Official URL unavailable locally — confirm on the notice or court registry.
                          </span>
                        )}

                        <button
                          type="button"
                          className="ecr-btn ecr-btn-ghost"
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

          <section className="ecr-card ecr-stack" aria-labelledby="ecr-appeal-heading">
            <h2 id="ecr-appeal-heading">
              <Flag size={18} aria-hidden="true" /> Request source correction or appeal classification
            </h2>
            <p className="ecr-muted">
              Report broken links, wrong jurisdiction mappings, stale sources, or appeal an
              automated authority/timeline cue. Do not include vehicle plates, Aadhaar, or phone
              numbers.
            </p>

            <form onSubmit={handleCorrectionSubmit} className="ecr-stack">
              <div className="ecr-grid-2">
                <div>
                  <label htmlFor="ecr-corr-kind">Request type</label>
                  <select
                    id="ecr-corr-kind"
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
                  <label htmlFor="ecr-corr-target">Target scope</label>
                  <select
                    id="ecr-corr-target"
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

              <div className="ecr-grid-2">
                {submissionKind === 'source_correction' && (
                  <div>
                    <label htmlFor="ecr-corr-rec">Catalog record ID</label>
                    <select
                      id="ecr-corr-rec"
                      value={correctionRecordId}
                      onChange={(e) => setCorrectionRecordId(e.target.value)}
                    >
                      {CHALLAN_SOURCE_CATALOG.map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {rec.id} — {rec.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label htmlFor="ecr-corr-reason-select">Structured reason</label>
                  <select
                    id="ecr-corr-reason-select"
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
                <label htmlFor="ecr-corr-note">Non-personal explanation (required)</label>
                <textarea
                  id="ecr-corr-note"
                  rows={3}
                  required
                  minLength={8}
                  maxLength={500}
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="Explain what source field, authority tier, or evaluation cue appears inaccurate."
                />
              </div>

              <div>
                <label htmlFor="ecr-corr-url">Suggested HTTPS official URL (optional)</label>
                <input
                  id="ecr-corr-url"
                  type="url"
                  value={correctionUrl}
                  onChange={(e) => setCorrectionUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <button
                type="submit"
                className="ecr-btn ecr-btn-primary"
                disabled={correctionSubmitting}
              >
                {correctionSubmitting ? 'Sending request…' : 'Send to maintainer queue'}
              </button>
            </form>

            {correctionStatus && (
              <p
                role={correctionStatus.ok ? 'status' : 'alert'}
                aria-live="polite"
                className={`ecr-banner ${
                  correctionStatus.ok ? 'ecr-banner-success' : 'ecr-banner-danger'
                }`}
              >
                {correctionStatus.text}
              </p>
            )}
          </section>

          <ChallanSourceReviewQueue onCatalogUpdated={refreshCatalog} />
        </div>
      )}

      {/* TAB 3: Private Evidence & Checklist */}
      {activeTab === 'evidence' && (
        <div
          id="ecr-panel-evidence"
          role="tabpanel"
          aria-labelledby="ecr-tab-evidence"
          className="ecr-stack"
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
                'traffic-echallan-checklist.json',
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
          id="ecr-panel-summary"
          role="tabpanel"
          aria-labelledby="ecr-tab-summary"
          className="ecr-stack"
        >
          <section className="ecr-card ecr-stack" aria-labelledby="ecr-summary-heading">
            <h2 id="ecr-summary-heading">Review &amp; edit summary before copying or exporting</h2>
            <p className="ecr-muted">
              Generated summaries include your issue category, dates, ownership/signage/payment
              comparisons, evidence metadata inventory, and current verified official sources. Edit
              freely and confirm review before copying, downloading, or printing.
            </p>

            {!evaluation.valid && (
              <div role="alert" className="ecr-banner ecr-banner-danger">
                Fix the validation issues in Tab 1 first: {evaluation.validationErrors.join(' ')}
              </div>
            )}
            {summaryPiiCheck.hasSensitive && (
              <div role="alert" className="ecr-banner ecr-banner-danger">
                Remove sensitive identifiers ({summaryPiiCheck.hits.map((h) => h.label).join(', ')})
                from your edited summary before copying or downloading.
              </div>
            )}

            <div className="ecr-stack">
              <label htmlFor="ecr-editable-summary">Editable challan preparation summary</label>
              <textarea
                id="ecr-editable-summary"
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
                  className="ecr-btn ecr-btn-ghost"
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

            <div className="ecr-confirm-box">
              <label htmlFor="ecr-review-confirm" className="ecr-check-label">
                <input
                  id="ecr-review-confirm"
                  type="checkbox"
                  checked={reviewConfirmed}
                  disabled={!evaluation.valid || summaryPiiCheck.hasSensitive}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                />
                <span>
                  <CheckCircle2 size={15} aria-hidden="true" /> I reviewed this summary, verified
                  the source citations, and removed any personal or payment credentials.
                </span>
              </label>
            </div>

            <div className="ecr-btn-row ecr-no-print">
              <button
                type="button"
                className="ecr-btn ecr-btn-primary"
                disabled={!summaryAllowed}
                onClick={handleCopySummary}
              >
                <Copy size={15} aria-hidden="true" /> Copy reviewed summary
              </button>
              <button
                type="button"
                className="ecr-btn ecr-btn-secondary"
                disabled={!summaryAllowed}
                onClick={() => {
                  triggerSafeDownload(
                    activeSummaryText,
                    'traffic-echallan-summary.txt',
                    'text/plain;charset=utf-8'
                  );
                  setAnnouncement('Downloaded reviewed e-challan preparation summary (.txt).');
                }}
              >
                <Download size={15} aria-hidden="true" /> Download summary (.txt)
              </button>
              <button
                type="button"
                className="ecr-btn ecr-btn-ghost"
                disabled={!summaryAllowed}
                onClick={() => window.print()}
              >
                <Printer size={15} aria-hidden="true" /> Print summary
              </button>
            </div>

            <div className="ecr-banner ecr-banner-caution" role="note">
              <ShieldAlert size={16} aria-hidden="true" />{' '}
              <strong>Official submission happens outside Civic Help Setu:</strong> Open the
              issuing Traffic Police, NextGen Parivahan, or Virtual Courts link in Tab 2 to submit
              directly and save your acknowledgement number privately.
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
