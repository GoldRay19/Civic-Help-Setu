import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { createCanvasEncoder } from '../services/attachmentCanvasEncoder';
import { DEFAULT_POLICY, formatBytes } from '../services/attachmentSafeUploadService';
import { fillTextPrintWindow, PETITION_PRINT_BODY_STYLE } from '../utils/printHtml';
import {
  CHRONOLOGY_EVENT_TYPES,
  COMMUNITY_INCIDENT_OBSERVATIONS,
  CONSUMER_COMPLAINT_CHANNELS,
  DEFAULT_REFERENCE_DATE,
  GLOSSARY_TERMS,
  ISSUE_TYPES,
  JURISDICTIONS,
  NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_RECALL_NOTICES,
  OFFICIAL_SOURCES,
  PRODUCT_CATEGORIES,
  PRODUCT_SAFETY_EVIDENCE_CHECKLIST,
  RECORD_CATEGORIES,
  SOURCE_REVIEW_STATES,
  UPLOAD_PRIVACY_DISCLOSURE,
  buildRedactedProductSafetyExport,
  createChronologyEntry,
  createDefaultFilters,
  createDefaultIntake,
  createSourceGovernanceEngine,
  evaluateProductSafetyEvidenceReadiness,
  getAuthoritySourcedSafeHandling,
  hasForbiddenProductSafetyPII,
  matchOfficialRecallNotices,
  routeProductSafetyChannel,
  searchAndFilterProductSafetyRecords,
  sortChronologyEntries,
  validateAndPrepareEvidenceFile,
} from '../services/productSafetyService';
import {
  clearProductSafetyState,
  loadProductSafetyState,
  saveProductSafetyState,
} from '../services/productSafetyStorage';
import './ProductSafetyWorkspace.css';

const TABS = Object.freeze([
  { id: 'routing', key: 'productSafety.tabs.routing', fallback: '1. Category & Regulator Routing' },
  { id: 'evidence', key: 'productSafety.tabs.evidence', fallback: '2. Evidence, Chronology & Safe Files' },
  { id: 'records', key: 'productSafety.tabs.records', fallback: '3. Recalls vs Complaints vs Incidents' },
  { id: 'export', key: 'productSafety.tabs.export', fallback: '4. Redacted Export & Glossary' },
]);

function readFileBytes(file) {
  if (typeof file?.arrayBuffer === 'function') {
    return file.arrayBuffer().then((buf) => new Uint8Array(buf));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected file.'));
    reader.readAsArrayBuffer(file);
  });
}

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(href);
}

