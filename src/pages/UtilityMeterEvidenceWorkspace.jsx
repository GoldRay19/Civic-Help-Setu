import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  Gauge,
  Landmark,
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
import {
  AUTHORITY_LEVELS,
  BINDING_NATURE,
  DEFAULT_REFERENCE_DATE,
  FEATURE_SPEC,
  GLOSSARY_TERMS,
  GRIEVANCE_STAGES,
  INSPECTION_STATUSES,
  JOURNEY_STATES,
  NO_GUARANTEE_DISCLAIMER,
  OFFICIAL_HANDOFF_NOTICE,
  OFFICIAL_SOURCES,
  READING_BASES,
  RESPONSIBLE_AUTHORITIES,
  SOURCE_REVIEW_STATES,
  UPLOAD_PRIVACY_DISCLOSURE,
  UTILITY_TYPES,
  buildStructuredSummaryDraft,
  compareMeterReadingsAndBills,
  createDefaultFilters,
  createSourceGovernanceEngine,
  exportEvidenceChecklistBundle,
  hasForbiddenUtilityPII,
  prepareSummarySharePayload,
  projectPublicSources,
  searchAndFilterEvidenceWorkspace,
  validateAndPrepareEvidenceFile,
  validateInspectionRecord,
  validateMeterReadingEntry,
  validateUtilityCaseIntake,
} from '../services/utilityMeterEvidenceService';
import {
  clearUtilityMeterState,
  loadUtilityMeterState,
  saveUtilityMeterState,
} from '../services/utilityMeterEvidenceStorage';
import MeterReplacementNoticePanel from '../components/electricity/MeterReplacementNoticePanel';
import './UtilityMeterEvidenceWorkspace.css';

const TABS = Object.freeze([
  { id: 'compare', key: 'utilityMeter.tabs.compare', fallback: '1. Readings, Bills & Checklist' },
  { id: 'evidence', key: 'utilityMeter.tabs.evidence', fallback: '2. Safe Photos & Inspections' },
  { id: 'replacement', key: 'utilityMeter.tabs.replacement', fallback: '3. Replacement Notices & Dispute' },
  { id: 'sources', key: 'utilityMeter.tabs.sources', fallback: '4. Authorities & Official Rules' },
  { id: 'summaryModeration', key: 'utilityMeter.tabs.summaryModeration', fallback: '5. Summary, Review & Glossary' },
]);

const VALID_TAB_IDS = new Set(TABS.map((tab) => tab.id));

function resolveInitialTab(initialTabProp) {
  if (initialTabProp && VALID_TAB_IDS.has(initialTabProp)) return initialTabProp;
  if (typeof window !== 'undefined' && window.location) {
    const params = new URLSearchParams(window.location.search || '');
    const tabParam = params.get('tab');
    if (tabParam && VALID_TAB_IDS.has(tabParam)) return tabParam;
    if (window.location.hash === '#replacement-notice') return 'replacement';
  }
  return 'compare';
}

