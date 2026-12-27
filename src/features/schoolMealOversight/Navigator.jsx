import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  Flag,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import UntranslatedBadge from '../../components/common/UntranslatedBadge';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import {
  APPEAL_TARGETS,
  APPEAL_TARGET_LABELS,
  AUTHORITY_LEVELS,
  AUTHORITY_LEVEL_LABELS,
  CALENDAR_DAY_LABELS,
  CALENDAR_DAY_OPTIONS,
  CORRECTION_REASONS,
  CORRECTION_REASON_LABELS,
  DEFAULT_CHECKLIST_TEMPLATE,
  EVIDENCE_POLICY,
  HYGIENE_STORAGE_LABELS,
  HYGIENE_STORAGE_OPTIONS,
  HYGIENE_UTENSILS_LABELS,
  HYGIENE_UTENSILS_OPTIONS,
  HYGIENE_WASHING_LABELS,
  HYGIENE_WASHING_OPTIONS,
  MEAL_OBSERVATION_LABELS,
  MEAL_OBSERVATION_OPTIONS,
  MENU_ITEM_LABELS,
  MENU_ITEM_OPTIONS,
  MENU_SOURCE_LABELS,
  MENU_SOURCE_OPTIONS,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORIES,
  RECORD_CATEGORY_LABELS,
  SCHOOL_ACCOUNT_LABELS,
  SCHOOL_MEAL_ISSUE_LABELS,
  SCHOOL_MEAL_ISSUE_TYPES,
  SCHOOL_PROGRAMME_LABELS,
  SCHOOL_PROGRAMME_TYPES,
  SORT_OPTIONS,
  SORT_OPTION_LABELS,
  SUBMISSION_KINDS,
  SUBMISSION_KIND_LABELS,
  SUBSTITUTION_LABELS,
  SUBSTITUTION_OPTIONS,
  USER_JOURNEY_STEPS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_LABELS,
} from '../../constants/schoolMealOversight';
import {
  SCHOOL_MEAL_SOURCE_CATALOG,
  SCHOOL_MEAL_SUPPORTED_STATES,
} from '../../data/schoolMealCatalog';
import {
  evaluateSchoolMealObservation,
  generateSchoolMealSummary,
  getSchoolMealCatalog,
  mapSchoolMealToAuthorities,
  scanForSensitiveInput,
  searchSchoolMealRecords,
} from '../../services/schoolMealOversightEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  parseChecklistImport,
  revokeEvidencePreviewUrls,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
} from '../../services/schoolMealEvidenceService';
import {
  fetchSchoolMealCatalog,
  submitSchoolMealCorrection,
} from '../../services/schoolMealOversightClient';
import { safeHttpUrl } from '../../utils/safeContent';
import Checklist from './Checklist';
import SchoolMealSourceReviewQueue from './SchoolMealSourceReviewQueue';
import './navigator.css';

const TABS = [
  { id: 'builder', key: 'schoolMealOversight.tabs.builder', fallback: '1. Observation & Authority Map' },
  { id: 'sources', key: 'schoolMealOversight.tabs.sources', fallback: '2. Official Sources & Appeals' },
  { id: 'evidence', key: 'schoolMealOversight.tabs.evidence', fallback: '3. Private Evidence & Checklist' },
  { id: 'summary', key: 'schoolMealOversight.tabs.summary', fallback: '4. Editable Summary & Export' },
];

