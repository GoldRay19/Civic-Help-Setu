import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  History,
  Landmark,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useOptionalAuth } from '../context/AuthContext';
import { can } from '../services/accessControl';
import { safeHttpUrl } from '../utils/safeContent';
import {
  DEFAULT_REFERENCE_DATE,
  ENTRY_ORIGINS,
  GUIDED_JOURNEY_STEPS,
  JURISDICTION_LEVELS,
  PLAIN_LANGUAGE_GLOSSARY,
  PLATFORM_NON_AUTHORITY_NOTICE,
  PRIVACY_AND_EVIDENCE_NOTICE,
  REVIEW_DECISIONS,
  SALE_CHANNEL_OPTIONS,
  STATE_OPTIONS,
  SUSPECTED_VS_VERIFIED_NOTICE,
  VERIFICATION_STATUSES,
  buildPhotoReceiptChecklist,
  buildPrintableSummaryText,
  computeJourneyProgress,
  createChronologyEntry,
  createPackagedGoodsGovernanceEngine,
  evaluatePackagedGoodsDraft,
  filterStateMetrologyDirectory,
  lookupStateMetrologyController,
  querySourceRecords,
  sortChronology,
} from '../services/packagedGoodsEvidenceService';
import {
  clearPackagedGoodsDraft,
  createEmptyDraftState,
  loadPackagedGoodsDraft,
  savePackagedGoodsDraft,
} from '../services/packagedGoodsEvidenceStorage';
import './PackagedGoodsEvidenceWorkspace.css';

const TAB_KEYS = Object.freeze([
  { id: 'check', key: 'packagedGoodsGuide.tabs.check', fallback: '1. Check Package & Price' },
  { id: 'checklist', key: 'packagedGoodsGuide.tabs.checklist', fallback: '2. Labels & Receipts' },
  { id: 'chronology', key: 'packagedGoodsGuide.tabs.chronology', fallback: '3. Evidence Chronology' },
  { id: 'channels', key: 'packagedGoodsGuide.tabs.channels', fallback: '4. Verified Channels' },
  { id: 'summary', key: 'packagedGoodsGuide.tabs.summary', fallback: '5. Summary & Review' },
]);

const CHRONOLOGY_TYPES = Object.freeze([
  { id: 'purchase', label: 'Purchase / delivery' },
  { id: 'observation', label: 'Label or weight observation' },
  { id: 'seller_contact', label: 'Seller / consumer-care contact' },
  { id: 'complaint_filed', label: 'Complaint filed on official portal' },
  { id: 'official_update', label: 'Official inspection / notice reference' },
]);

function triggerTextDownload(filename, content) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(href);
}

function getStatusBadgeClass(status) {
  if (status === VERIFICATION_STATUSES.VERIFIED) return 'pge-badge pge-badge-verified';
  if (status === VERIFICATION_STATUSES.SUPERSEDED || status === VERIFICATION_STATUSES.CONFLICTING) {
    return 'pge-badge pge-badge-danger';
  }
  return 'pge-badge pge-badge-warning';
}

function getJurisdictionLabel(levelId) {
  return JURISDICTION_LEVELS.find((item) => item.id === levelId)?.label || levelId;
}

