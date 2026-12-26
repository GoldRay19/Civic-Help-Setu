/**
 * @file MunicipalDrainageOutfallDirectory.jsx
 * @description Mapped responsibility directory for public municipal drainage projects, outfalls,
 * cross-ward/cross-agency maintenance segments, published maintenance plans, source provenance,
 * freshness/conflict monitoring, accessible exports, and editorial review (#5629).
 */

import { useMemo, useState } from 'react';
import {
  ASSET_TYPES,
  ASSET_TYPE_LABELS,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  JURISDICTION_BASES,
  JURISDICTION_BASIS_LABELS,
  OUT_OF_SCOPE_NOTICE,
  diffRecordVersions,
  migrateRecordToCurrentVersion,
} from './schemas.js';
import {
  DIRECTORY_REFERENCE_DATE,
  LEGACY_SAMPLE_V09,
  buildSeedCatalog,
} from './catalog.js';
import {
  ingestRecords,
  verifyDocumentChecksum,
} from './ingestion.js';
import {
  REVIEW_TRANSITIONS,
  SUBMISSION_TYPES,
  buildAccessibleTextExport,
  buildSafeCsvExport,
  buildSafeJsonExport,
  createCommunitySubmission,
  screenAndRedactText,
  transitionSubmissionStatus,
} from './privacy.js';
import {
  buildComparisonMatrix,
  buildCorridorGroups,
  buildDirectorySummary,
  buildDirectoryTimeline,
  buildEnrichedAssetRows,
  filterAssetRows,
  getAllWardOptions,
  matchJurisdiction,
} from './directoryEngine.js';
import { loadDirectoryState, saveDirectoryState } from './storage.js';
import './directory.css';

const TABS = [
  { id: 'directory', label: 'Responsibility Map & Directory' },
  { id: 'compare', label: 'Comparison Table' },
  { id: 'timeline', label: 'Timelines & Revisions' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'review', label: 'Editorial Review & Corrections' },
];

function formatDateLabel(iso) {
  if (!iso) return 'Missing';
  return String(iso).slice(0, 10);
}

function getLayerBadgeClass(layer) {
  if (layer === DATA_LAYERS.OFFICIAL) return 'mdod-badge mdod-badge--official';
  if (layer === DATA_LAYERS.COMMUNITY) return 'mdod-badge mdod-badge--community';
  return 'mdod-badge mdod-badge--derived';
}

function getHealthBadgeClass(status) {
  if (status === 'healthy') return 'mdod-badge mdod-badge--official';
  if (status === 'broken' || status === 'conflicting') return 'mdod-badge mdod-badge--danger';
  if (status === 'stale' || status === 'aging' || status === 'missing') return 'mdod-badge mdod-badge--warn';
  return 'mdod-badge mdod-badge--neutral';
}

