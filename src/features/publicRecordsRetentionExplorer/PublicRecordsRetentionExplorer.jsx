import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_AS_OF,
  INITIAL_COMMUNITY_SUBMISSIONS,
  INITIAL_EDITORIAL_REVIEWS,
  INITIAL_RECORDS,
  SAMPLE_INGESTION_FEEDS,
} from './dataset.js';
import {
  buildDisposalTimeline,
  buildRetentionExplorerGraph,
  buildScheduleVersionComparisons,
  filterRecordChains,
  getExplorerFilterOptions,
  resolveJurisdictionBoundary,
} from './explorerEngine.js';
import {
  ROLES,
  ROLE_LABELS,
  RETENTION_AND_PRIVACY_POLICY,
  SECURITY_SAFEGUARDS,
  createCommunitySubmission,
  createEditorialReviewItem,
  exportExplorerJson,
  exportProvenanceBriefText,
  exportSchedulesCsv,
  hasPermission,
  normalizeRole,
  transitionEditorialReview,
} from './governance.js';
import {
  adaptCentralArchivesFeed,
  adaptDepartmentalScheduleRow,
  adaptStateGazetteNoticeFeed,
  ingestRecordsBatch,
} from './ingestion.js';
import {
  DATA_LAYER_LABELS,
  HEALTH_STATUS_LABELS,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearLocalState,
  createDefaultLocalState,
  loadLocalState,
  saveLocalState,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'schedules', label: 'Schedules & Notices', shortLabel: 'Schedules' },
  { id: 'jurisdictions', label: 'Jurisdiction Boundaries', shortLabel: 'Jurisdictions' },
  { id: 'versions', label: 'Versions & Timeline', shortLabel: 'Versions' },
  { id: 'ingestion', label: 'Ingestion & Source Health', shortLabel: 'Health' },
  { id: 'governance', label: 'Editorial Queue & Community', shortLabel: 'Queue' },
  { id: 'privacy', label: 'Privacy & Exports', shortLabel: 'Privacy' },
];

const DEFAULT_FILTERS = {
  query: '',
  department: 'all',
  state: 'all',
  scheduleStatus: 'all',
  disposalStage: 'all',
  healthStatus: 'all',
};

function triggerDownload(filename, content, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  } catch {
    // Graceful no-op in environments without full Blob/ObjectURL support; preview remains shown.
  }
}

function SafeOfficialLink({ url, label }) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) {
    return <span className="prre-muted">{label || 'Unavailable'}</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="prre-ext-link">
      {label || url}
    </a>
  );
}

function formatRetentionLabel(schedule) {
  if (!schedule || schedule.scheduleStatus === 'unknown') {
    return 'Unknown — No Official Schedule';
  }
  if (schedule.retentionYears === 'permanent') return 'Permanent Preservation';
  return `${schedule.retentionYears} year(s)`;
}

