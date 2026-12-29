import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  SAMPLE_PORTAL_EXTRACT_BATCH,
  createInitialIrrigationDataset,
} from './dataset.js';
import {
  buildLowBandwidthDigest,
  buildReconciliationSnapshot,
  exportReconciliationCsv,
  exportReconciliationJson,
  filterReconciledProjects,
} from './explorerEngine.js';
import {
  createPublicSubmission,
  ingestRecordsBatch,
  transitionEditorialReviewItem,
} from './ingestion.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  PERMISSIONS,
  ROLE_LABELS,
  ROLES,
  WORKFLOW_POLICIES,
  hasPermission,
  normalizeRole,
} from './privacy.js';
import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYER_META,
  DATA_LAYERS,
  DOCUMENT_CATEGORY_LABELS,
  HEALTH_STATE_LABELS,
  HEALTH_STATES,
  OUT_OF_SCOPE_NOTICE,
  PARCEL_APPLICABILITY_LABELS,
  PARCEL_REFERRAL_NOTICE,
  RECONCILIATION_STATE_LABELS,
  SEASONS,
  diffRecordVersions,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearExplorerOverlay,
  createEmptyExplorerOverlay,
  loadExplorerOverlay,
  saveExplorerOverlay,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'explorer', label: '1. Command Area & Notices' },
  { id: 'timeline', label: '2. Periods, Timeline & Versions' },
  { id: 'health', label: '3. Source Health & Ingestion' },
  { id: 'moderation', label: '4. Moderation & Public Notes' },
  { id: 'workflows', label: '5. Exports & Workflows' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateCode: 'all',
  healthState: 'all',
  season: 'all',
  documentCategory: 'all',
  reconciliationState: 'all',
  dataLayer: 'all',
};

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

function triggerDownload(filename, content, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 400);
}

function SafeGovLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Unavailable URL</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.OFFICIAL];
  return (
    <span className={`ica-badge ica-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  return (
    <span className={`ica-badge ica-badge--${state}`}>
      {HEALTH_STATE_LABELS[state] || state}
    </span>
  );
}

function ProvenanceInspector({ provenance, label = 'Inspect provenance & checksum' }) {
  const [open, setOpen] = useState(false);
  if (!provenance) return null;
  return (
    <div>
      <button
        type="button"
        className="ica-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide provenance' : label} ({provenance.lastVerifiedDate || 'Unverified'})
      </button>
      {open && (
        <div className="ica-provenance-box">
          <p>
            <strong>Source:</strong> {provenance.sourceName || 'Not listed'} ·{' '}
            <strong>Ref:</strong> <span className="ica-mono">{provenance.referenceNumber || 'UNLINKED'}</span>
          </p>
          <p>
            <strong>Source URL:</strong> <SafeGovLink url={provenance.sourceUrl} />
          </p>
          <p>
            <strong>Last Verified:</strong> {provenance.lastVerifiedDate || 'Unverified'} ·{' '}
            <strong>Published:</strong> {provenance.publishedAt || 'Not listed'} ·{' '}
            <strong>Retrieved:</strong> {provenance.retrievedAt || 'Unavailable'}
          </p>
          <p>
            <strong>Document Version:</strong> v{provenance.documentVersion || '1.0.0'} ·{' '}
            <strong>Retrieval Status:</strong> {provenance.retrievalStatus}
          </p>
          <p>
            <strong>SHA-256 Checksum:</strong>{' '}
            <span className="ica-mono">{provenance.checksum || 'unavailable (not fabricated)'}</span>
          </p>
          {provenance.availabilityNote && (
            <p>
              <strong>Availability Note:</strong> {provenance.availabilityNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function CommandAreaMapLayer({ entry, lowBandwidthMode }) {
  const location = entry?.location;
  const layer = location?.mapLayer;
  const authority = entry?.authority;
  if (!location || !layer) return null;

  return (
    <figure className="ica-map-figure">
      <figcaption>
        <strong>Map Layer:</strong> {layer.layerTitle} · <strong>Source:</strong> {layer.sourceName} ·{' '}
        <strong>Scale:</strong> <span className="ica-mono">{layer.scale}</span> ·{' '}
        <strong>Last Verified:</strong> {layer.lastVerifiedDate || 'Unverified'}
      </figcaption>
      <p>
        <LayerBadge layer={location.dataLayer} />
        <strong>Basis:</strong> {layer.projectionOrBasis} ·{' '}
        <SafeGovLink url={layer.sourceUrl} label="Official Map Source" />
      </p>

      {!lowBandwidthMode && Array.isArray(layer.coverageZones) && layer.coverageZones.length > 0 && (
        <svg
          className="ica-map-svg"
          viewBox="0 0 370 132"
          role="img"
          aria-label={`Schematic command-area map layer for ${entry.project.projectName} at scale ${layer.scale}`}
        >
          <rect x="2" y="2" width="366" height="128" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.5" />
          <line x1="16" y1="68" x2="352" y2="68" stroke="#0284c7" strokeWidth="3" strokeDasharray="6 3" />
          {layer.coverageZones.map((zone) => (
            <g key={zone.code}>
              <rect
                x={zone.x}
                y={zone.y}
                width={zone.w}
                height={zone.h}
                rx="6"
                fill="rgba(56, 189, 248, 0.16)"
                stroke="#7dd3fc"
                strokeWidth="1.2"
              />
              <text x={zone.x + 8} y={zone.y + 18} fill="#f8fafc" fontSize="11" fontWeight="700">
                {zone.code} ({zone.ccaHectares} ha)
              </text>
              <text x={zone.x + 8} y={zone.y + 34} fill="#cbd5e1" fontSize="9.5">
                {zone.label}
              </text>
            </g>
          ))}
        </svg>
      )}

      {lowBandwidthMode && (
        <p>
          <em>Low-Bandwidth Mode:</em> Vector map graphics suppressed; command zones:{' '}
          {(layer.coverageZones || [])
            .map((z) => `${z.code} — ${z.label} (${z.ccaHectares} ha)`)
            .join('; ')}
        </p>
      )}

      <div className="ica-banner ica-banner--referral">
        <strong>{PARCEL_APPLICABILITY_LABELS[layer.parcelApplicability]}:</strong>{' '}
        {layer.parcelReferralNote || PARCEL_REFERRAL_NOTICE}
        {authority && (
          <p style={{ margin: '0.4rem 0 0' }}>
            <strong>Referral & Grievance Authority:</strong> {authority.name} —{' '}
            {authority.grievanceChannel?.officeLocation} (
            <SafeGovLink
              url={authority.grievanceChannel?.channelUrl}
              label={authority.grievanceChannel?.channelName || 'Grievance Portal'}
            />
            )
          </p>
        )}
      </div>
    </figure>
  );
}

export default function IrrigationCommandAreaExplorer({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const [dataset, setDataset] = useState(() => {
    const base = initialDataset || createInitialIrrigationDataset();
    return { ...base, referenceDate };
  });
  const [overlay, setOverlay] = useState(() => {
    const loaded = loadExplorerOverlay();
    return {
      ...loaded,
      lowBandwidthMode: loaded.lowBandwidthMode || detectSaveData(),
    };
  });
  const [role, setRole] = useState(() => normalizeRole(defaultRole));
  const [activeTab, setActiveTab] = useState('explorer');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedProjectId, setSelectedProjectId] = useState(
    () => (initialDataset || createInitialIrrigationDataset()).projects[0]?.id || '',
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [ingestionReport, setIngestionReport] = useState(null);
  const [exportPreview, setExportPreview] = useState('');
  const [includeSubmissionsInExport, setIncludeSubmissionsInExport] = useState(false);

  const [subForm, setSubForm] = useState({
    projectId: 'proj-od-hirakud-sasan',
    submissionType: 'uncertain_parcel_referral',
    summary: '',
    referenceUrl: '',
  });
  const [reviewNoteById, setReviewNoteById] = useState({});
  const tabRefs = useRef({});

  const mergedDataset = useMemo(
    () => ({
      ...dataset,
      publicSubmissions: [...(dataset.publicSubmissions || []), ...(overlay.publicSubmissions || [])],
      reviewQueue:
        overlay.reviewQueueOverlay.length > 0 ? overlay.reviewQueueOverlay : dataset.reviewQueue,
      auditLog: [...(dataset.auditLog || []), ...(overlay.auditTrail || [])],
    }),
    [dataset, overlay],
  );

  const snapshot = useMemo(
    () => buildReconciliationSnapshot(mergedDataset, { referenceDate }),
    [mergedDataset, referenceDate],
  );

  const filteredProjects = useMemo(
    () => filterReconciledProjects(snapshot.projects, filters),
    [snapshot.projects, filters],
  );

  const selectedEntry = useMemo(
    () =>
      filteredProjects.find((p) => p.project.id === selectedProjectId) ||
      filteredProjects[0] ||
      snapshot.projects[0] ||
      null,
    [filteredProjects, selectedProjectId, snapshot.projects],
  );

  const lowBandwidthDigest = useMemo(
    () => buildLowBandwidthDigest(filteredProjects, referenceDate),
    [filteredProjects, referenceDate],
  );

  const stateOptions = useMemo(() => {
    const map = new Map();
    snapshot.projects.forEach((p) => {
      if (p.location?.stateCode) map.set(p.location.stateCode, p.location.stateName);
    });
    return Array.from(map.entries());
  }, [snapshot.projects]);

  const handleToggleLowBandwidth = () => {
    const nextValue = !overlay.lowBandwidthMode;
    const nextOverlay = { ...overlay, lowBandwidthMode: nextValue };
    setOverlay(nextOverlay);
    saveExplorerOverlay(nextOverlay);
    setStatusMessage(`Low-bandwidth mode ${nextValue ? 'enabled' : 'disabled'}.`);
  };

  const handleTabKeyDown = (event, idx) => {
    let targetIdx = null;
    if (event.key === 'ArrowRight') targetIdx = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') targetIdx = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') targetIdx = 0;
    else if (event.key === 'End') targetIdx = TABS.length - 1;
    if (targetIdx !== null) {
      event.preventDefault();
      const targetTab = TABS[targetIdx];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setStatusMessage(`Filters reset. Showing all ${snapshot.projects.length} irrigation projects.`);
  };

  const handleRunSampleIngestion = () => {
    if (!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH)) {
      setStatusMessage('Permission denied: Editor or Maintainer role required to run ingestion.');
      return;
    }
    const result = ingestRecordsBatch(mergedDataset, SAMPLE_PORTAL_EXTRACT_BATCH, {
      role,
      referenceDate,
    });
    setDataset(result.dataset);
    setIngestionReport({
      accepted: result.accepted.length,
      superseded: result.superseded.length,
      duplicatesSkipped: result.duplicatesSkipped.length,
      rejected: result.rejected,
    });
    setStatusMessage(
      `Ingestion batch completed: Accepted ${result.accepted.length}, Superseded ${result.superseded.length}, Duplicates Skipped ${result.duplicatesSkipped.length}, Rejected ${result.rejected.length}.`,
    );
  };

  const handlePublicSubmit = (event) => {
    event.preventDefault();
    try {
      const res = createPublicSubmission(mergedDataset, subForm);
      const nextOverlay = {
        ...overlay,
        publicSubmissions: [...overlay.publicSubmissions, res.submission],
        reviewQueueOverlay: res.dataset.reviewQueue,
        auditTrail: [...overlay.auditTrail, res.dataset.auditLog.at(-1)],
      };
      setOverlay(nextOverlay);
      saveExplorerOverlay(nextOverlay);
      setSubForm((prev) => ({ ...prev, summary: '', referenceUrl: '' }));
      setStatusMessage(
        res.submission.hadSensitiveContent
          ? 'Public submission queued under sensitive redaction hold (personal/sensitive text masked).'
          : 'Public submission queued for editorial verification.',
      );
    } catch (err) {
      setStatusMessage(`Submission rejected: ${err.message}`);
    }
  };

  const handleTransitionReview = (reviewId, nextStatus) => {
    try {
      const res = transitionEditorialReviewItem(mergedDataset, {
        reviewId,
        nextStatus,
        actorRole: role,
        reviewerNote: reviewNoteById[reviewId] || '',
      });
      const nextOverlay = {
        ...overlay,
        reviewQueueOverlay: res.dataset.reviewQueue,
        auditTrail: [...overlay.auditTrail, res.dataset.auditLog.at(-1)],
      };
      setOverlay(nextOverlay);
      saveExplorerOverlay(nextOverlay);
      setStatusMessage(`Updated review item ${reviewId} to "${nextStatus}".`);
    } catch (err) {
      setStatusMessage(`Review action blocked: ${err.message}`);
    }
  };

  const handleExportJson = () => {
    try {
      const json = exportReconciliationJson(snapshot, {
        includePublicSubmissions: includeSubmissionsInExport,
        role,
      });
      setExportPreview(json);
      triggerDownload('irrigation-command-area-reconciliation.json', json, 'application/json');
      setStatusMessage('Exported JSON bundle with provenance, checksums, and disclaimers.');
    } catch (err) {
      setStatusMessage(`Export blocked: ${err.message}`);
    }
  };

  const handleExportCsv = () => {
    try {
      const csv = exportReconciliationCsv(snapshot, { role });
      setExportPreview(csv);
      triggerDownload('irrigation-command-area-reconciliation.csv', csv, 'text/csv;charset=utf-8');
      setStatusMessage('Exported formula-safe CSV with source URLs, checksums, and disclaimers.');
    } catch (err) {
      setStatusMessage(`CSV export blocked: ${err.message}`);
    }
  };

  const handleResetLocalSandbox = () => {
    clearExplorerOverlay();
    setOverlay(createEmptyExplorerOverlay());
    setDataset({ ...(initialDataset || createInitialIrrigationDataset()), referenceDate });
    setIngestionReport(null);
    setExportPreview('');
    setStatusMessage('Local browser overlay cleared.');
  };

  const versionedDocs = useMemo(() => {
    const list = [];
    snapshot.projects.forEach((entry) => {
      entry.documents.forEach((doc) => {
        if (Array.isArray(doc.archivedHistory) && doc.archivedHistory.length > 0) {
          list.push({ projectName: entry.project.projectName, doc });
        }
      });
      if (entry.location && Array.isArray(entry.location.archivedHistory) && entry.location.archivedHistory.length > 0) {
        list.push({ projectName: entry.project.projectName, doc: entry.location });
      }
    });
    return list;
  }, [snapshot.projects]);

  return (
    <div className={`ica-root ${overlay.lowBandwidthMode ? 'ica-low-bandwidth' : ''}`}>
      <a className="ica-skip-link" href="#ica-main-content">
        Skip to main explorer content
      </a>

      <header className="ica-header">
        <Link className="ica-back-link" to="/learn">
          ← Back to Learn civic tools
        </Link>
        <div className="ica-header-row">
          <div>
            <p className="ica-kicker">
              Issue #5610 · Irrigation Command Area & Notice Reconciliation
            </p>
            <h1>
              Public Water Irrigation Project Command Area & Beneficiary Notice Reconciliation Explorer
            </h1>
            <p className="ica-lead">
              Jurisdiction-aware explorer linking official irrigation project boundaries, published
              command-area map layers (with source and scale), versioned rotation schedules,
              beneficiary communications, and grievance channels. Reference date:{' '}
              <span className="ica-mono">{referenceDate}</span>.
            </p>
          </div>
          <div className="ica-toolbar">
            <button
              type="button"
              className="ica-btn"
              onClick={handleToggleLowBandwidth}
              aria-pressed={overlay.lowBandwidthMode}
            >
              Low-Bandwidth Mode: {overlay.lowBandwidthMode ? 'ON' : 'OFF'}
            </button>
            <div className="ica-field">
              <label htmlFor="ica-role-select">Editorial Role Preview</label>
              <select
                id="ica-role-select"
                value={role}
                onChange={(e) => setRole(normalizeRole(e.target.value))}
              >
                {Object.values(ROLES).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="ica-banner ica-banner--scope" role="region" aria-label="Scope and non-determination notice">
          <strong>{OUT_OF_SCOPE_NOTICE}</strong>
          <div style={{ marginTop: '0.35rem', fontSize: '0.86rem' }}>
            <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
            <LayerBadge layer={DATA_LAYERS.DERIVED} />
            <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
            <span>
              Role selector previews permission boundaries locally; production deployments require
              server-verified authorization.
            </span>
          </div>
        </div>
      </header>

      <div role="status" aria-live="polite" className="ica-banner" style={{ minHeight: '2.5rem' }}>
        {statusMessage ||
          `Loaded ${snapshot.kpis.totalProjects} irrigation project records (${filteredProjects.length} matching filters).`}
      </div>

      <section className="ica-kpi-grid" aria-label="Reconciliation summary metrics">
        <div className="ica-kpi-card">
          <div className="ica-kpi-value">{snapshot.kpis.totalProjects}</div>
          <div className="ica-kpi-label">Irrigation Projects Tracked</div>
        </div>
        <div className="ica-kpi-card">
          <div className="ica-kpi-value">{snapshot.kpis.reconciledCount}</div>
          <div className="ica-kpi-label">Current & Reconciled</div>
        </div>
        <div className="ica-kpi-card">
          <div className="ica-kpi-value">{snapshot.kpis.conflictingCount}</div>
          <div className="ica-kpi-label">Conflicting Official Notices</div>
        </div>
        <div className="ica-kpi-card">
          <div className="ica-kpi-value">{snapshot.kpis.unavailableCount}</div>
          <div className="ica-kpi-label">Unavailable / Missing Sources</div>
        </div>
        <div className="ica-kpi-card">
          <div className="ica-kpi-value">{snapshot.kpis.staleOrExpiredCount}</div>
          <div className="ica-kpi-label">Stale (&gt;90d) or Expired Period</div>
        </div>
      </section>

      <nav className="ica-tablist" role="tablist" aria-label="Explorer sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            type="button"
            role="tab"
            id={`ica-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`ica-panel-${tab.id}`}
            className="ica-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main id="ica-main-content" tabIndex={-1}>
        {activeTab === 'explorer' && (
          <section
            id="ica-panel-explorer"
            role="tabpanel"
            aria-labelledby="ica-tab-explorer"
            className="ica-panel"
          >
            <div className="ica-card">
              <h2>Filter Projects & Notices</h2>
              <div className="ica-filters">
                <div className="ica-field">
                  <label htmlFor="ica-filter-query">Search project, canal, or notice</label>
                  <input
                    id="ica-filter-query"
                    type="search"
                    value={filters.query}
                    placeholder="e.g., Kukadi, D-32, Barabanki, 1:25,000"
                    onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  />
                </div>
                <div className="ica-field">
                  <label htmlFor="ica-filter-state">Jurisdiction State</label>
                  <select
                    id="ica-filter-state"
                    value={filters.stateCode}
                    onChange={(e) => setFilters((f) => ({ ...f, stateCode: e.target.value }))}
                  >
                    <option value="all">All States</option>
                    {stateOptions.map(([code, name]) => (
                      <option key={code} value={code}>
                        {name} ({code})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ica-field">
                  <label htmlFor="ica-filter-health">Source Health</label>
                  <select
                    id="ica-filter-health"
                    value={filters.healthState}
                    onChange={(e) => setFilters((f) => ({ ...f, healthState: e.target.value }))}
                  >
                    <option value="all">All Health States</option>
                    {Object.values(HEALTH_STATES).map((hs) => (
                      <option key={hs} value={hs}>
                        {HEALTH_STATE_LABELS[hs]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ica-field">
                  <label htmlFor="ica-filter-season">Irrigation Season</label>
                  <select
                    id="ica-filter-season"
                    value={filters.season}
                    onChange={(e) => setFilters((f) => ({ ...f, season: e.target.value }))}
                  >
                    <option value="all">All Seasons</option>
                    {Object.values(SEASONS).map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ica-field">
                  <label htmlFor="ica-filter-doccat">Document Category</label>
                  <select
                    id="ica-filter-doccat"
                    value={filters.documentCategory}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, documentCategory: e.target.value }))
                    }
                  >
                    <option value="all">All Categories</option>
                    {Object.entries(DOCUMENT_CATEGORY_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="ica-field">
                  <label htmlFor="ica-filter-reconciliation">Reconciliation Status</label>
                  <select
                    id="ica-filter-reconciliation"
                    value={filters.reconciliationState}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, reconciliationState: e.target.value }))
                    }
                  >
                    <option value="all">All Reconciliation States</option>
                    {Object.entries(RECONCILIATION_STATE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="button" className="ica-btn" onClick={handleResetFilters}>
                  Reset all filters
                </button>
              </div>
            </div>

            {overlay.lowBandwidthMode && (
              <div className="ica-card" aria-label="Low-bandwidth text digest">
                <h2>Compact Low-Bandwidth Disclosure Digest</h2>
                <p>{lowBandwidthDigest.disclaimer}</p>
                <ul>
                  {lowBandwidthDigest.rows.map((row) => (
                    <li key={row.projectId} style={{ marginBottom: '0.6rem' }}>
                      <strong>{row.projectName}</strong> ({row.jurisdiction}) — Map:{' '}
                      {row.mapLayerSource} [{row.mapLayerScale}, verified {row.mapLastVerified}] ·
                      Health: {HEALTH_STATE_LABELS[row.overallHealth] || row.overallHealth} ·
                      Grievance: <SafeGovLink url={row.grievanceUrl} label="Official Channel" />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="ica-card">
              <h2>Reconciled Project Directory ({filteredProjects.length})</h2>
              {filteredProjects.length === 0 ? (
                <p>No irrigation projects matched your current filters. Use Reset all filters to view all projects.</p>
              ) : (
                <div className="ica-table-wrap">
                  <table className="ica-table">
                    <caption>
                      Irrigation projects with command-area scale, source health, and grievance
                      channel links
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Project & Jurisdiction</th>
                        <th scope="col">Authority & Grievance Channel</th>
                        <th scope="col">Map Source & Scale</th>
                        <th scope="col">Health & Status</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredProjects.map((entry) => (
                        <tr key={entry.project.id}>
                          <th scope="row">
                            <div>{entry.project.projectName}</div>
                            <div className="ica-mono" style={{ fontSize: '0.78rem' }}>
                              {entry.location?.stateName} / {entry.location?.district} /{' '}
                              {entry.location?.blockOrTaluka}
                            </div>
                          </th>
                          <td>
                            <div>{entry.authority?.name}</div>
                            <div>
                              <SafeGovLink
                                url={entry.authority?.grievanceChannel?.channelUrl}
                                label={entry.authority?.grievanceChannel?.channelName}
                              />
                            </div>
                          </td>
                          <td>
                            <div>{entry.location?.mapLayer?.sourceName}</div>
                            <div className="ica-mono">
                              Scale {entry.location?.mapLayer?.scale} · Verified{' '}
                              {entry.location?.mapLayer?.lastVerifiedDate}
                            </div>
                          </td>
                          <td>
                            <HealthBadge state={entry.overallHealth} />
                            <div style={{ fontSize: '0.82rem', marginTop: '0.25rem' }}>
                              {RECONCILIATION_STATE_LABELS[entry.statusRecord?.reconciliationState]}
                            </div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="ica-btn ica-btn--primary"
                              onClick={() => setSelectedProjectId(entry.project.id)}
                            >
                              {selectedEntry?.project.id === entry.project.id
                                ? 'Selected'
                                : 'Inspect Project'}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {selectedEntry && (
              <div className="ica-card" aria-label="Selected project reconciliation details">
                <h2>
                  {selectedEntry.project.projectName}{' '}
                  <HealthBadge state={selectedEntry.overallHealth} />
                </h2>

                {selectedEntry.hasConflict && (
                  <div className="ica-banner ica-banner--conflict">
                    <strong>Data Conflict Detected (Displayed Side-by-Side):</strong> Official
                    records disagree on command-area extent or rotation schedule. Civic Help Setu
                    does not auto-resolve conflicting government notices.
                    <div className="ica-table-wrap">
                      <table className="ica-table">
                        <caption>Conflicting Official Notices Side-by-Side</caption>
                        <thead>
                          <tr>
                            <th scope="col">Notice Title</th>
                            <th scope="col">CCA (ha)</th>
                            <th scope="col">Villages</th>
                            <th scope="col">Rotation Cycle</th>
                            <th scope="col">Last Verified</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedEntry.documents.map((d) => (
                            <tr key={d.id}>
                              <th scope="row">{d.title}</th>
                              <td>{d.notifiedCcaHectares ?? 'Not listed'}</td>
                              <td>{d.notifiedVillagesCount ?? 'Not listed'}</td>
                              <td>
                                {d.rotationIntervalDays
                                  ? `${d.rotationIntervalDays} days`
                                  : 'Not listed'}
                              </td>
                              <td>{d.provenance?.lastVerifiedDate || 'Unverified'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {selectedEntry.hasUnavailable && (
                  <div className="ica-banner ica-banner--unavailable">
                    <strong>Source Unavailable / Missing Notice:</strong> One or more official
                    documents could not be retrieved (checksum withheld). Missing rotation terms
                    are intentionally omitted and never inferred.
                  </div>
                )}

                {(selectedEntry.hasStale || selectedEntry.hasExpiredPeriod) && (
                  <div className="ica-banner ica-banner--stale">
                    <strong>Stale Data / Expired Effective Period:</strong> Verification exceeds{' '}
                    90 days or the linked seasonal period has expired without a verified replacement
                    notice.
                  </div>
                )}

                <CommandAreaMapLayer
                  entry={selectedEntry}
                  lowBandwidthMode={overlay.lowBandwidthMode}
                />

                <div className="ica-banner" style={{ marginTop: '0.85rem' }}>
                  <LayerBadge layer={DATA_LAYERS.DERIVED} />
                  <strong>Derived Reconciliation Indicators (Not an Official Ruling):</strong>{' '}
                  {selectedEntry.derivedIndicators.estimateStatus === 'computed' ? (
                    <span>
                      Linked Official Notices: {selectedEntry.derivedIndicators.linkedDocumentCount} ·
                      Stage Coverage: {selectedEntry.derivedIndicators.reconciliationCoveragePct}% ·
                      Oldest Verification Age:{' '}
                      {selectedEntry.derivedIndicators.daysSinceOldestVerification} days.
                    </span>
                  ) : (
                    <span>{selectedEntry.derivedIndicators.withheldReason}</span>
                  )}
                </div>

                <h3>Published Command-Area Records, Versioned Schedules & Beneficiary Notices</h3>
                <div className="ica-table-wrap">
                  <table className="ica-table">
                    <caption>
                      Linked official documents with version history, effective period, checksum,
                      and last-verified date
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Document & Layer</th>
                        <th scope="col">Version & Effective Period</th>
                        <th scope="col">Status & Verified Date</th>
                        <th scope="col">Provenance & Checksum</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedEntry.documents.map((doc) => (
                        <tr key={doc.id}>
                          <th scope="row">
                            <div>
                              <LayerBadge layer={doc.dataLayer} /> {doc.title}
                            </div>
                            <div style={{ fontSize: '0.84rem', fontWeight: 400 }}>{doc.summary}</div>
                          </th>
                          <td>
                            <div className="ica-mono">v{doc.provenance?.documentVersion}</div>
                            <div>
                              {doc.effectiveFrom || 'Undated'} → {doc.effectiveTo || 'Open-ended'}
                            </div>
                            {doc.archivedHistory?.length > 0 && (
                              <div style={{ fontSize: '0.8rem' }}>
                                Archived prior versions: {doc.archivedHistory.length}
                              </div>
                            )}
                          </td>
                          <td>
                            <HealthBadge state={doc.health?.status || HEALTH_STATES.HEALTHY} />
                            <div style={{ marginTop: '0.25rem' }}>
                              Verified: <strong>{doc.provenance?.lastVerifiedDate || 'Unverified'}</strong>
                            </div>
                          </td>
                          <td>
                            <ProvenanceInspector provenance={doc.provenance} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h3 style={{ marginTop: '1rem' }}>Material Claims & Provenance Registry</h3>
                <ul>
                  {selectedEntry.materialClaims.map((claim, idx) => (
                    <li key={`${claim.recordId}-${idx}`} style={{ marginBottom: '0.6rem' }}>
                      <LayerBadge layer={claim.dataLayer} />
                      <span>{claim.claimText}</span>{' '}
                      <span className="ica-mono">
                        (Last Verified: {claim.lastVerifiedDate || 'Unverified'})
                      </span>
                      <ProvenanceInspector
                        provenance={claim}
                        label="Inspect source & verification"
                      />
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {activeTab === 'timeline' && (
          <section
            id="ica-panel-timeline"
            role="tabpanel"
            aria-labelledby="ica-tab-timeline"
            className="ica-panel"
          >
            <div className="ica-card">
              <h2>Effective Periods & Chronological Timeline</h2>
              {selectedEntry && (
                <>
                  <p>
                    Showing timeline for <strong>{selectedEntry.project.projectName}</strong>.
                  </p>
                  <div className="ica-table-wrap">
                    <table className="ica-table">
                      <caption>Chronological Notice & Effective Period Events</caption>
                      <thead>
                        <tr>
                          <th scope="col">Date</th>
                          <th scope="col">Event & Layer</th>
                          <th scope="col">Details</th>
                          <th scope="col">Last Verified</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedEntry.timelineEvents.map((ev) => (
                          <tr key={ev.id}>
                            <th scope="row" className="ica-mono">
                              {ev.date || 'Undated'}
                            </th>
                            <td>
                              <LayerBadge layer={ev.dataLayer} /> {ev.title}
                            </td>
                            <td>{ev.detail}</td>
                            <td>{ev.provenance?.lastVerifiedDate || 'Unverified'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            <div className="ica-card">
              <h2>Versioned Schedule & Map Layer Diffs ({versionedDocs.length})</h2>
              {versionedDocs.map(({ projectName, doc }) => {
                const previous = doc.archivedHistory[doc.archivedHistory.length - 1];
                const diffs = diffRecordVersions(previous, doc);
                return (
                  <div key={doc.id} className="ica-provenance-box" style={{ marginBottom: '0.85rem' }}>
                    <p>
                      <strong>{projectName}</strong> · Series:{' '}
                      <span className="ica-mono">{doc.logicalSeriesId || doc.id}</span> · v
                      {previous?.provenance?.documentVersion} → v{doc.provenance?.documentVersion}
                    </p>
                    <ul>
                      {diffs.map((d) => (
                        <li key={d.field}>
                          <span className="ica-mono">{d.field}</span>:{' '}
                          <em>{String(d.previous)}</em> → <strong>{String(d.current)}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'health' && (
          <section
            id="ica-panel-health"
            role="tabpanel"
            aria-labelledby="ica-tab-health"
            className="ica-panel"
          >
            <div className="ica-card">
              <h2>Source-Health Summary (As of {referenceDate})</h2>
              <p>
                Healthy: {snapshot.healthSummary.counts[HEALTH_STATES.HEALTHY]} · Review Due Soon:{' '}
                {snapshot.healthSummary.counts[HEALTH_STATES.REVIEW_DUE_SOON]} · Stale (&gt;90d):{' '}
                {snapshot.healthSummary.counts[HEALTH_STATES.STALE]} · Conflicting:{' '}
                {snapshot.healthSummary.counts[HEALTH_STATES.CONFLICTING]} · Unavailable:{' '}
                {snapshot.healthSummary.counts[HEALTH_STATES.UNAVAILABLE]} · Missing Provenance:{' '}
                {snapshot.healthSummary.counts[HEALTH_STATES.MISSING_PROVENANCE]}
              </p>
              <button
                type="button"
                className="ica-btn ica-btn--primary"
                disabled={!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH)}
                onClick={handleRunSampleIngestion}
              >
                Run Sample Portal Extract Ingestion Batch
              </button>
              {!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH) && (
                <p style={{ fontSize: '0.86rem', marginTop: '0.4rem' }}>
                  Current role ({ROLE_LABELS[role]}) cannot run ingestion. Switch to Data Registry
                  Editor or Explorer Maintainer to preview ingestion validation & deduplication.
                </p>
              )}

              {ingestionReport && (
                <div className="ica-provenance-box" style={{ marginTop: '0.75rem' }}>
                  <strong>Batch Results:</strong> Accepted {ingestionReport.accepted}, Superseded{' '}
                  {ingestionReport.superseded}, Duplicates Skipped{' '}
                  {ingestionReport.duplicatesSkipped}, Rejected {ingestionReport.rejected.length}.
                  {ingestionReport.rejected.map((r) => (
                    <div key={r.id} style={{ marginTop: '0.3rem' }}>
                      Rejected <span className="ica-mono">{r.id}</span>: {r.reasons.join('; ')}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'moderation' && (
          <section
            id="ica-panel-moderation"
            role="tabpanel"
            aria-labelledby="ica-tab-moderation"
            className="ica-panel"
          >
            <div className="ica-grid-2">
              <div className="ica-card">
                <h2>Submit Public Discrepancy / Notice Flag</h2>
                <p>
                  <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
                  Public submissions never alter official disclosures directly and automatically
                  redact farmer/beneficiary personal identifiers.
                </p>
                <form onSubmit={handlePublicSubmit}>
                  <div className="ica-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="ica-sub-project">Target Project</label>
                    <select
                      id="ica-sub-project"
                      value={subForm.projectId}
                      onChange={(e) => setSubForm((f) => ({ ...f, projectId: e.target.value }))}
                    >
                      {snapshot.projects.map((p) => (
                        <option key={p.project.id} value={p.project.id}>
                          {p.project.projectName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ica-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="ica-sub-type">Submission Category</label>
                    <select
                      id="ica-sub-type"
                      value={subForm.submissionType}
                      onChange={(e) =>
                        setSubForm((f) => ({ ...f, submissionType: e.target.value }))
                      }
                    >
                      <option value="uncertain_parcel_referral">
                        Uncertain Parcel / Survey Boundary Question
                      </option>
                      <option value="conflicting_notice">Conflicting Rotation / CCA Notice</option>
                      <option value="missing_notice_link">Missing or Broken Official Link</option>
                      <option value="stale_schedule">Outdated / Expired Rotation Window</option>
                    </select>
                  </div>
                  <div className="ica-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="ica-sub-summary">Observation Summary (No Personal Data)</label>
                    <textarea
                      id="ica-sub-summary"
                      rows={3}
                      value={subForm.summary}
                      onChange={(e) => setSubForm((f) => ({ ...f, summary: e.target.value }))}
                      placeholder="Describe the notice discrepancy or broken link without personal names, phone numbers, or Aadhaar."
                    />
                  </div>
                  <div className="ica-field" style={{ marginBottom: '0.75rem' }}>
                    <label htmlFor="ica-sub-url">Optional Official Reference URL (.gov.in / .nic.in)</label>
                    <input
                      id="ica-sub-url"
                      type="url"
                      value={subForm.referenceUrl}
                      onChange={(e) => setSubForm((f) => ({ ...f, referenceUrl: e.target.value }))}
                      placeholder="https://wrd.maharashtra.gov.in/..."
                    />
                  </div>
                  <button type="submit" className="ica-btn ica-btn--primary">
                    Queue Public Submission
                  </button>
                </form>
              </div>

              <div className="ica-card">
                <h2>Editorial Moderation Queue</h2>
                {!hasPermission(role, PERMISSIONS.VIEW_REVIEW_QUEUE) ? (
                  <p>
                    Role <strong>{ROLE_LABELS[role]}</strong> cannot inspect the moderation queue or
                    audit log. Switch to Contributor, Editorial Reviewer, or Data Registry Editor to
                    preview moderation controls.
                  </p>
                ) : (
                  <div>
                    {mergedDataset.reviewQueue.map((item) => {
                      const transitions = ALLOWED_REVIEW_TRANSITIONS[item.status] || [];
                      return (
                        <div
                          key={item.id}
                          className="ica-provenance-box"
                          style={{ marginBottom: '0.75rem' }}
                        >
                          <p>
                            <strong>{item.category}</strong> · Status:{' '}
                            <span className="ica-mono">{item.status}</span>
                          </p>
                          <p>{item.summary}</p>
                          {hasPermission(role, PERMISSIONS.TRIAGE_REVIEW_ITEM) &&
                            transitions.length > 0 && (
                              <div>
                                <div className="ica-field" style={{ marginBottom: '0.4rem' }}>
                                  <label htmlFor={`ica-note-${item.id}`}>Reviewer Note</label>
                                  <input
                                    id={`ica-note-${item.id}`}
                                    type="text"
                                    value={reviewNoteById[item.id] || ''}
                                    onChange={(e) =>
                                      setReviewNoteById((m) => ({
                                        ...m,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                  />
                                </div>
                                <div className="ica-toolbar">
                                  {transitions.map((nextSt) => (
                                    <button
                                      key={nextSt}
                                      type="button"
                                      className="ica-btn"
                                      onClick={() => handleTransitionReview(item.id, nextSt)}
                                    >
                                      Move to {nextSt}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                        </div>
                      );
                    })}
                    {hasPermission(role, PERMISSIONS.VIEW_AUDIT_TRAIL) && (
                      <div style={{ marginTop: '1rem' }}>
                        <h3>Editorial Audit Trail ({mergedDataset.auditLog.length})</h3>
                        <ul>
                          {mergedDataset.auditLog.map((aud) => (
                            <li key={aud.id} style={{ fontSize: '0.84rem' }}>
                              <span className="ica-mono">{aud.timestamp}</span> [{aud.actorRole}]{' '}
                              {aud.action} — {aud.detail}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {activeTab === 'workflows' && (
          <section
            id="ica-panel-workflows"
            role="tabpanel"
            aria-labelledby="ica-tab-workflows"
            className="ica-panel"
          >
            <div className="ica-card">
              <h2>Public Exports (With Provenance & Disclaimers)</h2>
              <p>
                Exports preserve source URLs, retrieval timestamps, document versions, SHA-256
                checksums, last-verified dates, and explicit Out-of-Scope / Uncertain-Parcel
                disclaimers.
              </p>
              <div className="ica-toolbar" style={{ marginBottom: '0.75rem' }}>
                <button type="button" className="ica-btn ica-btn--primary" onClick={handleExportJson}>
                  Export Safe JSON Bundle
                </button>
                <button type="button" className="ica-btn" onClick={handleExportCsv}>
                  Export Formula-Safe CSV
                </button>
                <button type="button" className="ica-btn" onClick={handleResetLocalSandbox}>
                  Clear Local Overlay ({STORAGE_KEY})
                </button>
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
                <input
                  type="checkbox"
                  checked={includeSubmissionsInExport}
                  disabled={!hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS)}
                  onChange={(e) => setIncludeSubmissionsInExport(e.target.checked)}
                />
                Include unverified public submissions in JSON export (Editor / Maintainer only)
              </label>
              {exportPreview && <pre className="ica-pre">{exportPreview}</pre>}
            </div>

            <div className="ica-card">
              <h2>Retention, Correction & Update Workflows</h2>
              <h3>{WORKFLOW_POLICIES.retention.title}</h3>
              <ul>
                <li>{WORKFLOW_POLICIES.retention.officialRecords}</li>
                <li>{WORKFLOW_POLICIES.retention.publicSubmissions}</li>
                <li>{WORKFLOW_POLICIES.retention.checksumPreservation}</li>
              </ul>

              <h3>{WORKFLOW_POLICIES.correction.title}</h3>
              <ol>
                {WORKFLOW_POLICIES.correction.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>

              <h3>{WORKFLOW_POLICIES.update.title}</h3>
              <ul>
                {WORKFLOW_POLICIES.update.cadences.map((cadence) => (
                  <li key={cadence}>{cadence}</li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