function getCardAccentClass(classificationCode) {
  if (classificationCode === 'inferred_boundary') return 'mdod-asset-card mdod-asset-card--inferred';
  if (classificationCode === 'disputed_overlap') return 'mdod-asset-card mdod-asset-card--disputed';
  if (classificationCode === 'unassigned_missing') return 'mdod-asset-card mdod-asset-card--missing';
  return 'mdod-asset-card mdod-asset-card--official';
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

function buildInitialCatalogState() {
  const seed = buildSeedCatalog();
  const persisted = loadDirectoryState('default');
  if (!persisted.state) {
    return {
      submissions: seed.communitySubmissions,
      storageMode: persisted.storageMode,
    };
  }
  return {
    submissions: Array.isArray(persisted.state.submissions)
      ? persisted.state.submissions
      : seed.communitySubmissions,
    storageMode: persisted.storageMode,
  };
}

export default function MunicipalDrainageOutfallDirectory() {
  const seedCatalog = useMemo(() => buildSeedCatalog(), []);
  const initialSaved = useMemo(() => buildInitialCatalogState(), []);

  const [activeTab, setActiveTab] = useState('directory');
  const [submissions, setSubmissions] = useState(initialSaved.submissions);
  const [storageMode, setStorageMode] = useState(initialSaved.storageMode);

  // Filters
  const [query, setQuery] = useState('');
  const [dataLayerFilter, setDataLayerFilter] = useState('all');
  const [basisFilter, setBasisFilter] = useState('all');
  const [assetTypeFilter, setAssetTypeFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [wardFilter, setWardFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [reportingPeriodFilter, setReportingPeriodFilter] = useState('all');
  const [crossBoundaryOnly, setCrossBoundaryOnly] = useState(false);
  const [conflictsOnly, setConflictsOnly] = useState(false);

  // Jurisdiction matcher
  const [matchWard, setMatchWard] = useState('');
  const [matchQuery, setMatchQuery] = useState('');

  // Comparison selection
  const [selectedCompareIds, setSelectedCompareIds] = useState([
    'asset-trunk-c1-west',
    'asset-sec-w22-w23',
    'asset-interceptor-rail-c3',
  ]);

  // Export preview
  const [includeCommunityInExport, setIncludeCommunityInExport] = useState(false);
  const [exportPreview, setExportPreview] = useState(null);

  // Ingestion tester
  const [ingestPayloadText, setIngestPayloadText] = useState(() =>
    JSON.stringify(
      [
        {
          id: 'doc-plan-c1-desilt-2026-dup',
          entityType: 'document',
          dataLayer: 'official',
          logicalSeriesId: 'series-plan-c1-desilt',
          title: 'Western Catchment Pre-Monsoon & Monsoon Desilting Plan 2026–27',
          documentType: 'desilting_schedule',
          referenceNumber: 'SWD/PLAN/2026/W1-09',
          issuingAuthorityId: 'auth-bmc-swd',
          reportingPeriodId: 'rp-fy2026-27-pre',
          locationIds: ['loc-zone-west-c1'],
          assetIds: ['asset-outfall-w14-coast'],
          summary: 'Example payload — edit version or add a forbidden key like scadaEndpoint to test validation.',
          effectiveFrom: '2026-03-01',
          effectiveTo: '2026-09-30',
          status: 'current',
          provenance: {
            sourceName: 'ULB Annual Desilting Programme Portal',
            sourceUrl: 'https://portal.mcgm.gov.in/swd/plans/2026/western-catchment-v2',
            publishedAt: '2026-06-01T00:00:00Z',
            retrievedAt: '2026-12-24T09:00:00Z',
            lastVerifiedAt: '2026-12-24T09:00:00Z',
            documentVersion: '1.3.0',
            retrievalStatus: 'ok',
          },
        },
      ],
      null,
      2,
    ),
  );
  const [ingestReport, setIngestReport] = useState(null);

  // Correction submission form
  const [subType, setSubType] = useState('responsibility_correction');
  const [subTargetId, setSubTargetId] = useState('asset-sec-w22-w23');
  const [subSummary, setSubSummary] = useState('');
  const [subDetails, setSubDetails] = useState('');
  const [subSourceUrl, setSubSourceUrl] = useState('');
  const [subMessage, setSubMessage] = useState('');

  // Editorial review rationale state per submission
  const [reviewRationales, setReviewRationales] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState('');

  const catalog = useMemo(
    () => ({
      ...seedCatalog,
      communitySubmissions: submissions,
    }),
    [seedCatalog, submissions],
  );

  const wardOptions = useMemo(() => getAllWardOptions(catalog), [catalog]);
  const allRows = useMemo(
    () => buildEnrichedAssetRows(catalog, DIRECTORY_REFERENCE_DATE),
    [catalog],
  );

  const filteredRows = useMemo(
    () =>
      filterAssetRows(allRows, {
        query,
        dataLayer: dataLayerFilter,
        jurisdictionBasis: basisFilter,
        assetType: assetTypeFilter,
        authorityId: authorityFilter,
        ward: wardFilter,
        healthStatus: healthFilter,
        reportingPeriodId: reportingPeriodFilter,
        crossBoundaryOnly,
        conflictsOnly,
      }),
    [
      allRows,
      query,
      dataLayerFilter,
      basisFilter,
      assetTypeFilter,
      authorityFilter,
      wardFilter,
      healthFilter,
      reportingPeriodFilter,
      crossBoundaryOnly,
      conflictsOnly,
    ],
  );

  const summary = useMemo(
    () => buildDirectorySummary(allRows, catalog, DIRECTORY_REFERENCE_DATE),
    [allRows, catalog],
  );

  const corridorGroups = useMemo(
    () => buildCorridorGroups(filteredRows),
    [filteredRows],
  );

  const timelineEvents = useMemo(
    () => buildDirectoryTimeline(catalog),
    [catalog],
  );

  const comparisonMatrix = useMemo(
    () => buildComparisonMatrix(allRows, selectedCompareIds),
    [allRows, selectedCompareIds],
  );

  const matcherResult = useMemo(() => {
    if (!matchWard && !matchQuery.trim()) return null;
    return matchJurisdiction(allRows, { ward: matchWard, query: matchQuery });
  }, [allRows, matchWard, matchQuery]);

  const liveRedactionPreview = useMemo(
    () => screenAndRedactText(`${subSummary}\n${subDetails}`),
    [subSummary, subDetails],
  );

  const migrationDemo = useMemo(() => {
    const migrated = migrateRecordToCurrentVersion(LEGACY_SAMPLE_V09);
    const diff = diffRecordVersions(LEGACY_SAMPLE_V09, migrated);
    return { migrated, diff };
  }, []);

  function persistSubmissions(nextSubmissions) {
    setSubmissions(nextSubmissions);
    const res = saveDirectoryState('default', { submissions: nextSubmissions });
    setStorageMode(res.storageMode);
  }

  function toggleCompare(assetId) {
    setSelectedCompareIds((prev) =>
      prev.includes(assetId) ? prev.filter((id) => id !== assetId) : [...prev, assetId],
    );
  }

  function resetFilters() {
    setQuery('');
    setDataLayerFilter('all');
    setBasisFilter('all');
    setAssetTypeFilter('all');
    setAuthorityFilter('all');
    setWardFilter('all');
    setHealthFilter('all');
    setReportingPeriodFilter('all');
    setCrossBoundaryOnly(false);
    setConflictsOnly(false);
  }

  function handleExport(format) {
    if (format === 'json') {
      const content = buildSafeJsonExport({
        records: filteredRows.map((r) => r.asset),
        includeCommunity: includeCommunityInExport,
        communitySubmissions: submissions,
        exportedAt: DIRECTORY_REFERENCE_DATE,
      });
      setExportPreview({ format: 'JSON', content });
      triggerDownload('municipal-drainage-directory.json', content, 'application/json');
      return;
    }
    if (format === 'csv') {
      const content = buildSafeCsvExport(filteredRows);
      setExportPreview({ format: 'CSV (CWE-1236 safe)', content });
      triggerDownload('municipal-drainage-directory.csv', content, 'text/csv');
      return;
    }
    const content = buildAccessibleTextExport(filteredRows, DIRECTORY_REFERENCE_DATE);
    setExportPreview({ format: 'Accessible Plain Text', content });
    triggerDownload('municipal-drainage-directory.txt', content, 'text/plain');
  }

  function handleRunIngestionCheck() {
    try {
      const parsed = JSON.parse(ingestPayloadText);
      const batch = Array.isArray(parsed) ? parsed : [parsed];
      const existing = [
        ...catalog.authorities,
        ...catalog.locations,
        ...catalog.reportingPeriods,
        ...catalog.documents,
        ...catalog.assets,
      ];
      const result = ingestRecords(existing, batch);
      setIngestReport({ error: null, result });
    } catch (err) {
      setIngestReport({ error: `Invalid JSON: ${err.message}`, result: null });
    }
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!subSummary.trim()) {
      setSubMessage('Please enter a short summary for the correction or report.');
      return;
    }
    const next = createCommunitySubmission({
      id: `sub-local-${Date.now()}`,
      submissionType: subType,
      targetEntityType: 'asset',
      targetEntityId: subTargetId,
      summary: subSummary,
      details: subDetails,
      proposedSourceUrl: subSourceUrl,
      submittedAt: DIRECTORY_REFERENCE_DATE,
    });
    persistSubmissions([next, ...submissions]);
    setSubSummary('');
    setSubDetails('');
    setSubSourceUrl('');
    setSubMessage(
      next.status === 'flagged_sensitive'
        ? 'Submitted and auto-flagged for redaction because sensitive infrastructure or personal-data patterns were detected. Official records were NOT modified.'
        : 'Submitted to the editorial review queue as [COMMUNITY] draft. Official records were NOT modified.',
    );
  }

  function handleTransition(submissionId, nextStatus) {
    const rationale = reviewRationales[submissionId] || '';
    const current = submissions.find((s) => s.id === submissionId);
    if (!current) return;
    const outcome = transitionSubmissionStatus(current, nextStatus, {
      actorRole: 'editorial_reviewer',
      rationale,
      timestamp: DIRECTORY_REFERENCE_DATE,
    });
    if (!outcome.ok) {
      setReviewFeedback(outcome.error);
      return;
    }
    const nextList = submissions.map((s) => (s.id === submissionId ? outcome.submission : s));
    persistSubmissions(nextList);
    setReviewFeedback(`Updated ${submissionId} to "${nextStatus}". Audit log entry appended.`);
  }

  return (
    <main className="mdod-page" aria-label="Public Municipal Drainage Responsibility Directory">
      <header className="mdod-hero">
        <p className="mdod-eyebrow">Civic-Help-Setu · Issue #5629 · Schema v1.0.0</p>
        <h1>Public Municipal Drainage Project Outfall &amp; Maintenance Responsibility Directory</h1>
        <p className="mdod-subtitle">
          Mapped directory linking public stormwater drainage assets, outfalls, and cross-ward /
          cross-agency maintenance segments to managing agencies, published maintenance plans, source
          provenance, freshness health, and official complaint channels. Illustrative seed records
          demonstrate the schema and workflow — always verify live orders on the linked{' '}
          <code>.gov.in</code> / <code>.nic.in</code> portal.
        </p>

        <div className="mdod-notice-bar" role="note">
          <strong>Out-of-scope &amp; safety notice:</strong> {OUT_OF_SCOPE_NOTICE}
        </div>

        <div className="mdod-legend" aria-label="Data layer legend">
          <span>Data layers:</span>
          <span className="mdod-badge mdod-badge--official">[OFFICIAL] Published government record</span>
          <span className="mdod-badge mdod-badge--derived">[DERIVED] Computed / inferred (not official)</span>
          <span className="mdod-badge mdod-badge--community">[COMMUNITY] Unverified draft for editorial review</span>
          <span className="mdod-badge mdod-badge--neutral">Local sandbox: {storageMode}</span>
        </div>
      </header>

      <section className="mdod-kpis" aria-label="Directory summary metrics">
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">{summary.totalAssets}</div>
          <div className="mdod-kpi-label">Public drainage assets</div>
        </div>
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">{summary.officialConfirmedCount}</div>
          <div className="mdod-kpi-label">Confirmed official basis</div>
        </div>
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">{summary.inferredBoundaryCount}</div>
          <div className="mdod-kpi-label">Inferred boundaries [DERIVED]</div>
        </div>
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">{summary.disputedCount}</div>
          <div className="mdod-kpi-label">Conflicting overlaps</div>
        </div>
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">
            {summary.healthCounts.stale + summary.healthCounts.broken + summary.healthCounts.missing}
          </div>
          <div className="mdod-kpi-label">Stale / broken / missing</div>
        </div>
        <div className="mdod-kpi">
          <div className="mdod-kpi-value">{summary.pendingReviewCount}</div>
          <div className="mdod-kpi-label">Editorial queue items</div>
        </div>
      </section>

      <section className="mdod-matcher" aria-label="Jurisdiction matcher">
        <h2>Quick Jurisdiction Matcher <span className="mdod-badge mdod-badge--derived">[DERIVED]</span></h2>
        <div className="mdod-matcher-grid">
          <label className="mdod-field">
            Ward
            <select
              className="mdod-select"
              value={matchWard}
              onChange={(e) => setMatchWard(e.target.value)}
            >
              <option value="">All wards</option>
              {wardOptions.map((ward) => (
                <option key={ward} value={ward}>
                  {ward}
                </option>
              ))}
            </select>
          </label>
          <label className="mdod-field">
            Outfall / segment / catchment keyword
            <input
              type="search"
              className="mdod-input"
              value={matchQuery}
              onChange={(e) => setMatchQuery(e.target.value)}
              placeholder="e.g., rail, highway, outfall, Ward 47"
            />
          </label>
        </div>
        {matcherResult ? (
          <div className="mdod-matcher-results" aria-live="polite">
            <strong>{matcherResult.totalMatches} matching asset(s):</strong>{' '}
            {matcherResult.officialConfirmed.length} confirmed official,{' '}
            {matcherResult.inferredBoundaries.length} inferred boundary (not official),{' '}
            {matcherResult.disputedOverlaps.length} disputed overlap,{' '}
            {matcherResult.missingAssignments.length} missing assignment.
            {matcherResult.hasUncertainty && (
              <p className="mdod-muted" style={{ margin: '0.35rem 0 0' }}>
                Uncertainty detected — verify managing authority directly with the listed escalation
                offices before filing a formal complaint.
              </p>
            )}
          </div>
        ) : (
          <p className="mdod-muted" style={{ margin: 0 }}>
            Select a ward or enter a segment keyword to separate officially confirmed jurisdiction
            from inferred boundaries, conflicts, and gaps.
          </p>
        )}
      </section>

      <nav className="mdod-tabs" role="tablist" aria-label="Directory views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            className="mdod-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === 'compare' ? ` (${selectedCompareIds.length})` : ''}
          </button>
        ))}
      </nav>

      {activeTab === 'directory' && (
        <section id="panel-directory" role="tabpanel" aria-labelledby="tab-directory">
          <div className="mdod-toolbar" aria-label="Search and filter controls">
            <label className="mdod-field">
              Search directory
              <input
                type="search"
                className="mdod-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search asset, agency, ward, order no."
              />
            </label>
            <label className="mdod-field">
              Data layer
              <select
                className="mdod-select"
                value={dataLayerFilter}
                onChange={(e) => setDataLayerFilter(e.target.value)}
              >
                <option value="all">All layers</option>
                {Object.values(DATA_LAYERS).map((layer) => (
                  <option key={layer} value={layer}>
                    {DATA_LAYER_LABELS[layer]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdod-field">
              Jurisdiction basis
              <select
                className="mdod-select"
                value={basisFilter}
                onChange={(e) => setBasisFilter(e.target.value)}
              >
                <option value="all">All bases</option>
                {JURISDICTION_BASES.map((basis) => (
                  <option key={basis} value={basis}>
                    {JURISDICTION_BASIS_LABELS[basis]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdod-field">
              Asset type
              <select
                className="mdod-select"
                value={assetTypeFilter}
                onChange={(e) => setAssetTypeFilter(e.target.value)}
              >
                <option value="all">All asset types</option>
                {ASSET_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ASSET_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdod-field">
              Agency
              <select
                className="mdod-select"
                value={authorityFilter}
                onChange={(e) => setAuthorityFilter(e.target.value)}
              >
                <option value="all">All agencies</option>
                {catalog.authorities.map((auth) => (
                  <option key={auth.id} value={auth.id}>
                    {auth.shortCode} — {auth.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdod-field">
              Ward
              <select
                className="mdod-select"
                value={wardFilter}
                onChange={(e) => setWardFilter(e.target.value)}
              >
                <option value="all">All wards</option>
                {wardOptions.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
            <label className="mdod-field">
              Source health
              <select
                className="mdod-select"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
              >
                <option value="all">All health states</option>
                <option value="healthy">Healthy</option>
                <option value="aging">Aging (45–90d)</option>
                <option value="stale">Stale (&gt;90d)</option>
                <option value="broken">Broken link</option>
                <option value="missing">Missing source</option>
                <option value="conflicting">Conflicting</option>
              </select>
            </label>
            <label className="mdod-field">
              Reporting period
              <select
                className="mdod-select"
                value={reportingPeriodFilter}
                onChange={(e) => setReportingPeriodFilter(e.target.value)}
              >
                <option value="all">All periods</option>
                {catalog.reportingPeriods.map((rp) => (
                  <option key={rp.id} value={rp.id}>
                    {rp.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mdod-checkbox-row">
            <label>
              <input
                type="checkbox"
                checked={crossBoundaryOnly}
                onChange={(e) => setCrossBoundaryOnly(e.target.checked)}
              />{' '}
              Cross-ward / cross-agency only
            </label>
            <label>
              <input
                type="checkbox"
                checked={conflictsOnly}
                onChange={(e) => setConflictsOnly(e.target.checked)}
              />{' '}
              Conflicting records only
            </label>
            <button type="button" className="mdod-btn" onClick={resetFilters}>
              Reset filters
            </button>
            <span className="mdod-muted">
              Showing {filteredRows.length} of {allRows.length} drainage assets
            </span>
          </div>

          <div className="mdod-export-bar" aria-label="Accessible export controls">
            <label className="mdod-muted">
              <input
                type="checkbox"
                checked={includeCommunityInExport}
                onChange={(e) => setIncludeCommunityInExport(e.target.checked)}
              />{' '}
              Include non-flagged [COMMUNITY] drafts in JSON export
            </label>
            <div className="mdod-btn-group">
              <button type="button" className="mdod-btn" onClick={() => handleExport('json')}>
                Export JSON
              </button>
              <button type="button" className="mdod-btn" onClick={() => handleExport('csv')}>
                Export CSV
              </button>
              <button type="button" className="mdod-btn mdod-btn--primary" onClick={() => handleExport('txt')}>
                Accessible Text Report
              </button>
            </div>
          </div>

          {exportPreview && (
            <div className="mdod-panel" aria-live="polite">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>Export Preview — {exportPreview.format}</strong>
                <button type="button" className="mdod-btn" onClick={() => setExportPreview(null)}>
                  Close preview
                </button>
              </div>
              <pre className="mdod-code-box">{exportPreview.content.slice(0, 2000)}</pre>
            </div>
          )}

          {corridorGroups.length === 0 ? (
            <div className="mdod-panel">
              <p>No drainage assets match the current filters.</p>
            </div>
          ) : (
            <div className="mdod-corridor-list">
              {corridorGroups.map((group) => (
                <article key={group.catchmentName} className="mdod-corridor">
                  <div className="mdod-corridor-head">
                    <div>
                      <h3>
                        {group.catchmentName}{' '}
                        <span className="mdod-badge mdod-badge--neutral">{group.municipalZone}</span>
                      </h3>
                      <div className="mdod-corridor-meta">
                        Wards: {group.wardsCovered.join(' ↔ ') || 'Unspecified'} · Agencies:{' '}
                        {group.agencyCodes.join(', ') || 'None confirmed'}
                        {group.location?.boundaryNote ? ` — ${group.location.boundaryNote}` : ''}
                      </div>
                    </div>
                    <div className="mdod-badge-row">
                      {group.hasConflict && (
                        <span className="mdod-badge mdod-badge--danger">Conflict present</span>
                      )}
                      {group.hasInferred && (
                        <span className="mdod-badge mdod-badge--derived">Contains inferred boundary</span>
                      )}
                      {group.hasMissing && (
                        <span className="mdod-badge mdod-badge--warn">Missing official record</span>
                      )}
                    </div>
                  </div>

                  <div className="mdod-asset-grid">
                    {group.rows.map((row) => {
                      const { asset, classification, health, conflicts } = row;
                      const isSelected = selectedCompareIds.includes(asset.id);
                      return (
                        <section
                          key={asset.id}
                          className={getCardAccentClass(classification.code)}
                          aria-label={`${asset.name} (${asset.code})`}
                        >
                          <div className="mdod-badge-row">
                            <span className={getLayerBadgeClass(asset.dataLayer)}>
                              {DATA_LAYER_LABELS[asset.dataLayer]}
                            </span>
                            <span
                              className={
                                classification.isOfficial
                                  ? 'mdod-badge mdod-badge--official'
                                  : classification.code === 'disputed_overlap'
                                    ? 'mdod-badge mdod-badge--danger'
                                    : 'mdod-badge mdod-badge--derived'
                              }
                            >
                              {classification.label}
                            </span>
                            <span className={getHealthBadgeClass(health.status)}>
                              Health: {health.status}
                            </span>
                          </div>

                          <h4 className="mdod-asset-title">
                            {asset.name}{' '}
                            <span className="mdod-muted">({asset.code})</span>
                          </h4>

                          <div className="mdod-flow-bar" aria-label="Drainage corridor flow mapping">
                            <div className="mdod-flow-node">{asset.upstreamSegmentLabel || 'Upstream'}</div>
                            <span aria-hidden="true">→</span>
                            <div className="mdod-flow-node">
                              {ASSET_TYPE_LABELS[asset.assetType]}
                            </div>
                            <span aria-hidden="true">→</span>
                            <div className="mdod-flow-node">{asset.downstreamReceiverLabel || 'Outfall'}</div>
                          </div>

                          <dl className="mdod-meta-list">
                            <div>
                              <dt>Managing authority: </dt>
                              <dd>
                                {classification.isOfficial
                                  ? row.managingAuthorityName
                                  : row.candidateAuthorityNames.length > 0
                                    ? `Not officially confirmed (candidates: ${row.candidateAuthorityNames.join(', ')})`
                                    : 'Unassigned / missing official order'}
                              </dd>
                            </div>
                            {row.handoffAuthorityNames.length > 0 && (
                              <div>
                                <dt>Handoff / co-jurisdiction: </dt>
                                <dd>{row.handoffAuthorityNames.join(', ')}</dd>
                              </div>
                            )}
                            <div>
                              <dt>Wards crossed: </dt>
                              <dd>{(asset.wardsCrossed || []).join(', ') || 'Unspecified'}</dd>
                            </div>
                            <div>
                              <dt>Maintenance plan: </dt>
                              <dd>
                                {asset.maintenanceStatus}
                                {asset.maintenanceScheduleWindow ? ` · ${asset.maintenanceScheduleWindow}` : ''}
                                {' — '}
                                {asset.maintenanceSummary}
                              </dd>
                            </div>
                            <div>
                              <dt>Complaint channel: </dt>
                              <dd>
                                {asset.complaintChannel ? (
                                  <>
                                    {asset.complaintChannel.channelName}
                                    {asset.complaintChannel.slaDays
                                      ? ` (${asset.complaintChannel.slaDays}d SLA)`
                                      : ''}
                                    {asset.complaintChannel.helplineLabel
                                      ? ` · ${asset.complaintChannel.helplineLabel}`
                                      : ''}
                                  </>
                                ) : (
                                  'Missing official complaint channel'
                                )}
                              </dd>
                            </div>
                          </dl>

                          {conflicts.length > 0 && (
                            <div className="mdod-notice-bar" style={{ margin: 0, padding: '0.5rem 0.65rem' }}>
                              <strong>Contradiction:</strong> {conflicts[0].title}
                            </div>
                          )}

                          <div className="mdod-btn-group">
                            <button
                              type="button"
                              className="mdod-btn"
                              aria-pressed={isSelected}
                              onClick={() => toggleCompare(asset.id)}
                            >
                              {isSelected ? 'Remove from compare' : 'Add to compare'}
                            </button>
                            {asset.complaintChannel?.portalUrl && (
                              <a
                                href={asset.complaintChannel.portalUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="mdod-btn"
                                style={{ textDecoration: 'none' }}
                              >
                                Official portal
                              </a>
                            )}
                          </div>

                          <footer className="mdod-provenance">
                            <strong>Provenance:</strong> {asset.provenance.sourceName} · v
                            {asset.provenance.documentVersion} · Last verified:{' '}
                            <strong>{formatDateLabel(asset.provenance.lastVerifiedAt)}</strong>
                            <br />
                            SHA-256:{' '}
                            <code>
                              {asset.provenance.checksumSha256
                                ? `${asset.provenance.checksumSha256.slice(0, 12)}…`
                                : 'missing'}
                            </code>
                            {asset.provenance.sourceUrl ? (
                              <>
                                {' '}
                                ·{' '}
                                <a href={asset.provenance.sourceUrl} target="_blank" rel="noreferrer">
                                  Source URL
                                </a>
                              </>
                            ) : (
                              ' · Source URL missing'
                            )}
                          </footer>
                        </section>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'compare' && (
        <section id="panel-compare" role="tabpanel" aria-labelledby="tab-compare" className="mdod-panel">
          <h2>
            Side-by-Side Responsibility Comparison{' '}
            <span className="mdod-badge mdod-badge--derived">[DERIVED]</span>
          </h2>
          <p className="mdod-muted">
            Compare drainage segments, outfalls, agencies, maintenance windows, complaint channels,
            source health, and verification dates. Select or deselect items from the directory tab.
          </p>
          {comparisonMatrix.columns.length === 0 ? (
            <p>No assets selected for comparison. Add items from the directory view.</p>
          ) : (
            <div className="mdod-table-wrap">
              <table className="mdod-table">
                <caption className="mdod-muted" style={{ padding: '0.5rem', textAlign: 'left' }}>
                  Drainage asset responsibility and provenance comparison table
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Dimension</th>
                    {comparisonMatrix.columns.map((col) => (
                      <th scope="col" key={col.asset.id}>
                        {col.asset.name} ({col.asset.code})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {comparisonMatrix.fields.map((field) => (
                    <tr key={field.key}>
                      <th scope="row">{field.label}</th>
                      {comparisonMatrix.columns.map((col) => (
                        <td key={`${field.key}-${col.asset.id}`}>{field.getValue(col)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'timeline' && (
        <section id="panel-timeline" role="tabpanel" aria-labelledby="tab-timeline">
          <div className="mdod-panel">
            <h2>
              Maintenance Plans, Orders &amp; Archived Revisions{' '}
              <span className="mdod-badge mdod-badge--derived">[DERIVED]</span>
            </h2>
            <p className="mdod-muted">
              Chronological feed of published orders, maintenance plans, reporting periods, and
              superseded document snapshots retained in <code>archivedHistory</code>.
            </p>
            {timelineEvents.map((evt) => (
              <div key={evt.id} className="mdod-timeline-item">
                <div className="mdod-timeline-date">
                  {evt.date} · {evt.category.replace('_', ' ')} ·{' '}
                  <span className={getLayerBadgeClass(evt.dataLayer)}>
                    {DATA_LAYER_LABELS[evt.dataLayer]}
                  </span>
                </div>
                <strong>{evt.title}</strong>
                <div className="mdod-muted">{evt.subtitle}</div>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem' }}>{evt.detail}</p>
              </div>
            ))}
          </div>

          <div className="mdod-panel">
            <h3>
              Schema v0.9.0 → v1.0.0 Forward Migration Preview{' '}
              <span className="mdod-badge mdod-badge--derived">[DERIVED]</span>
            </h3>
            <p className="mdod-muted">
              Demonstrates immutable migration of legacy flat records and field-level diffing.
            </p>
            <div className="mdod-table-wrap">
              <table className="mdod-table">
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">Before (v0.9.0)</th>
                    <th scope="col">After (v1.0.0)</th>
                  </tr>
                </thead>
                <tbody>
                  {migrationDemo.diff.slice(0, 12).map((change) => (
                    <tr key={change.field}>
                      <td><code>{change.field}</code></td>
                      <td>{String(change.before)}</td>
                      <td>{String(change.after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'health' && (
        <section id="panel-health" role="tabpanel" aria-labelledby="tab-health">
          <div className="mdod-panel">
            <h2>
              Document Source-Health &amp; Checksum Verification{' '}
              <span className="mdod-badge mdod-badge--derived">[DERIVED]</span>
            </h2>
            <p className="mdod-muted">
              Referential integrity audit:{' '}
              <strong>{summary.referentialAudit.ok ? 'PASS' : 'FAIL'}</strong> (
              {summary.referentialAudit.errorCount} error(s), {summary.referentialAudit.warningCount}{' '}
              warning(s)) · Archived revisions preserved: {summary.archivedRevisionCount}.
            </p>
            <div className="mdod-table-wrap">
              <table className="mdod-table">
                <thead>
                  <tr>
                    <th scope="col">Document</th>
                    <th scope="col">Version</th>
                    <th scope="col">Health</th>
                    <th scope="col">Checksum</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.docHealth.map(({ document, health }) => {
                    const check = verifyDocumentChecksum(document);
                    return (
                      <tr key={document.id}>
                        <td>
                          <strong>{document.title}</strong>
                          <div className="mdod-muted">{document.referenceNumber}</div>
                        </td>
                        <td>v{document.provenance.documentVersion}</td>
                        <td>
                          <span className={getHealthBadgeClass(health.status)}>{health.status}</span>
                        </td>
                        <td>
                          <code>{check.status}</code>
                        </td>
                        <td>{formatDateLabel(document.provenance.lastVerifiedAt)}</td>
                        <td>{health.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mdod-panel">
            <h3>Ingestion Validation &amp; Duplicate Detection Workbench</h3>
            <p className="mdod-muted">
              Paste a candidate JSON record or array to run schema validation, sensitive-key blocking,
              HTTPS <code>.gov.in</code>/<code>.nic.in</code> checks, duplicate detection, and
              version-superseding checks (does not mutate the live directory).
            </p>
            <textarea
              className="mdod-textarea"
              rows={10}
              aria-label="Candidate JSON records for ingestion validation"
              value={ingestPayloadText}
              onChange={(e) => setIngestPayloadText(e.target.value)}
            />
            <div style={{ marginTop: '0.6rem' }}>
              <button type="button" className="mdod-btn mdod-btn--primary" onClick={handleRunIngestionCheck}>
                Validate &amp; Simulate Ingestion
              </button>
            </div>
            {ingestReport && (
              <div style={{ marginTop: '0.75rem' }} aria-live="polite">
                {ingestReport.error ? (
                  <div className="mdod-notice-bar">{ingestReport.error}</div>
                ) : (
                  <pre className="mdod-code-box">
                    {JSON.stringify(
                      {
                        inserted: ingestReport.result.inserted,
                        updated: ingestReport.result.updated,
                        skippedDuplicates: ingestReport.result.skippedDuplicates,
                        rejected: ingestReport.result.rejected,
                        warnings: ingestReport.result.warnings,
                      },
                      null,
                      2,
                    )}
                  </pre>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'review' && (
        <section id="panel-review" role="tabpanel" aria-labelledby="tab-review">
          <div className="mdod-panel">
            <h2>Active Contradictions &amp; Data Gaps</h2>
            {catalog.conflicts.map((conflict) => (
              <div key={conflict.id} className="mdod-review-card">
                <div className="mdod-badge-row" style={{ marginBottom: '0.4rem' }}>
                  <span className="mdod-badge mdod-badge--danger">Severity: {conflict.severity}</span>
                  <span className="mdod-badge mdod-badge--neutral">{conflict.status}</span>
                </div>
                <strong>{conflict.title}</strong>
                <p style={{ margin: '0.3rem 0', fontSize: '0.88rem' }}>{conflict.description}</p>
                <p className="mdod-muted" style={{ margin: 0 }}>
                  Recommended action: {conflict.recommendedAction}
                </p>
              </div>
            ))}
          </div>

          <div className="mdod-panel">
            <h2>
              Submit Correction / Contradiction / Redaction Report{' '}
              <span className="mdod-badge mdod-badge--community">[COMMUNITY]</span>
            </h2>
            <p className="mdod-muted">
              Submissions never modify official records directly. Sensitive infrastructure details
              (SCADA/telemetry, gate override codes, exact GPS coordinates, emails, phones, IDs) are
              automatically redacted and flagged.
            </p>
            <form onSubmit={handleSubmitCorrection}>
              <div className="mdod-form-grid">
                <label className="mdod-field">
                  Submission type
                  <select
                    className="mdod-select"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                  >
                    {SUBMISSION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replaceAll('_', ' ')}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mdod-field">
                  Target drainage asset
                  <select
                    className="mdod-select"
                    value={subTargetId}
                    onChange={(e) => setSubTargetId(e.target.value)}
                  >
                    {catalog.assets.map((asset) => (
                      <option key={asset.id} value={asset.id}>
                        {asset.code} — {asset.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="mdod-field">
                  Official source URL (optional)
                  <input
                    type="url"
                    className="mdod-input"
                    value={subSourceUrl}
                    onChange={(e) => setSubSourceUrl(e.target.value)}
                    placeholder="https://portal.mcgm.gov.in/..."
                  />
                </label>
              </div>
              <label className="mdod-field" style={{ marginBottom: '0.65rem' }}>
                Summary
                <input
                  type="text"
                  className="mdod-input"
                  value={subSummary}
                  onChange={(e) => setSubSummary(e.target.value)}
                  placeholder="Describe the boundary correction, contradiction, or broken link"
                />
              </label>
              <label className="mdod-field" style={{ marginBottom: '0.65rem' }}>
                Details (do not paste personal phone numbers, IDs, or restricted control codes)
                <textarea
                  rows={3}
                  className="mdod-textarea"
                  value={subDetails}
                  onChange={(e) => setSubDetails(e.target.value)}
                  placeholder="Reference order numbers and public segment names only"
                />
              </label>
              {liveRedactionPreview.flaggedSensitive && (
                <div className="mdod-notice-bar">
                  <strong>Auto-redaction preview:</strong> Potential sensitive data detected (
                  {liveRedactionPreview.findings.map((f) => f.category).join(', ')}). This item will
                  be redacted and routed to <code>flagged_sensitive</code>.
                </div>
              )}
              <button type="submit" className="mdod-btn mdod-btn--primary">
                Queue [COMMUNITY] Submission
              </button>
              {subMessage && (
                <p className="mdod-muted" aria-live="polite" style={{ marginTop: '0.5rem' }}>
                  {subMessage}
                </p>
              )}
            </form>
          </div>

          <div className="mdod-panel">
            <h2>Editorial Review Queue ({submissions.length})</h2>
            {reviewFeedback && (
              <p className="mdod-muted" aria-live="polite">
                <strong>{reviewFeedback}</strong>
              </p>
            )}
            {submissions.map((item) => {
              const allowed = REVIEW_TRANSITIONS[item.status] || [];
              return (
                <div key={item.id} className="mdod-review-card">
                  <div className="mdod-badge-row" style={{ marginBottom: '0.4rem' }}>
                    <span className="mdod-badge mdod-badge--community">[COMMUNITY]</span>
                    <span
                      className={
                        item.status === 'flagged_sensitive'
                          ? 'mdod-badge mdod-badge--danger'
                          : 'mdod-badge mdod-badge--neutral'
                      }
                    >
                      {item.status}
                    </span>
                    <span className="mdod-badge mdod-badge--neutral">
                      {item.submissionType.replaceAll('_', ' ')}
                    </span>
                    <span className="mdod-muted">Target: {item.targetEntityId}</span>
                  </div>
                  <strong>{item.summary}</strong>
                  <p style={{ margin: '0.3rem 0', fontSize: '0.86rem' }}>{item.details}</p>
                  {item.sensitivityFindings?.length > 0 && (
                    <p className="mdod-muted" style={{ margin: '0.2rem 0' }}>
                      Redacted categories:{' '}
                      {item.sensitivityFindings.map((f) => f.category).join(', ')}
                    </p>
                  )}
                  {allowed.length > 0 && (
                    <div style={{ marginTop: '0.5rem' }}>
                      <label className="mdod-field" style={{ marginBottom: '0.4rem' }}>
                        Reviewer rationale (required for status transition)
                        <input
                          type="text"
                          className="mdod-input"
                          value={reviewRationales[item.id] || ''}
                          onChange={(e) =>
                            setReviewRationales((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder="e.g., Confirmed against published official circular"
                        />
                      </label>
                      <div className="mdod-btn-group">
                        {allowed.map((nextStatus) => (
                          <button
                            key={nextStatus}
                            type="button"
                            className="mdod-btn"
                            onClick={() => handleTransition(item.id, nextStatus)}
                          >
                            Move to {nextStatus.replaceAll('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <p className="mdod-muted" style={{ margin: '0.45rem 0 0', fontSize: '0.78rem' }}>
                    Audit entries: {(item.auditTrail || []).length} · Latest:{' '}
                    {item.auditTrail?.[item.auditTrail.length - 1]?.action}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
