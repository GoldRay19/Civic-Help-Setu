import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  INITIAL_PUBLIC_SUBMISSIONS,
  INITIAL_RECORDS,
  REFERENCE_DATE,
  UPDATE_GOVERNANCE,
} from './catalog.js';
import {
  CORRECTION_ALLOWED_TRANSITIONS,
  createCorrectionSubmission,
  ingestRecordBatch,
  transitionCorrectionStatus,
} from './ingestion.js';
import {
  EDITORIAL_ROLES,
  PERMISSIONS,
  ROLE_LABELS,
  hasPermission,
} from './privacy.js';
import {
  COMMON_AREA_CATEGORIES,
  ENTITY_TYPES,
  HEALTH_STATES,
  SCHEMA_VERSION,
} from './schemas.js';
import { loadTrackerState, saveTrackerState } from './storage.js';
import {
  CATEGORY_LABELS,
  HEALTH_LABELS,
  buildCitationMarkdown,
  buildHousingBlockTimelines,
  buildTraceabilityAudit,
  exportReferencesCsv,
  exportReferencesJson,
  filterRecords,
  formatInr,
  getVersionComparisonSeries,
} from './trackerEngine.js';
import './tracker.css';

const TABS = [
  { id: 'timeline', label: 'Housing-Block Timeline' },
  { id: 'search', label: 'Search & Table' },
  { id: 'versions', label: 'Version Diff & Traceability' },
  { id: 'health', label: 'Ingestion & Source Health' },
  { id: 'corrections', label: 'Public Correction Queue' },
  { id: 'exports', label: 'Exports & Governance' },
];

const SAMPLE_INGESTION_BATCH = JSON.stringify(
  [
    {
      id: 'doc-dda-update-v09',
      entityType: 'document',
      schemaVersion: '0.9.0',
      dataLayer: 'official',
      authorityId: 'auth-dda',
      projectId: 'proj-dda-water-v1',
      locationId: 'loc-dda-r7',
      logicalSeriesId: 'series-doc-dda-b07-service-update',
      documentKind: 'service_update',
      referenceNumber: 'DDA/RH18/SU/2026/099',
      title: 'Post-Completion Water Supply Normalcy Notice',
      summary: 'Confirms normal overhead tank supply timing restored across Cluster B-07 common risers.',
      documentVersion: '1.0.0',
      effectiveDate: '2026-11-05',
      isCurrent: true,
      sourceName: 'DDA Estate Bulletin (Legacy v0.9.0)',
      sourceUrl: 'https://dda.gov.in/notices/rh18-b07-normalcy-099',
      publishedAt: '2026-11-05',
      retrievedAt: '2026-12-20T10:00:00Z',
      reviewedAt: '2026-12-21',
    },
    {
      id: 'doc-bad-privacy',
      entityType: 'document',
      schemaVersion: '1.0.0',
      dataLayer: 'official',
      authorityId: 'auth-mhada',
      projectId: 'proj-mhada-lift-v2',
      locationId: 'loc-mhada-b14',
      logicalSeriesId: 'series-bad-privacy',
      documentKind: 'resident_notice',
      referenceNumber: 'BAD/TEST/001',
      title: 'Invalid Record Containing Private Unit Field',
      summary: 'Demonstrates automatic rejection when private unit fields are present.',
      flatNumber: '402',
      documentVersion: '1.0.0',
      effectiveDate: '2026-12-01',
      isCurrent: true,
      provenance: {
        sourceName: 'Unofficial Mirror',
        sourceUrl: 'http://example.com/notice',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-02T10:00:00Z',
        reviewedAt: '2026-12-02',
        documentVersion: '1.0.0',
      },
    },
  ],
  null,
  2
);

