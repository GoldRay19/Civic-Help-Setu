import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  History,
  Info,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  ShieldAlert,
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
  COMPLAINT_STAGE_OPTIONS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  INITIAL_CHANGE_LOG,
  JURISDICTION_LEVELS,
  OFFICIAL_SOURCE_RECORDS,
  PLAIN_LANGUAGE_GLOSSARY,
  PLATFORM_DISCLAIMER,
  SCALE_VERIFICATION_MARK_OPTIONS,
  SUPPORTED_STATES,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
} from '../data/pdsWeighingScaleData';
import {
  buildPrintableSummary,
  checkNeutralLanguage,
  compareReceiptVsScale,
  detectSensitiveData,
  filterAndGroupSources,
  reviewPublicSourceRecord,
  submitPublicSourceProposal,
  validateChronologyEntry,
  verifyChangeLogIntegrity,
} from '../services/pdsWeighingScaleService';
import {
  clearDraftState,
  createEmptyDraftState,
  loadDraftState,
  saveDraftState,
} from '../services/pdsWeighingScaleStorage';
import './PdsWeighingScaleTrackerPage.css';

const TABS = Object.freeze([
  { id: 'guided', labelKey: 'tabs.guided', fallback: '1. Scale & Receipt Check' },
  { id: 'authorities', labelKey: 'tabs.authorities', fallback: '2. Authorities & Rules' },
  { id: 'chronology', labelKey: 'tabs.chronology', fallback: '3. Evidence & Chronology' },
  { id: 'summary', labelKey: 'tabs.summary', fallback: '4. Glossary & Print Summary' },
  { id: 'review', labelKey: 'tabs.review', fallback: '5. Public Record Review' },
]);

function triggerTextDownload(filename, text) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(href);
}

function getToneClass(status) {
  const tone = VERIFICATION_STATUS_META[status]?.tone || 'muted';
  if (tone === 'ok') return 'pds-ws-badge pds-ws-badge--ok';
  if (tone === 'warn') return 'pds-ws-badge pds-ws-badge--warn';
  if (tone === 'error') return 'pds-ws-badge pds-ws-badge--error';
  return 'pds-ws-badge pds-ws-badge--muted';
}

