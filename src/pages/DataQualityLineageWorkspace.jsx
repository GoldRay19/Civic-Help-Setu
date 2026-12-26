import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  GitCompare,
  Lock,
  PlusCircle,
  Printer,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  WifiOff,
} from 'lucide-react';
import ReleaseCalendar from '../features/releaseCalendar/ReleaseCalendar';
import StandardPageHeader from '../components/common/StandardPageHeader';
import UntranslatedBadge from '../components/common/UntranslatedBadge';
import { LanguageContext } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import {
  CORRECTION_ISSUE_CATEGORIES,
  CORRECTION_REQUEST_STATUSES,
  DEFAULT_REFERENCE_DATE,
  DEFAULT_RULE_CONFIG,
  FINDING_CLASSIFICATIONS,
  GLOSSARY_TERMS,
  NON_MODIFICATION_NOTICE,
  PUBLICATION_FREQUENCIES,
  RECOGNIZED_LICENCES,
  SEED_CORRECTION_REQUESTS,
  SEED_DATASETS,
  appendImmutableDatasetVersion,
  buildCorrectionAuthorityNotice,
  compareDatasetVersions,
  computeStableId,
  createDataQualityGovernanceEngine,
  enforceNeutralLanguage,
  exportCorrectionEvidenceBundle,
  exportValidationReport,
  hasForbiddenDataQualityPII,
  normalizeRuleConfig,
  projectPublicCorrectionRequests,
  runValidationChecks,
  searchAndFilterDatasets,
  validateCorrectionPreparation,
  validateDatasetRegistration,
  verifyVersionIntegrity,
} from '../services/dataQualityPortalService';
import {
  clearDataQualityPortalState,
  loadDataQualityPortalState,
  saveDataQualityPortalState,
} from '../services/dataQualityPortalStorage';
import './DataQualityLineageWorkspace.css';

const TABS = Object.freeze([
  { id: 'registry', key: 'dataQualityPortal.tabs.registry', fallback: '1. Dataset Registry & Provenance' },
  { id: 'validation', key: 'dataQualityPortal.tabs.validation', fallback: '2. Validation & Visual Summaries' },
  { id: 'lineage', key: 'dataQualityPortal.tabs.lineage', fallback: '3. Version Lineage & Diffs' },
  { id: 'correction', key: 'dataQualityPortal.tabs.correction', fallback: '4. Correction Prep & Governance' },
]);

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

export default function DataQualityLineageWorkspace(props = {}) {
  const authCtx = useAuth();
  const currentUser = authCtx?.user || null;
  const actorId = currentUser?.id || null;
  return (
    <DataQualityLineageWorkspaceInner
      key={actorId || 'guest'}
      currentUser={currentUser}
      actorId={actorId}
      {...props}
    />
  );
}

