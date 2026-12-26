import { useEffect, useMemo, useState } from 'react';
import {
  INITIAL_AUTHORITIES,
  INITIAL_COMMUNITY_ITEMS,
  INITIAL_DOCUMENTS,
  INITIAL_LOCATIONS,
  INITIAL_PROGRAMMES,
  INITIAL_REPORTING_PERIODS,
  REFERENCE_DATE,
} from './catalog.js';
import { CURRENT_SCHEMA_VERSION, DATA_LAYERS, RESERVATION_CATEGORIES, diffRecordVersions } from './schemas.js';
import { ingestBatch } from './ingestion.js';
import {
  EDITORIAL_TRANSITIONS,
  RETENTION_POLICY,
  ROLES,
  applyEditorialTransition,
  buildSafeCsvExport,
  buildSafeJsonExport,
  buildSanitizedCorrectionItem,
  canPerform,
} from './privacy.js';
import { loadTimelineState, saveTimelineState } from './storage.js';
import {
  buildEntityMaps,
  buildProgrammeTimelines,
  computeSummaryMetrics,
  filterTimelines,
  getFilterFacets,
} from './timelineEngine.js';
import './timeline.css';

const TABS = [
  { id: 'timelines', label: 'Notice Timelines' },
  { id: 'comparison', label: 'Comparison Table & Export' },
  { id: 'health', label: 'Source Health & Retention' },
  { id: 'editorial', label: 'Editorial Review & Corrections' },
  { id: 'ingestion', label: 'Ingestion Validator Preview' },
];

const DATA_LAYER_LABELS = {
  [DATA_LAYERS.OFFICIAL]: 'Official Published',
  [DATA_LAYERS.DERIVED]: 'Derived Analysis',
  [DATA_LAYERS.COMMUNITY_SUBMITTED]: 'Community-Submitted (Unverified)',
};

const HEALTH_LABELS = {
  healthy: 'Healthy',
  review_due_soon: 'Review Due Soon',
  stale: 'Stale',
  unavailable: 'Unavailable',
  conflicting: 'Conflicting',
  missing_provenance: 'Missing Provenance',
};