export default function PdsWeighingScaleTrackerPage({
  initialTab = 'guided',
  initialLoading = false,
  initialError = null,
  initialSources = OFFICIAL_SOURCE_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const langCtx = useContext(LanguageContext);
  const t = (key, fallback) => (langCtx?.t ? langCtx.t(`pdsWeighingScale.${key}`, fallback) : fallback);

  const authCtx = useOptionalAuth();
  const currentUser = authCtx?.user || null;
  const canReviewPublicRecords = can('pdsWeighingScale.review', currentUser);

  const [activeTab, setActiveTab] = useState(initialTab);
  const tabRefs = useRef([]);

  const [isLoading, setIsLoading] = useState(initialLoading);
  const [loadError, setLoadError] = useState(initialError);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [lowBandwidth, setLowBandwidth] = useState(false);

  const [sources, setSources] = useState(initialSources);
  const [changeLog, setChangeLog] = useState(INITIAL_CHANGE_LOG);

  const initialDraft = useMemo(() => loadDraftState(), []);
  const [draft, setDraft] = useState(initialDraft.state);
  const [storageConsent, setStorageConsent] = useState(false);
  const [draftRecoveredBanner, setDraftRecoveredBanner] = useState(initialDraft.recovered);
  const [statusMessage, setStatusMessage] = useState(initialDraft.error || '');

  // Source filters (Tab 2)
  const [sourceQuery, setSourceQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(false);

  // Chronology entry form (Tab 3)
  const [entryDate, setEntryDate] = useState('');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryDetail, setEntryDetail] = useState('');
  const [entryErrors, setEntryErrors] = useState([]);
  const [entryWarnings, setEntryWarnings] = useState([]);

  // Summary gate (Tab 4)
  const [summaryReviewed, setSummaryReviewed] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState('');

  // Public record proposal & review queue (Tab 5)
  const [proposal, setProposal] = useState({
    title: '',
    issuingAuthority: '',
    jurisdictionLevel: 'state',
    jurisdiction: 'Delhi',
    url: '',
    summary: '',
  });
  const [proposalFeedback, setProposalFeedback] = useState('');
  const [proposalErrors, setProposalErrors] = useState([]);
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const updateForm = (field, value) => {
    setDraft((prev) => ({ ...prev, form: { ...prev.form, [field]: value } }));
    setSummaryReviewed(false);
    setCopyFeedback('');
  };

  const toggleEvidence = (id) => {
    setDraft((prev) => ({
      ...prev,
      checkedEvidence: { ...prev.checkedEvidence, [id]: !prev.checkedEvidence[id] },
    }));
    setSummaryReviewed(false);
  };

  const requiredItems = useMemo(() => EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.required), []);
  const completedRequiredCount = useMemo(
    () => requiredItems.filter((item) => Boolean(draft.checkedEvidence[item.id])).length,
    [requiredItems, draft.checkedEvidence]
  );

  const scaleComparison = useMemo(
    () =>
      compareReceiptVsScale({
        receiptKg: draft.form.receiptKg,
        scaleKg: draft.form.scaleKg,
        tareZeroed: draft.form.tareZeroed,
        commodity: draft.form.commodity,
      }),
    [draft.form.receiptKg, draft.form.scaleKg, draft.form.tareZeroed, draft.form.commodity]
  );

  const formPiiHits = useMemo(() => detectSensitiveData(draft.form), [draft.form]);

  const filteredSources = useMemo(
    () =>
      filterAndGroupSources(sources, {
        query: sourceQuery,
        jurisdictionLevel: levelFilter,
        stateScope: stateFilter,
        statusFilter,
        includeSuperseded,
        referenceDate,
      }),
    [sources, sourceQuery, levelFilter, stateFilter, statusFilter, includeSuperseded, referenceDate]
  );

  const summary = useMemo(
    () =>
      buildPrintableSummary({
        ...draft.form,
        checkedEvidence: draft.checkedEvidence,
        chronology: draft.chronology,
        sources,
        referenceDate,
      }),
    [draft, sources, referenceDate]
  );

  const chainCheck = useMemo(() => verifyChangeLogIntegrity(changeLog), [changeLog]);

  const selectedMarkInfo = useMemo(
    () => SCALE_VERIFICATION_MARK_OPTIONS.find((item) => item.id === draft.form.verificationMark) || SCALE_VERIFICATION_MARK_OPTIONS[5],
    [draft.form.verificationMark]
  );

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleSaveDraft = () => {
    const res = saveDraftState(draft, { consentGranted: storageConsent });
    if (res.ok) {
      setDraft(res.state);
      setStatusMessage('Draft saved locally on this device. Nothing was sent to any server or authority.');
    } else {
      setStatusMessage(res.error);
    }
  };

  const handleClearDraft = () => {
    clearDraftState();
    setDraft(createEmptyDraftState());
    setDraftRecoveredBanner(false);
    setSummaryReviewed(false);
    setStatusMessage('Local draft cleared from this browser.');
  };

  const handleRetryLoad = () => {
    setIsLoading(true);
    setLoadError(null);
    setSources(OFFICIAL_SOURCE_RECORDS);
    setIsLoading(false);
    setStatusMessage('Reloaded published catalog records.');
  };

  const handleAddChronology = (event) => {
    event.preventDefault();
    const result = validateChronologyEntry(
      { date: entryDate, title: entryTitle, detail: entryDetail },
      draft.chronology
    );
    setEntryErrors(result.errors);
    setEntryWarnings(result.neutralityWarnings);
    if (!result.isValid) return;

    setDraft((prev) => ({
      ...prev,
      chronology: [...prev.chronology, result.normalized].sort((a, b) => a.date.localeCompare(b.date)),
    }));
    setEntryDate('');
    setEntryTitle('');
    setEntryDetail('');
    setSummaryReviewed(false);
    setStatusMessage('User-entered note added to your personal chronology (not official case status).');
  };

  const handleRemoveChronology = (id) => {
    setDraft((prev) => ({
      ...prev,
      chronology: prev.chronology.filter((item) => item.id !== id),
    }));
    setSummaryReviewed(false);
  };

  const handleCopySummary = async () => {
    if (!summaryReviewed) {
      setCopyFeedback('Confirm you reviewed the summary and removed personal data before copying.');
      return;
    }
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary.text);
      }
      setCopyFeedback('Reviewed summary copied. Civic Help Setu has not submitted it anywhere.');
    } catch {
      setCopyFeedback('Clipboard unavailable — use Download (.txt) or Print instead.');
    }
  };

  const handleDownloadSummary = () => {
    if (!summaryReviewed) {
      setCopyFeedback('Confirm you reviewed the summary and removed personal data before downloading.');
      return;
    }
    triggerTextDownload('pds-weighing-scale-preparation-summary.txt', summary.text);
    setCopyFeedback('Redacted summary downloaded.');
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleProposalSubmit = (event) => {
    event.preventDefault();
    const res = submitPublicSourceProposal(proposal, sources, changeLog, referenceDate);
    setProposalErrors(res.errors || []);
    if (res.ok) {
      setSources(res.records);
      setChangeLog(res.changeLog);
      setProposal({ title: '', issuingAuthority: '', jurisdictionLevel: 'state', jurisdiction: 'Delhi', url: '', summary: '' });
      setProposalFeedback('Submitted as an unverified record awaiting reviewer verification.');
    } else {
      setProposalFeedback('');
    }
  };

  const handleReviewDecision = (recordId, decision) => {
    try {
      const res = reviewPublicSourceRecord({
        recordId,
        decision,
        reviewerNote: reviewNotes[recordId] || '',
        records: sources,
        changeLog,
        referenceDate,
      });
      if (!res.ok) {
        setReviewFeedback(res.error);
        return;
      }
      setSources(res.records);
      setChangeLog(res.changeLog);
      setReviewNotes((prev) => ({ ...prev, [recordId]: '' }));
      setReviewFeedback(`Updated ${recordId} to "${decision}" and appended to change history.`);
    } catch (err) {
      setReviewFeedback(err.message || 'Permission denied.');
    }
  };

  const resetSourceFilters = () => {
    setSourceQuery('');
    setLevelFilter('all');
    setStateFilter('all');
    setStatusFilter('all');
    setIncludeSuperseded(false);
  };

  const liveNeutralityWarnings = useMemo(
    () => checkNeutralLanguage(`${entryTitle} ${entryDetail}`),
    [entryTitle, entryDetail]
  );

  return (
    <div className={`pds-ws-shell ${lowBandwidth ? 'pds-ws-low-bandwidth' : ''}`}>
      <a href="#pds-ws-main" className="pds-ws-skip-link pds-ws-no-print">
        Skip to weighing scale tracker content
      </a>

      <StandardPageHeader
        eyebrow={t('eyebrow', 'Public Distribution System · Legal Metrology')}
        eyebrowIcon={<Scale size={15} />}
        title={t('title', 'PDS Weighing Scale Verification & Complaint Tracker')}
        subtitle={t(
          'subtitle',
          'Understand ration shop weighing-scale verification marks, compare printed receipt evidence, separate official rules by jurisdiction, and prepare a redacted complaint summary.'
        )}
        badgeText={t('badge', 'Independent Civic Guidance')}
        badgeType="warning"
      />

      {langCtx && <UntranslatedBadge />}

      {/* Independence & privacy boundary banner */}
      <div role="note" aria-label="Independent platform disclaimer" className="pds-ws-banner pds-ws-banner--warn">
        <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
        <div>
          <strong>Not a Government Authority:</strong> {PLATFORM_DISCLAIMER} Never enter passwords, OTPs, full Aadhaar numbers, full ration card numbers, or bank credentials.
        </div>
      </div>

      {/* Offline banner */}
      {!isOnline && (
        <div role="alert" className="pds-ws-banner pds-ws-banner--error">
          <WifiOff size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <div>
            <strong>Offline mode:</strong> You can keep reviewing rules and drafting notes locally, but external official links require an internet connection.
            <button type="button" className="pds-ws-btn" style={{ marginLeft: '0.6rem' }} onClick={handleRetryLoad}>
              <RefreshCw size={14} aria-hidden="true" /> Retry
            </button>
          </div>
        </div>
      )}

      {/* Draft recovery notice */}
      {draftRecoveredBanner && (
        <div role="status" className="pds-ws-banner pds-ws-banner--ok pds-ws-no-print">
          <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
          <div>
            Recovered your previous local draft from this browser. User-entered notes are never treated as official case status.
          </div>
        </div>
      )}

      {/* Utility toolbar: consent-gated draft, low-bandwidth mode, progress */}
      <div className="pds-ws-toolbar pds-ws-no-print">
        <div className="pds-ws-toolbar-group">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={storageConsent}
              onChange={(e) => setStorageConsent(e.target.checked)}
            />
            Allow local draft saving on this device
          </label>
          <button type="button" className="pds-ws-btn" onClick={handleSaveDraft}>
            <Save size={14} aria-hidden="true" /> Save draft
          </button>
          <button type="button" className="pds-ws-btn pds-ws-btn--danger" onClick={handleClearDraft}>
            <Trash2 size={14} aria-hidden="true" /> Clear draft
          </button>
        </div>
        <div className="pds-ws-toolbar-group">
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem' }}>
            <input
              type="checkbox"
              checked={lowBandwidth}
              onChange={(e) => setLowBandwidth(e.target.checked)}
            />
            Low-bandwidth mode
          </label>
        </div>
      </div>

      {/* Live region for status announcements */}
      <div role="status" aria-live="polite" style={{ minHeight: '1.25rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
        {statusMessage}
      </div>

      {/* Progress indicator */}
      <section aria-label="Journey progress" className="pds-ws-card pds-ws-no-print">
        <div className="pds-ws-progress-wrap">
          <div className="pds-ws-progress-meta">
            <strong>Required evidence checklist progress</strong>
            <span>
              {completedRequiredCount} of {requiredItems.length} required items reviewed
            </span>
          </div>
          <progress
            className="pds-ws-progress"
            value={completedRequiredCount}
            max={requiredItems.length}
            aria-label={`${completedRequiredCount} of ${requiredItems.length} required evidence items reviewed`}
          />
        </div>
      </section>

      {/* Loading / Error states */}
      {isLoading ? (
        <div role="status" className="pds-ws-state-box">
          <RefreshCw size={20} aria-hidden="true" />
          <p>Loading published weighing-scale rules and verification catalog…</p>
        </div>
      ) : loadError ? (
        <div role="alert" className="pds-ws-state-box">
          <AlertTriangle size={22} aria-hidden="true" />
          <p><strong>Unable to load catalog:</strong> {String(loadError)}</p>
          <button type="button" className="pds-ws-btn pds-ws-btn--primary" onClick={handleRetryLoad}>
            <RefreshCw size={14} aria-hidden="true" /> Retry loading
          </button>
        </div>
      ) : (
        <main id="pds-ws-main">
          {/* Keyboard-navigable tablist */}
          <div role="tablist" aria-label="Weighing scale verification steps" className="pds-ws-tablist pds-ws-no-print">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`pds-ws-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                aria-controls={`pds-ws-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="pds-ws-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {t(tab.labelKey, tab.fallback)}
              </button>
            ))}
          </div>

          {/* TAB 1: Guided Check & Verification Marks */}
          {activeTab === 'guided' && (
            <section
              id="pds-ws-panel-guided"
              role="tabpanel"
              aria-labelledby="pds-ws-tab-guided"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}
            >
              {formPiiHits.length > 0 && (
                <div role="alert" className="pds-ws-banner pds-ws-banner--error">
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    Possible sensitive data detected ({formPiiHits.join(', ')}). Remove personal identifiers, phone numbers, Aadhaar, ration card numbers, OTPs, or passwords before saving.
                  </span>
                </div>
              )}

              <div className="pds-ws-card">
                <h2>Step 1: Shop context &amp; verification mark observation</h2>
                <p className="pds-ws-hint">
                  Use broad location info only. Never touch, open, or test-load a ration shop scale yourself.
                </p>

                <div className="pds-ws-grid pds-ws-grid--3">
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-state" className="pds-ws-label">State / UT</label>
                    <select
                      id="pds-ws-state"
                      className="pds-ws-select"
                      value={draft.form.state}
                      onChange={(e) => updateForm('state', e.target.value)}
                    >
                      {SUPPORTED_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-district" className="pds-ws-label">District (no personal address)</label>
                    <input
                      id="pds-ws-district"
                      type="text"
                      className="pds-ws-input"
                      placeholder="e.g., Central District"
                      value={draft.form.district}
                      onChange={(e) => updateForm('district', e.target.value)}
                    />
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-visit-date" className="pds-ws-label">Visit date</label>
                    <input
                      id="pds-ws-visit-date"
                      type="date"
                      className="pds-ws-input"
                      value={draft.form.visitDate}
                      onChange={(e) => updateForm('visitDate', e.target.value)}
                    />
                  </div>
                </div>

                <div className="pds-ws-grid pds-ws-grid--2">
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-area" className="pds-ws-label">General shop area / landmark (optional)</label>
                    <input
                      id="pds-ws-area"
                      type="text"
                      className="pds-ws-input"
                      placeholder="e.g., Ward 14 market road"
                      value={draft.form.shopArea}
                      onChange={(e) => updateForm('shopArea', e.target.value)}
                    />
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-mark" className="pds-ws-label">What did you notice about the scale&apos;s verification mark?</label>
                    <select
                      id="pds-ws-mark"
                      className="pds-ws-select"
                      value={draft.form.verificationMark}
                      onChange={(e) => updateForm('verificationMark', e.target.value)}
                    >
                      {SCALE_VERIFICATION_MARK_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id}>{opt.label}</option>
                      ))}
                    </select>
                    <p className="pds-ws-hint">
                      <Info size={13} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> {selectedMarkInfo.plainHint}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pds-ws-card">
                <h2>Receipt vs. scale reading check (advisory arithmetic only)</h2>
                <p className="pds-ws-hint">
                  Enter the printed receipt weight and what you observed on the scale display. This never determines tampering or legal fault.
                </p>

                <div className="pds-ws-grid pds-ws-grid--3">
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-commodity" className="pds-ws-label">Commodity (optional)</label>
                    <input
                      id="pds-ws-commodity"
                      type="text"
                      className="pds-ws-input"
                      placeholder="e.g., Wheat or Rice"
                      value={draft.form.commodity}
                      onChange={(e) => updateForm('commodity', e.target.value)}
                    />
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-receipt-kg" className="pds-ws-label">Printed receipt weight (kg)</label>
                    <input
                      id="pds-ws-receipt-kg"
                      type="number"
                      min="0"
                      max="500"
                      step="0.01"
                      className="pds-ws-input"
                      placeholder="e.g., 5.0"
                      value={draft.form.receiptKg}
                      onChange={(e) => updateForm('receiptKg', e.target.value)}
                    />
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-scale-kg" className="pds-ws-label">Observed scale display (kg)</label>
                    <input
                      id="pds-ws-scale-kg"
                      type="number"
                      min="0"
                      max="500"
                      step="0.01"
                      className="pds-ws-input"
                      placeholder="e.g., 4.8"
                      value={draft.form.scaleKg}
                      onChange={(e) => updateForm('scaleKg', e.target.value)}
                    />
                  </div>
                </div>

                <div className="pds-ws-field" style={{ maxWidth: '340px' }}>
                  <label htmlFor="pds-ws-tare" className="pds-ws-label">Was the empty bag / container zeroed (tared)?</label>
                  <select
                    id="pds-ws-tare"
                    className="pds-ws-select"
                    value={draft.form.tareZeroed}
                    onChange={(e) => updateForm('tareZeroed', e.target.value)}
                  >
                    <option value="unsure">Not sure</option>
                    <option value="yes">Yes — scale showed 0.00 before filling</option>
                    <option value="no">No — bag weight was included</option>
                  </select>
                </div>

                <div
                  role="status"
                  aria-live="polite"
                  className={`pds-ws-banner ${
                    scaleComparison.status === 'difference_noted'
                      ? 'pds-ws-banner--warn'
                      : scaleComparison.status === 'invalid'
                        ? 'pds-ws-banner--error'
                        : 'pds-ws-banner--ok'
                  }`}
                >
                  <Scale size={18} style={{ flexShrink: 0, marginTop: '2px' }} aria-hidden="true" />
                  <div>
                    <strong>{scaleComparison.advisoryNote}</strong>
                    <div className="pds-ws-hint" style={{ marginTop: '0.25rem' }}>
                      {scaleComparison.disclaimer}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pds-ws-card">
                <h2>
                  <ClipboardCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Required vs. optional evidence checklist
                </h2>
                <ul className="pds-ws-checklist">
                  {EVIDENCE_CHECKLIST_ITEMS.map((item) => (
                    <li key={item.id} className="pds-ws-check-item">
                      <input
                        id={`pds-ws-chk-${item.id}`}
                        type="checkbox"
                        checked={Boolean(draft.checkedEvidence[item.id])}
                        onChange={() => toggleEvidence(item.id)}
                      />
                      <label htmlFor={`pds-ws-chk-${item.id}`} style={{ cursor: 'pointer', flex: 1 }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                          <strong>{item.label}</strong>
                          <span className={item.required ? 'pds-ws-badge pds-ws-badge--warn' : 'pds-ws-badge'}>
                            {item.required ? 'Required' : 'Optional'}
                          </span>
                        </div>
                        <p className="pds-ws-hint" style={{ marginTop: '0.2rem' }}>{item.detail}</p>
                        <p className="pds-ws-hint" style={{ marginTop: '0.15rem' }}><em>Privacy:</em> {item.avoidTip}</p>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {/* TAB 2: Authorities & Rules separated by jurisdiction tier */}
          {activeTab === 'authorities' && (
            <section
              id="pds-ws-panel-authorities"
              role="tabpanel"
              aria-labelledby="pds-ws-tab-authorities"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}
            >
              <div className="pds-ws-card">
                <h2>Step 2: Inspection authorities &amp; rules (separated by jurisdiction)</h2>
                <p className="pds-ws-hint">
                  National, State/UT, District, Municipal, and Agency sources are kept strictly separate. Publication/effective dates show &ldquo;Not stated&rdquo; unless verified from a primary notification.
                </p>

                <div className="pds-ws-grid pds-ws-grid--3">
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-src-query" className="pds-ws-label">Search rules or authorities</label>
                    <input
                      id="pds-ws-src-query"
                      type="search"
                      className="pds-ws-input"
                      placeholder="e.g., Legal Metrology, Delhi, DGRO"
                      value={sourceQuery}
                      onChange={(e) => setSourceQuery(e.target.value)}
                    />
                  </div>
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-level-filter" className="pds-ws-label">Jurisdiction level</label>
                    <select
                      id="pds-ws-level-filter"
                      className="pds-ws-select"
                      value={levelFilter}
                      onChange={(e) => setLevelFilter(e.target.value)}
                    >
                      <option value="all">All 5 jurisdiction tiers</option>
                      {JURISDICTION_LEVELS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>{lvl.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-state-filter" className="pds-ws-label">State / UT scope</label>
                    <select
                      id="pds-ws-state-filter"
                      className="pds-ws-select"
                      value={stateFilter}
                      onChange={(e) => setStateFilter(e.target.value)}
                    >
                      <option value="all">All States &amp; Central</option>
                      {SUPPORTED_STATES.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pds-ws-toolbar-group">
                  <div className="pds-ws-field" style={{ minWidth: '220px' }}>
                    <label htmlFor="pds-ws-status-filter" className="pds-ws-label">Verification / freshness status</label>
                    <select
                      id="pds-ws-status-filter"
                      className="pds-ws-select"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">All active statuses</option>
                      <option value="needs_review">Flagged (stale / conflicting / incomplete / unavailable / unverified)</option>
                      {Object.entries(VERIFICATION_STATUS_META).map(([key, meta]) => (
                        <option key={key} value={key}>{meta.label}</option>
                      ))}
                    </select>
                  </div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', marginTop: '1.15rem' }}>
                    <input
                      type="checkbox"
                      checked={includeSuperseded}
                      onChange={(e) => setIncludeSuperseded(e.target.checked)}
                    />
                    Show superseded archived versions
                  </label>
                  <button type="button" className="pds-ws-btn" style={{ marginTop: '1.15rem' }} onClick={resetSourceFilters}>
                    <RotateCcw size={14} aria-hidden="true" /> Reset filters
                  </button>
                </div>

                <p className="pds-ws-hint">
                  Showing <strong>{filteredSources.counts.total}</strong> source(s) ({filteredSources.counts.needsReview} flagged for review). Reference date: {referenceDate}.
                </p>
              </div>

              {filteredSources.counts.total === 0 ? (
                <div role="status" className="pds-ws-state-box">
                  <p>No published sources match your current filters.</p>
                  <button type="button" className="pds-ws-btn pds-ws-btn--primary" onClick={resetSourceFilters}>
                    Clear filters
                  </button>
                </div>
              ) : (
                JURISDICTION_LEVELS.map((level) => {
                  const group = filteredSources.grouped[level.id] || [];
                  if (group.length === 0) return null;
                  return (
                    <section key={level.id} aria-label={`${level.label} sources`} className="pds-ws-card">
                      <h3>{level.label}</h3>
                      <p className="pds-ws-hint">{level.description}</p>
                      <div className="pds-ws-source-list">
                        {group.map((src) => {
                          const effStatus = src.freshness.effectiveStatus;
                          const meta = VERIFICATION_STATUS_META[effStatus] || VERIFICATION_STATUS_META.unverified;
                          const href = safeHttpUrl(src.url);
                          return (
                            <article key={src.id} className="pds-ws-source-card">
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center', justifyContent: 'space-between' }}>
                                <strong>{src.title}</strong>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                                  <span className="pds-ws-badge">{level.shortLabel}</span>
                                  <span className={getToneClass(effStatus)}>{meta.label}</span>
                                  <span className="pds-ws-badge pds-ws-badge--muted">v{src.recordVersion || 1}</span>
                                </div>
                              </div>

                              <div className="pds-ws-meta-row">
                                <span><strong>Authority:</strong> {src.issuingAuthority}</span>
                                <span><strong>Jurisdiction:</strong> {src.jurisdiction}</span>
                                <span><strong>Provenance:</strong> {src.provenance}</span>
                                <span><strong>Pub/Effective:</strong> {src.publicationDate || 'Not stated'} / {src.effectiveDate || 'Not stated'}</span>
                                <span><strong>Last verified:</strong> {src.lastVerifiedAt}</span>
                                {src.freshness.ageDays !== null && (
                                  <span><strong>Age:</strong> {src.freshness.ageDays}d (review every {src.freshness.reviewIntervalDays}d)</span>
                                )}
                              </div>

                              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.5 }}>{src.summary}</p>
                              <p className="pds-ws-hint"><strong>Practical next step:</strong> {src.plainAction}</p>

                              {src.conflictNote && (
                                <div role="note" className="pds-ws-banner pds-ws-banner--error" style={{ margin: 0, padding: '0.55rem 0.75rem' }}>
                                  <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                                  <span><strong>Conflict flag:</strong> {src.conflictNote}</span>
                                </div>
                              )}

                              {src.supersededBy && (
                                <p className="pds-ws-hint"><strong>Superseded by:</strong> <code>{src.supersededBy}</code></p>
                              )}

                              {src.reviewerNote && (
                                <p className="pds-ws-hint"><strong>Reviewer note:</strong> {src.reviewerNote}</p>
                              )}

                              <div>
                                {href ? (
                                  <a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="pds-ws-link"
                                  >
                                    Open official source <ExternalLink size={13} aria-hidden="true" />
                                  </a>
                                ) : (
                                  <span className="pds-ws-badge pds-ws-badge--error">Official link unavailable — verify on State/UT portal</span>
                                )}
                              </div>

                              {Array.isArray(src.amendmentHistory) && src.amendmentHistory.length > 0 && (
                                <details>
                                  <summary className="pds-ws-summary-toggle" style={{ cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
                                    <History size={13} aria-hidden="true" style={{ verticalAlign: 'text-bottom' }} /> Version &amp; amendment history ({src.amendmentHistory.length})
                                  </summary>
                                  <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                    {src.amendmentHistory.map((h) => (
                                      <li key={`${src.id}-v${h.version}-${h.changedAt}`}>
                                        v{h.version} ({h.changedAt}, {h.changeType}): {h.note}
                                      </li>
                                    ))}
                                  </ul>
                                </details>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })
              )}
            </section>
          )}

          {/* TAB 3: User-entered evidence & complaint chronology */}
          {activeTab === 'chronology' && (
            <section
              id="pds-ws-panel-chronology"
              role="tabpanel"
              aria-labelledby="pds-ws-tab-chronology"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}
            >
              <div className="pds-ws-card">
                <h2>Step 3: Personal complaint &amp; evidence chronology</h2>
                <div role="note" className="pds-ws-banner pds-ws-banner--warn">
                  <Info size={18} style={{ flexShrink: 0 }} aria-hidden="true" />
                  <span>
                    Every entry below is strictly labelled <strong>User-entered note — NOT official case status</strong>. Civic Help Setu never displays fabricated live status, deadlines, or approvals.
                  </span>
                </div>

                <div className="pds-ws-field" style={{ maxWidth: '460px' }}>
                  <label htmlFor="pds-ws-stage" className="pds-ws-label">Personal progress stage (self-reported only)</label>
                  <select
                    id="pds-ws-stage"
                    className="pds-ws-select"
                    value={draft.form.complaintStage}
                    onChange={(e) => updateForm('complaintStage', e.target.value)}
                  >
                    {COMPLAINT_STAGE_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </div>

                <form onSubmit={handleAddChronology} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="pds-ws-grid pds-ws-grid--2">
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-entry-date" className="pds-ws-label">Event date *</label>
                      <input
                        id="pds-ws-entry-date"
                        type="date"
                        className="pds-ws-input"
                        value={entryDate}
                        onChange={(e) => setEntryDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-entry-title" className="pds-ws-label">Short event title *</label>
                      <input
                        id="pds-ws-entry-title"
                        type="text"
                        className="pds-ws-input"
                        placeholder="e.g., Noted printed receipt weight at counter"
                        value={entryTitle}
                        onChange={(e) => setEntryTitle(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-entry-detail" className="pds-ws-label">Factual observation (no personal IDs, phones, OTPs, or accusations)</label>
                    <textarea
                      id="pds-ws-entry-detail"
                      className="pds-ws-textarea"
                      placeholder="Describe only dates, printed weights, and visible verification-mark details."
                      value={entryDetail}
                      onChange={(e) => setEntryDetail(e.target.value)}
                    />
                  </div>

                  {(liveNeutralityWarnings.length > 0 || entryWarnings.length > 0) && (
                    <div role="note" className="pds-ws-banner pds-ws-banner--warn">
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                      <div>
                        <strong>Tip for factual wording:</strong>{' '}
                        {(liveNeutralityWarnings.length > 0 ? liveNeutralityWarnings : entryWarnings)
                          .map((w) => `Consider replacing "${w.term}" with "${w.suggestion}".`)
                          .join(' ')}
                      </div>
                    </div>
                  )}

                  {entryErrors.length > 0 && (
                    <div role="alert" className="pds-ws-banner pds-ws-banner--error">
                      <AlertTriangle size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                        {entryErrors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <button type="submit" className="pds-ws-btn pds-ws-btn--primary">
                      Add user-entered note
                    </button>
                  </div>
                </form>
              </div>

              <div className="pds-ws-card">
                <h3>Recorded personal timeline ({draft.chronology.length})</h3>
                {draft.chronology.length === 0 ? (
                  <p className="pds-ws-hint">No personal timeline notes yet. Add an event above to build a chronological record.</p>
                ) : (
                  <ul className="pds-ws-chronology">
                    {draft.chronology.map((entry) => (
                      <li key={entry.id} className="pds-ws-chronology-item">
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.4rem', alignItems: 'center' }}>
                          <div>
                            <strong>{entry.date} — {entry.title}</strong>{' '}
                            <span className="pds-ws-badge pds-ws-badge--user">User-entered — not official status</span>
                          </div>
                          <button
                            type="button"
                            className="pds-ws-btn pds-ws-btn--danger"
                            onClick={() => handleRemoveChronology(entry.id)}
                            aria-label={`Remove note ${entry.title}`}
                          >
                            <Trash2 size={13} aria-hidden="true" /> Remove
                          </button>
                        </div>
                        {entry.detail && <p style={{ margin: 0, fontSize: '0.88rem' }}>{entry.detail}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}

          {/* TAB 4: Plain-language glossary & printable summary */}
          {activeTab === 'summary' && (
            <section
              id="pds-ws-panel-summary"
              role="tabpanel"
              aria-labelledby="pds-ws-tab-summary"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}
            >
              <div className="pds-ws-card">
                <h2>
                  <Printer size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Step 4: Review, redact &amp; print preparation summary
                </h2>
                <p className="pds-ws-hint">
                  Review your generated summary carefully before copying, downloading, or printing. This summary is automatically redacted for common sensitive identifiers and preserves source URLs, jurisdictions, and last-verified dates.
                </p>

                <pre className="pds-ws-pre" aria-label="Generated complaint preparation summary">{summary.text}</pre>

                <label className="pds-ws-no-print" style={{ display: 'inline-flex', alignItems: 'flex-start', gap: '0.45rem', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={summaryReviewed}
                    onChange={(e) => {
                      setSummaryReviewed(e.target.checked);
                      setCopyFeedback('');
                    }}
                  />
                  <span>
                    I reviewed this summary, removed any personal identifiers, and understand Civic Help Setu has not filed anything or confirmed official status.
                  </span>
                </label>

                <div className="pds-ws-toolbar-group pds-ws-no-print">
                  <button type="button" className="pds-ws-btn pds-ws-btn--primary" onClick={handleCopySummary}>
                    <Copy size={14} aria-hidden="true" /> Copy reviewed summary
                  </button>
                  <button type="button" className="pds-ws-btn" onClick={handleDownloadSummary}>
                    <Download size={14} aria-hidden="true" /> Download (.txt)
                  </button>
                  <button type="button" className="pds-ws-btn" onClick={handlePrint}>
                    <Printer size={14} aria-hidden="true" /> Print summary
                  </button>
                </div>

                {copyFeedback && (
                  <p role="status" aria-live="polite" className="pds-ws-hint">
                    <strong>{copyFeedback}</strong>
                  </p>
                )}
              </div>

              <div className="pds-ws-card">
                <h2>
                  <BookOpen size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Plain-language glossary of official terms
                </h2>
                <p className="pds-ws-hint">
                  General guidance written in plain English. Official statutory definitions remain with the issuing authority.
                </p>
                <dl className="pds-ws-glossary">
                  {PLAIN_LANGUAGE_GLOSSARY.map((item) => (
                    <div key={item.term} className="pds-ws-glossary-item">
                      <dt>{item.term}</dt>
                      <dd>{item.plain}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          )}

          {/* TAB 5: Public source submission, reviewer notes & auditable change log */}
          {activeTab === 'review' && (
            <section
              id="pds-ws-panel-review"
              role="tabpanel"
              aria-labelledby="pds-ws-tab-review"
              style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}
            >
              <div className="pds-ws-card">
                <h2>Step 5: Suggest or flag a public source record</h2>
                <p className="pds-ws-hint">
                  New proposals are validated, checked for duplicates, blocked if containing sensitive data, and strictly tagged <strong>unverified submission</strong> until reviewed by an authorised maintainer.
                </p>
                <form onSubmit={handleProposalSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div className="pds-ws-grid pds-ws-grid--2">
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-prop-title" className="pds-ws-label">Source title *</label>
                      <input
                        id="pds-ws-prop-title"
                        type="text"
                        className="pds-ws-input"
                        value={proposal.title}
                        onChange={(e) => setProposal((p) => ({ ...p, title: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-prop-auth" className="pds-ws-label">Issuing authority *</label>
                      <input
                        id="pds-ws-prop-auth"
                        type="text"
                        className="pds-ws-input"
                        value={proposal.issuingAuthority}
                        onChange={(e) => setProposal((p) => ({ ...p, issuingAuthority: e.target.value }))}
                        required
                      />
                    </div>
                  </div>
                  <div className="pds-ws-grid pds-ws-grid--3">
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-prop-level" className="pds-ws-label">Jurisdiction level</label>
                      <select
                        id="pds-ws-prop-level"
                        className="pds-ws-select"
                        value={proposal.jurisdictionLevel}
                        onChange={(e) => setProposal((p) => ({ ...p, jurisdictionLevel: e.target.value }))}
                      >
                        {JURISDICTION_LEVELS.map((lvl) => (
                          <option key={lvl.id} value={lvl.id}>{lvl.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-prop-jur" className="pds-ws-label">Jurisdiction name *</label>
                      <input
                        id="pds-ws-prop-jur"
                        type="text"
                        className="pds-ws-input"
                        value={proposal.jurisdiction}
                        onChange={(e) => setProposal((p) => ({ ...p, jurisdiction: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="pds-ws-field">
                      <label htmlFor="pds-ws-prop-url" className="pds-ws-label">Official HTTPS URL</label>
                      <input
                        id="pds-ws-prop-url"
                        type="url"
                        className="pds-ws-input"
                        placeholder="https://example.gov.in/"
                        value={proposal.url}
                        onChange={(e) => setProposal((p) => ({ ...p, url: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div className="pds-ws-field">
                    <label htmlFor="pds-ws-prop-summary" className="pds-ws-label">Plain-language note</label>
                    <textarea
                      id="pds-ws-prop-summary"
                      className="pds-ws-textarea"
                      value={proposal.summary}
                      onChange={(e) => setProposal((p) => ({ ...p, summary: e.target.value }))}
                    />
                  </div>
                  {proposalErrors.length > 0 && (
                    <div role="alert" className="pds-ws-banner pds-ws-banner--error">
                      <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                        {proposalErrors.map((err) => (
                          <li key={err}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {proposalFeedback && (
                    <p role="status" className="pds-ws-hint"><strong>{proposalFeedback}</strong></p>
                  )}
                  <div>
                    <button type="submit" className="pds-ws-btn pds-ws-btn--primary">
                      Submit unverified source proposal
                    </button>
                  </div>
                </form>
              </div>

              <div className="pds-ws-card">
                <h3>Reviewer moderation queue</h3>
                {!canReviewPublicRecords ? (
                  <p className="pds-ws-hint">
                    Reviewer approval actions require maintainer/admin permission (<code>pdsWeighingScale.review</code>). Citizens may still submit unverified proposals and inspect the public change history below.
                  </p>
                ) : (
                  <div className="pds-ws-source-list">
                    {reviewFeedback && (
                      <p role="status" className="pds-ws-hint"><strong>{reviewFeedback}</strong></p>
                    )}
                    {sources.slice(0, 6).map((src) => (
                      <div key={src.id} className="pds-ws-source-card">
                        <strong>{src.title} ({src.verificationStatus})</strong>
                        <label htmlFor={`pds-ws-rn-${src.id}`} className="pds-ws-label">Reviewer note (required, min 8 chars)</label>
                        <input
                          id={`pds-ws-rn-${src.id}`}
                          type="text"
                          className="pds-ws-input"
                          value={reviewNotes[src.id] || ''}
                          onChange={(e) => setReviewNotes((prev) => ({ ...prev, [src.id]: e.target.value }))}
                        />
                        <div className="pds-ws-toolbar-group">
                          <button type="button" className="pds-ws-btn pds-ws-btn--primary" onClick={() => handleReviewDecision(src.id, VERIFICATION_STATUSES.VERIFIED)}>
                            Approve verified
                          </button>
                          <button type="button" className="pds-ws-btn" onClick={() => handleReviewDecision(src.id, VERIFICATION_STATUSES.CONFLICTING)}>
                            Flag conflicting
                          </button>
                          <button type="button" className="pds-ws-btn" onClick={() => handleReviewDecision(src.id, VERIFICATION_STATUSES.STALE)}>
                            Mark stale
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pds-ws-card">
                <h3>
                  <History size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Auditable public record change history
                </h3>
                <p className="pds-ws-hint">
                  Chain integrity: <strong>{chainCheck.valid ? 'Verified' : `Warning: ${chainCheck.reason}`}</strong>
                </p>
                <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.83rem' }}>
                  {changeLog.map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.action}</strong> on <code>{entry.targetId}</code> ({entry.timestamp}, actor: {entry.actorRole}) — {entry.note}{' '}
                      <span className="pds-ws-hint">[hash: <code>{entry.hash}</code>]</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>
          )}
        </main>
      )}
    </div>
  );
}