const JURISDICTIONS = Object.freeze([
  'All India',
  'Delhi',
  'Maharashtra',
  'Uttar Pradesh',
  'Karnataka',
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
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(href);
}

function renderBindingBadge(bindingNature) {
  if (bindingNature === BINDING_NATURE.BINDING_REQUIREMENT) {
    return <span className="ume-badge ume-badge-binding">Binding Requirement</span>;
  }
  if (bindingNature === BINDING_NATURE.UNVERIFIED_SUBMISSION) {
    return <span className="ume-badge ume-badge-unverified">Unverified Submission</span>;
  }
  return <span className="ume-badge ume-badge-note">Explanatory Note</span>;
}

export default function UtilityMeterEvidenceWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <UtilityMeterWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function UtilityMeterWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
  encoder,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialOffline,
  initialTab,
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
  const [activeTab, setActiveTab] = useState(() => resolveInitialTab(initialTab));
  const [liveMessage, setLiveMessage] = useState('');

  const [isOffline, setIsOffline] = useState(
    initialOffline !== undefined
      ? Boolean(initialOffline)
      : typeof navigator !== 'undefined'
        ? !navigator.onLine
        : false
  );

  const [loading, setLoading] = useState(Boolean(loadInitialData));
  const [loadError, setLoadError] = useState('');
  const [partialNotice, setPartialNotice] = useState('');

  const [sources, setSources] = useState(() => OFFICIAL_SOURCES);
  const [submissions, setSubmissions] = useState([]);
  const [auditLog, setAuditLog] = useState([]);

  // Account-isolated consent-gated workspace state
  const initialStored = useMemo(
    () => loadUtilityMeterState({ storage: customStorage, actorId }),
    [customStorage, actorId]
  );

  const [consentGranted, setConsentGranted] = useState(initialStored.consentGranted);
  const [intake, setIntake] = useState(initialStored.intake);
  const [readings, setReadings] = useState(initialStored.readings);
  const [inspections, setInspections] = useState(initialStored.inspections);
  const [replacementNotices, setReplacementNotices] = useState(initialStored.replacementNotices || []);
  const [testRequests, setTestRequests] = useState(initialStored.testRequests || []);
  const [replacementCheckedIds, setReplacementCheckedIds] = useState(initialStored.replacementCheckedIds || []);
  const [checkedItemIds, setCheckedItemIds] = useState(initialStored.checkedItemIds);
  const [attachmentSummaries, setAttachmentSummaries] = useState(initialStored.attachmentSummaries);
  const [summaryDraft, setSummaryDraft] = useState(initialStored.summaryDraft);
  const [reviewedByUser, setReviewedByUser] = useState(initialStored.reviewedByUser);
  const draftRestored = Boolean(
    initialStored.updatedAt &&
      ((initialStored.replacementNotices?.length || 0) > 0 ||
        (initialStored.testRequests?.length || 0) > 0 ||
        (initialStored.replacementCheckedIds?.length || 0) > 0)
  );

  // Network online/offline listeners
  useEffect(() => {
    if (typeof window === 'undefined' || initialOffline !== undefined) return undefined;
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [initialOffline]);

  const fetchWorkspaceData = useCallback(async () => {
    if (!loadInitialData) return;
    setLoading(true);
    setLoadError('');
    setPartialNotice('');
    try {
      const payload = await loadInitialData();
      if (Array.isArray(payload?.sources) && payload.sources.length > 0) {
        setSources(payload.sources);
      }
      if (payload?.partial) {
        setPartialNotice(payload.partialMessage || 'Some regional utility rules are awaiting verification.');
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to load remote utility source registry. Offline cached guide remains active.');
    } finally {
      setLoading(false);
    }
  }, [loadInitialData]);

  useEffect(() => {
    if (!loadInitialData) return undefined;
    let active = true;
    async function loadInitial() {
      try {
        const payload = await loadInitialData();
        if (!active) return;
        if (Array.isArray(payload?.sources) && payload.sources.length > 0) {
          setSources(payload.sources);
        }
        if (payload?.partial) {
          setPartialNotice(payload.partialMessage || 'Some regional utility rules are awaiting verification.');
        }
      } catch (err) {
        if (!active) return;
        setLoadError(err?.message || 'Unable to load remote utility source registry. Offline cached guide remains active.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [loadInitialData]);

  // Form states for new meter reading entry
  const [readingDate, setReadingDate] = useState('2026-12-01');
  const [readingBasis, setReadingBasis] = useState('actual_reading');
  const [meterValue, setMeterValue] = useState('');
  const [billedUnits, setBilledUnits] = useState('');
  const [billedAmountInr, setBilledAmountInr] = useState('');
  const [billNumberMasked, setBillNumberMasked] = useState('BILL-XXXX-101');
  const [readingNotes, setReadingNotes] = useState('');
  const [readingError, setReadingError] = useState('');

  // Form states for inspection record
  const [inspDate, setInspDate] = useState('2026-12-12');
  const [inspStatus, setInspStatus] = useState('site_inspection_completed');
  const [inspObserved, setInspObserved] = useState('');
  const [inspAuthority, setInspAuthority] = useState('Sub-Division Metering Desk');
  const [inspRef, setInspRef] = useState('INSP-XXXX-201');
  const [inspError, setInspError] = useState('');

  // File upload disclosure & status
  const [uploadConsentAccepted, setUploadConsentAccepted] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  // Search & filter state
  const [filters, setFilters] = useState(() => createDefaultFilters());
  const [intakeError, setIntakeError] = useState('');
  const [saveFeedback, setSaveFeedback] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');

  // Source flag / moderation / appeal states
  const [flagSourceId, setFlagSourceId] = useState('src-merc-supply-code');
  const [flagType, setFlagType] = useState('stale_or_conflict');
  const [flagJurisdiction, setFlagJurisdiction] = useState('Maharashtra');
  const [flagText, setFlagText] = useState('');
  const [flagUrl, setFlagUrl] = useState('');
  const [flagFeedback, setFlagFeedback] = useState('');
  const [flagError, setFlagError] = useState('');

  const [moderationReason, setModerationReason] = useState('');
  const [moderationError, setModerationError] = useState('');
  const [appealReason, setAppealReason] = useState('');

  const tabRefs = useRef([]);

  const handleTabKeyDown = (e, index) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = (index + 1) % TABS.length;
      setActiveTab(TABS[next].id);
      tabRefs.current[next]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = (index - 1 + TABS.length) % TABS.length;
      setActiveTab(TABS[prev].id);
      tabRefs.current[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveTab(TABS[0].id);
      tabRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveTab(TABS[TABS.length - 1].id);
      tabRefs.current[TABS.length - 1]?.focus();
    }
  };

  const comparison = useMemo(
    () => compareMeterReadingsAndBills(readings, inspections, intake.utilityType),
    [readings, inspections, intake.utilityType]
  );

  const searchResult = useMemo(
    () => searchAndFilterEvidenceWorkspace(filters, { sources, asOfDate: referenceDate }),
    [filters, sources, referenceDate]
  );

  const publicSources = useMemo(
    () => projectPublicSources(sources, referenceDate),
    [sources, referenceDate]
  );

  const staleOrPartialCount = useMemo(
    () => publicSources.filter((s) => s.freshness.needsCautionBanner).length,
    [publicSources]
  );

  const handleIntakeChange = (field, value) => {
    const next = { ...intake, [field]: value };
    setIntake(next);
    const check = validateUtilityCaseIntake(next, referenceDate);
    if (!check.ok) {
      setIntakeError(check.errors[0]);
    } else {
      setIntakeError('');
    }
  };

  const handleAddReading = (e) => {
    e.preventDefault();
    setReadingError('');
    const check = validateMeterReadingEntry(
      {
        readingDate,
        readingBasis,
        meterValue,
        billedUnits,
        billedAmountInr,
        billNumberMasked,
        notes: readingNotes,
        photoAttached: attachmentSummaries.length > 0,
      },
      referenceDate
    );
    if (!check.ok) {
      setReadingError(check.errors[0]);
      setLiveMessage(check.errors[0]);
      return;
    }
    if (readings.some((r) => r.fingerprint === check.normalized.fingerprint)) {
      const msg = 'An identical reading entry is already logged.';
      setReadingError(msg);
      setLiveMessage(msg);
      return;
    }
    const next = [...readings, check.normalized];
    setReadings(next);
    setMeterValue('');
    setBilledUnits('');
    setBilledAmountInr('');
    setReadingNotes('');
    setLiveMessage(`Added reading for ${check.normalized.readingDate}.`);
  };

  const handleAddInspection = (e) => {
    e.preventDefault();
    setInspError('');
    const check = validateInspectionRecord(
      {
        inspectionDate: inspDate,
        status: inspStatus,
        observedReading: inspObserved,
        authorityName: inspAuthority,
        referenceMasked: inspRef,
      },
      referenceDate
    );
    if (!check.ok) {
      setInspError(check.errors[0]);
      return;
    }
    if (inspections.some((x) => x.fingerprint === check.normalized.fingerprint)) {
      setInspError('An identical inspection record is already logged.');
      return;
    }
    setInspections((prev) => [...prev, check.normalized]);
    setIntake((prev) => ({ ...prev, inspectionStatus: check.normalized.status }));
    setInspObserved('');
    setLiveMessage(`Added inspection record for ${check.normalized.inspectionDate}.`);
  };

  const handleToggleChecklistItem = (id) => {
    setCheckedItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleFileSelection = async (e) => {
    setUploadError('');
    setUploadSuccess('');
    const file = e.target?.files?.[0];
    if (!file) return;

    try {
      const bytes = await readFileBytes(file);
      const result = await validateAndPrepareEvidenceFile({
        fileName: file.name,
        declaredType: file.type,
        bytes,
        existingAttachments: attachmentSummaries,
        consentAccepted: uploadConsentAccepted,
        encoder: encoder || createCanvasEncoder(),
        policy: DEFAULT_POLICY,
      });
      if (!result.ok) {
        const msg = result.fix ? `${result.error} ${result.fix}` : result.error;
        setUploadError(msg);
        setLiveMessage(msg);
        return;
      }
      setAttachmentSummaries((prev) => [...prev, result.attachment]);
      const removedList = result.attachment.metadata?.removed?.length
        ? `Stripped metadata: ${result.attachment.metadata.removed.join(', ')}.`
        : 'Verified clean file.';
      const msg = `Attached ${result.attachment.displayName} (${formatBytes(result.attachment.finalBytes)}). ${removedList}`;
      setUploadSuccess(msg);
      setLiveMessage(msg);
    } catch (err) {
      setUploadError(err?.message || 'Unable to inspect selected file.');
    }
  };

  const handleSaveDraft = () => {
    setSaveFeedback('');
    const check = validateUtilityCaseIntake(intake, referenceDate);
    if (!check.ok) {
      setIntakeError(check.errors[0]);
      setSaveFeedback(check.errors[0]);
      return;
    }
    const res = saveUtilityMeterState(
      {
        consentGranted,
        intake: check.normalized,
        readings,
        inspections,
        replacementNotices,
        testRequests,
        replacementCheckedIds,
        checkedItemIds,
        attachmentSummaries,
        summaryDraft,
        reviewedByUser,
        updatedAt: new Date().toISOString(),
      },
      { storage: customStorage, actorId }
    );
    if (!res.ok) {
      const reasonMsg =
        res.reason === 'consent_required'
          ? 'Enable private local storage consent above before saving a draft.'
          : res.reason === 'forbidden_pii'
            ? 'Remove prohibited personal identifiers or full account numbers before saving.'
            : 'Unable to save draft locally.';
      setSaveFeedback(reasonMsg);
      setLiveMessage(reasonMsg);
      return;
    }
    const okMsg = actorId
      ? `Private draft saved for signed-in account (${actorId.slice(0, 12)}).`
      : 'Private draft saved locally in this browser.';
    setSaveFeedback(okMsg);
    setLiveMessage(okMsg);
  };

  const handleClearDraft = () => {
    clearUtilityMeterState({ storage: customStorage, actorId });
    setConsentGranted(false);
    setReadings([]);
    setInspections([]);
    setReplacementNotices([]);
    setTestRequests([]);
    setReplacementCheckedIds([]);
    setCheckedItemIds([]);
    setAttachmentSummaries([]);
    setSummaryDraft('');
    setReviewedByUser(false);
    setSaveFeedback('Local draft cleared for this account.');
    setLiveMessage('Local draft cleared.');
  };

  const handleGenerateSummary = () => {
    const generated = buildStructuredSummaryDraft({
      intake,
      comparison,
      inspections,
      attachments: attachmentSummaries,
      citedSources: publicSources.slice(0, 5),
      asOfDate: referenceDate,
    });
    setSummaryDraft(generated);
    setReviewedByUser(false);
    setShareFeedback('Draft summary generated. Review and edit every date and reading before copying.');
    setLiveMessage('Summary generated; user review required before copy.');
  };

  const handleCopySummary = async () => {
    const payload = prepareSummarySharePayload({
      summaryText: summaryDraft,
      reviewedByUser,
      citedSources: publicSources,
    });
    if (!payload.ok) {
      setShareFeedback(payload.error);
      setLiveMessage(payload.error);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(payload.text).catch(() => {});
    }
    setShareFeedback(`Reviewed summary copied (${payload.citationCount} cited sources included).`);
    setLiveMessage('Reviewed summary copied.');
  };

  const handleExport = (format) => {
    const bundle = exportEvidenceChecklistBundle({
      intake,
      comparison,
      inspections,
      attachments: attachmentSummaries,
      checkedItemIds,
      checklistResults: searchResult.results,
      citedSources: publicSources,
      asOfDate: referenceDate,
    });
    if (format === 'md') {
      triggerDownload('utility-meter-evidence-checklist.md', bundle.markdown, 'text/markdown;charset=utf-8');
      setLiveMessage('Exported Markdown checklist with source citations.');
    } else {
      triggerDownload('utility-meter-evidence-index.json', bundle.jsonString, 'application/json');
      setLiveMessage('Exported JSON evidence index with source citations.');
    }
  };

  const handleSubmitSourceFlag = (e) => {
    e.preventDefault();
    setFlagError('');
    setFlagFeedback('');
    if (hasForbiddenUtilityPII(flagText)) {
      setFlagError('Do not include phone numbers, emails, Aadhaar, or full consumer account numbers in public reports.');
      return;
    }
    try {
      const engine = createSourceGovernanceEngine({
        initialSources: sources,
        initialSubmissions: submissions,
        initialAuditLog: auditLog,
      });
      const result = engine.submitFlagOrCorrection(
        {
          sourceId: flagSourceId,
          submissionType: flagType,
          jurisdiction: flagJurisdiction,
          reportedIssue: flagText,
          proposedUrl: flagUrl,
        },
        { id: actorId || 'public_visitor', role: currentUser?.role || 'citizen' }
      );
      setSubmissions(engine.listSubmissions());
      setAuditLog((prev) => [...prev, result.auditEntry]);
      setFlagText('');
      setFlagUrl('');
      setFlagFeedback(`Report ${result.submission.id} queued as awaiting_verification (unverified submission).`);
      setLiveMessage('Source report submitted for review.');
    } catch (err) {
      setFlagError(err?.message || 'Unable to submit report.');
    }
  };

  const handleModerate = (targetKind, targetId, decision) => {
    setModerationError('');
    try {
      const engine = createSourceGovernanceEngine({
        initialSources: sources,
        initialSubmissions: submissions,
        initialAuditLog: auditLog,
      });
      const result = engine.moderateItem(
        { id: actorId || 'admin', role: currentUser?.role || 'citizen' },
        { targetKind, targetId, decision, reason: moderationReason }
      );
      setSources(engine.listSources());
      setSubmissions(engine.listSubmissions());
      setAuditLog(engine.getAuditLog({ id: actorId || 'admin', role: currentUser?.role || 'citizen' }));
      setModerationReason('');
      setLiveMessage(`Updated ${targetKind} ${targetId} to ${result.item.reviewStatus}.`);
    } catch (err) {
      setModerationError(err?.message || 'Moderation action denied.');
    }
  };

  const handleAppeal = (targetKind, targetId) => {
    setModerationError('');
    try {
      const engine = createSourceGovernanceEngine({
        initialSources: sources,
        initialSubmissions: submissions,
        initialAuditLog: auditLog,
      });
      const result = engine.appealModeration(
        { id: actorId || 'citizen', role: currentUser?.role || 'citizen' },
        { targetKind, targetId, reason: appealReason }
      );
      setSources(engine.listSources());
      setSubmissions(engine.listSubmissions());
      setAuditLog((prev) => [...prev, result.auditEntry]);
      setAppealReason('');
      setLiveMessage(`Appeal submitted for ${targetId}.`);
    } catch (err) {
      setModerationError(err?.message || 'Unable to file appeal.');
    }
  };

  return (
    <div className={`ume-workspace ${lowBandwidth ? 'ume-low-bandwidth' : ''}`}>
      <a className="ume-skip-link" href="#ume-main-content">
        Skip to meter &amp; bill evidence workspace
      </a>

      <div className="ume-sr-live" role="status" aria-live="polite">
        {liveMessage}
      </div>

      <StandardPageHeader
        eyebrow={t('utilityMeter.eyebrow', 'Public Utility Billing & Evidence Workspace')}
        eyebrowIcon={<Gauge size={16} />}
        badgeText={t('utilityMeter.badge', 'Electricity & Water • No Registration Export • Local Privacy Check')}
        badgeType="accent"
        title={t('utilityMeter.title', 'Public Utility Meter Reading & Estimated Bill Correction Workspace')}
        subtitle={
          plainLanguage
            ? t(
                'utilityMeter.subtitlePlain',
                'Compare your real meter readings with estimated bills, safely check meter photos on your device, and prepare a clear evidence packet for official offices.'
              )
            : t(
                'utilityMeter.subtitle',
                'Compare chronological meter readings, estimated/provisional bills, photographs, inspection records, and statutory electricity or water grievance stages.'
              )
        }
        align="left"
      />

      {language !== 'en' && (
        <>
          <UntranslatedBadge />
          <div className="ume-banner ume-banner-info" data-testid="ume-translation-notice" role="note">
            <span>
              <strong>Unofficial UI Translation Notice:</strong> Interface labels in this language are convenience aids; authoritative statutory rules and regulator excerpts remain in original English wording.
            </span>
          </div>
        </>
      )}

      <div className="ume-toolbar ume-no-print" role="region" aria-label="Workspace controls and exports">
        <div className="ume-toolbar-group">
          <button
            type="button"
            className="ume-btn"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((p) => !p)}
          >
            {plainLanguage ? 'Plain Language: On' : 'Plain Language: Off'}
          </button>
          <button
            type="button"
            className="ume-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((b) => !b)}
          >
            {lowBandwidth ? 'Low-Bandwidth: On' : 'Low-Bandwidth: Off'}
          </button>
        </div>

        <div className="ume-toolbar-group">
          <button
            type="button"
            className="ume-btn"
            onClick={() => handleExport('md')}
          >
            <Download size={15} aria-hidden="true" />
            Export Checklist (.md)
          </button>
          <button
            type="button"
            className="ume-btn"
            onClick={() => handleExport('json')}
          >
            <Download size={15} aria-hidden="true" />
            Export Evidence Index (.json)
          </button>
          <button
            type="button"
            className="ume-btn"
            onClick={() => typeof window !== 'undefined' && window.print && window.print()}
          >
            <Printer size={15} aria-hidden="true" />
            Print Packet
          </button>
        </div>
      </div>

      {/* Explicit non-submission and non-guarantee notice */}
      <div className="ume-banner ume-banner-info" role="note">
        <div>
          <strong>No Official Submission Inside This App:</strong> {OFFICIAL_HANDOFF_NOTICE}
        </div>
      </div>

      {isOffline && (
        <div className="ume-banner ume-banner-offline" data-testid="ume-offline-banner" role="status">
          <span>
            <WifiOff size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
            <strong>Offline Mode Active:</strong> Reading comparisons, local file metadata stripping, and checklist exports continue to work offline using verified snapshot rules.
          </span>
        </div>
      )}

      {loading && (
        <div className="ume-banner ume-banner-info" data-testid="ume-loading-state" role="status">
          <span>Loading utility source registry and grievance stage metadata…</span>
        </div>
      )}

      {loadError && (
        <div className="ume-banner ume-banner-danger" data-testid="ume-error-state" role="alert">
          <span>
            <strong>Registry Load Issue:</strong> {loadError}
          </span>
          <button type="button" className="ume-btn" onClick={fetchWorkspaceData}>
            <RefreshCw size={14} aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {(partialNotice || staleOrPartialCount > 0) && (
        <div className="ume-banner ume-banner-warning" data-testid="ume-partial-state" role="status">
          <span>
            <AlertTriangle size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
            <strong>Source Freshness &amp; Partial Coverage Caution:</strong>{' '}
            {partialNotice ||
              `${staleOrPartialCount} source record(s) have stale check dates, reported conflicts, missing fields, or await verification. Always verify tariff/circular updates on the official authority website.`}
          </span>
        </div>
      )}

      <main id="ume-main-content" tabIndex="-1">
        <a className="ume-btn" href="/learn/smart-meter-reconciliation">
          Reconcile smart meter readings and replacement bills
        </a>
        {/* Journey Progress Overview */}
        <section className="ume-card ume-decorative" aria-label="Journey stages" style={{ marginBottom: '1rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.5rem' }}>
            <h2 style={{ fontSize: '1rem', margin: 0 }}>Evidence Preparation Journey</h2>
            <button
              type="button"
              className="ume-btn ume-no-print"
              onClick={() => setActiveTab('replacement')}
            >
              Open Meter Replacement Notice &amp; Dispute
            </button>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {JOURNEY_STATES.map((step) => (
              <span key={step.id} className="ume-badge ume-badge-note">
                {plainLanguage ? step.plainLabel : step.label}
              </span>
            ))}
          </div>
        </section>

        {/* Accessible Keyboard Tablist */}
        <div className="ume-tablist ume-no-print" role="tablist" aria-label="Utility evidence workspace sections">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`ume-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`ume-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ume-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: Readings, Bills & Checklist */}
        {activeTab === 'compare' && (
          <section id="ume-panel-compare" role="tabpanel" aria-labelledby="ume-tab-compare">
            <div className="ume-grid">
              {/* Case Setup & Private Consent */}
              <div className="ume-card">
                <h2>Utility Case Context (Masked Only)</h2>
                <div className="ume-form-grid">
                  <div className="ume-field">
                    <label htmlFor="ume-utility-type">Utility Type</label>
                    <select
                      id="ume-utility-type"
                      value={intake.utilityType}
                      onChange={(e) => handleIntakeChange('utilityType', e.target.value)}
                    >
                      {UTILITY_TYPES.map((u) => (
                        <option key={u.id} value={u.id}>
                          {plainLanguage ? u.plainLabel : u.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ume-field">
                    <label htmlFor="ume-jurisdiction">State / City Jurisdiction</label>
                    <select
                      id="ume-jurisdiction"
                      value={intake.jurisdiction}
                      onChange={(e) => handleIntakeChange('jurisdiction', e.target.value)}
                    >
                      {JURISDICTIONS.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ume-field">
                    <label htmlFor="ume-stage">Current Grievance Stage</label>
                    <select
                      id="ume-stage"
                      value={intake.currentStageId}
                      onChange={(e) => handleIntakeChange('currentStageId', e.target.value)}
                    >
                      {GRIEVANCE_STAGES.map((st) => (
                        <option key={st.id} value={st.id}>
                          {plainLanguage ? st.plainLabel : st.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ume-field">
                    <label htmlFor="ume-masked-ref">Masked Consumer / K-No. Ref</label>
                    <input
                      id="ume-masked-ref"
                      type="text"
                      value={intake.maskedConsumerRef}
                      onChange={(e) => handleIntakeChange('maskedConsumerRef', e.target.value)}
                      placeholder="e.g., XXXX-4821"
                      aria-describedby="ume-masked-ref-help"
                    />
                    <small id="ume-masked-ref-help">
                      Keep to 6 or fewer trailing digits. Never enter full consumer account numbers, Aadhaar, PAN, or phone numbers.
                    </small>
                  </div>
                </div>

                {intakeError && (
                  <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, marginTop: '0.6rem' }}>
                    {intakeError}
                  </p>
                )}

                <div style={{ marginTop: '0.9rem', borderTop: '1px solid var(--border-main, #e2e8f0)', paddingTop: '0.75rem' }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', fontSize: '0.86rem' }}>
                    <input
                      type="checkbox"
                      checked={consentGranted}
                      onChange={(e) => setConsentGranted(e.target.checked)}
                    />
                    <span>
                      I consent to store my masked case draft locally in this browser scoped to{' '}
                      <strong>{actorId ? `account ${actorId.slice(0, 12)}` : 'this guest session'}</strong> (no raw files or PII stored).
                    </span>
                  </label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginTop: '0.65rem' }}>
                    <button type="button" className="ume-btn ume-btn-primary" onClick={handleSaveDraft}>
                      Save Private Draft
                    </button>
                    <button type="button" className="ume-btn ume-btn-danger" onClick={handleClearDraft}>
                      <Trash2 size={14} aria-hidden="true" />
                      Clear My Draft
                    </button>
                  </div>
                  {saveFeedback && (
                    <p role="status" style={{ fontSize: '0.85rem', marginTop: '0.45rem' }}>
                      {saveFeedback}
                    </p>
                  )}
                </div>
              </div>

              {/* Add Chronological Meter Reading / Bill Entry */}
              <div className="ume-card">
                <h2>Log Meter Reading or Bill Entry</h2>
                <form onSubmit={handleAddReading}>
                  <div className="ume-form-grid">
                    <div className="ume-field">
                      <label htmlFor="ume-rd-date">Bill / Reading Date</label>
                      <input
                        id="ume-rd-date"
                        type="date"
                        value={readingDate}
                        onChange={(e) => setReadingDate(e.target.value)}
                      />
                    </div>

                    <div className="ume-field">
                      <label htmlFor="ume-rd-basis">Reading Basis</label>
                      <select
                        id="ume-rd-basis"
                        value={readingBasis}
                        onChange={(e) => setReadingBasis(e.target.value)}
                      >
                        {READING_BASES.map((b) => (
                          <option key={b.id} value={b.id}>
                            {plainLanguage ? b.plainLabel : b.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="ume-field">
                      <label htmlFor="ume-rd-dial">
                        Meter Dial Value ({intake.utilityType === 'water' ? 'kL' : 'kWh'})
                      </label>
                      <input
                        id="ume-rd-dial"
                        type="number"
                        min="0"
                        step="0.01"
                        value={meterValue}
                        onChange={(e) => setMeterValue(e.target.value)}
                        placeholder="e.g., 4610"
                      />
                    </div>

                    <div className="ume-field">
                      <label htmlFor="ume-rd-units">
                        Billed Consumption ({intake.utilityType === 'water' ? 'kL' : 'kWh'})
                      </label>
                      <input
                        id="ume-rd-units"
                        type="number"
                        min="0"
                        step="0.01"
                        value={billedUnits}
                        onChange={(e) => setBilledUnits(e.target.value)}
                        placeholder="e.g., 380"
                      />
                    </div>

                    <div className="ume-field">
                      <label htmlFor="ume-rd-amount">Billed Amount (INR)</label>
                      <input
                        id="ume-rd-amount"
                        type="number"
                        min="0"
                        step="1"
                        value={billedAmountInr}
                        onChange={(e) => setBilledAmountInr(e.target.value)}
                        placeholder="e.g., 3490"
                      />
                    </div>

                    <div className="ume-field">
                      <label htmlFor="ume-rd-billref">Masked Bill Ref</label>
                      <input
                        id="ume-rd-billref"
                        type="text"
                        value={billNumberMasked}
                        onChange={(e) => setBillNumberMasked(e.target.value)}
                        placeholder="BILL-XXXX-101"
                      />
                    </div>
                  </div>
                  <div className="ume-field" style={{ marginTop: '0.65rem' }}>
                    <label htmlFor="ume-rd-notes">Neutral Observation Note</label>
                    <input
                      id="ume-rd-notes"
                      type="text"
                      value={readingNotes}
                      onChange={(e) => setReadingNotes(e.target.value)}
                      placeholder="e.g., Dial photo taken at gate; bill marked provisional"
                    />
                  </div>
                  {readingError && (
                    <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, marginTop: '0.5rem' }}>
                      {readingError}
                    </p>
                  )}
                  <div style={{ marginTop: '0.75rem' }}>
                    <button type="submit" className="ume-btn ume-btn-primary">
                      Add Reading / Bill Row
                    </button>
                  </div>
                </form>
              </div>
            </div>

            {/* Transparent Comparison Table & Findings */}
            <div className="ume-card" style={{ marginBottom: '1rem' }}>
              <h2>Chronological Meter Reading vs. Billed Consumption Comparison</h2>
              <p style={{ fontSize: '0.88rem', marginTop: 0 }}>
                <strong>Transparent Formula:</strong> {comparison.formulaExplanation}
              </p>

              {comparison.findings.length > 0 && (
                <ul className="ume-list" style={{ marginBottom: '0.85rem' }}>
                  {comparison.findings.map((f, idx) => (
                    <li key={`${f.code}-${idx}`} className="ume-banner ume-banner-warning" style={{ marginBottom: 0 }}>
                      <span>
                        <strong>Comparison Check ({f.code}):</strong> {f.message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {readings.length === 0 ? (
                <p style={{ fontSize: '0.9rem' }}>
                  No meter readings logged yet. Add at least two dated entries above to compare actual dial progression against billed or estimated cycles.
                </p>
              ) : (
                <div className="ume-table-wrap">
                  <table className="ume-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Basis</th>
                        <th>Dial ({comparison.unitLabel})</th>
                        <th>Billed ({comparison.unitLabel})</th>
                        <th>Amount (INR)</th>
                        <th>Masked Ref</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.sortedReadings.map((r) => (
                        <tr key={r.id}>
                          <td>{r.readingDate}</td>
                          <td>{r.readingBasis}</td>
                          <td>{r.meterValue}</td>
                          <td>{r.billedUnits}</td>
                          <td>Rs {r.billedAmountInr}</td>
                          <td>{r.billNumberMasked}</td>
                          <td>
                            <button
                              type="button"
                              className="ume-btn"
                              aria-label={`Remove reading ${r.readingDate}`}
                              onClick={() => setReadings((prev) => prev.filter((item) => item.id !== r.id))}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Searchable, Multi-Filter Evidence Checklist */}
            <div className="ume-card">
              <h2>Search &amp; Filter Evidence Checklist</h2>
              <div className="ume-form-grid" style={{ marginBottom: '0.75rem' }}>
                <div className="ume-field">
                  <label htmlFor="ume-filter-q">Search keywords, forms, authorities</label>
                  <input
                    id="ume-filter-q"
                    type="search"
                    value={filters.query}
                    onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                    placeholder="e.g., provisional, CGRF, check meter, DJB"
                  />
                </div>
                <div className="ume-field">
                  <label htmlFor="ume-filter-utility">Filter by Utility</label>
                  <select
                    id="ume-filter-utility"
                    value={filters.utilityType}
                    onChange={(e) => setFilters((f) => ({ ...f, utilityType: e.target.value }))}
                  >
                    <option value="all">All Utilities</option>
                    <option value="electricity">Electricity</option>
                    <option value="water">Water</option>
                  </select>
                </div>
                <div className="ume-field">
                  <label htmlFor="ume-filter-level">Authority Level</label>
                  <select
                    id="ume-filter-level"
                    value={filters.authorityLevel}
                    onChange={(e) => setFilters((f) => ({ ...f, authorityLevel: e.target.value }))}
                  >
                    <option value="all">All Authority Levels</option>
                    {AUTHORITY_LEVELS.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ume-field">
                  <label htmlFor="ume-filter-sort">Sort Order</label>
                  <select
                    id="ume-filter-sort"
                    value={filters.sortBy}
                    onChange={(e) => setFilters((f) => ({ ...f, sortBy: e.target.value }))}
                  >
                    <option value="relevance">Transparent Relevance</option>
                    <option value="authority_level">Authority Level (Central -&gt; Institutional)</option>
                    <option value="last_checked_desc">Last Verified Date (Newest First)</option>
                    <option value="title_asc">Alphabetical (A–Z)</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', alignItems: 'center', marginBottom: '0.85rem' }}>
                <button
                  type="button"
                  className="ume-btn"
                  onClick={() => setFilters(createDefaultFilters())}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reset All Filters
                </button>
                <span style={{ fontSize: '0.84rem' }}>
                  Showing <strong>{searchResult.results.length}</strong> of {searchResult.totalCount} items ·{' '}
                  {searchResult.sortOrderReason}
                </span>
              </div>

              {searchResult.results.length === 0 ? (
                <div className="ume-banner ume-banner-info" data-testid="ume-empty-state">
                  <span>No checklist items match your current filter combination.</span>
                  <button
                    type="button"
                    className="ume-btn"
                    onClick={() => setFilters(createDefaultFilters())}
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <ul className="ume-list">
                  {searchResult.results.map((item) => {
                    const checked = checkedItemIds.includes(item.id);
                    return (
                      <li key={item.id} className="ume-item-card">
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontWeight: 700 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleToggleChecklistItem(item.id)}
                            />
                            <span>{plainLanguage ? item.plainTitle : item.title}</span>
                          </label>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                            {renderBindingBadge(item.bindingNature)}
                            {item.freshness?.isStale && (
                              <span className="ume-badge ume-badge-stale">Stale Source Check</span>
                            )}
                          </div>
                        </div>
                        <p style={{ fontSize: '0.86rem', margin: '0.45rem 0' }}>{item.actionHint}</p>
                        <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>
                          <strong>Why shown:</strong> {item.matchReasons.join(' · ')}
                          {item.source && (
                            <>
                              {' '}
                              | <strong>Source:</strong> {item.source.sourceName} (Checked: {item.source.lastCheckedAt || 'Unverified'})
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}

        {/* TAB 2: Safe Photos & Inspections */}
        {activeTab === 'evidence' && (
          <section id="ume-panel-evidence" role="tabpanel" aria-labelledby="ume-tab-evidence">
            <div className="ume-grid">
              {/* Safe Evidence Upload Check */}
              <div className="ume-card">
                <h2>Safe Photo &amp; Bill Attachment Check (On-Device)</h2>
                <div className="ume-banner ume-banner-info" style={{ fontSize: '0.84rem' }}>
                  <div>
                    <p style={{ margin: '0 0 0.35rem' }}>
                      <strong>{UPLOAD_PRIVACY_DISCLOSURE.title}</strong>
                    </p>
                    <p style={{ margin: '0 0 0.35rem' }}>{UPLOAD_PRIVACY_DISCLOSURE.storage}</p>
                    <p style={{ margin: '0 0 0.35rem' }}>{UPLOAD_PRIVACY_DISCLOSURE.retention}</p>
                    <p style={{ margin: 0 }}>
                      <strong>Residual Risk:</strong> {UPLOAD_PRIVACY_DISCLOSURE.residualRisks}
                    </p>
                  </div>
                </div>

                <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', marginBottom: '0.75rem', fontSize: '0.88rem' }}>
                  <input
                    type="checkbox"
                    checked={uploadConsentAccepted}
                    onChange={(e) => setUploadConsentAccepted(e.target.checked)}
                  />
                  <span>
                    I understand the local storage, retention, and residual-risk notice and masked sensitive details before selecting a file.
                  </span>
                </label>

                <div className="ume-field">
                  <label htmlFor="ume-file-input">
                    <Upload size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.3rem' }} />
                    Select Meter Photo or Bill PDF (JPEG, PNG, WebP, or PDF)
                  </label>
                  <input
                    id="ume-file-input"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={handleFileSelection}
                  />
                </div>

                {uploadError && (
                  <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, marginTop: '0.55rem' }}>
                    {uploadError}
                  </p>
                )}
                {uploadSuccess && (
                  <p role="status" style={{ color: '#065f46', fontWeight: 600, marginTop: '0.55rem' }}>
                    <FileCheck2 size={15} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.3rem' }} />
                    {uploadSuccess}
                  </p>
                )}

                {attachmentSummaries.length > 0 && (
                  <ul className="ume-list" style={{ marginTop: '0.85rem' }}>
                    {attachmentSummaries.map((att) => (
                      <li key={att.id} className="ume-item-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', flexWrap: 'wrap' }}>
                          <strong>{att.displayName}</strong>
                          <button
                            type="button"
                            className="ume-btn"
                            onClick={() =>
                              setAttachmentSummaries((prev) => prev.filter((item) => item.id !== att.id))
                            }
                          >
                            Remove
                          </button>
                        </div>
                        <div style={{ fontSize: '0.8rem', marginTop: '0.3rem' }}>
                          {att.mimeType} · {formatBytes(att.finalBytes)} · SHA-256: {String(att.sha256 || '').slice(0, 16)}…
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Inspection & Meter Test Log */}
              <div className="ume-card">
                <h2>Utility Site Inspection &amp; Meter Test Records</h2>
                <form onSubmit={handleAddInspection}>
                  <div className="ume-form-grid">
                    <div className="ume-field">
                      <label htmlFor="ume-insp-date">Inspection / Request Date</label>
                      <input
                        id="ume-insp-date"
                        type="date"
                        value={inspDate}
                        onChange={(e) => setInspDate(e.target.value)}
                      />
                    </div>
                    <div className="ume-field">
                      <label htmlFor="ume-insp-status">Inspection Milestone</label>
                      <select
                        id="ume-insp-status"
                        value={inspStatus}
                        onChange={(e) => setInspStatus(e.target.value)}
                      >
                        {INSPECTION_STATUSES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {plainLanguage ? s.plainLabel : s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="ume-field">
                      <label htmlFor="ume-insp-observed">Inspector Observed Reading (optional)</label>
                      <input
                        id="ume-insp-observed"
                        type="number"
                        min="0"
                        step="0.01"
                        value={inspObserved}
                        onChange={(e) => setInspObserved(e.target.value)}
                        placeholder="e.g., 4612"
                      />
                    </div>
                    <div className="ume-field">
                      <label htmlFor="ume-insp-ref">Masked Slip / Lab Ref</label>
                      <input
                        id="ume-insp-ref"
                        type="text"
                        value={inspRef}
                        onChange={(e) => setInspRef(e.target.value)}
                        placeholder="INSP-XXXX-201"
                      />
                    </div>
                  </div>
                  <div className="ume-field" style={{ marginTop: '0.65rem' }}>
                    <label htmlFor="ume-insp-auth">Inspecting Office or Accredited Lab</label>
                    <input
                      id="ume-insp-auth"
                      type="text"
                      value={inspAuthority}
                      onChange={(e) => setInspAuthority(e.target.value)}
                    />
                  </div>
                  {inspError && (
                    <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, marginTop: '0.5rem' }}>
                      {inspError}
                    </p>
                  )}
                  <div style={{ marginTop: '0.75rem' }}>
                    <button type="submit" className="ume-btn ume-btn-primary">
                      Log Inspection Record
                    </button>
                  </div>
                </form>

                {inspections.length > 0 && (
                  <ul className="ume-list" style={{ marginTop: '0.85rem' }}>
                    {inspections.map((insp) => (
                      <li key={insp.id} className="ume-item-card">
                        <strong>
                          {insp.inspectionDate} — {insp.authorityName}
                        </strong>
                        <div style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
                          Status: {insp.status} · Ref: {insp.referenceMasked}
                          {insp.observedReading !== null && insp.observedReading !== undefined
                            ? ` · Observed: ${insp.observedReading}`
                            : ''}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: Electricity Meter Replacement Notice & Consumption Dispute (#6124) */}
        {activeTab === 'replacement' && (
          <section id="ume-panel-replacement" role="tabpanel" aria-labelledby="ume-tab-replacement">
            <MeterReplacementNoticePanel
              intake={intake}
              readings={readings}
              inspections={inspections}
              replacementNotices={replacementNotices}
              setReplacementNotices={setReplacementNotices}
              testRequests={testRequests}
              setTestRequests={setTestRequests}
              checkedEvidenceIds={replacementCheckedIds}
              setCheckedEvidenceIds={setReplacementCheckedIds}
              plainLanguage={plainLanguage}
              referenceDate={referenceDate}
              draftRestored={draftRestored}
              onAnnounce={setLiveMessage}
            />
          </section>
        )}

        {/* TAB 4: Authorities, Official Sources & Grievance Stages */}
        {activeTab === 'sources' && (
          <section id="ume-panel-sources" role="tabpanel" aria-labelledby="ume-tab-sources">
            <div className="ume-card" style={{ marginBottom: '1rem' }}>
              <h2>Official Electricity &amp; Water Grievance Escalation Stages</h2>
              <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.5rem' }}>
                {GRIEVANCE_STAGES.map((st) => (
                  <li key={st.id}>
                    <strong>{plainLanguage ? st.plainLabel : st.label}</strong> (Typical SLA window: ~{st.typicalTimelineDays} days) — {st.description}
                  </li>
                ))}
              </ol>
            </div>

            <div className="ume-card" style={{ marginBottom: '1rem' }}>
              <h2>
                <Landmark size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
                Responsible Authorities Across Central, State, District, Municipal &amp; Institutional Levels
              </h2>
              <div className="ume-grid" style={{ marginBottom: 0 }}>
                {RESPONSIBLE_AUTHORITIES.map((auth) => (
                  <article key={auth.id} className="ume-item-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.4rem', flexWrap: 'wrap' }}>
                      <strong>{auth.name}</strong>
                      <span className="ume-badge ume-badge-note">{auth.level}</span>
                    </div>
                    <p style={{ fontSize: '0.85rem', margin: '0.4rem 0' }}>{auth.roleSummary}</p>
                    <div style={{ fontSize: '0.82rem' }}>
                      <strong>Jurisdiction:</strong> {auth.jurisdiction} · <strong>Channel:</strong> {auth.grievanceChannel}
                    </div>
                    <div style={{ marginTop: '0.45rem' }}>
                      <a
                        href={auth.officialPortal}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ume-btn"
                      >
                        Official Portal <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>

            <div className="ume-card">
              <h2>Primary Regulatory &amp; Municipal Sources (With Freshness &amp; Conflict Status)</h2>
              <ul className="ume-list">
                {publicSources.map((src) => (
                  <li key={src.id} className="ume-item-card">
                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem' }}>
                      <strong>{src.sourceName}</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                        {renderBindingBadge(src.bindingNature)}
                        <span className="ume-badge ume-badge-note">{src.reviewStatus}</span>
                        {src.freshness.isStale && <span className="ume-badge ume-badge-stale">Stale</span>}
                      </div>
                    </div>
                    <div style={{ fontSize: '0.82rem', marginTop: '0.3rem' }}>
                      <strong>Authority:</strong> {src.authority} ({src.authorityLevel}) · <strong>Jurisdiction:</strong> {src.jurisdiction} ·{' '}
                      <strong>Issued:</strong> {src.issueDate || 'N/A'} · <strong>Last Checked:</strong> {src.lastCheckedAt || 'Unverified'} (Every {src.reviewIntervalDays}d)
                    </div>
                    <p style={{ fontSize: '0.86rem', margin: '0.45rem 0' }}>
                      <strong>Authoritative Wording:</strong> {src.authoritativeWording}
                    </p>
                    {plainLanguage && (
                      <p style={{ fontSize: '0.86rem', margin: '0.35rem 0', fontStyle: 'italic' }}>
                        <strong>Plain Note:</strong> {src.plainExplanation}
                      </p>
                    )}
                    {src.freshness.warnings.length > 0 && (
                      <div className="ume-banner ume-banner-warning" style={{ marginTop: '0.45rem', marginBottom: '0.45rem' }}>
                        <span>{src.freshness.warnings.join(' ')}</span>
                      </div>
                    )}
                    <a href={src.url} target="_blank" rel="noopener noreferrer" className="ume-btn">
                      Verify on Official Source <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* TAB 4: Summary, Review Queue, Appeals & Plain-Language Glossary */}
        {activeTab === 'summaryModeration' && (
          <section id="ume-panel-summaryModeration" role="tabpanel" aria-labelledby="ume-tab-summaryModeration">
            <div className="ume-card" style={{ marginBottom: '1rem' }}>
              <h2>Editable Correction Summary (Mandatory User Review Before Copy)</h2>
              <p style={{ fontSize: '0.86rem', marginTop: 0 }}>
                {NO_GUARANTEE_DISCLAIMER}
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.65rem' }}>
                <button type="button" className="ume-btn ume-btn-primary" onClick={handleGenerateSummary}>
                  Generate Structured Summary
                </button>
                <button type="button" className="ume-btn" onClick={handleCopySummary}>
                  <Copy size={14} aria-hidden="true" />
                  Copy Reviewed Summary
                </button>
              </div>
              <div className="ume-field" style={{ marginBottom: '0.65rem' }}>
                <label htmlFor="ume-summary-textarea">Editable Evidence Summary</label>
                <textarea
                  id="ume-summary-textarea"
                  rows={10}
                  value={summaryDraft}
                  onChange={(e) => {
                    setSummaryDraft(e.target.value);
                    setReviewedByUser(false);
                  }}
                  placeholder="Click 'Generate Structured Summary' to build a dated reading comparison and citation packet..."
                />
              </div>
              <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={reviewedByUser}
                  onChange={(e) => setReviewedByUser(e.target.checked)}
                />
                <span>
                  I have reviewed and verified all meter dates, readings, masked references, and source citations above.
                </span>
              </label>
              {shareFeedback && (
                <p role="status" style={{ fontSize: '0.86rem', fontWeight: 600, marginTop: '0.5rem' }}>
                  {shareFeedback}
                </p>
              )}
            </div>

            <div className="ume-grid">
              {/* Public Stale / Conflict Flag Submission */}
              <div className="ume-card">
                <h2>Report Stale, Conflicting, or Broken Official Source</h2>
                <form onSubmit={handleSubmitSourceFlag}>
                  <div className="ume-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="ume-flag-source">Target Source</label>
                    <select
                      id="ume-flag-source"
                      value={flagSourceId}
                      onChange={(e) => setFlagSourceId(e.target.value)}
                    >
                      {sources.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.sourceName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ume-form-grid" style={{ marginBottom: '0.6rem' }}>
                    <div className="ume-field">
                      <label htmlFor="ume-flag-type">Report Type</label>
                      <select
                        id="ume-flag-type"
                        value={flagType}
                        onChange={(e) => setFlagType(e.target.value)}
                      >
                        <option value="stale_or_conflict">Stale or Conflicting Rule</option>
                        <option value="broken_url">Broken Official URL</option>
                        <option value="missing_jurisdiction">Missing Local Jurisdiction Rule</option>
                      </select>
                    </div>
                    <div className="ume-field">
                      <label htmlFor="ume-flag-jur">Jurisdiction</label>
                      <input
                        id="ume-flag-jur"
                        type="text"
                        value={flagJurisdiction}
                        onChange={(e) => setFlagJurisdiction(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="ume-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="ume-flag-url">Official Replacement URL (optional, https:// .gov.in/.nic.in)</label>
                    <input
                      id="ume-flag-url"
                      type="url"
                      value={flagUrl}
                      onChange={(e) => setFlagUrl(e.target.value)}
                      placeholder="https://www.merc.gov.in/regulations"
                    />
                  </div>
                  <div className="ume-field" style={{ marginBottom: '0.6rem' }}>
                    <label htmlFor="ume-flag-text">Neutral Issue Description (No Personal Data)</label>
                    <textarea
                      id="ume-flag-text"
                      rows={3}
                      value={flagText}
                      onChange={(e) => setFlagText(e.target.value)}
                      placeholder="Describe the outdated circular date or conflicting clause neutrally..."
                    />
                  </div>
                  {flagError && (
                    <p role="alert" style={{ color: '#b91c1c', fontWeight: 600 }}>
                      {flagError}
                    </p>
                  )}
                  {flagFeedback && (
                    <p role="status" style={{ color: '#065f46', fontWeight: 600 }}>
                      <CheckCircle2 size={14} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.3rem' }} />
                      {flagFeedback}
                    </p>
                  )}
                  <button type="submit" className="ume-btn ume-btn-primary">
                    Submit Source Report (Unverified)
                  </button>
                </form>
              </div>

              {/* Moderation Queue & Appeals */}
              <div className="ume-card">
                <h2>
                  <ShieldCheck size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Source-Review Queue, Appeals &amp; Audit Log
                </h2>
                {!isReviewerOrAdmin ? (
                  <p style={{ fontSize: '0.86rem' }}>
                    <ShieldAlert size={15} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.3rem' }} />
                    Reviewer or Administrator sign-in is required to approve, request correction, reject, or retire sources and view audit logs. Public submissions below stay marked <strong>awaiting_verification</strong> until moderated.
                  </p>
                ) : (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <div className="ume-field" style={{ marginBottom: '0.5rem' }}>
                      <label htmlFor="ume-mod-reason">Moderation Reason (required for audit log)</label>
                      <input
                        id="ume-mod-reason"
                        type="text"
                        value={moderationReason}
                        onChange={(e) => setModerationReason(e.target.value)}
                        placeholder="e.g., Verified against gazette PDF dated 2026-12-10"
                      />
                    </div>
                    <ul className="ume-list">
                      {sources.slice(0, 4).map((s) => (
                        <li key={s.id} className="ume-item-card">
                          <strong>{s.sourceName}</strong> ({s.reviewStatus})
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.4rem' }}>
                            <button type="button" className="ume-btn" onClick={() => handleModerate('source', s.id, SOURCE_REVIEW_STATES.APPROVED)}>
                              Approve
                            </button>
                            <button type="button" className="ume-btn" onClick={() => handleModerate('source', s.id, SOURCE_REVIEW_STATES.NEEDS_CORRECTION)}>
                              Needs Correction
                            </button>
                            <button type="button" className="ume-btn" onClick={() => handleModerate('source', s.id, SOURCE_REVIEW_STATES.RETIRED)}>
                              Retire
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {submissions.length > 0 && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <h3 style={{ fontSize: '0.95rem' }}>Recent Public Flags ({submissions.length})</h3>
                    <div className="ume-field" style={{ marginBottom: '0.45rem' }}>
                      <label htmlFor="ume-appeal-reason">Appeal Note (for rejected / needs_correction items)</label>
                      <input
                        id="ume-appeal-reason"
                        type="text"
                        value={appealReason}
                        onChange={(e) => setAppealReason(e.target.value)}
                        placeholder="Provide updated primary source link or correction context"
                      />
                    </div>
                    <ul className="ume-list">
                      {submissions.map((sub) => (
                        <li key={sub.id} className="ume-item-card">
                          <strong>{sub.id}</strong> · {sub.reviewStatus} ({sub.bindingNature})
                          <p style={{ fontSize: '0.84rem', margin: '0.25rem 0' }}>{sub.reportedIssue}</p>
                          {(sub.reviewStatus === SOURCE_REVIEW_STATES.REJECTED ||
                            sub.reviewStatus === SOURCE_REVIEW_STATES.NEEDS_CORRECTION) && (
                            <button
                              type="button"
                              className="ume-btn"
                              onClick={() => handleAppeal('submission', sub.id)}
                            >
                              Submit Appeal
                            </button>
                          )}
                          {isReviewerOrAdmin && (
                            <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
                              <button type="button" className="ume-btn" onClick={() => handleModerate('submission', sub.id, SOURCE_REVIEW_STATES.APPROVED)}>
                                Approve Flag
                              </button>
                              <button type="button" className="ume-btn" onClick={() => handleModerate('submission', sub.id, SOURCE_REVIEW_STATES.REJECTED)}>
                                Reject Flag
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {moderationError && (
                  <p role="alert" style={{ color: '#b91c1c', fontWeight: 600, marginTop: '0.5rem' }}>
                    {moderationError}
                  </p>
                )}

                {isReviewerOrAdmin && auditLog.length > 0 && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <h3 style={{ fontSize: '0.95rem' }}>Audit Log ({auditLog.length})</h3>
                    <ul className="ume-list">
                      {auditLog.slice(-5).map((entry) => (
                        <li key={entry.id} className="ume-item-card" style={{ fontSize: '0.8rem' }}>
                          {entry.timestamp} · {entry.action} · {entry.targetKind}:{entry.targetId} ({entry.fromStatus || 'none'} -&gt; {entry.toStatus})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Plain-Language Glossary & Non-Goals */}
            <div className="ume-card" style={{ marginTop: '1rem' }}>
              <h2>
                <BookOpen size={18} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                Plain-Language Utility Billing Glossary &amp; Scope Limits
              </h2>
              <div className="ume-grid">
                {GLOSSARY_TERMS.map((g) => (
                  <article key={g.term} className="ume-item-card">
                    <strong>{g.term}</strong>
                    <p style={{ fontSize: '0.85rem', margin: '0.35rem 0' }}>{g.plainDefinition}</p>
                    <small>{g.context}</small>
                  </article>
                ))}
              </div>
              <h3 style={{ fontSize: '0.95rem', marginTop: '0.5rem' }}>Explicit Non-Goals</h3>
              <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '0.86rem' }}>
                {FEATURE_SPEC.explicitNonGoals.map((ng) => (
                  <li key={ng}>{ng}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