function safeExternalUrl(url) {
  return typeof url === 'string' && url.startsWith('https://') ? url : null;
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function formatChecksum(value, status) {
  if (!value) return `Unavailable (${status || 'unavailable'})`;
  return `${value.slice(0, 16)}…${value.slice(-8)} (${status || 'verified'})`;
}

export default function DistrictCollegeFacultyVacancyTimeline() {
  const initialPersisted = useMemo(() => loadTimelineState('workspace').state, []);

  const [activeTab, setActiveTab] = useState('timelines');
  const [role, setRole] = useState('public_viewer');
  const [programmes, setProgrammes] = useState(
    () => initialPersisted?.programmes || [...INITIAL_PROGRAMMES]
  );
  const [documents, setDocuments] = useState(
    () => initialPersisted?.documents || [...INITIAL_DOCUMENTS]
  );
  const [communityItems, setCommunityItems] = useState(
    () => initialPersisted?.communityItems || [...INITIAL_COMMUNITY_ITEMS]
  );
  const [auditLog, setAuditLog] = useState(
    () => initialPersisted?.auditLog || []
  );

  // Filters
  const [filters, setFilters] = useState({
    query: '',
    state: '',
    district: '',
    postCategory: '',
    authorityId: '',
    cycleStatus: '',
    healthStatus: '',
    onlyConflicts: false,
  });

  // Expandable cards
  const [expandedIds, setExpandedIds] = useState(() => new Set(['prog-mh-pune-physics', 'prog-rj-jaipur-econ']));
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);

  // Correction form state
  const [corrProgrammeId, setCorrProgrammeId] = useState('prog-up-lucknow-chem');
  const [corrIssueType, setCorrIssueType] = useState('missing_corrigendum');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);
  const [reviewerNoteDrafts, setReviewerNoteDrafts] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState(null);

  // Ingestion validator preview state
  const [ingestionPayload, setIngestionPayload] = useState(() =>
    JSON.stringify(
      [
        {
          id: 'doc-mys-corr-sample',
          entityType: 'document',
          logicalSeriesId: 'doc-series-mys-ext',
          schemaVersion: CURRENT_SCHEMA_VERSION,
          dataLayer: DATA_LAYERS.OFFICIAL,
          programmeId: 'prog-ka-mysuru-cs',
          locationId: 'loc-ka-mysuru-gfgc',
          reportingPeriodId: 'rp-2026-ka-mysuru',
          issuerAuthorityId: 'auth-ka-dce',
          stageType: 'corrigendum',
          documentNumber: 'DCE/KA/CORR-CS-2026-13',
          title: 'Corrigendum clarifying CS qualification equivalence',
          summary: 'Official addendum confirming updated syllabus reference.',
          reportedVacancies: 9,
          reportedCloseDate: '2027-01-10',
          supersedesDocumentId: 'doc-mys-ext',
          provenance: {
            sourceName: 'Department of Collegiate Education, Karnataka',
            sourceUrl: 'https://dce.karnataka.gov.in/notifications/2026-cs-corr-13',
            publishedAt: '2026-12-23',
            retrievedAt: '2026-12-25T10:00:00Z',
            reviewedAt: '2026-12-25',
            documentVersion: '1.2.0',
            retrievalStatus: 'current',
            supersededBy: null,
            checksumSha256: '9999888877776666555544443333222211110000aaaabbbbccccddddeeeeffff',
            checksumStatus: 'verified',
          },
        },
      ],
      null,
      2
    )
  );
  const [ingestionResult, setIngestionResult] = useState(null);

  useEffect(() => {
    saveTimelineState('workspace', {
      programmes,
      documents,
      communityItems,
      auditLog,
    });
  }, [programmes, documents, communityItems, auditLog]);

  const maps = useMemo(
    () =>
      buildEntityMaps({
        authorities: INITIAL_AUTHORITIES,
        locations: INITIAL_LOCATIONS,
        reportingPeriods: INITIAL_REPORTING_PERIODS,
        documents,
      }),
    [documents]
  );

  const { timelines, contradictions } = useMemo(
    () =>
      buildProgrammeTimelines({
        authorities: INITIAL_AUTHORITIES,
        locations: INITIAL_LOCATIONS,
        reportingPeriods: INITIAL_REPORTING_PERIODS,
        programmes,
        documents,
        communityItems,
        referenceDate: REFERENCE_DATE,
      }),
    [programmes, documents, communityItems]
  );

  const facets = useMemo(() => getFilterFacets(timelines), [timelines]);

  const filteredTimelines = useMemo(
    () => filterTimelines(timelines, filters, maps.authorityMap, maps.locationMap),
    [timelines, filters, maps.authorityMap, maps.locationMap]
  );

  const metrics = useMemo(
    () => computeSummaryMetrics(timelines, contradictions, communityItems),
    [timelines, contradictions, communityItems]
  );

  function toggleExpanded(id) {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function resetFilters() {
    setFilters({
      query: '',
      state: '',
      district: '',
      postCategory: '',
      authorityId: '',
      cycleStatus: '',
      healthStatus: '',
      onlyConflicts: false,
    });
  }

  function handleTabKeyDown(event, index) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (index + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].id);
  }

  function handleExportJson() {
    const json = buildSafeJsonExport({
      role,
      includeCommunity: includeCommunityExport,
      timelines: filteredTimelines.map((t) => ({
        programmeId: t.programmeId,
        dataLayer: t.dataLayer,
        collegeName: t.collegeName,
        institutionCode: t.institutionCode,
        district: t.district,
        state: t.state,
        postCategory: t.postCategory,
        department: t.department,
        vacantPostsReported: t.vacantPostsReported,
        sanctionedPosts: t.sanctionedPosts,
        aggregateSelectedCount: t.aggregateSelectedCount,
        reservationBreakdown: t.reservationBreakdown,
        applicationOpenAt: t.applicationOpenAt,
        originalCloseAt: t.originalCloseAt,
        extendedCloseAt: t.extendedCloseAt,
        applicationCloseAt: t.applicationCloseAt,
        cycleStatus: t.cycleStatus,
        healthStatus: t.healthStatus,
        issuerName: t.issuerName,
        issuerUrl: t.issuerUrl,
        lastVerifiedDate: t.lastVerifiedDate,
        latestChecksumSha256: t.latestChecksumSha256,
        archivedVersionCount: t.archivedVersionCount,
        stages: t.stages.map((s) => ({
          id: s.id,
          documentNumber: s.documentNumber,
          stageType: s.stageType,
          title: s.title,
          issuerName: s.issuerName,
          provenance: s.provenance,
          healthStatus: s.health.status,
        })),
      })),
      contradictions,
      communityItems,
      exportedAt: `${REFERENCE_DATE}T00:00:00Z`,
    });
    triggerDownload('district-faculty-vacancy-timelines.json', json, 'application/json');
  }

  function handleExportCsv() {
    const csv = buildSafeCsvExport(filteredTimelines);
    triggerDownload('district-faculty-vacancy-timelines.csv', csv, 'text/csv;charset=utf-8');
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!corrSummary.trim()) {
      setCorrFeedback({ ok: false, message: 'Please describe the correction, missing corrigendum, or disclosure issue.' });
      return;
    }
    const item = buildSanitizedCorrectionItem(
      {
        programmeId: corrProgrammeId,
        issueType: corrIssueType,
        summary: corrSummary,
        officialReferenceUrl: corrUrl,
      },
      `${REFERENCE_DATE}T12:00:00Z`
    );
    setCommunityItems((prev) => [item, ...prev]);
    setCorrSummary('');
    setCorrUrl('');
    setCorrFeedback({
      ok: true,
      message: item.sensitiveDisclosureFlag
        ? `Queued as Community-Submitted (Unverified). Personal data automatically redacted (${item.redactionsApplied.join(', ')}).`
        : 'Queued as Community-Submitted (Unverified) for editorial review. Official records remain unchanged.',
    });
  }

  function handleEditorialAction(item, nextStatus) {
    const note = reviewerNoteDrafts[item.id] || '';
    const outcome = applyEditorialTransition({
      role,
      item,
      nextStatus,
      reviewerNote: note,
      auditLog,
      nowIso: `${REFERENCE_DATE}T12:15:00Z`,
    });
    if (!outcome.ok) {
      setReviewFeedback({ ok: false, message: outcome.error });
      return;
    }
    setCommunityItems((prev) => prev.map((it) => (it.id === item.id ? outcome.item : it)));
    setAuditLog(outcome.auditLog);
    setReviewFeedback({
      ok: true,
      message: `Updated ${item.id} from "${item.status}" to "${nextStatus}". Audit log recorded without personal data.`,
    });
  }

  function handleRunIngestion() {
    if (!canPerform(role, 'run_ingestion_batch')) {
      setIngestionResult({
        error: `Role "${role}" cannot execute ingestion batches. Switch role preview to "editor" or "maintainer".`,
      });
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(ingestionPayload);
    } catch {
      setIngestionResult({ error: 'Payload is not valid JSON.' });
      return;
    }
    const incomingList = Array.isArray(parsed) ? parsed : [parsed];
    const batchDocs = incomingList.filter((x) => !x?.entityType || x.entityType === 'document');
    const batchProgs = incomingList.filter((x) => x?.entityType === 'programme');

    const docRun = ingestBatch(documents, batchDocs, {
      authorityMap: maps.authorityMap,
      locationMap: maps.locationMap,
    });
    const progRun = ingestBatch(programmes, batchProgs, {
      authorityMap: maps.authorityMap,
      locationMap: maps.locationMap,
    });

    if (docRun.report.inserted.length > 0 || docRun.report.updated.length > 0) {
      setDocuments(docRun.records);
    }
    if (progRun.report.inserted.length > 0 || progRun.report.updated.length > 0) {
      setProgrammes(progRun.records);
    }

    setIngestionResult({
      report: {
        inserted: [...docRun.report.inserted, ...progRun.report.inserted],
        updated: [...docRun.report.updated, ...progRun.report.updated],
        duplicates: [...docRun.report.duplicates, ...progRun.report.duplicates],
        rejected: [...docRun.report.rejected, ...progRun.report.rejected],
        warnings: [...docRun.report.warnings, ...progRun.report.warnings],
      },
    });
  }

  function loadIngestionSample(kind) {
    if (kind === 'pii') {
      setIngestionPayload(
        JSON.stringify(
          [
            {
              id: 'doc-blocked-pii',
              entityType: 'document',
              schemaVersion: CURRENT_SCHEMA_VERSION,
              dataLayer: DATA_LAYERS.OFFICIAL,
              programmeId: 'prog-ka-mysuru-cs',
              locationId: 'loc-ka-mysuru-gfgc',
              issuerAuthorityId: 'auth-ka-dce',
              stageType: 'selection_update',
              documentNumber: 'DCE/KA/SEL-BLOCK',
              title: 'Sample rejected payload with personal candidate data',
              candidateName: 'Example Candidate',
              rollNumber: 'ROLL-999111',
              provenance: {
                sourceName: 'Department of Collegiate Education, Karnataka',
                sourceUrl: 'https://dce.karnataka.gov.in/notifications/2026-sel-block',
                publishedAt: '2026-12-23',
                retrievedAt: '2026-12-25T10:00:00Z',
                reviewedAt: '2026-12-25',
                documentVersion: '1.0.0',
                retrievalStatus: 'current',
                checksumStatus: 'unavailable',
              },
            },
          ],
          null,
          2
        )
      );
      return;
    }

    if (kind === 'jurisdiction') {
      setIngestionPayload(
        JSON.stringify(
          [
            {
              id: 'doc-blocked-jurisdiction',
              entityType: 'document',
              schemaVersion: CURRENT_SCHEMA_VERSION,
              dataLayer: DATA_LAYERS.OFFICIAL,
              programmeId: 'prog-mh-pune-physics',
              locationId: 'loc-mh-pune-gsc',
              issuerAuthorityId: 'auth-rj-rpsc',
              stageType: 'corrigendum',
              documentNumber: 'RPSC/WRONG-STATE-01',
              title: 'Cross-state issuer mismatch example',
              provenance: {
                sourceName: 'Rajasthan Public Service Commission',
                sourceUrl: 'https://rpsc.rajasthan.gov.in/advertisements/wrong-state',
                publishedAt: '2026-12-23',
                retrievedAt: '2026-12-25T10:00:00Z',
                reviewedAt: '2026-12-25',
                documentVersion: '1.0.0',
                retrievalStatus: 'current',
                checksumStatus: 'unavailable',
              },
            },
          ],
          null,
          2
        )
      );
      return;
    }

    setIngestionPayload(JSON.stringify([documents[0]], null, 2));
  }

  return (
    <main className="dfvt-page" aria-labelledby="dfvt-heading">
      <header className="dfvt-hero">
        <div className="dfvt-hero-top">
          <div>
            <p className="dfvt-eyebrow">NSOC26 · Public Higher Education Records · Issue #5628</p>
            <h1 id="dfvt-heading">
              Public District Government College Faculty Vacancy &amp; Recruitment Notice Timeline
            </h1>
            <p className="dfvt-subtitle">
              Track public recruitment notices, reservation rosters, official corrigenda, application
              window extensions, and aggregate selection updates across districts — with issuer
              provenance, retrieval timestamps, SHA-256 checksums, and preserved notice history.
            </p>
          </div>

          <div className="dfvt-role-box">
            <label htmlFor="dfvt-role-select">Permission preview role</label>
            <select
              id="dfvt-role-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <p className="dfvt-role-note">
              Client-side preview boundary only. Production enforces auth server-side.
            </p>
          </div>
        </div>

        <div className="dfvt-disclaimer" role="note">
          <strong>Out-of-scope notice:</strong> This timeline is informational only. It provides{' '}
          <strong>no official certification, no legal entitlement decision, no personal candidate data, and no automatic government transaction.</strong>{' '}
          Always confirm final dates and official PDFs directly on the issuing authority portal.
          Local edits persist only in this browser.
        </div>

        <div className="dfvt-legend" aria-label="Information layer legend">
          <span>Data layers:</span>
          <span className="dfvt-badge dfvt-badge-official">
            {DATA_LAYER_LABELS[DATA_LAYERS.OFFICIAL]}
          </span>
          <span className="dfvt-badge dfvt-badge-derived">
            {DATA_LAYER_LABELS[DATA_LAYERS.DERIVED]}
          </span>
          <span className="dfvt-badge dfvt-badge-community_submitted">
            {DATA_LAYER_LABELS[DATA_LAYERS.COMMUNITY_SUBMITTED]}
          </span>
          <span>Reference date: {REFERENCE_DATE} · Schema v{CURRENT_SCHEMA_VERSION}</span>
        </div>
      </header>

      <section className="dfvt-kpi-grid" aria-label="Derived timeline summary metrics">
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Tracked Drives (Derived)</p>
          <p className="dfvt-kpi-value">{metrics.totalProgrammes}</p>
        </div>
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Reported Vacant Posts</p>
          <p className="dfvt-kpi-value">{metrics.totalReportedVacancies}</p>
        </div>
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Linked Notice Stages</p>
          <p className="dfvt-kpi-value">{metrics.totalStages}</p>
        </div>
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Active Conflicts</p>
          <p className="dfvt-kpi-value">{metrics.conflictCount}</p>
        </div>
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Verified Checksums</p>
          <p className="dfvt-kpi-value">{metrics.verifiedChecksums}/{metrics.totalProgrammes}</p>
        </div>
        <div className="dfvt-kpi">
          <p className="dfvt-kpi-label">Archived Prior Versions</p>
          <p className="dfvt-kpi-value">{metrics.archivedCount}</p>
        </div>
      </section>

      <div className="dfvt-tabs" role="tablist" aria-label="Faculty vacancy timeline views">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`dfvt-tab-${tab.id}`}
            type="button"
            role="tab"
            className="dfvt-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`dfvt-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Filters shared across Timelines and Comparison */}
      {(activeTab === 'timelines' || activeTab === 'comparison') && (
        <section className="dfvt-panel dfvt-filters-panel" aria-label="Search and filter recruitment notices">
          <div className="dfvt-filters">
            <div className="dfvt-field">
              <label htmlFor="dfvt-search">Search notice, college, or code</label>
              <input
                id="dfvt-search"
                type="search"
                placeholder="e.g. Physics, MPSC, Jaipur..."
                value={filters.query}
                onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              />
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-state">State</label>
              <select
                id="dfvt-state"
                value={filters.state}
                onChange={(e) => setFilters((f) => ({ ...f, state: e.target.value }))}
              >
                <option value="">All states</option>
                {facets.states.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-district">District</label>
              <select
                id="dfvt-district"
                value={filters.district}
                onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value }))}
              >
                <option value="">All districts</option>
                {facets.districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-category">Post category</label>
              <select
                id="dfvt-category"
                value={filters.postCategory}
                onChange={(e) => setFilters((f) => ({ ...f, postCategory: e.target.value }))}
              >
                <option value="">All post categories</option>
                {facets.postCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-authority">Issuing authority</label>
              <select
                id="dfvt-authority"
                value={filters.authorityId}
                onChange={(e) => setFilters((f) => ({ ...f, authorityId: e.target.value }))}
              >
                <option value="">All authorities</option>
                {facets.authorities.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-cycle">Cycle status</label>
              <select
                id="dfvt-cycle"
                value={filters.cycleStatus}
                onChange={(e) => setFilters((f) => ({ ...f, cycleStatus: e.target.value }))}
              >
                <option value="">All cycle statuses</option>
                {facets.cycleStatuses.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-field">
              <label htmlFor="dfvt-health">Source health</label>
              <select
                id="dfvt-health"
                value={filters.healthStatus}
                onChange={(e) => setFilters((f) => ({ ...f, healthStatus: e.target.value }))}
              >
                <option value="">All health statuses</option>
                {facets.healthStatuses.map((h) => (
                  <option key={h} value={h}>{HEALTH_LABELS[h] || h}</option>
                ))}
              </select>
            </div>

            <div className="dfvt-checkbox-row">
              <input
                id="dfvt-only-conflicts"
                type="checkbox"
                checked={filters.onlyConflicts}
                onChange={(e) => setFilters((f) => ({ ...f, onlyConflicts: e.target.checked }))}
              />
              <label htmlFor="dfvt-only-conflicts">Conflicts only</label>
            </div>

            <div>
              <button type="button" className="dfvt-btn" onClick={resetFilters}>
                Reset filters
              </button>
            </div>
          </div>
          <p className="dfvt-meta" style={{ marginTop: '0.65rem' }} aria-live="polite">
            Showing {filteredTimelines.length} of {timelines.length} tracked recruitment drives.
          </p>
        </section>
      )}

      {/* TAB 1: Notice Timelines */}
      {activeTab === 'timelines' && (
        <section
          id="dfvt-panel-timelines"
          role="tabpanel"
          aria-labelledby="dfvt-tab-timelines"
        >
          {filteredTimelines.length === 0 ? (
            <div className="dfvt-panel">
              <p>No recruitment notice timelines match your current filters.</p>
            </div>
          ) : (
            filteredTimelines.map((tl) => {
              const isOpen = expandedIds.has(tl.programmeId);
              const safeIssuerUrl = safeExternalUrl(tl.issuerUrl);
              return (
                <article key={tl.programmeId} className="dfvt-card">
                  <div className="dfvt-card-header">
                    <div>
                      <h2 className="dfvt-card-title">{tl.title}</h2>
                      <p className="dfvt-meta">
                        {tl.collegeName} ({tl.institutionCode}) · {tl.district}, {tl.state} ·{' '}
                        {tl.postCategory} · {tl.cadre}
                      </p>
                    </div>
                    <div className="dfvt-badges">
                      <span className={`dfvt-badge dfvt-badge-${tl.dataLayer}`}>
                        {DATA_LAYER_LABELS[tl.dataLayer]}
                      </span>
                      <span className={`dfvt-badge dfvt-health-${tl.healthStatus}`}>
                        {HEALTH_LABELS[tl.healthStatus] || tl.healthStatus}
                      </span>
                      <span className="dfvt-badge dfvt-badge-derived">
                        Cycle: {tl.cycleStatus}
                      </span>
                    </div>
                  </div>

                  <div className="dfvt-summary-grid">
                    <div>
                      <strong>Application Window</strong>
                      <span>
                        {tl.applicationOpenAt || 'Unavailable'} → {tl.applicationCloseAt || 'Unavailable'}
                        {tl.extendedCloseAt && tl.originalCloseAt && tl.extendedCloseAt !== tl.originalCloseAt
                          ? ` (extended from ${tl.originalCloseAt})`
                          : ''}
                      </span>
                    </div>
                    <div>
                      <strong>Reported Vacancies</strong>
                      <span>
                        {tl.vacantPostsReported ?? 'Unavailable'} vacant / {tl.sanctionedPosts ?? '—'} sanctioned
                      </span>
                    </div>
                    <div>
                      <strong>Selection Update (Aggregate)</strong>
                      <span>
                        {tl.aggregateSelectedCount !== null
                          ? `${tl.aggregateSelectedCount} posts recommended (no candidate PII)`
                          : 'Not yet published'}
                      </span>
                    </div>
                    <div>
                      <strong>Issuer &amp; Last Verified</strong>
                      <span>
                        {safeIssuerUrl ? (
                          <a href={safeIssuerUrl} target="_blank" rel="noopener noreferrer">
                            {tl.issuerShortName}
                          </a>
                        ) : (
                          tl.issuerShortName
                        )}{' '}
                        · {tl.lastVerifiedDate || 'Unverified'}
                      </span>
                    </div>
                  </div>

                  {tl.hasConflict && (
                    <div className="dfvt-conflict-box" role="alert">
                      <strong>Derived conflict flag — side-by-side notices (not auto-resolved):</strong>{' '}
                      {tl.conflicts.map((c) => (
                        <div key={c.id} style={{ marginTop: '0.35rem' }}>
                          <div>{c.summary}</div>
                          <div className="dfvt-conflict-grid">
                            {c.values.map((v, i) => (
                              <div key={`${c.id}-${i}`} className="dfvt-conflict-cell">
                                <strong>{v.documentNumber}</strong> ({v.label}): {v.value}
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {tl.healthStatus !== 'healthy' && !tl.hasConflict && (
                    <div className="dfvt-feedback" role="status">
                      <strong>Health note ({HEALTH_LABELS[tl.healthStatus]}):</strong>{' '}
                      {tl.healthReasons[0]}
                    </div>
                  )}

                  <div className="dfvt-actions-row" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                    <button
                      type="button"
                      className="dfvt-btn dfvt-btn-primary"
                      aria-expanded={isOpen}
                      onClick={() => toggleExpanded(tl.programmeId)}
                    >
                      {isOpen
                        ? `Hide timeline (${tl.stageCount} stages)`
                        : `View notice timeline (${tl.stageCount} stages)`}
                    </button>
                    <span className="dfvt-meta">
                      Version v{tl.latestDocumentVersion} · Archived prior versions: {tl.archivedVersionCount}
                    </span>
                  </div>

                  {isOpen && (
                    <div style={{ marginTop: '1rem' }}>
                      {tl.reservationBreakdown && (
                        <div className="dfvt-roster-table-wrap" style={{ marginBottom: '0.9rem' }}>
                          <table className="dfvt-table">
                            <caption>
                              Published aggregate reservation roster (sum: {tl.reservationRosterTotal} posts)
                            </caption>
                            <thead>
                              <tr>
                                {RESERVATION_CATEGORIES.map((cat) => (
                                  <th key={cat} scope="col">{cat}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                {RESERVATION_CATEGORIES.map((cat) => (
                                  <td key={cat}>{tl.reservationBreakdown[cat] ?? 0}</td>
                                ))}
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}

                      <h3 style={{ fontSize: '0.95rem', margin: '0.5rem 0' }}>
                        Chronological Public Notice Stages
                      </h3>
                      <ol className="dfvt-timeline-list">
                        {tl.stages.map((stage) => {
                          const stageUrl = safeExternalUrl(stage.provenance?.sourceUrl);
                          const isArchived = stage.provenance?.retrievalStatus === 'archived';
                          return (
                            <li
                              key={stage.id}
                              className={`dfvt-stage ${isArchived ? 'dfvt-stage-archived' : ''}`}
                            >
                              <div className="dfvt-stage-head">
                                <div>
                                  <strong>{stage.stageLabel}:</strong> {stage.title}
                                </div>
                                <div className="dfvt-badges">
                                  <span className="dfvt-badge dfvt-badge-official">
                                    {isArchived ? 'Archived Official' : 'Official'}
                                  </span>
                                  <span className={`dfvt-badge dfvt-health-${stage.health.status}`}>
                                    {HEALTH_LABELS[stage.health.status]}
                                  </span>
                                </div>
                              </div>
                              <p className="dfvt-meta">{stage.summary}</p>
                              <div className="dfvt-stage-meta">
                                <span>Ref: <strong>{stage.documentNumber}</strong></span>
                                <span>
                                  Issuer:{' '}
                                  {stageUrl ? (
                                    <a href={stageUrl} target="_blank" rel="noopener noreferrer">
                                      {stage.issuerName}
                                    </a>
                                  ) : (
                                    stage.issuerName
                                  )}
                                </span>
                                <span>Published: {stage.provenance?.publishedAt || 'Unavailable'}</span>
                                <span>Retrieved: {stage.provenance?.retrievedAt || 'Unavailable'}</span>
                                <span>Last verified: {stage.provenance?.reviewedAt || 'Missing'}</span>
                                <span>v{stage.provenance?.documentVersion || '1.0.0'}</span>
                                {stage.supersedesDocumentId && (
                                  <span>Supersedes: <code>{stage.supersedesDocumentId}</code></span>
                                )}
                                {stage.provenance?.supersededBy && (
                                  <span>Superseded by: <code>{stage.provenance.supersededBy}</code></span>
                                )}
                              </div>
                              <div className="dfvt-stage-meta">
                                <span>
                                  SHA-256:{' '}
                                  <span className="dfvt-mono">
                                    {formatChecksum(
                                      stage.provenance?.checksumSha256,
                                      stage.provenance?.checksumStatus
                                    )}
                                  </span>
                                </span>
                              </div>
                            </li>
                          );
                        })}
                      </ol>

                      {tl.archivedHistory.length > 0 && (
                        <div className="dfvt-history-box">
                          <strong>Preserved Historical Programme Snapshots ({tl.archivedHistory.length}):</strong>
                          {tl.archivedHistory.map((arch, i) => {
                            const diffs = diffRecordVersions(arch, tl.rawProgramme);
                            return (
                              <div key={`${tl.programmeId}-arch-${i}`} style={{ marginTop: '0.45rem' }}>
                                <div>
                                  Prior version <strong>v{arch.provenance?.documentVersion}</strong>{' '}
                                  (published {arch.provenance?.publishedAt}, superseded by{' '}
                                  <code>{arch.provenance?.supersededBy || 'current'}</code>)
                                </div>
                                {diffs.length > 0 && (
                                  <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.2rem' }}>
                                    {diffs.slice(0, 5).map((d) => (
                                      <li key={d.field}>
                                        <code>{d.field}</code>: {JSON.stringify(d.before)} →{' '}
                                        {JSON.stringify(d.after)}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {tl.communityItems.length > 0 && (
                        <div style={{ marginTop: '0.85rem' }}>
                          <span className="dfvt-badge dfvt-badge-community_submitted">
                            {DATA_LAYER_LABELS[DATA_LAYERS.COMMUNITY_SUBMITTED]}
                          </span>
                          {tl.communityItems.map((ci) => (
                            <div key={ci.id} className="dfvt-feedback" style={{ marginTop: '0.4rem' }}>
                              <strong>{ci.issueType}</strong> ({ci.status}): {ci.summary}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 2: Comparison Table & Accessible Exports */}
      {activeTab === 'comparison' && (
        <section
          id="dfvt-panel-comparison"
          role="tabpanel"
          aria-labelledby="dfvt-tab-comparison"
          className="dfvt-panel"
        >
          <div className="dfvt-actions-row">
            <button type="button" className="dfvt-btn dfvt-btn-primary" onClick={handleExportJson}>
              Export JSON (provenance + checksums)
            </button>
            <button type="button" className="dfvt-btn" onClick={handleExportCsv}>
              Export CSV (formula-safe)
            </button>
            <button
              type="button"
              className="dfvt-btn"
              onClick={() => typeof window !== 'undefined' && window.print && window.print()}
            >
              Print accessible summary
            </button>
            {canPerform(role, 'export_with_community') && (
              <label className="dfvt-checkbox-row" style={{ paddingBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={includeCommunityExport}
                  onChange={(e) => setIncludeCommunityExport(e.target.checked)}
                />
                Include unverified community tips in JSON
              </label>
            )}
          </div>

          <div className="dfvt-table-wrap">
            <table className="dfvt-table">
              <caption>
                Comparison table of district government college faculty vacancy notices (aggregate counts only; personal candidate data excluded).
              </caption>
              <thead>
                <tr>
                  <th scope="col">College &amp; Code</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Post &amp; Dept</th>
                  <th scope="col">Vacant / Roster Sum</th>
                  <th scope="col">Application Window</th>
                  <th scope="col">Cycle</th>
                  <th scope="col">Health</th>
                  <th scope="col">Issuer</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Checksum</th>
                </tr>
              </thead>
              <tbody>
                {filteredTimelines.map((tl) => {
                  const url = safeExternalUrl(tl.issuerUrl);
                  return (
                    <tr key={tl.programmeId}>
                      <td>
                        <strong>{tl.collegeName}</strong>
                        <div className="dfvt-meta">{tl.institutionCode}</div>
                      </td>
                      <td>{tl.district}, {tl.state}</td>
                      <td>{tl.postCategory} ({tl.department})</td>
                      <td>
                        {tl.vacantPostsReported ?? 'Unavailable'} / {tl.reservationRosterTotal}
                        {tl.hasConflict && (
                          <div>
                            <span className="dfvt-badge dfvt-health-conflicting">Conflict</span>
                          </div>
                        )}
                      </td>
                      <td>
                        {tl.applicationOpenAt || '—'} → {tl.applicationCloseAt || '—'}
                        {tl.extendedCloseAt && <div className="dfvt-meta">Extended</div>}
                      </td>
                      <td>{tl.cycleStatus}</td>
                      <td>
                        <span className={`dfvt-badge dfvt-health-${tl.healthStatus}`}>
                          {HEALTH_LABELS[tl.healthStatus]}
                        </span>
                      </td>
                      <td>
                        {url ? (
                          <a href={url} target="_blank" rel="noopener noreferrer">
                            {tl.issuerShortName}
                          </a>
                        ) : (
                          tl.issuerShortName
                        )}
                      </td>
                      <td>{tl.lastVerifiedDate || 'Missing'}</td>
                      <td className="dfvt-mono">
                        {tl.latestChecksumSha256 ? `${tl.latestChecksumSha256.slice(0, 12)}…` : 'unavailable'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 3: Source Health, Provenance & Retention */}
      {activeTab === 'health' && (
        <section
          id="dfvt-panel-health"
          role="tabpanel"
          aria-labelledby="dfvt-tab-health"
        >
          <div className="dfvt-panel">
            <h2 style={{ marginTop: 0 }}>Source-Health Monitoring (Derived Layer)</h2>
            <p className="dfvt-meta" style={{ marginBottom: '0.85rem' }}>
              Priority order: Missing Provenance → Conflicting → Unavailable → Stale (&gt;120 days) →
              Review Due Soon (91–120 days) → Healthy.
            </p>
            <div className="dfvt-table-wrap">
              <table className="dfvt-table">
                <thead>
                  <tr>
                    <th scope="col">Drive</th>
                    <th scope="col">Health Status</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Checksum</th>
                    <th scope="col">Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {timelines.map((tl) => (
                    <tr key={tl.programmeId}>
                      <td>{tl.title}</td>
                      <td>
                        <span className={`dfvt-badge dfvt-health-${tl.healthStatus}`}>
                          {HEALTH_LABELS[tl.healthStatus]}
                        </span>
                      </td>
                      <td>{tl.lastVerifiedDate || 'Missing'}</td>
                      <td>{tl.latestChecksumStatus}</td>
                      <td>{tl.healthReasons.join(' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dfvt-panel">
            <h2 style={{ marginTop: 0 }}>Privacy, Security &amp; Retention Policy</h2>
            <dl style={{ margin: 0, display: 'grid', gap: '0.65rem', fontSize: '0.88rem' }}>
              <div>
                <dt><strong>Official archived notices</strong></dt>
                <dd style={{ margin: '0.2rem 0 0', color: 'var(--dfvt-muted)' }}>
                  {RETENTION_POLICY.officialArchivedNotices}
                </dd>
              </div>
              <div>
                <dt><strong>Derived health snapshots</strong></dt>
                <dd style={{ margin: '0.2rem 0 0', color: 'var(--dfvt-muted)' }}>
                  {RETENTION_POLICY.derivedHealthSnapshots}
                </dd>
              </div>
              <div>
                <dt><strong>Community correction submissions</strong></dt>
                <dd style={{ margin: '0.2rem 0 0', color: 'var(--dfvt-muted)' }}>
                  {RETENTION_POLICY.communityCorrectionSubmissions}
                </dd>
              </div>
              <div>
                <dt><strong>Editorial audit logs</strong></dt>
                <dd style={{ margin: '0.2rem 0 0', color: 'var(--dfvt-muted)' }}>
                  {RETENTION_POLICY.editorialAuditLogs}
                </dd>
              </div>
              <div>
                <dt><strong>Personal candidate data</strong></dt>
                <dd style={{ margin: '0.2rem 0 0', color: 'var(--dfvt-muted)' }}>
                  {RETENTION_POLICY.candidatePersonalData}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      )}

      {/* TAB 4: Editorial Review & Correction Workflow */}
      {activeTab === 'editorial' && (
        <section
          id="dfvt-panel-editorial"
          role="tabpanel"
          aria-labelledby="dfvt-tab-editorial"
          className="dfvt-two-col"
        >
          <div className="dfvt-panel">
            <h2 style={{ marginTop: 0 }}>Submit Correction or Flag Sensitive Disclosure</h2>
            <p className="dfvt-meta" style={{ marginBottom: '0.85rem' }}>
              Submissions are labeled <strong>Community-Submitted (Unverified)</strong>. Emails,
              phone numbers, Aadhaar, PAN, IFSC, roll numbers, and labeled candidate names are
              automatically redacted on intake.
            </p>
            <form onSubmit={handleSubmitCorrection}>
              <div className="dfvt-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="dfvt-corr-prog">Affected recruitment drive</label>
                <select
                  id="dfvt-corr-prog"
                  value={corrProgrammeId}
                  onChange={(e) => setCorrProgrammeId(e.target.value)}
                >
                  {timelines.map((t) => (
                    <option key={t.programmeId} value={t.programmeId}>
                      {t.collegeName} — {t.postCategory} ({t.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="dfvt-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="dfvt-corr-type">Issue type</label>
                <select
                  id="dfvt-corr-type"
                  value={corrIssueType}
                  onChange={(e) => setCorrIssueType(e.target.value)}
                >
                  <option value="missing_corrigendum">Missing official corrigendum</option>
                  <option value="stale_deadline">Stale application deadline</option>
                  <option value="conflicting_count">Conflicting vacancy count</option>
                  <option value="broken_link">Broken / unavailable official PDF</option>
                  <option value="jurisdiction_error">Jurisdiction mismatch</option>
                  <option value="sensitive_disclosure">Sensitive candidate data disclosure</option>
                </select>
              </div>

              <div className="dfvt-field" style={{ marginBottom: '0.7rem' }}>
                <label htmlFor="dfvt-corr-url">Official HTTPS notice URL (optional)</label>
                <input
                  id="dfvt-corr-url"
                  type="url"
                  placeholder="https://example.gov.in/notice.pdf"
                  value={corrUrl}
                  onChange={(e) => setCorrUrl(e.target.value)}
                />
              </div>

              <div className="dfvt-field" style={{ marginBottom: '0.75rem' }}>
                <label htmlFor="dfvt-corr-summary">Summary (do NOT include candidate names or IDs)</label>
                <textarea
                  id="dfvt-corr-summary"
                  value={corrSummary}
                  onChange={(e) => setCorrSummary(e.target.value)}
                  placeholder="Describe the discrepancy and cite the official notice number..."
                />
              </div>

              <button type="submit" className="dfvt-btn dfvt-btn-primary">
                Queue sanitized correction
              </button>

              {corrFeedback && (
                <div
                  className={`dfvt-feedback ${corrFeedback.ok ? 'dfvt-feedback-ok' : 'dfvt-feedback-err'}`}
                  role="status"
                >
                  {corrFeedback.message}
                </div>
              )}
            </form>
          </div>

          <div className="dfvt-panel">
            <h2 style={{ marginTop: 0 }}>
              Editorial Queue ({communityItems.length}) &amp; Contradictions ({contradictions.length})
            </h2>
            {reviewFeedback && (
              <div
                className={`dfvt-feedback ${reviewFeedback.ok ? 'dfvt-feedback-ok' : 'dfvt-feedback-err'}`}
                role="status"
              >
                {reviewFeedback.message}
              </div>
            )}

            {contradictions.map((c) => (
              <div key={c.id} className="dfvt-conflict-box" style={{ marginTop: '0.75rem' }}>
                <span className="dfvt-badge dfvt-badge-derived">Derived Contradiction</span>{' '}
                <strong>{c.programmeTitle}</strong>
                <div style={{ marginTop: '0.3rem' }}>{c.summary}</div>
              </div>
            ))}

            {communityItems.map((item) => {
              const allowed = EDITORIAL_TRANSITIONS[item.status] || [];
              const canTriage = canPerform(role, 'triage_editorial_item');
              return (
                <div key={item.id} className="dfvt-card" style={{ marginTop: '0.75rem' }}>
                  <div className="dfvt-badges" style={{ marginBottom: '0.4rem' }}>
                    <span className="dfvt-badge dfvt-badge-community_submitted">
                      Community-Submitted
                    </span>
                    <span className="dfvt-badge dfvt-badge-derived">
                      Status: {item.status}
                    </span>
                    {item.sensitiveDisclosureFlag && (
                      <span className="dfvt-badge dfvt-health-conflicting">
                        Sensitive Redacted
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '0.25rem 0', fontSize: '0.88rem' }}>{item.summary}</p>
                  <p className="dfvt-meta">
                    ID: {item.id} · Programme: {item.programmeId || 'unspecified'} · {item.submittedAt}
                  </p>
                  {item.reviewerNote && (
                    <p className="dfvt-meta"><strong>Reviewer note:</strong> {item.reviewerNote}</p>
                  )}

                  {allowed.length > 0 && (
                    <div style={{ marginTop: '0.55rem' }}>
                      <div className="dfvt-field" style={{ marginBottom: '0.4rem' }}>
                        <label htmlFor={`note-${item.id}`}>Reviewer note</label>
                        <input
                          id={`note-${item.id}`}
                          type="text"
                          value={reviewerNoteDrafts[item.id] || ''}
                          disabled={!canTriage}
                          onChange={(e) =>
                            setReviewerNoteDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          placeholder={canTriage ? 'Add non-PII verification note...' : 'Switch role to reviewer/editor to triage'}
                        />
                      </div>
                      <div className="dfvt-actions-row" style={{ marginBottom: 0 }}>
                        {allowed.slice(0, 3).map((next) => (
                          <button
                            key={next}
                            type="button"
                            className="dfvt-btn"
                            disabled={!canTriage}
                            onClick={() => handleEditorialAction(item, next)}
                          >
                            Mark {next.replace(/_/g, ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {canPerform(role, 'view_audit_log') && auditLog.length > 0 && (
              <div className="dfvt-history-box">
                <strong>Editorial Audit Log (No personal data)</strong>
                <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem' }}>
                  {auditLog.map((entry) => (
                    <li key={entry.id}>
                      <code>{entry.at}</code> · <strong>{entry.role}</strong> · {entry.itemId}:{' '}
                      {entry.fromStatus} → {entry.toStatus}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 5: Ingestion Validator Preview */}
      {activeTab === 'ingestion' && (
        <section
          id="dfvt-panel-ingestion"
          role="tabpanel"
          aria-labelledby="dfvt-tab-ingestion"
          className="dfvt-panel"
        >
          <h2 style={{ marginTop: 0 }}>Ingestion Validation, Deduplication &amp; Version History Preview</h2>
          <p className="dfvt-meta" style={{ marginBottom: '0.75rem' }}>
            Requires role <strong>editor</strong> or <strong>maintainer</strong>. Validates official
            HTTPS domains, ISO dates, SHA-256 checksums, jurisdiction authority alignment, blocks
            personal candidate data, detects exact duplicates, and archives prior versions.
          </p>

          <div className="dfvt-actions-row">
            <button type="button" className="dfvt-btn" onClick={() => loadIngestionSample('duplicate')}>
              Load duplicate sample
            </button>
            <button type="button" className="dfvt-btn" onClick={() => loadIngestionSample('pii')}>
              Load blocked PII sample
            </button>
            <button type="button" className="dfvt-btn" onClick={() => loadIngestionSample('jurisdiction')}>
              Load jurisdiction mismatch sample
            </button>
          </div>

          <div className="dfvt-field" style={{ marginBottom: '0.75rem' }}>
            <label htmlFor="dfvt-ingestion-json">Notice JSON payload</label>
            <textarea
              id="dfvt-ingestion-json"
              className="dfvt-mono"
              style={{ minHeight: '210px' }}
              value={ingestionPayload}
              onChange={(e) => setIngestionPayload(e.target.value)}
            />
          </div>

          <button type="button" className="dfvt-btn dfvt-btn-primary" onClick={handleRunIngestion}>
            Validate &amp; ingest batch
          </button>

          {ingestionResult?.error && (
            <div className="dfvt-feedback dfvt-feedback-err" role="alert">
              {ingestionResult.error}
            </div>
          )}

          {ingestionResult?.report && (
            <div className="dfvt-feedback" role="status">
              <div><strong>Inserted:</strong> {ingestionResult.report.inserted.length}</div>
              <div><strong>Updated (prior archived):</strong> {ingestionResult.report.updated.length}</div>
              <div><strong>Duplicates skipped:</strong> {ingestionResult.report.duplicates.length}</div>
              <div><strong>Rejected:</strong> {ingestionResult.report.rejected.length}</div>
              {ingestionResult.report.rejected.map((rej) => (
                <div key={rej.id} style={{ color: '#7f1d1d', marginTop: '0.35rem' }}>
                  <strong>Rejected ({rej.id}):</strong> {rej.errors.join(' | ')}
                </div>
              ))}
              {ingestionResult.report.duplicates.map((dup) => (
                <div key={dup.dedupeKey} style={{ marginTop: '0.35rem' }}>
                  <strong>Duplicate skipped ({dup.id}):</strong> {dup.reason}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
