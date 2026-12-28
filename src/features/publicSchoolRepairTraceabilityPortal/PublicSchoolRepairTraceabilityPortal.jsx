import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialTraceabilityDataset } from './dataset.js';
import {
  adaptStatePortalExtract,
  createCommunityObservation,
  ingestRecordsBatch,
  transitionEditorialReviewItem,
} from './ingestion.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  PERMISSIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  hasPermission,
} from './privacy.js';
import {
  COMPLETION_TYPE_LABELS,
  DATA_LAYERS,
  DATA_LAYER_META,
  ENTITY_TYPES,
  HEALTH_STATES,
  HEALTH_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  PROCUREMENT_STATUS_LABELS,
  SCHEMA_VERSION,
  WORK_CATEGORY_LABELS,
  WORK_STATUS_LABELS,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import {
  buildLowBandwidthSchoolBrief,
  buildPortalSnapshot,
  exportPortalCsv,
  exportPortalJson,
  filterSchoolGraphs,
  formatInrAmount,
} from './traceabilityEngine.js';
import './portal.css';

const TABS = [
  { id: 'graph', label: '1. School Record Graph' },
  { id: 'versions', label: '2. Version History & Diffs' },
  { id: 'ingestion', label: '3. Source Health & Ingestion' },
  { id: 'editorial', label: '4. Editorial & Community' },
  { id: 'governance', label: '5. Exports & Schemas' },
];

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.OFFICIAL];
  return (
    <span className={`psrt-badge psrt-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`psrt-badge psrt-badge--${state}`}>{label}</span>;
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

function ProvenanceInspector({ citation, label = 'Inspect source & verification' }) {
  const [open, setOpen] = useState(false);
  if (!citation) return null;
  return (
    <div className="psrt-details">
      <button
        type="button"
        className="psrt-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide source proof' : label} ({citation.lastVerifiedDate || 'Unverified'})
      </button>
      {open && (
        <div style={{ marginTop: '0.5rem' }}>
          <p>
            <strong>Source:</strong> {citation.sourceName} ·{' '}
            <strong>Ref:</strong> <span className="psrt-mono">{citation.referenceNumber}</span>
          </p>
          <p>
            <strong>Last Verified:</strong> {citation.lastVerifiedDate || 'Unverified'} |{' '}
            <strong>Published:</strong> {citation.publishedAt || 'Not listed'} |{' '}
            <strong>Version:</strong> {citation.documentVersion || '1.0.0'} |{' '}
            <strong>Status:</strong> {citation.retrievalStatus}
          </p>
          <p>
            <strong>Official Portal:</strong> <SafeGovLink url={citation.sourceUrl} />
          </p>
          {citation.contentHash && (
            <p className="psrt-mono">
              SHA-256 Digest: {citation.contentHash.slice(0, 16)}…
            </p>
          )}
          {citation.availabilityNote && <p>{citation.availabilityNote}</p>}
        </div>
      )}
    </div>
  );
}

function buildSampleIngestionBatch(referenceDate) {
  const validProgressUpdate = adaptStatePortalExtract({
    recordKind: ENTITY_TYPES.PROGRESS_CERTIFICATE,
    id: 'prog-up-chinhat-ra2',
    logicalSeriesId: 'prog-up-chinhat-ra1',
    sanctioned_work_id: 'work-up-chinhat-2025',
    contractor_disclosure_id: 'ctr-up-chinhat-2025',
    school_id: 'sch-up-chinhat-004',
    authority_id: 'auth-up-lucknow-bsa',
    jurisdiction_id: 'jur-up-lko-chinhat',
    cert_no: 'MB/LKO-BSA/2026/199-RA2',
    milestone_stage: 'Stage 2 — RO installation & TDS water-quality test passed',
    inspection_date: '2026-12-22',
    effective_date: '2026-12-22',
    physical_progress_pct: 90,
    certified_bill_inr: 460000,
    quality_outcome: 'Verified potable TDS < 250 mg/L',
    remarks: 'Fresh inspection snapshot superseding stale July 2026 bill.',
    source_name: 'UP Basic Education Kayakalp Portal',
    portal_url: 'https://basiceducation.up.gov.in/',
    published_date: '2026-12-24',
    retrieved_at: referenceDate,
    last_verified_date: referenceDate,
    doc_version: '1.1.0',
  }).record;

  const duplicateSanction = adaptStatePortalExtract({
    recordKind: ENTITY_TYPES.SANCTIONED_WORK,
    id: 'work-od-athagarh-2026',
    logicalSeriesId: 'series-work-od-athagarh-ramps',
    school_id: 'sch-od-athagarh-005',
    authority_id: 'auth-od-cuttack-osepa',
    jurisdiction_id: 'jur-od-ctc-athagarh',
    scheme_name: 'OSEPA Inclusive Access & Compound Safety Grant',
    financial_year: '2026-27',
    work_category: 'boundary_ramp_accessibility',
    work_title: 'Barrier-free tactile access ramps, handrails & damaged perimeter wall repair',
    sanction_order_no: 'OD-OSEPA/CTC/2026-27/19',
    sanction_date: '2026-05-04',
    effective_from: '2026-05-15',
    sanctioned_amount: 1500000,
    released_amount: 900000,
    utilized_amount: 790000,
    estimated_unit_cost: 1475000,
    unit_rate_basis: 'Odisha Works Schedule accessible ramp unit rate (derived estimate)',
    work_status: 'in_progress',
    revision_reason: 'Active execution phase; final completion certificate not yet due.',
    source_name: 'OSEPA School Works Transparency Portal',
    portal_url: 'https://osepa.odisha.gov.in/',
    published_date: '2026-05-04',
    retrieved_at: '2026-12-12',
    last_verified_date: '2026-12-12',
    doc_version: '1.0.0',
  }).record;

  const rejectedPiiRecord = adaptStatePortalExtract({
    recordKind: ENTITY_TYPES.SANCTIONED_WORK,
    id: 'work-invalid-pii-sample',
    school_id: 'sch-mh-wagholi-001',
    authority_id: 'auth-mh-pune-zp',
    jurisdiction_id: 'jur-mh-pune-haveli',
    sanction_order_no: 'BAD-PII-001',
    work_title: 'Classroom repair reported with Student: Aarav Sharma APAAR-123456789012',
    sanctioned_amount: 500000,
    source_name: 'Unofficial Mirror Site',
    portal_url: 'https://unofficial-blog.example.org/school',
    published_date: referenceDate,
    retrieved_at: referenceDate,
    last_verified_date: referenceDate,
  }).record;
  rejectedPiiRecord.studentName = 'Aarav Sharma';

  return [validProgressUpdate, duplicateSanction, rejectedPiiRecord];
}

export default function PublicSchoolRepairTraceabilityPortal({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const [dataset, setDataset] = useState(() => initialDataset || createInitialTraceabilityDataset());
  const [overlay, setOverlay] = useState(() => loadWorkspaceOverlay());
  const [lowBandwidth, setLowBandwidth] = useState(
    () => Boolean(loadWorkspaceOverlay().lowBandwidthMode || detectSaveData()),
  );
  const [role, setRole] = useState(defaultRole);
  const [activeTab, setActiveTab] = useState('graph');

  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [fyFilter, setFyFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [chainFilter, setChainFilter] = useState('all');
  const [selectedSchoolId, setSelectedSchoolId] = useState(
    () => (initialDataset || createInitialTraceabilityDataset()).schools[0]?.id || '',
  );

  const [ingestionOutcome, setIngestionOutcome] = useState(null);
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);

  // Community observation form
  const [obsSchoolId, setObsSchoolId] = useState(
    () => (initialDataset || createInitialTraceabilityDataset()).schools[0]?.id || '',
  );
  const [obsSummary, setObsSummary] = useState('');
  const [obsUrl, setObsUrl] = useState('');
  const [obsNotice, setObsNotice] = useState('');

  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const snapshot = useMemo(() => {
    const mergedCommunity = [
      ...(dataset.communitySubmissions || []),
      ...(overlay.communitySubmissions || []),
    ];
    return buildPortalSnapshot(dataset, {
      referenceDate: dataset.referenceDate,
      communitySubmissions: mergedCommunity,
      reviewOverrides: overlay.reviewItems || [],
    });
  }, [dataset, overlay]);

  const filterOptions = useMemo(() => {
    const states = new Map();
    const districts = new Set();
    const fys = new Set();
    for (const g of snapshot.schoolGraphs) {
      if (g.jurisdiction?.stateCode) {
        states.set(g.jurisdiction.stateCode, g.jurisdiction.stateName);
      }
      if (g.jurisdiction?.district) districts.add(g.jurisdiction.district);
      for (const w of g.works) {
        if (w.financialYear) fys.add(w.financialYear);
      }
    }
    return {
      states: Array.from(states.entries()),
      districts: Array.from(districts).sort(),
      fys: Array.from(fys).sort(),
    };
  }, [snapshot]);

  const filteredGraphs = useMemo(
    () =>
      filterSchoolGraphs(snapshot.schoolGraphs, {
        query,
        stateCode: stateFilter,
        district: districtFilter,
        workCategory: categoryFilter,
        financialYear: fyFilter,
        healthState: healthFilter,
        chainFilter,
      }),
    [snapshot.schoolGraphs, query, stateFilter, districtFilter, categoryFilter, fyFilter, healthFilter, chainFilter],
  );

  const selectedGraph = useMemo(() => {
    return (
      filteredGraphs.find((g) => g.school.id === selectedSchoolId) ||
      filteredGraphs[0] ||
      null
    );
  }, [filteredGraphs, selectedSchoolId]);

  useEffect(() => {
    saveWorkspaceOverlay({
      ...overlay,
      lowBandwidthMode: lowBandwidth,
    });
  }, [overlay, lowBandwidth]);

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  }

  function handleRunSampleIngestion() {
    const batch = buildSampleIngestionBatch(dataset.referenceDate);
    const result = ingestRecordsBatch(dataset, batch, { role });
    setDataset(result.dataset);
    setIngestionOutcome(result);
    setAnnouncement(
      `Ingestion complete: accepted ${result.accepted.length}, superseded ${result.superseded.length}, deduplicated ${result.duplicatesSkipped.length}, rejected ${result.rejected.length}.`,
    );
  }

  function handleCommunitySubmit(event) {
    event.preventDefault();
    setObsNotice('');
    try {
      const submission = createCommunityObservation({
        schoolId: obsSchoolId,
        summary: obsSummary,
        citedOfficialUrl: obsUrl,
        submittedAt: dataset.referenceDate,
      });
      setOverlay((prev) => ({
        ...prev,
        communitySubmissions: [...(prev.communitySubmissions || []), submission],
      }));
      setObsSummary('');
      setObsUrl('');
      const msg =
        submission.redactionFindings.length > 0
          ? `Observation queued under sensitive hold. Automatically redacted: ${submission.redactionFindings.join(', ')}.`
          : 'Sanitized community observation queued separately (verifiedOfficial: false).';
      setObsNotice(msg);
      setAnnouncement(msg);
    } catch (err) {
      setObsNotice(err.message);
    }
  }

  function handleTransitionReview(itemId, nextStatus) {
    try {
      const result = transitionEditorialReviewItem({
        reviewItems: snapshot.reviewQueue,
        auditTrail: overlay.auditTrail || [],
        itemId,
        nextStatus,
        role,
        reviewerNote: `Reviewed under role ${ROLE_LABELS[role]}.`,
        timestamp: `${dataset.referenceDate}T12:00:00Z`,
      });
      setOverlay((prev) => ({
        ...prev,
        reviewItems: result.reviewItems,
        auditTrail: result.auditTrail,
      }));
      setAnnouncement(`Editorial item ${itemId} transitioned to ${nextStatus}.`);
    } catch (err) {
      setAnnouncement(err.message);
    }
  }

  function handleResetSandbox() {
    clearWorkspaceOverlay();
    setOverlay(createEmptyWorkspaceOverlay());
    setDataset(createInitialTraceabilityDataset());
    setIngestionOutcome(null);
    setLowBandwidth(detectSaveData());
    setAnnouncement('Local sandbox and community overlay reset.');
  }

  const rootClass = lowBandwidth ? 'psrt-root psrt-low-bandwidth' : 'psrt-root';

  return (
    <div className={rootClass}>
      <nav aria-label="Breadcrumb">
        <Link to="/learn" className="psrt-back">
          ← Back to Civic Learning Tools
        </Link>
      </nav>

      <header className="psrt-header">
        <div className="psrt-header-row">
          <div>
            <p className="psrt-kicker">
              Civic-Help-Setu · Schema v{SCHEMA_VERSION} · Issue #5601
            </p>
            <h1>
              Public School Infrastructure Repair Budget &amp; Work Progress Traceability Portal
            </h1>
            <p className="psrt-lead">
              School-level public record graph linking sanctioned repair works, e-procurement
              notices, contractor disclosures, progress measurement certificates, and completion
              records with explicit source provenance and verification dates.
            </p>
          </div>
          <div className="psrt-toolbar">
            <button
              type="button"
              className={`psrt-btn ${lowBandwidth ? 'psrt-btn--pressed' : ''}`}
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              Low-Bandwidth View: {lowBandwidth ? 'ON' : 'OFF'}
            </button>
            <label className="psrt-field" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Role:</span>
              <select
                aria-label="Preview role"
                className="psrt-select"
                value={role}
                onChange={(e) => setRole(e.target.value)}
              >
                {Object.entries(ROLE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="psrt-btn" onClick={handleResetSandbox}>
              Reset Sandbox
            </button>
          </div>
        </div>

        <div className="psrt-banner" role="region" aria-label="Scope and privacy notice">
          <strong>Scope &amp; Privacy Guard:</strong> {OUT_OF_SCOPE_NOTICE} Zero student, child,
          parent, teacher, or staff personal data is collected or exposed.
        </div>
      </header>

      <div aria-live="polite" className="psrt-banner psrt-banner--ok" hidden={!announcement}>
        {announcement}
      </div>

      {!lowBandwidth && (
        <section aria-label="Portal telemetry summary" className="psrt-kpi-grid">
          <div className="psrt-kpi">
            <span className="psrt-kpi-value">{snapshot.schoolGraphs.length}</span>
            <span className="psrt-kpi-label">Public Schools Indexed</span>
          </div>
          <div className="psrt-kpi">
            <span className="psrt-kpi-value">{snapshot.healthReport.counts.healthy}</span>
            <span className="psrt-kpi-label">Current Verified Records</span>
          </div>
          <div className="psrt-kpi">
            <span className="psrt-kpi-value">{snapshot.conflicts.length}</span>
            <span className="psrt-kpi-label">Active Data Conflicts</span>
          </div>
          <div className="psrt-kpi">
            <span className="psrt-kpi-value">{snapshot.healthReport.counts.unavailable}</span>
            <span className="psrt-kpi-label">Unavailable Sources</span>
          </div>
          <div className="psrt-kpi">
            <span className="psrt-kpi-value">{snapshot.healthReport.counts.stale}</span>
            <span className="psrt-kpi-label">Stale Records (&gt;90d)</span>
          </div>
        </section>
      )}

      {/* Explicit Dataset-Wide Alert Banners for Conflicts, Unavailable Sources, Stale Records */}
      {snapshot.conflicts.length > 0 && (
        <div className="psrt-banner psrt-banner--conflict" role="alert">
          <strong>Data Conflict Detected ({snapshot.conflicts.length}):</strong> Official portals
          disagree on sanctioned budget or completion status for one or more schools. Conflicting
          records are displayed side-by-side without guessing a winner.
        </div>
      )}
      {snapshot.healthReport.counts.unavailable > 0 && (
        <div className="psrt-banner psrt-banner--unavailable" role="alert">
          <strong>Source Unavailable ({snapshot.healthReport.counts.unavailable}):</strong> One or
          more official completion documents could not be retrieved. Derived completion balances are
          strictly withheld.
        </div>
      )}
      {snapshot.healthReport.counts.stale > 0 && (
        <div className="psrt-banner psrt-banner--stale" role="alert">
          <strong>Stale Data (&gt;90 days) ({snapshot.healthReport.counts.stale}):</strong>{' '}
          Verification dates have exceeded the 90-day freshness threshold and are queued for
          re-verification.
        </div>
      )}

      {/* Search & Filters */}
      <section aria-label="Search and filter schools" className="psrt-filters">
        <div className="psrt-field">
          <label htmlFor="psrt-search">Search school / UDISE+ / order / contractor</label>
          <input
            id="psrt-search"
            type="search"
            className="psrt-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Wagholi, 27250401911, KLR..."
          />
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-state">State</label>
          <select
            id="psrt-state"
            className="psrt-select"
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
          >
            <option value="all">All States</option>
            {filterOptions.states.map(([code, name]) => (
              <option key={code} value={code}>
                {name} ({code})
              </option>
            ))}
          </select>
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-district">District</label>
          <select
            id="psrt-district"
            className="psrt-select"
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
          >
            <option value="all">All Districts</option>
            {filterOptions.districts.map((dist) => (
              <option key={dist} value={dist}>
                {dist}
              </option>
            ))}
          </select>
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-category">Repair Category</label>
          <select
            id="psrt-category"
            className="psrt-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All Categories</option>
            {Object.entries(WORK_CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-fy">Financial Year</label>
          <select
            id="psrt-fy"
            className="psrt-select"
            value={fyFilter}
            onChange={(e) => setFyFilter(e.target.value)}
          >
            <option value="all">All Years</option>
            {filterOptions.fys.map((fy) => (
              <option key={fy} value={fy}>
                {fy}
              </option>
            ))}
          </select>
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-health">Source Health</label>
          <select
            id="psrt-health"
            className="psrt-select"
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
          >
            <option value="all">All States</option>
            {Object.entries(HEALTH_STATE_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="psrt-field">
          <label htmlFor="psrt-chain">Chain Completeness</label>
          <select
            id="psrt-chain"
            className="psrt-select"
            value={chainFilter}
            onChange={(e) => setChainFilter(e.target.value)}
          >
            <option value="all">All Chains</option>
            <option value="complete">Full 5-Stage Chain Linked</option>
            <option value="incomplete">Partial / Unlinked Stages</option>
          </select>
        </div>
      </section>

      {lowBandwidth ? (
        <section aria-label="Compact low-bandwidth digest" className="psrt-card">
          <h2>Compact Low-Bandwidth Disclosure Digest</h2>
          <p>
            Lightweight linear view active (minimal markup, zero heavy grids). Matches{' '}
            {filteredGraphs.length} school(s).
          </p>
          {filteredGraphs.length === 0 ? (
            <p>No schools match the selected filters.</p>
          ) : (
            filteredGraphs.map((g) => (
              <article key={g.school.id} style={{ marginBottom: '1rem' }}>
                <h3>{g.school.schoolName}</h3>
                <pre className="psrt-pre">{buildLowBandwidthSchoolBrief(g)}</pre>
              </article>
            ))
          )}
        </section>
      ) : (
        <>
          <div role="tablist" aria-label="Portal sections" className="psrt-tablist">
            {TABS.map((tab, index) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`psrt-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`psrt-panel-${tab.id}`}
                className="psrt-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: SCHOOL RECORD GRAPH & TRACEABILITY */}
          <section
            id="psrt-panel-graph"
            role="tabpanel"
            aria-labelledby="psrt-tab-graph"
            hidden={activeTab !== 'graph'}
          >
            <div className="psrt-layout-grid">
              <div className="psrt-card">
                <h2>Schools ({filteredGraphs.length})</h2>
                {filteredGraphs.length === 0 ? (
                  <p>No schools match your current search/filter criteria.</p>
                ) : (
                  <ul className="psrt-school-list">
                    {filteredGraphs.map((g) => {
                      const isSelected = selectedGraph?.school.id === g.school.id;
                      return (
                        <li key={g.school.id}>
                          <button
                            type="button"
                            className="psrt-school-btn"
                            aria-pressed={isSelected}
                            onClick={() => setSelectedSchoolId(g.school.id)}
                          >
                            <strong>{g.school.schoolName}</strong>
                            <span className="psrt-mono">
                              UDISE+ {g.school.udiseCode} · {g.jurisdiction?.district},{' '}
                              {g.jurisdiction?.stateCode}
                            </span>
                            <span className="psrt-badge-row">
                              <HealthBadge state={g.overallHealth} />
                              <span className="psrt-badge psrt-badge--derived">
                                {g.derived.linkedStageCount}/{g.derived.totalStages} stages
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div>
                {selectedGraph ? (
                  <>
                    <article className="psrt-card">
                      <div className="psrt-badge-row" style={{ marginBottom: '0.5rem' }}>
                        <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                        <HealthBadge state={selectedGraph.overallHealth} />
                        <span className="psrt-badge psrt-badge--derived">
                          Jurisdiction:{' '}
                          {selectedGraph.jurisdictionBoundary.withinBoundary
                            ? 'Verified Boundary'
                            : 'Boundary Mismatch'}
                        </span>
                      </div>
                      <h2>{selectedGraph.school.schoolName}</h2>
                      <p>
                        <strong>UDISE+ Institutional Code:</strong>{' '}
                        <span className="psrt-mono">{selectedGraph.school.udiseCode}</span> ·{' '}
                        <strong>Management:</strong> {selectedGraph.school.managementType}
                      </p>
                      <p>
                        <strong>Jurisdiction:</strong> {selectedGraph.jurisdiction?.stateName} /{' '}
                        {selectedGraph.jurisdiction?.district} /{' '}
                        {selectedGraph.jurisdiction?.blockOrWard} (
                        <span className="psrt-mono">
                          {selectedGraph.jurisdiction?.jurisdictionKey}
                        </span>
                        ) · <strong>Governing Authority:</strong>{' '}
                        {selectedGraph.authority?.name}
                      </p>
                      <p>{selectedGraph.jurisdictionBoundary.reasons.join(' ')}</p>

                      {selectedGraph.overallHealth === HEALTH_STATES.CONFLICTING && (
                        <div className="psrt-banner psrt-banner--conflict" role="alert">
                          <strong>Active Data Conflict:</strong> Multiple official portals publish
                          conflicting figures or completion claims for this school. Both disclosures
                          are shown side-by-side below.
                          <ul>
                            {selectedGraph.schoolConflicts.map((cf) => (
                              <li key={cf.conflictId}>{cf.summary}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {selectedGraph.overallHealth === HEALTH_STATES.UNAVAILABLE && (
                        <div className="psrt-banner psrt-banner--unavailable" role="alert">
                          <strong>Source Unavailable:</strong> The linked completion record endpoint
                          returned unavailable at last verification. Prior sanction and progress
                          disclosures remain visible without inferring completion.
                        </div>
                      )}

                      {selectedGraph.overallHealth === HEALTH_STATES.STALE && (
                        <div className="psrt-banner psrt-banner--stale" role="alert">
                          <strong>Stale Record (&gt;90 days):</strong> Records for this school have
                          not been verified within 90 days of {snapshot.referenceDate}. Confirm
                          current status directly on the official portal.
                        </div>
                      )}

                      <h3>5-Stage Public Record Graph ({selectedGraph.edges.length} links)</h3>
                      <div className="psrt-graph-chain">
                        <div className="psrt-graph-node">
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <h4>1. Sanctioned Works ({selectedGraph.works.length})</h4>
                          {selectedGraph.works.map((w) => (
                            <div key={w.id} style={{ marginBottom: '0.6rem' }}>
                              <p>
                                <strong>{w.sanctionOrderNumber}</strong> ·{' '}
                                {formatInrAmount(w.sanctionedAmountInr)}
                              </p>
                              <p>
                                Released: {formatInrAmount(w.releasedAmountInr)} · Utilized:{' '}
                                {formatInrAmount(w.utilizedAmountInr)}
                              </p>
                              <p>
                                Status: {WORK_STATUS_LABELS[w.workStatus] || w.workStatus}
                              </p>
                              <ProvenanceInspector
                                citation={selectedGraph.nodes.find((n) => n.nodeId === w.id)?.citation}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="psrt-graph-node">
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <h4>2. Procurement Notices ({selectedGraph.procurements.length})</h4>
                          {selectedGraph.procurements.map((p) => (
                            <div key={p.id}>
                              <p>
                                <strong>{p.tenderReferenceNumber}</strong>
                              </p>
                              <p>
                                Awarded: {formatInrAmount(p.awardedContractValueInr)} ·{' '}
                                {PROCUREMENT_STATUS_LABELS[p.procurementStatus] ||
                                  p.procurementStatus}
                              </p>
                              <ProvenanceInspector
                                citation={selectedGraph.nodes.find((n) => n.nodeId === p.id)?.citation}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="psrt-graph-node">
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <h4>3. Contractor Disclosures ({selectedGraph.contractors.length})</h4>
                          {selectedGraph.contractors.map((c) => (
                            <div key={c.id}>
                              <p>
                                <strong>{c.contractorLegalEntityName}</strong>
                              </p>
                              <p>
                                WO: <span className="psrt-mono">{c.workOrderNumber}</span> · DLP:{' '}
                                {c.defectLiabilityPeriodMonths} months
                              </p>
                              <p>Stipulated completion: {c.stipulatedCompletionDate}</p>
                              <ProvenanceInspector
                                citation={selectedGraph.nodes.find((n) => n.nodeId === c.id)?.citation}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="psrt-graph-node">
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <h4>4. Progress Certificates ({selectedGraph.progressCerts.length})</h4>
                          {selectedGraph.progressCerts.map((pr) => (
                            <div key={pr.id} style={{ marginBottom: '0.6rem' }}>
                              <p>
                                <strong>{pr.certificateNumber}</strong> · {pr.physicalProgressPct}%
                              </p>
                              <p>
                                Certified Bill: {formatInrAmount(pr.certifiedBillAmountInr)} (
                                {pr.inspectionDate})
                              </p>
                              <ProvenanceInspector
                                citation={selectedGraph.nodes.find((n) => n.nodeId === pr.id)?.citation}
                              />
                            </div>
                          ))}
                        </div>

                        <div className="psrt-graph-node">
                          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          <h4>5. Completion Records ({selectedGraph.completionRecords.length})</h4>
                          {selectedGraph.completionRecords.length === 0 ? (
                            <p>No completion record linked yet.</p>
                          ) : (
                            selectedGraph.completionRecords.map((comp) => (
                              <div key={comp.id}>
                                <p>
                                  <strong>{comp.completionCertificateNumber}</strong>
                                </p>
                                <p>
                                  {COMPLETION_TYPE_LABELS[comp.completionType] ||
                                    comp.completionType}
                                </p>
                                <p>{comp.handoverToSchoolStatus}</p>
                                <ProvenanceInspector
                                  citation={
                                    selectedGraph.nodes.find((n) => n.nodeId === comp.id)?.citation
                                  }
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>

                      <h4>Directed Graph Connections</h4>
                      <ul className="psrt-edge-list">
                        {selectedGraph.edges.map((edge) => (
                          <li key={edge.edgeId} className="psrt-edge-pill psrt-mono">
                            {edge.sourceId} --[{edge.relation}]--&gt; {edge.targetId}
                          </li>
                        ))}
                      </ul>
                    </article>

                    {/* Derived Values & Labelled Estimates Panel */}
                    <article className="psrt-card">
                      <div className="psrt-badge-row" style={{ marginBottom: '0.5rem' }}>
                        <LayerBadge layer={DATA_LAYERS.DERIVED} />
                        <span className="psrt-badge psrt-badge--estimate">
                          [ESTIMATE — DERIVED]
                        </span>
                      </div>
                      <h3>Derived Financial Deltas &amp; Labelled Estimates</h3>
                      <p>{selectedGraph.derived.timingLagDisclosure}</p>
                      {selectedGraph.derived.missingCompletionNeutralNote && (
                        <p className="psrt-banner">
                          {selectedGraph.derived.missingCompletionNeutralNote}
                        </p>
                      )}
                      {selectedGraph.derived.estimateStatus !== 'computed' ? (
                        <p className="psrt-banner psrt-banner--conflict">
                          <strong>Estimates Withheld:</strong>{' '}
                          {selectedGraph.derived.withheldReason}
                        </p>
                      ) : (
                        <div className="psrt-two-col">
                          <div>
                            <p>
                              <strong>Unspent Released Balance [Estimate]:</strong>{' '}
                              {formatInrAmount(selectedGraph.derived.unspentReleasedBalanceInr)}
                            </p>
                            <p>
                              <strong>Pending Sanction Release [Estimate]:</strong>{' '}
                              {formatInrAmount(selectedGraph.derived.pendingSanctionReleaseInr)}
                            </p>
                          </div>
                          <div>
                            <p>
                              <strong>Schedule Rate Benchmark [Estimate]:</strong>{' '}
                              {formatInrAmount(selectedGraph.derived.estimatedUnitRateCostInr)}
                            </p>
                            <p>{selectedGraph.derived.unitRateEstimateBasis}</p>
                          </div>
                        </div>
                      )}

                      <h4>Inspect All Material Claims ({selectedGraph.materialClaims.length})</h4>
                      <div className="psrt-table-wrap">
                        <table className="psrt-table">
                          <thead>
                            <tr>
                              <th>Claim</th>
                              <th>Value</th>
                              <th>Layer / Estimate</th>
                              <th>Source &amp; Last Verified</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedGraph.materialClaims.map((claim) => (
                              <tr key={claim.claimId}>
                                <td data-label="Claim">{claim.claimType}</td>
                                <td data-label="Value">{claim.valueDisplay}</td>
                                <td data-label="Layer / Estimate">
                                  <LayerBadge layer={claim.dataLayer} />{' '}
                                  {claim.isEstimate && (
                                    <span className="psrt-badge psrt-badge--estimate">
                                      Estimate
                                    </span>
                                  )}
                                </td>
                                <td data-label="Source & Last Verified">
                                  <span className="psrt-mono">
                                    {claim.citation.referenceNumber}
                                  </span>{' '}
                                  · Verified {claim.citation.lastVerifiedDate || 'Unverified'} ·{' '}
                                  <SafeGovLink
                                    url={claim.citation.sourceUrl}
                                    label={claim.citation.sourceName}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </article>

                    {/* Separate Community Observations */}
                    <article className="psrt-card">
                      <div className="psrt-badge-row" style={{ marginBottom: '0.5rem' }}>
                        <LayerBadge layer={DATA_LAYERS.COMMUNITY} />
                      </div>
                      <h3>Community Field Observations (Separate &amp; Unverified)</h3>
                      {selectedGraph.communityNotes.length === 0 ? (
                        <p>No community observations logged for this school.</p>
                      ) : (
                        <ul>
                          {selectedGraph.communityNotes.map((note) => (
                            <li key={note.id}>
                              <strong>{note.submittedAt}</strong> ({note.status},{' '}
                              <code>verifiedOfficial: false</code>): {note.summary}
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  </>
                ) : (
                  <div className="psrt-card">
                    <p>Select a school on the left to inspect its record graph.</p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* TAB 2: VERSION HISTORY & IMMUTABLE DIFFS */}
          <section
            id="psrt-panel-versions"
            role="tabpanel"
            aria-labelledby="psrt-tab-versions"
            hidden={activeTab !== 'versions'}
          >
            <article className="psrt-card">
              <h2>Immutable Record Version History &amp; Effective-Date Diffs</h2>
              <p>
                Every amended sanction, procurement notice, or progress certificate creates a new
                versioned snapshot while archiving prior records with closing effective dates and
                SHA-256 digests.
              </p>
              {snapshot.schoolGraphs.every((g) => g.versionHistory.length === 0) ? (
                <p>No superseded record versions recorded yet.</p>
              ) : (
                snapshot.schoolGraphs
                  .filter((g) => g.versionHistory.length > 0)
                  .map((g) => (
                    <div key={g.school.id} className="psrt-card">
                      <h3>{g.school.schoolName}</h3>
                      {g.versionHistory.map((vh) => (
                        <div key={`${vh.priorId}-${vh.currentId}`}>
                          <p>
                            <strong>Series:</strong>{' '}
                            <span className="psrt-mono">{vh.logicalSeriesId}</span> ·{' '}
                            <strong>v{vh.priorVersion}</strong> ({vh.priorEffectiveFrom} →{' '}
                            {vh.priorEffectiveTo || 'superseded'}) →{' '}
                            <strong>v{vh.currentVersion}</strong> (effective{' '}
                            {vh.currentEffectiveFrom})
                          </p>
                          <p className="psrt-mono">
                            Prior Hash: {vh.priorCitation.contentHash.slice(0, 16)}… · Current Hash:{' '}
                            {vh.currentCitation.contentHash.slice(0, 16)}…
                          </p>
                          <div className="psrt-table-wrap">
                            <table className="psrt-table">
                              <thead>
                                <tr>
                                  <th>Changed Field</th>
                                  <th>Archived Prior Value</th>
                                  <th>Current Active Value</th>
                                </tr>
                              </thead>
                              <tbody>
                                {vh.diffs.map((d) => (
                                  <tr key={d.field}>
                                    <td data-label="Changed Field" className="psrt-mono">
                                      {d.field}
                                    </td>
                                    <td data-label="Archived Prior Value">
                                      {String(d.previousValue)}
                                    </td>
                                    <td data-label="Current Active Value">
                                      {String(d.currentValue)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))
              )}
            </article>
          </section>

          {/* TAB 3: SOURCE HEALTH & INGESTION ADAPTERS */}
          <section
            id="psrt-panel-ingestion"
            role="tabpanel"
            aria-labelledby="psrt-tab-ingestion"
            hidden={activeTab !== 'ingestion'}
          >
            <article className="psrt-card">
              <h2>Ingestion Adapters, Validation &amp; Source-Health Monitor</h2>
              <p>
                Run the deterministic portal extract adapter and batch ingestion pipeline (tests
                valid version upgrade, duplicate hash deduplication, and PII/unofficial URL
                rejection).
              </p>
              <button
                type="button"
                className="psrt-btn psrt-btn--primary"
                disabled={!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH)}
                onClick={handleRunSampleIngestion}
              >
                Run Sample Portal Extract Ingestion Batch
              </button>
              {!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH) && (
                <p style={{ marginTop: '0.5rem' }}>
                  Switch preview role to <strong>Data Registry Editor</strong> or{' '}
                  <strong>Portal Maintainer</strong> to run batch ingestion.
                </p>
              )}
              {ingestionOutcome && (
                <div className="psrt-banner psrt-banner--ok" style={{ marginTop: '0.75rem' }}>
                  <strong>Batch Summary:</strong> Accepted {ingestionOutcome.accepted.length} ·
                  Superseded {ingestionOutcome.superseded.length} · Duplicates Skipped{' '}
                  {ingestionOutcome.duplicatesSkipped.length} · Rejected{' '}
                  {ingestionOutcome.rejected.length}
                  {ingestionOutcome.rejected.length > 0 && (
                    <ul>
                      {ingestionOutcome.rejected.map((rej) => (
                        <li key={rej.id}>
                          Rejected <span className="psrt-mono">{rej.id}</span>:{' '}
                          {rej.reasons.join('; ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <h3>All Indexed Records Source Health ({snapshot.healthReport.checks.length})</h3>
              <div className="psrt-table-wrap">
                <table className="psrt-table">
                  <thead>
                    <tr>
                      <th>Record ID</th>
                      <th>Entity</th>
                      <th>Health State</th>
                      <th>Last Verified</th>
                      <th>Diagnostic</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.healthReport.checks.map((chk) => (
                      <tr key={chk.recordId}>
                        <td data-label="Record ID" className="psrt-mono">
                          {chk.recordId}
                        </td>
                        <td data-label="Entity">{chk.entityType}</td>
                        <td data-label="Health State">
                          <HealthBadge state={chk.healthState} />
                        </td>
                        <td data-label="Last Verified">{chk.lastVerifiedDate || 'Unverified'}</td>
                        <td data-label="Diagnostic">{chk.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>

          {/* TAB 4: EDITORIAL REVIEW QUEUE & COMMUNITY OBSERVATIONS */}
          <section
            id="psrt-panel-editorial"
            role="tabpanel"
            aria-labelledby="psrt-tab-editorial"
            hidden={activeTab !== 'editorial'}
          >
            <div className="psrt-two-col">
              <article className="psrt-card">
                <h2>Submit Community Observation (PII-Redacted)</h2>
                <p>
                  Parent or School Management Committee (SMC) observations stay strictly in the
                  unverified community layer and never overwrite official records. Any child,
                  student, teacher, or staff names, phone numbers, or IDs are automatically
                  redacted.
                </p>
                <form onSubmit={handleCommunitySubmit}>
                  <div className="psrt-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="psrt-obs-school">School</label>
                    <select
                      id="psrt-obs-school"
                      className="psrt-select"
                      value={obsSchoolId}
                      onChange={(e) => setObsSchoolId(e.target.value)}
                    >
                      {dataset.schools.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.schoolName} ({s.udiseCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="psrt-field" style={{ marginBottom: '0.65rem' }}>
                    <label htmlFor="psrt-obs-summary">Observation summary</label>
                    <textarea
                      id="psrt-obs-summary"
                      className="psrt-textarea"
                      rows={3}
                      value={obsSummary}
                      onChange={(e) => setObsSummary(e.target.value)}
                      placeholder="Describe physical repair progress or notice board mismatch (avoid student/staff names)..."
                    />
                  </div>
                  <div className="psrt-field" style={{ marginBottom: '0.75rem' }}>
                    <label htmlFor="psrt-obs-url">
                      Optional official portal URL (.gov.in / .nic.in)
                    </label>
                    <input
                      id="psrt-obs-url"
                      type="url"
                      className="psrt-input"
                      value={obsUrl}
                      onChange={(e) => setObsUrl(e.target.value)}
                      placeholder="https://education.maharashtra.gov.in/..."
                    />
                  </div>
                  <button type="submit" className="psrt-btn psrt-btn--primary">
                    Queue Community Observation
                  </button>
                </form>
                {obsNotice && (
                  <p className="psrt-banner" role="status" style={{ marginTop: '0.65rem' }}>
                    {obsNotice}
                  </p>
                )}
              </article>

              <article className="psrt-card">
                <h2>Editorial Review Queue ({snapshot.reviewQueue.length})</h2>
                {!hasPermission(role, PERMISSIONS.VIEW_REVIEW_QUEUE) && (
                  <p>
                    Switch role to <strong>Contributor</strong>, <strong>Editorial Reviewer</strong>
                    , or higher to triage queued conflicts and stale records.
                  </p>
                )}
                {snapshot.reviewQueue.map((item) => {
                  const allowedNext = ALLOWED_REVIEW_TRANSITIONS[item.status] || [];
                  return (
                    <div key={item.id} className="psrt-card" style={{ marginBottom: '0.65rem' }}>
                      <p>
                        <strong className="psrt-mono">{item.id}</strong> ·{' '}
                        <span className="psrt-badge psrt-badge--stale">{item.category}</span> ·{' '}
                        <strong>Status:</strong> {item.status}
                      </p>
                      <p>{item.summary}</p>
                      {hasPermission(role, PERMISSIONS.TRIAGE_REVIEW_ITEM) &&
                        allowedNext.length > 0 && (
                          <div className="psrt-toolbar">
                            {allowedNext.map((next) => (
                              <button
                                key={next}
                                type="button"
                                className="psrt-btn"
                                onClick={() => handleTransitionReview(item.id, next)}
                              >
                                Move → {next}
                              </button>
                            ))}
                          </div>
                        )}
                    </div>
                  );
                })}
              </article>
            </div>
          </section>

          {/* TAB 5: EXPORTS, PRIVACY & SCHEMAS */}
          <section
            id="psrt-panel-governance"
            role="tabpanel"
            aria-labelledby="psrt-tab-governance"
            hidden={activeTab !== 'governance'}
          >
            <article className="psrt-card">
              <h2>Data Layer Separation, Retention &amp; Safe Exports</h2>
              <ul>
                <li>
                  <strong>Official Records:</strong> {RETENTION_POLICY.officialRecords}
                </li>
                <li>
                  <strong>Derived Values &amp; Estimates:</strong> {RETENTION_POLICY.derivedValues}
                </li>
                <li>
                  <strong>Community Submissions:</strong> {RETENTION_POLICY.communitySubmissions}
                </li>
                <li>
                  <strong>Zero Child / Staff PII:</strong>{' '}
                  {RETENTION_POLICY.personalStudentOrStaffPii}
                </li>
                <li>
                  <strong>Browser Overlay Key:</strong> <span className="psrt-mono">{STORAGE_KEY}</span>
                </li>
              </ul>

              <div className="psrt-toolbar" style={{ marginTop: '0.85rem' }}>
                <button
                  type="button"
                  className="psrt-btn psrt-btn--primary"
                  onClick={() =>
                    triggerDownload(
                      'school-repair-traceability.csv',
                      exportPortalCsv(filteredGraphs),
                      'text/csv;charset=utf-8',
                    )
                  }
                >
                  Download Formula-Safe CSV
                </button>
                <button
                  type="button"
                  className="psrt-btn"
                  onClick={() =>
                    triggerDownload(
                      'school-repair-traceability.json',
                      exportPortalJson(snapshot, {
                        includeCommunity: includeCommunityExport,
                        role,
                      }),
                      'application/json;charset=utf-8',
                    )
                  }
                >
                  Download Safe JSON Bundle
                </button>
                {hasPermission(role, PERMISSIONS.EXPORT_COMMUNITY_SUBMISSIONS) && (
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                    <input
                      type="checkbox"
                      checked={includeCommunityExport}
                      onChange={(e) => setIncludeCommunityExport(e.target.checked)}
                    />
                    Include unverified community notes in JSON
                  </label>
                )}
              </div>

              <p style={{ marginTop: '1rem' }}>
                Full entity schema definitions, ingestion validation rules, and maintainer
                cadence procedures are documented in{' '}
                <code>docs/issue-5601-public-school-repair-traceability-portal.md</code>.
              </p>
            </article>
          </section>
        </>
      )}
    </div>
  );
}