export default function PublicRecordsRetentionExplorer({
  initialAsOf = DEFAULT_AS_OF,
  initialRole = ROLES.PUBLIC_VIEWER,
}) {
  const seedLocal = useMemo(
    () =>
      createDefaultLocalState({
        communitySubmissions: INITIAL_COMMUNITY_SUBMISSIONS,
        editorialReviews: INITIAL_EDITORIAL_REVIEWS,
        ingestedRecords: [],
      }),
    []
  );

  const [localState, setLocalState] = useState(() => loadLocalState(seedLocal));
  const [activeTab, setActiveTab] = useState('schedules');
  const [role, setRole] = useState(() => normalizeRole(initialRole));
  const [lowBandwidth, setLowBandwidth] = useState(() => Boolean(localState.lowBandwidthPreferred));
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedClassId, setSelectedClassId] = useState('rc-darpg-establishment');
  const [statusMessage, setStatusMessage] = useState('');

  // Jurisdiction boundary lookup state
  const [jurStateCode, setJurStateCode] = useState('KA');
  const [jurDistrict, setJurDistrict] = useState('Bengaluru');
  const [jurDepartment, setJurDepartment] = useState('');
  const [jurResult, setJurResult] = useState(null);

  // Ingestion adapter report
  const [ingestionReport, setIngestionReport] = useState(null);

  // Community submission form state
  const [commCategory, setCommCategory] = useState('missing_schedule_tip');
  const [commClassId, setCommClassId] = useState('rc-pmc-sanitation-logs');
  const [commSummary, setCommSummary] = useState('');
  const [commRefUrl, setCommRefUrl] = useState('');
  const [commError, setCommError] = useState('');

  // Editorial review creation / note state
  const [newReviewTargetId, setNewReviewTargetId] = useState('rc-tn-hospital-opd-mlc');
  const [newReviewIssueType, setNewReviewIssueType] = useState('stale_verification');
  const [newReviewSummary, setNewReviewSummary] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [transitionNotes, setTransitionNotes] = useState({});

  // Export state
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);
  const [exportPreview, setExportPreview] = useState('');

  useEffect(() => {
    saveLocalState({ ...localState, lowBandwidthPreferred: lowBandwidth });
  }, [localState, lowBandwidth]);

  const combinedRecords = useMemo(() => {
    if (!localState.ingestedRecords || localState.ingestedRecords.length === 0) {
      return INITIAL_RECORDS;
    }
    const merged = ingestRecordsBatch(INITIAL_RECORDS, localState.ingestedRecords, {
      timestamp: initialAsOf,
    });
    return merged.records;
  }, [localState.ingestedRecords, initialAsOf]);

  const graph = useMemo(
    () => buildRetentionExplorerGraph(combinedRecords, initialAsOf),
    [combinedRecords, initialAsOf]
  );

  const filterOptions = useMemo(() => getExplorerFilterOptions(graph), [graph]);

  const visibleChains = useMemo(
    () => filterRecordChains(graph.chains, filters),
    [graph.chains, filters]
  );

  const selectedChain = useMemo(() => {
    return (
      graph.chains.find((c) => c.recordClass.id === selectedClassId) ||
      visibleChains[0] ||
      graph.chains[0] ||
      null
    );
  }, [graph.chains, visibleChains, selectedClassId]);

  const timelineEvents = useMemo(
    () => buildDisposalTimeline(selectedChain),
    [selectedChain]
  );

  const versionDiffs = useMemo(
    () => buildScheduleVersionComparisons(selectedChain?.schedule),
    [selectedChain]
  );

  const canViewQueue = hasPermission(role, 'view_editorial_queue');
  const canTriageReview = hasPermission(role, 'triage_review');
  const canResolveConflict = hasPermission(role, 'resolve_conflict');
  const canRunIngestion = hasPermission(role, 'run_ingestion_adapter');
  const canExportCommunity = hasPermission(role, 'export_community_submissions');

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleJurisdictionLookup = (event) => {
    event.preventDefault();
    const res = resolveJurisdictionBoundary(
      {
        stateCode: jurStateCode,
        district: jurDistrict,
        department: jurDepartment,
      },
      graph
    );
    setJurResult(res);
    setStatusMessage(res.message);
  };

  const handleRunSampleAdapters = () => {
    if (!canRunIngestion) {
      setStatusMessage('Role "Records Editor" or "Schema Maintainer" is required to run ingestion adapters.');
      return;
    }
    const adaptedCentral = adaptCentralArchivesFeed(SAMPLE_INGESTION_FEEDS.centralArchivesFeed);
    const adaptedGazette = adaptStateGazetteNoticeFeed(SAMPLE_INGESTION_FEEDS.stateGazetteNoticeFeed);
    const adaptedDept = adaptDepartmentalScheduleRow(SAMPLE_INGESTION_FEEDS.departmentalScheduleRow);

    const candidates = [adaptedCentral.record, adaptedGazette.record, adaptedDept.record];
    const batchResult = ingestRecordsBatch(combinedRecords, candidates, {
      timestamp: initialAsOf,
    });

    setLocalState((prev) => ({
      ...prev,
      ingestedRecords: [...(prev.ingestedRecords || []), ...candidates],
    }));
    setIngestionReport(batchResult.summary);
    setStatusMessage(
      `Ingestion batch completed: ${batchResult.summary.inserted} inserted, ${batchResult.summary.superseded} version-superseded, ${batchResult.summary.deduplicated} deduplicated, ${batchResult.summary.rejected} rejected.`
    );
  };

  const handleCommunitySubmit = (event) => {
    event.preventDefault();
    setCommError('');
    const targetChain = graph.chains.find((c) => c.recordClass.id === commClassId);
    const result = createCommunitySubmission({
      recordClassId: commClassId,
      jurisdictionId: targetChain?.jurisdiction?.id || '',
      category: commCategory,
      summary: commSummary,
      sourceReferenceUrl: commRefUrl,
      timestamp: initialAsOf,
    });
    if (!result.ok) {
      setCommError(result.error);
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      communitySubmissions: [result.submission, ...(prev.communitySubmissions || [])],
    }));
    setCommSummary('');
    setCommRefUrl('');
    setStatusMessage(
      result.submission.hadSensitiveData
        ? 'Community submission saved locally with personal identifiers automatically redacted; kept isolated from official schedules.'
        : 'Community submission saved locally in the unverified community layer; official schedules remain unchanged.'
    );
  };

  const handleQueueEditorialReview = (event) => {
    event.preventDefault();
    setReviewError('');
    const targetChain = graph.chains.find((c) => c.recordClass.id === newReviewTargetId);
    const result = createEditorialReviewItem({
      targetRecordId: newReviewTargetId,
      issueType: newReviewIssueType,
      jurisdictionId: targetChain?.jurisdiction?.id || '',
      summary: newReviewSummary,
      timestamp: initialAsOf,
    });
    if (!result.ok) {
      setReviewError(result.error);
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      editorialReviews: [result.reviewItem, ...(prev.editorialReviews || [])],
    }));
    setNewReviewSummary('');
    setStatusMessage('Flagged item queued in editorial review list.');
  };

  const handleTransitionReview = (reviewId, nextStatus) => {
    const existing = (localState.editorialReviews || []).find((r) => r.id === reviewId);
    if (!existing) return;
    const note = transitionNotes[reviewId] || '';
    const result = transitionEditorialReview(existing, nextStatus, {
      role,
      actor: 'local_reviewer',
      note,
      timestamp: initialAsOf,
    });
    if (!result.ok) {
      setReviewError(result.error);
      setStatusMessage(result.error);
      return;
    }
    setReviewError('');
    setLocalState((prev) => ({
      ...prev,
      editorialReviews: (prev.editorialReviews || []).map((item) =>
        item.id === reviewId ? result.reviewItem : item
      ),
    }));
    setTransitionNotes((prev) => ({ ...prev, [reviewId]: '' }));
    setStatusMessage(`Editorial item ${reviewId} transitioned to ${nextStatus}.`);
  };

  const handleExportCsv = () => {
    const csv = exportSchedulesCsv(visibleChains);
    setExportPreview(csv.slice(0, 1200));
    triggerDownload('records-retention-schedules.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Formula-safe CSV schedule extract generated.');
  };

  const handleExportJson = () => {
    const json = exportExplorerJson(
      {
        chains: visibleChains,
        editorialReviews: localState.editorialReviews,
        communitySubmissions: localState.communitySubmissions,
      },
      {
        includeCommunitySubmissions: includeCommunityExport,
        role,
      }
    );
    setExportPreview(json.slice(0, 1200));
    triggerDownload('records-retention-transparency.json', json, 'application/json;charset=utf-8');
    setStatusMessage('Privacy-checked JSON provenance extract generated.');
  };

  const handleExportBrief = () => {
    const brief = exportProvenanceBriefText(selectedChain);
    setExportPreview(brief);
    triggerDownload('record-class-provenance-brief.txt', brief, 'text/plain;charset=utf-8');
    setStatusMessage('Plain-text provenance brief generated.');
  };

  const handleResetLocal = () => {
    const resetState = clearLocalState(seedLocal);
    setLocalState(resetState);
    setIngestionReport(null);
    setExportPreview('');
    setStatusMessage('Local sandbox submissions, queue changes, and ingested fixtures cleared.');
  };

  return (
    <div className={`prre-shell ${lowBandwidth ? 'prre-low-bandwidth' : ''}`}>
      <header className="prre-header">
        <div className="prre-header-top">
          <div>
            <p className="prre-breadcrumb">
              <Link to="/learn" className="prre-back-link">
                ← All Civic Learning & Transparency Tools
              </Link>
            </p>
            <p className="prre-eyebrow">
              Cross-Department Public Records Transparency • Schema v{SCHEMA_VERSION}
            </p>
            <h1>Public Government Records Retention Schedule & Destruction Notice Explorer</h1>
            <p className="prre-subtitle">
              Trace public record classes across departments to their governing retention schedules,
              authority orders, archival transfer rules, and proposed vs. completed destruction
              notices with source provenance and last-verified dates.
            </p>
          </div>

          <div className="prre-controls-stack">
            <button
              type="button"
              id="prre-low-bw-toggle"
              className="prre-btn prre-btn--secondary"
              aria-pressed={lowBandwidth}
              onClick={() => setLowBandwidth((prev) => !prev)}
            >
              {lowBandwidth ? 'Standard View' : 'Low-Bandwidth View'}
            </button>

            <div className="prre-role-box">
              <label htmlFor="prre-role-select">Editorial Role Preview</label>
              <select
                id="prre-role-select"
                value={role}
                onChange={(e) => setRole(normalizeRole(e.target.value))}
              >
                {Object.entries(ROLE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
              <p className="prre-role-note">
                Preview boundary only; production writes require server-verified identity.
              </p>
            </div>
          </div>
        </div>

        <div className="prre-banner prre-banner--scope" role="note">
          <strong>Out-of-Scope & Non-Endorsement Notice:</strong> This explorer is strictly
          informational and makes <strong>no automatic government submissions</strong>,{' '}
          <strong>no legal determinations</strong>, and <strong>no claims of official endorsement</strong>.
          Missing schedules are explicitly marked <strong>unknown</strong>, proposed notices are
          kept distinct from completed destruction certificates, and illustrative entries should be
          verified on the linked official <code>.gov.in</code> / <code>.nic.in</code> portals.
        </div>

        {!lowBandwidth && (
          <div className="prre-kpi-grid" aria-label="Explorer summary counts">
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">{graph.kpis.totalRecordClasses}</span>
              <span className="prre-kpi-label">Record Classes</span>
            </div>
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">{graph.kpis.proposedNotices}</span>
              <span className="prre-kpi-label">Proposed Notices</span>
            </div>
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">{graph.kpis.completedNotices}</span>
              <span className="prre-kpi-label">Completed Disposals</span>
            </div>
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">{graph.kpis.unknownSchedules}</span>
              <span className="prre-kpi-label">Unknown Schedules</span>
            </div>
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">{graph.kpis.conflictingChains}</span>
              <span className="prre-kpi-label">Conflicts</span>
            </div>
            <div className="prre-kpi-card">
              <span className="prre-kpi-value">
                {graph.kpis.staleRecords + graph.kpis.unavailableRecords}
              </span>
              <span className="prre-kpi-label">Stale / Unavailable</span>
            </div>
          </div>
        )}
      </header>

      <div aria-live="polite" className="prre-status-region">
        {statusMessage && (
          <div role="status" className="prre-banner prre-banner--status">
            {statusMessage}
          </div>
        )}
      </div>

      <nav className="prre-tabs" role="tablist" aria-label="Explorer views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`panel-${tab.id}`}
            className={`prre-tab ${activeTab === tab.id ? 'prre-tab--active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {lowBandwidth ? tab.shortLabel : tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: SCHEDULES & NOTICES */}
      {activeTab === 'schedules' && (
        <section
          id="panel-schedules"
          role="tabpanel"
          aria-labelledby="tab-schedules"
          className="prre-panel"
        >
        <div className="prre-filters" aria-label="Search and filter retention schedules">
          <div className="prre-field prre-field--wide">
            <label htmlFor="prre-search">Search record class, schedule, order, or notice</label>
            <input
              id="prre-search"
              type="search"
              placeholder="e.g. Khata, Treasury, CSMOP, Hospital, PMC..."
              value={filters.query}
              onChange={(e) => updateFilter('query', e.target.value)}
            />
          </div>

          <div className="prre-field">
            <label htmlFor="prre-dept-filter">Department</label>
            <select
              id="prre-dept-filter"
              value={filters.department}
              onChange={(e) => updateFilter('department', e.target.value)}
            >
              <option value="all">All Departments</option>
              {filterOptions.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="prre-field">
            <label htmlFor="prre-state-filter">Jurisdiction / State</label>
            <select
              id="prre-state-filter"
              value={filters.state}
              onChange={(e) => updateFilter('state', e.target.value)}
            >
              <option value="all">All Jurisdictions</option>
              {filterOptions.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="prre-field">
            <label htmlFor="prre-sched-status-filter">Schedule Status</label>
            <select
              id="prre-sched-status-filter"
              value={filters.scheduleStatus}
              onChange={(e) => updateFilter('scheduleStatus', e.target.value)}
            >
              <option value="all">Known & Unknown</option>
              <option value="known">Known Official Schedule</option>
              <option value="unknown">Unknown / Missing Schedule</option>
            </select>
          </div>

          <div className="prre-field">
            <label htmlFor="prre-disposal-filter">Disposal Notice Stage</label>
            <select
              id="prre-disposal-filter"
              value={filters.disposalStage}
              onChange={(e) => updateFilter('disposalStage', e.target.value)}
            >
              <option value="all">All Disposal Stages</option>
              <option value="proposed">Proposed (Not Yet Destroyed)</option>
              <option value="completed">Completed Disposal Certificates</option>
              <option value="stayed">Disposal Stayed</option>
              <option value="none">No Disposal Notice</option>
            </select>
          </div>

          <div className="prre-field">
            <label htmlFor="prre-health-filter">Source Health</label>
            <select
              id="prre-health-filter"
              value={filters.healthStatus}
              onChange={(e) => updateFilter('healthStatus', e.target.value)}
            >
              <option value="all">All Health States</option>
              {Object.entries(HEALTH_STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="prre-layout-split">
          <div className="prre-list-col" aria-label="Matching record classes">
            <p className="prre-count-note">
              Showing {visibleChains.length} of {graph.chains.length} record class(es).
            </p>
            {visibleChains.length === 0 ? (
              <div className="prre-empty">
                No record classes match the current filters.{' '}
                <button
                  type="button"
                  className="prre-btn prre-btn--secondary"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <ul className="prre-card-list">
                {visibleChains.map((chain) => {
                  const isSelected = selectedChain?.recordClass.id === chain.recordClass.id;
                  return (
                    <li key={chain.recordClass.id}>
                      <article
                        className={`prre-card ${isSelected ? 'prre-card--selected' : ''}`}
                      >
                        <div className="prre-card-badges">
                          <span className="prre-badge prre-badge--official">
                            {DATA_LAYER_LABELS[chain.recordClass.dataLayer]}
                          </span>
                          <span className={`prre-badge prre-badge--${chain.health.status}`}>
                            {HEALTH_STATUS_LABELS[chain.health.status]}
                          </span>
                          {chain.recordClass.scheduleStatus === 'unknown' && (
                            <span className="prre-badge prre-badge--unknown">
                              Schedule Unknown
                            </span>
                          )}
                        </div>

                        <h2 className="prre-card-title">{chain.recordClass.title}</h2>
                        <p className="prre-card-meta">
                          <strong>Department:</strong> {chain.recordClass.department} •{' '}
                          <strong>Jurisdiction:</strong> {chain.jurisdiction?.name || 'Unknown'} (
                          <code>{chain.jurisdiction?.jurisdictionKey || 'n/a'}</code>)
                        </p>

                        <dl className="prre-summary-dl">
                          <div>
                            <dt>Retention Rule</dt>
                            <dd>{formatRetentionLabel(chain.schedule)}</dd>
                          </div>
                          <div>
                            <dt>Disposal Status</dt>
                            <dd>{chain.disposalSummaryLabel}</dd>
                          </div>
                          <div>
                            <dt>Last Verified</dt>
                            <dd>{chain.lastVerifiedDate || 'Unknown'}</dd>
                          </div>
                        </dl>

                        <button
                          type="button"
                          className="prre-btn prre-btn--primary"
                          onClick={() => setSelectedClassId(chain.recordClass.id)}
                          aria-pressed={isSelected}
                        >
                          {isSelected ? 'Inspecting Provenance & Notices' : 'Inspect Schedule & Provenance'}
                        </button>
                      </article>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* DETAIL TRACEABILITY PANEL */}
          {selectedChain && (
            <aside className="prre-detail-col" aria-label="Selected record class provenance details">
              <div className="prre-detail-card">
                <div className="prre-card-badges">
                  <span className="prre-badge prre-badge--official">Official Metadata</span>
                  <span className={`prre-badge prre-badge--${selectedChain.health.status}`}>
                    {HEALTH_STATUS_LABELS[selectedChain.health.status]}
                  </span>
                  {selectedChain.recordClass.containsPersonalData && (
                    <span className="prre-badge prre-badge--privacy">
                      PII Protected ({selectedChain.recordClass.sensitivityTier})
                    </span>
                  )}
                </div>

                <h2>{selectedChain.recordClass.title}</h2>
                <p>{selectedChain.recordClass.summary}</p>

                {/* EXPLICIT STATE BANNERS: UNKNOWN / CONFLICTING / UNAVAILABLE / STALE */}
                {selectedChain.recordClass.scheduleStatus === 'unknown' && (
                  <div className="prre-banner prre-banner--unknown" role="alert">
                    <strong>Missing Schedule — Marked Unknown:</strong> No published retention
                    schedule or destruction authority order is linked for this record class. Retention
                    duration is intentionally left <code>unknown</code> and never inferred from other
                    departments.
                  </div>
                )}

                {selectedChain.conflicts.length > 0 && (
                  <div className="prre-banner prre-banner--conflict" role="alert">
                    <strong>Conflicting Official Schedules Detected:</strong> Active official
                    disclosures disagree for this jurisdiction and record class. Both claims are
                    displayed side-by-side below without automatic resolution.
                    <ul className="prre-conflict-list">
                      {selectedChain.conflicts.flatMap((c) =>
                        c.claims.map((claim) => (
                          <li key={claim.scheduleId}>
                            <strong>{claim.title}:</strong>{' '}
                            {claim.retentionYears === 'permanent'
                              ? 'Permanent'
                              : `${claim.retentionYears} yrs`}{' '}
                            ({claim.disposalAction}) — Source:{' '}
                            <SafeOfficialLink url={claim.sourceUrl} label={claim.sourceName} />{' '}
                            (Verified: {claim.lastVerifiedDate})
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}

                {selectedChain.health.status === 'unavailable' && (
                  <div className="prre-banner prre-banner--unavailable" role="alert">
                    <strong>Source Unavailable:</strong> {selectedChain.health.reason} Prior
                    verified metadata snapshot (last verified {selectedChain.lastVerifiedDate}) is
                    preserved without inventing missing terms.
                  </div>
                )}

                {selectedChain.health.status === 'stale' && (
                  <div className="prre-banner prre-banner--stale" role="alert">
                    <strong>Stale Verification Warning:</strong> {selectedChain.health.reason}
                  </div>
                )}

                {/* GOVERNING SCHEDULE & ARCHIVAL RULE */}
                <h3>Governing Retention Rule & Archival Transfer</h3>
                <dl className="prre-detail-dl">
                  <div>
                    <dt>Retention Schedule</dt>
                    <dd>
                      {selectedChain.schedule
                        ? `${selectedChain.schedule.title} (${formatRetentionLabel(selectedChain.schedule)})`
                        : 'Unknown (No published schedule)'}
                    </dd>
                  </div>
                  <div>
                    <dt>Retention Trigger & Action</dt>
                    <dd>
                      {selectedChain.schedule?.scheduleStatus === 'known'
                        ? `${selectedChain.schedule.retentionTrigger} → ${selectedChain.schedule.disposalAction}`
                        : 'Unknown'}
                    </dd>
                  </div>
                  <div>
                    <dt>Authority Orders</dt>
                    <dd>
                      {selectedChain.authorityOrders.length > 0 ? (
                        <ul className="prre-inline-list">
                          {selectedChain.authorityOrders.map((ord) => (
                            <li key={ord.id}>
                              <strong>{ord.orderNumber}</strong> (eff. {ord.effectiveFrom}) —{' '}
                              {ord.title}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        'None linked / Unknown'
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Archival Transfer Rule</dt>
                    <dd>
                      {selectedChain.archivalRule
                        ? `${selectedChain.archivalRule.title} (${selectedChain.archivalRule.transferTriggerYears ?? 'Appraisal'} yrs — ${selectedChain.archivalRule.appraisalChecklistRef})`
                        : 'None disclosed / Not applicable'}
                    </dd>
                  </div>
                </dl>

                {/* DISTINCT PROPOSED VS COMPLETED DESTRUCTION NOTICES */}
                <h3>Destruction Notices (Proposed vs. Completed Kept Distinct)</h3>
                <div className="prre-notice-split">
                  <div className="prre-notice-box prre-notice-box--proposed">
                    <h4>
                      Proposed Destruction Notices ({selectedChain.proposedNotices.length})
                    </h4>
                    <p className="prre-muted">
                      Records under proposed notice are NOT yet destroyed and remain open to
                      archival appraisal or public objection.
                    </p>
                    {selectedChain.proposedNotices.length === 0 ? (
                      <p className="prre-muted">No active proposed notices.</p>
                    ) : (
                      <ul>
                        {selectedChain.proposedNotices.map((n) => (
                          <li key={n.id}>
                            <strong>{n.noticeNumber}</strong>: {n.title}
                            <br />
                            Batch: {n.recordBatchPeriod || 'Not listed'} • Window:{' '}
                            {n.proposedDisposalWindow || 'Not specified'} • Objection Deadline:{' '}
                            {n.objectionDeadline || 'Not disclosed'}
                            <br />
                            <SafeOfficialLink
                              url={n.provenance?.sourceUrl}
                              label="Official Notice"
                            />{' '}
                            (Verified: {n.provenance?.lastVerifiedDate})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="prre-notice-box prre-notice-box--completed">
                    <h4>
                      Completed Disposal Certificates ({selectedChain.completedNotices.length})
                    </h4>
                    <p className="prre-muted">
                      Executed disposal registers citing authorizing order and destruction date.
                    </p>
                    {selectedChain.completedNotices.length === 0 ? (
                      <p className="prre-muted">No completed disposal certificates linked.</p>
                    ) : (
                      <ul>
                        {selectedChain.completedNotices.map((n) => (
                          <li key={n.id}>
                            <strong>{n.noticeNumber}</strong>: {n.title}
                            <br />
                            Completed: <strong>{n.completedDate}</strong> • Cert:{' '}
                            <code>{n.disposalCertificateRef || 'n/a'}</code> • Method:{' '}
                            {n.disposalMethod}
                            <br />
                            <SafeOfficialLink
                              url={n.provenance?.sourceUrl}
                              label="Disposal Register"
                            />{' '}
                            (Verified: {n.provenance?.lastVerifiedDate})
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {selectedChain.stayedNotices.length > 0 && (
                  <div className="prre-notice-box prre-notice-box--stayed">
                    <h4>Stayed / Suspended Notices ({selectedChain.stayedNotices.length})</h4>
                    <ul>
                      {selectedChain.stayedNotices.map((n) => (
                        <li key={n.id}>
                          <strong>{n.noticeNumber}</strong>: {n.title} — {n.disposalMethod} (Verified:{' '}
                          {n.provenance?.lastVerifiedDate})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* MATERIAL CLAIMS & LAST-VERIFIED DATE INSPECTOR */}
                <h3>Material Claims, Official Sources & Last-Verified Dates</h3>
                <div className="prre-claims-list">
                  {selectedChain.materialClaims.map((claim) => (
                    <div key={claim.id} className="prre-claim-item">
                      <div className="prre-claim-header">
                        <strong>{claim.claimType}</strong>
                        <span className="prre-claim-verified">
                          Last Verified: {claim.lastVerifiedDate}
                        </span>
                      </div>
                      <p className="prre-claim-stmt">{claim.statement}</p>
                      <p className="prre-claim-meta">
                        Source: <SafeOfficialLink url={claim.sourceUrl} label={claim.sourceName} />{' '}
                        • Status: <code>{claim.retrievalStatus}</code> • v{claim.documentVersion}
                        {!lowBandwidth && claim.checksum && (
                          <>
                            {' '}
                            • SHA-256: <code>{claim.checksum.slice(0, 16)}…</code>
                          </>
                        )}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          )}
        </div>
        </section>
      )}

      {/* TAB 2: JURISDICTION BOUNDARIES */}
      {activeTab === 'jurisdictions' && (
        <section
          id="panel-jurisdictions"
          role="tabpanel"
          aria-labelledby="tab-jurisdictions"
          className="prre-panel"
        >
        <h2>Jurisdiction Mapping & Boundary Enforcement</h2>
        <p className="prre-subtitle">
          Verify which retention schedules govern a state, district, or municipal authority without
          silently applying another state&apos;s or central ministry&apos;s rules across boundaries.
        </p>

        <form className="prre-form-inline" onSubmit={handleJurisdictionLookup}>
          <div className="prre-field">
            <label htmlFor="jur-state">State / Union Code</label>
            <input
              id="jur-state"
              type="text"
              placeholder="IN, MH, KA, TN, UP..."
              value={jurStateCode}
              onChange={(e) => setJurStateCode(e.target.value)}
            />
          </div>
          <div className="prre-field">
            <label htmlFor="jur-district">District (optional)</label>
            <input
              id="jur-district"
              type="text"
              placeholder="Pune, Bengaluru, Lucknow..."
              value={jurDistrict}
              onChange={(e) => setJurDistrict(e.target.value)}
            />
          </div>
          <div className="prre-field">
            <label htmlFor="jur-dept">Department Keyword (optional)</label>
            <input
              id="jur-dept"
              type="text"
              placeholder="Revenue, Treasury, Health..."
              value={jurDepartment}
              onChange={(e) => setJurDepartment(e.target.value)}
            />
          </div>
          <button type="submit" className="prre-btn prre-btn--primary">
            Resolve Jurisdiction Boundary
          </button>
        </form>

        {jurResult && (
          <div className="prre-detail-card" role="status">
            <h3>Boundary Check Result: {jurResult.status}</h3>
            <p>{jurResult.message}</p>
            <p className="prre-muted">
              Out-of-boundary record classes excluded: {jurResult.excludedOutOfBoundaryCount}
            </p>
            {jurResult.matchedChains.length > 0 && (
              <ul>
                {jurResult.matchedChains.map((c) => (
                  <li key={c.recordClass.id}>
                    <strong>{c.recordClass.title}</strong> ({c.jurisdiction?.jurisdictionKey}) —{' '}
                    {formatRetentionLabel(c.schedule)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <h3>Indexed Jurisdictions & Governing Frameworks</h3>
        <div className="prre-grid-cards">
          {graph.jurisdictions.map((jur) => (
            <article key={jur.id} className="prre-card">
              <h3>{jur.name}</h3>
              <p>
                <strong>Key:</strong> <code>{jur.jurisdictionKey}</code> • <strong>Level:</strong>{' '}
                {jur.level}
              </p>
              <p>
                <strong>Governing Act:</strong> {jur.governingAct}
              </p>
              <p>
                <SafeOfficialLink url={jur.provenance?.sourceUrl} label="Framework Portal" /> •
                Verified: {jur.provenance?.lastVerifiedDate}
              </p>
            </article>
          ))}
        </div>
        </section>
      )}

      {/* TAB 3: VERSIONS & TIMELINE */}
      {activeTab === 'versions' && (
        <section
          id="panel-versions"
          role="tabpanel"
          aria-labelledby="tab-versions"
          className="prre-panel"
        >
        <h2>Immutable Version History & Disposal Lifecycle Timeline</h2>
        {selectedChain ? (
          <>
            <p className="prre-subtitle">
              Inspecting <strong>{selectedChain.recordClass.title}</strong> (
              {selectedChain.jurisdiction?.jurisdictionKey}).
            </p>

            <div className="prre-detail-card">
              <h3>Schedule Version Diffs & Effective Dates</h3>
              {versionDiffs.length === 0 ? (
                <p className="prre-muted">
                  Only initial version ({selectedChain.schedule?.provenance?.documentVersion || 'n/a'})
                  is present for this schedule; no superseded revisions recorded yet.
                </p>
              ) : (
                versionDiffs.map((diff) => (
                  <div key={`${diff.fromVersion}-${diff.toVersion}`} className="prre-diff-block">
                    <h4>
                      v{diff.fromVersion} → v{diff.toVersion} (Effective {diff.effectiveFrom})
                    </h4>
                    <ul>
                      {diff.changes.map((chg) => (
                        <li key={chg.field}>
                          <code>{chg.field}</code>: {String(chg.before ?? 'null')} →{' '}
                          <strong>{String(chg.after ?? 'null')}</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}

              <h3>Chronological Lifecycle Timeline</h3>
              <ol className="prre-timeline">
                {timelineEvents.map((ev) => (
                  <li key={ev.id} className="prre-timeline-item">
                    <span className="prre-timeline-date">{ev.date || 'Date undisclosed'}</span>
                    <div>
                      <strong>{ev.kind}:</strong> {ev.label}
                      <div className="prre-muted">
                        Layer: {ev.dataLayer} • Verified: {ev.lastVerifiedDate || 'Unknown'}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </>
        ) : (
          <p className="prre-muted">Select a record class to inspect version history.</p>
        )}
        </section>
      )}

      {/* TAB 4: INGESTION & SOURCE HEALTH */}
      {activeTab === 'ingestion' && (
        <section
          id="panel-ingestion"
          role="tabpanel"
          aria-labelledby="tab-ingestion"
          className="prre-panel"
        >
        <h2>Ingestion Adapters, Deduplication & Source-Health Monitoring</h2>
        <div className="prre-detail-card">
          <p>
            Adapters normalize Central Archives feeds, State Gazette notices, and departmental
            registers, enforce FIPS 180-4 SHA-256 digests, reject regressive or mutated versions,
            and preserve unknown schedules without guesswork.
          </p>
          <button
            type="button"
            className="prre-btn prre-btn--primary"
            disabled={!canRunIngestion}
            onClick={handleRunSampleAdapters}
          >
            Run Validated Sample Ingestion Adapters
          </button>
          {!canRunIngestion && (
            <p className="prre-muted">
              Switch Editorial Role Preview to <strong>Records Editor</strong> or{' '}
              <strong>Schema Maintainer</strong> to execute sample ingestion adapters.
            </p>
          )}

          {ingestionReport && (
            <div className="prre-banner prre-banner--status" role="status">
              Inserted: {ingestionReport.inserted} • Version-Superseded: {ingestionReport.superseded}{' '}
              • Deduplicated: {ingestionReport.deduplicated} • Rejected: {ingestionReport.rejected}
            </div>
          )}

          <h3>Source-Health Summary (As Of {initialAsOf.slice(0, 10)})</h3>
          <dl className="prre-summary-dl">
            <div>
              <dt>Total Entities Monitored</dt>
              <dd>{graph.healthReport.totalRecords}</dd>
            </div>
            <div>
              <dt>Healthy</dt>
              <dd>{graph.healthReport.counts.healthy}</dd>
            </div>
            <div>
              <dt>Stale (&gt;180 days)</dt>
              <dd>{graph.healthReport.counts.stale}</dd>
            </div>
            <div>
              <dt>Conflicting</dt>
              <dd>{graph.healthReport.counts.conflicting}</dd>
            </div>
            <div>
              <dt>Unavailable</dt>
              <dd>{graph.healthReport.counts.unavailable}</dd>
            </div>
            <div>
              <dt>Missing / Unknown Schedule</dt>
              <dd>{graph.healthReport.counts.missing_provenance}</dd>
            </div>
            <div>
              <dt>Duplicate IDs / Checksum Collisions</dt>
              <dd>{graph.healthReport.duplicates.hasDuplicates ? 'Detected' : '0 (Clean)'}</dd>
            </div>
          </dl>
        </div>
        </section>
      )}

      {/* TAB 5: EDITORIAL QUEUE & COMMUNITY */}
      {activeTab === 'governance' && (
        <section
          id="panel-governance"
          role="tabpanel"
          aria-labelledby="tab-governance"
          className="prre-panel"
        >
        <h2>Community Submissions (Isolated) & Editorial Review Queue</h2>
        <div className="prre-layout-split">
          <div className="prre-detail-card">
            <h3>Submit Unverified Community Observation</h3>
            <p className="prre-muted">
              Stored in <code>dataLayer: &quot;community&quot;</code> (<code>verifiedOfficial: false</code>).
              Never alters official retention schedules; personal identifiers are automatically scrubbed.
            </p>
            <form onSubmit={handleCommunitySubmit} className="prre-form-stack">
              <div className="prre-field">
                <label htmlFor="comm-class">Record Class</label>
                <select
                  id="comm-class"
                  value={commClassId}
                  onChange={(e) => setCommClassId(e.target.value)}
                >
                  {graph.chains.map((c) => (
                    <option key={c.recordClass.id} value={c.recordClass.id}>
                      {c.recordClass.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="prre-field">
                <label htmlFor="comm-category">Observation Type</label>
                <select
                  id="comm-category"
                  value={commCategory}
                  onChange={(e) => setCommCategory(e.target.value)}
                >
                  <option value="missing_schedule_tip">Missing Schedule Pointer</option>
                  <option value="unavailable_link_report">Unavailable Official Link</option>
                  <option value="notice_board_sighting">Noticeboard Destruction Sighting</option>
                </select>
              </div>
              <div className="prre-field">
                <label htmlFor="comm-summary">Observation Note (no PII)</label>
                <textarea
                  id="comm-summary"
                  rows={3}
                  value={commSummary}
                  onChange={(e) => setCommSummary(e.target.value)}
                  placeholder="Describe published circular number, noticeboard date, or broken URL..."
                />
              </div>
              <div className="prre-field">
                <label htmlFor="comm-url">Reference URL (optional)</label>
                <input
                  id="comm-url"
                  type="url"
                  value={commRefUrl}
                  onChange={(e) => setCommRefUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              {commError && (
                <p className="prre-error" role="alert">
                  {commError}
                </p>
              )}
              <button type="submit" className="prre-btn prre-btn--primary">
                Save Isolated Community Note
              </button>
            </form>

            <h4>Community Layer Log ({(localState.communitySubmissions || []).length})</h4>
            <ul className="prre-queue-list">
              {(localState.communitySubmissions || []).map((sub) => (
                <li key={sub.id} className="prre-queue-item">
                  <span className="prre-badge prre-badge--community">
                    Community (Unverified)
                  </span>{' '}
                  <strong>{sub.category}</strong> — {sub.summary}
                </li>
              ))}
            </ul>
          </div>

          <div className="prre-detail-card">
            <h3>Editorial Review Queue (Conflicts, Stale & Missing Schedules)</h3>
            {!canViewQueue ? (
              <p className="prre-muted">
                Public viewers cannot inspect or mutate the internal editorial review queue. Switch
                role preview to <strong>Research Contributor</strong>,{' '}
                <strong>Editorial Reviewer</strong>, or <strong>Schema Maintainer</strong>.
              </p>
            ) : (
              <>
                <form onSubmit={handleQueueEditorialReview} className="prre-form-stack">
                  <div className="prre-field">
                    <label htmlFor="rev-target">Target Record Class</label>
                    <select
                      id="rev-target"
                      value={newReviewTargetId}
                      onChange={(e) => setNewReviewTargetId(e.target.value)}
                    >
                      {graph.chains.map((c) => (
                        <option key={c.recordClass.id} value={c.recordClass.id}>
                          {c.recordClass.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="prre-field">
                    <label htmlFor="rev-issue">Issue Type</label>
                    <select
                      id="rev-issue"
                      value={newReviewIssueType}
                      onChange={(e) => setNewReviewIssueType(e.target.value)}
                    >
                      <option value="schedule_conflict">Schedule Conflict</option>
                      <option value="stale_verification">Stale Verification</option>
                      <option value="missing_schedule">Missing Schedule</option>
                      <option value="unavailable_source">Unavailable Source</option>
                      <option value="disposal_stage_discrepancy">Disposal Stage Discrepancy</option>
                    </select>
                  </div>
                  <div className="prre-field">
                    <label htmlFor="rev-summary">Queue Summary</label>
                    <input
                      id="rev-summary"
                      type="text"
                      value={newReviewSummary}
                      onChange={(e) => setNewReviewSummary(e.target.value)}
                      placeholder="Describe conflict or stale link needing review..."
                    />
                  </div>
                  {reviewError && (
                    <p className="prre-error" role="alert">
                      {reviewError}
                    </p>
                  )}
                  <button type="submit" className="prre-btn prre-btn--secondary">
                    Flag in Editorial Queue
                  </button>
                </form>

                <ul className="prre-queue-list">
                  {(localState.editorialReviews || []).map((item) => (
                    <li key={item.id} className="prre-queue-item">
                      <div>
                        <strong>{item.targetRecordId}</strong> • <code>{item.issueType}</code> •{' '}
                        <span className="prre-badge prre-badge--status">{item.status}</span>
                      </div>
                      <p>{item.summary}</p>
                      {canTriageReview && item.status !== 'resolved' && item.status !== 'rejected' && (
                        <div className="prre-queue-actions">
                          <input
                            type="text"
                            aria-label={`Reviewer note for ${item.id}`}
                            placeholder="Optional audit note"
                            value={transitionNotes[item.id] || ''}
                            onChange={(e) =>
                              setTransitionNotes((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                          />
                          {item.status !== 'under_review' && (
                            <button
                              type="button"
                              className="prre-btn prre-btn--secondary"
                              onClick={() => handleTransitionReview(item.id, 'under_review')}
                            >
                              Start Review
                            </button>
                          )}
                          <button
                            type="button"
                            className="prre-btn prre-btn--secondary"
                            onClick={() => handleTransitionReview(item.id, 'verified_for_update')}
                          >
                            Verify for Update
                          </button>
                          {canResolveConflict && (
                            <button
                              type="button"
                              className="prre-btn prre-btn--primary"
                              onClick={() => handleTransitionReview(item.id, 'resolved')}
                            >
                              Resolve
                            </button>
                          )}
                        </div>
                      )}
                      {item.auditTrail && item.auditTrail.length > 0 && (
                        <p className="prre-muted">
                          Latest audit: {item.auditTrail[item.auditTrail.length - 1].to} by{' '}
                          {item.auditTrail[item.auditTrail.length - 1].actor}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
        </section>
      )}

      {/* TAB 6: PRIVACY & EXPORTS */}
      {activeTab === 'privacy' && (
        <section
          id="panel-privacy"
          role="tabpanel"
          aria-labelledby="tab-privacy"
          className="prre-panel"
        >
        <h2>Privacy-by-Default Safeguards, Retention Policy & Exports</h2>
        <div className="prre-detail-card">
          <h3>Retention & Data Minimization Policy</h3>
          <ul>
            {RETENTION_AND_PRIVACY_POLICY.map((item) => (
              <li key={item.category}>
                <strong>{item.category}:</strong> {item.retentionRule} — {item.privacyNote}
              </li>
            ))}
          </ul>

          <h3>Security Safeguards</h3>
          <ul>
            {SECURITY_SAFEGUARDS.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>

          <h3>Formula-Safe & Privacy-Filtered Exports</h3>
          <div className="prre-export-actions">
            <button type="button" className="prre-btn prre-btn--primary" onClick={handleExportCsv}>
              Export Filtered Schedules (CSV)
            </button>
            <button
              type="button"
              className="prre-btn prre-btn--secondary"
              onClick={handleExportJson}
            >
              Export Provenance Bundle (JSON)
            </button>
            <button
              type="button"
              className="prre-btn prre-btn--secondary"
              onClick={handleExportBrief}
            >
              Export Selected Brief (TXT)
            </button>
            <button
              type="button"
              className="prre-btn prre-btn--danger"
              onClick={handleResetLocal}
            >
              Clear Local Sandbox ({STORAGE_KEY})
            </button>
          </div>

          <label className="prre-checkbox-row">
            <input
              type="checkbox"
              checked={includeCommunityExport}
              disabled={!canExportCommunity}
              onChange={(e) => setIncludeCommunityExport(e.target.checked)}
            />
            Include unverified community submissions in JSON export (Editor/Maintainer only)
          </label>

          {exportPreview && (
            <pre className="prre-export-preview" aria-label="Export preview">
              {exportPreview}
            </pre>
          )}
        </div>
        </section>
      )}
    </div>
  );
}