const STATE_OPTIONS = [...SCHOOL_MEAL_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

const INITIAL_FORM = {
  issueType: 'not_selected',
  state: 'Uttar Pradesh',
  blockOrWard: '',
  schoolType: 'govt_school',
  observationDate: '',
  calendarDay: 'not_confirmed',
  observedStatus: 'unknown',
  schoolAccount: 'unknown',
  menuSource: 'not_checked',
  menuEffectiveDate: '',
  expectedItem: 'unknown',
  servedItem: 'unknown',
  substitution: 'not_checked',
  washing: 'not_observed',
  storage: 'not_observed',
  utensils: 'not_observed',
  followUpDate: '',
  replyDate: '',
  userNotes: '',
  processEvents: [],
};

export default function Navigator(props) {
  const auth = useOptionalAuth();
  const userId = auth?.user?.id || null;
  return <NavigatorWorkspace key={userId || 'guest'} userId={userId} {...props} />;
}

function NavigatorWorkspace({ userId, initialTab = 'builder', skipLiveFetch = false }) {
  const { t, isPlainLanguage: globalPlain } = useLanguage();
  const network = useNetwork();
  const isOnline = network?.isOnline ?? true;

  const initialDraft = useMemo(() => loadPrivateDraft(userId), [userId]);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [plainMode, setPlainMode] = useState(Boolean(globalPlain));
  const tabRefs = useRef([]);
  const evidenceItemsRef = useRef([]);
  const importInputRef = useRef(null);

  const [catalogRecords, setCatalogRecords] = useState(() =>
    getSchoolMealCatalog({ records: SCHOOL_MEAL_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(
    skipLiveFetch ? 'partial_offline' : !isOnline ? 'partial_offline' : 'loading'
  );
  const [catalogNotice, setCatalogNotice] = useState(() =>
    !isOnline
      ? 'Offline mode: showing bundled authoritative PM POSHAN & state catalog; live review status is unavailable.'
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

  const [filters, setFilters] = useState({
    query: '',
    authorityLevel: '',
    state: '',
    category: '',
    recordId: '',
    verificationStatus: '',
    freshnessState: '',
    sortBy: 'relevance',
  });

  const [submissionKind, setSubmissionKind] = useState('source_correction');
  const [appealTarget, setAppealTarget] = useState('authority_mapping');
  const [correctionRecordId, setCorrectionRecordId] = useState('MDM-IN-PMPO-001');
  const [correctionReason, setCorrectionReason] = useState('broken_official_link');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionUrl, setCorrectionUrl] = useState('');
  const [correctionStatus, setCorrectionStatus] = useState(null);
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);

  const announce = useCallback((msg) => setAnnouncement(msg), []);

  const refreshCatalog = useCallback(async () => {
    if (!isOnline) {
      setCatalogRecords(getSchoolMealCatalog({ records: SCHOOL_MEAL_SOURCE_CATALOG }));
      setCatalogLoadState('partial_offline');
      setCatalogNotice(
        'Offline mode: showing bundled authoritative PM POSHAN & state catalog; live review status is unavailable.'
      );
      return;
    }
    setCatalogLoadState('loading');
    setCatalogNotice('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await fetchSchoolMealCatalog({ signal: controller.signal });
      if (Array.isArray(data?.items) && data.items.length > 0) {
        setCatalogRecords(data.items);
        setCatalogLoadState(data.liveReviewStatus === 'connected' ? 'live' : 'partial_offline');
        setCatalogNotice(
          data.liveReviewStatus === 'connected'
            ? `Loaded ${data.items.length} authoritative source records with live review status.`
            : 'Partial data: catalog loaded while live review overlay is unavailable. Verify links directly with the authority.'
        );
      } else {
        setCatalogRecords(getSchoolMealCatalog({ records: SCHOOL_MEAL_SOURCE_CATALOG }));
        setCatalogLoadState('partial_offline');
        setCatalogNotice(
          'Partial catalog data returned by server. Using bundled authoritative baseline.'
        );
      }
    } catch (err) {
      setCatalogRecords(getSchoolMealCatalog({ records: SCHOOL_MEAL_SOURCE_CATALOG }));
      if (err?.status >= 500) {
        setCatalogLoadState('server_error');
        setCatalogNotice(
          `Server error (${err.status}) retrieving live review overlay. Retry shortly; bundled authoritative references remain available.`
        );
      } else {
        setCatalogLoadState('network_error');
        setCatalogNotice(
          'Network issue contacting live review service. Check connection or continue using bundled local guidance.'
        );
      }
    } finally {
      clearTimeout(timer);
    }
  }, [isOnline]);

  useEffect(() => {
    if (skipLiveFetch) return undefined;
    let active = true;
    if (!isOnline) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    (async () => {
      try {
        const data = await fetchSchoolMealCatalog({ signal: controller.signal });
        if (!active) return;
        if (Array.isArray(data?.items) && data.items.length > 0) {
          setCatalogRecords(data.items);
          setCatalogLoadState(data.liveReviewStatus === 'connected' ? 'live' : 'partial_offline');
          setCatalogNotice(
            data.liveReviewStatus === 'connected'
              ? `Loaded ${data.items.length} authoritative source records with live review status.`
              : 'Partial data: catalog loaded while live review overlay is unavailable. Confirm changes with the authority.'
          );
        } else {
          setCatalogLoadState('partial_offline');
          setCatalogNotice(
            'Partial catalog data returned by server. Using bundled authoritative baseline.'
          );
        }
      } catch (err) {
        if (!active) return;
        if (err?.status >= 500) {
          setCatalogLoadState('server_error');
          setCatalogNotice(
            `Server error (${err.status}) retrieving live review overlay. Retry shortly; bundled authoritative references remain available.`
          );
        } else {
          setCatalogLoadState('network_error');
          setCatalogNotice(
            'Network issue contacting live review service. Check connection or continue using bundled local guidance.'
          );
        }
      } finally {
        clearTimeout(timer);
      }
    })();

    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [isOnline, skipLiveFetch]);

  useEffect(() => {
    evidenceItemsRef.current = evidenceItems;
  }, [evidenceItems]);

  useEffect(() => () => revokeEvidencePreviewUrls(evidenceItemsRef.current), []);

  const observation = useMemo(() => evaluateSchoolMealObservation(caseForm), [caseForm]);

  const authorityMap = useMemo(
    () =>
      mapSchoolMealToAuthorities({
        issueType: caseForm.issueType,
        state: caseForm.state,
        schoolType: caseForm.schoolType,
        records: catalogRecords,
      }),
    [caseForm.issueType, caseForm.state, caseForm.schoolType, catalogRecords]
  );

  const searchResult = useMemo(
    () => searchSchoolMealRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const sensitiveWarning = useMemo(() => {
    const timelineNotes = Array.isArray(caseForm.processEvents)
      ? caseForm.processEvents.map((e) => e?.note || '').join('\n')
      : '';
    const combined = `${caseForm.blockOrWard}\n${caseForm.userNotes}\n${timelineNotes}\n${summaryDraft}`;
    return scanForSensitiveInput(combined);
  }, [caseForm.blockOrWard, caseForm.userNotes, caseForm.processEvents, summaryDraft]);

  const generatedSummary = useMemo(
    () =>
      generateSchoolMealSummary({
        caseForm,
        observation,
        authorityMap,
        checklistItems: DEFAULT_CHECKLIST_TEMPLATE,
        checkedIds,
        evidenceItems,
      }),
    [caseForm, observation, authorityMap, checkedIds, evidenceItems]
  );

  const effectiveSummary = summaryEdited ? summaryDraft : generatedSummary;
  const processEvents = Array.isArray(caseForm.processEvents) ? caseForm.processEvents : [];

  const updateForm = (field, value) => {
    setCaseForm((prev) => ({ ...prev, [field]: value }));
    setReviewConfirmed(false);
  };

  const handleTabKeyDown = (event, idx) => {
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const handleEvidenceUpload = async (event) => {
    setEvidenceError('');
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    if (evidenceItems.length + files.length > EVIDENCE_POLICY.maxFilesPerDraft) {
      setEvidenceError(`Maximum ${EVIDENCE_POLICY.maxFilesPerDraft} files allowed per draft.`);
      return;
    }

    const errors = [];
    const added = [];
    for (const file of files) {
      const res = await validateAndPrepareEvidenceFile(file);
      if (res.ok) added.push(res.item);
      else errors.push(`${file.name}: ${res.errors.join(' ')}`);
    }

    if (added.length) {
      setEvidenceItems((prev) => [...prev, ...added]);
      setReviewConfirmed(false);
      announce(`Validated ${added.length} local evidence file(s).`);
    }
    if (errors.length) {
      setEvidenceError(errors.join(' | '));
    }
  };

  const removeEvidence = (id) => {
    setEvidenceItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) revokeEvidencePreviewUrls([target]);
      return prev.filter((item) => item.id !== id);
    });
    setReviewConfirmed(false);
  };

  const handleSaveDraft = () => {
    const res = savePrivateDraft(userId, {
      caseForm,
      checkedIds,
      evidenceItems,
      customSummary: summaryEdited ? summaryDraft : '',
    });
    announce(
      res.ok
        ? `Private draft saved locally (${userId ? 'account-scoped' : 'guest'}).`
        : res.error
    );
  };

  const handleClearDraft = () => {
    clearPrivateDraft(userId);
    revokeEvidencePreviewUrls(evidenceItems);
    setCaseForm(INITIAL_FORM);
    setCheckedIds({});
    setEvidenceItems([]);
    setSummaryDraft('');
    setSummaryEdited(false);
    setReviewConfirmed(false);
    announce('Private browser draft cleared.');
  };

  const handleCopySummary = async () => {
    if (!reviewConfirmed) {
      announce('Confirm your review before copying the summary.');
      return;
    }
    try {
      await navigator.clipboard.writeText(effectiveSummary);
      announce('Reviewed summary copied to clipboard.');
    } catch {
      announce('Clipboard copy unavailable; use the download or print button instead.');
    }
  };

  const handleDownloadTxt = () => {
    if (!reviewConfirmed) return;
    triggerSafeDownload(effectiveSummary, 'school-meal-oversight-summary.txt', 'text/plain;charset=utf-8');
    announce('Summary downloaded as a private text file.');
  };

  const handleDownloadJson = () => {
    if (!reviewConfirmed) return;
    const payload = buildJsonChecklistExport({
      caseForm,
      checkedIds,
      checklistItems: DEFAULT_CHECKLIST_TEMPLATE,
      evidenceItems,
      authorityMap,
    });
    triggerSafeDownload(payload, 'school-meal-checklist.json', 'application/json;charset=utf-8');
    announce('Checklist JSON exported locally.');
  };

  const handleImportJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (!file.name.toLowerCase().endsWith('.json') || file.size > 16384) {
        announce('Checklist import failed: choose a .json file under 16 KB.');
        return;
      }
      const parsed = parseChecklistImport(await file.text());
      if (!parsed.ok) {
        announce(parsed.error);
        return;
      }
      setCaseForm({ ...INITIAL_FORM, ...parsed.caseForm });
      setCheckedIds(parsed.checkedIds);
      setSummaryEdited(false);
      setSummaryDraft('');
      setReviewConfirmed(false);
      announce('Checklist restored. Review current official references before exporting.');
    } catch {
      announce('Unable to read the selected checklist JSON file.');
    }
  };

  const handleResetFilters = () => {
    setFilters({
      query: '',
      authorityLevel: '',
      state: '',
      category: '',
      recordId: '',
      verificationStatus: '',
      freshnessState: '',
      sortBy: 'relevance',
    });
    announce('Source filters reset. Your private observation draft and checklist are preserved.');
  };

  const handleCorrectionSubmit = async (e) => {
    e.preventDefault();
    setCorrectionSubmitting(true);
    setCorrectionStatus(null);
    try {
      const res = await submitSchoolMealCorrection({
        submissionKind,
        appealTarget: submissionKind === 'classification_appeal' ? appealTarget : undefined,
        recordId:
          submissionKind === 'classification_appeal' && correctionRecordId === 'CASE-CLASSIFICATION'
            ? 'CASE-CLASSIFICATION'
            : correctionRecordId,
        reason: correctionReason,
        note: correctionNote,
        suggestedUrl: correctionUrl || undefined,
      });
      setCorrectionStatus({
        ok: true,
        text: `${res.message} Receipt: ${res.receiptCode}`,
      });
      setCorrectionNote('');
      setCorrectionUrl('');
      announce(`Submitted non-identifying review request ${res.receiptCode}.`);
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
    <div className="smm-portal">
      <StandardPageHeader
        eyebrow={t('schoolMealOversight.eyebrow', 'PM POSHAN / School Meal Oversight Workspace')}
        badgeText={t('schoolMealOversight.badge', 'No account required · Local-only evidence')}
        title={t('schoolMealOversight.title', 'School Midday Meal Quality & Delivery Oversight Portal')}
        subtitle={
          plainMode
            ? t(
                'schoolMealOversight.subtitlePlain',
                'Check if a meal was scheduled, compare one menu item cleanly, keep student names and Aadhaar out of this page, strip photo location tags on your device, and find the right school, block, district, or state office.'
              )
            : t(
                'schoolMealOversight.subtitle',
                'Compare school meal availability, dated menus, and hygiene observations privately; separate Central, State, District, Municipal, and School responsibilities; and prepare reviewed follow-up summaries without publishing unverified accusations.'
              )
        }
      />

      <UntranslatedBadge />

      <div className="smm-toolbar" role="region" aria-label="Portal controls and status">
        <div className="smm-toolbar-actions">
          <button
            type="button"
            className="smm-btn smm-btn-secondary"
            aria-pressed={plainMode}
            onClick={() => setPlainMode((prev) => !prev)}
          >
            {plainMode ? 'Plain-language notes: On' : 'Plain-language notes: Off'}
          </button>

          <Link className="smm-link-btn" to="/learn/workspaces/school-meal-service-record">
            Open multi-day Serving-Day Record Workspace
          </Link>

          <button
            type="button"
            className="smm-btn smm-btn-secondary"
            onClick={handleSaveDraft}
          >
            <Save size={15} aria-hidden="true" />
            Save draft locally
          </button>

          <button
            type="button"
            className="smm-btn smm-btn-secondary"
            onClick={handleClearDraft}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear saved draft
          </button>
        </div>

        <p className="smm-muted smm-small">{PRIVACY_AND_BOUNDARY_NOTICES.translationNotice}</p>
      </div>

      <div className="smm-banner-stack">
        <div className="smm-alert smm-alert-info">
          <ShieldAlert size={16} aria-hidden="true" />
          <div>
            <strong>Boundary: </strong>
            {PRIVACY_AND_BOUNDARY_NOTICES.noAutoFiling}{' '}
            <span>{PRIVACY_AND_BOUNDARY_NOTICES.unverifiedObservationNotice}</span>
          </div>
        </div>

        {catalogLoadState !== 'live' && (
          <div
            className={`smm-alert ${
              catalogLoadState === 'server_error' || catalogLoadState === 'network_error'
                ? 'smm-alert-warn'
                : 'smm-alert-info'
            }`}
            role="status"
          >
            <AlertTriangle size={16} aria-hidden="true" />
            <div className="smm-banner-flex">
              <span>
                {catalogLoadState === 'loading'
                  ? 'Checking live source review overlay… Bundled authoritative records are ready below.'
                  : catalogNotice}
              </span>
              <button
                type="button"
                className="smm-btn smm-btn-secondary"
                onClick={refreshCatalog}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Retry live status
              </button>
            </div>
          </div>
        )}

        {sensitiveWarning.hasSensitiveData && (
          <div className="smm-alert smm-alert-error" role="alert">
            <ShieldAlert size={16} aria-hidden="true" />
            <div>
              <strong>Possible personal identifier detected: </strong>
              {sensitiveWarning.findings.map((f) => f.label).join(', ')}.{' '}
              {PRIVACY_AND_BOUNDARY_NOTICES.noPiiWarning}
            </div>
          </div>
        )}
      </div>

      <div className="smm-sr-status" role="status" aria-live="polite">
        {announcement}
      </div>

      <ol className="smm-journey" aria-label="Midday meal oversight journey">
        {USER_JOURNEY_STEPS.map((item) => (
          <li key={item.id} className="smm-journey-step">
            <span className="smm-step-num">Step {item.step}</span>
            <strong>{item.title}</strong>
            <p className="smm-muted smm-small">{item.summary}</p>
          </li>
        ))}
      </ol>

      <div className="smm-tablist" role="tablist" aria-label="Oversight portal sections">
        {TABS.map((tab, idx) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`smm-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`smm-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={`smm-tab ${selected ? 'is-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OBSERVATION & AUTHORITY MAP */}
      <div
        id="smm-panel-builder"
        role="tabpanel"
        aria-labelledby="smm-tab-builder"
        hidden={activeTab !== 'builder'}
        className="smm-panel"
      >
        <section className="smm-card" aria-labelledby="smm-intake-heading">
          <h2 id="smm-intake-heading">Step 1 · Private Observation & Menu Comparison</h2>
          <p className="smm-muted">{PRIVACY_AND_BOUNDARY_NOTICES.noPiiWarning}</p>

          <div className="smm-form-grid">
            <div className="smm-field">
              <label htmlFor="smm-issue-type">Concern category</label>
              <select
                id="smm-issue-type"
                value={caseForm.issueType}
                onChange={(e) => updateForm('issueType', e.target.value)}
              >
                {SCHOOL_MEAL_ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {SCHOOL_MEAL_ISSUE_LABELS[type]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-state">State / UT</label>
              <select
                id="smm-state"
                value={caseForm.state}
                onChange={(e) => updateForm('state', e.target.value)}
              >
                {STATE_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-school-type">School management type</label>
              <select
                id="smm-school-type"
                value={caseForm.schoolType}
                onChange={(e) => updateForm('schoolType', e.target.value)}
              >
                {SCHOOL_PROGRAMME_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {SCHOOL_PROGRAMME_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-block-ward">Block / Ward (optional, no school or student names)</label>
              <input
                id="smm-block-ward"
                type="text"
                maxLength={100}
                value={caseForm.blockOrWard}
                onChange={(e) => updateForm('blockOrWard', e.target.value)}
                placeholder="e.g., Block / Ward number only"
              />
            </div>

            <div className="smm-field">
              <label htmlFor="smm-obs-date">Meal observation date</label>
              <input
                id="smm-obs-date"
                type="date"
                value={caseForm.observationDate}
                onChange={(e) => updateForm('observationDate', e.target.value)}
              />
            </div>

            <div className="smm-field">
              <label htmlFor="smm-cal-day">School calendar status</label>
              <select
                id="smm-cal-day"
                value={caseForm.calendarDay}
                onChange={(e) => updateForm('calendarDay', e.target.value)}
              >
                {CALENDAR_DAY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {CALENDAR_DAY_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-observed-status">What you observed</label>
              <select
                id="smm-observed-status"
                value={caseForm.observedStatus}
                onChange={(e) => updateForm('observedStatus', e.target.value)}
              >
                {MEAL_OBSERVATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {MEAL_OBSERVATION_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-school-account">School register / notice account</label>
              <select
                id="smm-school-account"
                value={caseForm.schoolAccount}
                onChange={(e) => updateForm('schoolAccount', e.target.value)}
              >
                {MEAL_OBSERVATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {SCHOOL_ACCOUNT_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-menu-source">Posted menu source</label>
              <select
                id="smm-menu-source"
                value={caseForm.menuSource}
                onChange={(e) => updateForm('menuSource', e.target.value)}
              >
                {MENU_SOURCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {MENU_SOURCE_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-menu-date">Menu effective date</label>
              <input
                id="smm-menu-date"
                type="date"
                value={caseForm.menuEffectiveDate}
                onChange={(e) => updateForm('menuEffectiveDate', e.target.value)}
              />
            </div>

            <div className="smm-field">
              <label htmlFor="smm-expected-item">Posted menu item (compare 1 item)</label>
              <select
                id="smm-expected-item"
                value={caseForm.expectedItem}
                onChange={(e) => updateForm('expectedItem', e.target.value)}
              >
                {MENU_ITEM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {MENU_ITEM_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-served-item">Corresponding item observed</label>
              <select
                id="smm-served-item"
                value={caseForm.servedItem}
                onChange={(e) => updateForm('servedItem', e.target.value)}
              >
                {MENU_ITEM_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {MENU_ITEM_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-substitution">Substitution notice</label>
              <select
                id="smm-substitution"
                value={caseForm.substitution}
                onChange={(e) => updateForm('substitution', e.target.value)}
              >
                {SUBSTITUTION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {SUBSTITUTION_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-washing">Handwashing area</label>
              <select
                id="smm-washing"
                value={caseForm.washing}
                onChange={(e) => updateForm('washing', e.target.value)}
              >
                {HYGIENE_WASHING_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {HYGIENE_WASHING_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-storage">Food covering</label>
              <select
                id="smm-storage"
                value={caseForm.storage}
                onChange={(e) => updateForm('storage', e.target.value)}
              >
                {HYGIENE_STORAGE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {HYGIENE_STORAGE_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-utensils">Serving utensils</label>
              <select
                id="smm-utensils"
                value={caseForm.utensils}
                onChange={(e) => updateForm('utensils', e.target.value)}
              >
                {HYGIENE_UTENSILS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {HYGIENE_UTENSILS_LABELS[opt]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field smm-field-wide">
              <label htmlFor="smm-notes">
                Private factual note (never include child names, staff names, phones, or Aadhaar)
              </label>
              <textarea
                id="smm-notes"
                rows={3}
                maxLength={500}
                value={caseForm.userNotes}
                onChange={(e) => updateForm('userNotes', e.target.value)}
                placeholder="Note observable facts neutrally (e.g., notice-board menu vs served item)."
              />
            </div>
          </div>

          <div className="smm-subpanel" role="status" aria-live="polite">
            <h3>Neutral Observation Assessment</h3>
            <p>
              <strong>Status: </strong>
              {observation.observationStatusLabel}
            </p>
            <p>{observation.neutralSummary}</p>
            {observation.warnings.length > 0 && (
              <ul className="smm-warn-list">
                {observation.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            )}
            <ul className="smm-plain-list">
              {observation.nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="smm-card" aria-labelledby="smm-authority-heading">
          <h2 id="smm-authority-heading">
            <Landmark size={18} aria-hidden="true" /> Responsible Authorities by Jurisdiction Tier
          </h2>
          {authorityMap.unavailableNotice && (
            <div className="smm-alert smm-alert-warn" role="status">
              <AlertTriangle size={16} aria-hidden="true" />
              <span>{authorityMap.unavailableNotice}</span>
            </div>
          )}

          <ol className="smm-authority-steps">
            {authorityMap.steps.map((step) => {
              const rec = step.record;
              const url = rec?.source?.url ? safeHttpUrl(rec.source.url) : '';
              return (
                <li key={`${step.step}-${step.stage}`} className="smm-authority-card">
                  <div className="smm-row-between">
                    <span className="smm-badge">
                      {AUTHORITY_LEVEL_LABELS[step.authorityLevel] || step.authorityLevel}
                    </span>
                    <span className={`smm-status-chip smm-status-${step.status}`}>
                      {step.status.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <h3>
                    {step.step}. {step.stage}
                  </h3>
                  <p>{step.note}</p>
                  {rec && (
                    <div className="smm-source-meta">
                      <div>
                        <strong>Official citation: </strong>
                        {rec.source.title} · {rec.source.issuingAuthority} ({rec.id})
                      </div>
                      <div>
                        Published: {rec.source.publicationDate || 'unavailable'} · Last checked:{' '}
                        {rec.source.lastVerifiedDate} ·{' '}
                        {rec.freshness?.isStale ? (
                          <strong className="smm-stale-text">STALE — {rec.freshness.reason}</strong>
                        ) : (
                          VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus
                        )}
                      </div>
                      {url && (
                        <a href={url} target="_blank" rel="noopener noreferrer" className="smm-ext-link">
                          Visit {rec.source.title} (leaves Civic Help Setu)
                          <ExternalLink size={13} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      </div>

      {/* TAB 2: OFFICIAL SOURCES, SEARCH & APPEALS */}
      <div
        id="smm-panel-sources"
        role="tabpanel"
        aria-labelledby="smm-tab-sources"
        hidden={activeTab !== 'sources'}
        className="smm-panel"
      >
        <section className="smm-card" aria-labelledby="smm-search-heading">
          <h2 id="smm-search-heading">
            <FileSearch size={18} aria-hidden="true" /> Search Authoritative Public Sources
          </h2>

          <div className="smm-form-grid">
            <div className="smm-field">
              <label htmlFor="smm-filter-query">Search phrase (plain language, authority, or topic)</label>
              <input
                id="smm-filter-query"
                type="search"
                maxLength={100}
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                placeholder="e.g., FSSAI hygiene, Jansunwai, SMC tasting"
              />
            </div>

            <div className="smm-field">
              <label htmlFor="smm-filter-id">Record ID</label>
              <input
                id="smm-filter-id"
                type="text"
                maxLength={40}
                value={filters.recordId}
                onChange={(e) => setFilters((f) => ({ ...f, recordId: e.target.value }))}
                placeholder="e.g., MDM-IN-PMPO-001"
              />
            </div>

            <div className="smm-field">
              <label htmlFor="smm-filter-state">Location / State</label>
              <select
                id="smm-filter-state"
                value={filters.state}
                onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
              >
                <option value="">All states & central</option>
                {SCHOOL_MEAL_SUPPORTED_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-filter-authority">Authority tier</label>
              <select
                id="smm-filter-authority"
                value={filters.authorityLevel}
                onChange={(e) => setFilters((f) => ({ ...f, authorityLevel: e.target.value }))}
              >
                <option value="">All 5 tiers</option>
                {AUTHORITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {AUTHORITY_LEVEL_LABELS[lvl]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-filter-category">Category</label>
              <select
                id="smm-filter-category"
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

            <div className="smm-field">
              <label htmlFor="smm-filter-status">Verification status</label>
              <select
                id="smm-filter-status"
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

            <div className="smm-field">
              <label htmlFor="smm-filter-freshness">Freshness</label>
              <select
                id="smm-filter-freshness"
                value={filters.freshnessState}
                onChange={(e) => setFilters((f) => ({ ...f, freshnessState: e.target.value }))}
              >
                <option value="">All freshness states</option>
                <option value="fresh">Within review interval</option>
                <option value="stale">Stale / expired review window</option>
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-filter-sort">Result order</label>
              <select
                id="smm-filter-sort"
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

          <div className="smm-toolbar-actions">
            <button
              type="button"
              className="smm-btn smm-btn-secondary"
              onClick={handleResetFilters}
            >
              <RotateCcw size={14} aria-hidden="true" />
              {t('schoolMealOversight.resetFilters', 'Reset filters')}
            </button>
            <span className="smm-muted" role="status" aria-live="polite">
              Showing {searchResult.totalCount} source record(s). {searchResult.rankingDescription}
            </span>
          </div>

          {searchResult.items.length === 0 ? (
            <div className="smm-alert smm-alert-warn" role="status">
              <AlertTriangle size={16} aria-hidden="true" />
              <div>
                <strong>No matching public sources.</strong> Clear search terms or reset filters to
                inspect all verified PM POSHAN, FSSAI, and State records.
              </div>
            </div>
          ) : (
            <div className="smm-source-grid">
              {searchResult.items.map((rec) => {
                const url = safeHttpUrl(rec.source.url);
                const stale = Boolean(rec.freshness?.isStale);
                return (
                  <article key={rec.id} className="smm-source-card">
                    <div className="smm-row-between">
                      <span className="smm-badge">
                        {AUTHORITY_LEVEL_LABELS[rec.authorityLevel]}
                      </span>
                      <span
                        className={`smm-status-chip ${
                          stale ? 'smm-status-stale' : `smm-status-${rec.verificationStatus}`
                        }`}
                      >
                        {stale
                          ? 'Stale — unverified for current reliance'
                          : VERIFICATION_STATUS_LABELS[rec.verificationStatus]}
                      </span>
                    </div>

                    <h3>{rec.title}</h3>
                    <p className="smm-muted smm-small">
                      <strong>Issuing authority:</strong> {rec.source.issuingAuthority} ·{' '}
                      <strong>Jurisdiction:</strong> {rec.source.jurisdiction} ·{' '}
                      <strong>ID:</strong> <code>{rec.id}</code> (v{rec.recordVersion})
                    </p>
                    <p className="smm-muted smm-small">
                      <strong>Publication date:</strong>{' '}
                      {rec.source.publicationDate || 'Unavailable'} ·{' '}
                      <strong>Last verified:</strong> {rec.source.lastVerifiedDate} (
                      {rec.freshness?.reason})
                    </p>

                    <div className="smm-separated-notes">
                      <p>
                        <strong>Official requirement: </strong>
                        {rec.officialRequirement}
                      </p>
                      <p>
                        <strong>Explanatory tip (unofficial): </strong>
                        {rec.explanatoryTip}
                      </p>
                      <p className="smm-muted smm-small">
                        <strong>Maintainer note & limitation: </strong>
                        {rec.maintainerNote} {rec.limitationNotice}
                      </p>
                    </div>

                    {url && (
                      <a href={url} target="_blank" rel="noopener noreferrer" className="smm-ext-link">
                        Official source · {rec.source.title} (leaves Civic Help Setu)
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="smm-card" aria-labelledby="smm-appeal-heading">
          <h2 id="smm-appeal-heading">
            <Flag size={18} aria-hidden="true" /> Report a Source Error or Appeal Classification
          </h2>
          <p className="smm-muted">
            Submit a zero-PII correction request if a portal link is broken or stale, or appeal an
            automated authority, availability, menu, or freshness classification. Never include child
            or family identities.
          </p>

          <form onSubmit={handleCorrectionSubmit} className="smm-form-grid">
            <div className="smm-field">
              <label htmlFor="smm-sub-kind">Request type</label>
              <select
                id="smm-sub-kind"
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

            {submissionKind === 'classification_appeal' && (
              <div className="smm-field">
                <label htmlFor="smm-appeal-target">Automated output being appealed</label>
                <select
                  id="smm-appeal-target"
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
            )}

            <div className="smm-field">
              <label htmlFor="smm-cor-record">Related source record</label>
              <select
                id="smm-cor-record"
                value={correctionRecordId}
                onChange={(e) => setCorrectionRecordId(e.target.value)}
              >
                {submissionKind === 'classification_appeal' && (
                  <option value="CASE-CLASSIFICATION">CASE-CLASSIFICATION (Automated workflow advice)</option>
                )}
                {catalogRecords.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.id} — {rec.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field">
              <label htmlFor="smm-cor-reason">Issue category</label>
              <select
                id="smm-cor-reason"
                value={correctionReason}
                onChange={(e) => setCorrectionReason(e.target.value)}
              >
                {CORRECTION_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {CORRECTION_REASON_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div className="smm-field smm-field-wide">
              <label htmlFor="smm-cor-url">Suggested official HTTPS URL (optional)</label>
              <input
                id="smm-cor-url"
                type="url"
                value={correctionUrl}
                onChange={(e) => setCorrectionUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>

            <div className="smm-field smm-field-wide">
              <label htmlFor="smm-cor-note">Explanation (min 10 chars, zero PII)</label>
              <textarea
                id="smm-cor-note"
                rows={3}
                required
                minLength={10}
                maxLength={400}
                value={correctionNote}
                onChange={(e) => setCorrectionNote(e.target.value)}
                placeholder="Describe what link, jurisdiction, or classification needs review."
              />
            </div>

            <div className="smm-field smm-field-wide">
              <button
                type="submit"
                className="smm-btn smm-btn-primary"
                disabled={correctionSubmitting || correctionNote.trim().length < 10}
              >
                {correctionSubmitting ? 'Submitting…' : 'Submit Non-Identifying Review Request'}
              </button>
            </div>
          </form>

          {correctionStatus && (
            <div
              className={`smm-alert ${correctionStatus.ok ? 'smm-alert-ok' : 'smm-alert-error'}`}
              role="status"
            >
              <span>{correctionStatus.text}</span>
            </div>
          )}
        </section>

        <SchoolMealSourceReviewQueue onCatalogUpdated={refreshCatalog} />
      </div>

      {/* TAB 3: PRIVATE EVIDENCE & CHECKLIST */}
      <div
        id="smm-panel-evidence"
        role="tabpanel"
        aria-labelledby="smm-tab-evidence"
        hidden={activeTab !== 'evidence'}
        className="smm-panel"
      >
        <Checklist
          checkedIds={checkedIds}
          onToggleChecklist={(id, val) => {
            setCheckedIds((prev) => ({ ...prev, [id]: val }));
            setReviewConfirmed(false);
          }}
          evidenceItems={evidenceItems}
          evidenceError={evidenceError}
          onUploadFiles={handleEvidenceUpload}
          onRemoveEvidence={removeEvidence}
          processEvents={processEvents}
          onUpdateEvents={(next) => updateForm('processEvents', next)}
          onAnnounce={announce}
        />
      </div>

      {/* TAB 4: EDITABLE SUMMARY, EXPORT & REVIEW */}
      <div
        id="smm-panel-summary"
        role="tabpanel"
        aria-labelledby="smm-tab-summary"
        hidden={activeTab !== 'summary'}
        className="smm-panel"
      >
        <section
          className="smm-card smm-summary-card"
          data-reviewed={reviewConfirmed}
          aria-labelledby="smm-summary-heading"
        >
          <h2 id="smm-summary-heading">Editable Structured Summary & Official Citations</h2>
          <p className="smm-muted">
            Review and edit every field before copying, downloading, or printing. Official source
            titles, URLs, verification dates, and non-submission notices are preserved automatically.
            Downloads are readable by anyone with access to the file.
          </p>

          <div className="smm-field">
            <label htmlFor="smm-summary-textarea">
              Editable summary (must confirm review below before copying or exporting)
            </label>
            <textarea
              id="smm-summary-textarea"
              rows={16}
              value={effectiveSummary}
              onChange={(e) => {
                setSummaryDraft(e.target.value);
                setSummaryEdited(true);
                setReviewConfirmed(false);
              }}
              onCopy={(e) => {
                if (!reviewConfirmed) {
                  e.preventDefault();
                  announce('Confirm the review checkbox before copying this summary.');
                }
              }}
            />
          </div>

          <div className="smm-toolbar-actions">
            <button
              type="button"
              className="smm-btn smm-btn-secondary"
              onClick={() => {
                setSummaryEdited(false);
                setSummaryDraft('');
                setReviewConfirmed(false);
                announce('Summary regenerated from current form and official references.');
              }}
            >
              Regenerate from Current Form
            </button>
          </div>

          <label htmlFor="smm-review-confirm" className="smm-check-row smm-review-gate">
            <input
              id="smm-review-confirm"
              type="checkbox"
              checked={reviewConfirmed}
              onChange={(e) => setReviewConfirmed(e.target.checked)}
            />
            <span>
              <CheckCircle2 size={15} aria-hidden="true" />{' '}
              I reviewed and edited this summary, verified current official references, and removed
              student, staff, or family identifiers.
            </span>
          </label>

          <div className="smm-toolbar-actions">
            <button
              type="button"
              className="smm-btn smm-btn-primary"
              disabled={!reviewConfirmed}
              onClick={handleCopySummary}
            >
              <Copy size={15} aria-hidden="true" />
              Copy Summary
            </button>

            <button
              type="button"
              className="smm-btn smm-btn-primary"
              disabled={!reviewConfirmed}
              onClick={handleDownloadTxt}
            >
              <Download size={15} aria-hidden="true" />
              Download Summary (.txt)
            </button>

            <button
              type="button"
              className="smm-btn smm-btn-secondary"
              disabled={!reviewConfirmed}
              onClick={handleDownloadJson}
            >
              <ClipboardCheck size={15} aria-hidden="true" />
              Save Checklist (.json)
            </button>

            <button
              type="button"
              className="smm-btn smm-btn-secondary"
              disabled={!reviewConfirmed}
              onClick={() => {
                if (typeof window?.print === 'function') window.print();
              }}
            >
              <Printer size={15} aria-hidden="true" />
              Print Reviewed Summary
            </button>
          </div>

          <div className="smm-subpanel">
            <h3>Restore a Saved Checklist JSON</h3>
            <p className="smm-muted smm-small">
              Restoring checks schema version and discards saved references so official sources are
              refreshed from the live catalog.
            </p>
            <label htmlFor="smm-import-json">Select checklist JSON file (max 16 KB)</label>
            <input
              ref={importInputRef}
              id="smm-import-json"
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
