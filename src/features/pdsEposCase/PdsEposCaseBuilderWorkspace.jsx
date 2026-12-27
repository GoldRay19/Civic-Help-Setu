import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import StandardPageHeader from '../../components/common/StandardPageHeader';
import UntranslatedBadge from '../../components/common/UntranslatedBadge';
import { useLanguage } from '../../context/LanguageContext';
import { useOptionalAuth } from '../../context/AuthContext';
import { useNetwork } from '../../context/NetworkContext';
import {
  AUTH_FAILURE_MODE_LABELS,
  AUTH_FAILURE_MODES,
  AUTHORITY_LEVEL_LABELS,
  AUTHORITY_LEVELS,
  CARD_CATEGORY_LABELS,
  CARD_CATEGORIES,
  CASE_ISSUE_LABELS,
  CASE_ISSUE_TYPES,
  CORRECTION_REASON_LABELS,
  CORRECTION_REASONS,
  DEFAULT_CHECKLIST_TEMPLATE,
  EVIDENCE_POLICY,
  FALLBACK_OFFERED_LABELS,
  FALLBACK_OFFERED_OPTIONS,
  PORTABILITY_SCOPE_LABELS,
  PORTABILITY_SCOPES,
  PDS_PROCESS_ACTOR_LABELS,
  PDS_PROCESS_ACTORS,
  PDS_PROCESS_EVENT_LIMITS,
  PDS_PROCESS_STAGE_LABELS,
  PDS_PROCESS_STAGES,
  PRIVACY_AND_BOUNDARY_NOTICES,
  RECORD_CATEGORY_LABELS,
  RECORD_CATEGORIES,
  SORT_OPTION_LABELS,
  SORT_OPTIONS,
  VERIFICATION_STATUS_LABELS,
  VERIFICATION_STATUSES,
} from '../../constants/pdsEposCase';
import {
  PDS_EPOS_SOURCE_CATALOG,
  PDS_EPOS_SUPPORTED_STATES,
} from '../../data/pdsEposSourceCatalog';
import {
  evaluateRationDiscrepancy,
  addPdsProcessEvent,
  generateCaseSummary,
  getPdsEposCatalog,
  mapCaseToAuthorities,
  scanForSensitiveInput,
  searchPdsEposRecords,
  sortPdsProcessEvents,
} from '../../services/pdsEposCaseEngine';
import {
  buildJsonChecklistExport,
  clearPrivateDraft,
  loadPrivateDraft,
  savePrivateDraft,
  triggerSafeDownload,
  validateAndPrepareEvidenceFile,
} from '../../services/pdsEposEvidenceService';
import {
  fetchPdsEposCatalog,
  submitPdsEposCorrection,
} from '../../services/pdsEposCaseClient';
import { safeHttpUrl } from '../../utils/safeContent';
import PdsEposSourceReviewQueue from './PdsEposSourceReviewQueue';
import './pdsEposCase.css';

const TABS = [
  { id: 'builder', label: '1. Case Builder & Routes' },
  { id: 'sources', label: '2. Official Sources & Search' },
  { id: 'evidence', label: '3. Evidence, Process History & Checklist' },
  { id: 'summary', label: '4. Summary, Export & Review' },
];

const INITIAL_FORM = {
  issueType: 'not_selected',
  state: 'Delhi',
  destinationState: '',
  districtOrCircle: '',
  incidentDate: '',
  followUpDate: '',
  cardCategory: 'unsure',
  portabilityScope: 'same_fps',
  authFailureMode: 'not_applicable',
  fallbackOffered: 'unknown',
  receiptIssued: 'unknown',
  expectedKg: '',
  receivedKg: '',
  expectedAmount: '',
  chargedAmount: '',
  errorMessage: '',
  userNotes: '',
  processEvents: [],
};

const EMPTY_PROCESS_EVENT = {
  date: '',
  stage: 'shop_visit_recorded',
  actor: 'resident_note',
  note: '',
  relatedEventId: '',
};

const STATE_OPTIONS = [...PDS_EPOS_SUPPORTED_STATES, 'Other / Unlisted State or UT'];