function downloadTextFile(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function DataLayerBadge({ layer }) {
  if (layer === 'official') {
    return <span className="phrt-badge phrt-badge--official">Official Record</span>;
  }
  if (layer === 'derived') {
    return <span className="phrt-badge phrt-badge--derived">Derived Check</span>;
  }
  return (
    <span className="phrt-badge phrt-badge--submission">
      Public Submission (Unverified)
    </span>
  );
}

function HealthBadge({ state, reviewWarning = false }) {
  const label = HEALTH_LABELS[state] || state;
  const prefix =
    state === 'healthy'
      ? reviewWarning
        ? '⚠ Review Soon'
        : '✓ Healthy'
      : state === 'stale'
        ? '◷ Stale'
        : state === 'conflicting'
          ? '⚡ Conflicting'
          : state === 'unavailable'
            ? '⊘ Unavailable'
            : '! Missing Provenance';

  return (
    <span className={`phrt-badge phrt-badge--${state}`} title={`Source health: ${label}`}>
      {prefix}
    </span>
  );
}

export default function PublicHousingRepairTracker() {
  const [activeTab, setActiveTab] = useState('timeline');
  const [activeRole, setActiveRole] = useState('public_viewer');
  const [storageMode, setStorageMode] = useState('memory');
  const [records, setRecords] = useState(() => INITIAL_RECORDS);
  const [submissions, setSubmissions] = useState(() => INITIAL_PUBLIC_SUBMISSIONS);

  // Search & filter state
  const [query, setQuery] = useState('');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [entityTypeFilter, setEntityTypeFilter] = useState('all');
  const [dataLayerFilter, setDataLayerFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Version diff selector
  const [selectedSeriesId, setSelectedSeriesId] = useState('');

  // Ingestion runner
  const [batchJson, setBatchJson] = useState(SAMPLE_INGESTION_BATCH);
  const [ingestionResult, setIngestionResult] = useState(null);
  const [ingestionError, setIngestionError] = useState('');

  // Correction submission form
  const [subType, setSubType] = useState('record_correction');
  const [subBlock, setSubBlock] = useState('Block C-14 (Common Facilities)');
  const [subArea, setSubArea] = useState('');
  const [subSummary, setSubSummary] = useState('');
  const [subCitation, setSubCitation] = useState('');
  const [subUrl, setSubUrl] = useState('');
  const [subTarget, setSubTarget] = useState('proj-mhada-lift-v2');
  const [subFeedback, setSubFeedback] = useState(null);
  const [triageFeedback, setTriageFeedback] = useState('');

  // Export state
  const [includeSubmissionsInExport, setIncludeSubmissionsInExport] = useState(false);
  const [exportMessage, setExportMessage] = useState('');

  useEffect(() => {
    const loaded = loadTrackerState('workspace');
    setStorageMode(loaded.storageMode);
    if (loaded.state && Array.isArray(loaded.state.submissions)) {
      setSubmissions(loaded.state.submissions);
    }
  }, []);

  useEffect(() => {
    saveTrackerState('workspace', { submissions });
  }, [submissions]);

  const { timelines, healthReport } = useMemo(
    () =>
      buildHousingBlockTimelines(records, {
        referenceDate: REFERENCE_DATE,
        publicSubmissions: submissions,
      }),
    [records, submissions]
  );

  const authorities = useMemo(
    () => records.filter((r) => r.entityType === 'authority'),
    [records]
  );
  const locations = useMemo(
    () => records.filter((r) => r.entityType === 'location'),
    [records]
  );

  const combinedRecords = useMemo(
    () => [...records, ...submissions],
    [records, submissions]
  );

  const filteredRecords = useMemo(
    () =>
      filterRecords(
        combinedRecords,
        {
          query,
          authorityId: authorityFilter,
          locationId: locationFilter,
          entityType: entityTypeFilter,
          dataLayer: dataLayerFilter,
          healthState: healthFilter,
          category: categoryFilter,
        },
        healthReport.byRecordId
      ),
    [
      combinedRecords,
      query,
      authorityFilter,
      locationFilter,
      entityTypeFilter,
      dataLayerFilter,
      healthFilter,
      categoryFilter,
      healthReport.byRecordId,
    ]
  );

  const versionSeries = useMemo(() => getVersionComparisonSeries(records), [records]);
  const activeVersionSeries =
    versionSeries.find((s) => s.seriesId === selectedSeriesId) || versionSeries[0] || null;

  const traceability = useMemo(() => buildTraceabilityAudit(records), [records]);
  const canViewQueue = hasPermission(activeRole, PERMISSIONS.VIEW_CORRECTION_QUEUE);
  const canTriage = hasPermission(activeRole, PERMISSIONS.TRIAGE_CORRECTION);
  const canVerify = hasPermission(activeRole, PERMISSIONS.VERIFY_CORRECTION_FOR_DRAFT);
  const canPublishOverlay = hasPermission(activeRole, PERMISSIONS.PUBLISH_OVERLAY);
  const canRunIngestion = hasPermission(activeRole, PERMISSIONS.RUN_INGESTION_BATCH);
  const canExportSubmissions = hasPermission(
    activeRole,
    PERMISSIONS.EXPORT_UNVERIFIED_SUBMISSIONS
  );

  function handleRunIngestion() {
    setIngestionError('');
    try {
      const parsed = JSON.parse(batchJson);
      if (!Array.isArray(parsed)) {
        setIngestionError('Batch JSON must be an array of versioned entity records.');
        return;
      }
      const result = ingestRecordBatch(parsed, {
        existingRecords: records,
        role: activeRole,
        requirePermission: true,
        referenceDate: REFERENCE_DATE,
      });
      setIngestionResult(result);
      if (result.accepted.length > 0) {
        setRecords((prev) => [...prev, ...result.accepted.map((a) => a.record)]);
      }
    } catch (err) {
      setIngestionError(err instanceof Error ? err.message : 'Unable to parse or ingest batch.');
    }
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    const res = createCorrectionSubmission({
      submissionType: subType,
      housingBlock: subBlock,
      commonAreaLabel: subArea || 'General common area',
      summary: subSummary,
      referenceCitation: subCitation,
      officialReferenceUrl: subUrl,
      targetEntityId: subTarget || null,
    });

    if (!res.ok) {
      setSubFeedback({ isError: true, text: res.errors.join(' ') });
      return;
    }

    setSubmissions((prev) => [res.submission, ...prev]);
    setSubSummary('');
    setSubCitation('');
    setSubUrl('');
    setSubArea('');
    setSubFeedback({
      isError: false,
      text: `Queued as ${res.submission.id} in the unverified public_submission layer.${
        res.submission.redactionsApplied.length > 0
          ? ' Sensitive resident/unit details were automatically redacted.'
          : ''
      }`,
    });
  }

  function handleTransition(submission, nextStatus) {
    setTriageFeedback('');
    try {
      const updated = transitionCorrectionStatus(submission, nextStatus, {
        role: activeRole,
        note: `Updated to ${nextStatus} by ${ROLE_LABELS[activeRole]}.`,
      });
      setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setTriageFeedback(`${updated.id} transitioned to "${nextStatus}". Official records remain unmodified.`);
    } catch (err) {
      setTriageFeedback(err instanceof Error ? err.message : 'Transition blocked.');
    }
  }

  function handleExportCsv() {
    const csv = exportReferencesCsv(records, healthReport.byRecordId);
    downloadTextFile('public-housing-repair-references.csv', csv, 'text/csv;charset=utf-8');
    setExportMessage('Downloaded formula-safe CSV (official records only; public submissions excluded).');
  }

  function handleExportJson() {
    const json = exportReferencesJson(combinedRecords, {
      includePublicSubmissions: includeSubmissionsInExport,
      role: activeRole,
    });
    downloadTextFile('public-housing-repair-references.json', json, 'application/json;charset=utf-8');
    setExportMessage(
      includeSubmissionsInExport && canExportSubmissions
        ? 'Downloaded JSON reference bundle including clearly tagged unverified public submissions.'
        : 'Downloaded JSON reference bundle (official records only; unverified submissions excluded).'
    );
  }

  function handleExportCitations() {
    const md = buildCitationMarkdown(records, healthReport.byRecordId);
    downloadTextFile('public-housing-repair-citations.md', md, 'text/markdown;charset=utf-8');
    setExportMessage('Downloaded Markdown citation sheet.');
  }

  return (
    <div className="section phrt-root">
      <div className="container">
        <Link to="/learn" className="phrt-back-link">
          ← Back to Civic Learning Tools
        </Link>

        <header className="phrt-header">
          <p className="phrt-kicker">
            Civic-Help-Setu · Issue #5645 · Schema v{SCHEMA_VERSION}
          </p>
          <h1>Public Housing Common Area Repair Contract &amp; Resident Notice Tracker</h1>
          <p className="phrt-lead">
            Connect municipal public housing common-area repair notices with approved work orders,
            contractor records, inspection notes, completion disclosures, and grievance escalation
            routes — with strict provenance, version history, and clear separation between official
            records, derived checks, and unverified public submissions.
          </p>
        </header>

        <div className="phrt-banner-grid" role="region" aria-label="Scope and privacy boundaries">
          <div className="phrt-callout phrt-callout--scope">
            <h2>Non-Certification &amp; Out-of-Scope Notice</h2>
            <p>
              This tracker provides public reference links only. It issues{' '}
              <strong>no official accreditation</strong>, <strong>compliance certification</strong>,{' '}
              <strong>legal decision</strong>, or <strong>automatic government transaction</strong>.
              Illustrative records demonstrate the v{SCHEMA_VERSION} contract.
            </p>
          </div>
          <div className="phrt-callout phrt-callout--privacy">
            <h2>Public Common-Area Only · Privacy Safeguard</h2>
            <p>
              Only <strong>public facility records</strong> are displayed (lifts, stairwells, water
              tanks, terraces, drains, ramps). Resident identities and private unit/flat details are
              excluded, and reported defects are <strong>never treated as verified findings</strong>.
            </p>
          </div>
        </div>

        <div className="phrt-toolbar" role="region" aria-label="Editorial role preview">
          <div className="phrt-role-control">
            <label htmlFor="phrt-role-select">
              <strong>Editorial Role Boundary Preview</strong>
            </label>
            <select
              id="phrt-role-select"
              className="phrt-select"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
            >
              {EDITORIAL_ROLES.map((roleKey) => (
                <option key={roleKey} value={roleKey}>
                  {ROLE_LABELS[roleKey]}
                </option>
              ))}
            </select>
          </div>
          <p className="phrt-role-note">
            Preview mode simulates least-privilege permissions (unknown roles fail closed to{' '}
            <code>public_viewer</code>). Production enforcement requires server-verified identity
            claims. Local queue storage: <strong>{storageMode}</strong>. Reference check date:{' '}
            <strong>{REFERENCE_DATE}</strong>.
          </p>
        </div>

        <div className="phrt-kpi-grid" role="region" aria-label="Registry summary metrics">
          <div className="phrt-kpi">
            <p className="phrt-kpi-label">Official Records</p>
            <p className="phrt-kpi-value">
              {records.filter((r) => r.dataLayer === 'official').length}
            </p>
          </div>
          <div className="phrt-kpi phrt-kpi--info">
            <p className="phrt-kpi-label">Derived Health Checks</p>
            <p className="phrt-kpi-value">{healthReport.counts.total}</p>
          </div>
          <div className="phrt-kpi phrt-kpi--danger">
            <p className="phrt-kpi-label">Active Conflicts</p>
            <p className="phrt-kpi-value">{healthReport.conflicts.length}</p>
          </div>
          <div className="phrt-kpi phrt-kpi--warn">
            <p className="phrt-kpi-label">Stale / Unavailable</p>
            <p className="phrt-kpi-value">
              {healthReport.counts.stale + healthReport.counts.unavailable}
            </p>
          </div>
          <div className="phrt-kpi">
            <p className="phrt-kpi-label">Unverified Submissions</p>
            <p className="phrt-kpi-value">{submissions.length}</p>
          </div>
        </div>

        <div className="phrt-tabs" role="tablist" aria-label="Public housing repair tracker sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`phrt-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`phrt-panel-${tab.id}`}
              className="phrt-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: HOUSING-BLOCK WORK TIMELINE */}
        {activeTab === 'timeline' && (
          <section
            id="phrt-panel-timeline"
            role="tabpanel"
            aria-labelledby="phrt-tab-timeline"
            className="phrt-panel"
          >
            <h2>Housing-Block Common Area Repair Timelines</h2>
            <p>
              Each block timeline connects official resident notices, awarded repair contracts,
              inspection notes, completion records, service updates, and escalation routes. Derived
              conflict flags and unverified public submissions are shown in distinct panels.
            </p>

            {timelines.map((tl) => (
              <article key={tl.location.id} className="phrt-card">
                <div className="phrt-card-header">
                  <div>
                    <h3>
                      {tl.location.estateName} — {tl.location.housingBlock}
                    </h3>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.9rem' }}>
                      {tl.authority?.name || tl.location.authorityId} · {tl.location.wardName},{' '}
                      {tl.location.city}, {tl.location.state}
                    </p>
                  </div>
                  <div className="phrt-badges">
                    <DataLayerBadge layer="official" />
                    <HealthBadge
                      state={tl.health.healthState}
                      reviewWarning={tl.health.reviewWarning}
                    />
                  </div>
                </div>

                {tl.currentProject && (
                  <dl className="phrt-meta-grid">
                    <div>
                      <dt>Current Work</dt>
                      <dd>
                        {tl.currentProject.title} (v{tl.currentProject.recordVersion})
                      </dd>
                    </div>
                    <div>
                      <dt>Contractor (Public Record)</dt>
                      <dd>
                        {tl.currentProject.contractorName} ({tl.currentProject.contractorRegId})
                      </dd>
                    </div>
                    <div>
                      <dt>Approved Outlay</dt>
                      <dd>{formatInr(tl.currentProject.approvedBudgetInr)}</dd>
                    </div>
                    <div>
                      <dt>Target Window</dt>
                      <dd>
                        {tl.currentProject.plannedStartDate} to{' '}
                        {tl.currentProject.plannedCompletionDate}
                      </dd>
                    </div>
                    <div>
                      <dt>Common Areas Covered</dt>
                      <dd>{tl.location.commonAreas.join(', ')}</dd>
                    </div>
                    <div>
                      <dt>Grievance Route</dt>
                      <dd>{tl.service?.grievanceRoute || 'Refer authority helpdesk'}</dd>
                    </div>
                  </dl>
                )}

                {tl.conflicts.length > 0 && (
                  <div className="phrt-callout phrt-callout--danger" style={{ marginBlock: '0.75rem' }}>
                    <h3>
                      Derived Conflict Alert ({tl.conflicts.length}){' '}
                      <DataLayerBadge layer="derived" />
                    </h3>
                    <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                      {tl.conflicts.map((conflict) => (
                        <li key={conflict.conflictId}>
                          <strong>{conflict.field}:</strong> {conflict.summary} (
                          {conflict.evidence.map((e) => `${e.ref}: ${e.value}`).join(' vs ')})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <ol className="phrt-timeline" aria-label={`Timeline for ${tl.location.housingBlock}`}>
                  {tl.timelineEvents.map((ev) => (
                    <li key={ev.id} className="phrt-timeline-item">
                      <div className="phrt-card-header" style={{ marginBottom: '0.3rem' }}>
                        <strong>
                          {ev.effectiveDate} — {ev.kindLabel}: {ev.title}
                        </strong>
                        <div className="phrt-badges">
                          <span className="phrt-badge">v{ev.documentVersion}</span>
                          <HealthBadge
                            state={ev.health.healthState}
                            reviewWarning={ev.health.reviewWarning}
                          />
                        </div>
                      </div>
                      <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>{ev.summary}</p>
                      <p style={{ margin: '0.2rem 0 0', fontSize: '0.8rem', color: '#475569' }}>
                        Ref: <code>{ev.referenceNumber}</code> · Source:{' '}
                        <a href={ev.provenance.sourceUrl} target="_blank" rel="noreferrer">
                          {ev.provenance.sourceName}
                        </a>{' '}
                        · Published: {ev.provenance.publishedAt} · Reviewed: {ev.provenance.reviewedAt}{' '}
                        · Retrieved: {ev.provenance.retrievedAt}
                      </p>
                      {ev.health.healthState === 'unavailable' && (
                        <p style={{ margin: '0.3rem 0 0', fontSize: '0.82rem', fontWeight: 600 }}>
                          Notice: {ev.health.reasons[0]}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>

                {tl.unverifiedPublicSubmissions.length > 0 && (
                  <div className="phrt-card phrt-card--submission" style={{ marginTop: '0.9rem', marginBottom: 0 }}>
                    <div className="phrt-card-header">
                      <h4 style={{ margin: 0 }}>
                        Related Unverified Public Submissions ({tl.unverifiedPublicSubmissions.length})
                      </h4>
                      <DataLayerBadge layer="public_submission" />
                    </div>
                    <p style={{ margin: '0 0 0.4rem', fontSize: '0.82rem' }}>
                      These resident/public reports are separated from official records and are{' '}
                      <strong>not verified official findings</strong>.
                    </p>
                    <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.88rem' }}>
                      {tl.unverifiedPublicSubmissions.map((sub) => (
                        <li key={sub.id}>
                          <strong>{sub.id}</strong> ({sub.queueStatus}, {sub.commonAreaLabel}):{' '}
                          {sub.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {/* TAB 2: CROSS-SOURCE SEARCH & ACCESSIBLE TABLE */}
        {activeTab === 'search' && (
          <section
            id="phrt-panel-search"
            role="tabpanel"
            aria-labelledby="phrt-tab-search"
            className="phrt-panel"
          >
            <h2>Cross-Source Search &amp; Accessible Record Table</h2>
            <div className="phrt-filters">
              <div className="phrt-field">
                <label htmlFor="phrt-search-input">Search across records</label>
                <input
                  id="phrt-search-input"
                  className="phrt-input"
                  type="search"
                  placeholder="Block, contractor, ref no., source..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-authority">Authority</label>
                <select
                  id="phrt-filter-authority"
                  className="phrt-select"
                  value={authorityFilter}
                  onChange={(e) => setAuthorityFilter(e.target.value)}
                >
                  <option value="all">All Authorities</option>
                  {authorities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.shortName || a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-location">Housing Block</label>
                <select
                  id="phrt-filter-location"
                  className="phrt-select"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                >
                  <option value="all">All Public Blocks</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.housingBlock}
                    </option>
                  ))}
                </select>
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-entity">Entity Type</label>
                <select
                  id="phrt-filter-entity"
                  className="phrt-select"
                  value={entityTypeFilter}
                  onChange={(e) => setEntityTypeFilter(e.target.value)}
                >
                  <option value="all">All 6 Entities</option>
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-layer">Data Layer</label>
                <select
                  id="phrt-filter-layer"
                  className="phrt-select"
                  value={dataLayerFilter}
                  onChange={(e) => setDataLayerFilter(e.target.value)}
                >
                  <option value="all">All Layers</option>
                  <option value="official">Official Only</option>
                  <option value="derived">Derived Only</option>
                  <option value="public_submission">Public Submissions Only</option>
                </select>
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-health">Health State</label>
                <select
                  id="phrt-filter-health"
                  className="phrt-select"
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value)}
                >
                  <option value="all">All States</option>
                  {HEALTH_STATES.map((state) => (
                    <option key={state} value={state}>
                      {HEALTH_LABELS[state]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="phrt-field">
                <label htmlFor="phrt-filter-category">Work Category</label>
                <select
                  id="phrt-filter-category"
                  className="phrt-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {COMMON_AREA_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat] || cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="phrt-table-wrap">
              <table className="phrt-table">
                <caption>
                  Filtered public-facility records and unverified submissions ({filteredRecords.length}{' '}
                  matching)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">ID / Version</th>
                    <th scope="col">Entity</th>
                    <th scope="col">Layer</th>
                    <th scope="col">Title / Public Description</th>
                    <th scope="col">Health</th>
                    <th scope="col">Source &amp; Review Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRecords.map((rec) => {
                    const label =
                      rec.title || rec.name || rec.serviceName || rec.housingBlock || rec.summary;
                    const version =
                      rec.recordVersion || rec.documentVersion || rec.provenance?.documentVersion || '1.0.0';
                    const recHealth = healthReport.byRecordId[rec.id];
                    return (
                      <tr key={rec.id}>
                        <td>
                          <code>{rec.id}</code>
                          <br />v{version}
                        </td>
                        <td>{rec.entityType}</td>
                        <td>
                          <DataLayerBadge layer={rec.dataLayer} />
                        </td>
                        <td>{label}</td>
                        <td>
                          {rec.dataLayer === 'public_submission' ? (
                            <span className="phrt-badge phrt-badge--submission">Unverified</span>
                          ) : (
                            <HealthBadge
                              state={recHealth?.healthState || 'healthy'}
                              reviewWarning={recHealth?.reviewWarning}
                            />
                          )}
                        </td>
                        <td>
                          {rec.provenance?.sourceUrl ? (
                            <a href={rec.provenance.sourceUrl} target="_blank" rel="noreferrer">
                              {rec.provenance.sourceName}
                            </a>
                          ) : (
                            rec.provenance?.sourceName || 'Public queue'
                          )}
                          <br />
                          <span style={{ fontSize: '0.8rem', color: '#475569' }}>
                            Reviewed: {rec.provenance?.reviewedAt || 'Pending review'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredRecords.length === 0 && (
                    <tr>
                      <td colSpan={6}>No records match the current filters.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 3: VERSION DIFF & TRACEABILITY */}
        {activeTab === 'versions' && (
          <section
            id="phrt-panel-versions"
            role="tabpanel"
            aria-labelledby="phrt-tab-versions"
            className="phrt-panel"
          >
            <h2>Version Diff &amp; Material Statement Traceability</h2>

            <article className="phrt-card">
              <div className="phrt-card-header">
                <h3>Compare Record Revisions</h3>
                <DataLayerBadge layer="derived" />
              </div>
              {activeVersionSeries ? (
                <>
                  <div className="phrt-field" style={{ maxWidth: '28rem', marginBottom: '0.85rem' }}>
                    <label htmlFor="phrt-series-select">Select versioned logical series</label>
                    <select
                      id="phrt-series-select"
                      className="phrt-select"
                      value={activeVersionSeries.seriesId}
                      onChange={(e) => setSelectedSeriesId(e.target.value)}
                    >
                      {versionSeries.map((s) => (
                        <option key={s.seriesId} value={s.seriesId}>
                          {s.seriesId} ({s.versions.length} versions)
                        </option>
                      ))}
                    </select>
                  </div>

                  <p style={{ fontSize: '0.9rem' }}>
                    Comparing <code>{activeVersionSeries.previous.id}</code> (v
                    {activeVersionSeries.previous.recordVersion ||
                      activeVersionSeries.previous.documentVersion}
                    ) → <code>{activeVersionSeries.latest.id}</code> (v
                    {activeVersionSeries.latest.recordVersion ||
                      activeVersionSeries.latest.documentVersion}
                    )
                  </p>

                  <div className="phrt-table-wrap">
                    <table className="phrt-table">
                      <caption>Field-level revision differences</caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">Change</th>
                          <th scope="col">Previous Value</th>
                          <th scope="col">Latest Value</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeVersionSeries.changes.map((chg) => (
                          <tr key={chg.field}>
                            <td>
                              <code>{chg.field}</code>
                            </td>
                            <td>{chg.changeType}</td>
                            <td>{String(chg.before ?? '—')}</td>
                            <td>{String(chg.after ?? '—')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p>No multi-version record series detected.</p>
              )}
            </article>

            <article className="phrt-card">
              <div className="phrt-card-header">
                <h3>Traceability Audit ({traceability.traceableCount}/{traceability.totalOfficial} Official Records Traceable)</h3>
                <DataLayerBadge layer="derived" />
              </div>
              <p style={{ fontSize: '0.9rem' }}>
                Verifies that every official material statement cites an HTTPS <code>.gov.in</code>{' '}
                or <code>.nic.in</code> source URL, publication date, retrieval timestamp, review
                date, and document version.
              </p>
              <div className="phrt-table-wrap">
                <table className="phrt-table">
                  <caption>Official record provenance traceability status</caption>
                  <thead>
                    <tr>
                      <th scope="col">Record</th>
                      <th scope="col">Official URL</th>
                      <th scope="col">Reviewed</th>
                      <th scope="col">Retrieved</th>
                      <th scope="col">Traceable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {traceability.checks.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{c.label}</strong>
                          <br />
                          <code>{c.id}</code> (v{c.documentVersion})
                        </td>
                        <td>{c.hasOfficialUrl ? '✓ HTTPS gov/nic' : '✗ Missing/Invalid'}</td>
                        <td>{c.reviewedAt || 'Missing'}</td>
                        <td>{c.retrievedAt || 'Missing'}</td>
                        <td>
                          <span
                            className={`phrt-badge ${
                              c.traceable ? 'phrt-badge--healthy' : 'phrt-badge--missing_provenance'
                            }`}
                          >
                            {c.traceable ? 'Traceable' : 'Incomplete'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </article>
          </section>
        )}

        {/* TAB 4: INGESTION & SOURCE HEALTH */}
        {activeTab === 'health' && (
          <section
            id="phrt-panel-health"
            role="tabpanel"
            aria-labelledby="phrt-tab-health"
            className="phrt-panel"
          >
            <h2>Validated Ingestion, Deduplication &amp; Source Health</h2>

            <article className="phrt-card">
              <div className="phrt-card-header">
                <h3>Cross-Source Conflicts Detected ({healthReport.conflicts.length})</h3>
                <DataLayerBadge layer="derived" />
              </div>
              {healthReport.conflicts.length === 0 ? (
                <p>No active cross-source conflicts detected.</p>
              ) : (
                <ul>
                  {healthReport.conflicts.map((conflict) => (
                    <li key={conflict.conflictId} style={{ marginBottom: '0.5rem' }}>
                      <HealthBadge state="conflicting" /> <strong>{conflict.projectId}</strong> —{' '}
                      {conflict.summary}
                      <br />
                      <span style={{ fontSize: '0.84rem', color: '#475569' }}>
                        Field: <code>{conflict.field}</code> · Evidence:{' '}
                        {conflict.evidence.map((e) => `${e.ref} (${e.kind}): ${e.value}`).join(' | ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>

            <article className="phrt-card">
              <div className="phrt-card-header">
                <h3>Run Validated Ingestion Batch</h3>
                <span className="phrt-badge">Requires: Senior Editor / Maintainer</span>
              </div>
              <p style={{ fontSize: '0.9rem' }}>
                Validates schema v{SCHEMA_VERSION}, migrates legacy v0.9.0 payloads automatically,
                rejects private unit fields &amp; non-government official URLs, and deduplicates
                exact duplicates while preserving revision history.
              </p>
              <div className="phrt-field">
                <label htmlFor="phrt-batch-json">JSON Batch Payload</label>
                <textarea
                  id="phrt-batch-json"
                  className="phrt-textarea"
                  rows={10}
                  value={batchJson}
                  onChange={(e) => setBatchJson(e.target.value)}
                />
              </div>
              <div className="phrt-btn-row">
                <button
                  type="button"
                  className="phrt-btn phrt-btn--primary"
                  onClick={handleRunIngestion}
                  disabled={!canRunIngestion}
                >
                  Validate &amp; Ingest Batch
                </button>
                {!canRunIngestion && (
                  <span style={{ fontSize: '0.84rem', color: '#475569', alignSelf: 'center' }}>
                    Switch Role Preview to <strong>Senior Editor</strong> or{' '}
                    <strong>Registry Maintainer</strong> to execute ingestion.
                  </span>
                )}
              </div>
              {ingestionError && (
                <div className="phrt-feedback phrt-feedback--error" role="alert">
                  {ingestionError}
                </div>
              )}
              {ingestionResult && (
                <div className="phrt-feedback" role="status">
                  <strong>Batch Summary:</strong> Received {ingestionResult.summary.received} ·
                  Accepted {ingestionResult.summary.accepted} (Migrated:{' '}
                  {ingestionResult.summary.migrated}, Version Updates:{' '}
                  {ingestionResult.summary.versionUpdates}) · Duplicates Skipped:{' '}
                  {ingestionResult.summary.duplicates} · Rejected:{' '}
                  {ingestionResult.summary.rejected}
                  {ingestionResult.rejected.length > 0 && (
                    <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
                      {ingestionResult.rejected.map((rej) => (
                        <li key={`${rej.index}-${rej.id}`}>
                          <code>{rej.id || `item[${rej.index}]`}</code>: {rej.errors.join(' ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </article>
          </section>
        )}

        {/* TAB 5: PUBLIC CORRECTION QUEUE */}
        {activeTab === 'corrections' && (
          <section
            id="phrt-panel-corrections"
            role="tabpanel"
            aria-labelledby="phrt-tab-corrections"
            className="phrt-panel"
          >
            <h2>Public Correction &amp; Discrepancy Queue</h2>
            <p>
              Submit discrepancies, outdated notices, broken links, or unverified common-area
              observations. Submissions stay strictly inside <code>public_submission</code>, never
              alter official records directly, and automatically redact resident names, phone
              numbers, emails, IDs, and private flat/unit numbers.
            </p>

            <form className="phrt-card" onSubmit={handleSubmitCorrection}>
              <h3>Submit Public Correction or Common-Area Notice</h3>
              <div className="phrt-filters">
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-type">Submission Type</label>
                  <select
                    id="phrt-sub-type"
                    className="phrt-select"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                  >
                    <option value="record_correction">Record Correction</option>
                    <option value="stale_notice_flag">Stale Notice Flag</option>
                    <option value="conflict_report">Cross-Source Conflict Report</option>
                    <option value="unavailable_link_report">Unavailable Link Report</option>
                    <option value="unverified_common_area_defect">
                      Unverified Common-Area Defect (Not Official Finding)
                    </option>
                  </select>
                </div>
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-block">Public Housing Block</label>
                  <select
                    id="phrt-sub-block"
                    className="phrt-select"
                    value={subBlock}
                    onChange={(e) => setSubBlock(e.target.value)}
                  >
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.housingBlock}>
                        {loc.housingBlock}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-area">Common Area (No Private Unit Numbers)</label>
                  <input
                    id="phrt-sub-area"
                    className="phrt-input"
                    type="text"
                    placeholder="e.g. Ground Floor Notice Lobby"
                    value={subArea}
                    onChange={(e) => setSubArea(e.target.value)}
                  />
                </div>
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-target">Related Work Order (Optional)</label>
                  <select
                    id="phrt-sub-target"
                    className="phrt-select"
                    value={subTarget}
                    onChange={(e) => setSubTarget(e.target.value)}
                  >
                    <option value="">General block record</option>
                    {records
                      .filter((r) => r.entityType === 'project' && r.isCurrent !== false)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.id} — {p.title}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="phrt-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="phrt-sub-summary">Description (do not include names, phones, or unit numbers)</label>
                <textarea
                  id="phrt-sub-summary"
                  className="phrt-textarea"
                  rows={3}
                  placeholder="Describe the discrepancy or common-area notice observation..."
                  value={subSummary}
                  onChange={(e) => setSubSummary(e.target.value)}
                />
              </div>

              <div className="phrt-filters">
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-citation">Public Notice / Circular Reference</label>
                  <input
                    id="phrt-sub-citation"
                    className="phrt-input"
                    type="text"
                    placeholder="e.g. Lobby notice dated 2026-12-10"
                    value={subCitation}
                    onChange={(e) => setSubCitation(e.target.value)}
                  />
                </div>
                <div className="phrt-field">
                  <label htmlFor="phrt-sub-url">Official Portal URL (optional, .gov.in / .nic.in)</label>
                  <input
                    id="phrt-sub-url"
                    className="phrt-input"
                    type="url"
                    placeholder="https://mhada.gov.in/..."
                    value={subUrl}
                    onChange={(e) => setSubUrl(e.target.value)}
                  />
                </div>
              </div>

              <button type="submit" className="phrt-btn phrt-btn--primary">
                Queue Sanitized Submission
              </button>

              {subFeedback && (
                <div
                  className={`phrt-feedback ${subFeedback.isError ? 'phrt-feedback--error' : ''}`}
                  role={subFeedback.isError ? 'alert' : 'status'}
                >
                  {subFeedback.text}
                </div>
              )}
            </form>

            {triageFeedback && (
              <div className="phrt-feedback" role="status">
                {triageFeedback}
              </div>
            )}

            {!canViewQueue ? (
              <div className="phrt-callout phrt-callout--warn">
                <h3>Editorial Queue Restricted</h3>
                <p>
                  Role <strong>{ROLE_LABELS[activeRole]}</strong> can submit corrections but cannot
                  browse internal triage state. Switch Role Preview to <strong>Contributor</strong>,{' '}
                  <strong>Editorial Reviewer</strong>, <strong>Senior Editor</strong>, or{' '}
                  <strong>Registry Maintainer</strong> to inspect the queue.
                </p>
              </div>
            ) : (
              <div>
                {submissions.map((sub) => {
                  const allowedNext = CORRECTION_ALLOWED_TRANSITIONS[sub.queueStatus] || [];
                  return (
                    <article key={sub.id} className="phrt-card phrt-card--submission">
                      <div className="phrt-card-header">
                        <div>
                          <h3>
                            {sub.id} · {sub.housingBlock} ({sub.commonAreaLabel})
                          </h3>
                          <p style={{ margin: '0.15rem 0 0', fontSize: '0.84rem' }}>
                            Type: <code>{sub.submissionType}</code> · Status:{' '}
                            <strong>{sub.queueStatus}</strong> · Official Finding:{' '}
                            <strong>No (false)</strong>
                          </p>
                        </div>
                        <DataLayerBadge layer="public_submission" />
                      </div>
                      <p style={{ margin: '0.35rem 0' }}>{sub.summary}</p>
                      {sub.referenceCitation && (
                        <p style={{ margin: '0.2rem 0', fontSize: '0.85rem' }}>
                          Reference note: {sub.referenceCitation}
                        </p>
                      )}
                      {sub.redactionsApplied?.length > 0 && (
                        <p style={{ margin: '0.2rem 0', fontSize: '0.82rem', color: '#5b21b6' }}>
                          Privacy redactions applied:{' '}
                          {sub.redactionsApplied.map((r) => `${r.type} (${r.count})`).join(', ')}
                        </p>
                      )}
                      <div className="phrt-btn-row">
                        {allowedNext.map((nextState) => {
                          const permitted =
                            nextState === 'published_overlay'
                              ? canPublishOverlay
                              : nextState === 'verified_for_draft'
                                ? canVerify
                                : canTriage;
                          return (
                            <button
                              key={nextState}
                              type="button"
                              className="phrt-btn"
                              disabled={!permitted}
                              onClick={() => handleTransition(sub, nextState)}
                            >
                              Move → {nextState}
                            </button>
                          );
                        })}
                      </div>
                      {sub.auditTrail?.length > 0 && (
                        <ul className="phrt-audit-list">
                          {sub.auditTrail.map((entry, idx) => (
                            <li key={`${sub.id}-audit-${idx}`}>
                              {entry.at} — <strong>{entry.actorRole}</strong>: {entry.toStatus} (
                              {entry.note})
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 6: EXPORTS & GOVERNANCE */}
        {activeTab === 'exports' && (
          <section
            id="phrt-panel-exports"
            role="tabpanel"
            aria-labelledby="phrt-tab-exports"
            className="phrt-panel"
          >
            <h2>Exportable References &amp; Maintainer Governance</h2>

            <article className="phrt-card">
              <h3>Export Public Common-Area References</h3>
              <p style={{ fontSize: '0.9rem' }}>
                CSV exports neutralize formula-injection prefixes (<code>=</code>, <code>+</code>,{' '}
                <code>-</code>, <code>@</code>). JSON exports exclude unverified public submissions
                by default.
              </p>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={includeSubmissionsInExport && canExportSubmissions}
                  disabled={!canExportSubmissions}
                  onChange={(e) => setIncludeSubmissionsInExport(e.target.checked)}
                />
                Include unverified public submissions in JSON export (Senior Editor / Maintainer only)
              </label>
              <div className="phrt-btn-row">
                <button type="button" className="phrt-btn phrt-btn--primary" onClick={handleExportCsv}>
                  Download CSV References
                </button>
                <button type="button" className="phrt-btn" onClick={handleExportJson}>
                  Download JSON Bundle
                </button>
                <button type="button" className="phrt-btn" onClick={handleExportCitations}>
                  Download Markdown Citations
                </button>
              </div>
              {exportMessage && (
                <div className="phrt-feedback" role="status">
                  {exportMessage}
                </div>
              )}
            </article>

            <div className="phrt-governance-grid">
              <article className="phrt-card">
                <h3>Update Frequency</h3>
                <ul>
                  {UPDATE_GOVERNANCE.updateFrequency.map((item) => (
                    <li key={item.stream} style={{ marginBottom: '0.45rem' }}>
                      <strong>{item.stream}:</strong> {item.cadence}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="phrt-card">
                <h3>Source Limitations</h3>
                <ul>
                  {UPDATE_GOVERNANCE.sourceLimitations.map((limitation) => (
                    <li key={limitation} style={{ marginBottom: '0.45rem' }}>
                      {limitation}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="phrt-card">
                <h3>Maintenance Ownership</h3>
                <ul>
                  {UPDATE_GOVERNANCE.maintenanceOwnership.map((own) => (
                    <li key={own.role} style={{ marginBottom: '0.45rem' }}>
                      <strong>{own.role}:</strong> {own.owner} — {own.responsibility}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
