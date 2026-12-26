import { useEffect, useMemo, useState } from 'react';
import { Link, useInRouterContext } from 'react-router-dom';
import {
  CLOSURE_REASON_LABELS,
  CLOSURE_REASONS,
  CLOSURE_SCOPE_LABELS,
  CLOSURE_SCOPES,
  CONFIDENCE_STATUS_LABELS,
  CONFIDENCE_STATUSES,
  OUTDATED_REPORT_CATEGORIES,
  OUTDATED_REPORT_CATEGORY_LABELS,
  OUTDATED_REPORT_STATUS_LABELS,
  PARK_AMENITIES,
  PARK_AMENITY_LABELS,
  SOURCE_HEALTH_LABELS,
} from './schemas.js';
import {
  ROLE_LABELS,
  ROLES,
  canPerform,
  normalizeRole,
} from './privacy.js';
import {
  createCitizenObservation,
  createOutdatedRecordReport,
  ingestParkBatch,
  transitionOutdatedReportStatus,
} from './ingestion.js';
import {
  buildAccessibleStatusSummaryText,
  buildParkTimeline,
  buildParkTrackerIndex,
  computeTrackerKpis,
  exportParkRecordsCsv,
  exportParkRecordsJson,
  filterParks,
} from './trackerEngine.js';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_OUTDATED_REPORTS,
  INITIAL_PARK_RECORDS,
  REFERENCE_CLOCK,
  SAMPLE_INGESTION_PRESETS,
} from './catalog.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
} from './storage.js';
import './tracker.css';

const TABS = [
  { id: 'closures', label: 'Closures & Status Views' },
  { id: 'contracts', label: 'Contracts & Milestones' },
  { id: 'observations', label: 'Citizen Accessibility Reports' },
  { id: 'report-outdated', label: 'Report Outdated Record' },
  { id: 'ingestion', label: 'Ingestion & Source Health' },
  { id: 'governance', label: 'Governance & Privacy' },
];

const INITIAL_FILTERS = {
  query: '',
  municipality: 'all',
  closureScope: 'all',
  reasonCategory: 'all',
  amenity: 'all',
  confidenceStatus: 'all',
  scenarioFlag: 'all',
};

const COMPARISON_STATUS_LABELS = Object.freeze({
  completed_as_scheduled: 'Completed on Original Schedule',
  completed_after_revision: 'Completed After Official Schedule Revision',
  schedule_revised_pending: 'Schedule Revised — Completion Pending',
  past_original_target_no_completion: 'Past Original Target — Completion Notice Not Published',
  in_progress_within_target: 'In Progress Within Target Window',
});

function SafeRouteLink({ to, className, onFallbackClick, children }) {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return (
      <Link to={to} className={className}>
        {children}
      </Link>
    );
  }
  return (
    <a
      href={to}
      className={className}
      onClick={(e) => {
        if (onFallbackClick) {
          e.preventDefault();
          onFallbackClick();
        }
      }}
    >
      {children}
    </a>
  );
}

function getScopeBadgeClass(scope) {
  if (scope === 'open') return 'mpct-badge mpct-badge-open';
  if (scope === 'partial_closure') return 'mpct-badge mpct-badge-partial';
  if (scope === 'emergency_closure') return 'mpct-badge mpct-badge-danger';
  return 'mpct-badge mpct-badge-warning';
}

function getConfidenceBadgeClass(status) {
  if (status === 'verified_official') return 'mpct-badge mpct-badge-official';
  if (status === 'official_revised' || status === 'expected_date_unpublished') {
    return 'mpct-badge mpct-badge-warning';
  }
  if (status === 'conflicting_official' || status === 'source_unavailable') {
    return 'mpct-badge mpct-badge-danger';
  }
  if (status === 'unverified_citizen_observation') return 'mpct-badge mpct-badge-citizen';
  return 'mpct-badge mpct-badge-derived';
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Non-browser test runtimes safely skip download.
  }
}