function DataQualityLineageWorkspaceInner({
  currentUser,
  actorId,
  loadInitialData,
  storage: customStorage,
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
  const [activeTab, setActiveTab] = useState('registry');
  const [liveMessage, setLiveMessage] = useState('');
  const [showChartTable, setShowChartTable] = useState(false);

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

  const [datasets, setDatasets] = useState(() => [...SEED_DATASETS]);
  const [correctionRequests, setCorrectionRequests] = useState(() =>
    projectPublicCorrectionRequests(SEED_CORRECTION_REQUESTS)
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [licenceFilter, setLicenceFilter] = useState('all');
  const [frequencyFilter, setFrequencyFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortBy, setSortBy] = useState('retrieved_desc');

  const persisted = useMemo(
    () => loadDataQualityPortalState({ storage: customStorage, actorId }),
    [customStorage, actorId]
  );

  const [consentGranted, setConsentGranted] = useState(persisted.consentGranted);
  const [selectedDatasetId, setSelectedDatasetId] = useState(
    persisted.selectedDatasetId || SEED_DATASETS[0].id
  );
  const [ruleConfig, setRuleConfig] = useState(persisted.ruleConfig || { ...DEFAULT_RULE_CONFIG });
  const [correctionForm, setCorrectionForm] = useState(
    persisted.correctionDraft || {
      datasetId: SEED_DATASETS[0].id,
      versionId: SEED_DATASETS[0].currentVersionId,
      issueCategory: 'inconsistent_geo_codes',
      affectedField: 'state_code',
      affectedKeysText: 'LGD-27002',
      summary: '',
      proposedCorrectionNote: '',
      classification: FINDING_CLASSIFICATIONS.CONFIRMED_SOURCE_ERROR,
    }
  );
  const [summaryEditorText, setSummaryEditorText] = useState(persisted.summaryDraft || '');
  const [reviewedByUser, setReviewedByUser] = useState(Boolean(persisted.reviewedByUser));
  const [statusFeedback, setStatusFeedback] = useState('');

  // Dataset registration state
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regTitle, setRegTitle] = useState('');
  const [regOwner, setRegOwner] = useState('');
  const [regFrequency, setRegFrequency] = useState('monthly');
  const [regLicence, setRegLicence] = useState('GODL-India');
  const [regSourceUrl, setRegSourceUrl] = useState('https://data.gov.in/');
  const [regRetrievedAt, setRegRetrievedAt] = useState(referenceDate);
  const [regSchemaText, setRegSchemaText] = useState(
    'record_id:string:required,state_code:string:required:geo,metric_value:number:required:0..1000'
  );
  const [regRowsJson, setRegRowsJson] = useState(
    '[{"record_id":"REC-01","state_code":"27","metric_value":120},{"record_id":"REC-02","state_code":"29","metric_value":210}]'
  );
  const [regError, setRegError] = useState('');

  // New immutable version state
  const [newVerLabel, setNewVerLabel] = useState('');
  const [newVerSummary, setNewVerSummary] = useState('');
  const [newVerRowsJson, setNewVerRowsJson] = useState('');
  const [newVerError, setNewVerError] = useState('');

  // Governance & Moderation state
  const [governanceEngine] = useState(() =>
    createDataQualityGovernanceEngine({
      initialDatasets: SEED_DATASETS,
      initialCorrections: SEED_CORRECTION_REQUESTS,
      enforceClientPermission: false,
    })
  );
  const [moderationReason, setModerationReason] = useState('');
  const [moderationTargetId, setModerationTargetId] = useState(SEED_CORRECTION_REQUESTS[0].id);
  const [moderationDecision, setModerationDecision] = useState(CORRECTION_REQUEST_STATUSES.ACKNOWLEDGED);
  const [auditEntries, setAuditEntries] = useState([]);
  const [moderationError, setModerationError] = useState('');

  const tabRefs = useRef([]);

  const runInitialLoad = useCallback(async () => {
    if (!loadInitialData) return;
    setLoadStatus('loading');
    setLoadError('');
    try {
      const result = await loadInitialData();
      if (result?.datasets) setDatasets(result.datasets);
      if (result?.corrections) setCorrectionRequests(projectPublicCorrectionRequests(result.corrections));
      if (result?.partial) {
        setPartialNotice(result.partialMessage || 'Some source snapshots are awaiting verification.');
        setLoadStatus('partial');
      } else {
        setPartialNotice('');
        setLoadStatus('ready');
      }
    } catch (err) {
      setLoadError(err?.message || 'Unable to reach remote data quality service; showing local snapshot.');
      setLoadStatus('failure');
    }
  }, [loadInitialData]);

  useEffect(() => {
    if (!loadInitialData) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) runInitialLoad();
    });
    return () => {
      active = false;
    };
  }, [loadInitialData, runInitialLoad]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  const selectedDataset = useMemo(
    () => datasets.find((d) => d.id === selectedDatasetId) || datasets[0],
    [datasets, selectedDatasetId]
  );

  const [selectedVersionId, setSelectedVersionId] = useState(() => selectedDataset.currentVersionId);
  const [baselineVersionId, setBaselineVersionId] = useState(() => {
    const vers = selectedDataset.versions || [];
    return vers.length > 1 ? vers[vers.length - 2].versionId : vers[0]?.versionId || '';
  });

  const handleSelectDataset = useCallback(
    (ds) => {
      setSelectedDatasetId(ds.id);
      setSelectedVersionId(ds.currentVersionId);
      const vers = ds.versions || [];
      setBaselineVersionId(vers.length > 1 ? vers[vers.length - 2].versionId : vers[0]?.versionId || '');
      setCorrectionForm((prev) => ({
        ...prev,
        datasetId: ds.id,
        versionId: ds.currentVersionId,
      }));
      setLiveMessage(`Selected dataset ${ds.title}.`);
    },
    []
  );

  const filteredDatasets = useMemo(
    () =>
      searchAndFilterDatasets(datasets, {
        query: searchQuery,
        licence: licenceFilter,
        frequency: frequencyFilter,
        reviewStatus: statusFilter,
        sortBy,
      }),
    [datasets, searchQuery, licenceFilter, frequencyFilter, statusFilter, sortBy]
  );

  const validationReport = useMemo(() => {
    try {
      return runValidationChecks(
        selectedDataset,
        selectedVersionId || selectedDataset.currentVersionId,
        ruleConfig,
        baselineVersionId || null
      );
    } catch {
      return null;
    }
  }, [selectedDataset, selectedVersionId, ruleConfig, baselineVersionId]);

  const versionComparison = useMemo(() => {
    if (!selectedDataset || !selectedDataset.versions?.length) return null;
    try {
      return compareDatasetVersions(
        selectedDataset,
        baselineVersionId || selectedDataset.versions[0].versionId,
        selectedVersionId || selectedDataset.currentVersionId
      );
    } catch {
      return null;
    }
  }, [selectedDataset, baselineVersionId, selectedVersionId]);

  const correctionValidation = useMemo(
    () =>
      validateCorrectionPreparation(
        {
          ...correctionForm,
          datasetId: correctionForm.datasetId || selectedDataset.id,
          versionId: correctionForm.versionId || selectedVersionId || selectedDataset.currentVersionId,
          affectedKeys: correctionForm.affectedKeysText,
        },
        datasets
      ),
    [correctionForm, selectedDataset, selectedVersionId, datasets]
  );

  const generatedAuthorityNotice = useMemo(() => {
    if (!correctionValidation.ok) {
      return buildCorrectionAuthorityNotice(
        {
          datasetId: selectedDataset.id,
          datasetTitle: selectedDataset.title,
          versionId: selectedVersionId || selectedDataset.currentVersionId,
          versionLabel:
            selectedDataset.versions?.find((v) => v.versionId === selectedVersionId)?.versionLabel ||
            selectedDataset.currentVersionId,
          targetChecksum:
            validationReport?.datasetProvenance?.contentChecksum ||
            selectedDataset.versions?.[selectedDataset.versions.length - 1]?.contentChecksum ||
            '',
          retrievedAt: validationReport?.datasetProvenance?.retrievedAt || selectedDataset.retrievedAt,
          licence: validationReport?.datasetProvenance?.licence || selectedDataset.licence,
          sourceUrl: validationReport?.datasetProvenance?.sourceUrl || selectedDataset.sourceUrl,
          publishingAuthority: selectedDataset.publishingAuthority || selectedDataset.owner,
          authorityPortalUrl: selectedDataset.authorityPortalUrl || selectedDataset.sourceUrl,
          issueCategory: correctionForm.issueCategory,
          affectedField: correctionForm.affectedField || '*',
          affectedKeys: String(correctionForm.affectedKeysText || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          summary: enforceNeutralLanguage(
            correctionForm.summary || 'Reproducible quality findings attached below.'
          ),
          proposedCorrectionNote: enforceNeutralLanguage(
            correctionForm.proposedCorrectionNote ||
              'Review validation findings and publish a corrected immutable revision.'
          ),
        },
        validationReport
      );
    }
    return buildCorrectionAuthorityNotice(correctionValidation.normalized, validationReport);
  }, [correctionValidation, selectedDataset, selectedVersionId, validationReport, correctionForm]);

  const effectiveNoticeText = summaryEditorText || generatedAuthorityNotice;
  const piiDetectedInCorrection = useMemo(
    () => hasForbiddenDataQualityPII({ ...correctionForm, summaryEditorText }),
    [correctionForm, summaryEditorText]
  );

  const handleTabKeyDown = (index, event) => {
    const len = TABS.length;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % len;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + len) % len;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = len - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setLicenceFilter('all');
    setFrequencyFilter('all');
    setStatusFilter('all');
    setSortBy('retrieved_desc');
    setLiveMessage('Filters reset to show all registered datasets.');
  };

  const parseSchemaInput = (text) => {
    return String(text || '')
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const segments = part.split(':').map((s) => s.trim());
        const col = {
          name: segments[0],
          type: ['string', 'number', 'date', 'boolean'].includes(segments[1]) ? segments[1] : 'string',
          required: segments.includes('required'),
          geoCode: segments.includes('geo'),
        };
        const rangeSeg = segments.find((s) => s.includes('..'));
        if (rangeSeg && col.type === 'number') {
          const [minVal, maxVal] = rangeSeg.split('..').map(Number);
          if (Number.isFinite(minVal)) col.min = minVal;
          if (Number.isFinite(maxVal)) col.max = maxVal;
        }
        return col;
      });
  };

  const handleRegisterDataset = (e) => {
    e.preventDefault();
    setRegError('');
    let parsedRows;
    try {
      parsedRows = JSON.parse(regRowsJson);
    } catch {
      setRegError('Sample rows must be valid JSON array.');
      return;
    }
    const schema = parseSchemaInput(regSchemaText);
    const check = validateDatasetRegistration(
      {
        title: regTitle,
        owner: regOwner,
        publicationFrequency: regFrequency,
        licence: regLicence,
        sourceUrl: regSourceUrl,
        retrievedAt: regRetrievedAt,
        schema,
        rows: parsedRows,
      },
      referenceDate
    );
    if (!check.ok) {
      setRegError(check.errors.join(' '));
      return;
    }
    if (datasets.some((d) => d.id === check.dataset.id)) {
      setRegError('A dataset with that generated identifier already exists.');
      return;
    }
    setDatasets((prev) => [check.dataset, ...prev]);
    handleSelectDataset(check.dataset);
    setShowRegisterForm(false);
    setRegTitle('');
    setRegOwner('');
    setLiveMessage(`Registered read-only dataset provenance for ${check.dataset.title}.`);
  };

  const handleAppendImmutableVersion = (e) => {
    e.preventDefault();
    setNewVerError('');
    let parsedRows;
    try {
      parsedRows = JSON.parse(
        newVerRowsJson || JSON.stringify(selectedDataset.versions[selectedDataset.versions.length - 1]?.rows || [])
      );
    } catch {
      setNewVerError('Version rows must be valid JSON array.');
      return;
    }
    try {
      const result = appendImmutableDatasetVersion(
        selectedDataset,
        {
          versionLabel: newVerLabel,
          changeSummary: newVerSummary || 'New immutable snapshot published.',
          retrievedAt: referenceDate,
          rows: parsedRows,
        },
        referenceDate
      );
      setDatasets((prev) => prev.map((d) => (d.id === result.dataset.id ? result.dataset : d)));
      setSelectedVersionId(result.version.versionId);
      setNewVerLabel('');
      setNewVerSummary('');
      setNewVerRowsJson('');
      setLiveMessage(`Appended immutable version ${result.version.versionLabel} with SHA-256 checksum.`);
    } catch (err) {
      setNewVerError(err.message || 'Could not append dataset version.');
    }
  };

  const handleDownloadValidation = (format) => {
    if (!validationReport) return;
    const out = exportValidationReport(validationReport, format, referenceDate);
    triggerDownload(out.filename, out.content, out.mimeType);
    setLiveMessage(`Downloaded ${format.toUpperCase()} validation report (${out.filename}).`);
  };

  const handleDownloadEvidenceBundle = (format) => {
    if (!validationReport) return;
    const prepared = correctionValidation.ok
      ? correctionValidation.normalized
      : {
          datasetId: selectedDataset.id,
          datasetTitle: selectedDataset.title,
          versionId: selectedVersionId || selectedDataset.currentVersionId,
          versionLabel:
            selectedDataset.versions?.find((v) => v.versionId === selectedVersionId)?.versionLabel ||
            selectedDataset.currentVersionId,
          targetChecksum: validationReport.datasetProvenance.contentChecksum,
          retrievedAt: validationReport.datasetProvenance.retrievedAt,
          licence: validationReport.datasetProvenance.licence,
          sourceUrl: validationReport.datasetProvenance.sourceUrl,
          publishingAuthority: selectedDataset.publishingAuthority || selectedDataset.owner,
          authorityPortalUrl: selectedDataset.authorityPortalUrl || selectedDataset.sourceUrl,
          issueCategory: correctionForm.issueCategory,
          affectedField: correctionForm.affectedField || '*',
          affectedKeys: String(correctionForm.affectedKeysText || '')
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
          classification: correctionForm.classification || FINDING_CLASSIFICATIONS.CONFIRMED_SOURCE_ERROR,
          summary: enforceNeutralLanguage(
            correctionForm.summary || 'Reproducible validation findings attached for publishing authority review.'
          ),
          proposedCorrectionNote: enforceNeutralLanguage(
            correctionForm.proposedCorrectionNote ||
              'Verify flagged rows against primary records and publish an updated immutable version.'
          ),
        };
    const out = exportCorrectionEvidenceBundle({
      prepared,
      validationReport,
      versionComparison,
      format,
      asOfDate: referenceDate,
    });
    triggerDownload(out.filename, out.content, out.mimeType);
    setLiveMessage(`Exported correction evidence bundle (${out.filename}).`);
  };

  const handleSubmitCorrectionPrep = (e) => {
    e.preventDefault();
    if (!correctionValidation.ok) {
      setStatusFeedback(correctionValidation.errors.join(' '));
      return;
    }
    const created = {
      id: computeStableId('dqcr', `${correctionValidation.normalized.datasetId}|${Date.now()}`),
      ...correctionValidation.normalized,
      status: CORRECTION_REQUEST_STATUSES.SUBMITTED,
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      statusNote: 'Prepared locally and queued for publishing authority transmission.',
    };
    setCorrectionRequests((prev) => [created, ...prev]);
    setStatusFeedback(`Correction request ${created.id} logged with status "submitted".`);
    setLiveMessage(`Prepared correction request ${created.id} addressed to ${created.publishingAuthority}.`);
  };

  const handleSaveDraft = () => {
    const res = saveDataQualityPortalState(
      {
        consentGranted,
        selectedDatasetId,
        ruleConfig,
        correctionDraft: correctionForm,
        summaryDraft: summaryEditorText,
        reviewedByUser,
      },
      { storage: customStorage, actorId }
    );
    if (!res.ok) {
      setStatusFeedback(
        res.reason === 'CONSENT_REQUIRED'
          ? 'Grant local storage consent checkbox before saving drafts in this browser.'
          : res.reason === 'PII_BLOCKED'
            ? 'Blocked: personal identifiers cannot be stored.'
            : 'Unable to save draft locally.'
      );
      return;
    }
    setStatusFeedback('Saved sanitized draft locally under consent gate.');
    setLiveMessage('Saved local data quality draft.');
  };

  const handleClearDraft = () => {
    clearDataQualityPortalState({ storage: customStorage, actorId });
    setConsentGranted(false);
    setSummaryEditorText('');
    setReviewedByUser(false);
    setStatusFeedback('Cleared local draft storage for this account.');
  };

  const handleCopySummary = async () => {
    if (!reviewedByUser) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(effectiveNoticeText);
    }
    setStatusFeedback('Copied reviewed correction notice to clipboard.');
  };

  const handleModerate = (e) => {
    e.preventDefault();
    setModerationError('');
    try {
      const result = governanceEngine.moderateItem(currentUser, {
        targetKind: 'correction_request',
        targetId: moderationTargetId,
        decision: moderationDecision,
        reason: moderationReason,
      });
      setCorrectionRequests((prev) =>
        prev.map((c) => (c.id === result.item.id ? { ...c, ...result.item } : c))
      );
      setAuditEntries(governanceEngine.getAuditLog(currentUser));
      setModerationReason('');
      setLiveMessage(`Updated correction request ${result.item.id} to ${result.item.status}.`);
    } catch (err) {
      setModerationError(err.message || 'Moderation action rejected.');
    }
  };

  const qualityScore = validationReport?.summary?.qualityScore ?? 100;
  const confirmedCount = validationReport?.summary?.confirmedErrorCount ?? 0;
  const anomalyCount = validationReport?.summary?.statisticalAnomalyCount ?? 0;

  return (
    <div className={`chs-dqp-workspace ${lowBandwidth ? 'chs-dqp-compact' : ''}`}>
      <a href="#chs-dqp-main" className="chs-dqp-skip-link">
        Skip to public data quality workspace
      </a>

      <div
        role="status"
        aria-live="polite"
        data-testid="chs-dqp-live-region"
        className="chs-dqp-sr-only"
      >
        {liveMessage}
      </div>

      <StandardPageHeader
        eyebrow={t('dataQualityPortal.eyebrow', 'Open Civic Data Provenance & Quality')}
        eyebrowIcon={<Database size={16} />}
        badgeText={t(
          'dataQualityPortal.badge',
          'Read-Only Source Provenance · Immutable Checksums · Neutral Anomaly Review'
        )}
        badgeType="accent"
        title={
          plainLanguage
            ? t(
                'dataQualityPortal.plainTitle',
                'Check Public Dataset Accuracy, Version Changes & Report Errors'
              )
            : t(
                'dataQualityPortal.title',
                'Public Civic Data Quality, Correction Request & Version Lineage Portal'
              )
        }
        subtitle={t(
          'dataQualityPortal.subtitle',
          'Inspect dataset sources, licences, retrieval dates, and SHA-256 checksums; run reproducible validation checks; compare version drift; and export correction evidence bundles without modifying source datasets.'
        )}
      />

      {language !== 'en' && (
        <div role="note" className="chs-dqp-banner chs-dqp-banner-info">
          <span>
            <strong>Unofficial UI translation active ({language}):</strong>{' '}
            {t(
              'dataQualityPortal.unofficialTranslationLabel',
              'Interface labels are translated; dataset schemas, rule explanations, and authority records stay in English.'
            )}
          </span>
        </div>
      )}
      <UntranslatedBadge />
      <ReleaseCalendar offline={isOffline} t={t} />

      <div className="chs-dqp-toolbar chs-dqp-no-print">
        <div className="chs-dqp-toolbar-group">
          <button
            type="button"
            className="chs-dqp-btn"
            aria-pressed={plainLanguage}
            onClick={() => setPlainLanguage((p) => !p)}
          >
            Plain Language: {plainLanguage ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            className="chs-dqp-btn"
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((b) => !b)}
          >
            Compact Mode: {lowBandwidth ? 'On' : 'Off'}
          </button>
        </div>

        <div className="chs-dqp-toolbar-group">
          <button
            type="button"
            className="chs-dqp-btn"
            data-testid="chs-dqp-download-report-json"
            onClick={() => handleDownloadValidation('json')}
          >
            <Download size={16} />
            Validation Report (.json)
          </button>
          <button
            type="button"
            className="chs-dqp-btn"
            data-testid="chs-dqp-download-bundle-md"
            onClick={() => handleDownloadEvidenceBundle('md')}
          >
            <FileCheck2 size={16} />
            Evidence Bundle (.md)
          </button>
        </div>
      </div>

      {isOffline && (
        <div
          role="alert"
          data-testid="chs-dqp-offline-banner"
          className="chs-dqp-banner chs-dqp-banner-warn"
        >
          <span>
            <WifiOff size={16} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
            <strong>Offline Snapshot Mode:</strong> Running deterministic client-side checks on bundled
            immutable dataset snapshots.
          </span>
        </div>
      )}

      {loadStatus === 'loading' && (
        <div role="status" data-testid="chs-dqp-loading" className="chs-dqp-banner chs-dqp-banner-info">
          <span>Loading public dataset provenance registry and immutable version history…</span>
        </div>
      )}

      {loadStatus === 'partial' && (
        <div role="status" data-testid="chs-dqp-partial-banner" className="chs-dqp-banner chs-dqp-banner-warn">
          <span>
            <strong>Partial Registry Snapshot:</strong> {partialNotice}
          </span>
        </div>
      )}

      {loadStatus === 'failure' && (
        <div role="alert" data-testid="chs-dqp-failure-banner" className="chs-dqp-banner chs-dqp-banner-danger">
          <span>
            <strong>Sync Warning:</strong> {loadError}
          </span>
          <button type="button" className="chs-dqp-btn" onClick={runInitialLoad}>
            <RefreshCw size={15} /> Retry
          </button>
        </div>
      )}

      <div
        role="note"
        data-testid="chs-dqp-non-endorsement-banner"
        className="chs-dqp-banner chs-dqp-banner-info"
      >
        <div>
          <strong>
            <Lock size={15} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
            {NON_MODIFICATION_NOTICE.title}:
          </strong>{' '}
          {NON_MODIFICATION_NOTICE.body} <span>{NON_MODIFICATION_NOTICE.anomalyPolicy}</span>
        </div>
      </div>

      <main id="chs-dqp-main" tabIndex={-1}>
        <div role="tablist" aria-label="Public Civic Data Quality Sections" className="chs-dqp-tablist">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`chs-dqp-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`chs-dqp-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="chs-dqp-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(idx, e)}
            >
              {t(tab.key, tab.fallback)}
            </button>
          ))}
        </div>

        {/* TAB 1: DATASET REGISTRY & PROVENANCE */}
        {activeTab === 'registry' && (
          <section
            id="chs-dqp-panel-registry"
            role="tabpanel"
            aria-labelledby="chs-dqp-tab-registry"
          >
            <div className="chs-dqp-card">
              <div className="chs-dqp-toolbar-group" style={{ justifyContent: 'space-between', width: '100%' }}>
                <h2 style={{ margin: 0 }}>Registered Public Civic Datasets</h2>
                <button
                  type="button"
                  className="chs-dqp-btn chs-dqp-btn-primary"
                  data-testid="chs-dqp-toggle-register"
                  onClick={() => setShowRegisterForm((s) => !s)}
                >
                  <PlusCircle size={16} />
                  {showRegisterForm ? 'Close Registration Form' : 'Register Dataset Provenance'}
                </button>
              </div>

              {showRegisterForm && (
                <form
                  onSubmit={handleRegisterDataset}
                  data-testid="chs-dqp-register-form"
                  style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(148,163,184,0.25)' }}
                >
                  <p style={{ marginTop: 0 }}>
                    Registering a dataset creates a read-only provenance entry and immutable SHA-256 initial snapshot without modifying the remote source.
                  </p>
                  <div className="chs-dqp-grid-2">
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-title">Dataset Title</label>
                      <input
                        id="chs-dqp-reg-title"
                        className="chs-dqp-input"
                        value={regTitle}
                        onChange={(e) => setRegTitle(e.target.value)}
                        placeholder="e.g. State Bus Fleet Accessibility Register"
                      />
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-owner">Dataset Owner / Custodian</label>
                      <input
                        id="chs-dqp-reg-owner"
                        className="chs-dqp-input"
                        value={regOwner}
                        onChange={(e) => setRegOwner(e.target.value)}
                        placeholder="e.g. State Transport Department"
                      />
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-freq">Publication Frequency</label>
                      <select
                        id="chs-dqp-reg-freq"
                        className="chs-dqp-select"
                        value={regFrequency}
                        onChange={(e) => setRegFrequency(e.target.value)}
                      >
                        {PUBLICATION_FREQUENCIES.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-licence">Licence (where known)</label>
                      <select
                        id="chs-dqp-reg-licence"
                        className="chs-dqp-select"
                        value={regLicence}
                        onChange={(e) => setRegLicence(e.target.value)}
                      >
                        {Object.values(RECOGNIZED_LICENCES).map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-url">Official HTTPS Source URL</label>
                      <input
                        id="chs-dqp-reg-url"
                        className="chs-dqp-input"
                        value={regSourceUrl}
                        onChange={(e) => setRegSourceUrl(e.target.value)}
                      />
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-reg-date">Retrieval Date (YYYY-MM-DD)</label>
                      <input
                        id="chs-dqp-reg-date"
                        className="chs-dqp-input"
                        value={regRetrievedAt}
                        onChange={(e) => setRegRetrievedAt(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-reg-schema">
                      Schema Columns (comma-separated: field:type:required:geo:min..max)
                    </label>
                    <input
                      id="chs-dqp-reg-schema"
                      className="chs-dqp-input"
                      value={regSchemaText}
                      onChange={(e) => setRegSchemaText(e.target.value)}
                    />
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-reg-rows">Sample Observation Rows (JSON Array, No PII)</label>
                    <textarea
                      id="chs-dqp-reg-rows"
                      className="chs-dqp-textarea chs-dqp-mono"
                      value={regRowsJson}
                      onChange={(e) => setRegRowsJson(e.target.value)}
                    />
                  </div>
                  {regError && (
                    <div role="alert" data-testid="chs-dqp-reg-error" className="chs-dqp-banner chs-dqp-banner-danger">
                      {regError}
                    </div>
                  )}
                  <button type="submit" className="chs-dqp-btn chs-dqp-btn-primary">
                    Save Read-Only Dataset Provenance
                  </button>
                </form>
              )}

              <div className="chs-dqp-grid-3" style={{ marginTop: '1rem' }}>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-search-q">Search Datasets</label>
                  <input
                    id="chs-dqp-search-q"
                    className="chs-dqp-input"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Title, owner, licence, or URL…"
                  />
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-filter-licence">Filter by Licence</label>
                  <select
                    id="chs-dqp-filter-licence"
                    className="chs-dqp-select"
                    value={licenceFilter}
                    onChange={(e) => setLicenceFilter(e.target.value)}
                  >
                    <option value="all">All Licences</option>
                    {Object.values(RECOGNIZED_LICENCES).map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.id}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-filter-freq">Publication Frequency</label>
                  <select
                    id="chs-dqp-filter-freq"
                    className="chs-dqp-select"
                    value={frequencyFilter}
                    onChange={(e) => setFrequencyFilter(e.target.value)}
                  >
                    <option value="all">All Frequencies</option>
                    {PUBLICATION_FREQUENCIES.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {filteredDatasets.length === 0 ? (
              <div data-testid="chs-dqp-empty-state" className="chs-dqp-card">
                <p>No datasets match the active search and filter criteria.</p>
                <button
                  type="button"
                  data-testid="chs-dqp-reset-filters"
                  className="chs-dqp-btn chs-dqp-btn-primary"
                  onClick={handleResetFilters}
                >
                  <RotateCcw size={15} /> Reset all filters
                </button>
              </div>
            ) : (
              filteredDatasets.map((ds) => {
                const activeVer =
                  ds.versions?.find((v) => v.versionId === ds.currentVersionId) ||
                  ds.versions?.[ds.versions.length - 1];
                const integrity = activeVer ? verifyVersionIntegrity(activeVer) : { valid: false };
                const isSelected = ds.id === selectedDataset.id;
                return (
                  <article
                    key={ds.id}
                    className="chs-dqp-card"
                    style={{
                      borderColor: isSelected ? 'var(--accent-main, #38bdf8)' : undefined,
                    }}
                  >
                    <div className="chs-dqp-toolbar-group" style={{ justifyContent: 'space-between', width: '100%' }}>
                      <h3 style={{ margin: 0 }}>{ds.title}</h3>
                      <div className="chs-dqp-toolbar-group">
                        <span className="chs-dqp-badge chs-dqp-badge-info">
                          Version: {activeVer?.versionLabel || 'v1'}
                        </span>
                        <span
                          className={`chs-dqp-badge ${
                            ds.licence === 'Unknown' ? 'chs-dqp-badge-anomaly' : 'chs-dqp-badge-ok'
                          }`}
                        >
                          Licence: {ds.licence || 'Unknown'}
                        </span>
                        <span
                          className={`chs-dqp-badge ${
                            integrity.valid ? 'chs-dqp-badge-ok' : 'chs-dqp-badge-error'
                          }`}
                        >
                          {integrity.valid ? 'SHA-256 Verified' : 'Checksum Alert'}
                        </span>
                      </div>
                    </div>

                    <p style={{ margin: '0.5rem 0' }}>{ds.description}</p>

                    <div className="chs-dqp-grid-2">
                      <div>
                        <div>
                          <strong>Owner:</strong> {ds.owner}
                        </div>
                        <div>
                          <strong>Publication Frequency:</strong> {ds.publicationFrequency}
                        </div>
                        <div>
                          <strong>Retrieval Date:</strong> {activeVer?.retrievedAt || ds.retrievedAt}
                        </div>
                      </div>
                      <div>
                        <div>
                          <strong>Source URL:</strong>{' '}
                          <a href={ds.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {ds.sourceUrl} <ExternalLink size={13} />
                          </a>
                        </div>
                        <div>
                          <strong>Schema Fields:</strong>{' '}
                          {(ds.schema || []).map((c) => `${c.name} (${c.type})`).join(', ')}
                        </div>
                        <div className="chs-dqp-mono">
                          <strong>SHA-256:</strong> {activeVer?.contentChecksum?.slice(0, 24)}…
                        </div>
                      </div>
                    </div>

                    <div className="chs-dqp-toolbar-group" style={{ marginTop: '0.75rem' }}>
                      <button
                        type="button"
                        className={`chs-dqp-btn ${isSelected ? 'chs-dqp-btn-primary' : ''}`}
                        onClick={() => {
                          handleSelectDataset(ds);
                          setActiveTab('validation');
                        }}
                      >
                        <BarChart3 size={16} />
                        {isSelected ? 'Active · Run Validation Checks' : 'Select & Validate Dataset'}
                      </button>
                      <button
                        type="button"
                        className="chs-dqp-btn"
                        onClick={() => {
                          handleSelectDataset(ds);
                          setActiveTab('lineage');
                        }}
                      >
                        <GitCompare size={16} />
                        Inspect Version Lineage ({ds.versions?.length || 1})
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* TAB 2: REPRODUCIBLE VALIDATION & VISUAL SUMMARIES */}
        {activeTab === 'validation' && validationReport && (
          <section
            id="chs-dqp-panel-validation"
            role="tabpanel"
            aria-labelledby="chs-dqp-tab-validation"
          >
            <div className="chs-dqp-card">
              <div className="chs-dqp-toolbar-group" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ margin: 0 }}>
                    Validation & Visual Summary — {validationReport.datasetProvenance.title}
                  </h2>
                  <p style={{ margin: '0.35rem 0 0', fontSize: '0.88rem' }}>
                    Source: {validationReport.datasetProvenance.sourceUrl} · Version:{' '}
                    {validationReport.datasetProvenance.versionLabel} · Retrieved:{' '}
                    {validationReport.datasetProvenance.retrievedAt} · Licence:{' '}
                    {validationReport.datasetProvenance.licence}
                  </p>
                </div>
                <span className="chs-dqp-badge chs-dqp-badge-info">
                  Derived Score: {qualityScore}/100 (Not Official Endorsement)
                </span>
              </div>

              <div className="chs-dqp-grid-3" style={{ marginTop: '1rem' }}>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-val-dataset">Target Dataset</label>
                  <select
                    id="chs-dqp-val-dataset"
                    className="chs-dqp-select"
                    value={selectedDataset.id}
                    onChange={(e) => {
                      const next = datasets.find((d) => d.id === e.target.value);
                      if (next) handleSelectDataset(next);
                    }}
                  >
                    {datasets.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-val-version">Target Immutable Version</label>
                  <select
                    id="chs-dqp-val-version"
                    className="chs-dqp-select"
                    value={selectedVersionId}
                    onChange={(e) => setSelectedVersionId(e.target.value)}
                  >
                    {(selectedDataset.versions || []).map((v) => (
                      <option key={v.versionId} value={v.versionId}>
                        {v.versionLabel} ({v.retrievedAt})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-val-missing">Max Missingness Ratio (0.00 - 1.00)</label>
                  <input
                    id="chs-dqp-val-missing"
                    type="number"
                    step="0.01"
                    min="0"
                    max="1"
                    className="chs-dqp-input"
                    value={ruleConfig.maxMissingRatio}
                    onChange={(e) =>
                      setRuleConfig((prev) =>
                        normalizeRuleConfig({ ...prev, maxMissingRatio: Number(e.target.value) })
                      )
                    }
                  />
                </div>
              </div>

              <div className="chs-dqp-grid-3">
                <label className="chs-dqp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={ruleConfig.checkDuplicateKeys}
                    onChange={(e) =>
                      setRuleConfig((prev) => ({ ...prev, checkDuplicateKeys: e.target.checked }))
                    }
                  />
                  <span>Check Duplicate Primary Keys</span>
                </label>
                <label className="chs-dqp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={ruleConfig.checkInvalidRanges}
                    onChange={(e) =>
                      setRuleConfig((prev) => ({ ...prev, checkInvalidRanges: e.target.checked }))
                    }
                  />
                  <span>Check Invalid Ranges & LGD Geo Codes</span>
                </label>
                <label className="chs-dqp-checkbox-row">
                  <input
                    type="checkbox"
                    checked={ruleConfig.checkCrossVersionDrift}
                    onChange={(e) =>
                      setRuleConfig((prev) => ({ ...prev, checkCrossVersionDrift: e.target.checked }))
                    }
                  />
                  <span>Check Cross-Version Drift</span>
                </label>
              </div>
            </div>

            {/* Accessible Visual Summary (Chart + Paired Accessible Data Table) */}
            <div className="chs-dqp-card" data-testid="chs-dqp-visual-summary">
              <div className="chs-dqp-toolbar-group" style={{ justifyContent: 'space-between', width: '100%' }}>
                <h3 style={{ margin: 0 }}>Accessible Validation Visual Summary</h3>
                <button
                  type="button"
                  className="chs-dqp-btn"
                  aria-pressed={showChartTable}
                  onClick={() => setShowChartTable((v) => !v)}
                >
                  {showChartTable ? 'Hide Data Table View' : 'Show Screen-Reader Data Table'}
                </button>
              </div>

              <div
                role="img"
                aria-label={`Dataset quality score ${qualityScore} out of 100. Confirmed source errors: ${confirmedCount}. Statistical anomalies: ${anomalyCount}.`}
                style={{ marginTop: '0.85rem' }}
              >
                <div className="chs-dqp-grid-3">
                  <div>
                    <strong>Derived Quality Score: {qualityScore}/100</strong>
                    <div className="chs-dqp-bar-track">
                      <div
                        className="chs-dqp-bar-fill"
                        style={{
                          width: `${qualityScore}%`,
                          background: qualityScore >= 80 ? '#10b981' : qualityScore >= 55 ? '#f59e0b' : '#ef4444',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <strong>Confirmed Source Errors: {confirmedCount}</strong>
                    <div className="chs-dqp-bar-track">
                      <div
                        className="chs-dqp-bar-fill"
                        style={{
                          width: `${Math.min(100, confirmedCount * 25)}%`,
                          background: '#ef4444',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <strong>Statistical Anomalies (Unverified): {anomalyCount}</strong>
                    <div className="chs-dqp-bar-track">
                      <div
                        className="chs-dqp-bar-fill"
                        style={{
                          width: `${Math.min(100, anomalyCount * 25)}%`,
                          background: '#f59e0b',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="chs-dqp-table-wrap" style={{ marginTop: '1rem' }}>
                <table className="chs-dqp-table" aria-label="Rule validation summary breakdown">
                  <thead>
                    <tr>
                      <th>Rule Category</th>
                      <th>Status</th>
                      <th>Issues</th>
                      <th>Rule Threshold & Explanation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validationReport.ruleOutcomes.map((ro) => (
                      <tr key={ro.ruleCategory}>
                        <td>{ro.label}</td>
                        <td>
                          <span
                            className={`chs-dqp-badge ${
                              ro.status === 'pass'
                                ? 'chs-dqp-badge-ok'
                                : ro.status === 'fail'
                                  ? 'chs-dqp-badge-error'
                                  : 'chs-dqp-badge-anomaly'
                            }`}
                          >
                            {ro.status.toUpperCase()}
                          </span>
                        </td>
                        <td>{ro.issueCount}</td>
                        <td>{ro.ruleSummary}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="chs-dqp-toolbar-group" style={{ marginTop: '0.85rem' }}>
                <button type="button" className="chs-dqp-btn" onClick={() => handleDownloadValidation('json')}>
                  <Download size={15} /> Download JSON Report
                </button>
                <button type="button" className="chs-dqp-btn" onClick={() => handleDownloadValidation('md')}>
                  <Download size={15} /> Download Markdown Report
                </button>
                <button type="button" className="chs-dqp-btn" onClick={() => handleDownloadValidation('csv')}>
                  <Download size={15} /> Download CSV Findings
                </button>
              </div>
              <p className="chs-dqp-mono" style={{ marginBottom: 0, marginTop: '0.7rem' }}>
                Reproducibility Token: {validationReport.reproducibilityToken} · Rule Set: {validationReport.ruleSetVersion}
              </p>
            </div>

            {/* Strict Separation: Confirmed Source Errors vs Statistical Anomalies */}
            <div className="chs-dqp-grid-2">
              <div className="chs-dqp-card" data-testid="chs-dqp-confirmed-errors-panel">
                <h3 style={{ marginTop: 0 }}>
                  <ShieldAlert size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Confirmed Source Errors ({validationReport.confirmedErrors.length})
                </h3>
                {validationReport.confirmedErrors.length === 0 ? (
                  <p>No confirmed schema, uniqueness, or domain-range violations detected.</p>
                ) : (
                  validationReport.confirmedErrors.map((f) => (
                    <div key={f.id} style={{ paddingBottom: '0.75rem', borderBottom: '1px solid rgba(148,163,184,0.2)', marginBottom: '0.75rem' }}>
                      <span className="chs-dqp-badge chs-dqp-badge-error">
                        {f.ruleId} · {f.classificationLabel}
                      </span>
                      <div style={{ fontWeight: 700, marginTop: '0.35rem' }}>{f.ruleName}</div>
                      <p style={{ margin: '0.25rem 0' }}>{f.ruleExplanation}</p>
                      <div style={{ fontSize: '0.82rem' }}>
                        <strong>Threshold:</strong> {f.threshold} | <strong>Observed:</strong> {f.observedValue}
                      </div>
                      <div className="chs-dqp-mono">Keys: {f.affectedKeys.join(', ') || 'None'}</div>
                    </div>
                  ))
                )}
              </div>

              <div className="chs-dqp-card" data-testid="chs-dqp-anomalies-panel">
                <h3 style={{ marginTop: 0 }}>
                  <AlertTriangle size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Statistical Anomalies ({validationReport.statisticalAnomalies.length})
                </h3>
                <p style={{ fontSize: '0.84rem' }}>{NON_MODIFICATION_NOTICE.anomalyPolicy}</p>
                {validationReport.statisticalAnomalies.length === 0 ? (
                  <p>No statistical outliers or drift anomalies detected.</p>
                ) : (
                  validationReport.statisticalAnomalies.map((f) => (
                    <div key={f.id} style={{ paddingBottom: '0.75rem', borderBottom: '1px solid rgba(148,163,184,0.2)', marginBottom: '0.75rem' }}>
                      <span className="chs-dqp-badge chs-dqp-badge-anomaly">
                        {f.ruleId} · {f.classificationLabel}
                      </span>
                      <div style={{ fontWeight: 700, marginTop: '0.35rem' }}>{f.ruleName}</div>
                      <p style={{ margin: '0.25rem 0' }}>{f.ruleExplanation}</p>
                      <div style={{ fontSize: '0.82rem' }}>{f.investigationNote}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 3: VERSION LINEAGE & DIFF COMPARISON */}
        {activeTab === 'lineage' && (
          <section
            id="chs-dqp-panel-lineage"
            role="tabpanel"
            aria-labelledby="chs-dqp-tab-lineage"
          >
            <div className="chs-dqp-card">
              <h2 style={{ marginTop: 0 }}>Immutable Version Lineage & Comparison — {selectedDataset.title}</h2>
              <div className="chs-dqp-grid-2">
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-cmp-a">Baseline Version (A)</label>
                  <select
                    id="chs-dqp-cmp-a"
                    className="chs-dqp-select"
                    value={baselineVersionId}
                    onChange={(e) => setBaselineVersionId(e.target.value)}
                  >
                    {(selectedDataset.versions || []).map((v) => (
                      <option key={v.versionId} value={v.versionId}>
                        {v.versionLabel} ({v.publishedAt})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-cmp-b">Target Version (B)</label>
                  <select
                    id="chs-dqp-cmp-b"
                    className="chs-dqp-select"
                    value={selectedVersionId}
                    onChange={(e) => setSelectedVersionId(e.target.value)}
                  >
                    {(selectedDataset.versions || []).map((v) => (
                      <option key={v.versionId} value={v.versionId}>
                        {v.versionLabel} ({v.publishedAt})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {versionComparison && (
                <div data-testid="chs-dqp-version-comparison" style={{ marginTop: '0.75rem' }}>
                  <div className="chs-dqp-grid-3">
                    <div className="chs-dqp-card" style={{ marginBottom: 0 }}>
                      <strong>Row Count Delta</strong>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                        {versionComparison.rowCountDelta >= 0 ? '+' : ''}
                        {versionComparison.rowCountDelta} ({versionComparison.rowCountDeltaPct}%)
                      </div>
                      <small>
                        {versionComparison.baseline.rowCount} → {versionComparison.target.rowCount} rows
                      </small>
                    </div>
                    <div className="chs-dqp-card" style={{ marginBottom: 0 }}>
                      <strong>Missingness Delta</strong>
                      <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>
                        {versionComparison.missingnessDeltaPct >= 0 ? '+' : ''}
                        {versionComparison.missingnessDeltaPct}%
                      </div>
                      <small>
                        {versionComparison.baseline.missingPct}% → {versionComparison.target.missingPct}%
                      </small>
                    </div>
                    <div className="chs-dqp-card" style={{ marginBottom: 0 }}>
                      <strong>Schema & Checksum Diff</strong>
                      <div>
                        Schema Changed: <strong>{versionComparison.schemaDiff.changed ? 'Yes' : 'No'}</strong>
                      </div>
                      <div>
                        Checksum Changed: <strong>{versionComparison.checksumChanged ? 'Yes' : 'No'}</strong>
                      </div>
                    </div>
                  </div>

                  {versionComparison.schemaDiff.changed && (
                    <div className="chs-dqp-banner chs-dqp-banner-warn" style={{ marginTop: '0.85rem' }}>
                      <span>
                        <strong>Schema Changes Detected:</strong> Added:{' '}
                        {versionComparison.schemaDiff.addedColumns.join(', ') || 'none'} · Removed:{' '}
                        {versionComparison.schemaDiff.removedColumns.join(', ') || 'none'}
                      </span>
                    </div>
                  )}

                  <div className="chs-dqp-grid-2" style={{ marginTop: '0.85rem' }}>
                    <div className="chs-dqp-card" style={{ marginBottom: 0 }}>
                      <strong>Baseline ({versionComparison.baseline.versionLabel})</strong>
                      <div>Published: {versionComparison.baseline.publishedAt}</div>
                      <div>Retrieved: {versionComparison.baseline.retrievedAt}</div>
                      <div>Licence: {versionComparison.baseline.licence}</div>
                      <div className="chs-dqp-mono">Content SHA-256: {versionComparison.baseline.contentChecksum}</div>
                    </div>
                    <div className="chs-dqp-card" style={{ marginBottom: 0 }}>
                      <strong>Target ({versionComparison.target.versionLabel})</strong>
                      <div>Published: {versionComparison.target.publishedAt}</div>
                      <div>Retrieved: {versionComparison.target.retrievedAt}</div>
                      <div>Licence: {versionComparison.target.licence}</div>
                      <div className="chs-dqp-mono">Content SHA-256: {versionComparison.target.contentChecksum}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="chs-dqp-card">
              <h3 style={{ marginTop: 0 }}>Immutable Version History</h3>
              <div className="chs-dqp-table-wrap">
                <table className="chs-dqp-table">
                  <thead>
                    <tr>
                      <th>Version</th>
                      <th>Parent</th>
                      <th>Retrieved</th>
                      <th>Rows</th>
                      <th>Content SHA-256</th>
                      <th>Integrity</th>
                      <th>Revision Summary</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedDataset.versions || []).map((ver) => {
                      const intg = verifyVersionIntegrity(ver);
                      return (
                        <tr key={ver.versionId}>
                          <td>{ver.versionLabel}</td>
                          <td className="chs-dqp-mono">{ver.parentVersionId || 'ROOT'}</td>
                          <td>{ver.retrievedAt}</td>
                          <td>{ver.rowCount}</td>
                          <td className="chs-dqp-mono">{ver.contentChecksum.slice(0, 16)}…</td>
                          <td>
                            <span className={`chs-dqp-badge ${intg.valid ? 'chs-dqp-badge-ok' : 'chs-dqp-badge-error'}`}>
                              {intg.valid ? 'Immutable OK' : 'Tamper Alert'}
                            </span>
                          </td>
                          <td>{ver.changeSummary}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="chs-dqp-card">
              <h3 style={{ marginTop: 0 }}>Append New Immutable Version Snapshot</h3>
              <form onSubmit={handleAppendImmutableVersion}>
                <div className="chs-dqp-grid-2">
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-newver-label">New Version Label (must not overwrite existing)</label>
                    <input
                      id="chs-dqp-newver-label"
                      className="chs-dqp-input"
                      value={newVerLabel}
                      onChange={(e) => setNewVerLabel(e.target.value)}
                      placeholder="e.g. v1.3.0"
                    />
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-newver-summary">Change Summary</label>
                    <input
                      id="chs-dqp-newver-summary"
                      className="chs-dqp-input"
                      value={newVerSummary}
                      onChange={(e) => setNewVerSummary(e.target.value)}
                      placeholder="Describe revision notes…"
                    />
                  </div>
                </div>
                <div className="chs-dqp-field">
                  <label htmlFor="chs-dqp-newver-rows">Snapshot Rows JSON (leave blank to clone latest)</label>
                  <textarea
                    id="chs-dqp-newver-rows"
                    className="chs-dqp-textarea chs-dqp-mono"
                    value={newVerRowsJson}
                    onChange={(e) => setNewVerRowsJson(e.target.value)}
                  />
                </div>
                {newVerError && (
                  <div role="alert" data-testid="chs-dqp-newver-error" className="chs-dqp-banner chs-dqp-banner-danger">
                    {newVerError}
                  </div>
                )}
                <button type="submit" className="chs-dqp-btn chs-dqp-btn-primary">
                  Publish Immutable Version Snapshot
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 4: CORRECTION REQUEST PREP, EVIDENCE BUNDLE & GOVERNANCE */}
        {activeTab === 'correction' && (
          <section
            id="chs-dqp-panel-correction"
            role="tabpanel"
            aria-labelledby="chs-dqp-tab-correction"
          >
            <div className="chs-dqp-card">
              <h2 style={{ marginTop: 0 }}>
                Correction-Request Preparation Addressed to Publishing Authority
              </h2>
              <p>
                <strong>Publishing Authority:</strong> {selectedDataset.publishingAuthority || selectedDataset.owner} ·{' '}
                <a href={selectedDataset.authorityPortalUrl || selectedDataset.sourceUrl} target="_blank" rel="noopener noreferrer">
                  Official Portal <ExternalLink size={13} />
                </a>
              </p>

              <form onSubmit={handleSubmitCorrectionPrep}>
                <div className="chs-dqp-grid-3">
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-corr-category">Issue Category</label>
                    <select
                      id="chs-dqp-corr-category"
                      className="chs-dqp-select"
                      value={correctionForm.issueCategory}
                      onChange={(e) => {
                        setCorrectionForm((p) => ({ ...p, issueCategory: e.target.value }));
                        setReviewedByUser(false);
                      }}
                    >
                      {CORRECTION_ISSUE_CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-corr-field">Affected Schema Field</label>
                    <input
                      id="chs-dqp-corr-field"
                      className="chs-dqp-input"
                      value={correctionForm.affectedField}
                      onChange={(e) => {
                        setCorrectionForm((p) => ({ ...p, affectedField: e.target.value }));
                        setReviewedByUser(false);
                      }}
                    />
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-corr-keys">Affected Record Keys (comma-separated)</label>
                    <input
                      id="chs-dqp-corr-keys"
                      className="chs-dqp-input"
                      value={correctionForm.affectedKeysText}
                      onChange={(e) => {
                        setCorrectionForm((p) => ({ ...p, affectedKeysText: e.target.value }));
                        setReviewedByUser(false);
                      }}
                    />
                  </div>
                </div>

                <div className="chs-dqp-grid-2">
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-corr-summary">Observed Issue Summary (No Personal Data)</label>
                    <textarea
                      id="chs-dqp-corr-summary"
                      className="chs-dqp-textarea"
                      value={correctionForm.summary}
                      onChange={(e) => {
                        setCorrectionForm((p) => ({ ...p, summary: e.target.value }));
                        setReviewedByUser(false);
                      }}
                      placeholder="Describe observed missingness, invalid LGD code, range error, or drift…"
                    />
                  </div>
                  <div className="chs-dqp-field">
                    <label htmlFor="chs-dqp-corr-note">Proposed Correction Request for Authority</label>
                    <textarea
                      id="chs-dqp-corr-note"
                      className="chs-dqp-textarea"
                      value={correctionForm.proposedCorrectionNote}
                      onChange={(e) => {
                        setCorrectionForm((p) => ({ ...p, proposedCorrectionNote: e.target.value }));
                        setReviewedByUser(false);
                      }}
                      placeholder="Describe specific field or version remediation requested from publishing custodian…"
                    />
                  </div>
                </div>

                {piiDetectedInCorrection && (
                  <div role="alert" data-testid="chs-dqp-pii-alert" className="chs-dqp-banner chs-dqp-banner-danger">
                    Personal identifiers (Aadhaar, PAN, phone, email, IFSC, or tokens) detected. Remove PII before saving or exporting.
                  </div>
                )}

                <div className="chs-dqp-toolbar-group">
                  <button
                    type="submit"
                    className="chs-dqp-btn chs-dqp-btn-primary"
                    disabled={piiDetectedInCorrection}
                  >
                    <CheckCircle2 size={16} />
                    Log Correction Request Status
                  </button>
                  <button
                    type="button"
                    className="chs-dqp-btn"
                    data-testid="chs-dqp-export-bundle-json"
                    disabled={piiDetectedInCorrection}
                    onClick={() => handleDownloadEvidenceBundle('json')}
                  >
                    <Download size={16} />
                    Export Correction Evidence Bundle (.json)
                  </button>
                  <button
                    type="button"
                    className="chs-dqp-btn"
                    disabled={piiDetectedInCorrection}
                    onClick={() => handleDownloadEvidenceBundle('md')}
                  >
                    <Download size={16} />
                    Export Correction Evidence Bundle (.md)
                  </button>
                </div>
              </form>
            </div>

            {/* Editable Authority Notice & Mandatory Review Gate */}
            <div className="chs-dqp-card">
              <h3 style={{ marginTop: 0 }}>Review Editable Authority Notice & Local Drafts</h3>
              <div className="chs-dqp-field">
                <label htmlFor="chs-dqp-notice-editor">Editable Correction Notice Addressed to Authority</label>
                <textarea
                  id="chs-dqp-notice-editor"
                  className="chs-dqp-textarea chs-dqp-mono"
                  value={effectiveNoticeText}
                  onChange={(e) => {
                    setSummaryEditorText(e.target.value);
                    setReviewedByUser(false);
                  }}
                />
              </div>

              <label className="chs-dqp-checkbox-row">
                <input
                  type="checkbox"
                  data-testid="chs-dqp-review-confirm"
                  checked={reviewedByUser}
                  onChange={(e) => setReviewedByUser(e.target.checked)}
                />
                <span>
                  I have reviewed the provenance citations, SHA-256 checksum, and neutral language above and understand this does not submit directly to the authority.
                </span>
              </label>

              <label className="chs-dqp-checkbox-row">
                <input
                  type="checkbox"
                  data-testid="chs-dqp-storage-consent"
                  checked={consentGranted}
                  onChange={(e) => setConsentGranted(e.target.checked)}
                />
                <span>
                  Consent to save sanitized correction draft locally in this browser (isolated per account).
                </span>
              </label>

              <div className="chs-dqp-toolbar-group">
                <button
                  type="button"
                  data-testid="chs-dqp-copy-notice"
                  className="chs-dqp-btn chs-dqp-btn-primary"
                  disabled={!reviewedByUser || piiDetectedInCorrection}
                  onClick={handleCopySummary}
                >
                  <Copy size={15} /> Copy Reviewed Notice
                </button>
                <button
                  type="button"
                  data-testid="chs-dqp-print-notice"
                  className="chs-dqp-btn"
                  disabled={!reviewedByUser || piiDetectedInCorrection}
                  onClick={() => typeof window !== 'undefined' && window.print?.()}
                >
                  <Printer size={15} /> Print Notice
                </button>
                <button type="button" className="chs-dqp-btn" onClick={handleSaveDraft}>
                  Save Draft Locally
                </button>
                <button type="button" className="chs-dqp-btn" onClick={handleClearDraft}>
                  <Trash2 size={15} /> Clear Draft
                </button>
              </div>

              {statusFeedback && (
                <div role="status" className="chs-dqp-banner chs-dqp-banner-success" style={{ marginTop: '0.8rem' }}>
                  {statusFeedback}
                </div>
              )}
            </div>

            {/* Public Correction-Request Status Tracker */}
            <div className="chs-dqp-card">
              <h3 style={{ marginTop: 0 }}>Correction-Request Status Tracker</h3>
              <div className="chs-dqp-table-wrap">
                <table className="chs-dqp-table">
                  <thead>
                    <tr>
                      <th>Request ID</th>
                      <th>Dataset & Version</th>
                      <th>Publishing Authority</th>
                      <th>Status</th>
                      <th>Summary & Note</th>
                    </tr>
                  </thead>
                  <tbody>
                    {correctionRequests.map((req) => (
                      <tr key={req.id}>
                        <td className="chs-dqp-mono">{req.id}</td>
                        <td>
                          {req.datasetId}
                          <div className="chs-dqp-mono">{req.versionId}</div>
                        </td>
                        <td>{req.publishingAuthority}</td>
                        <td>
                          <span className="chs-dqp-badge chs-dqp-badge-info">{req.status}</span>
                        </td>
                        <td>
                          <div>{req.summary}</div>
                          {req.statusNote && <small>{req.statusNote}</small>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Admin / Reviewer Moderation Panel */}
            {isReviewerOrAdmin && (
              <div className="chs-dqp-card" data-testid="chs-dqp-moderation-panel">
                <h3 style={{ marginTop: 0 }}>
                  <ShieldCheck size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.35rem' }} />
                  Reviewer & Custodian Governance Queue
                </h3>
                <form onSubmit={handleModerate}>
                  <div className="chs-dqp-grid-3">
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-mod-target">Correction Request</label>
                      <select
                        id="chs-dqp-mod-target"
                        className="chs-dqp-select"
                        value={moderationTargetId}
                        onChange={(e) => setModerationTargetId(e.target.value)}
                      >
                        {correctionRequests.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.id} ({c.status})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-mod-decision">Next Status</label>
                      <select
                        id="chs-dqp-mod-decision"
                        className="chs-dqp-select"
                        value={moderationDecision}
                        onChange={(e) => setModerationDecision(e.target.value)}
                      >
                        {Object.values(CORRECTION_REQUEST_STATUSES).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="chs-dqp-field">
                      <label htmlFor="chs-dqp-mod-reason">Neutral Verification Note</label>
                      <input
                        id="chs-dqp-mod-reason"
                        className="chs-dqp-input"
                        value={moderationReason}
                        onChange={(e) => setModerationReason(e.target.value)}
                        placeholder="Verified against authority portal…"
                      />
                    </div>
                  </div>
                  {moderationError && (
                    <div role="alert" className="chs-dqp-banner chs-dqp-banner-danger">
                      {moderationError}
                    </div>
                  )}
                  <button type="submit" className="chs-dqp-btn chs-dqp-btn-primary">
                    Record Governance Transition
                  </button>
                </form>

                {auditEntries.length > 0 && (
                  <div style={{ marginTop: '0.85rem' }}>
                    <strong>Hash-Chained Audit Trail ({auditEntries.length})</strong>
                    {auditEntries.map((a) => (
                      <div key={a.id} className="chs-dqp-mono">
                        {a.id} · {a.action} · {a.fromStatus} → {a.toStatus} · hash:{a.entryHash.slice(0, 14)}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Glossary */}
            <div className="chs-dqp-card">
              <h3 style={{ marginTop: 0 }}>Plain-Language Data Quality Glossary</h3>
              <div className="chs-dqp-grid-2">
                {GLOSSARY_TERMS.map((g) => (
                  <div key={g.term}>
                    <strong>{g.term}</strong>
                    <p style={{ margin: '0.2rem 0 0.75rem' }}>{g.plainDefinition}</p>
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