export default function PdsEposCaseBuilderWorkspace({
  initialTab = 'builder',
  skipLiveFetch = false,
} = {}) {
  const { t } = useLanguage();
  const auth = useOptionalAuth();
  const network = useNetwork();
  const userId = auth?.user?.id || null;
  const isOnline = network?.isOnline ?? true;

  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);

  const [catalogRecords, setCatalogRecords] = useState(() =>
    getPdsEposCatalog({ records: PDS_EPOS_SOURCE_CATALOG })
  );
  const [catalogLoadState, setCatalogLoadState] = useState(skipLiveFetch ? 'partial_offline' : 'loading'); // loading | live | partial_offline | network_error | server_error
  const [catalogNotice, setCatalogNotice] = useState('');

  const [caseForm, setCaseForm] = useState(INITIAL_FORM);
  const [checkedIds, setCheckedIds] = useState({});
  const [evidenceItems, setEvidenceItems] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');

  const [summaryDraft, setSummaryDraft] = useState('');
  const [summaryEdited, setSummaryEdited] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const [announcement, setAnnouncement] = useState('');

  // Filters state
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

  // Public correction form state
  const [correctionRecordId, setCorrectionRecordId] = useState('PDS-IN-NFSA-001');
  const [correctionReason, setCorrectionReason] = useState('outdated_portal_process');
  const [correctionNote, setCorrectionNote] = useState('');
  const [correctionUrl, setCorrectionUrl] = useState('');
  const [correctionStatus, setCorrectionStatus] = useState(null);
  const [correctionSubmitting, setCorrectionSubmitting] = useState(false);
  const [processEventDraft, setProcessEventDraft] = useState(EMPTY_PROCESS_EVENT);
  const [processEventError, setProcessEventError] = useState('');

  const announce = useCallback((msg) => {
    setAnnouncement(msg);
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (!isOnline) {
      setCatalogRecords(getPdsEposCatalog({ records: PDS_EPOS_SOURCE_CATALOG }));
      setCatalogLoadState('partial_offline');
      setCatalogNotice('You appear offline. Showing bundled official source catalog; live maintainer review status is unavailable.');
      return;
    }
    setCatalogLoadState('loading');
    setCatalogNotice('');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const data = await fetchPdsEposCatalog({ signal: controller.signal });
      if (Array.isArray(data?.items) && data.items.length > 0) {
        setCatalogRecords(data.items);
        setCatalogLoadState(data.liveReviewStatus === 'connected' ? 'live' : 'partial_offline');
        setCatalogNotice(
          data.liveReviewStatus === 'connected'
            ? `Loaded ${data.items.length} catalog records with live review status.`
            : 'Loaded catalog records; live review overlay is currently unavailable.'
        );
      } else {
        setCatalogRecords(getPdsEposCatalog({ records: PDS_EPOS_SOURCE_CATALOG }));
        setCatalogLoadState('partial_offline');
        setCatalogNotice('Remote catalog returned partial data. Using bundled authoritative baseline.');
      }
    } catch (err) {
      setCatalogRecords(getPdsEposCatalog({ records: PDS_EPOS_SOURCE_CATALOG }));
      if (err?.status >= 500) {
        setCatalogLoadState('server_error');
        setCatalogNotice(`Server error (${err.status}) fetching live overlay. Bundled source catalog remains usable.`);
      } else {
        setCatalogLoadState('network_error');
        setCatalogNotice('Network issue contacting live review service. Bundled source catalog remains usable.');
      }
    } finally {
      clearTimeout(timer);
    }
  }, [isOnline]);

  useEffect(() => {
    if (!skipLiveFetch) refreshCatalog();
  }, [refreshCatalog, skipLiveFetch]);

  // Load scoped draft when auth user changes
  useEffect(() => {
    const saved = loadPrivateDraft(userId);
    if (saved) {
      setCaseForm((prev) => ({ ...prev, ...(saved.caseForm || {}) }));
      setCheckedIds(saved.checkedIds || {});
      setEvidenceItems(saved.evidenceItems || []);
      if (saved.customSummary) {
        setSummaryDraft(saved.customSummary);
        setSummaryEdited(true);
      }
      announce('Loaded saved private draft for your browser session.');
    }
    return () => {
      // Clear any object URLs created for image previews on unmount/scope switch
    };
  }, [userId, announce]);

  const observation = useMemo(() => evaluateRationDiscrepancy(caseForm), [caseForm]);

  const authorityMap = useMemo(
    () =>
      mapCaseToAuthorities({
        issueType: caseForm.issueType,
        state: caseForm.state,
        portabilityScope: caseForm.portabilityScope,
        records: catalogRecords,
      }),
    [caseForm.issueType, caseForm.state, caseForm.portabilityScope, catalogRecords]
  );

  const searchResult = useMemo(
    () => searchPdsEposRecords(catalogRecords, filters),
    [catalogRecords, filters]
  );

  const sensitiveWarning = useMemo(() => {
    const timelineNotes = Array.isArray(caseForm.processEvents)
      ? caseForm.processEvents.map((event) => event?.note || '').join('\n')
      : '';
    const combined = `${caseForm.errorMessage}\n${caseForm.userNotes}\n${caseForm.districtOrCircle}\n${timelineNotes}\n${summaryDraft}`;
    return scanForSensitiveInput(combined);
  }, [caseForm.errorMessage, caseForm.userNotes, caseForm.districtOrCircle, caseForm.processEvents, summaryDraft]);

  const generatedSummary = useMemo(
    () =>
      generateCaseSummary({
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
  const processEvents = sortPdsProcessEvents(
    Array.isArray(caseForm.processEvents) ? caseForm.processEvents : [],
  );

  const updateForm = (field, value) => {
    setCaseForm((prev) => ({ ...prev, [field]: value }));
    setReviewConfirmed(false);
  };

  const updateProcessEventDraft = (patch) => {
    setProcessEventDraft((prev) => ({ ...prev, ...patch }));
    setProcessEventError('');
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
    if (files.length === 0) return;

    if (evidenceItems.length + files.length > EVIDENCE_POLICY.maxFilesPerDraft) {
      setEvidenceError(`Maximum ${EVIDENCE_POLICY.maxFilesPerDraft} files allowed per draft.`);
      return;
    }

    const errors = [];
    const added = [];
    for (const file of files) {
      const result = await validateAndPrepareEvidenceFile(file);
      if (!result.ok) {
        errors.push(`${file.name}: ${result.errors.join(' ')}`);
      } else {
        added.push(result.item);
      }
    }
    if (added.length > 0) {
      setEvidenceItems((prev) => [...prev, ...added]);
      setReviewConfirmed(false);
      announce(`Added ${added.length} validated evidence item(s) locally.`);
    }
    if (errors.length > 0) {
      setEvidenceError(errors.join(' | '));
      announce(`Rejected unsupported evidence file: ${errors[0]}`);
    }
  };

  const removeEvidence = (id) => {
    setEvidenceItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.previewUrl && typeof URL?.revokeObjectURL === 'function') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => i.id !== id);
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
    if (res.ok) {
      announce(`Private draft saved locally (${userId ? 'account-scoped' : 'guest session'}).`);
    } else {
      announce(`Could not save draft: ${res.error}`);
    }
  };

  const handleClearDraft = () => {
    clearPrivateDraft(userId);
    setCaseForm(INITIAL_FORM);
    setCheckedIds({});
    setEvidenceItems([]);
    setSummaryDraft('');
    setSummaryEdited(false);
    setReviewConfirmed(false);
    setProcessEventDraft(EMPTY_PROCESS_EVENT);
    setProcessEventError('');
    announce('Saved local draft cleared.');
  };

  const handleAddProcessEvent = () => {
    const result = addPdsProcessEvent(processEvents, processEventDraft);
    if (!result.valid) {
      setProcessEventError(result.errors.join(' '));
      announce(result.errors.join(' '));
      return;
    }
    updateForm('processEvents', result.events);
    setProcessEventDraft(EMPTY_PROCESS_EVENT);
    setProcessEventError('');
    announce('User-entered process-history event added to the private draft.');
  };

  const handleRemoveProcessEvent = (id) => {
    const events = processEvents
      .filter((event) => event.id !== id)
      .map((event) => (event.relatedEventId === id ? { ...event, relatedEventId: null } : event));
    updateForm('processEvents', events);
    announce('Timeline entry removed. Related entries remain and are no longer linked to it.');
  };

  const handleCopySummary = async () => {
    if (!reviewConfirmed) return;
    try {
      await navigator.clipboard.writeText(effectiveSummary);
      announce('Reviewed summary copied to clipboard.');
    } catch {
      announce('Clipboard unavailable. Use Download TXT to save your reviewed summary.');
    }
  };

  const handleDownloadTxt = () => {
    if (!reviewConfirmed) return;
    triggerSafeDownload(effectiveSummary, 'pds-epos-ration-denial-case-summary.txt', 'text/plain;charset=utf-8');
    announce('Downloaded reviewed TXT summary preserving source context.');
  };

  const handleDownloadJson = () => {
    if (!reviewConfirmed) return;
    const json = buildJsonChecklistExport({
      caseForm,
      observation,
      authorityMap,
      checklistItems: DEFAULT_CHECKLIST_TEMPLATE,
      checkedIds,
      evidenceItems,
      summaryText: effectiveSummary,
    });
    triggerSafeDownload(json, 'pds-epos-ration-denial-case-summary.json', 'application/json;charset=utf-8');
    announce('Downloaded reviewed JSON checklist preserving source context.');
  };

  const handlePrint = () => {
    if (!reviewConfirmed || typeof window === 'undefined') return;
    window.print();
  };

  const handleCorrectionSubmit = async (event) => {
    event.preventDefault();
    setCorrectionSubmitting(true);
    setCorrectionStatus(null);
    try {
      const res = await submitPdsEposCorrection({
        recordId: correctionRecordId,
        reason: correctionReason,
        note: correctionNote,
        suggestedUrl: correctionUrl || undefined,
      });
      setCorrectionStatus({ ok: true, message: `${res.message} Receipt: ${res.receiptCode}` });
      setCorrectionNote('');
      setCorrectionUrl('');
      announce(`Correction queued with receipt ${res.receiptCode}.`);
    } catch (err) {
      setCorrectionStatus({ ok: false, message: err?.message || 'Unable to submit correction request.' });
      announce(`Correction submission error: ${err?.message || 'error'}`);
    } finally {
      setCorrectionSubmitting(false);
    }
  };

  const resetFilters = () => {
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
    announce('All search filters reset.');
  };

  const completedChecklistCount = DEFAULT_CHECKLIST_TEMPLATE.filter((item) => checkedIds[item.id]).length;

  return (
    <div className="pds-epos-root">
      <StandardPageHeader
        eyebrow={t('pdsEposCaseBuilder.eyebrow', 'NFSA / PDS Documentation Workspace')}
        eyebrowIcon={<ShieldCheck size={16} aria-hidden="true" />}
        title={t(
          'pdsEntitlementDealer.title',
          'PDS Entitlement Exception & Dealer Grievance Evidence Workspace'
        )}
        subtitle={t(
          'pdsEntitlementDealer.subtitle',
          'Organize entitlement exceptions, shop interactions, notices, acknowledgement history, evidence, and official grievance routes without uploading personal files to our servers.'
        )}
        badgeText={t('pdsEposCaseBuilder.badge', 'No account required · Local-only evidence')}
        badgeType="accent"
        align="left"
      />

      <UntranslatedBadge />

      <div className="pds-epos-banner pds-epos-banner--warn" role="note">
        <AlertTriangle size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
        <div>
          <strong>Independent Preparation Tool:</strong> {PRIVACY_AND_BOUNDARY_NOTICES.nonSubmission}{' '}
          {PRIVACY_AND_BOUNDARY_NOTICES.noSensitiveData}
        </div>
      </div>

      {catalogLoadState !== 'live' && catalogNotice && (
        <div
          className={`pds-epos-banner ${
            catalogLoadState === 'loading' ? '' : 'pds-epos-banner--warn'
          }`}
          role="status"
          aria-live="polite"
        >
          <span>{catalogNotice}</span>
          {catalogLoadState !== 'loading' && (
            <button type="button" className="pds-epos-btn pds-epos-no-print" onClick={refreshCatalog}>
              Retry live check
            </button>
          )}
        </div>
      )}

      {sensitiveWarning.hasSensitiveData && (
        <div className="pds-epos-banner pds-epos-banner--error" role="alert">
          <ShieldAlert size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
          <div>
            <strong>Possible sensitive personal data detected:</strong>{' '}
            {sensitiveWarning.findings.map((f) => f.label).join(', ')}. Please redact before saving,
            copying, or sharing.
          </div>
        </div>
      )}

      <div role="status" aria-live="polite" className="pds-epos-sr-only">
        {announcement}
      </div>

      {/* Tab Navigation */}
      <div
        className="pds-epos-tablist pds-epos-no-print"
        role="tablist"
        aria-label="PDS ePoS case builder sections"
      >
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            id={`pds-tab-${tab.id}`}
            type="button"
            role="tab"
            className="pds-epos-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pds-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CASE BUILDER & AUTHORITY MAPPING */}
      {activeTab === 'builder' && (
        <div
          id="pds-panel-builder"
          role="tabpanel"
          aria-labelledby="pds-tab-builder"
          className="pds-epos-root"
        >
          <section className="pds-epos-card" aria-labelledby="pds-intake-heading">
            <h2 id="pds-intake-heading">Incident Details (Reported Observation Only)</h2>
            <p className="pds-epos-muted">{PRIVACY_AND_BOUNDARY_NOTICES.neutralObservation}</p>

            <div className="pds-epos-grid pds-epos-grid--2">
              <div className="pds-epos-field">
                <label htmlFor="pds-issue-type">Primary issue category</label>
                <select
                  id="pds-issue-type"
                  className="pds-epos-select"
                  value={caseForm.issueType}
                  onChange={(e) => updateForm('issueType', e.target.value)}
                >
                  {CASE_ISSUE_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {CASE_ISSUE_LABELS[type]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-state">Home / Issuing State or UT</label>
                <select
                  id="pds-state"
                  className="pds-epos-select"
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

              <div className="pds-epos-field">
                <label htmlFor="pds-portability">Portability scope (ONORC)</label>
                <select
                  id="pds-portability"
                  className="pds-epos-select"
                  value={caseForm.portabilityScope}
                  onChange={(e) => updateForm('portabilityScope', e.target.value)}
                >
                  {PORTABILITY_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {PORTABILITY_SCOPE_LABELS[scope]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-dest-state">Destination State / UT (if inter-state)</label>
                <input
                  id="pds-dest-state"
                  type="text"
                  className="pds-epos-input"
                  value={caseForm.destinationState}
                  onChange={(e) => updateForm('destinationState', e.target.value)}
                  placeholder="Optional — only if attempting portability"
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-auth-mode">ePoS / authentication failure mode</label>
                <select
                  id="pds-auth-mode"
                  className="pds-epos-select"
                  value={caseForm.authFailureMode}
                  onChange={(e) => updateForm('authFailureMode', e.target.value)}
                >
                  {AUTH_FAILURE_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {AUTH_FAILURE_MODE_LABELS[mode]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-fallback">Fallback method offered at counter</label>
                <select
                  id="pds-fallback"
                  className="pds-epos-select"
                  value={caseForm.fallbackOffered}
                  onChange={(e) => updateForm('fallbackOffered', e.target.value)}
                >
                  {FALLBACK_OFFERED_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {FALLBACK_OFFERED_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-card-category">Ration card category</label>
                <select
                  id="pds-card-category"
                  className="pds-epos-select"
                  value={caseForm.cardCategory}
                  onChange={(e) => updateForm('cardCategory', e.target.value)}
                >
                  {CARD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CARD_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-receipt-issued">Was an ePoS slip / receipt issued?</label>
                <select
                  id="pds-receipt-issued"
                  className="pds-epos-select"
                  value={caseForm.receiptIssued}
                  onChange={(e) => updateForm('receiptIssued', e.target.value)}
                >
                  <option value="no">No receipt issued</option>
                  <option value="yes">Yes — receipt issued</option>
                  <option value="mismatched">Yes — details do not match</option>
                  <option value="unknown">Not sure</option>
                </select>
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-incident-date">Incident date</label>
                <input
                  id="pds-incident-date"
                  type="date"
                  className="pds-epos-input"
                  value={caseForm.incidentDate}
                  onChange={(e) => updateForm('incidentDate', e.target.value)}
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-followup-date">Follow-up target date</label>
                <input
                  id="pds-followup-date"
                  type="date"
                  className="pds-epos-input"
                  value={caseForm.followUpDate}
                  onChange={(e) => updateForm('followUpDate', e.target.value)}
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-expected-kg">Expected quantity (kg, optional)</label>
                <input
                  id="pds-expected-kg"
                  type="number"
                  min="0"
                  step="0.1"
                  className="pds-epos-input"
                  value={caseForm.expectedKg}
                  onChange={(e) => updateForm('expectedKg', e.target.value)}
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-received-kg">Received quantity (kg, optional)</label>
                <input
                  id="pds-received-kg"
                  type="number"
                  min="0"
                  step="0.1"
                  className="pds-epos-input"
                  value={caseForm.receivedKg}
                  onChange={(e) => updateForm('receivedKg', e.target.value)}
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-expected-amt">Expected amount (₹, optional)</label>
                <input
                  id="pds-expected-amt"
                  type="number"
                  min="0"
                  step="1"
                  className="pds-epos-input"
                  value={caseForm.expectedAmount}
                  onChange={(e) => updateForm('expectedAmount', e.target.value)}
                />
              </div>

              <div className="pds-epos-field">
                <label htmlFor="pds-charged-amt">Amount requested/charged (₹, optional)</label>
                <input
                  id="pds-charged-amt"
                  type="number"
                  min="0"
                  step="1"
                  className="pds-epos-input"
                  value={caseForm.chargedAmount}
                  onChange={(e) => updateForm('chargedAmount', e.target.value)}
                />
              </div>
            </div>

            <div className="pds-epos-field">
              <label htmlFor="pds-error-msg">ePoS error wording (omit Aadhaar/card numbers)</label>
              <input
                id="pds-error-msg"
                type="text"
                className="pds-epos-input"
                value={caseForm.errorMessage}
                onChange={(e) => updateForm('errorMessage', e.target.value)}
                placeholder="e.g., Auth Error 300 — biometric mismatch"
              />
            </div>

            <div className="pds-epos-field">
              <label htmlFor="pds-district-circle">District / Circle / Block label (optional, non-identifying)</label>
              <input
                id="pds-district-circle"
                type="text"
                className="pds-epos-input"
                value={caseForm.districtOrCircle}
                onChange={(e) => updateForm('districtOrCircle', e.target.value)}
                placeholder="Do not enter home address or shop owner name"
              />
            </div>
          </section>

          {/* Neutral Observation Output */}
          <section className="pds-epos-card" aria-labelledby="pds-observation-heading">
            <h2 id="pds-observation-heading">Structured Observation ({observation.classificationLabel})</h2>
            <ul>
              {observation.observations.map((obs) => (
                <li key={obs}>{obs}</li>
              ))}
            </ul>
            {observation.caveats.map((cav) => (
              <p key={cav} className="pds-epos-muted">
                Note: {cav}
              </p>
            ))}
          </section>

          {/* Step-by-Step Authority Mapping */}
          <section className="pds-epos-card" aria-labelledby="pds-authority-map-heading">
            <h2 id="pds-authority-map-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Landmark size={18} aria-hidden="true" />
              Official Authority Route Map
            </h2>
            {authorityMap.unavailableNotice && (
              <div className="pds-epos-banner pds-epos-banner--warn" role="status">
                <span>{authorityMap.unavailableNotice}</span>
              </div>
            )}
            <p className="pds-epos-muted">{PRIVACY_AND_BOUNDARY_NOTICES.externalLinks}</p>
            <div className="pds-epos-grid">
              {authorityMap.steps.map((step) => {
                const href = safeHttpUrl(step.record?.source?.url || '');
                return (
                  <article key={`${step.step}-${step.stage}`} className="pds-epos-card">
                    <div className="pds-epos-badges">
                      <span className="pds-epos-badge">Step {step.step}</span>
                      <span className="pds-epos-badge">
                        {AUTHORITY_LEVEL_LABELS[step.authorityLevel] || step.authorityLevel}
                      </span>
                      {step.record && (
                        <span className={`pds-epos-badge pds-epos-badge--${step.record.verificationStatus}`}>
                          {VERIFICATION_STATUS_LABELS[step.record.verificationStatus] || step.record.verificationStatus}
                        </span>
                      )}
                      {step.record?.freshness?.isStale && (
                        <span className="pds-epos-badge pds-epos-badge--stale">Stale — verify before relying</span>
                      )}
                    </div>
                    <h3>{step.stage}</h3>
                    <p className="pds-epos-muted">{step.note}</p>
                    {step.record && (
                      <div className="pds-epos-muted">
                        <strong>{step.record.source.title}</strong> · {step.record.source.issuingAuthority} ·{' '}
                        {step.record.source.jurisdiction} · Published:{' '}
                        {step.record.source.publicationDate || 'Not stated'} · Effective:{' '}
                        {step.record.source.effectiveDate || 'Not stated'} · Last verified:{' '}
                        {step.record.source.lastVerifiedDate || 'Unknown'}
                      </div>
                    )}
                    {href && (
                      <a
                        className="pds-epos-link"
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Visit official destination (leaves Civic Help Setu)
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: OFFICIAL SOURCES & SEARCH */}
      {activeTab === 'sources' && (
        <div
          id="pds-panel-sources"
          role="tabpanel"
          aria-labelledby="pds-tab-sources"
          className="pds-epos-root"
        >
          <section className="pds-epos-card" aria-labelledby="pds-search-heading">
            <h2 id="pds-search-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <FileSearch size={18} aria-hidden="true" />
              Search Official Sources & Grievance Channels
            </h2>
            <p className="pds-epos-muted">{PRIVACY_AND_BOUNDARY_NOTICES.eligibilityBoundary}</p>

            <div className="pds-epos-grid pds-epos-grid--3">
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-query">Plain-language phrase</label>
                <input
                  id="pds-filter-query"
                  type="search"
                  className="pds-epos-input"
                  value={filters.query}
                  onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                  placeholder="e.g., ONORC, biometric, 14445, DGRO"
                />
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-id">Record ID</label>
                <input
                  id="pds-filter-id"
                  type="text"
                  className="pds-epos-input"
                  value={filters.recordId}
                  onChange={(e) => setFilters((p) => ({ ...p, recordId: e.target.value }))}
                  placeholder="e.g., PDS-IN-IMPDS-004"
                />
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-authority">Authority level</label>
                <select
                  id="pds-filter-authority"
                  className="pds-epos-select"
                  value={filters.authorityLevel}
                  onChange={(e) => setFilters((p) => ({ ...p, authorityLevel: e.target.value }))}
                >
                  <option value="">All authorities</option>
                  {AUTHORITY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {AUTHORITY_LEVEL_LABELS[lvl]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-state">Location / State</label>
                <select
                  id="pds-filter-state"
                  className="pds-epos-select"
                  value={filters.state}
                  onChange={(e) => setFilters((p) => ({ ...p, state: e.target.value }))}
                >
                  <option value="">All locations</option>
                  {PDS_EPOS_SUPPORTED_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-category">Category</label>
                <select
                  id="pds-filter-category"
                  className="pds-epos-select"
                  value={filters.category}
                  onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value }))}
                >
                  <option value="">All categories</option>
                  {RECORD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {RECORD_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-status">Verification status</label>
                <select
                  id="pds-filter-status"
                  className="pds-epos-select"
                  value={filters.verificationStatus}
                  onChange={(e) => setFilters((p) => ({ ...p, verificationStatus: e.target.value }))}
                >
                  <option value="">All statuses</option>
                  {VERIFICATION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {VERIFICATION_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-filter-sort">Sort order</label>
                <select
                  id="pds-filter-sort"
                  className="pds-epos-select"
                  value={filters.sortBy}
                  onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value }))}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {SORT_OPTION_LABELS[opt]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pds-epos-actions">
              <button type="button" className="pds-epos-btn" onClick={resetFilters}>
                <RotateCcw size={14} aria-hidden="true" />
                Reset filters
              </button>
              <span className="pds-epos-muted">
                Showing {searchResult.totalCount} of {catalogRecords.length} record(s)
              </span>
            </div>

            {searchResult.activeFilters.length > 0 && (
              <div className="pds-epos-chips" aria-label="Active filters">
                {searchResult.activeFilters.map((af) => (
                  <span key={af.key} className="pds-epos-chip">
                    {af.label}
                  </span>
                ))}
              </div>
            )}
          </section>

          {searchResult.totalCount === 0 ? (
            <section className="pds-epos-card" role="status">
              <h3>No matching official sources</h3>
              <p className="pds-epos-muted">
                Try clearing a filter or searching by a broader term such as &quot;NFSA&quot;, &quot;ONORC&quot;, or &quot;DGRO&quot;.
              </p>
            </section>
          ) : (
            <div className="pds-epos-grid">
              {searchResult.items.map((rec) => {
                const href = safeHttpUrl(rec.source?.url || '');
                return (
                  <article key={rec.id} className="pds-epos-card">
                    <div className="pds-epos-badges">
                      <span className="pds-epos-badge">{rec.id}</span>
                      <span className="pds-epos-badge">
                        {AUTHORITY_LEVEL_LABELS[rec.authorityLevel] || rec.authorityLevel}
                      </span>
                      <span className={`pds-epos-badge pds-epos-badge--${rec.verificationStatus}`}>
                        {VERIFICATION_STATUS_LABELS[rec.verificationStatus] || rec.verificationStatus}
                      </span>
                      {rec.freshness?.isStale && (
                        <span className="pds-epos-badge pds-epos-badge--stale">
                          Stale ({rec.freshness.freshnessState})
                        </span>
                      )}
                      {!rec.freshness?.canPresentAsCurrentVerified && (
                        <span className="pds-epos-badge pds-epos-badge--conflicting">
                          Not presented as current verified fact
                        </span>
                      )}
                    </div>

                    <h3>{rec.title}</h3>
                    <p className="pds-epos-muted">
                      <strong>Source:</strong> {rec.source.title} · <strong>Issuing authority:</strong>{' '}
                      {rec.source.issuingAuthority} · <strong>Jurisdiction:</strong> {rec.source.jurisdiction} ·{' '}
                      <strong>Published:</strong> {rec.source.publicationDate || 'Not stated'} ·{' '}
                      <strong>Effective:</strong> {rec.source.effectiveDate || 'Not stated'} ·{' '}
                      <strong>Last verified:</strong> {rec.source.lastVerifiedDate || 'Unknown'}
                    </p>

                    <div className="pds-epos-split-block pds-epos-split-block--official">
                      <strong>Official requirement:</strong> {rec.officialRequirement}
                    </div>
                    <div className="pds-epos-split-block pds-epos-split-block--tip">
                      <strong>Explanatory tip:</strong> {rec.explanatoryTip}
                    </div>
                    <div className="pds-epos-split-block pds-epos-split-block--maintainer">
                      <strong>Maintainer note:</strong> {rec.maintainerNote}
                    </div>

                    <p className="pds-epos-muted">
                      <strong>Match explanation:</strong> {rec.matchExplanation}
                    </p>

                    <div className="pds-epos-actions">
                      {href && (
                        <a className="pds-epos-link" href={href} target="_blank" rel="noopener noreferrer">
                          Official portal (leaves Civic Help Setu)
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      )}
                      <button
                        type="button"
                        className="pds-epos-btn pds-epos-no-print"
                        onClick={() => {
                          setCorrectionRecordId(rec.id);
                          document.getElementById('pds-correction-form')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                      >
                        <Flag size={14} aria-hidden="true" />
                        Report correction
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Public Zero-PII Correction Path */}
          <section id="pds-correction-form" className="pds-epos-card" aria-labelledby="pds-cor-heading">
            <h2 id="pds-cor-heading">Report a Record Error or Outdated Link (No Personal Data)</h2>
            <p className="pds-epos-muted">
              Correction requests enter a maintainer review queue and never modify live records
              automatically.
            </p>
            <form onSubmit={handleCorrectionSubmit} className="pds-epos-grid pds-epos-grid--2">
              <div className="pds-epos-field">
                <label htmlFor="pds-cor-record">Catalog record ID</label>
                <select
                  id="pds-cor-record"
                  className="pds-epos-select"
                  value={correctionRecordId}
                  onChange={(e) => setCorrectionRecordId(e.target.value)}
                >
                  {catalogRecords.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.id} — {r.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-cor-reason">Issue type</label>
                <select
                  id="pds-cor-reason"
                  className="pds-epos-select"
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
              <div className="pds-epos-field">
                <label htmlFor="pds-cor-url">Suggested HTTPS official URL (optional)</label>
                <input
                  id="pds-cor-url"
                  type="url"
                  className="pds-epos-input"
                  value={correctionUrl}
                  onChange={(e) => setCorrectionUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-cor-note">Factual correction note (min 10 chars, zero PII)</label>
                <input
                  id="pds-cor-note"
                  type="text"
                  required
                  minLength={10}
                  maxLength={400}
                  className="pds-epos-input"
                  value={correctionNote}
                  onChange={(e) => setCorrectionNote(e.target.value)}
                  placeholder="Describe the broken link, changed helpline, or outdated rule..."
                />
              </div>
              <div className="pds-epos-actions">
                <button
                  type="submit"
                  className="pds-epos-btn pds-epos-btn--primary"
                  disabled={correctionSubmitting || correctionNote.trim().length < 10}
                >
                  {correctionSubmitting ? 'Submitting...' : 'Queue correction for review'}
                </button>
              </div>
            </form>
            {correctionStatus && (
              <div
                className={`pds-epos-banner ${
                  correctionStatus.ok ? 'pds-epos-banner--ok' : 'pds-epos-banner--error'
                }`}
                role={correctionStatus.ok ? 'status' : 'alert'}
              >
                <span>{correctionStatus.message}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PRIVATE EVIDENCE & CHECKLIST */}
      {activeTab === 'evidence' && (
        <div
          id="pds-panel-evidence"
          role="tabpanel"
          aria-labelledby="pds-tab-evidence"
          className="pds-epos-root"
        >
          <section className="pds-epos-card" aria-labelledby="pds-ev-heading">
            <h2 id="pds-ev-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Upload size={18} aria-hidden="true" />
              Private Local Evidence Inventory
            </h2>
            <div className="pds-epos-banner" role="note">
              <div>
                <strong>Retention & Sharing Policy:</strong> {PRIVACY_AND_BOUNDARY_NOTICES.evidenceRetention}{' '}
                {PRIVACY_AND_BOUNDARY_NOTICES.evidenceExposure}
              </div>
            </div>

            <div className="pds-epos-field">
              <label htmlFor="pds-evidence-input">
                Add receipt, error-screen photo, or notice (JPEG, PNG, WebP, or PDF · max 5 MB each · up to{' '}
                {EVIDENCE_POLICY.maxFilesPerDraft} files)
              </label>
              <input
                id="pds-evidence-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                multiple
                className="pds-epos-input"
                onChange={handleEvidenceUpload}
              />
            </div>

            {evidenceError && (
              <div className="pds-epos-banner pds-epos-banner--error" role="alert">
                <span>{evidenceError}</span>
              </div>
            )}

            {evidenceItems.length === 0 ? (
              <p className="pds-epos-muted">No evidence files added yet.</p>
            ) : (
              <div className="pds-epos-grid">
                {evidenceItems.map((item) => (
                  <div key={item.id} className="pds-epos-evidence-item">
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', minWidth: 0 }}>
                      {item.previewUrl && (
                        <img
                          src={item.previewUrl}
                          alt={`Local preview of ${item.name}`}
                          className="pds-epos-evidence-thumb"
                        />
                      )}
                      <div>
                        <strong>{item.name}</strong>
                        <p className="pds-epos-muted">
                          {item.mimeType} · {item.sizeLabel} ·{' '}
                          {item.metadataStripped ? 'EXIF stripped locally' : 'Metadata check required'}
                        </p>
                        <p className="pds-epos-muted">{item.exposureWarning}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="pds-epos-btn pds-epos-btn--danger"
                      onClick={() => removeEvidence(item.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="pds-epos-card" aria-labelledby="pds-history-heading">
            <h2 id="pds-history-heading">User-entered process and acknowledgement history</h2>
            <p className="pds-epos-muted">
              Add dates for shop enquiries, submissions you made elsewhere, acknowledgements,
              notices, responses, and preparation steps. Entries are your records and are not
              verified authority actions. Do not enter names, full reference numbers, phone
              numbers, identity numbers, OTPs, or passwords.
            </p>
            <div className="pds-epos-grid pds-epos-grid--2">
              <div className="pds-epos-field">
                <label htmlFor="pds-history-date">Event date</label>
                <input
                  id="pds-history-date"
                  type="date"
                  className="pds-epos-input"
                  value={processEventDraft.date}
                  onChange={(e) => updateProcessEventDraft({ date: e.target.value })}
                />
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-history-stage">Process stage</label>
                <select
                  id="pds-history-stage"
                  className="pds-epos-select"
                  value={processEventDraft.stage}
                  onChange={(e) => updateProcessEventDraft({ stage: e.target.value })}
                >
                  {PDS_PROCESS_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {PDS_PROCESS_STAGE_LABELS[stage]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-history-actor">Actor or office category</label>
                <select
                  id="pds-history-actor"
                  className="pds-epos-select"
                  value={processEventDraft.actor}
                  onChange={(e) => updateProcessEventDraft({ actor: e.target.value })}
                >
                  {PDS_PROCESS_ACTORS.map((actor) => (
                    <option key={actor} value={actor}>
                      {PDS_PROCESS_ACTOR_LABELS[actor]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pds-epos-field">
                <label htmlFor="pds-history-parent">Related earlier event (optional)</label>
                <select
                  id="pds-history-parent"
                  className="pds-epos-select"
                  value={processEventDraft.relatedEventId}
                  onChange={(e) => updateProcessEventDraft({ relatedEventId: e.target.value })}
                >
                  <option value="">No linked event</option>
                  {processEvents.map((event, index) => (
                    <option key={event.id || index} value={event.id}>
                      {event.date} · {PDS_PROCESS_STAGE_LABELS[event.stage] || 'Earlier event'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="pds-epos-field">
              <label htmlFor="pds-history-note">
                Short factual note (optional, up to {PDS_PROCESS_EVENT_LIMITS.maxNoteCharacters} characters)
              </label>
              <textarea
                id="pds-history-note"
                className="pds-epos-textarea"
                maxLength={PDS_PROCESS_EVENT_LIMITS.maxNoteCharacters}
                value={processEventDraft.note}
                onChange={(e) => updateProcessEventDraft({ note: e.target.value })}
                placeholder="Describe the event without personal identifiers or full acknowledgement numbers."
              />
            </div>
            {processEventError && (
              <div className="pds-epos-banner pds-epos-banner--error" role="alert">
                {processEventError}
              </div>
            )}
            <button type="button" className="pds-epos-btn pds-epos-btn--primary" onClick={handleAddProcessEvent}>
              Add timeline entry
            </button>
            {processEvents.length === 0 ? (
              <p className="pds-epos-muted" role="status">No process events recorded yet.</p>
            ) : (
              <ol aria-label="User-entered process and acknowledgement history">
                {processEvents.map((event, index) => (
                  <li key={event.id || `${event.date}-${index}`}>
                    <strong>{event.date} · {PDS_PROCESS_STAGE_LABELS[event.stage] || 'Unrecognized stage'}</strong>
                    <div>{PDS_PROCESS_ACTOR_LABELS[event.actor] || 'Unrecognized actor category'}</div>
                    <div className="pds-epos-muted">User-entered · not independently verified</div>
                    {event.note && <p>{event.note}</p>}
                    {event.relatedEventId && <small>Linked to an earlier user-entered event.</small>}
                    <button
                      type="button"
                      className="pds-epos-btn pds-epos-btn--danger"
                      aria-label={`Remove timeline entry: ${PDS_PROCESS_STAGE_LABELS[event.stage] || 'event'} on ${event.date}`}
                      onClick={() => handleRemoveProcessEvent(event.id)}
                    >
                      Remove entry
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="pds-epos-card" aria-labelledby="pds-chk-heading">
            <h2 id="pds-chk-heading" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <ClipboardCheck size={18} aria-hidden="true" />
              Preparation Checklist ({completedChecklistCount}/{DEFAULT_CHECKLIST_TEMPLATE.length})
            </h2>
            <progress
              value={completedChecklistCount}
              max={DEFAULT_CHECKLIST_TEMPLATE.length}
              aria-label="Checklist completion progress"
            />
            <div className="pds-epos-grid">
              {DEFAULT_CHECKLIST_TEMPLATE.map((item) => (
                <label key={item.id} className="pds-epos-checklist-item">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedIds[item.id])}
                    onChange={(e) => {
                      setCheckedIds((prev) => ({ ...prev, [item.id]: e.target.checked }));
                      setReviewConfirmed(false);
                    }}
                  />
                  <span>
                    <strong>[{item.group}]</strong> {item.label}
                  </span>
                </label>
              ))}
            </div>

            <div className="pds-epos-field">
              <label htmlFor="pds-user-notes">Private reported notes (redact personal IDs)</label>
              <textarea
                id="pds-user-notes"
                className="pds-epos-textarea"
                value={caseForm.userNotes}
                onChange={(e) => updateForm('userNotes', e.target.value)}
                placeholder="Keep factual sequence of events without names, phone numbers, Aadhaar, or full card numbers..."
              />
            </div>

            <div className="pds-epos-actions">
              <button type="button" className="pds-epos-btn pds-epos-btn--primary" onClick={handleSaveDraft}>
                <Save size={14} aria-hidden="true" />
                Save draft locally ({userId ? 'account-scoped' : 'guest'})
              </button>
              <button type="button" className="pds-epos-btn pds-epos-btn--danger" onClick={handleClearDraft}>
                <Trash2 size={14} aria-hidden="true" />
                Clear saved draft
              </button>
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: SUMMARY, EXPORT & MAINTAINER REVIEW */}
      {activeTab === 'summary' && (
        <div
          id="pds-panel-summary"
          role="tabpanel"
          aria-labelledby="pds-tab-summary"
          className="pds-epos-root"
        >
          <section className="pds-epos-card" aria-labelledby="pds-sum-heading">
            <h2 id="pds-sum-heading">Editable Case Summary (Preserves Source Context)</h2>
            <p className="pds-epos-muted">
              Review the generated summary carefully before copying, downloading, printing, or sharing.
              You can edit the text directly below.
            </p>

            <div className="pds-epos-field">
              <label htmlFor="pds-summary-textarea">Editable summary text</label>
              <textarea
                id="pds-summary-textarea"
                className="pds-epos-textarea"
                style={{ minHeight: '260px', fontFamily: 'monospace', fontSize: '0.84rem' }}
                value={effectiveSummary}
                onChange={(e) => {
                  setSummaryDraft(e.target.value);
                  setSummaryEdited(true);
                  setReviewConfirmed(false);
                }}
              />
            </div>

            <div className="pds-epos-actions pds-epos-no-print">
              <button
                type="button"
                className="pds-epos-btn"
                onClick={() => {
                  setSummaryEdited(false);
                  setSummaryDraft('');
                  setReviewConfirmed(false);
                  announce('Summary regenerated from current inputs and source provenance.');
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Regenerate from current inputs
              </button>
            </div>

            <label className="pds-epos-checklist-item pds-epos-no-print">
              <input
                type="checkbox"
                checked={reviewConfirmed}
                onChange={(e) => setReviewConfirmed(e.target.checked)}
              />
              <span>
                <CheckCircle2 size={14} aria-hidden="true" style={{ verticalAlign: 'middle', marginRight: '0.35rem' }} />
                I have reviewed this summary, removed personal identifiers (names, phone numbers, Aadhaar,
                faces, addresses), and understand Civic Help Setu does NOT submit complaints to any
                government authority.
              </span>
            </label>

            <div className="pds-epos-actions pds-epos-no-print">
              <button
                type="button"
                className="pds-epos-btn pds-epos-btn--primary"
                disabled={!reviewConfirmed}
                onClick={handleCopySummary}
              >
                <Copy size={14} aria-hidden="true" />
                Copy summary
              </button>
              <button
                type="button"
                className="pds-epos-btn"
                disabled={!reviewConfirmed}
                onClick={handleDownloadTxt}
              >
                <Download size={14} aria-hidden="true" />
                Download TXT
              </button>
              <button
                type="button"
                className="pds-epos-btn"
                disabled={!reviewConfirmed}
                onClick={handleDownloadJson}
              >
                <Download size={14} aria-hidden="true" />
                Download JSON
              </button>
              <button
                type="button"
                className="pds-epos-btn"
                disabled={!reviewConfirmed}
                onClick={handlePrint}
              >
                <Printer size={14} aria-hidden="true" />
                Print checklist
              </button>
            </div>
          </section>

          <PdsEposSourceReviewQueue onCatalogUpdated={refreshCatalog} />
        </div>
      )}
    </div>
  );
}
