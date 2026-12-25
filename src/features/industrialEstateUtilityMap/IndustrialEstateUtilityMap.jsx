import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { buildSeedCatalog } from './catalog.js';
import {
  DATA_LAYERS,
  DATA_LAYER_META,
  SCHEMA_VERSION,
  SERVICE_STATUSES,
  SERVICE_STATUS_LABELS,
  SOURCE_HEALTH_STATUSES,
  UTILITY_CATEGORIES,
  UTILITY_CATEGORY_LABELS,
} from './schemas.js';
import {
  RETENTION_POLICY,
  ROLES,
  ROLE_META,
  REVIEW_TRANSITIONS,
  SUBMISSION_TYPES,
  buildSafeJsonExport,
  createAuditEntry,
  createCommunitySubmission,
  hasPermission,
  redactSensitiveText,
  resolveRole,
  transitionReviewSubmission,
} from './privacy.js';
import { ingestBatch } from './ingestion.js';
import {
  DEFAULT_FILTERS,
  buildComparisonRows,
  buildTimelineEvents,
  enrichCatalog,
  exportAccessibleTextReport,
  exportAssetsToCsv,
  filterAssets,
  formatInr,
  sortComparisonRows,
} from './mapEngine.js';
import { clearMapState, loadMapState, saveMapState } from './storage.js';
import './map.css';

const TABS = [
  { id: 'map', label: 'Responsibility Map' },
  { id: 'timeline', label: 'Timelines & Versions' },
  { id: 'compare', label: 'Comparison Table' },
  { id: 'health', label: 'Conflicts & Health' },
  { id: 'review', label: 'Corrections & Review' },
  { id: 'ingest', label: 'Ingestion & Schema' },
  { id: 'governance', label: 'Privacy & Retention' },
];

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META.derived;
  return (
    <span
      className={`ieu-layer-badge ieu-layer-badge--${meta.id}`}
      title={meta.description}
    >
      {meta.badgeText} {meta.label}
    </span>
  );
}

function HealthPill({ status }) {
  const label = String(status || 'unknown').replace(/_/g, ' ');
  return (
    <span className={`ieu-pill ieu-pill--${status || 'missing_provenance'}`}>
      Health: {label}
    </span>
  );
}

function StatusPill({ status }) {
  const label = SERVICE_STATUS_LABELS[status] || status;
  return (
    <span className={`ieu-pill ieu-pill--${status || 'unknown_stale'}`}>
      {label}
    </span>
  );
}

const SAMPLE_INGESTION_PAYLOAD = JSON.stringify(
  [
    {
      id: 'doc-midc-chakan-roads-contract-v3',
      entityType: 'document',
      dataLayer: 'official',
      logicalSeriesId: 'series-midc-chakan-roads-contract',
      documentType: 'maintenance_contract',
      title: 'MIDC Chakan Phase II — Revised Arterial Road Resurfacing Contract (v2.1.0)',
      authorityId: 'auth-midc',
      locationId: 'loc-mh-chakan-p2',
      assetIds: ['asset-chakan-roads'],
      reportingPeriodIds: ['period-fy2026-27-q3'],
      effectiveFrom: '2026-12-20',
      effectiveTo: '2027-03-31',
      contractSummary: {
        contractCode: 'MIDC/PNQ/CHK2/RD/2025-27/114-R1',
        contractorName: 'Public Works Rate Contract (Empanelled Civil Panel B)',
        contractValueInr: 51000000,
        maintenanceScope: 'Extended shoulder stabilization and monsoon cold-mix patching SLA tightened to 48 hours.',
        endDate: '2027-03-31',
        slaHours: 48,
      },
      provenance: {
        sourceName: 'MIDC E-Tender Corrigendum Board',
        sourceUrl: 'https://www.midcindia.gov.in/tenders/chakan-phase-2-roads-2025-r1',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-25T10:00:00Z',
        lastVerifiedAt: '2026-12-25',
        documentVersion: '2.1.0',
        retrievalStatus: 'verified',
      },
    },
  ],
  null,
  2,
);

function createInitialState() {
  const seed = buildSeedCatalog();
  return {
    catalog: seed,
    auditLog: [
      createAuditEntry({
        actorRole: 'reviewer',
        action: 'seed_initialized',
        targetId: 'catalog-v1',
        reason: 'Loaded illustrative normalized public industrial estate catalog (schema v1.0.0).',
        timestamp: '2026-12-25T09:00:00Z',
      }),
    ],
  };
}