export default function ProductSafetyWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <ProductSafetyWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function ProductSafetyWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
  encoder,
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
  const [activeTab, setActiveTab] = useState('routing');
  const [liveMessage, setLiveMessage] = useState('');

  const [loadStatus, setLoadStatus] = useState(loadInitialData ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [partialNotice, setPartialNotice] = useState('');
  const [isOffline, setIsOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });

  const [governanceEngine] = useState(() =>
    createSourceGovernanceEngine({
      initialSources: OFFICIAL_SOURCES,
      initialIncidents: COMMUNITY_INCIDENT_OBSERVATIONS,
      enforceClientPermission: true,
    })
  );
  const [sources, setSources] = useState(() => governanceEngine.getSources());
  const [userIncidents, setUserIncidents] = useState(() => governanceEngine.getIncidents());
  const [submissions, setSubmissions] = useState(() => governanceEngine.getSubmissions());
  const [auditEntries, setAuditEntries] = useState([]);

  const initialStored = useMemo(
    () => loadProductSafetyState({ storage: customStorage, actorId }),
    [customStorage, actorId]
  );

  const [consentGranted, setConsentGranted] = useState(Boolean(initialStored.consentGranted));
  const [intake, setIntake] = useState(() => createDefaultIntake(initialStored.intake));
  const [chronology, setChronology] = useState(() => sortChronologyEntries(initialStored.chronology || []));
  const [attachments, setAttachments] = useState(() => initialStored.attachments || []);
  const [uploadConsent, setUploadConsent] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadFeedback, setUploadFeedback] = useState('');
  const [draftFeedback, setDraftFeedback] = useState('');

  const [chronologyDraft, setChronologyDraft] = useState({
    occurredAt: referenceDate,
    eventType: 'defect_observed',
    channel: '',
    summary: '',
    evidenceRef: '',
  });
  const [chronologyFeedback, setChronologyFeedback] = useState('');

  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [exportFeedback, setExportFeedback] = useState('');

  const [filters, setFilters] = useState(() => createDefaultFilters());

  // Optional explicit user-submitted incident report (never auto-submitted)
  const [incidentForm, setIncidentForm] = useState({
    productCategory: 'electrical_appliances',
    issueType: 'thermal_electrical_hazard',
    jurisdiction: 'All India',
    modelHint: '',
    batchHint: '',
    incidentDate: referenceDate,
    summary: '',
    explicitConfirm: false,
  });
  const [incidentFeedback, setIncidentFeedback] = useState('');

  // Public source/jurisdiction review flag
  const [flagForm, setFlagForm] = useState({
    sourceId: 'src-cibrc-insecticide-oversight',
    flagType: 'stale_or_broken_link',
    details: '',
    proposedUrl: '',
    explicitConfirm: false,
  });
  const [flagFeedback, setFlagFeedback] = useState('');

  const [moderationReasons, setModerationReasons] = useState({});
  const [moderationFeedback, setModerationFeedback] = useState('');

  const tabRefs = useRef({});
  const announce = useCallback((msg) => setLiveMessage(msg), []);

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

  const runInitialLoad = useCallback(async () => {
    if (!loadInitialData) {
      setLoadStatus('ready');
      return;
    }
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await loadInitialData();
      if (result?.partial) {
        setPartialNotice(result.partialMessage || 'Some jurisdiction records are still awaiting verification.');
      } else {
        setPartialNotice('');
      }
      setLoadStatus('ready');
    } catch (err) {
      setLoadError(err?.message || 'Unable to load product safety records right now.');
      setLoadStatus('failure');
    }
  }, [loadInitialData]);

  useEffect(() => {
    if (!loadInitialData) return undefined;
    let active = true;
    Promise.resolve(loadInitialData())
      .then((result) => {
        if (!active) return;
        if (result?.partial) {
          setPartialNotice(result.partialMessage || 'Some jurisdiction records are still awaiting verification.');
        } else {
          setPartialNotice('');
        }
        setLoadStatus('ready');
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err?.message || 'Unable to load product safety records right now.');
        setLoadStatus('failure');
      });
    return () => {
      active = false;
    };
  }, [loadInitialData]);

  const routing = useMemo(
    () =>
      routeProductSafetyChannel({
        productCategory: intake.productCategory,
        issueType: intake.issueType,
        jurisdiction: intake.jurisdiction,
        isECommerce: intake.isECommerce,
        manufacturerContacted: intake.manufacturerContacted,
      }),
    [intake.productCategory, intake.issueType, intake.jurisdiction, intake.isECommerce, intake.manufacturerContacted]
  );

  const safeHandling = useMemo(
    () =>
      getAuthoritySourcedSafeHandling({
        productCategory: intake.productCategory,
        issueType: intake.issueType,
        sources,
        referenceDate,
      }),
    [intake.productCategory, intake.issueType, sources, referenceDate]
  );

  const readiness = useMemo(
    () => evaluateProductSafetyEvidenceReadiness(intake, attachments),
    [intake, attachments]
  );

  const recallMatchResult = useMemo(
    () =>
      matchOfficialRecallNotices({
        productCategory: intake.productCategory,
        productBrand: intake.productBrand,
        modelNumber: intake.modelNumber,
        batchCode: intake.batchCode,
        recalls: OFFICIAL_RECALL_NOTICES,
      }),
    [intake.productCategory, intake.productBrand, intake.modelNumber, intake.batchCode]
  );

  const searchResults = useMemo(
    () =>
      searchAndFilterProductSafetyRecords({
        filters,
        sources,
        recalls: OFFICIAL_RECALL_NOTICES,
        complaintChannels: CONSUMER_COMPLAINT_CHANNELS,
        userIncidents,
        referenceDate,
      }),
    [filters, sources, userIncidents, referenceDate]
  );

  const intakeHasPII = useMemo(() => hasForbiddenProductSafetyPII(intake), [intake]);

  const redactedExport = useMemo(
    () =>
      buildRedactedProductSafetyExport({
        intake,
        chronology,
        attachments,
        routing,
        recallMatchResult,
        reviewConfirmed,
        referenceDate,
      }),
    [intake, chronology, attachments, routing, recallMatchResult, reviewConfirmed, referenceDate]
  );

  const handleIntakeChange = (patch) => {
    setIntake((prev) => ({ ...prev, ...patch }));
    setReviewConfirmed(false);
    setDraftFeedback('');
  };

  const toggleChecklistItem = (id) => {
    setIntake((prev) => {
      const current = new Set(prev.completedChecklistIds || []);
      if (current.has(id)) current.delete(id);
      else current.add(id);
      return { ...prev, completedChecklistIds: Array.from(current) };
    });
    setReviewConfirmed(false);
  };

  const handleAddChronology = (event) => {
    event.preventDefault();
    const res = createChronologyEntry(chronologyDraft, String(chronology.length + 1));
    if (!res.ok) {
      setChronologyFeedback(res.error);
      announce(res.error);
      return;
    }
    setChronology((prev) => sortChronologyEntries([...prev, res.entry]));
    setChronologyDraft((prev) => ({ ...prev, summary: '', evidenceRef: '' }));
    setChronologyFeedback('Chronology entry added privately to this workspace.');
    setReviewConfirmed(false);
    announce('Chronology entry added.');
  };

  const handleRemoveChronology = (id) => {
    setChronology((prev) => prev.filter((item) => item.id !== id));
    setReviewConfirmed(false);
    announce('Chronology entry removed.');
  };

  const handleSaveDraftLocally = () => {
    if (!consentGranted) {
      setDraftFeedback('Enable local storage consent first before saving private chronology drafts.');
      return;
    }
    const res = saveProductSafetyState(
      {
        consentGranted,
        lowBandwidthMode: lowBandwidth,
        plainLanguageMode: plainLanguage,
        intake,
        chronology,
        attachments,
      },
      { storage: customStorage, actorId }
    );
    if (res.ok) {
      setDraftFeedback('Private draft & chronology saved locally on this device.');
      announce('Private draft saved.');
    } else {
      setDraftFeedback(`Unable to save locally (${res.reason}).`);
    }
  };

  const handleClearSavedDraft = () => {
    clearProductSafetyState({ storage: customStorage, actorId });
    setConsentGranted(false);
    setIntake(createDefaultIntake());
    setChronology([]);
    setAttachments([]);
    setReviewConfirmed(false);
    setDraftFeedback('Saved local workspace data cleared.');
    announce('Local workspace data cleared.');
  };

  const handleFileUpload = async (event) => {
    setUploadError('');
    setUploadFeedback('');
    const file = event.target.files?.[0];
    if (!file) return;
    if (!uploadConsent) {
      setUploadError('Confirm the local privacy disclosure before choosing an evidence file.');
      return;
    }
    try {
      const bytes = await readFileBytes(file);
      const imageEncoder = encoder || createCanvasEncoder();
      const prepared = await validateAndPrepareEvidenceFile(
        { name: file.name, type: file.type, bytes },
        attachments,
        { encoder: imageEncoder, policy: DEFAULT_POLICY }
      );
      if (!prepared.ok) {
        setUploadError(`${prepared.error}${prepared.fix ? ` ${prepared.fix}` : ''}`);
        return;
      }
      setAttachments((prev) => [...prev, prepared.attachment]);
      setReviewConfirmed(false);
      setUploadFeedback(
        `Sanitized "${prepared.attachment.displayName}" locally (${formatBytes(prepared.attachment.finalBytes)}). Metadata stripped: ${prepared.attachment.metadataRemoved.join(', ') || 'verified clean'}.`
      );
    } catch (err) {
      setUploadError(err?.message || 'Unable to process selected file.');
    } finally {
      event.target.value = '';
    }
  };

  const handleSubmitUserIncident = (event) => {
    event.preventDefault();
    if (!incidentForm.explicitConfirm) {
      setIncidentFeedback('Tick the explicit confirmation box before submitting an unverified incident observation.');
      return;
    }
    const res = governanceEngine.submitUserIncidentReport(incidentForm);
    if (!res.ok) {
      setIncidentFeedback(res.error);
      return;
    }
    setUserIncidents(governanceEngine.getIncidents());
    setIncidentForm((prev) => ({ ...prev, summary: '', modelHint: '', batchHint: '', explicitConfirm: false }));
    setIncidentFeedback(
      'Observation queued as an unverified user incident report (awaiting_verification). It remains separate from official recalls.'
    );
    announce('User incident observation queued separately for review.');
  };

  const handleSubmitSourceFlag = (event) => {
    event.preventDefault();
    if (!flagForm.explicitConfirm) {
      setFlagFeedback('Tick the confirmation box to submit a source/jurisdiction review flag.');
      return;
    }
    const res = governanceEngine.submitSourceFlag(flagForm);
    if (!res.ok) {
      setFlagFeedback(res.error);
      return;
    }
    setSubmissions(governanceEngine.getSubmissions());
    setFlagForm((prev) => ({ ...prev, details: '', proposedUrl: '', explicitConfirm: false }));
    setFlagFeedback('Source/jurisdiction review flag queued as awaiting_verification.');
    announce('Source review flag queued.');
  };

  const handleModerateItem = (targetKind, targetId, decision) => {
    const reason = moderationReasons[targetId] || '';
    try {
      const res = governanceEngine.moderateItem(currentUser, {
        targetKind,
        targetId,
        decision,
        reason,
      });
      if (!res.ok) {
        setModerationFeedback(res.error);
        return;
      }
      setSources(governanceEngine.getSources());
      setUserIncidents(governanceEngine.getIncidents());
      setSubmissions(governanceEngine.getSubmissions());
      setAuditEntries(governanceEngine.getAuditLog(currentUser));
      setModerationFeedback(`Updated ${targetKind} "${targetId}" to ${decision}.`);
    } catch (err) {
      setModerationFeedback(err?.message || 'Moderation permission denied.');
    }
  };

  const handleCopyExport = async () => {
    if (!reviewConfirmed) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(redactedExport.markdownText);
        setExportFeedback('Redacted Markdown summary copied to clipboard.');
      } else {
        setExportFeedback('Clipboard unavailable in this environment; use Download Redacted Markdown instead.');
      }
    } catch {
      setExportFeedback('Clipboard unavailable; use Download Redacted Markdown instead.');
    }
  };

  const handlePrintExport = () => {
    if (!reviewConfirmed || typeof window === 'undefined') return;
    const printWin = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWin) {
      setExportFeedback('Pop-up blocked; download the redacted Markdown file to print.');
      return;
    }
    fillTextPrintWindow(
      printWin,
      'Consumer Product Safety Redacted Summary',
      redactedExport.markdownText,
      PETITION_PRINT_BODY_STYLE
    );
    if (typeof printWin.print === 'function') printWin.print();
  };

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  return (
    <div className={`chs-ps-workspace${lowBandwidth ? ' chs-ps-compact' : ''}`}>
      <a className="chs-ps-skip-link" href="#chs-ps-main">
        Skip to product safety workspace
      </a>

      <div aria-live="polite" className="chs-ps-sr-only">
        {liveMessage}
      </div>

      <StandardPageHeader
        eyebrow={t('productSafety.eyebrow', 'Consumer Product Safety & Regulator Routing')}
        eyebrowIcon={<ShieldAlert size={16} />}
        badgeText={t('productSafety.badge', 'No Auto-Submit • Authority Safe Handling • Redacted Export')}
        badgeType="accent"
        title={
          plainLanguage
            ? t('productSafety.plainTitle', 'Check Which Safety Authority Handles a Product Issue')
            : t(
                'productSafety.title',
                'Consumer Product Safety Incident Evidence & Regulator Routing Workspace'
              )
        }
        subtitle={t(
          'productSafety.subtitle',
          'Identify the likely regulator and manufacturer channel, follow authority-sourced safe-handling guidance, build a private incident chronology, and export a redacted evidence pack without auto-submitting.'
        )}
      />

      <div className="chs-ps-toolbar">
        <div className="chs-ps-toolbar-group">
          <button
            type="button"
            className="chs-ps-btn"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((prev) => !prev)}
          >
            {plainLanguage ? 'Standard Legal Labels' : 'Plain Language Mode'}
          </button>
          <button
            type="button"
            className="chs-ps-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? 'Standard Layout' : 'Low-Bandwidth Compact Mode'}
          </button>
          {language !== 'en' && <UntranslatedBadge />}
        </div>
        <div className="chs-ps-toolbar-group">
          <span className="chs-ps-badge chs-ps-badge-complaint">
            Readiness: {readiness.readinessScore}% ({readiness.readyCount}/{readiness.totalPillars})
          </span>
        </div>
      </div>

      {isOffline && (
        <div className="chs-ps-banner chs-ps-banner-offline" data-testid="chs-ps-offline-banner" role="status">
          <span>
            <WifiOff size={16} aria-hidden="true" /> Offline mode active: official routing rules, checklists, and
            redacted exports continue working locally.
          </span>
        </div>
      )}

      {loadStatus === 'loading' && (
        <div className="chs-ps-banner chs-ps-banner-info" data-testid="chs-ps-loading" role="status">
          <span>Loading official regulator routing rules and source provenance...</span>
        </div>
      )}

      {partialNotice && (
        <div className="chs-ps-banner chs-ps-banner-warning" data-testid="chs-ps-partial-banner" role="status">
          <span>{partialNotice}</span>
        </div>
      )}

      {loadStatus === 'failure' && (
        <div className="chs-ps-banner chs-ps-banner-danger" data-testid="chs-ps-error-banner" role="alert">
          <span>{loadError}</span>
          <button type="button" className="chs-ps-btn" onClick={runInitialLoad}>
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      )}

      <div className="chs-ps-banner chs-ps-banner-info" role="note">
        <div>
          <strong>No Diagnosis &amp; No Automatic Submission:</strong> {NO_DIAGNOSIS_OR_UNSAFE_CLAIM_DISCLAIMER}{' '}
          {OFFICIAL_HANDOFF_NOTICE}
        </div>
      </div>

      <main id="chs-ps-main">
        <div className="chs-ps-tablist" role="tablist" aria-label="Product safety workspace steps">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              className="chs-ps-tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
              onClick={() => setActiveTab(tab.id)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: CATEGORY & REGULATOR ROUTING + AUTHORITY SAFE HANDLING */}
        {activeTab === 'routing' && (
          <section id="panel-routing" role="tabpanel" aria-labelledby="tab-routing">
            <div className="chs-ps-grid-2">
              <div className="chs-ps-card">
                <h2>1. Classify Product Category, Issue &amp; Jurisdiction</h2>
                <div className="chs-ps-field">
                  <label htmlFor="ps-category">Household Product Category</label>
                  <select
                    id="ps-category"
                    className="chs-ps-select"
                    value={intake.productCategory}
                    onChange={(e) => handleIntakeChange({ productCategory: e.target.value })}
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <span className="chs-ps-muted">Examples: {routing.productCategory.examples}</span>
                </div>

                <div className="chs-ps-field">
                  <label htmlFor="ps-issue">Observed Safety or Compliance Issue</label>
                  <select
                    id="ps-issue"
                    className="chs-ps-select"
                    value={intake.issueType}
                    onChange={(e) => handleIntakeChange({ issueType: e.target.value })}
                  >
                    {ISSUE_TYPES.map((issue) => (
                      <option key={issue.id} value={issue.id}>
                        {issue.label}
                      </option>
                    ))}
                  </select>
                  <span className="chs-ps-muted">{routing.issueType.summary}</span>
                </div>

                <div className="chs-ps-field">
                  <label htmlFor="ps-jurisdiction">Jurisdiction (Central or State Enforcement)</label>
                  <select
                    id="ps-jurisdiction"
                    className="chs-ps-select"
                    value={intake.jurisdiction}
                    onChange={(e) => handleIntakeChange({ jurisdiction: e.target.value })}
                  >
                    {JURISDICTIONS.map((jur) => (
                      <option key={jur} value={jur}>
                        {jur}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="chs-ps-check-row">
                  <input
                    type="checkbox"
                    checked={intake.isECommerce}
                    onChange={(e) => handleIntakeChange({ isECommerce: e.target.checked })}
                  />
                  <span>Purchased through an online e-commerce marketplace</span>
                </label>

                <label className="chs-ps-check-row">
                  <input
                    type="checkbox"
                    checked={intake.manufacturerContacted}
                    onChange={(e) => handleIntakeChange({ manufacturerContacted: e.target.checked })}
                  />
                  <span>I have already contacted the manufacturer or seller grievance desk</span>
                </label>
              </div>

              <div className="chs-ps-card" data-testid="chs-ps-routing-result">
                <h2>Likely Official Regulator &amp; Escalation Channels</h2>
                <p className="chs-ps-muted">
                  <strong>Standard Mark to Inspect:</strong> {routing.markToInspect}
                </p>

                <div className="chs-ps-record-list">
                  <div className="chs-ps-record-card">
                    <div className="chs-ps-meta-row">
                      <span className="chs-ps-badge chs-ps-badge-recall">Primary Sector Regulator</span>
                      <strong>{routing.primaryRegulator.name}</strong>
                    </div>
                    <p className="chs-ps-muted">{routing.primaryRegulator.scope}</p>
                    <a
                      className="chs-ps-btn"
                      href={routing.primaryRegulator.grievancePortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Official Portal <ExternalLink size={14} />
                    </a>
                  </div>

                  <div className="chs-ps-record-card">
                    <div className="chs-ps-meta-row">
                      <span className="chs-ps-badge chs-ps-badge-complaint">Secondary / Statutory Backup</span>
                      <strong>{routing.secondaryRegulator.name}</strong>
                    </div>
                    <p className="chs-ps-muted">{routing.secondaryRegulator.scope}</p>
                    <a
                      className="chs-ps-btn"
                      href={routing.secondaryRegulator.grievancePortalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Open Backup Regulator <ExternalLink size={14} />
                    </a>
                  </div>

                  <div className="chs-ps-record-card">
                    <div className="chs-ps-meta-row">
                      <span className="chs-ps-badge chs-ps-badge-complaint">Consumer Complaint Channel</span>
                      <strong>{routing.consumerComplaintChannel.name}</strong>
                    </div>
                    <p className="chs-ps-muted">{routing.consumerComplaintChannel.scope}</p>
                  </div>

                  {routing.stateRegulatoryCell && (
                    <div className="chs-ps-record-card">
                      <div className="chs-ps-meta-row">
                        <span className="chs-ps-badge chs-ps-badge-complaint">
                          State Cell ({routing.stateRegulatoryCell.jurisdiction})
                        </span>
                        <strong>{routing.stateRegulatoryCell.fdaFoodDrugBody}</strong>
                      </div>
                      <p className="chs-ps-muted">
                        Legal Metrology: {routing.stateRegulatoryCell.legalMetrologyBody}
                      </p>
                    </div>
                  )}
                </div>

                <h3>Why These Channels Apply &amp; Jurisdiction Overlap</h3>
                <ul>
                  {routing.routingReasons.map((reason) => (
                    <li key={reason} className="chs-ps-muted">
                      {reason}
                    </li>
                  ))}
                  {routing.uncertaintyNotes.map((note) => (
                    <li key={note} className="chs-ps-muted">
                      {note}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="chs-ps-card" data-testid="chs-ps-safe-handling">
              <h2>Authority-Sourced Safe-Handling Guidance Only</h2>
              {safeHandling.verifiedGuidance.length > 0 ? (
                <div className="chs-ps-record-list">
                  {safeHandling.verifiedGuidance.map((item) => (
                    <div key={item.id} className="chs-ps-record-card">
                      <div className="chs-ps-meta-row">
                        <span className="chs-ps-badge chs-ps-badge-recall">
                          <ShieldCheck size={14} /> Authority-Sourced: {item.authority}
                        </span>
                        <span className="chs-ps-muted">
                          Published: {item.publicationDate} • Verified: {item.lastVerifiedAt}
                        </span>
                      </div>
                      <h3>{item.title}</h3>
                      <ol>
                        {item.steps.map((step) => (
                          <li key={step} className="chs-ps-muted">
                            {step}
                          </li>
                        ))}
                      </ol>
                      <a
                        className="chs-ps-btn"
                        href={item.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Read Source Authority Guidance <ExternalLink size={14} />
                      </a>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="chs-ps-banner chs-ps-banner-warning" role="status">
                  <span>
                    <AlertTriangle size={16} aria-hidden="true" /> {safeHandling.unavailableNotice}
                  </span>
                </div>
              )}
              {safeHandling.withheldCount > 0 && (
                <p className="chs-ps-muted">
                  Note: {safeHandling.withheldCount} safe-handling entry withheld because its linked source is awaiting
                  verification or has an unresolved conflict.
                </p>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: EVIDENCE CHECKLIST, PRIVATE CHRONOLOGY & SANITIZED FILES */}
        {activeTab === 'evidence' && (
          <section id="panel-evidence" role="tabpanel" aria-labelledby="tab-evidence">
            {intakeHasPII && (
              <div className="chs-ps-banner chs-ps-banner-danger" data-testid="chs-ps-pii-alert" role="alert">
                <span>
                  Personal identifiers (phone, email, Aadhaar, PAN, IFSC, or full bank/card numbers) were detected in
                  your notes. Remove them before saving locally.
                </span>
              </div>
            )}

            <div className="chs-ps-grid-2">
              <div className="chs-ps-card">
                <h2>Product, Purchase &amp; Defect Details</h2>
                <div className="chs-ps-grid-2">
                  <div className="chs-ps-field">
                    <label htmlFor="ps-brand">Product Brand</label>
                    <input
                      id="ps-brand"
                      className="chs-ps-input"
                      value={intake.productBrand}
                      onChange={(e) => handleIntakeChange({ productBrand: e.target.value })}
                      placeholder="e.g. SampleCo"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-model">Model / SKU Number</label>
                    <input
                      id="ps-model"
                      className="chs-ps-input"
                      value={intake.modelNumber}
                      onChange={(e) => handleIntakeChange({ modelNumber: e.target.value })}
                      placeholder="e.g. SH-RH2000"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-mark">Certification / Licence Mark</label>
                    <input
                      id="ps-mark"
                      className="chs-ps-input"
                      value={intake.certificationMark}
                      onChange={(e) => handleIntakeChange({ certificationMark: e.target.value })}
                      placeholder="e.g. CM/L-1234567 or Missing"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-batch">Batch / Lot / Serial Code</label>
                    <input
                      id="ps-batch"
                      className="chs-ps-input"
                      value={intake.batchCode}
                      onChange={(e) => handleIntakeChange({ batchCode: e.target.value })}
                      placeholder="e.g. B26-NOV"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-mfg">Mfg / Best-Before Date</label>
                    <input
                      id="ps-mfg"
                      className="chs-ps-input"
                      value={intake.mfgOrExpiryDate}
                      onChange={(e) => handleIntakeChange({ mfgOrExpiryDate: e.target.value })}
                      placeholder="e.g. 2026-11"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-purchase-date">Purchase Date (YYYY-MM-DD)</label>
                    <input
                      id="ps-purchase-date"
                      className="chs-ps-input"
                      value={intake.purchaseDate}
                      onChange={(e) => handleIntakeChange({ purchaseDate: e.target.value })}
                      placeholder="2026-12-01"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-seller">Seller / Marketplace Name</label>
                    <input
                      id="ps-seller"
                      className="chs-ps-input"
                      value={intake.sellerOrPlatform}
                      onChange={(e) => handleIntakeChange({ sellerOrPlatform: e.target.value })}
                      placeholder="e.g. SampleMart Retail"
                    />
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-order-ref">Masked Purchase Ref (Last 4 Only)</label>
                    <input
                      id="ps-order-ref"
                      className="chs-ps-input"
                      value={intake.maskedOrderRef}
                      onChange={(e) => handleIntakeChange({ maskedOrderRef: e.target.value })}
                      placeholder="ORD-****8821"
                    />
                  </div>
                </div>

                <div className="chs-ps-field">
                  <label htmlFor="ps-incident-date">Incident Date (YYYY-MM-DD)</label>
                  <input
                    id="ps-incident-date"
                    className="chs-ps-input"
                    value={intake.incidentDate}
                    onChange={(e) => handleIntakeChange({ incidentDate: e.target.value })}
                    placeholder="2026-12-18"
                  />
                </div>

                <div className="chs-ps-field">
                  <label htmlFor="ps-defect">Observed Defect (Factual, Non-Diagnostic)</label>
                  <textarea
                    id="ps-defect"
                    className="chs-ps-textarea"
                    value={intake.observedDefect}
                    onChange={(e) => handleIntakeChange({ observedDefect: e.target.value })}
                    placeholder="Describe physical defect observed without phone numbers, emails, or clinical diagnoses."
                  />
                </div>
              </div>

              <div className="chs-ps-card">
                <h2>
                  <ClipboardCheck size={18} aria-hidden="true" /> Evidence Checklist ({readiness.readyCount}/
                  {readiness.totalPillars} Pillars)
                </h2>
                <div className="chs-ps-meta-row">
                  {readiness.pillars.map((p) => (
                    <span
                      key={p.id}
                      className={`chs-ps-badge ${p.ready ? 'chs-ps-badge-recall' : 'chs-ps-badge-incident'}`}
                    >
                      {p.ready ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />} {p.label}
                    </span>
                  ))}
                </div>

                {PRODUCT_SAFETY_EVIDENCE_CHECKLIST.map((item) => (
                  <label key={item.id} className="chs-ps-check-row">
                    <input
                      type="checkbox"
                      checked={(intake.completedChecklistIds || []).includes(item.id)}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <div>
                      <strong>{item.label}</strong>
                      <div className="chs-ps-muted">{item.detail}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="chs-ps-grid-2">
              <div className="chs-ps-card">
                <h2>Private Incident Chronology</h2>
                <form onSubmit={handleAddChronology}>
                  <div className="chs-ps-grid-2">
                    <div className="chs-ps-field">
                      <label htmlFor="ps-chr-date">Event Date (YYYY-MM-DD)</label>
                      <input
                        id="ps-chr-date"
                        className="chs-ps-input"
                        value={chronologyDraft.occurredAt}
                        onChange={(e) => setChronologyDraft((p) => ({ ...p, occurredAt: e.target.value }))}
                      />
                    </div>
                    <div className="chs-ps-field">
                      <label htmlFor="ps-chr-type">Chronology Stage</label>
                      <select
                        id="ps-chr-type"
                        className="chs-ps-select"
                        value={chronologyDraft.eventType}
                        onChange={(e) => setChronologyDraft((p) => ({ ...p, eventType: e.target.value }))}
                      >
                        {CHRONOLOGY_EVENT_TYPES.map((ev) => (
                          <option key={ev.id} value={ev.id}>
                            {ev.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="chs-ps-grid-2">
                    <div className="chs-ps-field">
                      <label htmlFor="ps-chr-channel">Location / Channel (Optional)</label>
                      <input
                        id="ps-chr-channel"
                        className="chs-ps-input"
                        value={chronologyDraft.channel}
                        onChange={(e) => setChronologyDraft((p) => ({ ...p, channel: e.target.value }))}
                        placeholder="e.g. Kitchen / Seller Support Chat"
                      />
                    </div>
                    <div className="chs-ps-field">
                      <label htmlFor="ps-chr-ref">Masked Evidence Ref (Optional)</label>
                      <input
                        id="ps-chr-ref"
                        className="chs-ps-input"
                        value={chronologyDraft.evidenceRef}
                        onChange={(e) => setChronologyDraft((p) => ({ ...p, evidenceRef: e.target.value }))}
                        placeholder="e.g. Label photo IMG_01"
                      />
                    </div>
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-chr-summary">Factual Event Summary</label>
                    <textarea
                      id="ps-chr-summary"
                      className="chs-ps-textarea"
                      value={chronologyDraft.summary}
                      onChange={(e) => setChronologyDraft((p) => ({ ...p, summary: e.target.value }))}
                      placeholder="Record what happened on this date without personal identifiers."
                    />
                  </div>
                  <button type="submit" className="chs-ps-btn chs-ps-btn-primary">
                    <Plus size={15} /> Add Chronology Entry
                  </button>
                </form>

                {chronologyFeedback && (
                  <p className="chs-ps-muted" role="status">
                    {chronologyFeedback}
                  </p>
                )}

                <div className="chs-ps-record-list" style={{ marginTop: '1rem' }}>
                  {chronology.map((entry) => (
                    <div key={entry.id} className="chs-ps-record-card">
                      <div className="chs-ps-meta-row">
                        <span className="chs-ps-badge chs-ps-badge-complaint">{entry.occurredAt}</span>
                        <strong>{entry.eventType}</strong>
                        <button
                          type="button"
                          className="chs-ps-btn chs-ps-btn-danger"
                          onClick={() => handleRemoveChronology(entry.id)}
                        >
                          <Trash2 size={14} /> Remove
                        </button>
                      </div>
                      <p>{entry.summary}</p>
                      {(entry.channel || entry.evidenceRef) && (
                        <p className="chs-ps-muted">
                          {entry.channel ? `Channel: ${entry.channel}` : ''}{' '}
                          {entry.evidenceRef ? `• Ref: ${entry.evidenceRef}` : ''}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                <hr style={{ margin: '1rem 0', opacity: 0.25 }} />
                <label className="chs-ps-check-row">
                  <input
                    type="checkbox"
                    checked={consentGranted}
                    onChange={(e) => setConsentGranted(e.target.checked)}
                  />
                  <span>
                    I consent to saving this sanitized private chronology locally on this browser (isolated per
                    account).
                  </span>
                </label>
                <div className="chs-ps-toolbar-group">
                  <button type="button" className="chs-ps-btn chs-ps-btn-primary" onClick={handleSaveDraftLocally}>
                    Save Draft Locally
                  </button>
                  <button type="button" className="chs-ps-btn chs-ps-btn-danger" onClick={handleClearSavedDraft}>
                    <Trash2 size={15} /> Clear Saved Data
                  </button>
                </div>
                {draftFeedback && (
                  <p className="chs-ps-muted" role="status">
                    {draftFeedback}
                  </p>
                )}
              </div>

              <div className="chs-ps-card">
                <h2>
                  <Upload size={18} aria-hidden="true" /> Local Evidence File Sanitizer
                </h2>
                <p className="chs-ps-muted">{UPLOAD_PRIVACY_DISCLOSURE}</p>
                <label className="chs-ps-check-row">
                  <input
                    type="checkbox"
                    checked={uploadConsent}
                    onChange={(e) => setUploadConsent(e.target.checked)}
                  />
                  <span>I reviewed the local metadata-stripping &amp; visual masking disclosure.</span>
                </label>
                <div className="chs-ps-field">
                  <label htmlFor="ps-file-input">Choose Evidence Photo or PDF (Device-Local Only)</label>
                  <input
                    id="ps-file-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    disabled={!uploadConsent}
                    onChange={handleFileUpload}
                  />
                </div>
                {uploadError && (
                  <div className="chs-ps-banner chs-ps-banner-danger" role="alert">
                    <span>{uploadError}</span>
                  </div>
                )}
                {uploadFeedback && (
                  <div className="chs-ps-banner chs-ps-banner-info" role="status">
                    <span>{uploadFeedback}</span>
                  </div>
                )}
                <div className="chs-ps-record-list">
                  {attachments.map((att) => (
                    <div key={att.id} className="chs-ps-record-card">
                      <div className="chs-ps-meta-row">
                        <FileCheck2 size={15} />
                        <strong>{att.displayName}</strong>
                        <span className="chs-ps-muted">{formatBytes(att.finalBytes)}</span>
                      </div>
                      <p className="chs-ps-muted">
                        Removed: {att.metadataRemoved?.join(', ') || 'none'} • SHA-256:{' '}
                        {String(att.sha256 || '').slice(0, 12)}
                      </p>
                      <button
                        type="button"
                        className="chs-ps-btn chs-ps-btn-danger"
                        onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}
                      >
                        Remove File
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: RECALL NOTICES VS COMPLAINT CHANNELS VS USER INCIDENT REPORTS + REVIEW */}
        {activeTab === 'records' && (
          <section id="panel-records" role="tabpanel" aria-labelledby="tab-records">
            <div className="chs-ps-card">
              <h2>Official Recall Batch Matcher (Strict Data Separation)</h2>
              <p className="chs-ps-muted">{recallMatchResult.dataSeparationGuarantee}</p>
              <p className="chs-ps-muted">
                <strong>Candidate Official Recall Matches ({recallMatchResult.matches.length}):</strong>{' '}
                {recallMatchResult.nonClearanceNotice}
              </p>
              {recallMatchResult.matches.map((match) => (
                <div key={match.id} className="chs-ps-record-card" style={{ marginBottom: '0.6rem' }}>
                  <div className="chs-ps-meta-row">
                    <span className="chs-ps-badge chs-ps-badge-recall">Official Recall Notice</span>
                    <strong>{match.title}</strong>
                  </div>
                  <p className="chs-ps-muted">
                    Authority: {match.authority} • Published: {match.publicationDate} • Verified: {match.lastVerifiedAt}
                  </p>
                  <p className="chs-ps-muted">Match Basis: {match.matchReasons.join(' | ')}</p>
                </div>
              ))}
            </div>

            <div className="chs-ps-card">
              <h2>Filter Recall Notices, Complaint Channels &amp; User Reports</h2>
              <div className="chs-ps-grid-3">
                <div className="chs-ps-field">
                  <label htmlFor="ps-search-query">Search Keyword / Model / Authority</label>
                  <input
                    id="ps-search-query"
                    className="chs-ps-input"
                    value={filters.query}
                    onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                    placeholder="e.g. BIS, heater, FSSAI, complaint"
                  />
                </div>
                <div className="chs-ps-field">
                  <label htmlFor="ps-filter-cat">Product Category</label>
                  <select
                    id="ps-filter-cat"
                    className="chs-ps-select"
                    value={filters.productCategory}
                    onChange={(e) => setFilters((p) => ({ ...p, productCategory: e.target.value }))}
                  >
                    <option value="all">All Categories</option>
                    {PRODUCT_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-ps-field">
                  <label htmlFor="ps-filter-type">Record Type Separation</label>
                  <select
                    id="ps-filter-type"
                    className="chs-ps-select"
                    value={filters.recordCategory}
                    onChange={(e) => setFilters((p) => ({ ...p, recordCategory: e.target.value }))}
                  >
                    <option value="all">Show All 3 Categories Separately</option>
                    <option value={RECORD_CATEGORIES.OFFICIAL_RECALL_NOTICE}>1. Official Recall Notices Only</option>
                    <option value={RECORD_CATEGORIES.CONSUMER_COMPLAINT_CHANNEL}>
                      2. Consumer Complaint Channels Only
                    </option>
                    <option value={RECORD_CATEGORIES.USER_INCIDENT_REPORT}>
                      3. Unverified User Incident Reports Only
                    </option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                className="chs-ps-btn"
                onClick={() => {
                  setFilters(createDefaultFilters());
                  announce('Filters reset.');
                }}
              >
                <RotateCcw size={15} /> Reset all filters
              </button>
            </div>

            {searchResults.totalMatches === 0 && (
              <div className="chs-ps-banner chs-ps-banner-warning" data-testid="chs-ps-empty-results" role="status">
                <span>No records matched those filters. Reset filters to inspect all three separated categories.</span>
              </div>
            )}

            <div className="chs-ps-grid-3">
              <div className="chs-ps-card" data-testid="chs-ps-section-recalls">
                <h3>1. Official Recall Notices ({searchResults.officialRecallMatches.length})</h3>
                <p className="chs-ps-muted">Issued by statutory regulators or verified manufacturer recall bulletins.</p>
                <div className="chs-ps-record-list">
                  {searchResults.officialRecallMatches.map((rec) => (
                    <div key={rec.id} className="chs-ps-record-card">
                      <span className="chs-ps-badge chs-ps-badge-recall">Official Recall Notice</span>
                      <h4>{rec.title}</h4>
                      <p className="chs-ps-muted">
                        {rec.authority} • Models: {rec.modelPatterns.join(', ')} • Batches:{' '}
                        {rec.batchPatterns.join(', ')}
                      </p>
                      <p className="chs-ps-muted">{rec.remedySummary}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="chs-ps-card" data-testid="chs-ps-section-complaints">
                <h3>2. Consumer Complaint Channels ({searchResults.consumerComplaintChannels.length})</h3>
                <p className="chs-ps-muted">Redressal portals for refund, replacement, or Consumer Commission claims.</p>
                <div className="chs-ps-record-list">
                  {searchResults.consumerComplaintChannels.map((ch) => (
                    <div key={ch.id} className="chs-ps-record-card">
                      <span className="chs-ps-badge chs-ps-badge-complaint">Consumer Complaint Channel</span>
                      <h4>{ch.title}</h4>
                      <p className="chs-ps-muted">{ch.purpose}</p>
                      <p className="chs-ps-muted">{ch.distinctionNote}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="chs-ps-card" data-testid="chs-ps-section-incidents">
                <h3>3. Unverified User Incident Reports ({searchResults.userIncidentObservations.length})</h3>
                <p className="chs-ps-muted">
                  Individual consumer submissions awaiting review. Never treated as an official recall or safety verdict.
                </p>
                <div className="chs-ps-record-list">
                  {searchResults.userIncidentObservations.map((inc) => (
                    <div key={inc.id} className="chs-ps-record-card">
                      <span className="chs-ps-badge chs-ps-badge-incident">
                        Unverified User Incident Report
                      </span>
                      <h4>{inc.modelHint}</h4>
                      <p className="chs-ps-muted">
                        {inc.jurisdiction} • {inc.incidentDate} • Status: {inc.reviewStatus}
                      </p>
                      <p className="chs-ps-muted">{inc.summary}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="chs-ps-grid-2">
              <div className="chs-ps-card">
                <h2>Submit Optional Sanitized Incident Observation (Explicit Action Required)</h2>
                <form onSubmit={handleSubmitUserIncident}>
                  <div className="chs-ps-grid-2">
                    <div className="chs-ps-field">
                      <label htmlFor="ps-inc-cat">Product Category</label>
                      <select
                        id="ps-inc-cat"
                        className="chs-ps-select"
                        value={incidentForm.productCategory}
                        onChange={(e) => setIncidentForm((p) => ({ ...p, productCategory: e.target.value }))}
                      >
                        {PRODUCT_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-ps-field">
                      <label htmlFor="ps-inc-model">Generic Product / Model Hint</label>
                      <input
                        id="ps-inc-model"
                        className="chs-ps-input"
                        value={incidentForm.modelHint}
                        onChange={(e) => setIncidentForm((p) => ({ ...p, modelHint: e.target.value }))}
                        placeholder="e.g. Immersion Rod 1500W"
                      />
                    </div>
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-inc-summary">Factual Observation (No PII, No Medical Diagnosis)</label>
                    <textarea
                      id="ps-inc-summary"
                      className="chs-ps-textarea"
                      value={incidentForm.summary}
                      onChange={(e) => setIncidentForm((p) => ({ ...p, summary: e.target.value }))}
                      placeholder="Describe observed defect without personal details or clinical/legal claims."
                    />
                  </div>
                  <label className="chs-ps-check-row">
                    <input
                      type="checkbox"
                      checked={incidentForm.explicitConfirm}
                      onChange={(e) => setIncidentForm((p) => ({ ...p, explicitConfirm: e.target.checked }))}
                    />
                    <span>
                      I explicitly confirm I want to queue this anonymized observation for human review (separate from
                      official recalls).
                    </span>
                  </label>
                  <button type="submit" className="chs-ps-btn chs-ps-btn-primary">
                    Submit Sanitized Observation for Review
                  </button>
                </form>
                {incidentFeedback && (
                  <p className="chs-ps-muted" role="status">
                    {incidentFeedback}
                  </p>
                )}
              </div>

              <div className="chs-ps-card">
                <h2>Source &amp; Jurisdiction Review Flag</h2>
                <form onSubmit={handleSubmitSourceFlag}>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-flag-source">Official Source to Flag</label>
                    <select
                      id="ps-flag-source"
                      className="chs-ps-select"
                      value={flagForm.sourceId}
                      onChange={(e) => setFlagForm((p) => ({ ...p, sourceId: e.target.value }))}
                    >
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.jurisdiction} • {s.reviewStatus})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-ps-field">
                    <label htmlFor="ps-flag-details">Stale / Broken Link / Jurisdiction Conflict Details</label>
                    <textarea
                      id="ps-flag-details"
                      className="chs-ps-textarea"
                      value={flagForm.details}
                      onChange={(e) => setFlagForm((p) => ({ ...p, details: e.target.value }))}
                      placeholder="Describe which portal link or state jurisdiction rule needs re-verification."
                    />
                  </div>
                  <label className="chs-ps-check-row">
                    <input
                      type="checkbox"
                      checked={flagForm.explicitConfirm}
                      onChange={(e) => setFlagForm((p) => ({ ...p, explicitConfirm: e.target.checked }))}
                    />
                    <span>Confirm submitting this source/jurisdiction review flag.</span>
                  </label>
                  <button type="submit" className="chs-ps-btn">
                    Queue Source Review Flag
                  </button>
                </form>
                {flagFeedback && (
                  <p className="chs-ps-muted" role="status">
                    {flagFeedback}
                  </p>
                )}
                {submissions.length > 0 && (
                  <p className="chs-ps-muted">Queued flags in session: {submissions.length}</p>
                )}
              </div>
            </div>

            {isReviewerOrAdmin && (
              <div className="chs-ps-card" data-testid="chs-ps-moderation-queue">
                <h2>Verified Reviewer / Admin Source &amp; Incident Moderation Queue</h2>
                {moderationFeedback && (
                  <div className="chs-ps-banner chs-ps-banner-info" role="status">
                    <span>{moderationFeedback}</span>
                  </div>
                )}
                <div className="chs-ps-record-list">
                  {sources
                    .filter((s) => s.hasConflict || s.reviewStatus !== SOURCE_REVIEW_STATES.APPROVED)
                    .map((src) => (
                      <div key={src.id} className="chs-ps-record-card">
                        <div className="chs-ps-meta-row">
                          <span className="chs-ps-badge chs-ps-badge-danger">{src.reviewStatus}</span>
                          <strong>{src.title}</strong>
                        </div>
                        {src.hasConflict && <p className="chs-ps-muted">Conflict: {src.conflictSummary}</p>}
                        <div className="chs-ps-field">
                          <label htmlFor={`mod-reason-${src.id}`}>Neutral Review Rationale</label>
                          <input
                            id={`mod-reason-${src.id}`}
                            className="chs-ps-input"
                            value={moderationReasons[src.id] || ''}
                            onChange={(e) =>
                              setModerationReasons((p) => ({ ...p, [src.id]: e.target.value }))
                            }
                            placeholder="Enter neutral verification decision reason"
                          />
                        </div>
                        <div className="chs-ps-toolbar-group">
                          <button
                            type="button"
                            className="chs-ps-btn chs-ps-btn-primary"
                            onClick={() => handleModerateItem('source', src.id, SOURCE_REVIEW_STATES.APPROVED)}
                          >
                            Approve Source
                          </button>
                          <button
                            type="button"
                            className="chs-ps-btn"
                            onClick={() =>
                              handleModerateItem('source', src.id, SOURCE_REVIEW_STATES.NEEDS_CORRECTION)
                            }
                          >
                            Needs Correction
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
                {auditEntries.length > 0 && (
                  <p className="chs-ps-muted">Hash-chained audit log entries: {auditEntries.length}</p>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: REDACTED EXPORT, REVIEW GATE & GLOSSARY */}
        {activeTab === 'export' && (
          <section id="panel-export" role="tabpanel" aria-labelledby="tab-export">
            <div className="chs-ps-card">
              <h2>Redacted Incident &amp; Chronology Export</h2>
              <p className="chs-ps-muted">
                Redaction Report: {redactedExport.redactionReport.redactionCount} sensitive item(s) automatically
                masked ({redactedExport.redactionReport.categoriesMasked.join(', ') || 'none detected'}). Inspect the
                preview below before exporting.
              </p>

              <pre className="chs-ps-pre" data-testid="chs-ps-redacted-preview">
                {redactedExport.markdownText}
              </pre>

              <label className="chs-ps-check-row" style={{ marginTop: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={reviewConfirmed}
                  onChange={(e) => setReviewConfirmed(e.target.checked)}
                />
                <span>
                  I reviewed the redacted export above, confirmed no personal phone/address/account numbers remain, and
                  understand I must submit it myself on the official regulator portal.
                </span>
              </label>

              <div className="chs-ps-toolbar-group">
                <button
                  type="button"
                  className="chs-ps-btn chs-ps-btn-primary"
                  disabled={!reviewConfirmed}
                  onClick={handleCopyExport}
                >
                  <Copy size={15} /> Copy Redacted Summary
                </button>
                <button
                  type="button"
                  className="chs-ps-btn"
                  disabled={!reviewConfirmed}
                  onClick={handlePrintExport}
                >
                  <Printer size={15} /> Print Summary
                </button>
                <button
                  type="button"
                  className="chs-ps-btn"
                  disabled={!reviewConfirmed}
                  onClick={() =>
                    triggerDownload(
                      'product-safety-redacted-bundle.md',
                      redactedExport.markdownText,
                      'text/markdown;charset=utf-8'
                    )
                  }
                >
                  <Download size={15} /> Export Redacted Markdown (.md)
                </button>
                <button
                  type="button"
                  className="chs-ps-btn"
                  disabled={!reviewConfirmed}
                  onClick={() =>
                    triggerDownload(
                      'product-safety-redacted-bundle.json',
                      redactedExport.jsonText,
                      'application/json;charset=utf-8'
                    )
                  }
                >
                  <Download size={15} /> Export Redacted JSON (.json)
                </button>
              </div>
              {exportFeedback && (
                <p className="chs-ps-muted" role="status">
                  {exportFeedback}
                </p>
              )}
            </div>

            <div className="chs-ps-card">
              <h2>
                <BookOpen size={18} aria-hidden="true" /> Plain-Language Regulatory Glossary
              </h2>
              <div className="chs-ps-record-list">
                {GLOSSARY_TERMS.map((item) => (
                  <div key={item.term} className="chs-ps-record-card">
                    <strong>{item.term}</strong>
                    <p className="chs-ps-muted">{item.meaning}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
