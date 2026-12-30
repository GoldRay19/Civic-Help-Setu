/**
 * Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard (#6895)
 *
 * Route: /learn/urban-flooding-hotspot-drainage-dashboard
 * Scope: Information and navigation aid only. NOT a government service, legal
 * determination, emergency dispatch system, or guarantee of eligibility or outcome.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Compass,
  FileText,
  Info,
  Layers,
  Loader2,
  Lock,
  RefreshCw,
  Scale,
  ShieldCheck,
  WifiOff,
  XCircle,
} from 'lucide-react';
import {
  todayIsoDate,
  validateCorrectionReport,
  validateHotspotDraft,
} from './schema.js';
import {
  ILLUSTRATIVE_HOTSPOTS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildPublicHotspotProjection,
  detectSensitiveData,
  evaluateExportGate,
  sanitizeCorrectionForQueue,
  validateEvidenceMetadata,
} from './privacy.js';
import {
  buildExportSummaryText,
  buildSafeSourceAuditCsv,
  computeAccountabilitySummary,
  enrichSourceWithFreshness,
  filterHotspots,
  filterOfficialSources,
  resolveGuidedRoute,
} from './engine.js';
import {
  loadLocalWorkspaceState,
  saveLocalWorkspaceState,
} from './storage.js';
import {
  AccountabilityDashboardPanel,
  GuidedWorkflowPanel,
  LocalDraftAndExportPanel,
  ProcessAndEscalationPanel,
  SourcesAndCorrectionsPanel,
} from './DashboardPanels.jsx';
import './workspace.css';

const TABS = Object.freeze([
  { id: 'workflow', label: 'Guided Workflow', icon: Compass },
  { id: 'dashboard', label: 'Hotspot Dashboard', icon: Layers },
  { id: 'report', label: 'Local Draft & Export', icon: FileText },
  { id: 'process', label: 'Process & Escalation', icon: Scale },
  { id: 'sources', label: 'Sources & Corrections', icon: ShieldCheck },
]);

const DEFAULT_ANSWERS = Object.freeze({
  immediateDanger: 'no',
  jurisdictionId: 'mh_mumbai_bmc',
  issueCategory: 'choked_stormwater_drain',
  corridorType: 'local_street',
  priorTicketStatus: 'none',
});

const DEFAULT_HOTSPOT_FILTERS = Object.freeze({
  query: '',
  authorityLevel: 'all',
  state: 'all',
  dataQuality: 'all',
});

const DEFAULT_SOURCE_FILTERS = Object.freeze({
  query: '',
  authorityLevel: 'all',
  statusFilter: 'all',
});

function createBlankDraft(referenceDate) {
  return {
    title: '',
    jurisdictionId: 'mh_mumbai_bmc',
    issueCategory: 'choked_stormwater_drain',
    wardArea: '',
    landmark: '',
    severity: 'moderate',
    waterDepthBand: 'shin',
    recurrence: 'seasonal',
    observedDate: referenceDate,
    observationSummary: '',
    privateNotes: '',
  };
}

function createBlankCorrection() {
  return {
    targetRecordId: 'SRC-ULB-BBMP-16',
    issueType: 'outdated_rule',
    suggestedOfficialUrl: '',
    summary: '',
  };
}

export default function UrbanFloodingHotspotDashboard({
  scopeId = 'guest',
  referenceDate,
  initialLoadState = 'ready',
  initialOffline,
}) {
  const effectiveDate = referenceDate || todayIsoDate();
  const [activeTab, setActiveTab] = useState('workflow');
  const [loadState, setLoadState] = useState(initialLoadState);
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [simulatedOffline, setSimulatedOffline] = useState(false);
  const [browserOffline, setBrowserOffline] = useState(() => {
    if (typeof initialOffline === 'boolean') return initialOffline;
    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return !navigator.onLine;
    }
    return false;
  });
  const [announcement, setAnnouncement] = useState('');

  const initialStorage = useMemo(() => loadLocalWorkspaceState(scopeId), [scopeId]);
  const [localState, setLocalState] = useState(initialStorage.state);
  const [storageWarning, setStorageWarning] = useState(initialStorage.error);

  const [answers, setAnswers] = useState({ ...DEFAULT_ANSWERS });
  const [hotspotFilters, setHotspotFilters] = useState({ ...DEFAULT_HOTSPOT_FILTERS });
  const [sourceFilters, setSourceFilters] = useState({ ...DEFAULT_SOURCE_FILTERS });

  const [draftForm, setDraftForm] = useState(() => createBlankDraft(effectiveDate));
  const [draftErrors, setDraftErrors] = useState({});
  const [evidenceResult, setEvidenceResult] = useState(null);

  const [exportAcknowledged, setExportAcknowledged] = useState(false);
  const [exportFeedback, setExportFeedback] = useState('');

  const [correctionForm, setCorrectionForm] = useState(createBlankCorrection);
  const [correctionErrors, setCorrectionErrors] = useState({});

  const tabRefs = useRef([]);
  const isOffline = browserOffline || simulatedOffline;

  useEffect(() => {
    if (typeof window === 'undefined' || typeof initialOffline === 'boolean') {
      return undefined;
    }
    const handleOnline = () => {
      setBrowserOffline(false);
      setAnnouncement('Connection restored. External official links can be checked directly.');
    };
    const handleOffline = () => {
      setBrowserOffline(true);
      setAnnouncement('Browser is offline. Showing cached local reference data only.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [initialOffline]);

  const persistLocalState = (nextState) => {
    setLocalState(nextState);
    const result = saveLocalWorkspaceState(scopeId, nextState);
    if (!result.ok) {
      setStorageWarning(result.error);
    } else if (storageWarning && !initialStorage.error) {
      setStorageWarning(null);
    }
  };

  const enrichedSources = useMemo(
    () => OFFICIAL_SOURCES.map((src) => enrichSourceWithFreshness(src, effectiveDate)),
    [effectiveDate],
  );

  const routeResult = useMemo(
    () => resolveGuidedRoute(answers, OFFICIAL_SOURCES, effectiveDate),
    [answers, effectiveDate],
  );

  const filteredHotspots = useMemo(
    () =>
      filterHotspots({
        hotspots: ILLUSTRATIVE_HOTSPOTS,
        sources: OFFICIAL_SOURCES,
        ...hotspotFilters,
        referenceDate: effectiveDate,
      }),
    [hotspotFilters, effectiveDate],
  );

  const hotspotStates = useMemo(
    () => Array.from(new Set(ILLUSTRATIVE_HOTSPOTS.map((item) => item.state))),
    [],
  );

  const filteredSources = useMemo(
    () =>
      filterOfficialSources({
        sources: OFFICIAL_SOURCES,
        ...sourceFilters,
        referenceDate: effectiveDate,
      }),
    [sourceFilters, effectiveDate],
  );

  const summary = useMemo(
    () =>
      computeAccountabilitySummary({
        sources: OFFICIAL_SOURCES,
        hotspots: ILLUSTRATIVE_HOTSPOTS,
        localDrafts: localState.localDrafts,
        corrections: localState.corrections,
        referenceDate: effectiveDate,
      }),
    [localState.localDrafts, localState.corrections, effectiveDate],
  );

  const publicProjections = useMemo(
    () => localState.localDrafts.map((draft) => buildPublicHotspotProjection(draft)),
    [localState.localDrafts],
  );

  const draftSensitiveScan = useMemo(() => {
    const joined = [
      draftForm.title,
      draftForm.wardArea,
      draftForm.landmark,
      draftForm.observationSummary,
    ].join('\n');
    return detectSensitiveData(joined);
  }, [draftForm.title, draftForm.wardArea, draftForm.landmark, draftForm.observationSummary]);

  const latestProjection = publicProjections.length
    ? publicProjections[publicProjections.length - 1]
    : null;

  const exportText = useMemo(
    () =>
      buildExportSummaryText({
        routeResult,
        checkedChecklistIds: localState.checkedChecklistIds,
        draftProjection: latestProjection,
        referenceDate: effectiveDate,
      }),
    [routeResult, localState.checkedChecklistIds, latestProjection, effectiveDate],
  );

  const exportGate = useMemo(
    () => evaluateExportGate({ text: exportText, acknowledged: exportAcknowledged }),
    [exportText, exportAcknowledged],
  );

  const handleTabKeyDown = (event, index) => {
    const last = TABS.length - 1;
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') nextIndex = index === 0 ? last : index - 1;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = last;

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      setAnnouncement(`Switched to ${nextTab.label} tab.`);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleRetryLoad = () => {
    setLoadState('loading');
    setAnnouncement('Reloading reference catalog...');
    window.setTimeout(() => {
      setLoadState('ready');
      setAnnouncement('Reference catalog loaded.');
    }, 120);
  };

  const handleChangeAnswer = (field, value) => {
    setAnswers((prev) => ({ ...prev, [field]: value }));
    if (field === 'immediateDanger' && value === 'yes') {
      setAnnouncement('Immediate safety alert shown. Civic Help Setu is not emergency dispatch.');
    }
  };

  const handleToggleChecklist = (itemId) => {
    const exists = localState.checkedChecklistIds.includes(itemId);
    const nextIds = exists
      ? localState.checkedChecklistIds.filter((id) => id !== itemId)
      : [...localState.checkedChecklistIds, itemId];
    persistLocalState({ ...localState, checkedChecklistIds: nextIds });
    setAnnouncement(exists ? 'Checklist item unchecked.' : 'Checklist item marked ready.');
  };

  const handleDraftFieldChange = (field, value) => {
    setDraftForm((prev) => ({ ...prev, [field]: value }));
    if (draftErrors[field]) {
      setDraftErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSaveDraft = (event) => {
    event.preventDefault();
    const validation = validateHotspotDraft(draftForm, effectiveDate);
    if (!validation.valid) {
      setDraftErrors(validation.fieldErrors);
      setAnnouncement(`Draft has ${validation.errors.length} validation error(s).`);
      return;
    }
    const newDraft = {
      ...draftForm,
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    persistLocalState({
      ...localState,
      localDrafts: [...localState.localDrafts, newDraft],
    });
    setDraftErrors({});
    setDraftForm(createBlankDraft(effectiveDate));
    setAnnouncement(
      'Local hotspot draft saved in your browser. It is not submitted or published publicly.',
    );
  };

  const handleDeleteDraft = (draftId) => {
    persistLocalState({
      ...localState,
      localDrafts: localState.localDrafts.filter((d) => d.id !== draftId),
    });
    setAnnouncement('Local draft removed.');
  };

  const handleCheckEvidenceFile = (file) => {
    if (!file) {
      setEvidenceResult(null);
      return;
    }
    const result = validateEvidenceMetadata({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    setEvidenceResult(result);
    setAnnouncement(
      result.valid
        ? 'Attachment metadata passed safety check. File was not uploaded.'
        : 'Attachment metadata failed safety check.',
    );
  };

  const triggerTextDownload = (content, fileName, mimeType) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyExport = async () => {
    if (!exportGate.allowed) return;
    try {
      await navigator.clipboard.writeText(exportText);
      setExportFeedback('Redacted summary copied locally.');
      setAnnouncement('Redacted summary copied locally.');
    } catch {
      setExportFeedback('Clipboard unavailable — select and copy text from the preview box.');
    }
  };

  const handleDownloadExport = () => {
    if (!exportGate.allowed) return;
    triggerTextDownload(
      exportText,
      `flooding-hotspot-summary-${effectiveDate}.txt`,
      'text/plain;charset=utf-8',
    );
    setExportFeedback('Downloaded redacted .txt summary.');
    setAnnouncement('Downloaded redacted summary file.');
  };

  const handlePrintExport = () => {
    if (!exportGate.allowed) return;
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleDownloadSourceCsv = () => {
    const csv = buildSafeSourceAuditCsv(OFFICIAL_SOURCES, effectiveDate);
    triggerTextDownload(
      csv,
      `drainage-official-sources-audit-${effectiveDate}.csv`,
      'text/csv;charset=utf-8',
    );
    setAnnouncement('Exported source provenance audit CSV.');
  };

  const handleFlagSource = (sourceId) => {
    setCorrectionForm((prev) => ({ ...prev, targetRecordId: sourceId }));
    setCorrectionErrors({});
    setActiveTab('sources');
    setAnnouncement(`Pre-selected ${sourceId} in the local correction report form.`);
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    const validation = validateCorrectionReport(correctionForm);
    if (!validation.valid) {
      setCorrectionErrors(validation.fieldErrors);
      setAnnouncement('Correction report has validation errors.');
      return;
    }
    const sanitized = sanitizeCorrectionForQueue({
      ...correctionForm,
      id: `corr-${Date.now()}`,
      createdAt: new Date().toISOString(),
    });
    persistLocalState({
      ...localState,
      corrections: [...localState.corrections, sanitized],
    });
    setCorrectionErrors({});
    setCorrectionForm(createBlankCorrection());
    setAnnouncement(
      'Correction report queued locally. Official records were not modified.',
    );
  };

  const handleDeleteCorrection = (id) => {
    persistLocalState({
      ...localState,
      corrections: localState.corrections.filter((c) => c.id !== id),
    });
    setAnnouncement('Queued correction removed.');
  };

  return (
    <div className="ufhd-shell">
      <a className="ufhd-skip-link" href="#ufhd-main-panel">
        Skip to dashboard content
      </a>

      <div className="ufhd-sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <header className="ufhd-hero">
        <div className="ufhd-hero-top">
          <p className="ufhd-eyebrow">
            Civic Help Setu · Jurisdiction-Aware Information &amp; Navigation Aid (#6895)
          </p>
          <div className="ufhd-utility-bar">
            <button
              type="button"
              className="ufhd-btn"
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? 'Standard view' : 'Low-bandwidth mode'}
            </button>
            <button
              type="button"
              className="ufhd-btn"
              aria-pressed={simulatedOffline}
              onClick={() => {
                setSimulatedOffline((prev) => {
                  const next = !prev;
                  setAnnouncement(
                    next
                      ? 'Offline preview enabled. Using cached local reference data.'
                      : 'Offline preview turned off.',
                  );
                  return next;
                });
              }}
            >
              <WifiOff size={14} aria-hidden="true" />
              {simulatedOffline ? 'Exit offline preview' : 'Preview offline mode'}
            </button>
            <button type="button" className="ufhd-btn" onClick={handleRetryLoad}>
              <RefreshCw size={14} aria-hidden="true" />
              Reload data
            </button>
          </div>
        </div>
        <h1>Urban Flooding Hotspot Reporting and Drainage Accountability Dashboard</h1>
        <p className="ufhd-hero-lead">
          Navigate central, state, district, and urban local-body stormwater drainage pathways,
          inspect official source freshness and version history, prepare privacy-safe local notes,
          and understand official process stages and safe escalation options.
        </p>
      </header>

      <div className="ufhd-banners">
        <div className="ufhd-banner">
          <Info size={18} aria-hidden="true" />
          <span>
            <strong>Non-government information aid:</strong> Civic Help Setu does{' '}
            <strong>not</strong> deliver, file, approve, or adjudicate civic services, make legal
            determinations, dispatch emergency response, or guarantee eligibility or outcomes.
          </span>
        </div>
        <div className="ufhd-banner ufhd-banner--warn">
          <Lock size={18} aria-hidden="true" />
          <span>
            <strong>Privacy minimization:</strong> Never enter passwords, OTPs, Aadhaar, PAN,
            phone numbers, UPI handles, vehicle plates, exact GPS coordinates, house numbers, or
            private citizen names.
          </span>
        </div>
        {isOffline && (
          <div className="ufhd-banner ufhd-banner--danger" role="alert">
            <WifiOff size={18} aria-hidden="true" />
            <span>
              <strong>Offline mode active.</strong> Showing cached local reference records only.
              External <code>.gov.in</code> / <code>.nic.in</code> portals cannot be checked live
              until connectivity returns — do not assume cached alerts or drain statuses are
              current.
            </span>
          </div>
        )}
        {storageWarning && (
          <div className="ufhd-banner ufhd-banner--warn" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{storageWarning}</span>
          </div>
        )}
      </div>

      <section className="ufhd-kpi-section" aria-label="Derived source freshness summary">
        <span className="ufhd-section-label">
          Derived indicators (not official government metrics · reference date {effectiveDate})
        </span>
        <div className="ufhd-kpi-grid">
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.totalSources}</p>
            <p className="ufhd-kpi-label">Official sources tracked</p>
          </div>
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.byFreshness.fresh}</p>
            <p className="ufhd-kpi-label">Verified fresh</p>
          </div>
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.needsAttentionCount}</p>
            <p className="ufhd-kpi-label">Flagged (outdated/conflict/incomplete/unavail.)</p>
          </div>
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.sampleHotspotCount}</p>
            <p className="ufhd-kpi-label">Illustrative hotspots</p>
          </div>
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.localDraftCount}</p>
            <p className="ufhd-kpi-label">Local drafts (private)</p>
          </div>
          <div className="ufhd-kpi-card">
            <p className="ufhd-kpi-value">{summary.queuedCorrectionCount}</p>
            <p className="ufhd-kpi-label">Queued corrections (local)</p>
          </div>
        </div>
      </section>

      <nav aria-label="Dashboard sections">
        <div className="ufhd-tablist" role="tablist" aria-label="Flooding dashboard views">
          {TABS.map((tab, index) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`ufhd-tab-${tab.id}`}
                type="button"
                role="tab"
                className="ufhd-tab"
                aria-selected={selected}
                aria-controls="ufhd-main-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => {
                  setActiveTab(tab.id);
                  setAnnouncement(`Viewing ${tab.label}.`);
                }}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                <Icon size={16} aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <main
        id="ufhd-main-panel"
        role="tabpanel"
        aria-labelledby={`ufhd-tab-${activeTab}`}
        aria-busy={loadState === 'loading'}
        tabIndex={-1}
      >
        {loadState === 'loading' ? (
          <div className="ufhd-state-box" role="status">
            <Loader2 size={24} aria-hidden="true" />
            <p style={{ margin: '0.5rem 0 0' }}>
              <strong>Loading reference catalog and freshness indicators…</strong>
            </p>
            <p className="ufhd-muted">Your locally saved drafts are kept safe during reload.</p>
          </div>
        ) : loadState === 'error' ? (
          <div className="ufhd-state-box" role="alert">
            <XCircle size={24} aria-hidden="true" />
            <p style={{ margin: '0.5rem 0 0' }}>
              <strong>Unable to load dashboard reference data.</strong>
            </p>
            <p className="ufhd-muted">
              Check your browser settings or retry. Civic Help Setu never submits data silently.
            </p>
            <button type="button" className="ufhd-btn ufhd-btn--primary" onClick={handleRetryLoad}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry loading
            </button>
          </div>
        ) : activeTab === 'workflow' ? (
          <GuidedWorkflowPanel
            answers={answers}
            onChangeAnswer={handleChangeAnswer}
            routeResult={routeResult}
            checkedChecklistIds={localState.checkedChecklistIds}
            onToggleChecklist={handleToggleChecklist}
            lowBandwidth={lowBandwidth}
          />
        ) : activeTab === 'dashboard' ? (
          <AccountabilityDashboardPanel
            filteredHotspots={filteredHotspots}
            filters={hotspotFilters}
            onFilterChange={(field, value) =>
              setHotspotFilters((prev) => ({ ...prev, [field]: value }))
            }
            onResetFilters={() => {
              setHotspotFilters({ ...DEFAULT_HOTSPOT_FILTERS });
              setAnnouncement('Hotspot filters reset. Local drafts preserved.');
            }}
            states={hotspotStates}
            publicProjections={publicProjections}
          />
        ) : activeTab === 'report' ? (
          <LocalDraftAndExportPanel
            draftForm={draftForm}
            draftErrors={draftErrors}
            draftSensitiveScan={draftSensitiveScan}
            onDraftFieldChange={handleDraftFieldChange}
            onSaveDraft={handleSaveDraft}
            localDrafts={localState.localDrafts}
            publicProjections={publicProjections}
            onDeleteDraft={handleDeleteDraft}
            evidenceResult={evidenceResult}
            onCheckEvidenceFile={handleCheckEvidenceFile}
            exportText={exportText}
            exportAcknowledged={exportAcknowledged}
            onToggleAcknowledge={setExportAcknowledged}
            exportGate={exportGate}
            onCopyExport={handleCopyExport}
            onDownloadExport={handleDownloadExport}
            onPrintExport={handlePrintExport}
            exportFeedback={exportFeedback}
          />
        ) : activeTab === 'process' ? (
          <ProcessAndEscalationPanel routeResult={routeResult} />
        ) : (
          <SourcesAndCorrectionsPanel
            allSources={enrichedSources}
            filteredSources={filteredSources}
            sourceFilters={sourceFilters}
            onSourceFilterChange={(field, value) =>
              setSourceFilters((prev) => ({ ...prev, [field]: value }))
            }
            onResetSourceFilters={() => {
              setSourceFilters({ ...DEFAULT_SOURCE_FILTERS });
              setAnnouncement('Source filters reset.');
            }}
            onDownloadCsv={handleDownloadSourceCsv}
            onFlagSource={handleFlagSource}
            correctionForm={correctionForm}
            correctionErrors={correctionErrors}
            onCorrectionFieldChange={(field, value) => {
              setCorrectionForm((prev) => ({ ...prev, [field]: value }));
              if (correctionErrors[field]) {
                setCorrectionErrors((prev) => {
                  const next = { ...prev };
                  delete next[field];
                  return next;
                });
              }
            }}
            onSubmitCorrection={handleSubmitCorrection}
            corrections={localState.corrections}
            onDeleteCorrection={handleDeleteCorrection}
          />
        )}
      </main>
    </div>
  );
}
