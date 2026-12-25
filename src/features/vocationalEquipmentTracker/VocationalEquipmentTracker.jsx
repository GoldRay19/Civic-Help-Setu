/**
 * @file VocationalEquipmentTracker.jsx
 * @description Public Government Vocational Training Equipment Procurement and
 * Commissioning Tracker (#5644).
 *
 * Route: /learn/vocational-equipment-tracker
 *
 * Key guarantees:
 *   - Procurement status and operational lab availability are always distinct
 *   - Official data, derived analysis, and public submissions are visibly separated
 *   - Stale, conflicting, review-warning, and unavailable sources are visibly flagged
 *   - Learner personal data is strictly excluded and auto-redacted in submissions
 *   - Role-based editorial review boundaries fail closed to public_viewer
 *   - No official accreditation, compliance certification, or legal decisions
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CORRECTION_STATE_LABELS,
  CURRENT_SCHEMA_VERSION,
  DATA_LAYER_LABELS,
  ENTITY_REQUIRED_FIELDS,
  ENTITY_TYPES,
  OPERATIONAL_STATUSES,
  OPERATIONAL_STATUS_LABELS,
  PROCUREMENT_STATUSES,
  PROCUREMENT_STATUS_LABELS,
  SOURCE_HEALTH_LABELS,
} from './schemas.js';
import {
  MAINTENANCE_OWNERSHIP,
  OUT_OF_SCOPE_NOTICE,
  REFERENCE_AUDIT_DATE,
  SEED_AUTHORITIES,
  SEED_DOCUMENTS,
  SEED_LOCATIONS,
  SEED_PROJECTS,
  SEED_PROJECT_HISTORY,
  SEED_PUBLIC_SUBMISSIONS,
  SEED_SERVICES,
  SEED_STATUSES,
  SOURCE_LIMITATIONS,
  UPDATE_FREQUENCY_SCHEDULE,
} from './catalog.js';
import { ingestRecordsBatch } from './ingestion.js';
import {
  ROLES,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  buildSafeCsvExport,
  buildSafeJsonExport,
  canTransitionCorrectionState,
  hasPermission,
  resolveRole,
  sanitizePublicSubmission,
  sanitizeReviewNote,
} from './privacy.js';
import {
  buildEnrichedProjects,
  buildProjectTimeline,
  buildVersionHistoryDiffs,
  computeSummaryMetrics,
  filterProjects,
  runTraceabilityAudit,
} from './trackerEngine.js';
import { clearTrackerState, loadTrackerState, saveTrackerState } from './storage.js';
import './tracker.css';

const TABS = Object.freeze([
  { id: 'overview', label: 'Equipment Register' },
  { id: 'timeline', label: 'Linked Timeline & Evidence' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'corrections', label: 'Public Correction Queue' },
  { id: 'governance', label: 'Governance & Docs' },
]);

const SAMPLE_INGESTION_BATCH = Object.freeze([
  {
    id: 'proj-cnc-pune-01',
    logicalSeriesId: 'series-mh-pune-cnc-01',
    entityType: 'project',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    recordRevision: '1.1.0',
    dataLayer: 'official',
    authorityId: 'auth-dvet-mh',
    serviceId: 'svc-cnc-modernisation',
    locationId: 'loc-iti-pune-cnc',
    title: 'CNC Turning Centre Package (8 Units) & Coolant Recovery',
    trade: 'Turner / CNC Operator',
    equipmentSummary: '8 benchtop CNC turning centres with enclosed safety guards, UPS backup, and coolant filtration skids.',
    sanctionedQuantity: 8,
    installedQuantity: 8,
    commissionedQuantity: 8,
    awardValueInr: 14800000,
    vendorName: 'Deccan Precision Tools Consortium',
    procurementStatus: 'delivered',
    operationalStatus: 'commissioned_available',
    nextMaintenanceDate: '2027-02-15',
    provenance: {
      sourceName: 'DVET Maharashtra GeM Award & Lab Notice Bundle',
      sourceUrl: 'https://dvet.maharashtra.gov.in/procurement/pune-cnc-2026',
      publishedAt: '2026-10-18',
      retrievedAt: '2026-12-10T09:15:00Z',
      reviewedAt: '2026-12-10',
      documentVersion: '1.1.0',
    },
  },
  {
    id: 'proj-bad-url-sample',
    logicalSeriesId: 'series-bad-01',
    entityType: 'project',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: 'official',
    authorityId: 'auth-dgt-msde',
    serviceId: 'svc-ev-diagnostics',
    locationId: 'loc-nsti-bengaluru-ev',
    title: 'Unofficial Blog Equipment Claim',
    trade: 'Electrician',
    equipmentSummary: 'Sample invalid record citing non-government HTTP domain.',
    sanctionedQuantity: 4,
    awardValueInr: 500000,
    vendorName: 'Example Vendor',
    procurementStatus: 'awarded',
    operationalStatus: 'unverified',
    provenance: {
      sourceName: 'Unverified Blog Post',
      sourceUrl: 'http://example.com/blog/equipment',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-11-02T09:00:00Z',
      reviewedAt: '2026-11-02',
      documentVersion: '1.0.0',
    },
  },
  {
    id: 'proj-bad-pii-sample',
    logicalSeriesId: 'series-bad-02',
    entityType: 'project',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: 'official',
    authorityId: 'auth-dgt-msde',
    serviceId: 'svc-ev-diagnostics',
    locationId: 'loc-nsti-bengaluru-ev',
    title: 'Batch Record Containing Learner PII',
    trade: 'Electrician',
    equipmentSummary: 'Sample invalid record carrying learnerName field.',
    sanctionedQuantity: 2,
    awardValueInr: 250000,
    vendorName: 'Example Vendor',
    procurementStatus: 'awarded',
    operationalStatus: 'unverified',
    learnerName: 'Redacted Test Entry',
    provenance: {
      sourceName: 'DGT Portal',
      sourceUrl: 'https://dgt.gov.in/sample',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-11-02T09:00:00Z',
      reviewedAt: '2026-11-02',
      documentVersion: '1.0.0',
    },
  },
  {
    id: 'proj-solar-guindy-01',
    logicalSeriesId: 'series-tn-guindy-solar-01',
    entityType: 'project',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    recordRevision: '1.3.0',
    dataLayer: 'official',
    authorityId: 'auth-dtet-tn',
    serviceId: 'svc-solar-pv-lab',
    locationId: 'loc-iti-guindy-solar',
    title: 'Grid-Tie Solar PV Training Array & Micro-Inverter Skids',
    trade: 'Solar Technician (Electrical)',
    equipmentSummary: '12 modular 1 kW solar string rigs with MPPT charge controllers and earthing fault simulators.',
    sanctionedQuantity: 12,
    installedQuantity: 12,
    commissionedQuantity: 12,
    awardValueInr: 7650000,
    vendorName: 'Coromandel Renewables Integration',
    procurementStatus: 'delivered',
    operationalStatus: 'commissioned_available',
    nextMaintenanceDate: '2027-02-20',
    provenance: {
      sourceName: 'DET Tamil Nadu Updated Feeder Sign-Off',
      sourceUrl: 'https://skilltraining.tn.gov.in/equipment/guindy-solar-2026-v13',
      publishedAt: '2026-12-21',
      retrievedAt: '2026-12-22T09:00:00Z',
      reviewedAt: '2026-12-22',
      documentVersion: '1.3.0',
    },
  },
]);

function formatInr(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `₹${(value / 100000).toFixed(2)} Lakh`;
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function VocationalEquipmentTracker() {
  const [activeTab, setActiveTab] = useState('overview');
  const [role, setRole] = useState('public_viewer');
  const [selectedProjectId, setSelectedProjectId] = useState(SEED_PROJECTS[0].id);

  // Filters
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [procurementFilter, setProcurementFilter] = useState('all');
  const [operationalFilter, setOperationalFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [onlyGap, setOnlyGap] = useState(false);

  // Local client-side submission queue (persisted safely with memory fallback)
  const [submissions, setSubmissions] = useState(() => {
    const { state } = loadTrackerState('submissions');
    if (Array.isArray(state) && state.length > 0) return state;
    return [...SEED_PUBLIC_SUBMISSIONS];
  });

  // Public submission form state
  const [subProjectId, setSubProjectId] = useState(SEED_PROJECTS[1].id);
  const [subCategory, setSubCategory] = useState('status_mismatch');
  const [subSummary, setSubSummary] = useState('');
  const [subEvidenceNote, setSubEvidenceNote] = useState('');
  const [subEvidenceUrl, setSubEvidenceUrl] = useState('');
  const [subAlias, setSubAlias] = useState('');
  const [feedback, setFeedback] = useState(null);

  // Role-gated review note input
  const [reviewNotes, setReviewNotes] = useState({});

  // Export option
  const [includeUnverifiedInExport, setIncludeUnverifiedInExport] = useState(false);

  // Ingestion dry-run result
  const [ingestionResult, setIngestionResult] = useState(null);

  useEffect(() => {
    saveTrackerState('submissions', submissions);
  }, [submissions]);

  const safeRole = resolveRole(role);
  const canViewQueue = hasPermission(safeRole, 'view_correction_queue');
  const canRunIngestion = hasPermission(safeRole, 'run_ingestion_batch');
  const canExportUnverified = hasPermission(safeRole, 'export_unverified_submissions');
  const canViewAuditTrail = hasPermission(safeRole, 'view_audit_trail');

  const enrichedProjects = useMemo(
    () =>
      buildEnrichedProjects({
        authorities: SEED_AUTHORITIES,
        services: SEED_SERVICES,
        locations: SEED_LOCATIONS,
        projects: SEED_PROJECTS,
        documents: SEED_DOCUMENTS,
        statuses: SEED_STATUSES,
        referenceDate: REFERENCE_AUDIT_DATE,
      }),
    []
  );

  const states = useMemo(
    () => [...new Set(enrichedProjects.map((p) => p.state))].sort(),
    [enrichedProjects]
  );

  const filteredProjects = useMemo(
    () =>
      filterProjects(enrichedProjects, {
        query,
        state: stateFilter,
        authorityId: authorityFilter,
        procurementStatus: procurementFilter,
        operationalStatus: operationalFilter,
        sourceHealth: healthFilter,
        onlyGap,
      }),
    [enrichedProjects, query, stateFilter, authorityFilter, procurementFilter, operationalFilter, healthFilter, onlyGap]
  );

  const summary = useMemo(
    () => computeSummaryMetrics(enrichedProjects, submissions),
    [enrichedProjects, submissions]
  );

  const traceability = useMemo(
    () => runTraceabilityAudit(enrichedProjects),
    [enrichedProjects]
  );

  const selectedProject = useMemo(
    () => enrichedProjects.find((p) => p.id === selectedProjectId) || enrichedProjects[0] || null,
    [enrichedProjects, selectedProjectId]
  );

  const selectedTimeline = useMemo(
    () => buildProjectTimeline(selectedProject),
    [selectedProject]
  );

  const selectedDiffs = useMemo(
    () => buildVersionHistoryDiffs(selectedProject, SEED_PROJECT_HISTORY[selectedProject?.id] || []),
    [selectedProject]
  );

  function handleResetFilters() {
    setQuery('');
    setStateFilter('all');
    setAuthorityFilter('all');
    setProcurementFilter('all');
    setOperationalFilter('all');
    setHealthFilter('all');
    setOnlyGap(false);
  }

  function handleExportJson() {
    const payload = buildSafeJsonExport({
      role: safeRole,
      includeUnverifiedSubmissions: includeUnverifiedInExport,
      exportedAt: `${REFERENCE_AUDIT_DATE}T00:00:00Z`,
      authorities: SEED_AUTHORITIES,
      services: SEED_SERVICES,
      locations: SEED_LOCATIONS,
      projects: SEED_PROJECTS,
      documents: SEED_DOCUMENTS,
      statuses: SEED_STATUSES,
      derivedSummary: summary,
      publicSubmissions: submissions,
    });
    triggerDownload(
      'vocational-equipment-references.json',
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    const includedText = payload.unverifiedPublicSubmissions
      ? ' (including explicitly opted-in unverified submissions)'
      : ' (official + derived only; unverified public submissions excluded)';
    setFeedback({ type: 'ok', text: `JSON reference bundle prepared${includedText}.` });
  }

  function handleExportCsv() {
    const csv = buildSafeCsvExport(filteredProjects);
    triggerDownload('vocational-equipment-register.csv', csv, 'text/csv;charset=utf-8');
    setFeedback({
      type: 'ok',
      text: `Formula-safe CSV exported for ${filteredProjects.length} visible equipment package(s).`,
    });
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!subSummary.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a concise description of the discrepancy or update.' });
      return;
    }

    const sanitized = sanitizePublicSubmission({
      projectId: subProjectId,
      category: subCategory,
      summary: subSummary,
      evidenceNote: subEvidenceNote,
      evidenceUrl: subEvidenceUrl,
      submitterRoleLabel: subAlias || 'Public Observer',
      submittedAt: new Date().toISOString(),
    });

    setSubmissions((prev) => [sanitized, ...prev]);
    setSubSummary('');
    setSubEvidenceNote('');
    setSubEvidenceUrl('');
    setSubAlias('');

    const redactionMsg =
      sanitized.redactionCount > 0
        ? ` Automatic privacy guard redacted ${sanitized.redactionCount} sensitive pattern(s): ${sanitized.redactionTypes.join(', ')}.`
        : '';

    setFeedback({
      type: 'ok',
      text: `Correction queued (${sanitized.id}) in the isolated public_submission layer. Official records were NOT modified.${redactionMsg}`,
    });
  }

  function handleTransitionSubmission(submissionId, nextState) {
    const target = submissions.find((s) => s.id === submissionId);
    if (!target) return;

    const decision = canTransitionCorrectionState(safeRole, target.status, nextState);
    if (!decision.allowed) {
      setFeedback({ type: 'error', text: decision.reason });
      return;
    }

    const note = sanitizeReviewNote(reviewNotes[submissionId] || `Transitioned to ${CORRECTION_STATE_LABELS[nextState]}.`);
    const now = new Date().toISOString();

    setSubmissions((prev) =>
      prev.map((item) =>
        item.id === submissionId
          ? {
              ...item,
              status: nextState,
              reviewHistory: [
                ...(item.reviewHistory || []),
                {
                  at: now,
                  actorRole: safeRole,
                  fromState: item.status,
                  toState: nextState,
                  note,
                },
              ],
            }
          : item
      )
    );
    setReviewNotes((prev) => ({ ...prev, [submissionId]: '' }));
    setFeedback({
      type: 'ok',
      text: `Submission ${submissionId} moved from "${CORRECTION_STATE_LABELS[target.status]}" to "${CORRECTION_STATE_LABELS[nextState]}" by ${ROLE_LABELS[safeRole]}.`,
    });
  }

  function handleRunIngestionPreview() {
    if (!canRunIngestion) {
      setFeedback({
        type: 'error',
        text: `Role "${ROLE_LABELS[safeRole]}" lacks run_ingestion_batch permission. Switch to Editor or Maintainer to preview batch ingestion.`,
      });
      return;
    }
    const result = ingestRecordsBatch(SAMPLE_INGESTION_BATCH, SEED_PROJECTS, {
      referenceDate: REFERENCE_AUDIT_DATE,
    });
    setIngestionResult(result);
    setFeedback({
      type: 'ok',
      text: `Ingestion preview completed: ${result.accepted.length} accepted (${result.versionUpdates.length} revision update), ${result.duplicatesSkipped.length} duplicate skipped, ${result.rejected.length} rejected.`,
    });
  }

  function handleClearLocalSubmissions() {
    clearTrackerState('submissions');
    setSubmissions([...SEED_PUBLIC_SUBMISSIONS]);
    setFeedback({ type: 'ok', text: 'Local correction queue reset to illustrative seed state.' });
  }

  return (
    <div className="section vet-root">
      <div className="container">
        <Link className="vet-back-link" to="/learn">
          ← Back to learning tools
        </Link>

        <header className="vet-header">
          <p className="vet-kicker">Public Vocational Education Infrastructure · Issue #5644</p>
          <h1>Public Government Vocational Training Equipment Procurement &amp; Commissioning Tracker</h1>
          <p className="vet-lead">
            Trace government ITI and vocational workshop equipment from procurement award through delivery,
            installation certification, commissioning, maintenance (AMC) schedules, and course-lab availability
            notices — using versioned schemas (v{CURRENT_SCHEMA_VERSION}) and explicit source provenance.
          </p>
        </header>

        <div className="vet-banner-grid" aria-label="Scope, privacy, and data distinction notices">
          <div className="vet-callout vet-callout--scope">
            <strong>Non-Certification &amp; Out-of-Scope Notice</strong>
            {OUT_OF_SCOPE_NOTICE}
          </div>
          <div className="vet-callout vet-callout--privacy">
            <strong>No Learner Personal Data</strong>
            Tracks public training lab equipment and official notices only. Learner names, roll numbers, trainee
            IDs, attendance, and assessment marks are rejected by schema validation and redacted from submissions.
          </div>
          <div className="vet-callout vet-callout--distinction">
            <strong>Procurement ≠ Operational Availability</strong>
            A contract award or delivery record never establishes that equipment is installed, commissioned, or open
            for practical batches. Every lab-readiness statement requires a linked commissioning or lab notice.
          </div>
        </div>

        <section className="vet-toolbar" aria-label="Preview role and export controls">
          <div className="vet-role-control">
            <label htmlFor="vet-role-select">
              <strong>Editorial Role Preview:</strong>
            </label>
            <select
              id="vet-role-select"
              value={safeRole}
              onChange={(e) => setRole(resolveRole(e.target.value))}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <span className="vet-meta-note">
              Client-side preview boundary only (production enforces server-verified claims).
            </span>
          </div>

          <div className="vet-actions-row">
            {canExportUnverified && (
              <label style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <input
                  type="checkbox"
                  checked={includeUnverifiedInExport}
                  onChange={(e) => setIncludeUnverifiedInExport(e.target.checked)}
                />
                Include unverified submissions
              </label>
            )}
            <button type="button" className="vet-btn" onClick={handleExportCsv}>
              Export CSV
            </button>
            <button type="button" className="vet-btn vet-btn--primary" onClick={handleExportJson}>
              Export JSON References
            </button>
          </div>
        </section>

        {feedback && (
          <div
            role="status"
            aria-live="polite"
            className={`vet-status-msg ${feedback.type === 'error' ? 'vet-status-msg--error' : ''}`}
          >
            {feedback.text}
          </div>
        )}

        <div className="vet-tabs" role="tablist" aria-label="Tracker sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`vet-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`vet-panel-${tab.id}`}
              className="vet-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: EQUIPMENT REGISTER */}
        {activeTab === 'overview' && (
          <section id="vet-panel-overview" role="tabpanel" aria-labelledby="vet-tab-overview">
            <div className="vet-kpi-grid" aria-label="Summary counts (derived layer)">
              <div className="vet-kpi-card">
                <p className="vet-kpi-label">Tracked Packages</p>
                <p className="vet-kpi-value">{summary.totalPackages}</p>
              </div>
              <div className="vet-kpi-card">
                <p className="vet-kpi-label">Procured / Delivered</p>
                <p className="vet-kpi-value">{summary.procuredDeliveredCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--ok">
                <p className="vet-kpi-label">Commissioned &amp; Lab Available</p>
                <p className="vet-kpi-value">{summary.labAvailableCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--warn">
                <p className="vet-kpi-label">Procured, NOT Operational</p>
                <p className="vet-kpi-value">{summary.procuredNotOperationalCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--danger">
                <p className="vet-kpi-label">Stale / Conflicting / Unavailable</p>
                <p className="vet-kpi-value">
                  {summary.staleCount + summary.conflictingCount + summary.unavailableCount}
                </p>
              </div>
              <div className="vet-kpi-card">
                <p className="vet-kpi-label">Open Correction Items</p>
                <p className="vet-kpi-value">{summary.queuedPublicSubmissionsCount}</p>
              </div>
            </div>

            <div className="vet-filter-grid" aria-label="Cross-source filters">
              <div className="vet-field">
                <label htmlFor="vet-search">Search across sources</label>
                <input
                  id="vet-search"
                  type="search"
                  placeholder="Centre, trade, vendor, ref no..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="vet-field">
                <label htmlFor="vet-state">State</label>
                <select id="vet-state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                  <option value="all">All states</option>
                  {states.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vet-field">
                <label htmlFor="vet-authority">Authority</label>
                <select id="vet-authority" value={authorityFilter} onChange={(e) => setAuthorityFilter(e.target.value)}>
                  <option value="all">All authorities</option>
                  {SEED_AUTHORITIES.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vet-field">
                <label htmlFor="vet-proc-status">Procurement status</label>
                <select
                  id="vet-proc-status"
                  value={procurementFilter}
                  onChange={(e) => setProcurementFilter(e.target.value)}
                >
                  <option value="all">All procurement states</option>
                  {PROCUREMENT_STATUSES.map((ps) => (
                    <option key={ps} value={ps}>
                      {PROCUREMENT_STATUS_LABELS[ps]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vet-field">
                <label htmlFor="vet-op-status">Operational availability</label>
                <select
                  id="vet-op-status"
                  value={operationalFilter}
                  onChange={(e) => setOperationalFilter(e.target.value)}
                >
                  <option value="all">All operational states</option>
                  {OPERATIONAL_STATUSES.map((os) => (
                    <option key={os} value={os}>
                      {OPERATIONAL_STATUS_LABELS[os]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vet-field">
                <label htmlFor="vet-health">Source health</label>
                <select id="vet-health" value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)}>
                  <option value="all">All health states</option>
                  {Object.entries(SOURCE_HEALTH_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="vet-checkbox-field">
                <input
                  id="vet-only-gap"
                  type="checkbox"
                  checked={onlyGap}
                  onChange={(e) => setOnlyGap(e.target.checked)}
                />
                <label htmlFor="vet-only-gap">Only procured &amp; not operational</label>
              </div>
              <div className="vet-checkbox-field">
                <button type="button" className="vet-btn" onClick={handleResetFilters}>
                  Reset filters
                </button>
              </div>
            </div>

            <div className="vet-table-wrap">
              <table className="vet-table">
                <caption>
                  Government Vocational Equipment Register — {filteredProjects.length} of {enrichedProjects.length}{' '}
                  package(s) (reference audit date: {REFERENCE_AUDIT_DATE})
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Equipment Package &amp; Centre</th>
                    <th scope="col">Layer</th>
                    <th scope="col">Procurement Status</th>
                    <th scope="col">Operational Availability</th>
                    <th scope="col">Units (S / I / C)</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Reviewed &amp; Version</th>
                    <th scope="col">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8}>No equipment packages match the current filters.</td>
                    </tr>
                  ) : (
                    filteredProjects.map((pkg) => (
                      <tr key={pkg.id}>
                        <td>
                          <strong>{pkg.title}</strong>
                          <div className="vet-meta-note">
                            {pkg.centreName} · {pkg.labName} ({pkg.district}, {pkg.state})
                          </div>
                          <div className="vet-meta-note">
                            Trade: {pkg.trade} · Value: {formatInr(pkg.awardValueInr)}
                          </div>
                        </td>
                        <td>
                          <span className={`vet-badge vet-badge--${pkg.dataLayer}`}>
                            {DATA_LAYER_LABELS[pkg.dataLayer]}
                          </span>
                        </td>
                        <td>
                          <span className={`vet-badge vet-badge--${pkg.procurementStatus}`}>
                            {PROCUREMENT_STATUS_LABELS[pkg.procurementStatus]}
                          </span>
                        </td>
                        <td>
                          <span className={`vet-badge vet-badge--${pkg.operationalStatus}`}>
                            {OPERATIONAL_STATUS_LABELS[pkg.operationalStatus]}
                          </span>
                          {pkg.isProcuredNotOperational && (
                            <div className="vet-meta-note">Gap: procured, not open for batches</div>
                          )}
                        </td>
                        <td className="vet-mono">
                          {pkg.sanctionedQuantity} / {pkg.installedQuantity ?? '—'} / {pkg.commissionedQuantity ?? '—'}
                        </td>
                        <td>
                          <span className={`vet-badge vet-badge--${pkg.sourceHealth}`}>
                            {SOURCE_HEALTH_LABELS[pkg.sourceHealth]}
                          </span>
                          <div className="vet-meta-note">{pkg.reviewAgeDays !== null ? `${pkg.reviewAgeDays}d ago` : ''}</div>
                        </td>
                        <td className="vet-mono">
                          {pkg.reviewedAt}
                          <div className="vet-meta-note">v{pkg.documentVersion}</div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="vet-btn"
                            onClick={() => {
                              setSelectedProjectId(pkg.id);
                              setActiveTab('timeline');
                            }}
                          >
                            View timeline
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="vet-meta-note">
              Units column key: <strong>S</strong> = Sanctioned, <strong>I</strong> = Installed, <strong>C</strong> =
              Commissioned &amp; verified. Data layer tags distinguish Official Source records from Derived Analysis and
              unverified Public Submissions.
            </p>
          </section>
        )}

        {/* TAB 2: LINKED TIMELINE & EVIDENCE */}
        {activeTab === 'timeline' && (
          <section id="vet-panel-timeline" role="tabpanel" aria-labelledby="vet-tab-timeline">
            <div className="vet-card">
              <div className="vet-field" style={{ maxWidth: '34rem', marginBottom: '0.85rem' }}>
                <label htmlFor="vet-project-picker">Select equipment package to inspect linked evidence</label>
                <select
                  id="vet-project-picker"
                  value={selectedProjectId}
                  onChange={(e) => setSelectedProjectId(e.target.value)}
                >
                  {enrichedProjects.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.centreName} — {pkg.title}
                    </option>
                  ))}
                </select>
              </div>

              {selectedProject && (
                <>
                  <h2>{selectedProject.title}</h2>
                  <p className="vet-meta-note">
                    {selectedProject.centreName} · {selectedProject.labName} · {selectedProject.authorityName} ·
                    Package ID: <span className="vet-mono">{selectedProject.id}</span> · Series:{' '}
                    <span className="vet-mono">{selectedProject.logicalSeriesId}</span>
                  </p>

                  {selectedProject.conflicts.length > 0 && (
                    <div className="vet-callout vet-callout--conflict" style={{ marginTop: '0.85rem' }}>
                      <strong>Cross-Source Conflict Detected (Derived Layer)</strong>
                      <ul className="vet-list-clean">
                        {selectedProject.conflicts.map((c, i) => (
                          <li key={`${c.field}-${i}`}>{c.description}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="vet-split-grid">
                    <div className="vet-card" style={{ marginBottom: 0 }}>
                      <h3>Procurement Record</h3>
                      <p>
                        <span className={`vet-badge vet-badge--${selectedProject.procurementStatus}`}>
                          {PROCUREMENT_STATUS_LABELS[selectedProject.procurementStatus]}
                        </span>{' '}
                        <span className="vet-badge vet-badge--official">Official Source</span>
                      </p>
                      <p className="vet-meta-note">
                        Vendor: <strong>{selectedProject.vendorName}</strong>
                        <br />
                        Award Value: <strong>{formatInr(selectedProject.awardValueInr)}</strong>
                        <br />
                        Sanctioned Qty: <strong>{selectedProject.sanctionedQuantity}</strong>
                      </p>
                    </div>
                    <div className="vet-card" style={{ marginBottom: 0 }}>
                      <h3>Operational Lab Availability</h3>
                      <p>
                        <span className={`vet-badge vet-badge--${selectedProject.operationalStatus}`}>
                          {OPERATIONAL_STATUS_LABELS[selectedProject.operationalStatus]}
                        </span>{' '}
                        <span className={`vet-badge vet-badge--${selectedProject.sourceHealth}`}>
                          {SOURCE_HEALTH_LABELS[selectedProject.sourceHealth]}
                        </span>
                      </p>
                      <p className="vet-meta-note">
                        Installed: <strong>{selectedProject.installedQuantity ?? '—'}</strong> · Commissioned:{' '}
                        <strong>{selectedProject.commissionedQuantity ?? '—'}</strong>
                        <br />
                        Next AMC / Maintenance: <strong>{selectedProject.nextMaintenanceDate || 'Not scheduled'}</strong>
                        <br />
                        Basis: {selectedProject.statusRecord?.availabilityBasis || 'No linked status note'}
                      </p>
                    </div>
                  </div>

                  <p className="vet-meta-note" style={{ marginTop: '0.65rem' }}>
                    Primary provenance:{' '}
                    <a href={selectedProject.sourceUrl} target="_blank" rel="noopener noreferrer">
                      {selectedProject.provenance.sourceName}
                    </a>{' '}
                    · Published {selectedProject.provenance.publishedAt} · Retrieved{' '}
                    {selectedProject.provenance.retrievedAt} · Reviewed {selectedProject.reviewedAt} · Document v
                    {selectedProject.documentVersion}
                  </p>
                </>
              )}
            </div>

            <div className="vet-card">
              <h3>Chronological Document &amp; Notice Timeline</h3>
              {selectedTimeline.length === 0 ? (
                <p>No linked documents recorded for this package.</p>
              ) : (
                <ol className="vet-timeline">
                  {selectedTimeline.map((entry) => (
                    <li key={entry.id} className="vet-timeline-item">
                      <div className="vet-timeline-meta">
                        <span className="vet-mono">{entry.date}</span>
                        <span className="vet-badge vet-badge--derived">{entry.documentTypeLabel}</span>
                        <span className="vet-badge vet-badge--official">Official Source</span>
                        {entry.sourceAvailability !== 'available' && (
                          <span className="vet-badge vet-badge--unavailable">
                            Snapshot ({entry.sourceAvailability})
                          </span>
                        )}
                        <span className="vet-mono">v{entry.documentVersion}</span>
                      </div>
                      <strong>{entry.title}</strong>
                      <p style={{ margin: '0.25rem 0' }}>{entry.summary}</p>
                      <p className="vet-meta-note">
                        Ref: <span className="vet-mono">{entry.referenceNumber}</span> · Source:{' '}
                        <a href={entry.sourceUrl} target="_blank" rel="noopener noreferrer">
                          {entry.sourceName}
                        </a>{' '}
                        · Retrieved {entry.retrievedAt} · Reviewed {entry.reviewedAt}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            <div className="vet-card">
              <h3>Version History &amp; Field-Level Diffs</h3>
              {selectedDiffs.length === 0 ? (
                <p className="vet-meta-note">No superseded prior revision recorded for this package yet.</p>
              ) : (
                selectedDiffs.map((diff) => (
                  <div key={`${diff.fromRevision}-${diff.toRevision}`}>
                    <p>
                      Revision <strong>v{diff.fromRevision}</strong> (reviewed {diff.fromReviewedAt}) →{' '}
                      <strong>v{diff.toRevision}</strong> (reviewed {diff.toReviewedAt})
                    </p>
                    <ul className="vet-diff-list">
                      {diff.changes.map((chg) => (
                        <li key={chg.field} className="vet-diff-item">
                          <span className="vet-mono">
                            <strong>{chg.field}</strong>
                          </span>
                          : <span>{chg.before === null ? '—' : String(chg.before)}</span> →{' '}
                          <strong>{chg.after === null ? '—' : String(chg.after)}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* TAB 3: SOURCE HEALTH & INGESTION */}
        {activeTab === 'health' && (
          <section id="vet-panel-health" role="tabpanel" aria-labelledby="vet-tab-health">
            <div className="vet-kpi-grid" aria-label="Source health breakdown">
              <div className="vet-kpi-card vet-kpi-card--ok">
                <p className="vet-kpi-label">Healthy (≤120d)</p>
                <p className="vet-kpi-value">{summary.healthyCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--warn">
                <p className="vet-kpi-label">Review Warning (121–180d)</p>
                <p className="vet-kpi-value">{summary.reviewWarningCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--danger">
                <p className="vet-kpi-label">Stale (&gt;180d)</p>
                <p className="vet-kpi-value">{summary.staleCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--danger">
                <p className="vet-kpi-label">Conflicting</p>
                <p className="vet-kpi-value">{summary.conflictingCount}</p>
              </div>
              <div className="vet-kpi-card vet-kpi-card--danger">
                <p className="vet-kpi-label">Unavailable</p>
                <p className="vet-kpi-value">{summary.unavailableCount}</p>
              </div>
              <div className="vet-kpi-card">
                <p className="vet-kpi-label">Traceability Audit</p>
                <p className="vet-kpi-value">
                  {traceability.traceableCount}/{traceability.totalChecked}
                </p>
              </div>
            </div>

            <div className="vet-table-wrap">
              <table className="vet-table">
                <caption>Per-Package Source Health &amp; Traceability Check (Derived Analysis)</caption>
                <thead>
                  <tr>
                    <th scope="col">Package</th>
                    <th scope="col">Health State</th>
                    <th scope="col">Reason</th>
                    <th scope="col">Retrieved At</th>
                    <th scope="col">Reviewed At</th>
                  </tr>
                </thead>
                <tbody>
                  {enrichedProjects.map((pkg) => (
                    <tr key={pkg.id}>
                      <td>
                        <strong>{pkg.id}</strong>
                        <div className="vet-meta-note">{pkg.centreName}</div>
                      </td>
                      <td>
                        <span className={`vet-badge vet-badge--${pkg.sourceHealth}`}>
                          {SOURCE_HEALTH_LABELS[pkg.sourceHealth]}
                        </span>
                      </td>
                      <td>{pkg.sourceHealthReason}</td>
                      <td className="vet-mono">{pkg.provenance.retrievedAt}</td>
                      <td className="vet-mono">{pkg.reviewedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="vet-card">
              <h2>Validated Ingestion Preview (Role-Gated: Editor / Maintainer)</h2>
              <p className="vet-meta-note">
                Runs schema validation, HTTPS <code>.gov.in</code>/<code>.nic.in</code> enforcement, learner PII
                rejection, exact deduplication, revision tracking, and conflict checks on a sample 4-record batch.
              </p>
              <div className="vet-actions-row" style={{ marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="vet-btn vet-btn--primary"
                  onClick={handleRunIngestionPreview}
                  disabled={!canRunIngestion}
                >
                  Run Sample Ingestion Batch
                </button>
                {!canRunIngestion && (
                  <span className="vet-meta-note">
                    Requires <strong>Editor</strong> or <strong>Maintainer</strong> role in the preview selector above.
                  </span>
                )}
              </div>

              {ingestionResult && (
                <div style={{ marginTop: '1rem' }}>
                  <p>
                    <strong>Accepted:</strong> {ingestionResult.accepted.length} ·{' '}
                    <strong>Revision Updates:</strong> {ingestionResult.versionUpdates.length} ·{' '}
                    <strong>Duplicates Skipped:</strong> {ingestionResult.duplicatesSkipped.length} ·{' '}
                    <strong>Rejected:</strong> {ingestionResult.rejected.length}
                  </p>
                  <ul className="vet-diff-list">
                    {ingestionResult.accepted.map((a) => (
                      <li key={`acc-${a.record.id}`} className="vet-diff-item">
                        <span className="vet-badge vet-badge--healthy">Accepted</span>{' '}
                        <span className="vet-mono">{a.record.id}</span> (v{a.record.provenance.documentVersion})
                      </li>
                    ))}
                    {ingestionResult.duplicatesSkipped.map((d) => (
                      <li key={`dup-${d.id}`} className="vet-diff-item">
                        <span className="vet-badge vet-badge--public_submission">Duplicate Skipped</span>{' '}
                        <span className="vet-mono">{d.id}</span> — {d.reason}
                      </li>
                    ))}
                    {ingestionResult.rejected.map((r) => (
                      <li key={`rej-${r.id}`} className="vet-diff-item">
                        <span className="vet-badge vet-badge--conflicting">Rejected</span>{' '}
                        <span className="vet-mono">{r.id}</span> — {r.errors.join(' ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 4: PUBLIC CORRECTION QUEUE */}
        {activeTab === 'corrections' && (
          <section id="vet-panel-corrections" role="tabpanel" aria-labelledby="vet-tab-corrections">
            <div className="vet-card">
              <h2>Submit a Public Correction Request</h2>
              <p className="vet-meta-note">
                Submissions enter the isolated <span className="vet-badge vet-badge--public_submission">Public Submission (Unverified)</span>{' '}
                queue and <strong>never modify official records</strong> without editorial review backed by an official
                source. Do NOT include learner names, roll numbers, phone numbers, emails, Aadhaar, or PANs — automated
                redaction strips detected patterns locally.
              </p>

              <form className="vet-form" onSubmit={handleSubmitCorrection} style={{ marginTop: '0.85rem' }}>
                <div className="vet-split-grid">
                  <div className="vet-field">
                    <label htmlFor="vet-sub-project">Related equipment package</label>
                    <select
                      id="vet-sub-project"
                      value={subProjectId}
                      onChange={(e) => setSubProjectId(e.target.value)}
                    >
                      {SEED_PROJECTS.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id} — {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="vet-field">
                    <label htmlFor="vet-sub-category">Correction category</label>
                    <select
                      id="vet-sub-category"
                      value={subCategory}
                      onChange={(e) => setSubCategory(e.target.value)}
                    >
                      <option value="status_mismatch">Procurement vs operational mismatch</option>
                      <option value="conflicting_notice">Conflicting official notices</option>
                      <option value="broken_link">Unavailable / broken official URL</option>
                      <option value="maintenance_update">Maintenance / AMC hold update</option>
                    </select>
                  </div>
                </div>

                <div className="vet-field">
                  <label htmlFor="vet-sub-summary">Description of discrepancy or official update (required)</label>
                  <textarea
                    id="vet-sub-summary"
                    rows={3}
                    value={subSummary}
                    onChange={(e) => setSubSummary(e.target.value)}
                    placeholder="Reference public notice numbers or equipment counts only. Do not include learner details."
                  />
                </div>

                <div className="vet-split-grid">
                  <div className="vet-field">
                    <label htmlFor="vet-sub-url">Official HTTPS reference URL (optional)</label>
                    <input
                      id="vet-sub-url"
                      type="url"
                      placeholder="https://dvet.maharashtra.gov.in/..."
                      value={subEvidenceUrl}
                      onChange={(e) => setSubEvidenceUrl(e.target.value)}
                    />
                  </div>
                  <div className="vet-field">
                    <label htmlFor="vet-sub-alias">Observer role label (optional, no full name)</label>
                    <input
                      id="vet-sub-alias"
                      type="text"
                      placeholder="e.g., Community Observer"
                      value={subAlias}
                      onChange={(e) => setSubAlias(e.target.value)}
                    />
                  </div>
                </div>

                <div className="vet-field">
                  <label htmlFor="vet-sub-note">Public notice reference note (optional)</label>
                  <input
                    id="vet-sub-note"
                    type="text"
                    placeholder="e.g., Notice board circular ITI-SATPUR/LAB/2026/19"
                    value={subEvidenceNote}
                    onChange={(e) => setSubEvidenceNote(e.target.value)}
                  />
                </div>

                <div className="vet-actions-row">
                  <button type="submit" className="vet-btn vet-btn--primary">
                    Queue Sanitized Correction
                  </button>
                  <button type="button" className="vet-btn" onClick={handleClearLocalSubmissions}>
                    Reset Local Queue
                  </button>
                </div>
              </form>
            </div>

            <div className="vet-card">
              <h3>Isolated Correction Review Queue ({submissions.length} item(s))</h3>
              {!canViewQueue ? (
                <p className="vet-meta-note">
                  Viewing and triaging the editorial correction queue requires the <strong>Contributor</strong>,{' '}
                  <strong>Reviewer</strong>, <strong>Editor</strong>, or <strong>Maintainer</strong> preview role.
                  Your own submitted corrections remain stored locally in this browser.
                </p>
              ) : (
                <div className="vet-timeline">
                  {submissions.map((item) => (
                    <div key={item.id} className="vet-timeline-item">
                      <div className="vet-timeline-meta">
                        <span className="vet-mono">{item.id}</span>
                        <span className="vet-badge vet-badge--public_submission">
                          Public Submission (Unverified)
                        </span>
                        <span className="vet-badge vet-badge--review_warning">
                          {CORRECTION_STATE_LABELS[item.status] || item.status}
                        </span>
                        <span className="vet-mono">Package: {item.projectId}</span>
                        {item.redactionCount > 0 && (
                          <span className="vet-badge vet-badge--derived">
                            {item.redactionCount} PII pattern(s) redacted
                          </span>
                        )}
                      </div>
                      <p style={{ margin: '0.25rem 0' }}>{item.summary}</p>
                      <p className="vet-meta-note">
                        Submitted by {item.submitterRoleLabel} · Category: {item.category} ·{' '}
                        {item.evidenceNote || 'No note provided'}
                      </p>

                      {hasPermission(safeRole, 'triage_correction') && (
                        <div style={{ marginTop: '0.6rem' }}>
                          <input
                            type="text"
                            aria-label={`Review note for ${item.id}`}
                            placeholder="Editorial review note (auto-redacted)"
                            value={reviewNotes[item.id] || ''}
                            onChange={(e) =>
                              setReviewNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            style={{ width: '100%', maxWidth: '30rem', marginBottom: '0.45rem' }}
                          />
                          <div className="vet-actions-row">
                            {['under_review', 'needs_evidence', 'verified_for_draft', 'published_overlay', 'rejected'].map(
                              (next) => {
                                const check = canTransitionCorrectionState(safeRole, item.status, next);
                                if (!check.allowed) return null;
                                return (
                                  <button
                                    key={next}
                                    type="button"
                                    className="vet-btn"
                                    onClick={() => handleTransitionSubmission(item.id, next)}
                                  >
                                    Mark: {CORRECTION_STATE_LABELS[next]}
                                  </button>
                                );
                              }
                            )}
                          </div>
                        </div>
                      )}

                      {canViewAuditTrail && item.reviewHistory?.length > 0 && (
                        <ul className="vet-diff-list" style={{ marginTop: '0.55rem' }}>
                          {item.reviewHistory.map((h, i) => (
                            <li key={`${item.id}-hist-${i}`} className="vet-diff-item">
                              <span className="vet-mono">{h.at.slice(0, 10)}</span> ·{' '}
                              <strong>{ROLE_LABELS[h.actorRole] || h.actorRole}</strong> →{' '}
                              {CORRECTION_STATE_LABELS[h.toState] || h.toState}: {h.note}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* TAB 5: GOVERNANCE & DOCS */}
        {activeTab === 'governance' && (
          <section id="vet-panel-governance" role="tabpanel" aria-labelledby="vet-tab-governance">
            <div className="vet-table-wrap">
              <table className="vet-table">
                <caption>Update Frequency Schedule</caption>
                <thead>
                  <tr>
                    <th scope="col">Record Category</th>
                    <th scope="col">Cadence</th>
                    <th scope="col">Warning Window</th>
                    <th scope="col">Stale After</th>
                    <th scope="col">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {UPDATE_FREQUENCY_SCHEDULE.map((row) => (
                    <tr key={row.recordCategory}>
                      <td>
                        <strong>{row.recordCategory}</strong>
                      </td>
                      <td>{row.cadence}</td>
                      <td>{row.reviewWindowDays} days</td>
                      <td>{row.staleAfterDays} days</td>
                      <td>{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="vet-split-grid">
              <div className="vet-card">
                <h2>Source Limitations</h2>
                <ul className="vet-list-clean">
                  {SOURCE_LIMITATIONS.map((lim) => (
                    <li key={lim}>{lim}</li>
                  ))}
                </ul>
              </div>
              <div className="vet-card">
                <h2>Maintenance Ownership</h2>
                <ul className="vet-list-clean">
                  <li>
                    <strong>Module Maintainers:</strong> {MAINTENANCE_OWNERSHIP.moduleMaintainers}
                  </li>
                  <li>
                    <strong>Editorial Review Role:</strong> {MAINTENANCE_OWNERSHIP.editorialReviewerRole}
                  </li>
                  <li>
                    <strong>Schema &amp; Version Steward:</strong> {MAINTENANCE_OWNERSHIP.schemaSteward}
                  </li>
                  <li>
                    <strong>Escalation Channel:</strong> {MAINTENANCE_OWNERSHIP.escalationChannel}
                  </li>
                  <li>
                    <strong>Backup Review Cadence:</strong> {MAINTENANCE_OWNERSHIP.backupReviewCadence}
                  </li>
                </ul>
              </div>
            </div>

            <div className="vet-table-wrap">
              <table className="vet-table">
                <caption>Versioned Schema Reference (v{CURRENT_SCHEMA_VERSION}, migrates from v0.9.0)</caption>
                <thead>
                  <tr>
                    <th scope="col">Entity</th>
                    <th scope="col">Required Fields</th>
                  </tr>
                </thead>
                <tbody>
                  {ENTITY_TYPES.map((et) => (
                    <tr key={et}>
                      <td className="vet-mono">
                        <strong>{et}</strong>
                      </td>
                      <td className="vet-mono">{ENTITY_REQUIRED_FIELDS[et].join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="vet-table-wrap">
              <table className="vet-table">
                <caption>Role-Based Editorial Permission Matrix (Unknown Roles Fail Closed to Public Viewer)</caption>
                <thead>
                  <tr>
                    <th scope="col">Role</th>
                    <th scope="col">Permissions</th>
                  </tr>
                </thead>
                <tbody>
                  {ROLES.map((r) => (
                    <tr key={r}>
                      <td>
                        <strong>{ROLE_LABELS[r]}</strong>
                      </td>
                      <td className="vet-mono">{ROLE_PERMISSIONS[r].join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
