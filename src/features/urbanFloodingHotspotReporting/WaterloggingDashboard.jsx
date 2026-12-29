/**
 * Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (#6855).
 *
 * Accessible, responsive, local-first workflow:
 *  - 4-step geospatial waterlogging report wizard with validation, EXIF-aware
 *    optional local evidence, PII screening, and live deduplication preview
 *  - Accessible SVG hotspot grid + equivalent list/table toggle
 *  - Deduplicated ward trend & drainage accountability dashboard
 *  - Multi-state / district jurisdiction comparison & authoritative sources
 *  - Outdated-information reporting with zero-PII enforcement & local receipts
 *
 * Scope: Information and navigation aid only — not a government service, legal
 * determination, emergency dispatch system, or guarantee of eligibility or outcome.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileWarning,
  Info,
  Loader2,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  DATA_STATUS_META,
  DEPTH_RANGES,
  DEPTH_RANGE_BY_ID,
  EVIDENCE_POLICY,
  FRESHNESS_TIER_LABELS,
  OBSTRUCTION_BY_ID,
  OBSTRUCTION_TYPES,
  OUTDATED_ISSUE_TYPES,
  REFERENCE_DATE,
  SCOPE_DISCLAIMER,
  STORAGE_EXPLANATION,
  TIME_WINDOWS,
} from './schemas.js';
import {
  AUTHORITATIVE_SOURCES,
  DATASET_VERSION,
  DEMO_REPORTS,
  JURISDICTIONS,
  OFFICIAL_MAINTENANCE_RECORDS,
} from './dataset.js';
import {
  buildPlainTextSummary,
  buildPublicCsvExport,
  formatBytes,
  stripForbiddenKeys,
  toPublicReportSummary,
  validateEvidenceFile,
} from './privacy.js';
import {
  aggregateWardTrends,
  buildJurisdictionComparison,
  buildOutdatedInfoReport,
  clusterReports,
  createLocalReport,
  evaluateSourceFreshness,
  findDuplicateCandidates,
  validateReportDraft,
} from './engine.js';
import { clearLocalState, loadLocalState, saveLocalState } from './storage.js';
import './dashboard.css';

const TABS = Object.freeze([
  { id: 'report', label: 'Report Waterlogging' },
  { id: 'trends', label: 'Hotspots & Ward Trends' },
  { id: 'jurisdictions', label: 'State & District Rules' },
  { id: 'sources', label: 'Authoritative Sources' },
  { id: 'outdated', label: 'Outdated Info & Privacy' },
]);

const WIZARD_STEPS = Object.freeze([
  { number: 1, title: 'District & Ward' },
  { number: 2, title: 'Date, Depth & Obstruction' },
  { number: 3, title: 'Evidence & Privacy' },
  { number: 4, title: 'Review & Dedupe' },
]);

const EMPTY_DRAFT = Object.freeze({
  jurisdictionId: 'mh-mumbai',
  wardId: 'mh-mumbai-e',
  observedDate: '2026-12-28',
  timeWindow: 'morning',
  depthRangeId: 'shin',
  obstructionId: 'blocked_gully_inlet',
  lat: '',
  lng: '',
  landmarkArea: '',
  notes: '',
});

function statusBadgeClass(tone) {
  if (tone === 'ok') return 'ufhr-badge ufhr-badge--ok';
  if (tone === 'conflict') return 'ufhr-badge ufhr-badge--conflict';
  if (tone === 'warn') return 'ufhr-badge ufhr-badge--warn';
  return 'ufhr-badge ufhr-badge--muted';
}

function StatusBadge({ statusKey, customLabel }) {
  const meta = DATA_STATUS_META[statusKey] || DATA_STATUS_META.partial;
  return (
    <span className={statusBadgeClass(meta.tone)}>
      <span aria-hidden="true">{meta.symbol}</span>
      <span>{customLabel || meta.label}</span>
    </span>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Blob === 'undefined') {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function computeInitialState() {
  const loaded = loadLocalState('guest');
  return {
    localReports: Array.isArray(loaded.data?.localReports) ? loaded.data.localReports : [],
    outdatedReceipts: Array.isArray(loaded.data?.outdatedReceipts) ? loaded.data.outdatedReceipts : [],
    storageMode: loaded.storageMode,
  };
}

export default function WaterloggingDashboard() {
  const initial = useMemo(() => computeInitialState(), []);
  const [localReports, setLocalReports] = useState(initial.localReports);
  const [outdatedReceipts, setOutdatedReceipts] = useState(initial.outdatedReceipts);
  const [storageMode, setStorageMode] = useState(initial.storageMode);

  const [activeTab, setActiveTab] = useState('trends');
  const [viewState, setViewState] = useState('ready'); // ready | loading | error
  const [loadError, setLoadError] = useState('');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [includeDemo, setIncludeDemo] = useState(true);
  const [announcement, setAnnouncement] = useState('');

  // Filters for trends & sources
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [hotspotFilter, setHotspotFilter] = useState('all');
  const [viewMode, setViewMode] = useState('list'); // list | map
  const [selectedWardId, setSelectedWardId] = useState('mh-mumbai-e');
  const [sourceStatusFilter, setSourceStatusFilter] = useState('all');

  // 4-step report wizard
  const [wizardStep, setWizardStep] = useState(1);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [evidenceItems, setEvidenceItems] = useState([]);
  const [evidenceError, setEvidenceError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitSuccess, setSubmitSuccess] = useState(null);

  // Outdated info form
  const [outdatedForm, setOutdatedForm] = useState({
    targetId: AUTHORITATIVE_SOURCES[0].id,
    issueType: 'stale_url',
    summary: '',
    suggestedUrl: '',
  });
  const [outdatedError, setOutdatedError] = useState('');
  const [outdatedSuccess, setOutdatedSuccess] = useState(null);

  const tabRefs = useRef([]);
  const stepHeadingRef = useRef(null);

  const announce = useCallback((msg) => {
    setAnnouncement(msg);
  }, []);

  const persistLocal = useCallback((nextReports, nextReceipts) => {
    const res = saveLocalState({ localReports: nextReports, outdatedReceipts: nextReceipts }, 'guest');
    setStorageMode(res.storageMode);
  }, []);

  const evaluatedSources = useMemo(
    () => AUTHORITATIVE_SOURCES.map((src) => evaluateSourceFreshness(src, REFERENCE_DATE)),
    []
  );

  const allReports = useMemo(
    () => (includeDemo ? [...DEMO_REPORTS, ...localReports] : [...localReports]),
    [includeDemo, localReports]
  );

  const clusterResult = useMemo(() => clusterReports(allReports), [allReports]);

  const { trends: wardTrends, totalWithheldSensitive } = useMemo(
    () =>
      aggregateWardTrends(
        allReports,
        JURISDICTIONS,
        OFFICIAL_MAINTENANCE_RECORDS,
        AUTHORITATIVE_SOURCES,
        REFERENCE_DATE
      ),
    [allReports]
  );

  const jurisdictionComparison = useMemo(
    () => buildJurisdictionComparison(JURISDICTIONS, wardTrends, REFERENCE_DATE),
    [wardTrends]
  );

  const filteredTrends = useMemo(() => {
    return wardTrends.filter((t) => {
      if (jurisdictionFilter !== 'all' && t.jurisdictionId !== jurisdictionFilter) return false;
      if (hotspotFilter === 'with_reports' && t.deduplicatedIncidents === 0) return false;
      if (hotspotFilter === 'recurring' && t.hotspotTier !== 'recurring_hotspot') return false;
      if (hotspotFilter === 'gaps' && !t.hasOfficialGap && !t.hasOfficialConflict) return false;
      return true;
    });
  }, [wardTrends, jurisdictionFilter, hotspotFilter]);

  const filteredSources = useMemo(() => {
    return evaluatedSources.filter((src) => {
      if (sourceStatusFilter === 'all') return true;
      if (sourceStatusFilter === 'stale') return src.isStale;
      return src.effectiveStatus === sourceStatusFilter;
    });
  }, [evaluatedSources, sourceStatusFilter]);

  const selectedJurisdiction = useMemo(
    () => JURISDICTIONS.find((j) => j.id === draft.jurisdictionId) || JURISDICTIONS[0],
    [draft.jurisdictionId]
  );

  const draftValidation = useMemo(
    () => validateReportDraft(draft, JURISDICTIONS, REFERENCE_DATE),
    [draft]
  );

  const previewCandidate = useMemo(() => {
    if (!draftValidation.valid) return null;
    return createLocalReport(draft, draftValidation, evidenceItems, `${REFERENCE_DATE}T00:00:00.000Z`);
  }, [draft, draftValidation, evidenceItems]);

  const duplicatePreview = useMemo(() => {
    if (!previewCandidate || previewCandidate.withheldFromPublic) return [];
    return findDuplicateCandidates(previewCandidate, allReports);
  }, [previewCandidate, allReports]);

  const officialIssueCount = useMemo(
    () => evaluatedSources.filter((s) => s.isStale || s.effectiveStatus === 'conflicting' || s.effectiveStatus === 'missing').length,
    [evaluatedSources]
  );

  const mapProjection = useMemo(() => {
    const items = filteredTrends.filter((t) => t.center);
    if (items.length === 0) return [];
    const lats = items.map((t) => t.center.lat);
    const lngs = items.map((t) => t.center.lng);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(maxLat - minLat, 0.25);
    const spanLng = Math.max(maxLng - minLng, 0.25);

    return items.map((item) => {
      const x = 60 + ((item.center.lng - minLng) / spanLng) * 520;
      const y = 260 - ((item.center.lat - minLat) / spanLat) * 200;
      return { ...item, x: Math.round(x), y: Math.round(y) };
    });
  }, [filteredTrends]);

  const handleTabKeyDown = (event, idx) => {
    let nextIdx = null;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TABS.length - 1;
    if (nextIdx !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const handleDraftField = (name, value) => {
    setDraft((prev) => {
      if (name === 'jurisdictionId') {
        const nextJ = JURISDICTIONS.find((j) => j.id === value);
        return {
          ...prev,
          jurisdictionId: value,
          wardId: nextJ?.wards?.[0]?.id || '',
          lat: '',
          lng: '',
        };
      }
      return { ...prev, [name]: value };
    });
    setFieldErrors((prev) => ({ ...prev, [name]: '', coordinates: '' }));
    setSubmitSuccess(null);
  };

  const validateStep = (step) => {
    const errors = {};
    if (step === 1) {
      if (draftValidation.fieldErrors.jurisdictionId) errors.jurisdictionId = draftValidation.fieldErrors.jurisdictionId;
      if (draftValidation.fieldErrors.wardId) errors.wardId = draftValidation.fieldErrors.wardId;
      if (draftValidation.fieldErrors.coordinates) errors.coordinates = draftValidation.fieldErrors.coordinates;
      if (draftValidation.fieldErrors.lat) errors.lat = draftValidation.fieldErrors.lat;
      if (draftValidation.fieldErrors.lng) errors.lng = draftValidation.fieldErrors.lng;
    } else if (step === 2) {
      if (draftValidation.fieldErrors.observedDate) errors.observedDate = draftValidation.fieldErrors.observedDate;
      if (draftValidation.fieldErrors.depthRangeId) errors.depthRangeId = draftValidation.fieldErrors.depthRangeId;
      if (draftValidation.fieldErrors.obstructionId) errors.obstructionId = draftValidation.fieldErrors.obstructionId;
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const goToStep = (targetStep) => {
    if (targetStep > wizardStep && !validateStep(wizardStep)) {
      announce('Fix validation errors before continuing to the next step.');
      return;
    }
    setWizardStep(targetStep);
    setTimeout(() => stepHeadingRef.current?.focus(), 0);
  };

  const handleEvidenceChange = async (event) => {
    setEvidenceError('');
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const added = [];
    for (const file of files) {
      const result = await validateEvidenceFile(file, evidenceItems.length + added.length);
      if (!result.ok) {
        setEvidenceError(result.error);
        announce(`Evidence rejected: ${result.error}`);
        break;
      }
      added.push(result.item);
    }

    if (added.length > 0) {
      setEvidenceItems((prev) => [...prev, ...added]);
      announce(`Added ${added.length} local evidence metadata item(s). Nothing was uploaded.`);
    }
    event.target.value = '';
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    if (!draftValidation.valid) {
      setFieldErrors(draftValidation.fieldErrors);
      announce('Cannot save report: fix the highlighted validation errors.');
      return;
    }
    const created = createLocalReport(draft, draftValidation, evidenceItems);
    const nextReports = [created, ...localReports];
    setLocalReports(nextReports);
    persistLocal(nextReports, outdatedReceipts);
    setSubmitSuccess(created);
    setEvidenceItems([]);
    setFieldErrors({});
    setDraft((prev) => ({ ...EMPTY_DRAFT, jurisdictionId: prev.jurisdictionId, wardId: prev.wardId }));
    setWizardStep(1);
    announce(
      created.withheldFromPublic
        ? 'Draft saved privately and withheld from public aggregation because sensitive data was detected.'
        : 'Waterlogging observation saved locally on this device.'
    );
  };

  const handleOutdatedSubmit = (event) => {
    event.preventDefault();
    setOutdatedError('');
    setOutdatedSuccess(null);
    const result = buildOutdatedInfoReport(outdatedForm);
    if (!result.ok) {
      setOutdatedError(result.error);
      announce(`Outdated info report blocked: ${result.error}`);
      return;
    }
    const nextReceipts = [result.receipt, ...outdatedReceipts];
    setOutdatedReceipts(nextReceipts);
    persistLocal(localReports, nextReceipts);
    setOutdatedSuccess(result.receipt);
    setOutdatedForm((prev) => ({ ...prev, summary: '', suggestedUrl: '' }));
    announce(`Outdated-information report saved locally with receipt ${result.receipt.receiptId}.`);
  };

  const handleSimulateLoading = () => {
    setLoadError('');
    setViewState('loading');
    announce('Refreshing dataset.');
    setTimeout(() => {
      setViewState('ready');
      announce('Dashboard data refreshed.');
    }, 350);
  };

  const handleSimulateError = () => {
    setViewState('error');
    setLoadError('Simulated data load interruption. Your local drafts remain intact in this browser.');
    announce('Error loading dashboard snapshot. Use Retry to recover.');
  };

  const handleRetryLoad = () => {
    setLoadError('');
    setViewState('ready');
    announce('Dashboard snapshot restored.');
  };

  const handleClearLocal = () => {
    clearLocalState('guest');
    setLocalReports([]);
    setOutdatedReceipts([]);
    setSubmitSuccess(null);
    setOutdatedSuccess(null);
    setEvidenceItems([]);
    announce('All locally saved reports and receipts were cleared from this browser.');
  };

  const handleExportCsv = () => {
    const publicItems = allReports.map(toPublicReportSummary).filter(Boolean);
    const csv = buildPublicCsvExport(publicItems, clusterResult.clusterIdByReportId);
    triggerDownload('urban-flooding-public-summary.csv', csv, 'text/csv;charset=utf-8');
    announce('Downloaded privacy-screened CSV summary.');
  };

  const handleExportJson = () => {
    const payload = stripForbiddenKeys({
      datasetVersion: DATASET_VERSION,
      exportedAt: new Date().toISOString(),
      status: 'LOCAL_DRAFT_NOT_SUBMITTED_TO_GOVERNMENT',
      scopeDisclaimer: SCOPE_DISCLAIMER,
      deduplicationSummary: {
        rawReportCount: clusterResult.rawReportCount,
        deduplicatedIncidents: clusterResult.deduplicatedCount,
        duplicatesMerged: clusterResult.duplicateCount,
        withheldSensitiveCount: clusterResult.withheldCount,
      },
      publicReports: allReports.map(toPublicReportSummary).filter(Boolean),
      wardTrends: wardTrends.map((t) => ({
        state: t.state,
        district: t.district,
        wardLabel: t.wardLabel,
        deduplicatedIncidents: t.deduplicatedIncidents,
        rawReportCount: t.rawReportCount,
        duplicateCount: t.duplicateCount,
        hotspotTier: t.hotspotTier,
        officialStatus: t.officialStatusLabel,
        hasOfficialConflict: t.hasOfficialConflict,
        hasOfficialGap: t.hasOfficialGap,
      })),
    });
    triggerDownload('urban-flooding-public-summary.json', JSON.stringify(payload, null, 2), 'application/json');
    announce('Downloaded privacy-screened JSON summary.');
  };

  const handleCopySummary = async () => {
    const text = buildPlainTextSummary(wardTrends, evaluatedSources, SCOPE_DISCLAIMER);
    try {
      await navigator.clipboard.writeText(text);
      announce('Copied plain-text summary to clipboard.');
    } catch {
      triggerDownload('urban-flooding-summary.txt', text, 'text/plain;charset=utf-8');
      announce('Clipboard unavailable; downloaded plain-text summary instead.');
    }
  };

  const selectedWardTrend = useMemo(
    () => wardTrends.find((t) => t.wardId === selectedWardId) || filteredTrends[0] || null,
    [wardTrends, filteredTrends, selectedWardId]
  );

  return (
    <main className="ufhr-page" id="ufhr-main">
      <Link to="/learn" className="ufhr-back-link">
        ← Back to Learn civic tools
      </Link>

      <header className="ufhr-hero">
        <p className="ufhr-eyebrow">
          Issue #6855 · Dataset v{DATASET_VERSION} · Reference date {REFERENCE_DATE}
        </p>
        <h1>Urban Flooding Hotspot Reporting &amp; Drainage Accountability Dashboard</h1>
        <p className="ufhr-lead">
          Create privacy-safe, coarse geospatial waterlogging observations, deduplicate overlapping
          reports automatically, review ward trends alongside published drainage maintenance
          disclosures, and inspect authoritative multi-state source freshness.
        </p>

        <div className="ufhr-scope-banner" role="note" aria-label="Scope and emergency disclaimer">
          <strong>Scope &amp; Safety Notice:</strong> {SCOPE_DISCLAIMER}
        </div>

        <div className="ufhr-toolbar">
          <button
            type="button"
            className="ufhr-btn ufhr-btn--primary"
            onClick={() => setActiveTab('report')}
          >
            + Report Waterlogging
          </button>
          <button type="button" className="ufhr-btn" onClick={handleSimulateLoading}>
            <RefreshCw size={16} aria-hidden="true" />
            Refresh snapshot
          </button>
          <button
            type="button"
            className={`ufhr-btn ${lowBandwidth ? 'ufhr-btn--pressed' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            Low-bandwidth mode: {lowBandwidth ? 'On' : 'Off'}
          </button>
          <button type="button" className="ufhr-btn" onClick={handleExportCsv}>
            <Download size={16} aria-hidden="true" />
            Export CSV
          </button>
          <button type="button" className="ufhr-btn" onClick={handleExportJson}>
            <Download size={16} aria-hidden="true" />
            Export JSON
          </button>
          <button type="button" className="ufhr-btn" onClick={handleCopySummary}>
            <ClipboardCopy size={16} aria-hidden="true" />
            Copy summary
          </button>
          <button type="button" className="ufhr-btn" onClick={handleSimulateError}>
            Test error state
          </button>
          <button type="button" className="ufhr-btn ufhr-btn--danger" onClick={handleClearLocal}>
            <Trash2 size={16} aria-hidden="true" />
            Clear local data
          </button>
        </div>
      </header>

      <div className="ufhr-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      {/* KPI Summary */}
      <section aria-label="Dashboard summary metrics" className="ufhr-kpi-grid">
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">Unique incidents (deduplicated)</span>
          <strong className="ufhr-kpi-value">{clusterResult.deduplicatedCount}</strong>
        </div>
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">Raw public reports</span>
          <strong className="ufhr-kpi-value">{clusterResult.rawReportCount}</strong>
        </div>
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">Duplicates merged</span>
          <strong className="ufhr-kpi-value">{clusterResult.duplicateCount}</strong>
        </div>
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">Withheld sensitive drafts</span>
          <strong className="ufhr-kpi-value">{totalWithheldSensitive}</strong>
        </div>
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">States / districts covered</span>
          <strong className="ufhr-kpi-value">{JURISDICTIONS.length}</strong>
        </div>
        <div className="ufhr-kpi">
          <span className="ufhr-kpi-label">Stale / conflicting / missing sources</span>
          <strong className="ufhr-kpi-value">{officialIssueCount}</strong>
        </div>
      </section>

      {/* Loading / Error states */}
      {viewState === 'loading' && (
        <div className="ufhr-panel" role="status" aria-live="polite">
          <p>
            <Loader2 size={18} aria-hidden="true" /> Loading local dashboard snapshot and recomputing
            deduplicated ward clusters...
          </p>
        </div>
      )}

      {viewState === 'error' && (
        <div className="ufhr-alert ufhr-alert--error" role="alert">
          <p>
            <AlertTriangle size={18} aria-hidden="true" /> <strong>Load error:</strong> {loadError}
          </p>
          <div className="ufhr-actions-row">
            <button type="button" className="ufhr-btn ufhr-btn--primary" onClick={handleRetryLoad}>
              Retry load
            </button>
          </div>
        </div>
      )}

      {viewState === 'ready' && (
        <>
          {/* Accessible Tabs */}
          <div className="ufhr-tablist" role="tablist" aria-label="Dashboard sections">
            {TABS.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="ufhr-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ================= TAB 1: REPORT WIZARD ================= */}
          {activeTab === 'report' && (
            <section
              id="panel-report"
              role="tabpanel"
              aria-labelledby="tab-report"
              className="ufhr-panel"
            >
              <h2>Create Geospatial Waterlogging Report (Local Draft)</h2>
              <p className="ufhr-muted">
                No name, phone number, email, account, or exact house address is requested. Storage
                mode: <strong>{storageMode}</strong> (nothing leaves this browser).
              </p>

              <ol className="ufhr-steps" aria-label="Report submission steps">
                {WIZARD_STEPS.map((s) => (
                  <li
                    key={s.number}
                    className={`ufhr-step ${
                      wizardStep === s.number
                        ? 'ufhr-step--active'
                        : wizardStep > s.number
                        ? 'ufhr-step--done'
                        : ''
                    }`}
                    aria-current={wizardStep === s.number ? 'step' : undefined}
                  >
                    Step {s.number}: {s.title}
                  </li>
                ))}
              </ol>

              {submitSuccess && (
                <div className="ufhr-alert ufhr-alert--ok" role="status">
                  <CheckCircle2 size={16} aria-hidden="true" />{' '}
                  {submitSuccess.withheldFromPublic ? (
                    <>
                      Draft saved <strong>privately</strong> (ID: {submitSuccess.id}) and{' '}
                      <strong>withheld from public aggregation/exports</strong> because sensitive
                      personal information was detected and redacted.
                    </>
                  ) : (
                    <>
                      Report saved locally (ID: {submitSuccess.id}). Deduplicated trends and
                      hotspots have been updated.
                    </>
                  )}
                </div>
              )}

              {Object.keys(fieldErrors).some((k) => fieldErrors[k]) && (
                <div className="ufhr-alert ufhr-alert--error" role="alert">
                  <strong>Please fix these errors:</strong>
                  <ul>
                    {Object.entries(fieldErrors)
                      .filter(([, msg]) => Boolean(msg))
                      .map(([key, msg]) => (
                        <li key={key}>{msg}</li>
                      ))}
                  </ul>
                </div>
              )}

              <form onSubmit={handleSubmitReport} noValidate>
                {wizardStep === 1 && (
                  <div>
                    <h3 ref={stepHeadingRef} tabIndex={-1}>
                      Step 1 — State, District, Ward &amp; Coarse Location
                    </h3>
                    <div className="ufhr-form-grid">
                      <div className="ufhr-field">
                        <label htmlFor="ufhr-jurisdiction">State &amp; District *</label>
                        <select
                          id="ufhr-jurisdiction"
                          value={draft.jurisdictionId}
                          onChange={(e) => handleDraftField('jurisdictionId', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.jurisdictionId)}
                        >
                          {JURISDICTIONS.map((j) => (
                            <option key={j.id} value={j.id}>
                              {j.state} — {j.district}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.jurisdictionId && (
                          <p className="ufhr-error-text">{fieldErrors.jurisdictionId}</p>
                        )}
                      </div>

                      <div className="ufhr-field">
                        <label htmlFor="ufhr-ward">Ward / Zone *</label>
                        <select
                          id="ufhr-ward"
                          value={draft.wardId}
                          onChange={(e) => handleDraftField('wardId', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.wardId)}
                        >
                          {selectedJurisdiction.wards.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                        {fieldErrors.wardId && <p className="ufhr-error-text">{fieldErrors.wardId}</p>}
                      </div>
                    </div>

                    {/* Point-of-use authority & source provenance */}
                    <div className="ufhr-card" aria-label="Selected jurisdiction authoritative details">
                      <div className="ufhr-card-head">
                        <strong>{selectedJurisdiction.primaryAuthority}</strong>
                        <StatusBadge statusKey={selectedJurisdiction.dataStatus} />
                      </div>
                      <p className="ufhr-muted">{selectedJurisdiction.agencySplitSummary}</p>
                      <p className="ufhr-muted">
                        <strong>Official portal:</strong>{' '}
                        {safeHttpUrl(selectedJurisdiction.grievanceUrl) ? (
                          <a
                            href={safeHttpUrl(selectedJurisdiction.grievanceUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ufhr-ext-link"
                          >
                            {selectedJurisdiction.grievanceChannel}{' '}
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                        ) : (
                          'Not available'
                        )}{' '}
                        · Version {selectedJurisdiction.version} · Last verified{' '}
                        {selectedJurisdiction.lastVerifiedDate}
                      </p>
                      <p className="ufhr-muted">
                        <strong>Limitations:</strong> {selectedJurisdiction.limitations}
                      </p>
                    </div>

                    <div className="ufhr-form-grid" style={{ marginTop: '0.9rem' }}>
                      <div className="ufhr-field">
                        <label htmlFor="ufhr-lat">Coarse latitude (optional)</label>
                        <input
                          id="ufhr-lat"
                          type="number"
                          step="0.001"
                          placeholder="e.g. 18.972"
                          value={draft.lat}
                          onChange={(e) => handleDraftField('lat', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.lat || fieldErrors.coordinates)}
                          aria-describedby={fieldErrors.coordinates ? 'ufhr-coord-help ufhr-coord-error' : 'ufhr-coord-help'}
                        />
                        {fieldErrors.lat && <p className="ufhr-error-text">{fieldErrors.lat}</p>}
                      </div>
                      <div className="ufhr-field">
                        <label htmlFor="ufhr-lng">Coarse longitude (optional)</label>
                        <input
                          id="ufhr-lng"
                          type="number"
                          step="0.001"
                          placeholder="e.g. 72.835"
                          value={draft.lng}
                          onChange={(e) => handleDraftField('lng', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.lng || fieldErrors.coordinates)}
                          aria-describedby={fieldErrors.coordinates ? 'ufhr-coord-help ufhr-coord-error' : 'ufhr-coord-help'}
                        />
                        {fieldErrors.lng && <p className="ufhr-error-text">{fieldErrors.lng}</p>}
                      </div>
                    </div>
                    <p id="ufhr-coord-help" className="ufhr-muted">
                      Leave blank to use the selected ward centroid. Entered coordinates are rounded
                      to 3 decimals (~110 m grid cell) so exact homes are never pinpointed.
                    </p>
                    {fieldErrors.coordinates && (
                      <p id="ufhr-coord-error" className="ufhr-error-text">
                        {fieldErrors.coordinates}
                      </p>
                    )}

                    <div className="ufhr-field" style={{ marginTop: '0.7rem' }}>
                      <label htmlFor="ufhr-landmark">
                        Public landmark / corridor description (optional, no house numbers)
                      </label>
                      <input
                        id="ufhr-landmark"
                        type="text"
                        maxLength={140}
                        placeholder="e.g. Public bus bay near market junction"
                        value={draft.landmarkArea}
                        onChange={(e) => handleDraftField('landmarkArea', e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div>
                    <h3 ref={stepHeadingRef} tabIndex={-1}>
                      Step 2 — Observation Date, Depth Range &amp; Obstruction
                    </h3>
                    <div className="ufhr-form-grid">
                      <div className="ufhr-field">
                        <label htmlFor="ufhr-date">Observation date *</label>
                        <input
                          id="ufhr-date"
                          type="date"
                          max={REFERENCE_DATE}
                          value={draft.observedDate}
                          onChange={(e) => handleDraftField('observedDate', e.target.value)}
                          aria-invalid={Boolean(fieldErrors.observedDate)}
                        />
                        {fieldErrors.observedDate && (
                          <p className="ufhr-error-text">{fieldErrors.observedDate}</p>
                        )}
                      </div>

                      <div className="ufhr-field">
                        <label htmlFor="ufhr-window">Approximate time window</label>
                        <select
                          id="ufhr-window"
                          value={draft.timeWindow}
                          onChange={(e) => handleDraftField('timeWindow', e.target.value)}
                        >
                          {TIME_WINDOWS.map((tw) => (
                            <option key={tw.id} value={tw.id}>
                              {tw.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <fieldset className="ufhr-field">
                      <legend>Estimated water depth range * (observe safely from dry ground)</legend>
                      <div className="ufhr-grid">
                        {DEPTH_RANGES.map((dr) => (
                          <label key={dr.id} className="ufhr-card" style={{ cursor: 'pointer' }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                              <input
                                type="radio"
                                name="depthRangeId"
                                value={dr.id}
                                checked={draft.depthRangeId === dr.id}
                                onChange={(e) => handleDraftField('depthRangeId', e.target.value)}
                              />
                              <strong>
                                [{dr.symbol}] {dr.label}
                              </strong>
                            </span>
                            <span className="ufhr-muted">{dr.guidance}</span>
                          </label>
                        ))}
                      </div>
                      {fieldErrors.depthRangeId && (
                        <p className="ufhr-error-text">{fieldErrors.depthRangeId}</p>
                      )}
                    </fieldset>

                    <div className="ufhr-field">
                      <label htmlFor="ufhr-obstruction">Visible drainage obstruction *</label>
                      <select
                        id="ufhr-obstruction"
                        value={draft.obstructionId}
                        onChange={(e) => handleDraftField('obstructionId', e.target.value)}
                        aria-invalid={Boolean(fieldErrors.obstructionId)}
                      >
                        {OBSTRUCTION_TYPES.map((obs) => (
                          <option key={obs.id} value={obs.id}>
                            {obs.label}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.obstructionId && (
                        <p className="ufhr-error-text">{fieldErrors.obstructionId}</p>
                      )}
                    </div>

                    <div className="ufhr-field">
                      <label htmlFor="ufhr-notes">
                        Plain observation notes (optional, avoid names/phones/addresses)
                      </label>
                      <textarea
                        id="ufhr-notes"
                        rows={3}
                        maxLength={600}
                        placeholder="Describe standing water duration, runoff behaviour, or blocked drain condition..."
                        value={draft.notes}
                        onChange={(e) => handleDraftField('notes', e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {wizardStep === 3 && (
                  <div>
                    <h3 ref={stepHeadingRef} tabIndex={-1}>
                      Step 3 — Optional Evidence &amp; Identity Protection
                    </h3>
                    <div className="ufhr-alert" role="note">
                      <ShieldAlert size={16} aria-hidden="true" />{' '}
                      <strong>Privacy &amp; metadata limitation:</strong>{' '}
                      {EVIDENCE_POLICY.exifWarning}
                    </div>

                    <div className="ufhr-field">
                      <label htmlFor="ufhr-evidence">
                        Optional photo or PDF evidence (max {EVIDENCE_POLICY.maxFiles} files, 5 MB
                        each — validated locally only)
                      </label>
                      <input
                        id="ufhr-evidence"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf"
                        multiple
                        onChange={handleEvidenceChange}
                      />
                      {evidenceError && (
                        <p className="ufhr-error-text" role="alert">
                          <FileWarning size={14} aria-hidden="true" /> {evidenceError}
                        </p>
                      )}
                    </div>

                    {evidenceItems.length > 0 ? (
                      <ul className="ufhr-grid" style={{ listStyle: 'none', padding: 0 }}>
                        {evidenceItems.map((item) => (
                          <li key={item.id} className="ufhr-card">
                            <strong>
                              <Upload size={14} aria-hidden="true" /> {item.mimeType} (
                              {formatBytes(item.sizeBytes)})
                            </strong>
                            <span className="ufhr-muted">
                              {item.metadataStripped
                                ? `EXIF/GPS stripped (${item.dimensionsLabel})`
                                : 'No raw bytes stored locally; metadata only'}
                            </span>
                            <span className="ufhr-muted">{item.limitationNote}</span>
                            <button
                              type="button"
                              className="ufhr-btn"
                              onClick={() =>
                                setEvidenceItems((prev) => prev.filter((x) => x.id !== item.id))
                              }
                            >
                              Remove evidence
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="ufhr-muted">
                        No evidence attached (optional). You can still submit the observation.
                      </p>
                    )}

                    <div className="ufhr-card" style={{ marginTop: '1rem' }}>
                      <strong>How your data is minimized &amp; stored</strong>
                      <p className="ufhr-muted">{STORAGE_EXPLANATION.whereStored}</p>
                      <p className="ufhr-muted">
                        <strong>Never stored:</strong> {STORAGE_EXPLANATION.whatIsNeverStored}
                      </p>
                    </div>
                  </div>
                )}

                {wizardStep === 4 && (
                  <div>
                    <h3 ref={stepHeadingRef} tabIndex={-1}>
                      Step 4 — Review, Privacy Screen &amp; Deduplication Preview
                    </h3>

                    {draftValidation.hasSensitiveData && (
                      <div className="ufhr-alert ufhr-alert--error" role="alert">
                        <strong>Sensitive data detected:</strong>{' '}
                        {draftValidation.privacyFindings.map((f) => f.label).join(', ')}. If you
                        save now, sensitive tokens are redacted automatically and this submission
                        will be <strong>withheld from public aggregation and exports</strong>.
                      </div>
                    )}

                    <dl className="ufhr-dl">
                      <div>
                        <dt>Jurisdiction</dt>
                        <dd>
                          {selectedJurisdiction.state} · {selectedJurisdiction.district}
                        </dd>
                      </div>
                      <div>
                        <dt>Ward / Zone</dt>
                        <dd>{draftValidation.ward?.label || 'Unselected'}</dd>
                      </div>
                      <div>
                        <dt>Observation Date</dt>
                        <dd>{draft.observedDate}</dd>
                      </div>
                      <div>
                        <dt>Depth Range</dt>
                        <dd>{DEPTH_RANGE_BY_ID[draft.depthRangeId]?.label}</dd>
                      </div>
                      <div>
                        <dt>Obstruction</dt>
                        <dd>{OBSTRUCTION_BY_ID[draft.obstructionId]?.label}</dd>
                      </div>
                      <div>
                        <dt>Coarse Coordinates</dt>
                        <dd>
                          {previewCandidate?.coordinates
                            ? `${previewCandidate.coordinates.lat.toFixed(3)}, ${previewCandidate.coordinates.lng.toFixed(3)}`
                            : 'Ward centroid'}
                        </dd>
                      </div>
                      <div>
                        <dt>Evidence Metadata</dt>
                        <dd>{evidenceItems.length} item(s) (local only)</dd>
                      </div>
                      <div>
                        <dt>Privacy Status</dt>
                        <dd>
                          {draftValidation.hasSensitiveData
                            ? 'Withheld sensitive draft'
                            : 'Public-eligible (anonymous)'}
                        </dd>
                      </div>
                    </dl>

                    {!draftValidation.hasSensitiveData && (
                      <div className="ufhr-card" style={{ marginTop: '0.85rem' }}>
                        <strong>Geospatial Deduplication Check</strong>
                        {duplicatePreview.length === 0 ? (
                          <p className="ufhr-muted">
                            No existing reports match within 250 m / 2 days. Saving will create a
                            new incident cluster.
                          </p>
                        ) : (
                          <ul>
                            {duplicatePreview.map((match) => (
                              <li key={match.report.id}>
                                <strong>
                                  {match.classification === 'duplicate'
                                    ? 'Likely duplicate (will merge into cluster)'
                                    : 'Possible nearby report (kept separate)'}
                                </strong>{' '}
                                — score {match.score}/100 with {match.report.id} (
                                {match.reasons.join('; ')})
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="ufhr-actions-row">
                  {wizardStep > 1 && (
                    <button
                      type="button"
                      className="ufhr-btn"
                      onClick={() => goToStep(wizardStep - 1)}
                    >
                      ← Back
                    </button>
                  )}
                  {wizardStep < 4 ? (
                    <button
                      type="button"
                      className="ufhr-btn ufhr-btn--primary"
                      onClick={() => goToStep(wizardStep + 1)}
                    >
                      Next step →
                    </button>
                  ) : (
                    <button type="submit" className="ufhr-btn ufhr-btn--primary">
                      Save Local Report Draft
                    </button>
                  )}
                </div>
              </form>
            </section>
          )}

          {/* ================= TAB 2: HOTSPOTS & WARD TRENDS ================= */}
          {activeTab === 'trends' && (
            <section
              id="panel-trends"
              role="tabpanel"
              aria-labelledby="tab-trends"
              className="ufhr-panel"
            >
              <h2>Hotspots, Deduplicated Ward Trends &amp; Drainage Accountability</h2>
              <p className="ufhr-muted">
                Counts merge duplicate observations within 250 m / 2 days in the same ward so
                repeated submissions do not inflate severity. Sensitive drafts ({totalWithheldSensitive})
                are excluded from public views.
              </p>

              <div className="ufhr-form-grid">
                <div className="ufhr-field">
                  <label htmlFor="ufhr-filter-jurisdiction">Filter by state &amp; district</label>
                  <select
                    id="ufhr-filter-jurisdiction"
                    value={jurisdictionFilter}
                    onChange={(e) => setJurisdictionFilter(e.target.value)}
                  >
                    <option value="all">All states &amp; districts</option>
                    {JURISDICTIONS.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.state} — {j.district}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ufhr-field">
                  <label htmlFor="ufhr-filter-hotspot">Filter by hotspot / data status</label>
                  <select
                    id="ufhr-filter-hotspot"
                    value={hotspotFilter}
                    onChange={(e) => setHotspotFilter(e.target.value)}
                  >
                    <option value="all">All wards</option>
                    <option value="with_reports">Wards with public reports</option>
                    <option value="recurring">Recurring hotspots only</option>
                    <option value="gaps">Official gaps or conflicts</option>
                  </select>
                </div>
              </div>

              <div className="ufhr-toolbar" style={{ marginBottom: '0.9rem' }}>
                <button
                  type="button"
                  className={`ufhr-btn ${viewMode === 'list' ? 'ufhr-btn--pressed' : ''}`}
                  aria-pressed={viewMode === 'list'}
                  onClick={() => setViewMode('list')}
                >
                  List / Table View
                </button>
                {!lowBandwidth && (
                  <button
                    type="button"
                    className={`ufhr-btn ${viewMode === 'map' ? 'ufhr-btn--pressed' : ''}`}
                    aria-pressed={viewMode === 'map'}
                    onClick={() => setViewMode('map')}
                  >
                    <MapPin size={16} aria-hidden="true" />
                    Coarse Coordinate Grid
                  </button>
                )}
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', minHeight: 44 }}>
                  <input
                    type="checkbox"
                    checked={includeDemo}
                    onChange={(e) => setIncludeDemo(e.target.checked)}
                  />
                  <span>Include illustrative demo records</span>
                </label>
              </div>

              {filteredTrends.length === 0 ? (
                <div className="ufhr-empty">
                  <p>
                    <strong>No wards match these filters.</strong>
                  </p>
                  <button
                    type="button"
                    className="ufhr-btn"
                    onClick={() => {
                      setJurisdictionFilter('all');
                      setHotspotFilter('all');
                    }}
                  >
                    Reset filters
                  </button>
                </div>
              ) : viewMode === 'map' && !lowBandwidth ? (
                <div className="ufhr-grid">
                  <div className="ufhr-map-wrap">
                    <p className="ufhr-muted" style={{ marginTop: 0 }}>
                      Coarse ward centroids only (~110 m+ abstraction, not a street map). Select a
                      marker via mouse or keyboard to inspect ward accountability.
                    </p>
                    <svg
                      viewBox="0 0 640 310"
                      className="ufhr-map-svg"
                      role="img"
                      aria-label="Schematic coarse coordinate grid of tracked wards across India"
                    >
                      <rect x="10" y="10" width="620" height="290" rx="12" fill="rgba(15,23,42,0.75)" stroke="rgba(148,163,184,0.35)" />
                      {[80, 160, 240].map((gy) => (
                        <line key={gy} x1="25" y1={gy} x2="615" y2={gy} stroke="rgba(148,163,184,0.18)" strokeDasharray="4 4" />
                      ))}
                      {mapProjection.map((pt) => {
                        const isSelected = selectedWardTrend?.wardId === pt.wardId;
                        const symbol =
                          pt.hotspotTier === 'recurring_hotspot'
                            ? '!'
                            : pt.deduplicatedIncidents > 0
                            ? String(pt.deduplicatedIncidents)
                            : '0';
                        const fill =
                          pt.hasOfficialConflict
                            ? '#e11d48'
                            : pt.hotspotTier === 'recurring_hotspot'
                            ? '#d97706'
                            : pt.deduplicatedIncidents > 0
                            ? '#0284c7'
                            : '#475569';
                        return (
                          <g
                            key={pt.wardId}
                            role="button"
                            tabIndex={0}
                            aria-label={`${pt.state} ${pt.district} ${pt.wardLabel}: ${pt.deduplicatedIncidents} unique incidents, ${pt.officialStatusLabel}`}
                            onClick={() => setSelectedWardId(pt.wardId)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedWardId(pt.wardId);
                              }
                            }}
                            style={{ cursor: 'pointer' }}
                          >
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={isSelected ? 19 : 14}
                              fill={fill}
                              stroke={isSelected ? '#ffffff' : 'rgba(255,255,255,0.65)'}
                              strokeWidth={isSelected ? 3 : 1.5}
                            />
                            <text
                              x={pt.x}
                              y={pt.y + 4}
                              textAnchor="middle"
                              fill="#ffffff"
                              fontSize="11"
                              fontWeight="700"
                            >
                              {symbol}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <p className="ufhr-muted" style={{ marginBottom: 0 }}>
                      Legend (symbol + colour): <strong>!</strong> Recurring hotspot ·{' '}
                      <strong>N</strong> Unique incident count · <strong>0</strong> No public reports
                    </p>
                  </div>

                  {selectedWardTrend && (
                    <article className="ufhr-card" aria-live="polite">
                      <div className="ufhr-card-head">
                        <h3>{selectedWardTrend.wardLabel}</h3>
                        <StatusBadge
                          statusKey={selectedWardTrend.officialMaintenance?.effectiveStatus || 'missing'}
                        />
                      </div>
                      <p className="ufhr-muted">
                        {selectedWardTrend.state} · {selectedWardTrend.district}
                      </p>
                      <p>
                        <strong>{selectedWardTrend.deduplicatedIncidents}</strong> unique incident(s)
                        ({selectedWardTrend.rawReportCount} raw, {selectedWardTrend.duplicateCount}{' '}
                        merged)
                      </p>
                      <p>
                        <strong>Top obstruction:</strong> {selectedWardTrend.topObstructionLabel}
                      </p>
                      <p>
                        <strong>Max depth:</strong> {selectedWardTrend.maxDepthLabel}
                      </p>
                      {selectedWardTrend.officialMaintenance?.conflictDetails && (
                        <div className="ufhr-conflict-box">
                          <strong>Conflicting official claims:</strong>
                          <p>{selectedWardTrend.officialMaintenance.conflictDetails.claimA}</p>
                          <p>{selectedWardTrend.officialMaintenance.conflictDetails.claimB}</p>
                        </div>
                      )}
                      {selectedWardTrend.officialSource?.safeUrl && (
                        <a
                          href={selectedWardTrend.officialSource.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ufhr-ext-link"
                        >
                          Official source: {selectedWardTrend.officialSource.authority}{' '}
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </article>
                  )}
                </div>
              ) : (
                <div className="ufhr-grid">
                  {filteredTrends.map((trend) => (
                    <article key={trend.wardId} className="ufhr-card">
                      <div className="ufhr-card-head">
                        <div>
                          <h3 style={{ margin: 0 }}>{trend.wardLabel}</h3>
                          <span className="ufhr-muted">
                            {trend.state} · {trend.district}
                          </span>
                        </div>
                        <StatusBadge
                          statusKey={trend.officialMaintenance?.effectiveStatus || 'missing'}
                        />
                      </div>

                      <dl className="ufhr-dl">
                        <div>
                          <dt>Unique incidents</dt>
                          <dd>
                            {trend.deduplicatedIncidents} ({trend.rawReportCount} raw ·{' '}
                            {trend.duplicateCount} merged)
                          </dd>
                        </div>
                        <div>
                          <dt>Hotspot status</dt>
                          <dd>{trend.hotspotLabel}</dd>
                        </div>
                        <div>
                          <dt>Max depth</dt>
                          <dd>{trend.maxDepthLabel}</dd>
                        </div>
                        <div>
                          <dt>Top obstruction</dt>
                          <dd>{trend.topObstructionLabel}</dd>
                        </div>
                      </dl>

                      {trend.withheldSensitiveCount > 0 && (
                        <p className="ufhr-muted">
                          <Info size={14} aria-hidden="true" /> {trend.withheldSensitiveCount}{' '}
                          sensitive draft(s) withheld from public display.
                        </p>
                      )}

                      {trend.officialMaintenance && (
                        <div className="ufhr-muted">
                          <strong>Official disclosure (v{trend.officialMaintenance.version}):</strong>{' '}
                          {trend.officialMaintenance.claimedStatus} · Last verified:{' '}
                          {trend.officialMaintenance.lastVerifiedDate}
                          {trend.officialMaintenance.isStale && (
                            <> — <strong>STALE (exceeds {trend.officialMaintenance.maxAgeDays}-day tier limit)</strong></>
                          )}
                        </div>
                      )}

                      {trend.officialMaintenance?.missingFields?.length > 0 && (
                        <p className="ufhr-muted">
                          <strong>Incomplete fields:</strong>{' '}
                          {trend.officialMaintenance.missingFields.join(', ')}
                        </p>
                      )}

                      {trend.officialMaintenance?.conflictDetails && (
                        <div className="ufhr-conflict-box">
                          <strong>Conflicting official data — both claims shown:</strong>
                          <ul>
                            <li>{trend.officialMaintenance.conflictDetails.claimA}</li>
                            <li>{trend.officialMaintenance.conflictDetails.claimB}</li>
                          </ul>
                          <p style={{ margin: 0 }}>
                            {trend.officialMaintenance.conflictDetails.resolutionNote}
                          </p>
                        </div>
                      )}

                      {trend.officialSource?.safeUrl && (
                        <a
                          href={trend.officialSource.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ufhr-ext-link"
                        >
                          {trend.officialSource.authority} (v{trend.officialSource.version}){' '}
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                    </article>
                  ))}
                </div>
              )}

              {!includeDemo && localReports.length === 0 && (
                <div className="ufhr-empty" style={{ marginTop: '1rem' }}>
                  <p>
                    <strong>No local waterlogging reports saved yet.</strong> Toggle demo records on
                    or create a new report.
                  </p>
                  <button
                    type="button"
                    className="ufhr-btn ufhr-btn--primary"
                    onClick={() => setActiveTab('report')}
                  >
                    Create first report
                  </button>
                </div>
              )}

              {clusterResult.clusters.length > 0 && (
                <div style={{ marginTop: '1.25rem' }}>
                  <h3>Deduplicated Incident Clusters</h3>
                  <div className="ufhr-table-wrap">
                    <table className="ufhr-table">
                      <thead>
                        <tr>
                          <th>Cluster ID</th>
                          <th>Location</th>
                          <th>Date(s)</th>
                          <th>Reports merged</th>
                          <th>Why merged / status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {clusterResult.clusters.map((c) => (
                          <tr key={c.clusterId}>
                            <td>{c.clusterId}</td>
                            <td>
                              {c.stateId} / {c.districtId} — {c.wardLabel}
                            </td>
                            <td>
                              {c.earliestDate === c.latestDate
                                ? c.earliestDate
                                : `${c.earliestDate} → ${c.latestDate}`}
                            </td>
                            <td>{c.memberCount}</td>
                            <td>
                              {c.mergeReasons.length > 0
                                ? c.mergeReasons.join('; ')
                                : 'Single unique incident'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ================= TAB 3: JURISDICTIONS ================= */}
          {activeTab === 'jurisdictions' && (
            <section
              id="panel-jurisdictions"
              role="tabpanel"
              aria-labelledby="tab-jurisdictions"
              className="ufhr-panel"
            >
              <h2>State &amp; District Governance Differences</h2>
              <p className="ufhr-muted">
                Drainage accountability differs sharply across Indian states and districts depending
                on municipal statutes, road-owning agencies, sewer board separation, and local
                disclosure availability.
              </p>

              <div className="ufhr-table-wrap">
                <table className="ufhr-table">
                  <thead>
                    <tr>
                      <th>State / District</th>
                      <th>Primary Authority &amp; Split</th>
                      <th>Drainage Context</th>
                      <th>Source Freshness &amp; Version</th>
                      <th>Unique / Raw</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jurisdictionComparison.map((j) => (
                      <tr key={j.id}>
                        <td>
                          <strong>
                            {j.state}
                          </strong>
                          <br />
                          <span className="ufhr-muted">{j.district}</span>
                        </td>
                        <td>
                          <strong>{j.primaryAuthority}</strong>
                          <p className="ufhr-muted">{j.agencySplitSummary}</p>
                        </td>
                        <td>{j.drainageContext}</td>
                        <td>
                          <StatusBadge statusKey={j.freshness.effectiveStatus} />
                          <p className="ufhr-muted">
                            v{j.version} · Verified {j.lastVerifiedDate}
                            <br />
                            {safeHttpUrl(j.grievanceUrl) && (
                              <a
                                href={safeHttpUrl(j.grievanceUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ufhr-ext-link"
                              >
                                Official portal <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                          </p>
                          <p className="ufhr-muted">{j.limitations}</p>
                        </td>
                        <td>
                          {j.deduplicatedIncidents} / {j.rawReportCount}
                          {j.conflictCount > 0 && (
                            <>
                              <br />
                              <span className="ufhr-muted">{j.conflictCount} conflict(s)</span>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* ================= TAB 4: AUTHORITATIVE SOURCES ================= */}
          {activeTab === 'sources' && (
            <section
              id="panel-sources"
              role="tabpanel"
              aria-labelledby="tab-sources"
              className="ufhr-panel"
            >
              <h2>Authoritative Sources, Freshness &amp; Limitations</h2>
              <p className="ufhr-muted">
                Sources exceeding their tier freshness limit are downgraded automatically to{' '}
                <strong>Unverified (stale downgrade)</strong> and must be re-checked on the linked
                official domain.
              </p>

              <div className="ufhr-field" style={{ maxWidth: 320 }}>
                <label htmlFor="ufhr-source-filter">Filter source status</label>
                <select
                  id="ufhr-source-filter"
                  value={sourceStatusFilter}
                  onChange={(e) => setSourceStatusFilter(e.target.value)}
                >
                  <option value="all">All sources ({evaluatedSources.length})</option>
                  <option value="verified">Verified &amp; current</option>
                  <option value="partial">Partial / incomplete</option>
                  <option value="conflicting">Conflicting</option>
                  <option value="stale">Stale (past freshness limit)</option>
                  <option value="missing">Missing</option>
                </select>
              </div>

              {filteredSources.length === 0 ? (
                <div className="ufhr-empty">
                  <p>No sources match the selected filter.</p>
                </div>
              ) : (
                <div className="ufhr-grid">
                  {filteredSources.map((src) => (
                    <article key={src.id} className="ufhr-card">
                      <div className="ufhr-card-head">
                        <strong>{src.authority}</strong>
                        <StatusBadge statusKey={src.effectiveStatus} />
                      </div>
                      <h3 style={{ margin: 0 }}>{src.title}</h3>
                      <p className="ufhr-muted">
                        <strong>Jurisdiction:</strong> {src.jurisdiction}
                      </p>
                      <p className="ufhr-muted">
                        <strong>Version:</strong> {src.version} · <strong>Last verified:</strong>{' '}
                        {src.lastVerifiedDate} ({src.ageDays ?? '?'}d ago)
                      </p>
                      <p className="ufhr-muted">
                        <strong>Tier:</strong> {FRESHNESS_TIER_LABELS[src.freshnessTier]}
                      </p>
                      {src.safeUrl && (
                        <a
                          href={src.safeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ufhr-ext-link"
                        >
                          {src.safeUrl} <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      )}
                      {src.missingFields?.length > 0 && (
                        <p className="ufhr-muted">
                          <strong>Missing fields:</strong> {src.missingFields.join(', ')}
                        </p>
                      )}
                      {src.conflictNote && (
                        <div className="ufhr-conflict-box">{src.conflictNote}</div>
                      )}
                      <p className="ufhr-muted">
                        <strong>Limitations:</strong> {src.limitations}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ================= TAB 5: OUTDATED INFO & PRIVACY ================= */}
          {activeTab === 'outdated' && (
            <section
              id="panel-outdated"
              role="tabpanel"
              aria-labelledby="tab-outdated"
              className="ufhr-panel"
            >
              <h2>Report Outdated Information &amp; Data-Storage Disclosure</h2>

              <div className="ufhr-card" style={{ marginBottom: '1.1rem' }}>
                <h3 style={{ marginTop: 0 }}>Storage, Data Minimization &amp; Retention</h3>
                <ul>
                  <li>
                    <strong>Where stored:</strong> {STORAGE_EXPLANATION.whereStored}
                  </li>
                  <li>
                    <strong>What leaves your device:</strong> {STORAGE_EXPLANATION.whatIsSent}
                  </li>
                  <li>
                    <strong>What is stored locally:</strong> {STORAGE_EXPLANATION.whatIsStored}
                  </li>
                  <li>
                    <strong>Never stored:</strong> {STORAGE_EXPLANATION.whatIsNeverStored}
                  </li>
                  <li>
                    <strong>Retention:</strong> {STORAGE_EXPLANATION.retentionPolicy}
                  </li>
                </ul>
              </div>

              <h3>Flag Stale, Broken, Incomplete, or Conflicting Official Data</h3>
              <p className="ufhr-muted">
                Zero-PII rule: do not include phone numbers, emails, Aadhaar/PAN, or exact home
                addresses. Receipts are stored locally in this browser for handoff to a maintainer
                PR/issue.
              </p>

              {outdatedError && (
                <div className="ufhr-alert ufhr-alert--error" role="alert">
                  {outdatedError}
                </div>
              )}

              {outdatedSuccess && (
                <div className="ufhr-alert ufhr-alert--ok" role="status">
                  Saved local correction receipt <strong>{outdatedSuccess.receiptId}</strong> for{' '}
                  {outdatedSuccess.targetId}.
                </div>
              )}

              <form onSubmit={handleOutdatedSubmit} noValidate>
                <div className="ufhr-form-grid">
                  <div className="ufhr-field">
                    <label htmlFor="ufhr-out-target">Source / ward record</label>
                    <select
                      id="ufhr-out-target"
                      value={outdatedForm.targetId}
                      onChange={(e) =>
                        setOutdatedForm((p) => ({ ...p, targetId: e.target.value }))
                      }
                    >
                      {AUTHORITATIVE_SOURCES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.id} — {s.authority}
                        </option>
                      ))}
                      {OFFICIAL_MAINTENANCE_RECORDS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.id} — {m.authority}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ufhr-field">
                    <label htmlFor="ufhr-out-type">Issue type</label>
                    <select
                      id="ufhr-out-type"
                      value={outdatedForm.issueType}
                      onChange={(e) =>
                        setOutdatedForm((p) => ({ ...p, issueType: e.target.value }))
                      }
                    >
                      {OUTDATED_ISSUE_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="ufhr-field">
                  <label htmlFor="ufhr-out-url">Official HTTPS replacement URL (optional)</label>
                  <input
                    id="ufhr-out-url"
                    type="url"
                    placeholder="https://example.gov.in/"
                    value={outdatedForm.suggestedUrl}
                    onChange={(e) =>
                      setOutdatedForm((p) => ({ ...p, suggestedUrl: e.target.value }))
                    }
                  />
                </div>

                <div className="ufhr-field">
                  <label htmlFor="ufhr-out-summary">What is outdated or conflicting? *</label>
                  <textarea
                    id="ufhr-out-summary"
                    rows={3}
                    maxLength={500}
                    placeholder="Describe the updated schedule, notice version, or broken portal link..."
                    value={outdatedForm.summary}
                    onChange={(e) =>
                      setOutdatedForm((p) => ({ ...p, summary: e.target.value }))
                    }
                  />
                </div>

                <button type="submit" className="ufhr-btn ufhr-btn--primary">
                  Save Correction Receipt Locally
                </button>
              </form>

              {outdatedReceipts.length > 0 && (
                <div style={{ marginTop: '1.1rem' }}>
                  <h3>Local Correction Receipts</h3>
                  <ul>
                    {outdatedReceipts.map((r) => (
                      <li key={r.receiptId}>
                        <strong>{r.receiptId}</strong> ({r.targetId}, {r.issueType}): {r.summary}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