export default function MunicipalParkClosureTracker({
  initialTab = 'closures',
  initialParkId = '',
}) {
  const [persisted] = useState(() =>
    loadTrackerState({
      records: INITIAL_PARK_RECORDS,
      outdatedReports: INITIAL_OUTDATED_REPORTS,
      auditLog: INITIAL_AUDIT_LOG,
    }),
  );

  const [records, setRecords] = useState(persisted.records);
  const [outdatedReports, setOutdatedReports] = useState(persisted.outdatedReports);
  const [auditLog, setAuditLog] = useState(persisted.auditLog);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [role, setRole] = useState('public_viewer');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [selectedParkId, setSelectedParkId] = useState(
    initialParkId ||
      persisted.records.find((r) => r.entityType === 'park')?.id ||
      '',
  );
  const [includeObsInExport, setIncludeObsInExport] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  // Citizen accessibility / amenity observation form
  const [obsParkId, setObsParkId] = useState(
    initialParkId ||
      persisted.records.find((r) => r.entityType === 'park')?.id ||
      '',
  );
  const [obsAmenity, setObsAmenity] = useState('accessible_ramp_and_pathway');
  const [obsDate, setObsDate] = useState(REFERENCE_CLOCK.slice(0, 10));
  const [obsLocation, setObsLocation] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFeedback, setObsFeedback] = useState(null);

  // Outdated record report form
  const [outParkId, setOutParkId] = useState(
    initialParkId ||
      persisted.records.find((r) => r.entityType === 'park')?.id ||
      '',
  );
  const [outCategory, setOutCategory] = useState('park_already_reopened');
  const [outSummary, setOutSummary] = useState('');
  const [outDetails, setOutDetails] = useState('');
  const [outUrl, setOutUrl] = useState('');
  const [outFeedback, setOutFeedback] = useState(null);
  const [reviewerNotes, setReviewerNotes] = useState({});

  // Ingestion sandbox state
  const [ingestionPreset, setIngestionPreset] = useState('validEmergencyNotice');
  const [ingestionJson, setIngestionJson] = useState(() =>
    JSON.stringify(SAMPLE_INGESTION_PRESETS.validEmergencyNotice.payload, null, 2),
  );
  const [ingestionReport, setIngestionReport] = useState(null);
  const [ingestionError, setIngestionError] = useState('');

  useEffect(() => {
    saveTrackerState({ records, outdatedReports, auditLog });
  }, [records, outdatedReports, auditLog]);

  const effectiveRole = normalizeRole(role);
  const canViewOutdatedQueue = canPerform(effectiveRole, 'view_outdated_queue');
  const canTriage = canPerform(effectiveRole, 'triage_outdated_report');
  const canVerify = canPerform(effectiveRole, 'verify_outdated_report');
  const canViewAudit = canPerform(effectiveRole, 'view_audit_log');
  const canIngest = canPerform(effectiveRole, 'run_ingestion_batch');
  const canExportObservations = canPerform(effectiveRole, 'export_with_observations');

  const index = useMemo(
    () => buildParkTrackerIndex(records, { now: REFERENCE_CLOCK }),
    [records],
  );

  const municipalities = useMemo(
    () =>
      Array.from(new Set(index.enrichedParks.map((p) => p.municipality))).sort(),
    [index.enrichedParks],
  );

  const filteredParks = useMemo(
    () => filterParks(index.enrichedParks, filters),
    [index.enrichedParks, filters],
  );

  const kpis = useMemo(
    () => computeTrackerKpis(index.enrichedParks, outdatedReports),
    [index.enrichedParks, outdatedReports],
  );

  const selectedPark = useMemo(
    () =>
      index.enrichedParks.find((p) => p.id === selectedParkId) ||
      filteredParks[0] ||
      index.enrichedParks[0] ||
      null,
    [index.enrichedParks, filteredParks, selectedParkId],
  );

  const selectedTimeline = useMemo(
    () => buildParkTimeline(selectedPark),
    [selectedPark],
  );

  const accessibleSummary = useMemo(
    () => buildAccessibleStatusSummaryText(selectedPark),
    [selectedPark],
  );

  const allCitizenObservations = useMemo(
    () =>
      index.enrichedParks.flatMap((park) =>
        park.citizenObservationLayer.observations.map((obs) => ({
          ...obs,
          parkName: park.parkName,
          municipality: park.municipality,
        })),
      ),
    [index.enrichedParks],
  );

  const allOfficialSourceEntries = useMemo(
    () =>
      records
        .filter((r) => r.dataLayer === 'official_record' && r.provenance)
        .map((r) => ({
          id: r.id,
          entityType: r.entityType,
          label: r.parkName || r.noticeRef || r.contractRef || r.workOrderRef || r.name || r.id,
          provenance: r.provenance,
          health: index.healthById.get(r.id),
        })),
    [records, index.healthById],
  );

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setStatusAnnouncement('All filters reset to display every tracked municipal park.');
  };

  const handleExportCsv = () => {
    const csv = exportParkRecordsCsv(filteredParks);
    triggerDownload('municipal-park-closures.csv', csv, 'text/csv;charset=utf-8');
    setStatusAnnouncement(
      `Prepared CSV export with ${filteredParks.length} park status record(s).`,
    );
  };

  const handleExportJson = () => {
    const allowObs = includeObsInExport && canExportObservations;
    const json = exportParkRecordsJson(filteredParks, {
      includeObservations: allowObs,
      exportedAt: REFERENCE_CLOCK,
    });
    triggerDownload(
      'municipal-park-closures.json',
      json,
      'application/json;charset=utf-8',
    );
    setStatusAnnouncement(
      allowObs
        ? 'Exported JSON including strictly labelled unverified citizen observations.'
        : 'Exported JSON containing official records and derived milestone comparisons only.',
    );
  };

  const handleSubmitObservation = (e) => {
    e.preventDefault();
    const res = createCitizenObservation(
      {
        parkId: obsParkId,
        amenity: obsAmenity,
        observedDate: obsDate,
        safeLocationNote: obsLocation,
        summary: obsSummary,
      },
      { actorRole: effectiveRole, now: REFERENCE_CLOCK },
    );

    if (!res.ok) {
      setObsFeedback({ ok: false, messages: res.errors });
      setStatusAnnouncement('Citizen observation blocked by privacy or validation rules.');
      return;
    }

    setRecords((prev) => [...prev, res.observation]);
    setAuditLog((prev) => [res.auditEntry, ...prev]);
    setObsLocation('');
    setObsSummary('');
    const redactionNote =
      res.observation.redactionsApplied > 0
        ? ` ${res.observation.redactionsApplied} sensitive identifier/location pattern(s) automatically redacted.`
        : '';
    setObsFeedback({
      ok: true,
      messages: [
        `Saved as an unverified citizen observation (separated from official municipal records).${redactionNote}`,
      ],
    });
    setStatusAnnouncement('Citizen accessibility observation logged separately from official records.');
  };

  const handleSubmitOutdatedReport = (e) => {
    e.preventDefault();
    const res = createOutdatedRecordReport(
      {
        parkId: outParkId,
        category: outCategory,
        summary: outSummary,
        details: outDetails,
        officialNoticeUrl: outUrl,
      },
      { actorRole: effectiveRole, now: REFERENCE_CLOCK },
    );

    if (!res.ok) {
      setOutFeedback({ ok: false, messages: res.errors });
      setStatusAnnouncement('Outdated record report rejected by validation rules.');
      return;
    }

    setOutdatedReports((prev) => [res.report, ...prev]);
    setAuditLog((prev) => [res.auditEntry, ...prev]);
    setOutSummary('');
    setOutDetails('');
    setOutUrl('');
    const redactionNote =
      res.report.redactionsApplied > 0
        ? ` ${res.report.redactionsApplied} PII/reporter detail(s) automatically redacted.`
        : '';
    setOutFeedback({
      ok: true,
      messages: [
        `Outdated record report ${res.report.id} queued for editorial verification.${redactionNote}`,
      ],
    });
    setStatusAnnouncement(`Outdated record report queued as ${res.report.id}.`);
  };

  const handleTransitionOutdatedReport = (report, nextStatus) => {
    try {
      const { report: updated, auditEntry } = transitionOutdatedReportStatus(
        report,
        nextStatus,
        {
          actorRole: effectiveRole,
          note: reviewerNotes[report.id] || '',
          now: REFERENCE_CLOCK,
        },
      );
      setOutdatedReports((prev) =>
        prev.map((item) => (item.id === report.id ? updated : item)),
      );
      setAuditLog((prev) => [auditEntry, ...prev]);
      setStatusAnnouncement(
        `Report ${report.id} updated to ${OUTDATED_REPORT_STATUS_LABELS[nextStatus]}.`,
      );
    } catch (err) {
      setOutFeedback({ ok: false, messages: [err.message] });
    }
  };

  const handleRunIngestion = () => {
    setIngestionError('');
    setIngestionReport(null);
    try {
      const parsed = JSON.parse(ingestionJson);
      const batch = Array.isArray(parsed) ? parsed : [parsed];
      const result = ingestParkBatch(records, batch, {
        actorRole: effectiveRole,
        now: REFERENCE_CLOCK,
      });
      setRecords(result.records);
      setAuditLog((prev) => [result.auditEntry, ...prev]);
      setIngestionReport(result.report);
      setStatusAnnouncement(
        `Ingestion complete: ${result.report.acceptedCount} accepted, ${result.report.rejectedCount} rejected.`,
      );
    } catch (err) {
      setIngestionError(err.message || 'Invalid JSON batch.');
    }
  };

  const handleClearLocalData = () => {
    clearTrackerState();
    setRecords(INITIAL_PARK_RECORDS);
    setOutdatedReports(INITIAL_OUTDATED_REPORTS);
    setAuditLog(INITIAL_AUDIT_LOG);
    setObsFeedback(null);
    setOutFeedback(null);
    setIngestionReport(null);
    setStatusAnnouncement('Cleared browser local drafts and restored initial catalog.');
  };

  return (
    <main className="mpct-root" aria-labelledby="mpct-title">
      <header className="mpct-header">
        <p className="mpct-eyebrow">Municipal Public Infrastructure Accountability</p>
        <h1 id="mpct-title">
          Public Municipal Park Facility Closure, Maintenance Contract &amp; Restoration Accountability Tracker
        </h1>
        <p className="mpct-subtitle">
          Track official municipal park closures, affected amenities, published reopening timelines,
          maintenance contracts, work orders, completion notices, and privacy-safe citizen
          accessibility reports — with strict source provenance and non-accusatory milestone comparisons.
        </p>
        <div className="mpct-toolbar-group">
          <SafeRouteLink
            to={`/learn/municipal-park-closure-tracker/report-outdated${
              selectedPark ? `?park=${encodeURIComponent(selectedPark.id)}` : ''
            }`}
            className="mpct-btn"
            onFallbackClick={() => {
              if (selectedPark) setOutParkId(selectedPark.id);
              setActiveTab('report-outdated');
            }}
          >
            Report Outdated Park Record
          </SafeRouteLink>
          <button
            type="button"
            className="mpct-btn mpct-btn-secondary"
            onClick={() => setActiveTab('contracts')}
          >
            Compare Milestones vs Completions
          </button>
        </div>
      </header>

      <section className="mpct-policy-grid" aria-label="Accountability and privacy guarantees">
        <div className="mpct-banner mpct-banner-guard">
          <strong>No Contractor Breach or Misappropriation Inference</strong>
          Schedule variance, revised completion dates, and pending notices are factual date
          comparisons only. Do not infer contractor breach or financial misappropriation from
          schedule variance alone.
        </div>
        <div className="mpct-banner mpct-banner-separation">
          <strong>Official Records Separated from Citizen Observations</strong>
          Official municipal notices and contracts (<code>Official Record</code>), milestone
          comparisons (<code>Derived Comparison</code>), and citizen reports (
          <code>Citizen Observation (Unverified)</code>) are never mixed.
        </div>
        <div className="mpct-banner mpct-banner-privacy">
          <strong>Child Safety, Identity &amp; Security Minimization</strong>
          Children&apos;s images, reporter identities, exact GPS/residential details, and sensitive
          park security details (CCTV blind spots, guard schedules, lock/alarm codes) are blocked.
        </div>
      </section>

      <section className="mpct-toolbar" aria-label="Role and export controls">
        <div className="mpct-toolbar-group">
          <label htmlFor="mpct-role-select">
            <strong>Preview Role:</strong>
          </label>
          <select
            id="mpct-role-select"
            value={effectiveRole}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        <div className="mpct-toolbar-group">
          {canExportObservations && (
            <label>
              <input
                type="checkbox"
                checked={includeObsInExport}
                onChange={(e) => setIncludeObsInExport(e.target.checked)}
              />{' '}
              Include unverified observations in JSON
            </label>
          )}
          <button
            type="button"
            className="mpct-btn mpct-btn-secondary"
            onClick={handleExportCsv}
          >
            Export CSV
          </button>
          <button
            type="button"
            className="mpct-btn mpct-btn-secondary"
            onClick={handleExportJson}
          >
            Export JSON
          </button>
          <button
            type="button"
            className="mpct-btn mpct-btn-danger"
            onClick={handleClearLocalData}
          >
            Reset Local Drafts
          </button>
        </div>
      </section>

      <p className="mpct-sr-status" role="status" aria-live="polite">
        {statusAnnouncement}
      </p>

      <section className="mpct-kpi-grid" aria-label="Park closure summary metrics">
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.totalParks}</span>
          <span className="mpct-kpi-label">Tracked Municipal Parks (Official)</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.activeClosures}</span>
          <span className="mpct-kpi-label">Active Closures (Full / Partial / Emergency)</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.partialClosures}</span>
          <span className="mpct-kpi-label">Partial Closures</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.emergencyClosures}</span>
          <span className="mpct-kpi-label">Emergency Maintenance</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.revisedSchedules}</span>
          <span className="mpct-kpi-label">Contracts with Revised Dates</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.contractorChanges}</span>
          <span className="mpct-kpi-label">Contractor Reassignments</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.conflictingParks}</span>
          <span className="mpct-kpi-label">Conflicting Reopening Notices</span>
        </div>
        <div className="mpct-kpi-card">
          <span className="mpct-kpi-value">{kpis.citizenObservations}</span>
          <span className="mpct-kpi-label">Citizen Observations (Unverified)</span>
        </div>
      </section>

      <nav className="mpct-tabs" role="tablist" aria-label="Park accountability views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            className="mpct-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'closures' && (
        <section
          id="panel-closures"
          role="tabpanel"
          aria-labelledby="tab-closures"
        >
          <div className="mpct-filters" aria-label="Filter park closures">
            <div className="mpct-field">
              <label htmlFor="mpct-search">Search Park, Ward, Notice or Contractor</label>
              <input
                id="mpct-search"
                type="search"
                value={filters.query}
                onChange={(e) => handleFilterChange('query', e.target.value)}
                placeholder="e.g., Cubbon, Nehru, BBMP, PMC..."
              />
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-municipality">Municipality</label>
              <select
                id="mpct-municipality"
                value={filters.municipality}
                onChange={(e) => handleFilterChange('municipality', e.target.value)}
              >
                <option value="all">All Municipalities</option>
                {municipalities.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-scope">Closure Scope</label>
              <select
                id="mpct-scope"
                value={filters.closureScope}
                onChange={(e) => handleFilterChange('closureScope', e.target.value)}
              >
                <option value="all">All Closure Scopes</option>
                {CLOSURE_SCOPES.map((s) => (
                  <option key={s} value={s}>
                    {CLOSURE_SCOPE_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-reason">Stated Reason</label>
              <select
                id="mpct-reason"
                value={filters.reasonCategory}
                onChange={(e) => handleFilterChange('reasonCategory', e.target.value)}
              >
                <option value="all">All Reasons</option>
                {CLOSURE_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {CLOSURE_REASON_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-amenity">Affected Amenity</label>
              <select
                id="mpct-amenity"
                value={filters.amenity}
                onChange={(e) => handleFilterChange('amenity', e.target.value)}
              >
                <option value="all">All Amenities</option>
                {PARK_AMENITIES.map((a) => (
                  <option key={a} value={a}>
                    {PARK_AMENITY_LABELS[a]}
                  </option>
                ))}
              </select>
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-confidence">Confidence / Verification</label>
              <select
                id="mpct-confidence"
                value={filters.confidenceStatus}
                onChange={(e) => handleFilterChange('confidenceStatus', e.target.value)}
              >
                <option value="all">All Verification States</option>
                {CONFIDENCE_STATUSES.filter((c) => c !== 'unverified_citizen_observation').map(
                  (c) => (
                    <option key={c} value={c}>
                      {CONFIDENCE_STATUS_LABELS[c]}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="mpct-field">
              <label htmlFor="mpct-scenario">Scenario View</label>
              <select
                id="mpct-scenario"
                value={filters.scenarioFlag}
                onChange={(e) => handleFilterChange('scenarioFlag', e.target.value)}
              >
                <option value="all">All Scenarios</option>
                <option value="partial_closure">Partial Closures</option>
                <option value="emergency">Emergency Maintenance</option>
                <option value="revised_dates">Revised Completion Dates</option>
                <option value="contractor_change">Contractor Changes</option>
                <option value="conflicting_notices">Conflicting Reopening Notices</option>
              </select>
            </div>

            <div className="mpct-field" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="mpct-btn mpct-btn-secondary"
                onClick={handleResetFilters}
              >
                Reset Filters
              </button>
            </div>
          </div>

          <div className="mpct-split">
            <div className="mpct-card-list" aria-label="Filtered park closure list">
              {filteredParks.length === 0 ? (
                <div className="mpct-panel">
                  <h2>No matching park records</h2>
                  <p>Adjust or reset filters to inspect tracked municipal parks.</p>
                </div>
              ) : (
                filteredParks.map((park) => {
                  const notice = park.officialLayer.primaryNotice;
                  const isSelected = selectedPark?.id === park.id;
                  return (
                    <article
                      key={park.id}
                      className={`mpct-card ${isSelected ? 'mpct-card-selected' : ''}`}
                    >
                      <div className="mpct-badge-row">
                        <span className="mpct-badge mpct-badge-official">Official Record</span>
                        <span className={getScopeBadgeClass(notice?.closureScope)}>
                          {CLOSURE_SCOPE_LABELS[notice?.closureScope] || 'Status Unlisted'}
                        </span>
                        <span className={getConfidenceBadgeClass(park.derivedLayer.confidenceStatus)}>
                          {park.derivedLayer.confidenceLabel}
                        </span>
                        {park.derivedLayer.hasContractorChange && (
                          <span className="mpct-badge mpct-badge-derived">
                            Contractor Reassigned
                          </span>
                        )}
                      </div>

                      <h3>{park.parkName}</h3>
                      <p className="mpct-meta">
                        <strong>Identity:</strong> {park.ward}, {park.municipality} ({park.publicLandmark})
                      </p>
                      <p className="mpct-meta">
                        <strong>Issuing Authority:</strong> {park.authority?.name || 'Not listed'}
                      </p>
                      <p className="mpct-meta">
                        <strong>Affected Amenities:</strong>{' '}
                        {(notice?.affectedAmenities || [])
                          .map((a) => PARK_AMENITY_LABELS[a] || a)
                          .join(', ') || 'None specified'}
                      </p>
                      <p className="mpct-meta">
                        <strong>Stated Reason:</strong> {notice?.statedReason || 'Not listed'}
                      </p>
                      <p className="mpct-meta">
                        <strong>Expected Reopening (Official):</strong>{' '}
                        {notice?.expectedReopeningDate || 'Not officially published'}
                      </p>
                      <p className="mpct-meta">
                        <strong>Notice Ref &amp; Dates:</strong> {notice?.noticeRef || 'N/A'} | Published:{' '}
                        {notice?.provenance?.publishedAt || 'N/A'} | Verified:{' '}
                        {notice?.provenance?.reviewedAt || 'N/A'}
                      </p>
                      {notice?.provenance?.sourceUrl && (
                        <p className="mpct-meta">
                          <strong>Official Source:</strong>{' '}
                          <a
                            href={notice.provenance.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {notice.provenance.sourceName} ({notice.provenance.sourceUrl})
                          </a>
                        </p>
                      )}

                      <div className="mpct-toolbar-group" style={{ marginTop: '0.65rem' }}>
                        <button
                          type="button"
                          className="mpct-btn mpct-btn-secondary"
                          onClick={() => {
                            setSelectedParkId(park.id);
                            setStatusAnnouncement(`Selected ${park.parkName} detail view.`);
                          }}
                        >
                          View Details
                        </button>
                        <SafeRouteLink
                          to={`/learn/municipal-park-closure-tracker/report-outdated?park=${encodeURIComponent(
                            park.id,
                          )}`}
                          className="mpct-btn mpct-btn-secondary"
                          onFallbackClick={() => {
                            setOutParkId(park.id);
                            setActiveTab('report-outdated');
                          }}
                        >
                          Report Outdated
                        </SafeRouteLink>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {selectedPark && (
              <aside className="mpct-panel" aria-label="Selected park accountability detail">
                <h2>{selectedPark.parkName}</h2>
                <p className="mpct-meta">
                  <strong>Accessible Alternative Note:</strong>{' '}
                  {selectedPark.accessibleAlternateNote}
                </p>

                {selectedPark.derivedLayer.conflicts.length > 0 && (
                  <div className="mpct-conflict-box" role="alert">
                    <strong>Conflicting Official Reopening / Status Notices Detected</strong>
                    {selectedPark.derivedLayer.conflicts.map((conflict) => (
                      <div key={conflict.type}>
                        <p>{conflict.summary}</p>
                        <ul>
                          {conflict.notices.map((n) => (
                            <li key={n.noticeId}>
                              <strong>{n.noticeRef}</strong> ({n.sourceName}, published {n.publishedAt}):
                              Scope <code>{n.closureScope}</code>, Expected Reopening:{' '}
                              <strong>
                                {n.expectedReopeningDate || 'Not officially published'}
                              </strong>{' '}
                              —{' '}
                              <a href={n.sourceUrl} target="_blank" rel="noreferrer">
                                Verify Source
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}

                <h3>Accessible Plain-Text Status View</h3>
                <pre
                  style={{
                    whiteSpace: 'pre-wrap',
                    background: '#f8fafc',
                    padding: '0.75rem',
                    borderRadius: '0.5rem',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.83rem',
                  }}
                >
                  {accessibleSummary}
                </pre>

                <h3>Separated Citizen Observations ({selectedPark.citizenObservationLayer.observations.length})</h3>
                {selectedPark.citizenObservationLayer.observations.length === 0 ? (
                  <p className="mpct-meta">No unverified citizen observations logged for this park.</p>
                ) : (
                  <div className="mpct-citizen-box">
                    <span className="mpct-badge mpct-badge-citizen">
                      Citizen Observation (Unverified — Separate from Official Status)
                    </span>
                    <ul>
                      {selectedPark.citizenObservationLayer.observations.map((obs) => (
                        <li key={obs.id} style={{ marginTop: '0.45rem' }}>
                          <strong>{PARK_AMENITY_LABELS[obs.amenity] || obs.amenity}</strong> (
                          {obs.observedDate}, {obs.safeLocationNote}): {obs.summary}{' '}
                          <em>[{obs.reporterAlias}]</em>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <h3>Chronological Timeline (Official vs Citizen Layers)</h3>
                <ul>
                  {selectedTimeline.map((ev) => (
                    <li key={ev.id} style={{ marginBottom: '0.55rem' }}>
                      <span
                        className={`mpct-badge ${
                          ev.layer === 'official_record'
                            ? 'mpct-badge-official'
                            : 'mpct-badge-citizen'
                        }`}
                      >
                        {ev.docTypeLabel}
                      </span>{' '}
                      <strong>{ev.date}</strong> — {ev.title}
                      <div className="mpct-meta">
                        Ref: {ev.ref} | {ev.detail}
                      </div>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        </section>
      )}

      {activeTab === 'contracts' && (
        <section
          id="panel-contracts"
          role="tabpanel"
          aria-labelledby="tab-contracts"
        >
          <div className="mpct-panel">
            <h2>Maintenance Contracts, Revised Dates &amp; Contractor Changes</h2>
            <p className="mpct-meta">
              Official contract references, schedule revisions, and reassignment orders.{' '}
              <strong>
                Schedule revisions and variance never imply contractor breach or misappropriation.
              </strong>
            </p>
            <div className="mpct-card-list">
              {index.enrichedParks.map((park) =>
                park.officialLayer.contracts.map((contract) => (
                  <article key={contract.id} className="mpct-card">
                    <div className="mpct-badge-row">
                      <span className="mpct-badge mpct-badge-official">Official Contract</span>
                      {contract.revisedCompletionDates.length > 0 && (
                        <span className="mpct-badge mpct-badge-warning">
                          {contract.revisedCompletionDates.length} Schedule Revision(s)
                        </span>
                      )}
                      {contract.contractorHistory.length > 1 && (
                        <span className="mpct-badge mpct-badge-derived">
                          Contractor Changed
                        </span>
                      )}
                    </div>
                    <h3>
                      {park.parkName} — {contract.contractRef}
                    </h3>
                    <p className="mpct-meta">
                      <strong>Current Contractor:</strong> {contract.contractorName} |{' '}
                      <strong>Start:</strong> {contract.startDate} |{' '}
                      <strong>Original Completion Target:</strong> {contract.originalCompletionDate}
                    </p>
                    <p className="mpct-meta">
                      <strong>Scope:</strong> {contract.sanctionedWorkSummary}
                    </p>
                    <p className="mpct-meta">
                      <strong>Source:</strong>{' '}
                      <a href={contract.provenance.sourceUrl} target="_blank" rel="noreferrer">
                        {contract.provenance.sourceName}
                      </a>{' '}
                      | Published: {contract.provenance.publishedAt} | Checksum:{' '}
                      <code>{contract.provenance.checksumSha256}</code>
                    </p>

                    {contract.revisedCompletionDates.length > 0 && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <strong>Revised Completion Dates (Official Corrigenda):</strong>
                        <ul>
                          {contract.revisedCompletionDates.map((rev) => (
                            <li key={rev.noticeRef}>
                              Revised to <strong>{rev.date}</strong> ({rev.noticeRef}, published{' '}
                              {rev.publishedAt}): {rev.reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {contract.contractorHistory.length > 1 && (
                      <div style={{ marginTop: '0.5rem' }}>
                        <strong>Contractor Assignment History:</strong>
                        <ul>
                          {contract.contractorHistory.map((h) => (
                            <li key={h.orderRef}>
                              <strong>{h.contractorName}</strong> ({h.contractRef},{' '}
                              {h.effectiveFrom} to {h.effectiveTo || 'Present'}) — Order{' '}
                              {h.orderRef}: {h.changeReason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                )),
              )}
            </div>
          </div>

          <div className="mpct-panel">
            <h2>Announced Work Milestones vs Published Completion Records</h2>
            <div className="mpct-table-wrap">
              <table className="mpct-table">
                <caption>
                  Derived factual comparison of announced work-order milestones against published
                  completion notices (no breach or misappropriation inferred from schedule variance).
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Park &amp; Work Order</th>
                    <th scope="col">Milestone</th>
                    <th scope="col">Original Target</th>
                    <th scope="col">Revised Target</th>
                    <th scope="col">Completion Notice</th>
                    <th scope="col">Variance (Days)</th>
                    <th scope="col">Comparison Status</th>
                    <th scope="col">Policy Guard</th>
                  </tr>
                </thead>
                <tbody>
                  {index.allMilestoneComparisons.map((row) => {
                    const parkObj = index.parksById.get(row.parkId);
                    return (
                      <tr key={row.milestoneId}>
                        <td data-label="Park & Work Order">
                          <strong>{parkObj?.parkName || row.parkId}</strong>
                          <div>{row.workOrderRef}</div>
                        </td>
                        <td data-label="Milestone">{row.title}</td>
                        <td data-label="Original Target">{row.originalTargetDate}</td>
                        <td data-label="Revised Target">
                          {row.revisedTargetDate
                            ? `${row.revisedTargetDate} (${row.revisionNoticeRef})`
                            : 'Unchanged'}
                        </td>
                        <td data-label="Completion Notice">
                          {row.completionNoticeRef
                            ? `${row.completionNoticeRef} (${row.completionIssuedDate}, ${row.completionScope})`
                            : 'Not yet published'}
                        </td>
                        <td data-label="Variance (Days)">
                          {row.varianceDays !== null ? `${row.varianceDays} d` : 'N/A'}
                        </td>
                        <td data-label="Comparison Status">
                          {COMPARISON_STATUS_LABELS[row.comparisonStatus] || row.comparisonStatus}
                        </td>
                        <td data-label="Policy Guard">
                          Factual comparison only; no breach inferred
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'observations' && (
        <section
          id="panel-observations"
          role="tabpanel"
          aria-labelledby="tab-observations"
        >
          <div className="mpct-split">
            <div className="mpct-panel">
              <h2>Log Citizen Accessibility or Amenity Issue (Privacy-Safe)</h2>
              <p className="mpct-meta">
                Citizen reports are stored strictly in the{' '}
                <strong>Citizen Observation (Unverified)</strong> layer. Do NOT submit children&apos;s
                images, reporter names/phones/emails, exact GPS coordinates, or sensitive park
                security details (CCTV blind spots, guard schedules, lock/alarm codes).
              </p>

              {obsFeedback && (
                <div
                  className={obsFeedback.ok ? 'mpct-success-box' : 'mpct-error-box'}
                  role="alert"
                >
                  {obsFeedback.messages.map((msg) => (
                    <div key={msg}>{msg}</div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmitObservation}>
                <div className="mpct-field">
                  <label htmlFor="obs-park">Municipal Park</label>
                  <select
                    id="obs-park"
                    value={obsParkId}
                    onChange={(e) => setObsParkId(e.target.value)}
                  >
                    {index.enrichedParks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.parkName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mpct-field">
                  <label htmlFor="obs-amenity">Affected Amenity / Accessibility Area</label>
                  <select
                    id="obs-amenity"
                    value={obsAmenity}
                    onChange={(e) => setObsAmenity(e.target.value)}
                  >
                    {PARK_AMENITIES.map((a) => (
                      <option key={a} value={a}>
                        {PARK_AMENITY_LABELS[a]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mpct-field">
                  <label htmlFor="obs-date">Observed Date</label>
                  <input
                    id="obs-date"
                    type="date"
                    value={obsDate}
                    onChange={(e) => setObsDate(e.target.value)}
                  />
                </div>

                <div className="mpct-field">
                  <label htmlFor="obs-location">
                    Privacy-Safe Park Zone / Gate Reference (No Home Address or GPS)
                  </label>
                  <input
                    id="obs-location"
                    type="text"
                    value={obsLocation}
                    onChange={(e) => setObsLocation(e.target.value)}
                    placeholder="e.g., East Gate Accessible Ramp Landing"
                  />
                </div>

                <div className="mpct-field">
                  <label htmlFor="obs-summary">Factual Accessibility / Amenity Observation</label>
                  <textarea
                    id="obs-summary"
                    value={obsSummary}
                    onChange={(e) => setObsSummary(e.target.value)}
                    placeholder="Describe physical accessibility or amenity condition factually..."
                  />
                </div>

                <button type="submit" className="mpct-btn" style={{ marginTop: '0.65rem' }}>
                  Submit Privacy-Safe Citizen Observation
                </button>
              </form>
            </div>

            <div className="mpct-panel">
              <h2>Citizen Observations Register (Unverified Layer)</h2>
              <p className="mpct-meta">
                These observations do not alter official closure records or contractor status.
              </p>
              <div className="mpct-card-list">
                {allCitizenObservations.map((obs) => (
                  <article key={obs.id} className="mpct-citizen-box">
                    <div className="mpct-badge-row">
                      <span className="mpct-badge mpct-badge-citizen">
                        Unverified Citizen Observation
                      </span>
                      <span className="mpct-badge mpct-badge-official">
                        {PARK_AMENITY_LABELS[obs.amenity] || obs.amenity}
                      </span>
                    </div>
                    <h3>{obs.parkName}</h3>
                    <p className="mpct-meta">
                      <strong>Privacy-Safe Zone:</strong> {obs.safeLocationNote} |{' '}
                      <strong>Observed:</strong> {obs.observedDate}
                    </p>
                    <p>{obs.summary}</p>
                    <p className="mpct-meta">
                      <em>Attribution: {obs.reporterAlias}</em>
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'report-outdated' && (
        <section
          id="panel-report-outdated"
          role="tabpanel"
          aria-labelledby="tab-report-outdated"
        >
          <div className="mpct-split">
            <div className="mpct-panel">
              <h2>Report an Outdated Park Closure, Contract or Reopening Record</h2>
              <p className="mpct-meta">
                Dedicated route:{' '}
                <code>/learn/municipal-park-closure-tracker/report-outdated</code>. Submitted
                reports stay separated from official records until verified against an HTTPS
                municipal source notice.
              </p>

              {outFeedback && (
                <div
                  className={outFeedback.ok ? 'mpct-success-box' : 'mpct-error-box'}
                  role="alert"
                >
                  {outFeedback.messages.map((msg) => (
                    <div key={msg}>{msg}</div>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmitOutdatedReport}>
                <div className="mpct-field">
                  <label htmlFor="out-park">Park Record to Flag</label>
                  <select
                    id="out-park"
                    value={outParkId}
                    onChange={(e) => setOutParkId(e.target.value)}
                  >
                    {index.enrichedParks.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.parkName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mpct-field">
                  <label htmlFor="out-category">Discrepancy / Outdated Category</label>
                  <select
                    id="out-category"
                    value={outCategory}
                    onChange={(e) => setOutCategory(e.target.value)}
                  >
                    {OUTDATED_REPORT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {OUTDATED_REPORT_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mpct-field">
                  <label htmlFor="out-summary">Short Factual Summary</label>
                  <input
                    id="out-summary"
                    type="text"
                    value={outSummary}
                    onChange={(e) => setOutSummary(e.target.value)}
                    placeholder="e.g., Park gate notice shows updated reopening date of 2027-01-30"
                  />
                </div>

                <div className="mpct-field">
                  <label htmlFor="out-details">Factual Discrepancy Details</label>
                  <textarea
                    id="out-details"
                    value={outDetails}
                    onChange={(e) => setOutDetails(e.target.value)}
                    placeholder="Describe which date, amenity, or contractor notice changed..."
                  />
                </div>

                <div className="mpct-field">
                  <label htmlFor="out-url">Official Notice HTTPS URL (Optional)</label>
                  <input
                    id="out-url"
                    type="url"
                    value={outUrl}
                    onChange={(e) => setOutUrl(e.target.value)}
                    placeholder="https://bbmp.gov.in/..."
                  />
                </div>

                <button type="submit" className="mpct-btn" style={{ marginTop: '0.65rem' }}>
                  Submit Outdated Record Report
                </button>
              </form>
            </div>

            <div className="mpct-panel">
              <h2>Outdated Record Review Queue</h2>
              {!canViewOutdatedQueue ? (
                <p className="mpct-meta">
                  Switch Preview Role to <strong>Community Contributor</strong>,{' '}
                  <strong>Editorial Reviewer</strong>, or <strong>Data Editor</strong> above to
                  inspect and triage the outdated-record review queue. Public viewers can still
                  submit reports safely on the left.
                </p>
              ) : (
                <div className="mpct-card-list">
                  {outdatedReports.map((rep) => {
                    const parkObj = index.parksById.get(rep.parkId);
                    return (
                      <article key={rep.id} className="mpct-card">
                        <div className="mpct-badge-row">
                          <span className="mpct-badge mpct-badge-citizen">
                            {OUTDATED_REPORT_STATUS_LABELS[rep.status] || rep.status}
                          </span>
                          <span className="mpct-badge mpct-badge-derived">
                            {OUTDATED_REPORT_CATEGORY_LABELS[rep.category] || rep.category}
                          </span>
                        </div>
                        <h3>{rep.summary}</h3>
                        <p className="mpct-meta">
                          <strong>Park:</strong> {parkObj?.parkName || rep.parkId} |{' '}
                          <strong>Attribution:</strong> {rep.reporterAlias}
                        </p>
                        <p>{rep.details}</p>
                        {rep.officialNoticeUrl && (
                          <p className="mpct-meta">
                            <strong>Reference URL:</strong>{' '}
                            <a href={rep.officialNoticeUrl} target="_blank" rel="noreferrer">
                              {rep.officialNoticeUrl}
                            </a>
                          </p>
                        )}

                        {canTriage && (
                          <div style={{ marginTop: '0.65rem' }}>
                            <div className="mpct-field">
                              <label htmlFor={`note-${rep.id}`}>Editorial Review Note</label>
                              <input
                                id={`note-${rep.id}`}
                                type="text"
                                value={reviewerNotes[rep.id] || ''}
                                onChange={(e) =>
                                  setReviewerNotes((prev) => ({
                                    ...prev,
                                    [rep.id]: e.target.value,
                                  }))
                                }
                                placeholder="Factual verification note..."
                              />
                            </div>
                            <div className="mpct-toolbar-group" style={{ marginTop: '0.45rem' }}>
                              {rep.status !== 'under_review' && (
                                <button
                                  type="button"
                                  className="mpct-btn mpct-btn-secondary"
                                  onClick={() =>
                                    handleTransitionOutdatedReport(rep, 'under_review')
                                  }
                                >
                                  Mark Under Review
                                </button>
                              )}
                              {rep.status !== 'needs_official_source' &&
                                rep.status !== 'verified_update_queued' && (
                                  <button
                                    type="button"
                                    className="mpct-btn mpct-btn-secondary"
                                    onClick={() =>
                                      handleTransitionOutdatedReport(rep, 'needs_official_source')
                                    }
                                  >
                                    Request Official Source
                                  </button>
                                )}
                              {canVerify &&
                                rep.officialNoticeUrl &&
                                (rep.status === 'under_review' ||
                                  rep.status === 'needs_official_source') && (
                                  <button
                                    type="button"
                                    className="mpct-btn"
                                    onClick={() =>
                                      handleTransitionOutdatedReport(rep, 'verified_update_queued')
                                    }
                                  >
                                    Verify Against Official Link
                                  </button>
                                )}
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
        </section>
      )}

      {activeTab === 'ingestion' && (
        <section
          id="panel-ingestion"
          role="tabpanel"
          aria-labelledby="tab-ingestion"
        >
          <div className="mpct-panel">
            <h2>Official Source Health &amp; Provenance Register</h2>
            <div className="mpct-table-wrap">
              <table className="mpct-table">
                <caption>
                  Verification timestamps, retrieval status, and health flags across official park
                  closure and contract documents.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Record</th>
                    <th scope="col">Entity Type</th>
                    <th scope="col">Health State</th>
                    <th scope="col">Published</th>
                    <th scope="col">Last Reviewed</th>
                    <th scope="col">Source URL</th>
                  </tr>
                </thead>
                <tbody>
                  {allOfficialSourceEntries.map((entry) => (
                    <tr key={entry.id}>
                      <td data-label="Record">{entry.label}</td>
                      <td data-label="Entity Type">{entry.entityType}</td>
                      <td data-label="Health State">
                        {SOURCE_HEALTH_LABELS[entry.health?.state] || entry.health?.state}
                      </td>
                      <td data-label="Published">{entry.provenance.publishedAt}</td>
                      <td data-label="Last Reviewed">{entry.provenance.reviewedAt}</td>
                      <td data-label="Source URL">
                        <a href={entry.provenance.sourceUrl} target="_blank" rel="noreferrer">
                          {entry.provenance.sourceUrl}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mpct-panel">
            <h2>Schema-Validated Batch Ingestion &amp; Legacy Migration</h2>
            {!canIngest ? (
              <p className="mpct-meta">
                Current role (<strong>{ROLE_LABELS[effectiveRole]}</strong>) cannot run ingestion
                batches. Switch Preview Role to <strong>Data Editor</strong> or{' '}
                <strong>Maintainer</strong> to test schema validation, legacy 0.9.0 migration, and
                policy-violation rejection.
              </p>
            ) : (
              <>
                <div className="mpct-field">
                  <label htmlFor="mpct-ing-preset">Load Sample Ingestion Batch</label>
                  <select
                    id="mpct-ing-preset"
                    value={ingestionPreset}
                    onChange={(e) => {
                      const nextKey = e.target.value;
                      setIngestionPreset(nextKey);
                      setIngestionJson(
                        JSON.stringify(SAMPLE_INGESTION_PRESETS[nextKey].payload, null, 2),
                      );
                    }}
                  >
                    {Object.entries(SAMPLE_INGESTION_PRESETS).map(([key, item]) => (
                      <option key={key} value={key}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mpct-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="mpct-ing-json">Batch Payload JSON</label>
                  <textarea
                    id="mpct-ing-json"
                    value={ingestionJson}
                    onChange={(e) => setIngestionJson(e.target.value)}
                    style={{ minHeight: '180px', fontFamily: 'monospace' }}
                  />
                </div>

                <button
                  type="button"
                  className="mpct-btn"
                  style={{ marginTop: '0.6rem' }}
                  onClick={handleRunIngestion}
                >
                  Validate &amp; Run Ingestion Batch
                </button>

                {ingestionError && (
                  <div className="mpct-error-box" role="alert">
                    {ingestionError}
                  </div>
                )}

                {ingestionReport && (
                  <div className="mpct-success-box" role="status">
                    <strong>Ingestion Batch Report</strong>
                    <div>
                      Accepted: {ingestionReport.acceptedCount} | Migrated from 0.9.0:{' '}
                      {ingestionReport.migratedCount} | Rejected: {ingestionReport.rejectedCount}
                    </div>
                    {ingestionReport.rejected.map((rej) => (
                      <div key={rej.id}>
                        Rejected <code>{rej.id}</code>: {rej.errors.join(' ')}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}

      {activeTab === 'governance' && (
        <section
          id="panel-governance"
          role="tabpanel"
          aria-labelledby="tab-governance"
        >
          <div className="mpct-panel">
            <h2>Governance, Non-Inference &amp; Child/Security Privacy Controls</h2>
            <ul>
              <li>
                <strong>No Breach or Misappropriation Inference:</strong> Schedule extensions and
                milestone variance are calculated purely as calendar differences between announced
                dates and published completion records.
              </li>
              <li>
                <strong>Strict Official vs Citizen Layer Separation:</strong> Citizen observations
                are always tagged <code>citizen_observation</code> and{' '}
                <code>verifiedOfficial: false</code> and cannot alter official park closure status.
              </li>
              <li>
                <strong>Child Safety &amp; Park Security Guard:</strong> Submissions referencing
                children&apos;s images, reporter identities, exact GPS coordinates, home numbers, or
                park security details (CCTV blind spots, guard patrols, lock/alarm codes) are blocked
                or redacted before persistence.
              </li>
              <li>
                <strong>Local Browser Persistence Only:</strong> User drafts stay in local browser
                storage (<code>civic_setu_municipal_park_closure_tracker_v1</code>) with one-click
                reset; nothing is transmitted to external servers.
              </li>
            </ul>
          </div>

          <div className="mpct-panel">
            <h2>Editorial &amp; Ingestion Audit Trail</h2>
            {!canViewAudit ? (
              <p className="mpct-meta">
                Switch Preview Role to <strong>Editorial Reviewer</strong>,{' '}
                <strong>Data Editor</strong>, or <strong>Maintainer</strong> to view the audit log.
              </p>
            ) : (
              <ul>
                {auditLog.map((entry) => (
                  <li key={entry.id} style={{ marginBottom: '0.45rem' }}>
                    <strong>{entry.timestamp}</strong> [{entry.actorRole}] —{' '}
                    <code>{entry.action}</code> ({entry.targetId}): {entry.summary}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