export default function PackagedGoodsEvidenceWorkspace({
  initialTab = 'check',
  initialLoading = false,
  initialError = '',
  initialOffline,
  storage,
  referenceDate = DEFAULT_REFERENCE_DATE,
  governanceEngine: injectedEngine,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const t = (path, fallback) => (langCtx?.t ? langCtx.t(path, fallback) : fallback);
  const authCtx = useOptionalAuth();
  const currentUser = authCtx?.user || undefined;
  const isReviewer = can('packagedGoodsGuide.review', currentUser);

  const engine = useMemo(
    () => injectedEngine || createPackagedGoodsGovernanceEngine({ enforceClientPermission: true }),
    [injectedEngine]
  );

  const [activeTab, setActiveTab] = useState(
    TAB_KEYS.some((tab) => tab.id === initialTab) ? initialTab : 'check'
  );
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });

  const [initialDraft] = useState(() => {
    if (initialLoading || initialError) {
      return { state: createEmptyDraftState(), message: '', error: '' };
    }
    const loaded = loadPackagedGoodsDraft(storage);
    if (!loaded.ok) {
      return { state: createEmptyDraftState(), message: '', error: loaded.error || '' };
    }
    if (loaded.state) {
      return {
        state: { ...createEmptyDraftState(), ...loaded.state },
        message: 'Recovered saved local draft from this device.',
        error: '',
      };
    }
    return { state: createEmptyDraftState(), message: '', error: '' };
  });

  const [consentGranted, setConsentGranted] = useState(Boolean(initialDraft.state.consentGranted));
  const [lastSavedAt, setLastSavedAt] = useState(initialDraft.state.savedAt || null);
  const [form, setForm] = useState(initialDraft.state.form);
  const [checklistIds, setChecklistIds] = useState(initialDraft.state.checklistCompletedIds || []);
  const [chronology, setChronology] = useState(initialDraft.state.chronology || []);

  // Evaluation & error announcements
  const [formErrors, setFormErrors] = useState([]);
  const [evaluation, setEvaluation] = useState(null);
  const [statusMessage, setStatusMessage] = useState(initialDraft.message);
  const [storageError, setStorageError] = useState(initialDraft.error);

  // Chronology composer
  const [eventDate, setEventDate] = useState(referenceDate);
  const [eventType, setEventType] = useState('observation');
  const [eventOrigin, setEventOrigin] = useState(ENTRY_ORIGINS.USER_ENTERED);
  const [eventSummary, setEventSummary] = useState('');
  const [eventEvidenceRef, setEventEvidenceRef] = useState('');
  const [officialReference, setOfficialReference] = useState('');
  const [chronologyErrors, setChronologyErrors] = useState([]);

  // Source filters
  const [sourceQuery, setSourceQuery] = useState('');
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [stateSearch, setStateSearch] = useState('');
  const [sourceVersionTick, setSourceVersionTick] = useState(0);

  // Resident source-flagging form
  const [flagSourceId, setFlagSourceId] = useState('src-nat-lm-act-2009');
  const [flagType, setFlagType] = useState(VERIFICATION_STATUSES.STALE);
  const [flagNote, setFlagNote] = useState('');
  const [flagUrl, setFlagUrl] = useState('');
  const [flagFeedback, setFlagFeedback] = useState('');

  // Admin moderation note input
  const [moderationNotes, setModerationNotes] = useState({});
  const [moderationFeedback, setModerationFeedback] = useState('');

  const tabRefs = useRef([]);
  const errorSummaryRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOffline === 'boolean') return undefined;
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOffline]);

  const checklist = useMemo(
    () =>
      buildPhotoReceiptChecklist({
        issueType:
          evaluation?.report?.classificationResult?.classification ||
          (form.channel === 'ecommerce_listing' ? 'ecommerce' : 'all'),
        channel: form.channel,
        completedIds: checklistIds,
      }),
    [evaluation, form.channel, checklistIds]
  );

  const visibleSources = useMemo(() => {
    const raw = engine.getSources({ referenceDate });
    return querySourceRecords(raw, {
      query: sourceQuery,
      jurisdictionLevel: jurisdictionFilter,
      statusFilter,
      flaggedOnly,
      includeSuperseded: true,
      referenceDate,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, sourceQuery, jurisdictionFilter, statusFilter, flaggedOnly, referenceDate, sourceVersionTick]);

  const filteredStates = useMemo(
    () => filterStateMetrologyDirectory(stateSearch),
    [stateSearch]
  );

  const selectedStateController = useMemo(
    () => lookupStateMetrologyController(form.stateCode),
    [form.stateCode]
  );

  const sortedChronology = useMemo(() => sortChronology(chronology), [chronology]);

  const hasPackageDetails = Boolean(
    form.printedMrp || form.billedAmount || form.netQuantityValue || form.notes.trim()
  );

  const progress = useMemo(
    () =>
      computeJourneyProgress({
        hasPackageDetails,
        checklist,
        chronologyCount: chronology.length,
        selectedStateCode: form.stateCode,
        hasSummary: Boolean(evaluation?.ok),
      }),
    [hasPackageDetails, checklist, chronology.length, form.stateCode, evaluation]
  );

  const printableText = useMemo(() => {
    if (!evaluation?.ok) return '';
    return buildPrintableSummaryText({
      report: evaluation.report,
      chronology: sortedChronology,
      referenceDate,
    });
  }, [evaluation, sortedChronology, referenceDate]);

  const reviewQueue = useMemo(() => {
    if (!isReviewer) return null;
    try {
      return engine.getReviewQueue(currentUser);
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, isReviewer, currentUser, sourceVersionTick]);

  const auditLog = useMemo(() => {
    if (!can('packagedGoodsGuide.audit', currentUser)) return [];
    try {
      return engine.getAuditLog(currentUser);
    } catch {
      return [];
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, currentUser, sourceVersionTick]);

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_KEYS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_KEYS.length) % TAB_KEYS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_KEYS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TAB_KEYS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSaveDraft = () => {
    setStorageError('');
    const result = savePackagedGoodsDraft(
      {
        consentGranted,
        form,
        checklistCompletedIds: checklistIds,
        chronology,
      },
      storage
    );
    if (!result.ok) {
      setStorageError(result.error || 'Could not save draft.');
      return;
    }
    setLastSavedAt(result.state.savedAt);
    setStatusMessage('Sanitized draft saved locally on this device.');
  };

  const handleClearDraft = () => {
    clearPackagedGoodsDraft(storage);
    setForm(createEmptyDraftState().form);
    setChecklistIds([]);
    setChronology([]);
    setEvaluation(null);
    setFormErrors([]);
    setLastSavedAt(null);
    setStorageError('');
    setStatusMessage('Local draft cleared.');
  };

  const handleRetryLoad = () => {
    setIsLoading(false);
    setLoadError('');
    const loaded = loadPackagedGoodsDraft(storage);
    if (!loaded.ok) {
      setStorageError(loaded.error || 'Could not reload local draft.');
      return;
    }
    if (loaded.state) {
      setConsentGranted(Boolean(loaded.state.consentGranted));
      setForm({ ...createEmptyDraftState().form, ...(loaded.state.form || {}) });
      setChecklistIds(loaded.state.checklistCompletedIds || []);
      setChronology(loaded.state.chronology || []);
      setLastSavedAt(loaded.state.savedAt || null);
      setStatusMessage('Recovered saved local draft.');
    } else {
      setStatusMessage('Ready to start a new guide session.');
    }
  };

  const handleEvaluate = (event) => {
    event.preventDefault();
    setFormErrors([]);
    const result = evaluatePackagedGoodsDraft(
      {
        ...form,
        checklistCompletedIds: checklistIds,
        chronology: sortedChronology,
      },
      { referenceDate }
    );
    if (!result.ok) {
      setFormErrors(result.errors);
      setEvaluation(null);
      setStatusMessage('Please fix the highlighted package details.');
      setTimeout(() => errorSummaryRef.current?.focus(), 0);
      return;
    }
    setEvaluation(result);
    setStatusMessage(
      result.piiDetected.length > 0
        ? `Assessment ready. Sensitive details were redacted (${result.piiDetected.join(', ')}).`
        : 'Assessment ready. Review your suspected discrepancy summary and checklist.'
    );
  };

  const handleToggleChecklist = (id) => {
    setChecklistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleAddChronology = (event) => {
    event.preventDefault();
    setChronologyErrors([]);
    const result = createChronologyEntry(
      {
        eventDate,
        eventType,
        entryOrigin: eventOrigin,
        summary: eventSummary,
        evidenceRef: eventEvidenceRef,
        officialReference,
      },
      chronology
    );
    if (!result.ok) {
      setChronologyErrors(result.errors);
      return;
    }
    setChronology((prev) => [...prev, result.entry]);
    setEventSummary('');
    setEventEvidenceRef('');
    setOfficialReference('');
    setStatusMessage(
      result.piiDetected.length > 0
        ? `Chronology entry added with redactions (${result.piiDetected.join(', ')}).`
        : 'Chronology entry added locally.'
    );
  };

  const handleRemoveChronology = (id) => {
    setChronology((prev) => prev.filter((entry) => entry.id !== id));
    setStatusMessage('Chronology entry removed.');
  };

  const handleSubmitSourceFlag = (event) => {
    event.preventDefault();
    setFlagFeedback('');
    const result = engine.submitSourceFlag({
      sourceId: flagSourceId,
      flagType,
      note: flagNote,
      proposedUrl: flagUrl,
      submittedBy: currentUser?.username || 'resident',
    });
    if (!result.ok) {
      setFlagFeedback(result.error);
      return;
    }
    setFlagNote('');
    setFlagUrl('');
    setFlagFeedback('Submitted as an unverified flag for reviewer inspection. Official records are unchanged until reviewed.');
    setSourceVersionTick((n) => n + 1);
  };

  const handleModerate = (targetKind, targetId, decision) => {
    setModerationFeedback('');
    const note = moderationNotes[targetId] || '';
    const result = engine.moderateItem(currentUser, {
      targetKind,
      targetId,
      decision,
      reason: note,
    });
    if (!result.ok) {
      setModerationFeedback(result.error);
      return;
    }
    setModerationFeedback(`Recorded "${decision}" decision for ${targetId} in the audit log.`);
    setModerationNotes((prev) => ({ ...prev, [targetId]: '' }));
    setSourceVersionTick((n) => n + 1);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadSummary = () => {
    if (!printableText) return;
    triggerTextDownload('packaged-goods-evidence-summary.txt', printableText);
    setStatusMessage('Downloaded privacy-minimized plain-text summary.');
  };

  if (isLoading) {
    return (
      <main className="pge-workspace" aria-busy="true">
        <StandardPageHeader
          eyebrow={t('packagedGoodsGuide.eyebrow', 'Legal Metrology · Packaged Goods')}
          title={t('packagedGoodsGuide.title', 'Packaged Goods Overcharge & Short-Weight Evidence Guide')}
          subtitle={t('packagedGoodsGuide.subtitle', 'Loading guide and checking saved local draft...')}
          badgeText={t('packagedGoodsGuide.badge', 'Independent civic guide · Not a government authority')}
          align="left"
        />
        <div className="pge-banner" role="status" aria-live="polite">
          <RefreshCw size={18} aria-hidden="true" />
          <span>Loading packaged-goods guide and verifying local session storage...</span>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="pge-workspace">
        <StandardPageHeader
          eyebrow={t('packagedGoodsGuide.eyebrow', 'Legal Metrology · Packaged Goods')}
          title={t('packagedGoodsGuide.title', 'Packaged Goods Overcharge & Short-Weight Evidence Guide')}
          subtitle={t('packagedGoodsGuide.subtitle', 'Unable to restore session data.')}
          badgeText={t('packagedGoodsGuide.badge', 'Independent civic guide · Not a government authority')}
          align="left"
        />
        <div className="pge-banner pge-banner-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <strong>Could not load saved workspace data.</strong>
            <p>{loadError}</p>
            <button type="button" className="pge-btn pge-btn-primary" onClick={handleRetryLoad}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry loading
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="pge-workspace">
      <a href="#pge-active-panel" className="pge-skip-section pge-link">
        Skip to active guide step
      </a>

      <StandardPageHeader
        eyebrow={t('packagedGoodsGuide.eyebrow', 'Legal Metrology · Packaged Goods')}
        title={t('packagedGoodsGuide.title', 'Packaged Goods Overcharge & Short-Weight Evidence Guide')}
        subtitle={t(
          'packagedGoodsGuide.subtitle',
          'Preserve labels and receipts, organize dated observations privately on your device, and locate verified weights-and-measures complaint channels separated by jurisdiction.'
        )}
        badgeText={t('packagedGoodsGuide.badge', 'Independent civic guide · Not a government authority')}
        align="left"
      />

      <UntranslatedBadge />

      <div className="pge-banner pge-banner-warning" role="note" aria-label="Independent platform disclaimer">
        <ShieldAlert size={20} aria-hidden="true" />
        <div>
          <strong>Independent civic-information platform:</strong> {PLATFORM_NON_AUTHORITY_NOTICE}{' '}
          <span>{SUSPECTED_VS_VERIFIED_NOTICE}</span>
        </div>
      </div>

      {isOffline && (
        <div className="pge-banner pge-banner-offline" role="status" aria-live="polite">
          <WifiOff size={18} aria-hidden="true" />
          <span>
            You appear to be offline. Local checklist tracking, observation checks, and printing continue to work; official government portal links require connectivity.
          </span>
        </div>
      )}

      {storageError && (
        <div className="pge-banner pge-banner-error" role="alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{storageError}</span>
        </div>
      )}

      {statusMessage && (
        <div className="pge-banner pge-banner-success" role="status" aria-live="polite">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <section className="pge-progress-card pge-no-print" aria-label="Guided journey progress and local draft controls">
        <div className="pge-progress-top">
          <div>
            <strong>
              Guided Progress: {progress.completedCount} of {progress.totalSteps} steps completed ({progress.percent}%)
            </strong>
            <div className="pge-muted">
              Privacy-first: never enter passwords, OTPs, full ID numbers, or bank credentials.
            </div>
          </div>
          <span className="pge-badge">
            Mandatory evidence ready: {checklist.mandatoryCompleted}/{checklist.mandatoryTotal}
          </span>
        </div>
        <div
          className="pge-progress-track"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Evidence guide completion percentage"
        >
          <div className="pge-progress-fill" style={{ width: `${progress.percent}%` }} />
        </div>

        <div className="pge-draft-controls">
          <label className="pge-consent-label">
            <input
              type="checkbox"
              checked={consentGranted}
              onChange={(event) => setConsentGranted(event.target.checked)}
            />
            <span>Allow saving a redacted draft in this browser</span>
          </label>
          <button type="button" className="pge-btn" onClick={handleSaveDraft}>
            <Save size={15} aria-hidden="true" />
            Save draft
          </button>
          <button type="button" className="pge-btn pge-btn-danger" onClick={handleClearDraft}>
            <RotateCcw size={15} aria-hidden="true" />
            Clear draft
          </button>
          {lastSavedAt && <span className="pge-muted">Last saved: {lastSavedAt}</span>}
        </div>
      </section>

      <div
        className="pge-tablist pge-no-print"
        role="tablist"
        aria-label="Packaged goods evidence guide steps"
      >
        {TAB_KEYS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`pge-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pge-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="pge-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(event) => handleTabKeyDown(event, index)}
          >
            {progress.stepDone[tab.id] && <CheckCircle2 size={15} aria-hidden="true" />}
            <span>{t(tab.key, tab.fallback)}</span>
          </button>
        ))}
      </div>

      <div id="pge-active-panel">
        {activeTab === 'check' && (
          <section
            id="pge-panel-check"
            role="tabpanel"
            aria-labelledby="pge-tab-check"
            className="pge-panel"
          >
            <h2>{GUIDED_JOURNEY_STEPS[0].title}</h2>
            <p className="pge-muted">{GUIDED_JOURNEY_STEPS[0].plainSummary}</p>

            {formErrors.length > 0 && (
              <div
                ref={errorSummaryRef}
                tabIndex={-1}
                className="pge-banner pge-banner-error"
                role="alert"
                aria-label="Form validation errors"
              >
                <AlertTriangle size={18} aria-hidden="true" />
                <div>
                  <strong>Fix the following before running the check:</strong>
                  <ul>
                    {formErrors.map((err) => (
                      <li key={err.field}>{err.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <form onSubmit={handleEvaluate} noValidate>
              <div className="pge-grid-2">
                <div className="pge-field">
                  <label htmlFor="pge-channel">Where did you buy it? (Required)</label>
                  <select
                    id="pge-channel"
                    className="pge-select"
                    value={form.channel}
                    onChange={(event) => handleFieldChange('channel', event.target.value)}
                  >
                    {SALE_CHANNEL_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-state">State / Union Territory (Required)</label>
                  <select
                    id="pge-state"
                    className="pge-select"
                    value={form.stateCode}
                    onChange={(event) => handleFieldChange('stateCode', event.target.value)}
                  >
                    {STATE_OPTIONS.map((opt) => (
                      <option key={opt.stateCode} value={opt.stateCode}>
                        {opt.stateName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-product">Product &amp; brand label (Optional — avoid personal names)</label>
                  <input
                    id="pge-product"
                    type="text"
                    className="pge-input"
                    value={form.productName}
                    onChange={(event) => handleFieldChange('productName', event.target.value)}
                    placeholder="e.g., Packaged flour 1 kg"
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-purchase-date">Purchase date (Optional)</label>
                  <input
                    id="pge-purchase-date"
                    type="date"
                    className="pge-input"
                    value={form.purchaseDate}
                    onChange={(event) => handleFieldChange('purchaseDate', event.target.value)}
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-mrp">Printed MRP per pack in ₹ (inclusive of taxes)</label>
                  <input
                    id="pge-mrp"
                    type="number"
                    min="0"
                    step="0.01"
                    className="pge-input"
                    value={form.printedMrp}
                    onChange={(event) => handleFieldChange('printedMrp', event.target.value)}
                    placeholder="e.g., 40"
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-billed">Total billed amount in ₹</label>
                  <input
                    id="pge-billed"
                    type="number"
                    min="0"
                    step="0.01"
                    className="pge-input"
                    value={form.billedAmount}
                    onChange={(event) => handleFieldChange('billedAmount', event.target.value)}
                    placeholder="e.g., 45"
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-qty">Declared net quantity on label</label>
                  <input
                    id="pge-qty"
                    type="number"
                    min="0"
                    step="0.01"
                    className="pge-input"
                    value={form.netQuantityValue}
                    onChange={(event) => handleFieldChange('netQuantityValue', event.target.value)}
                    placeholder="e.g., 500"
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-unit">Unit on label</label>
                  <select
                    id="pge-unit"
                    className="pge-select"
                    value={form.netQuantityUnit}
                    onChange={(event) => handleFieldChange('netQuantityUnit', event.target.value)}
                  >
                    <option value="g">grams (g)</option>
                    <option value="kg">kilograms (kg)</option>
                    <option value="ml">millilitres (ml)</option>
                    <option value="l">litres (L)</option>
                    <option value="unit">count / units</option>
                  </select>
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-observed-qty">Observed weight/volume (Optional, same unit)</label>
                  <input
                    id="pge-observed-qty"
                    type="number"
                    min="0"
                    step="0.01"
                    className="pge-input"
                    value={form.observedNetQuantity}
                    onChange={(event) => handleFieldChange('observedNetQuantity', event.target.value)}
                    placeholder="Remember: home scales include tare weight"
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-usp">Printed Unit Sale Price in ₹ (Optional)</label>
                  <input
                    id="pge-usp"
                    type="number"
                    min="0"
                    step="0.01"
                    className="pge-input"
                    value={form.printedUnitSalePrice}
                    onChange={(event) => handleFieldChange('printedUnitSalePrice', event.target.value)}
                    placeholder="e.g., 0.20 per g"
                  />
                </div>
              </div>

              <div className="pge-checkbox-row">
                <label className="pge-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(form.hasWhenPackedLegend)}
                    onChange={(event) => handleFieldChange('hasWhenPackedLegend', event.target.checked)}
                  />
                  <span>Label says &ldquo;when packed&rdquo;</span>
                </label>
                <label className="pge-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isImported)}
                    onChange={(event) => handleFieldChange('isImported', event.target.checked)}
                  />
                  <span>Imported product</span>
                </label>
                <label className="pge-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isDpcoMedicine)}
                    onChange={(event) => handleFieldChange('isDpcoMedicine', event.target.checked)}
                  />
                  <span>Regulated medicine (DPCO 2013)</span>
                </label>
                <label className="pge-checkbox-label">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isFastFoodForImmediateConsumption)}
                    onChange={(event) => handleFieldChange('isFastFoodForImmediateConsumption', event.target.checked)}
                  />
                  <span>Fast food packed for immediate eating</span>
                </label>
              </div>

              <div className="pge-field">
                <label htmlFor="pge-notes">
                  Factual notes (Optional — sensitive info, passwords, OTPs, and phone numbers are redacted)
                </label>
                <textarea
                  id="pge-notes"
                  className="pge-textarea"
                  value={form.notes}
                  onChange={(event) => handleFieldChange('notes', event.target.value)}
                  placeholder="Describe only observable facts on the label or receipt."
                />
              </div>

              <div className="pge-actions">
                <button type="submit" className="pge-btn pge-btn-primary">
                  <FileCheck2 size={16} aria-hidden="true" />
                  Check applicable rules
                </button>
                <button type="button" className="pge-btn" onClick={() => setActiveTab('checklist')}>
                  Next: Labels &amp; receipts checklist
                </button>
              </div>
            </form>

            {evaluation?.ok && (
              <div className="pge-result-card" aria-live="polite">
                <div className="pge-badge-row">
                  <span className="pge-badge pge-badge-warning">
                    Preliminary observation — NOT a verified violation
                  </span>
                  <span className="pge-badge">
                    Source version: {evaluation.report.sourceVersion.versionId}
                  </span>
                </div>
                <h3>{evaluation.report.classificationResult.classification.replaceAll('_', ' ')}</h3>
                <p>{evaluation.report.classificationResult.summary}</p>
                <p className="pge-muted">
                  <strong>Who decides:</strong> {evaluation.report.classificationResult.determinationAuthority}
                </p>
                {evaluation.report.unitSalePriceCheck?.valid && (
                  <p className="pge-muted">
                    <strong>Expected Unit Sale Price (Rule 6(11)):</strong> ₹
                    {evaluation.report.unitSalePriceCheck.expectedUnitSalePrice}{' '}
                    {evaluation.report.unitSalePriceCheck.uspDenominatorLabel}
                    {evaluation.report.unitSalePriceCheck.uspDiscrepancyDetected
                      ? ' — printed USP differs from expected rounding; verify label carefully.'
                      : ''}
                  </p>
                )}
              </div>
            )}
          </section>
        )}

        {activeTab === 'checklist' && (
          <section
            id="pge-panel-checklist"
            role="tabpanel"
            aria-labelledby="pge-tab-checklist"
            className="pge-panel"
          >
            <h2>{GUIDED_JOURNEY_STEPS[1].title}</h2>
            <p className="pge-muted">{PRIVACY_AND_EVIDENCE_NOTICE}</p>
            <p>
              <strong>
                Completed: {checklist.completed}/{checklist.total} applicable items ({checklist.mandatoryCompleted}/
                {checklist.mandatoryTotal} required)
              </strong>
            </p>

            <ul className="pge-checklist-list">
              {checklist.items
                .filter((item) => item.applicableNow)
                .map((item) => (
                  <li key={item.id} className="pge-item-card">
                    <label className="pge-checklist-label">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => handleToggleChecklist(item.id)}
                      />
                      <div>
                        <div className="pge-badge-row">
                          <span className={item.mandatory ? 'pge-badge pge-badge-danger' : 'pge-badge'}>
                            {item.mandatory ? 'Required evidence' : 'Optional evidence'}
                          </span>
                          <span className="pge-badge">{item.category.replaceAll('_', ' ')}</span>
                        </div>
                        <strong>{item.title}</strong>
                        <p className="pge-muted">{item.guidance}</p>
                      </div>
                    </label>
                  </li>
                ))}
            </ul>
          </section>
        )}

        {activeTab === 'chronology' && (
          <section
            id="pge-panel-chronology"
            role="tabpanel"
            aria-labelledby="pge-tab-chronology"
            className="pge-panel"
          >
            <h2>{GUIDED_JOURNEY_STEPS[2].title}</h2>
            <p className="pge-muted">
              User-entered notes are strictly labelled as personal records and are NEVER presented as official case status.
            </p>

            {chronologyErrors.length > 0 && (
              <div className="pge-banner pge-banner-error" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <ul>
                  {chronologyErrors.map((err) => (
                    <li key={err.field}>{err.message}</li>
                  ))}
                </ul>
              </div>
            )}

            <form onSubmit={handleAddChronology} noValidate>
              <div className="pge-grid-3">
                <div className="pge-field">
                  <label htmlFor="pge-evt-date">Event date</label>
                  <input
                    id="pge-evt-date"
                    type="date"
                    className="pge-input"
                    value={eventDate}
                    onChange={(event) => setEventDate(event.target.value)}
                  />
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-evt-type">Event type</label>
                  <select
                    id="pge-evt-type"
                    className="pge-select"
                    value={eventType}
                    onChange={(event) => setEventType(event.target.value)}
                  >
                    {CHRONOLOGY_TYPES.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-evt-origin">Record origin</label>
                  <select
                    id="pge-evt-origin"
                    className="pge-select"
                    value={eventOrigin}
                    onChange={(event) => setEventOrigin(event.target.value)}
                  >
                    <option value={ENTRY_ORIGINS.USER_ENTERED}>User-entered note (personal)</option>
                    <option value={ENTRY_ORIGINS.OFFICIAL_RECORD}>Official reference (requires ID)</option>
                  </select>
                </div>
              </div>

              <div className="pge-grid-2" style={{ marginTop: '0.8rem' }}>
                <div className="pge-field">
                  <label htmlFor="pge-evt-evidence">Evidence label / file nickname (Optional, no uploads)</label>
                  <input
                    id="pge-evt-evidence"
                    type="text"
                    className="pge-input"
                    value={eventEvidenceRef}
                    onChange={(event) => setEventEvidenceRef(event.target.value)}
                    placeholder="e.g., Front-label-photo-1"
                  />
                </div>
                {eventOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD && (
                  <div className="pge-field">
                    <label htmlFor="pge-evt-official-ref">Official docket / memo reference (Required)</label>
                    <input
                      id="pge-evt-official-ref"
                      type="text"
                      className="pge-input"
                      value={officialReference}
                      onChange={(event) => setOfficialReference(event.target.value)}
                      placeholder="e.g., NCH-REF-PLACEHOLDER"
                    />
                  </div>
                )}
              </div>

              <div className="pge-field" style={{ marginTop: '0.8rem' }}>
                <label htmlFor="pge-evt-summary">What happened? (Factual description)</label>
                <textarea
                  id="pge-evt-summary"
                  className="pge-textarea"
                  value={eventSummary}
                  onChange={(event) => setEventSummary(event.target.value)}
                  placeholder="Avoid names, phone numbers, OTPs, passwords, or Aadhaar/PAN numbers."
                />
              </div>

              <div className="pge-actions">
                <button type="submit" className="pge-btn pge-btn-primary">
                  Add chronology entry
                </button>
              </div>
            </form>

            {sortedChronology.length === 0 ? (
              <div className="pge-empty" style={{ marginTop: '1rem' }}>
                No chronology events added yet. Add a dated purchase or observation note above.
              </div>
            ) : (
              <ul className="pge-chronology-list">
                {sortedChronology.map((entry) => (
                  <li key={entry.id} className="pge-item-card">
                    <div className="pge-badge-row">
                      <span
                        className={
                          entry.entryOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
                            ? 'pge-badge pge-badge-official'
                            : 'pge-badge pge-badge-user'
                        }
                      >
                        {entry.entryOrigin === ENTRY_ORIGINS.OFFICIAL_RECORD
                          ? `Official record ref: ${entry.officialReference} — verify on portal`
                          : 'User-entered note — not official case status'}
                      </span>
                      <span className="pge-badge">{entry.eventDate}</span>
                      <span className="pge-badge">{entry.eventType.replaceAll('_', ' ')}</span>
                    </div>
                    <p>{entry.summary}</p>
                    {entry.evidenceRef && (
                      <p className="pge-muted">Evidence label: {entry.evidenceRef}</p>
                    )}
                    <button
                      type="button"
                      className="pge-btn pge-btn-danger pge-no-print"
                      onClick={() => handleRemoveChronology(entry.id)}
                      aria-label={`Remove chronology entry from ${entry.eventDate}`}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {activeTab === 'channels' && (
          <section
            id="pge-panel-channels"
            role="tabpanel"
            aria-labelledby="pge-tab-channels"
            className="pge-panel"
          >
            <h2>
              <Landmark size={18} aria-hidden="true" /> {GUIDED_JOURNEY_STEPS[3].title}
            </h2>
            <p className="pge-muted">
              National, state, district, municipal, and agency-specific rules are kept separate. Unverified, stale, conflicting, incomplete, unavailable, and superseded entries are flagged explicitly.
            </p>

            <div className="pge-grid-3" style={{ marginTop: '0.85rem' }}>
              <div className="pge-field">
                <label htmlFor="pge-source-query">Search rules or authorities</label>
                <input
                  id="pge-source-query"
                  type="search"
                  className="pge-input"
                  value={sourceQuery}
                  onChange={(event) => setSourceQuery(event.target.value)}
                  placeholder="e.g., MRP, NCH, Maharashtra, NPPA"
                />
              </div>
              <div className="pge-field">
                <label htmlFor="pge-jurisdiction-filter">Jurisdiction level</label>
                <select
                  id="pge-jurisdiction-filter"
                  className="pge-select"
                  value={jurisdictionFilter}
                  onChange={(event) => setJurisdictionFilter(event.target.value)}
                >
                  <option value="all">All 5 jurisdiction tiers</option>
                  {JURISDICTION_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pge-field">
                <label htmlFor="pge-status-filter">Verification status</label>
                <select
                  id="pge-status-filter"
                  className="pge-select"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="all">All statuses</option>
                  {Object.values(VERIFICATION_STATUSES).map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pge-checkbox-row">
              <label className="pge-checkbox-label">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(event) => setFlaggedOnly(event.target.checked)}
                />
                <span>Show only flagged records (stale, conflicting, superseded, incomplete, unavailable)</span>
              </label>
            </div>

            {visibleSources.length === 0 ? (
              <div className="pge-empty">
                No source records matched your filters. Clear the search or choose &ldquo;All statuses&rdquo; to inspect records.
              </div>
            ) : (
              <ul className="pge-source-list">
                {visibleSources.map((src) => {
                  const href = safeHttpUrl(src.sourceUrl);
                  return (
                    <li key={src.id} className="pge-item-card">
                      <div className="pge-badge-row">
                        <span className="pge-badge">{getJurisdictionLabel(src.jurisdictionLevel)}</span>
                        <span className="pge-badge">{src.jurisdiction}</span>
                        <span className={getStatusBadgeClass(src.verificationStatus)}>
                          {src.verificationStatus}
                        </span>
                        <span className="pge-badge">
                          {src.bindingNature === 'binding_requirement' ? 'Binding rule' : 'General guidance'}
                        </span>
                        {src.assessment.flags.map((flag) => (
                          <span key={flag.code} className="pge-badge pge-badge-danger">
                            Flag: {flag.label}
                          </span>
                        ))}
                      </div>
                      <h3>{src.title}</h3>
                      <p>{src.plainLanguageSummary}</p>
                      <div className="pge-meta-grid">
                        <span>
                          <strong>Issuing authority:</strong> {src.issuingAuthority}
                        </span>
                        <span>
                          <strong>Last verified:</strong> {src.lastVerified || 'Not verified'}
                        </span>
                        <span>
                          <strong>Published:</strong> {src.publicationDate || 'Not specified'}
                        </span>
                        <span>
                          <strong>Effective:</strong> {src.effectiveDate || 'Not specified'}
                        </span>
                      </div>
                      {src.reviewerNotes && (
                        <p className="pge-muted">
                          <strong>Reviewer note:</strong> {src.reviewerNotes}
                        </p>
                      )}
                      {src.supersededById && (
                        <p className="pge-muted">
                          <strong>Amendment status:</strong> Superseded by <code>{src.supersededById}</code>
                        </p>
                      )}
                      {href && (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pge-link"
                        >
                          Open official source <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      )}
                      <details className="pge-details">
                        <summary>
                          <History size={14} aria-hidden="true" /> Source version &amp; amendment history (
                          {src.versionHistory?.length || 0})
                        </summary>
                        <ul>
                          {(src.versionHistory || []).map((ver) => (
                            <li key={`${src.id}-${ver.versionId}`} className="pge-muted">
                              <strong>{ver.date}</strong> ({ver.versionId} · {ver.changeType}): {ver.summary}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </li>
                  );
                })}
              </ul>
            )}

            <h3>State / UT Legal Metrology Controller Lookup</h3>
            <p className="pge-muted">
              Selected state controller: <strong>{selectedStateController.authorityTitle}</strong> —{' '}
              {selectedStateController.localContactNote}
            </p>
            <div className="pge-field" style={{ maxWidth: '380px' }}>
              <label htmlFor="pge-state-search">Filter State / UT directory</label>
              <input
                id="pge-state-search"
                type="search"
                className="pge-input"
                value={stateSearch}
                onChange={(event) => setStateSearch(event.target.value)}
                placeholder="e.g., Kerala, Delhi, Maharashtra"
              />
            </div>
            <ul className="pge-source-list">
              {filteredStates.slice(0, 6).map((st) => {
                const portalHref = safeHttpUrl(
                  st.verifiedPortalUrl || st.stateGrievancePortalUrl || st.centralDirectoryUrl
                );
                return (
                  <li key={st.stateCode} className="pge-item-card">
                    <strong>{st.stateName}</strong> — {st.authorityTitle}
                    <div className="pge-muted">{st.localContactNote}</div>
                    <div className="pge-muted">
                      Verification: {st.verificationStatus} | Last verified: {st.lastVerified}
                    </div>
                    {portalHref && (
                      <a href={portalHref} target="_blank" rel="noopener noreferrer" className="pge-link">
                        Official link <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {activeTab === 'summary' && (
          <section
            id="pge-panel-summary"
            role="tabpanel"
            aria-labelledby="pge-tab-summary"
            className="pge-panel"
          >
            <h2>{GUIDED_JOURNEY_STEPS[4].title}</h2>
            <p className="pge-muted">
              Print or export a privacy-minimized summary. Personal details stay as offline placeholders so nothing sensitive leaves your device.
            </p>

            {!evaluation?.ok ? (
              <div className="pge-empty">
                Run Step 1 (&ldquo;Check applicable rules&rdquo;) first to generate a printable summary.
                <div style={{ marginTop: '0.75rem' }}>
                  <button
                    type="button"
                    className="pge-btn pge-btn-primary"
                    onClick={() => setActiveTab('check')}
                  >
                    Go to Step 1
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="pge-actions pge-no-print">
                  <button type="button" className="pge-btn pge-btn-primary" onClick={handlePrint}>
                    <Printer size={16} aria-hidden="true" />
                    Print summary
                  </button>
                  <button type="button" className="pge-btn" onClick={handleDownloadSummary}>
                    <Download size={16} aria-hidden="true" />
                    Download .txt summary
                  </button>
                </div>
                <pre className="pge-summary-pre" aria-label="Printable packaged goods evidence summary">
                  {printableText}
                </pre>
              </>
            )}

            <hr style={{ margin: '1.5rem 0', borderColor: 'var(--border-main)' }} />

            <h3>Flag an Outdated, Conflicting, or Unavailable Source</h3>
            <p className="pge-muted">
              Flags are stored as unverified submissions for human review and do not alter official records automatically.
            </p>
            <form onSubmit={handleSubmitSourceFlag} className="pge-no-print">
              <div className="pge-grid-2">
                <div className="pge-field">
                  <label htmlFor="pge-flag-source">Source record</label>
                  <select
                    id="pge-flag-source"
                    className="pge-select"
                    value={flagSourceId}
                    onChange={(event) => setFlagSourceId(event.target.value)}
                  >
                    {engine.getSources({ referenceDate }).map((src) => (
                      <option key={src.id} value={src.id}>
                        {src.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pge-field">
                  <label htmlFor="pge-flag-type">Issue type</label>
                  <select
                    id="pge-flag-type"
                    className="pge-select"
                    value={flagType}
                    onChange={(event) => setFlagType(event.target.value)}
                  >
                    {Object.values(VERIFICATION_STATUSES).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="pge-field" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="pge-flag-url">Proposed official .gov.in / .nic.in URL (Optional)</label>
                <input
                  id="pge-flag-url"
                  type="url"
                  className="pge-input"
                  value={flagUrl}
                  onChange={(event) => setFlagUrl(event.target.value)}
                  placeholder="https://consumeraffairs.gov.in"
                />
              </div>
              <div className="pge-field" style={{ marginTop: '0.75rem' }}>
                <label htmlFor="pge-flag-note">What needs review? (Min 10 chars, no personal data)</label>
                <textarea
                  id="pge-flag-note"
                  className="pge-textarea"
                  value={flagNote}
                  onChange={(event) => setFlagNote(event.target.value)}
                />
              </div>
              <div className="pge-actions">
                <button type="submit" className="pge-btn">
                  Submit review flag (unverified)
                </button>
              </div>
              {flagFeedback && (
                <p className="pge-muted" role="status" aria-live="polite" style={{ marginTop: '0.5rem' }}>
                  {flagFeedback}
                </p>
              )}
            </form>

            {isReviewer && reviewQueue && (
              <div style={{ marginTop: '1.5rem' }} className="pge-no-print">
                <h3>
                  <ShieldCheck size={16} aria-hidden="true" /> Reviewer Moderation Queue (
                  {reviewQueue.totalPending} pending)
                </h3>
                {moderationFeedback && (
                  <p role="status" aria-live="polite" className="pge-muted">
                    {moderationFeedback}
                  </p>
                )}
                {reviewQueue.pendingSubmissions.map((sub) => (
                  <div key={sub.id} className="pge-item-card" style={{ marginBottom: '0.75rem' }}>
                    <div className="pge-badge-row">
                      <span className="pge-badge pge-badge-user">Unverified submission</span>
                      <span className="pge-badge">{sub.flagType}</span>
                    </div>
                    <p>
                      <strong>{sub.sourceId}:</strong> {sub.note}
                    </p>
                    <div className="pge-field">
                      <label htmlFor={`mod-note-${sub.id}`}>Reviewer note (required)</label>
                      <input
                        id={`mod-note-${sub.id}`}
                        type="text"
                        className="pge-input"
                        value={moderationNotes[sub.id] || ''}
                        onChange={(event) =>
                          setModerationNotes((prev) => ({ ...prev, [sub.id]: event.target.value }))
                        }
                      />
                    </div>
                    <div className="pge-actions">
                      <button
                        type="button"
                        className="pge-btn pge-btn-primary"
                        onClick={() => handleModerate('submission', sub.id, REVIEW_DECISIONS.APPROVED)}
                      >
                        Approve flag
                      </button>
                      <button
                        type="button"
                        className="pge-btn pge-btn-danger"
                        onClick={() => handleModerate('submission', sub.id, REVIEW_DECISIONS.REJECTED)}
                      >
                        Reject flag
                      </button>
                    </div>
                  </div>
                ))}

                {auditLog.length > 0 && (
                  <details className="pge-details">
                    <summary>Auditable Change History ({auditLog.length})</summary>
                    <ul>
                      {auditLog.map((entry) => (
                        <li key={entry.id} className="pge-muted">
                          {entry.timestamp} | {entry.action} | {entry.targetId} | {entry.actor}: {entry.summary}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>
            )}

            <hr style={{ margin: '1.5rem 0', borderColor: 'var(--border-main)' }} />

            <h3>
              <BookOpen size={16} aria-hidden="true" /> Plain-Language Glossary
            </h3>
            <ul className="pge-glossary-list">
              {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                <li key={item.term} className="pge-item-card">
                  <strong>{item.term}</strong>
                  <p>{item.plainMeaning}</p>
                  <p className="pge-muted">Official context: {item.officialContext}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