export default function IndustrialEstateUtilityMap() {
  const [persisted] = useState(() => {
    const loaded = loadMapState('default');
    if (loaded.state && loaded.state.catalog) {
      return { data: loaded.state, storageMode: loaded.storageMode };
    }
    return { data: createInitialState(), storageMode: loaded.storageMode };
  });

  const [catalog, setCatalog] = useState(persisted.data.catalog);
  const [auditLog, setAuditLog] = useState(persisted.data.auditLog || []);
  const [storageMode, setStorageMode] = useState(persisted.storageMode);
  const [activeRole, setActiveRole] = useState('public_viewer');
  const [activeTab, setActiveTab] = useState('map');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [sortConfig, setSortConfig] = useState({ key: 'estateName', dir: 'asc' });
  const [includeCommunityInExport, setIncludeCommunityInExport] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Community submission form state
  const [subType, setSubType] = useState('correction');
  const [subTargetId, setSubTargetId] = useState('asset-bhosari-drainage');
  const [subEstateCode, setSubEstateCode] = useState('IN-MH-PNQ-BHOSARI');
  const [subSummary, setSubSummary] = useState('');
  const [subEvidenceUrl, setSubEvidenceUrl] = useState('');
  const [reviewNotes, setReviewNotes] = useState({});

  // Batch ingestion sandbox state
  const [ingestText, setIngestText] = useState(SAMPLE_INGESTION_PAYLOAD);
  const [ingestReport, setIngestReport] = useState(null);

  useEffect(() => {
    const res = saveMapState('default', { catalog, auditLog });
    setStorageMode(res.storageMode);
  }, [catalog, auditLog]);

  const enriched = useMemo(
    () => enrichCatalog(catalog, catalog.asOfDate || '2026-12-25'),
    [catalog],
  );

  const states = useMemo(
    () => Array.from(new Set((catalog.locations || []).map((l) => l.state))).sort(),
    [catalog.locations],
  );

  const filteredAssets = useMemo(
    () => filterAssets(enriched.enrichedAssets, filters),
    [enriched.enrichedAssets, filters],
  );

  const timelineEvents = useMemo(
    () => buildTimelineEvents(enriched.enrichedDocs, enriched.enrichedAssets),
    [enriched.enrichedDocs, enriched.enrichedAssets],
  );

  const comparisonRows = useMemo(
    () => sortComparisonRows(buildComparisonRows(filteredAssets), sortConfig.key, sortConfig.dir),
    [filteredAssets, sortConfig],
  );

  const redactionPreview = useMemo(
    () => (subSummary.trim() ? redactSensitiveText(subSummary) : null),
    [subSummary],
  );

  const canViewQueue = hasPermission(activeRole, 'view_review_queue');
  const canTriage = hasPermission(activeRole, 'triage_review');
  const canViewAudit = hasPermission(activeRole, 'view_audit_log');
  const canIngest = hasPermission(activeRole, 'run_ingestion');
  const canExportCommunity = hasPermission(activeRole, 'export_community');

  function updateFilter(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function toggleSort(key) {
    setSortConfig((prev) =>
      prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' },
    );
  }

  function handleExportJson() {
    const content = buildSafeJsonExport({
      payload: {
        schemaVersion: SCHEMA_VERSION,
        asOfDate: enriched.asOfDate,
        authorities: catalog.authorities,
        locations: catalog.locations,
        reportingPeriods: catalog.reportingPeriods,
        documents: catalog.documents,
        assets: filteredAssets.map((a) => {
          const rest = { ...a };
          delete rest.derived;
          return rest;
        }),
        derivedConflicts: enriched.conflicts,
      },
      actorRole: activeRole,
      includeCommunitySubmissions: includeCommunityInExport,
      communitySubmissions: catalog.communitySubmissions || [],
    });
    triggerDownload('industrial-estate-utility-map.json', content, 'application/json;charset=utf-8');
    setFeedback('Exported sanitized JSON snapshot (private business fields stripped).');
  }

  function handleExportCsv() {
    const csv = exportAssetsToCsv(filteredAssets);
    triggerDownload('industrial-estate-utility-map.csv', csv, 'text/csv;charset=utf-8');
    setFeedback('Exported formula-safe CSV comparison table.');
  }

  function handleExportText() {
    const txt = exportAccessibleTextReport(filteredAssets, enriched.asOfDate);
    triggerDownload('industrial-estate-utility-map-summary.txt', txt, 'text/plain;charset=utf-8');
    setFeedback('Exported accessible plain-text responsibility report.');
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    const res = createCommunitySubmission({
      submissionType: subType,
      targetRecordId: subTargetId,
      estateCode: subEstateCode,
      summary: subSummary,
      evidenceUrl: subEvidenceUrl,
    });
    if (!res.ok) {
      setFeedback(`Submission rejected: ${res.errors.join(' ')}`);
      return;
    }
    setCatalog((prev) => ({
      ...prev,
      communitySubmissions: [res.submission, ...(prev.communitySubmissions || [])],
    }));
    setAuditLog((prev) => [
      createAuditEntry({
        actorRole: activeRole,
        action: res.submission.status === 'flagged_sensitive' ? 'submission_flagged_sensitive' : 'submission_created',
        targetId: res.submission.id,
        reason: `Submitted ${subType} referencing ${subTargetId}.`,
      }),
      ...prev,
    ]);
    setSubSummary('');
    setSubEvidenceUrl('');
    setFeedback(
      res.submission.status === 'flagged_sensitive'
        ? 'Submitted and auto-flagged for editorial review because sensitive/private-business patterns were detected and redacted.'
        : 'Sanitized community submission added to the editorial review queue.',
    );
  }

  function handleReviewTransition(submission, nextStatus) {
    const note = reviewNotes[submission.id] || '';
    const res = transitionReviewSubmission({
      submission,
      nextStatus,
      actorRole: activeRole,
      note,
    });
    if (!res.ok) {
      setFeedback(res.error);
      return;
    }
    setCatalog((prev) => ({
      ...prev,
      communitySubmissions: (prev.communitySubmissions || []).map((s) =>
        s.id === submission.id ? res.submission : s,
      ),
    }));
    if (res.auditEntry) {
      setAuditLog((prev) => [res.auditEntry, ...prev]);
    }
    setReviewNotes((prev) => ({ ...prev, [submission.id]: '' }));
    setFeedback(`Submission ${submission.id} moved to "${nextStatus}".`);
  }

  function handleRunIngestion() {
    if (!canIngest) {
      setFeedback('Switch preview role to Editor or Maintainer to run batch ingestion.');
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(ingestText);
    } catch (err) {
      setIngestReport({ parseError: `Invalid JSON: ${err.message}` });
      setFeedback('Batch ingestion failed: invalid JSON syntax.');
      return;
    }
    const records = Array.isArray(parsed) ? parsed : [parsed];
    const result = ingestBatch(catalog, records);
    setCatalog(result.catalog);
    setIngestReport(result);
    setAuditLog((prev) => [
      createAuditEntry({
        actorRole: activeRole,
        action: 'batch_ingestion',
        targetId: `batch-${records.length}`,
        reason: `Inserted ${result.report.inserted.length}, updated ${result.report.updated.length}, skipped ${result.report.skippedDuplicates.length}, rejected ${result.report.rejected.length}.`,
      }),
      ...prev,
    ]);
    setFeedback(
      `Ingestion complete: ${result.report.inserted.length} inserted, ${result.report.updated.length} updated (version archived), ${result.report.skippedDuplicates.length} duplicate(s) skipped, ${result.report.rejected.length} rejected.`,
    );
  }

  function handleResetDemo() {
    clearMapState('default');
    const fresh = createInitialState();
    setCatalog(fresh.catalog);
    setAuditLog(fresh.auditLog);
    setFilters(DEFAULT_FILTERS);
    setIngestReport(null);
    setFeedback('Reset local sandbox back to the illustrative v1.0.0 seed catalog.');
  }

  return (
    <div className="section ieu-map">
      <div className="container">
        <Link className="ieu-back-link" to="/learn">
          &larr; Back to civic learning &amp; transparency tools
        </Link>

        <header className="ieu-header">
          <p className="ieu-kicker">
            Civic Accountability Map &middot; Schema v{SCHEMA_VERSION} &middot; Reference date {enriched.asOfDate}
          </p>
          <h1>Public Government Industrial Estate Common Utility Service &amp; Maintenance Accountability Map</h1>
          <p className="ieu-lead">
            Estate-level responsibility map connecting shared industrial roads, stormwater drainage,
            street lighting, water supply, CETP/waste systems, fire hydrants, and common facilities
            to managing agencies, maintenance contracts, timestamped outage notices, and complaint routes.
          </p>
        </header>

        <div className="ieu-callout ieu-callout--scope" role="note">
          <strong>Out-of-scope notice &amp; privacy guarantee:</strong> This tool provides public civic
          reference information only. It issues <strong>no official certification</strong>, makes{' '}
          <strong>no legal entitlement decision</strong>, and executes{' '}
          <strong>no automatic government transaction</strong>. Private business, tenant, plot-allottee,
          GSTIN, CIN, and personal contact data are <strong>never collected</strong>. Seed records use
          real <code>.gov.in</code>/<code>.nic.in</code> agency portals for illustration — verify live
          notices directly on the linked official portal.
        </div>

        <div className="ieu-legend" aria-label="Data layer legend">
          <strong>Data Layers:</strong>
          {DATA_LAYERS.map((layer) => (
            <LayerBadge key={layer} layer={layer} />
          ))}
        </div>

        <div className="ieu-toolbar" role="region" aria-label="Role preview and export controls">
          <div className="ieu-toolbar-group">
            <div className="ieu-field">
              <label htmlFor="ieu-role-select">Role Preview (client-side only)</label>
              <select
                id="ieu-role-select"
                className="ieu-select"
                value={activeRole}
                onChange={(e) => setActiveRole(resolveRole(e.target.value))}
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_META[r].label}
                  </option>
                ))}
              </select>
            </div>
            <span className="ieu-pill">Storage: {storageMode} (local only)</span>
          </div>

          <div className="ieu-toolbar-group">
            {canExportCommunity && (
              <label style={{ fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                <input
                  type="checkbox"
                  checked={includeCommunityInExport}
                  onChange={(e) => setIncludeCommunityInExport(e.target.checked)}
                />
                Include unverified community reports in JSON
              </label>
            )}
            <button type="button" className="ieu-btn" onClick={handleExportJson}>
              Export JSON
            </button>
            <button type="button" className="ieu-btn" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button type="button" className="ieu-btn" onClick={handleExportText}>
              Export Accessible Text
            </button>
            <button type="button" className="ieu-btn ieu-btn--danger" onClick={handleResetDemo}>
              Reset Sandbox
            </button>
          </div>
        </div>

        {feedback && (
          <div className="ieu-status-banner" role="status" aria-live="polite">
            {feedback}
          </div>
        )}

        <section className="ieu-summary-grid" aria-label="Derived accountability summary">
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Common Utility Assets [DERIVED]</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.assetsTotal}</span>
          </div>
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Active Interruptions</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.activeInterruptions}</span>
          </div>
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Planned Outages</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.plannedOutages}</span>
          </div>
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Conflicting Records</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.conflictGroups}</span>
          </div>
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Stale / Unverified Status</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.staleOrUnknownAssets}</span>
          </div>
          <div className="ieu-stat-card">
            <span className="ieu-stat-card__label">Official Documents</span>
            <span className="ieu-stat-card__value">{enriched.healthSummary.documentsTotal}</span>
          </div>
        </section>

        <div className="ieu-tabs" role="tablist" aria-label="Utility accountability map views">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              className="ieu-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {(activeTab === 'map' || activeTab === 'compare') && (
          <section className="ieu-filters" aria-label="Search and filter utility assets">
            <div className="ieu-field">
              <label htmlFor="ieu-search">Search assets, estates, agencies, contracts</label>
              <input
                id="ieu-search"
                type="search"
                className="ieu-input"
                placeholder="e.g. Chakan, water, MIDC, PCMC"
                value={filters.query}
                onChange={(e) => updateFilter('query', e.target.value)}
              />
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-state">State</label>
              <select
                id="ieu-state"
                className="ieu-select"
                value={filters.state}
                onChange={(e) => updateFilter('state', e.target.value)}
              >
                <option value="all">All states</option>
                {states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-estate">Industrial Estate</label>
              <select
                id="ieu-estate"
                className="ieu-select"
                value={filters.locationId}
                onChange={(e) => updateFilter('locationId', e.target.value)}
              >
                <option value="all">All estates</option>
                {(catalog.locations || []).map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-category">Utility Category</label>
              <select
                id="ieu-category"
                className="ieu-select"
                value={filters.category}
                onChange={(e) => updateFilter('category', e.target.value)}
              >
                <option value="all">All categories</option>
                {UTILITY_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {UTILITY_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-service-status">Service Status</label>
              <select
                id="ieu-service-status"
                className="ieu-select"
                value={filters.serviceStatus}
                onChange={(e) => updateFilter('serviceStatus', e.target.value)}
              >
                <option value="all">All statuses</option>
                {SERVICE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {SERVICE_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-authority">Managing Authority</label>
              <select
                id="ieu-authority"
                className="ieu-select"
                value={filters.authorityId}
                onChange={(e) => updateFilter('authorityId', e.target.value)}
              >
                <option value="all">All agencies</option>
                {(catalog.authorities || []).map((auth) => (
                  <option key={auth.id} value={auth.id}>
                    {auth.shortCode} — {auth.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-health">Source Health</label>
              <select
                id="ieu-health"
                className="ieu-select"
                value={filters.healthStatus}
                onChange={(e) => updateFilter('healthStatus', e.target.value)}
              >
                <option value="all">All health states</option>
                {SOURCE_HEALTH_STATUSES.map((hs) => (
                  <option key={hs} value={hs}>
                    {hs.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field">
              <label htmlFor="ieu-period">Reporting Period</label>
              <select
                id="ieu-period"
                className="ieu-select"
                value={filters.periodId}
                onChange={(e) => updateFilter('periodId', e.target.value)}
              >
                <option value="all">All periods</option>
                {(catalog.reportingPeriods || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="ieu-field" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="ieu-btn"
                onClick={() => setFilters(DEFAULT_FILTERS)}
              >
                Clear Filters ({filteredAssets.length}/{enriched.enrichedAssets.length} shown)
              </button>
            </div>
          </section>
        )}

        {activeTab === 'map' && (
          <section id="panel-map" role="tabpanel" aria-labelledby="tab-map">
            {filteredAssets.length === 0 ? (
              <div className="ieu-empty">
                <p>No common utility assets match the current filters.</p>
                <button type="button" className="ieu-btn" onClick={() => setFilters(DEFAULT_FILTERS)}>
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="ieu-card-grid">
                {filteredAssets.map((asset) => {
                  const d = asset.derived;
                  return (
                    <article key={asset.id} className="ieu-card">
                      <header className="ieu-card__header">
                        <div className="ieu-card__meta">
                          <LayerBadge layer={asset.dataLayer} />
                          <StatusPill status={asset.serviceStatus} />
                          <HealthPill status={d.health.status} />
                        </div>
                        <h2 className="ieu-card__title">{asset.name}</h2>
                        <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary, #475569)' }}>
                          {d.location?.name} ({d.location?.estateCode}) &middot; {d.location?.district}, {d.location?.state}
                        </span>
                      </header>

                      {d.conflicts.length > 0 && (
                        <div className="ieu-callout ieu-callout--danger" role="alert">
                          <strong>Conflict detected [DERIVED]:</strong>{' '}
                          {d.conflicts.map((c) => c.summary).join(' ')}
                        </div>
                      )}

                      {d.interruption.isStale && (
                        <div className="ieu-callout ieu-callout--warn">
                          <strong>Stale / missing status notice:</strong> {d.interruption.note}
                        </div>
                      )}

                      <dl className="ieu-kv">
                        <dt>Category</dt>
                        <dd>{d.categoryLabel}</dd>
                        <dt>Managing Agency</dt>
                        <dd>
                          <strong>{d.authority?.shortCode}</strong> — {d.authority?.name}
                          {d.secondaryAuthority && (
                            <div>
                              <em>Handoff / Secondary:</em> {d.secondaryAuthority.shortCode} ({d.secondaryAuthority.name})
                            </div>
                          )}
                        </dd>
                        <dt>Status Timestamp</dt>
                        <dd>
                          <span className="ieu-mono">{asset.statusUpdatedAt || 'Missing'}</span>
                          <div><small>{d.interruption.note}</small></div>
                        </dd>
                        <dt>Maintenance Contract</dt>
                        <dd>
                          {d.contractDoc ? (
                            <>
                              <div>{d.contractDoc.contractSummary?.contractCode}</div>
                              <small>
                                SLA: {d.contractDoc.contractSummary?.slaHours}h &middot; Ends:{' '}
                                {d.contractDoc.contractSummary?.endDate} &middot;{' '}
                                {formatInr(d.contractDoc.contractSummary?.contractValueInr)}
                              </small>
                            </>
                          ) : (
                            <span>No active maintenance contract linked yet</span>
                          )}
                        </dd>
                        <dt>Outage Notices</dt>
                        <dd>
                          {d.outageDocs.length === 0 ? (
                            'None linked'
                          ) : (
                            <ul style={{ margin: 0, paddingLeft: '1rem' }}>
                              {d.outageDocs.map((o) => (
                                <li key={o.id}>
                                  {o.title}{' '}
                                  <small>
                                    (Reported: {o.outageSummary?.reportedAt}; Est. restore:{' '}
                                    {o.outageSummary?.expectedRestorationAt || 'Not stated'})
                                  </small>
                                </li>
                              ))}
                            </ul>
                          )}
                        </dd>
                        <dt>Complaint Route</dt>
                        <dd>
                          <div>{asset.complaintRoute?.channelName}</div>
                          <div>
                            Helpline: <strong>{asset.complaintRoute?.helpline}</strong> &middot; Target SLA:{' '}
                            {asset.slaTargetHours}h
                          </div>
                          <div>
                            Escalation: {asset.complaintRoute?.escalationLevel}
                          </div>
                          <a href={asset.complaintRoute?.portalUrl} target="_blank" rel="noreferrer">
                            Official complaint portal
                          </a>
                        </dd>
                        <dt>Last Verified</dt>
                        <dd>{asset.provenance?.lastVerifiedAt || 'Missing'}</dd>
                      </dl>

                      <details className="ieu-details">
                        <summary>Source Provenance, Retrieval Timestamp &amp; Checksum</summary>
                        <dl className="ieu-kv" style={{ marginTop: '0.45rem' }}>
                          <dt>Source Name</dt>
                          <dd>{asset.provenance?.sourceName}</dd>
                          <dt>Official URL</dt>
                          <dd>
                            <a href={asset.provenance?.sourceUrl} target="_blank" rel="noreferrer">
                              {asset.provenance?.sourceUrl}
                            </a>
                          </dd>
                          <dt>Published / Retrieved</dt>
                          <dd>
                            {asset.provenance?.publishedAt} /{' '}
                            <span className="ieu-mono">{asset.provenance?.retrievedAt}</span>
                          </dd>
                          <dt>Version / Status</dt>
                          <dd>
                            v{asset.provenance?.documentVersion} ({asset.provenance?.retrievalStatus})
                          </dd>
                          <dt>SHA-256 Checksum</dt>
                          <dd className="ieu-mono">{asset.provenance?.checksumSha256 || 'Missing'}</dd>
                          <dt>Health Note</dt>
                          <dd>{d.health.reason}</dd>
                        </dl>
                      </details>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {activeTab === 'timeline' && (
          <section id="panel-timeline" role="tabpanel" aria-labelledby="tab-timeline" className="ieu-section-stack">
            <div className="ieu-callout ieu-callout--info">
              <LayerBadge layer="derived" /> Chronological timeline combining official orders,
              maintenance contracts, timestamped outage notices, corrigenda, withdrawals, and
              superseded <code>archivedHistory</code> versions.
            </div>
            <ul className="ieu-timeline">
              {timelineEvents.map((ev) => {
                const isOutage = ev.kind === 'outage_notice' || ev.kind === 'service_status' || ev.kind === 'corrigendum';
                const isArchived = ev.kind === 'archived_version';
                return (
                  <li
                    key={ev.id}
                    className={`ieu-timeline__item ${isOutage ? 'ieu-timeline__item--outage' : ''} ${isArchived ? 'ieu-timeline__item--archived' : ''}`}
                  >
                    <div className="ieu-card__meta" style={{ marginBottom: '0.3rem' }}>
                      <LayerBadge layer={ev.dataLayer} />
                      <span className="ieu-pill">{ev.kindLabel}</span>
                      <span className="ieu-mono">{ev.date}</span>
                      <span className="ieu-pill">v{ev.version}</span>
                      <HealthPill status={ev.healthStatus} />
                    </div>
                    <strong>{ev.title}</strong>
                    <p style={{ margin: '0.25rem 0' }}>{ev.detail}</p>
                    <small>
                      {ev.estateName} ({ev.estateCode}) &middot; Agency: {ev.authorityName} &middot;
                      Last verified: {ev.lastVerifiedAt || 'Missing'} &middot;{' '}
                      <a href={ev.sourceUrl} target="_blank" rel="noreferrer">Official source</a>
                      {ev.archivedCount > 0 ? ` · ${ev.archivedCount} archived prior version(s)` : ''}
                    </small>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {activeTab === 'compare' && (
          <section id="panel-compare" role="tabpanel" aria-labelledby="tab-compare">
            <div className="ieu-callout ieu-callout--info">
              <LayerBadge layer="derived" /> Sortable estate-by-estate comparison matrix. Click any
              column heading to sort. Every row links back to its official source and last-verified date.
            </div>
            <div className="ieu-table-wrap">
              <table className="ieu-table">
                <caption>Common utility responsibility and maintenance SLA comparison ({comparisonRows.length} assets)</caption>
                <thead>
                  <tr>
                    {[
                      ['estateName', 'Estate'],
                      ['state', 'State'],
                      ['category', 'Category'],
                      ['assetName', 'Common Asset'],
                      ['primaryAuthority', 'Primary Agency'],
                      ['secondaryAuthority', 'Handoff'],
                      ['serviceStatus', 'Status'],
                      ['statusUpdatedAt', 'Status Timestamp'],
                      ['slaTargetHours', 'SLA (h)'],
                      ['contractCode', 'Contract'],
                      ['healthStatus', 'Health'],
                      ['lastVerifiedAt', 'Last Verified'],
                    ].map(([key, label]) => (
                      <th key={key} scope="col">
                        <button type="button" onClick={() => toggleSort(key)}>
                          {label} {sortConfig.key === key ? (sortConfig.dir === 'asc' ? '▲' : '▼') : ''}
                        </button>
                      </th>
                    ))}
                    <th scope="col">Complaint &amp; Source</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.id}>
                      <td>{row.estateName}</td>
                      <td>{row.state}</td>
                      <td>{row.category}</td>
                      <td>{row.assetName}</td>
                      <td><strong>{row.primaryAuthority}</strong></td>
                      <td>{row.secondaryAuthority}</td>
                      <td>{row.serviceStatus}</td>
                      <td className="ieu-mono">{row.statusUpdatedAt}</td>
                      <td>{row.slaTargetHours}</td>
                      <td>{row.contractCode}</td>
                      <td><HealthPill status={row.healthStatus} /></td>
                      <td>{row.lastVerifiedAt}</td>
                      <td>
                        <div>
                          <a href={row.complaintPortal} target="_blank" rel="noreferrer">
                            Complaint portal
                          </a>
                        </div>
                        <div>
                          <a href={row.sourceUrl} target="_blank" rel="noreferrer">
                            Source URL
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'health' && (
          <section id="panel-health" role="tabpanel" aria-labelledby="tab-health" className="ieu-section-stack">
            <div className="ieu-panel">
              <h2>
                Active Contradictions &amp; Conflicting Official Records <LayerBadge layer="derived" />
              </h2>
              {enriched.conflicts.length === 0 ? (
                <p>No conflicting active official records detected.</p>
              ) : (
                enriched.conflicts.map((conflict) => (
                  <article key={conflict.groupKey} className="ieu-callout ieu-callout--danger">
                    <h3 style={{ margin: '0 0 0.35rem' }}>Group: {conflict.groupKey}</h3>
                    <p style={{ margin: '0 0 0.5rem' }}>{conflict.summary}</p>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem' }}>
                      {conflict.fields.map((f) => (
                        <li key={f.field}>
                          <strong>{f.field}</strong>: {f.values.map((v) => String(v)).join(' vs ')}
                        </li>
                      ))}
                    </ul>
                    <p style={{ margin: '0.45rem 0 0', fontSize: '0.84rem' }}>
                      Conflicting document IDs: <code>{conflict.documentIds.join(', ')}</code>
                    </p>
                  </article>
                ))
              )}
            </div>

            <div className="ieu-panel">
              <h2>Source-Health Monitoring Matrix</h2>
              <div className="ieu-table-wrap">
                <table className="ieu-table">
                  <caption>Document-level source health, provenance, and version audit</caption>
                  <thead>
                    <tr>
                      <th scope="col">Document</th>
                      <th scope="col">Agency</th>
                      <th scope="col">Version</th>
                      <th scope="col">Retrieval</th>
                      <th scope="col">Health</th>
                      <th scope="col">Last Verified</th>
                      <th scope="col">Reason / Provenance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {enriched.enrichedDocs.map((doc) => (
                      <tr key={doc.id}>
                        <td>{doc.title}</td>
                        <td>{doc.derived.authority?.shortCode || doc.authorityId}</td>
                        <td>v{doc.provenance?.documentVersion}</td>
                        <td>{doc.provenance?.retrievalStatus}</td>
                        <td><HealthPill status={doc.derived.health.status} /></td>
                        <td>{doc.provenance?.lastVerifiedAt}</td>
                        <td>
                          <div>{doc.derived.health.reason}</div>
                          <a href={doc.provenance?.sourceUrl} target="_blank" rel="noreferrer">Official source</a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ieu-panel">
              <h2>Cross-Entity Referential &amp; Jurisdiction Audit</h2>
              <p>
                Status:{' '}
                <strong>{enriched.referentialAudit.ok ? 'PASS (0 integrity errors)' : 'FAIL'}</strong>{' '}
                &middot; Assets checked: {enriched.referentialAudit.summary.assetCount} &middot; Documents checked:{' '}
                {enriched.referentialAudit.summary.documentCount}
              </p>
              {enriched.referentialAudit.issues.length > 0 && (
                <ul>
                  {enriched.referentialAudit.issues.map((issue, idx) => (
                    <li key={`${issue.entityId}-${idx}`}>
                      [{issue.severity}] {issue.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'review' && (
          <section id="panel-review" role="tabpanel" aria-labelledby="tab-review" className="ieu-section-stack">
            <div className="ieu-two-col">
              <div className="ieu-panel">
                <h2>
                  Submit Sanitized Correction or Outage Update{' '}
                  <LayerBadge layer="community_submitted" />
                </h2>
                <p style={{ fontSize: '0.88rem' }}>
                  Do <strong>not</strong> include private business names, GSTIN, CIN, plot numbers,
                  personal phone numbers, or emails. Automatic screening redacts detected sensitive
                  patterns and flags the report for editorial review.
                </p>
                <form onSubmit={handleSubmitCorrection} className="ieu-section-stack">
                  <div className="ieu-field">
                    <label htmlFor="sub-type">Report Type</label>
                    <select
                      id="sub-type"
                      className="ieu-select"
                      value={subType}
                      onChange={(e) => setSubType(e.target.value)}
                    >
                      {SUBMISSION_TYPES.map((t) => (
                        <option key={t} value={t}>
                          {t.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ieu-field">
                    <label htmlFor="sub-target">Public Asset / Document ID</label>
                    <select
                      id="sub-target"
                      className="ieu-select"
                      value={subTargetId}
                      onChange={(e) => setSubTargetId(e.target.value)}
                    >
                      {(catalog.assets || []).map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.id} — {a.name}
                        </option>
                      ))}
                      {(catalog.documents || []).map((doc) => (
                        <option key={doc.id} value={doc.id}>
                          {doc.id} — {doc.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="ieu-field">
                    <label htmlFor="sub-estate">Estate Code (optional)</label>
                    <input
                      id="sub-estate"
                      className="ieu-input"
                      value={subEstateCode}
                      onChange={(e) => setSubEstateCode(e.target.value)}
                      placeholder="e.g. IN-MH-PNQ-BHOSARI"
                    />
                  </div>
                  <div className="ieu-field">
                    <label htmlFor="sub-summary">Sanitized Summary</label>
                    <textarea
                      id="sub-summary"
                      rows={4}
                      className="ieu-textarea"
                      value={subSummary}
                      onChange={(e) => setSubSummary(e.target.value)}
                      placeholder="Describe the agency handover mismatch, broken source link, or public outage update without private business data."
                    />
                  </div>
                  {redactionPreview && redactionPreview.redactions.length > 0 && (
                    <div className="ieu-callout ieu-callout--warn" role="status">
                      <strong>Sensitive data detected — will be redacted &amp; auto-flagged:</strong>
                      <div>{redactionPreview.sanitized}</div>
                    </div>
                  )}
                  <div className="ieu-field">
                    <label htmlFor="sub-url">Official Evidence URL (.gov.in / .nic.in, optional)</label>
                    <input
                      id="sub-url"
                      type="url"
                      className="ieu-input"
                      value={subEvidenceUrl}
                      onChange={(e) => setSubEvidenceUrl(e.target.value)}
                      placeholder="https://www.midcindia.gov.in/..."
                    />
                  </div>
                  <button type="submit" className="ieu-btn ieu-btn--primary">
                    Queue for Editorial Review
                  </button>
                </form>
              </div>

              <div className="ieu-panel">
                <h2>Editorial Review Queue</h2>
                {!canViewQueue ? (
                  <p>
                    Current role (<strong>{ROLE_META[activeRole].label}</strong>) does not have queue
                    visibility. Switch the preview role to <strong>Contributor</strong>,{' '}
                    <strong>Editorial Reviewer</strong>, <strong>Editor</strong>, or{' '}
                    <strong>Maintainer</strong> to inspect and triage sanitized reports.
                  </p>
                ) : (
                  <div className="ieu-section-stack">
                    {(catalog.communitySubmissions || []).map((sub) => {
                      const nextOptions = REVIEW_TRANSITIONS[sub.status] || [];
                      return (
                        <article key={sub.id} className="ieu-card">
                          <div className="ieu-card__meta">
                            <LayerBadge layer="community_submitted" />
                            <span className="ieu-pill">{sub.status.replace(/_/g, ' ')}</span>
                            <span className="ieu-pill">{sub.submissionType.replace(/_/g, ' ')}</span>
                          </div>
                          <div>
                            <strong>Target:</strong> <code>{sub.targetRecordId}</code> ({sub.estateCode || 'unspecified'})
                          </div>
                          <p style={{ margin: '0.2rem 0' }}>{sub.summarySanitized}</p>
                          {sub.evidenceUrl && (
                            <a href={sub.evidenceUrl} target="_blank" rel="noreferrer">
                              Evidence URL
                            </a>
                          )}
                          {sub.reviewNote && (
                            <small>
                              <strong>Latest editorial note:</strong> {sub.reviewNote}
                            </small>
                          )}
                          {canTriage && nextOptions.length > 0 && (
                            <div className="ieu-section-stack" style={{ gap: '0.45rem' }}>
                              <input
                                type="text"
                                className="ieu-input"
                                aria-label={`Editorial rationale for ${sub.id}`}
                                placeholder="Redacted editorial rationale..."
                                value={reviewNotes[sub.id] || ''}
                                onChange={(e) =>
                                  setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                                }
                              />
                              <div className="ieu-toolbar-group">
                                {nextOptions.map((ns) => (
                                  <button
                                    key={ns}
                                    type="button"
                                    className="ieu-btn"
                                    onClick={() => handleReviewTransition(sub, ns)}
                                  >
                                    Move to {ns.replace(/_/g, ' ')}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {canViewAudit && (
              <div className="ieu-panel">
                <h3>Editorial &amp; Ingestion Audit Log</h3>
                <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.85rem' }}>
                  {auditLog.slice(0, 20).map((entry) => (
                    <li key={entry.id}>
                      <span className="ieu-mono">{entry.timestamp}</span> &middot;{' '}
                      <strong>{entry.actorRole}</strong> &middot; <code>{entry.action}</code> &middot;{' '}
                      {entry.targetId} — {entry.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {activeTab === 'ingest' && (
          <section id="panel-ingest" role="tabpanel" aria-labelledby="tab-ingest" className="ieu-section-stack">
            <div className="ieu-panel">
              <h2>Batch Ingestion Validator &amp; Version Archival Sandbox</h2>
              <p>
                Paste one or more normalized v1.0.0 (or legacy v0.9.0) JSON records to test schema
                validation, forbidden private-business-key rejection, SHA-256 checksum sealing,
                duplicate detection, and automatic <code>archivedHistory</code> versioning.
              </p>
              {!canIngest && (
                <div className="ieu-callout ieu-callout--warn">
                  Switch the role preview to <strong>Editor</strong> or <strong>Maintainer</strong> to
                  execute batch ingestion.
                </div>
              )}
              <div className="ieu-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="ieu-ingest-json">JSON Payload (object or array)</label>
                <textarea
                  id="ieu-ingest-json"
                  rows={14}
                  className="ieu-textarea ieu-mono"
                  value={ingestText}
                  onChange={(e) => setIngestText(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="ieu-btn ieu-btn--primary"
                onClick={handleRunIngestion}
                disabled={!canIngest}
              >
                Validate &amp; Ingest Batch
              </button>

              {ingestReport && (
                <div className="ieu-callout ieu-callout--info" style={{ marginTop: '0.9rem' }}>
                  {ingestReport.parseError ? (
                    <p>{ingestReport.parseError}</p>
                  ) : (
                    <>
                      <strong>Ingestion Result</strong>
                      <ul>
                        <li>Inserted: {ingestReport.report.inserted.length}</li>
                        <li>Updated (prior version archived): {ingestReport.report.updated.length}</li>
                        <li>Skipped exact duplicates: {ingestReport.report.skippedDuplicates.length}</li>
                        <li>Rejected: {ingestReport.report.rejected.length}</li>
                      </ul>
                      {ingestReport.report.rejected.length > 0 && (
                        <ul>
                          {ingestReport.report.rejected.map((r) => (
                            <li key={r.id}>
                              <strong>{r.id}</strong>: {r.errors.join(' ')}
                            </li>
                          ))}
                        </ul>
                      )}
                      {ingestReport.report.diffs.length > 0 && (
                        <div>
                          <strong>Version Diffs:</strong>
                          <ul>
                            {ingestReport.report.diffs.map((diff) => (
                              <li key={diff.nextId}>
                                {diff.priorId} &rarr; {diff.nextId}:{' '}
                                {diff.changes.map((c) => `${c.field} (${c.changeType})`).join(', ')}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'governance' && (
          <section id="panel-governance" role="tabpanel" aria-labelledby="tab-governance" className="ieu-section-stack">
            <div className="ieu-panel">
              <h2>Privacy, Security &amp; Retention Policy</h2>
              <div className="ieu-table-wrap">
                <table className="ieu-table">
                  <caption>Data handling and retention guarantees for Issue #5632</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data Category</th>
                      <th scope="col">Storage</th>
                      <th scope="col">Retention Window</th>
                      <th scope="col">Rationale</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RETENTION_POLICY.map((row) => (
                      <tr key={row.category}>
                        <td><strong>{row.category}</strong></td>
                        <td>{row.storage}</td>
                        <td>{row.retention}</td>
                        <td>{row.rationale}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="ieu-panel">
              <h2>Security Controls &amp; Maintainer Correction Workflow</h2>
              <ul>
                <li>
                  <strong>Zero private business data:</strong> Ingestion and exports reject/strip
                  <code>gstin</code>, <code>cin</code>, <code>pan</code>, <code>udyamNumber</code>,{' '}
                  <code>tenantName</code>, <code>plotAllottee</code>, <code>privatePlotNo</code>,{' '}
                  <code>turnoverInr</code>, and personal contact fields.
                </li>
                <li>
                  <strong>Formula-safe &amp; XSS-safe:</strong> CSV exports neutralize spreadsheet
                  formula prefixes (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>);
                  React rendering uses zero <code>dangerouslySetInnerHTML</code> or raw HTML injection.
                </li>
                <li>
                  <strong>Client-side RBAC preview only:</strong> Production deployments must enforce
                  editorial permissions from server-verified identity claims.
                </li>
                <li>
                  <strong>Correction workflow:</strong> Contributors submit sanitized reports &rarr;
                  automated sensitive-disclosure screening redacts private patterns &rarr; editorial
                  reviewer verifies the official circular &rarr; confirmed changes are ingested as a
                  new semver version with SHA-256 checksum while prior versions move to{' '}
                  <code>archivedHistory</code>.
                </li>
              </ul>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
