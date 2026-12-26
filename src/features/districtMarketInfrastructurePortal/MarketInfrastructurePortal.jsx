import { useMemo, useState } from 'react';
import {
  COMPLETION_STAGE_LABELS,
  COMPLETION_STAGES,
  CURRENT_SCHEMA_VERSION,
  DATA_LAYER_LABELS,
  ENTITY_TYPES,
  FUNDING_STAGE_LABELS,
  FUNDING_STAGES,
  SOURCE_HEALTH_LABELS,
  SOURCE_HEALTH_STATES,
  diffRecordVersions,
} from './schemas.js';
import {
  CATALOG_REFERENCE_DATE,
  GOVERNANCE_DOCS,
  createInitialCatalogSnapshot,
} from './catalog.js';
import {
  buildTraceabilityAudit,
  detectCrossSourceConflicts,
  ingestRecordsWithDeduplication,
} from './ingestion.js';
import {
  CORRECTION_CATEGORIES,
  ROLE_LABELS,
  ROLES,
  applyEditorialReviewTransition,
  buildSafeExportPayload,
  canPerformAction,
  exportProjectsToCsv,
  redactSensitiveText,
  sanitizeCorrectionSubmission,
} from './privacy.js';
import {
  buildProjectLifecycleTimeline,
  computePortalMetrics,
  enrichProjects,
  filterAndSearchProjects,
  formatCitation,
  formatInrCurrency,
} from './portalEngine.js';
import { clearPortalState, loadPortalState, savePortalState } from './storage.js';
import './portal.css';

const STORAGE_NS = 'default';

const TABS = [
  { id: 'projects', label: 'Overview & Projects' },
  { id: 'timeline', label: 'Lifecycle Timeline' },
  { id: 'documents', label: 'Documents & Health' },
  { id: 'ingestion', label: 'Ingestion Lab' },
  { id: 'corrections', label: 'Correction Queue' },
  { id: 'governance', label: 'Governance & Export' },
];

const SAMPLE_INGESTION_PAYLOADS = {
  validNew: [
    {
      id: 'DOC-UP-002-MILESTONE',
      logicalSeriesId: 'DOC-UP-002-MILESTONE',
      entityType: 'document',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      dataLayer: 'official',
      projectId: 'PRJ-MKT-UP-002',
      authorityId: 'AUTH-UP-MANDI',
      documentType: 'work_milestone',
      referenceNumber: 'UPMP-PRG-LKO-2026-12',
      title: 'Site Progress Note — Platform Drainage Excavation',
      summary: 'Records drainage trench excavation and concrete curing start at Sector B.',
      reportedFundingStage: 'funds_released',
      reportedCompletionStage: 'in_progress',
      reportedAmountInr: 18500000,
      provenance: {
        sourceName: 'UP Mandi Parishad Works Bulletin',
        sourceUrl: 'https://upmandiparishad.upsdc.gov.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-24T10:00:00Z',
        reviewedAt: '2026-12-24',
        documentVersion: '1.0.0',
        retrievalStatus: 'available',
        supersededBy: null,
        notes: 'Sample valid milestone record.',
      },
    },
  ],
  versionRevision: [
    {
      id: 'DOC-TN-005-MILESTONE',
      logicalSeriesId: 'DOC-TN-005-MILESTONE',
      entityType: 'document',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      dataLayer: 'official',
      projectId: 'PRJ-MKT-TN-005',
      authorityId: 'AUTH-DAFW-CENTRAL',
      documentType: 'work_milestone',
      referenceNumber: 'AMI-MIL-CBE-2026-12',
      title: 'Updated Site Progress Note — Flooring Complete',
      summary: 'Updated milestone recording canopy flooring completion; opening notice still pending.',
      reportedFundingStage: 'funds_released',
      reportedCompletionStage: 'in_progress',
      reportedAmountInr: 22000000,
      provenance: {
        sourceName: 'DA&FW State Monitoring Note',
        sourceUrl: 'https://agriwelfare.gov.in/',
        publishedAt: '2026-12-18',
        retrievedAt: '2026-12-24T09:00:00Z',
        reviewedAt: '2026-12-24',
        documentVersion: '1.1.0',
        retrievalStatus: 'available',
        supersededBy: null,
        notes: 'Revision archives v1.0.0 in history.',
      },
    },
  ],
  invalidSourceAndPii: [
    {
      id: 'DOC-BAD-999',
      entityType: 'document',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      dataLayer: 'official',
      projectId: 'PRJ-MKT-UP-002',
      authorityId: 'AUTH-UP-MANDI',
      documentType: 'completion_record',
      referenceNumber: 'BAD-01',
      title: 'Unverified Blog Claim',
      summary: 'Demonstrates validation rejecting non-.gov.in official URL, PII, and out-of-scope accreditation.',
      officialAccreditation: true,
      aadhaarNumber: '1234 5678 9012',
      provenance: {
        sourceName: 'Random Site',
        sourceUrl: 'https://example.com/claim',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T00:00:00Z',
        reviewedAt: '2026-12-20',
        documentVersion: 'bad-ver',
      },
    },
  ],
  legacyV090: [
    {
      id: 'PRJ-MKT-LEGACY-007',
      entityType: 'project',
      schemaVersion: '0.9.0',
      layer: 'official',
      title: 'Nagpur Citrus Grading Annex (Legacy Import)',
      district: 'Nagpur',
      state: 'Maharashtra',
      locationId: 'LOC-MH-NASHIK-01',
      serviceId: 'SRV-AMI-GRANT',
      authorityId: 'AUTH-MH-MSAMB',
      stage: 'sanctioned',
      sourceName: 'MSAMB Legacy Bulletin',
      sourceUrl: 'https://msamb.gov.in/',
      publishedDate: '2026-11-01',
      fetchedAt: '2026-12-01T08:00:00Z',
      checkedDate: '2026-12-01',
      docVer: '1.0.0',
    },
  ],
};

function initializeCatalog() {
  const { state, storageMode } = loadPortalState(STORAGE_NS);
  if (state && Array.isArray(state.projects) && Array.isArray(state.documents)) {
    return { catalog: state, storageMode };
  }
  return { catalog: createInitialCatalogSnapshot(), storageMode };
}

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatDiffValue(val) {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

export default function MarketInfrastructurePortal() {
  const initial = useMemo(() => initializeCatalog(), []);
  const [catalog, setCatalog] = useState(initial.catalog);
  const [storageMode, setStorageMode] = useState(initial.storageMode);
  const [activeTab, setActiveTab] = useState('projects');
  const [activeRole, setActiveRole] = useState('public_viewer');
  const [statusMessage, setStatusMessage] = useState('');

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [fundingFilter, setFundingFilter] = useState('all');
  const [completionFilter, setCompletionFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [gapOnly, setGapOnly] = useState(false);
  const [missingDocsOnly, setMissingDocsOnly] = useState(false);

  // Timeline selection
  const [selectedProjectId, setSelectedProjectId] = useState(
    initial.catalog.projects[0]?.id || ''
  );

  // Ingestion Lab
  const [ingestionText, setIngestionText] = useState(
    JSON.stringify(SAMPLE_INGESTION_PAYLOADS.validNew, null, 2)
  );
  const [autoMigrate, setAutoMigrate] = useState(true);
  const [ingestionReport, setIngestionReport] = useState(null);
  const [ingestionError, setIngestionError] = useState('');

  // Public Correction Submission Form
  const [corrTargetId, setCorrTargetId] = useState('PRJ-MKT-UP-002');
  const [corrCategory, setCorrCategory] = useState('missing_opening_notice');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrDesc, setCorrDesc] = useState('');
  const [corrError, setCorrError] = useState('');
  const [reviewNotesById, setReviewNotesById] = useState({});

  // Export state
  const [includeSubmissionsExport, setIncludeSubmissionsExport] = useState(false);
  const [exportError, setExportError] = useState('');

  const persistCatalog = (next) => {
    setCatalog(next);
    const saved = savePortalState(STORAGE_NS, next);
    setStorageMode(saved.storageMode);
  };

  // Derived data (strictly separate from official records)
  const enrichedProjects = useMemo(
    () => enrichProjects(catalog, CATALOG_REFERENCE_DATE),
    [catalog]
  );

  const authoritiesById = useMemo(
    () => new Map(catalog.authorities.map((a) => [a.id, a])),
    [catalog.authorities]
  );

  const filteredProjects = useMemo(
    () =>
      filterAndSearchProjects(enrichedProjects, searchQuery, {
        state: stateFilter,
        authorityId: authorityFilter,
        fundingStage: fundingFilter,
        completionStage: completionFilter,
        sourceHealth: healthFilter,
        gapOnly,
        missingDocsOnly,
      }),
    [
      enrichedProjects,
      searchQuery,
      stateFilter,
      authorityFilter,
      fundingFilter,
      completionFilter,
      healthFilter,
      gapOnly,
      missingDocsOnly,
    ]
  );

  const metrics = useMemo(
    () => computePortalMetrics(enrichedProjects, catalog),
    [enrichedProjects, catalog]
  );

  const conflicts = useMemo(
    () => detectCrossSourceConflicts(catalog.documents, catalog.projects),
    [catalog.documents, catalog.projects]
  );

  const traceabilityAudit = useMemo(() => buildTraceabilityAudit(catalog), [catalog]);

  const distinctStates = useMemo(
    () => Array.from(new Set(catalog.projects.map((p) => p.state))).sort(),
    [catalog.projects]
  );

  const selectedEnriched = useMemo(
    () =>
      enrichedProjects.find((r) => r.project.id === selectedProjectId)
      || enrichedProjects[0]
      || null,
    [enrichedProjects, selectedProjectId]
  );

  const selectedTimeline = useMemo(() => {
    if (!selectedEnriched) return null;
    return buildProjectLifecycleTimeline(
      selectedEnriched.project,
      catalog.documents,
      authoritiesById
    );
  }, [selectedEnriched, catalog.documents, authoritiesById]);

  const selectedProjectDiffs = useMemo(() => {
    const p = selectedEnriched?.project;
    if (!p || !Array.isArray(p.archivedHistory) || p.archivedHistory.length === 0) return null;
    const prev = p.archivedHistory[p.archivedHistory.length - 1];
    return {
      previousVersion: prev.provenance?.documentVersion || '1.0.0',
      currentVersion: p.provenance?.documentVersion || '1.0.0',
      diffs: diffRecordVersions(prev, p),
    };
  }, [selectedEnriched]);

  const redactionPreview = useMemo(() => redactSensitiveText(corrDesc), [corrDesc]);

  const canRunIngestion = canPerformAction(activeRole, 'run_ingestion_batch');
  const canViewQueue = canPerformAction(activeRole, 'view_correction_queue');
  const canTriage = canPerformAction(activeRole, 'triage_correction');
  const canVerify = canPerformAction(activeRole, 'verify_correction');
  const canArchive = canPerformAction(activeRole, 'archive_record');
  const canViewAudit = canPerformAction(activeRole, 'view_audit_trail');
  const canExportSubmissions = canPerformAction(activeRole, 'export_unverified_submissions');

  const handleResetFilters = () => {
    setSearchQuery('');
    setStateFilter('all');
    setAuthorityFilter('all');
    setFundingFilter('all');
    setCompletionFilter('all');
    setHealthFilter('all');
    setGapOnly(false);
    setMissingDocsOnly(false);
    setStatusMessage('Filters reset.');
  };

  const handleInspectProject = (projectId) => {
    setSelectedProjectId(projectId);
    setActiveTab('timeline');
  };

  const handleCopyCitation = (record) => {
    const citation = formatCitation(record);
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(citation).catch(() => {});
    }
    setStatusMessage(`Prepared reference citation for ${record.id}.`);
  };

  const handleRunIngestion = (dryRun) => {
    setIngestionError('');
    if (!canRunIngestion && !dryRun) {
      setIngestionError(
        `Role "${ROLE_LABELS[activeRole]}" cannot commit ingestion batches. Switch to Editor or Maintainer, or run a dry-run validation.`
      );
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(ingestionText);
    } catch (err) {
      setIngestionError(`Invalid JSON payload: ${err.message}`);
      return;
    }
    const result = ingestRecordsWithDeduplication(catalog, parsed, { autoMigrate, dryRun });
    setIngestionReport(result);
    if (!dryRun) {
      const nextCatalog = {
        ...result.catalog,
        auditTrail: [
          {
            id: `AUD-${Date.now()}`,
            at: new Date().toISOString(),
            role: activeRole,
            action: 'run_ingestion_batch',
            targetId: 'batch',
            detail: `Added ${result.added.length}, updated ${result.updated.length}, skipped ${result.duplicates.length} duplicate(s), rejected ${result.rejected.length}.`,
          },
          ...(catalog.auditTrail || []),
        ],
      };
      persistCatalog(nextCatalog);
      setStatusMessage(
        `Ingestion committed: ${result.added.length} added, ${result.updated.length} updated, ${result.duplicates.length} duplicate(s), ${result.rejected.length} rejected.`
      );
    } else {
      setStatusMessage('Dry-run validation complete. No records modified.');
    }
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    setCorrError('');
    const result = sanitizeCorrectionSubmission({
      targetEntityType: corrTargetId.startsWith('DOC-') ? 'document' : 'project',
      targetRecordId: corrTargetId,
      projectId: corrTargetId,
      issueCategory: corrCategory,
      evidenceUrl: corrUrl,
      description: corrDesc,
    });
    if (!result.ok) {
      setCorrError(result.errors.join(' '));
      return;
    }
    const nextCatalog = {
      ...catalog,
      correctionQueue: [result.item, ...(catalog.correctionQueue || [])],
    };
    persistCatalog(nextCatalog);
    setCorrDesc('');
    setCorrUrl('');
    setStatusMessage(
      `Correction ${result.item.id} queued under Public Submission (Unverified). Official records were not modified.`
    );
  };

  const handleTransitionCorrection = (item, nextStatus) => {
    const note = reviewNotesById[item.id] || '';
    try {
      const { item: updatedItem, auditEntry } = applyEditorialReviewTransition(
        item,
        nextStatus,
        activeRole,
        note
      );
      const nextCatalog = {
        ...catalog,
        correctionQueue: catalog.correctionQueue.map((c) =>
          c.id === item.id ? updatedItem : c
        ),
        auditTrail: [auditEntry, ...(catalog.auditTrail || [])],
      };
      persistCatalog(nextCatalog);
      setReviewNotesById((prev) => ({ ...prev, [item.id]: '' }));
      setStatusMessage(`Correction ${item.id} updated to ${nextStatus}.`);
    } catch (err) {
      setStatusMessage(`Action blocked: ${err.message}`);
    }
  };

  const handleExportJson = () => {
    setExportError('');
    try {
      const payload = buildSafeExportPayload(catalog, {
        actorRole: activeRole,
        includePublicSubmissions: includeSubmissionsExport,
        derivedSummary: metrics,
      });
      triggerDownload(
        JSON.stringify(payload, null, 2),
        'district-market-infrastructure-references.json',
        'application/json'
      );
      setStatusMessage('Exported privacy-safe JSON references.');
    } catch (err) {
      setExportError(err.message);
    }
  };

  const handleExportCsv = () => {
    const csv = exportProjectsToCsv(filteredProjects);
    triggerDownload(csv, 'district-market-infrastructure-projects.csv', 'text/csv;charset=utf-8');
    setStatusMessage(`Exported ${filteredProjects.length} project row(s) as formula-safe CSV.`);
  };

  const handleResetDemoState = () => {
    clearPortalState(STORAGE_NS);
    const fresh = createInitialCatalogSnapshot();
    setCatalog(fresh);
    setSelectedProjectId(fresh.projects[0]?.id || '');
    setIngestionReport(null);
    setStatusMessage('Local preview state reset to initial illustrative catalog.');
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const delta = event.key === 'ArrowRight' ? 1 : -1;
      const nextIndex = (index + delta + TABS.length) % TABS.length;
      setActiveTab(TABS[nextIndex].id);
    }
  };

  return (
    <main className="dmip-page" data-testid="market-infra-portal">
      <header className="dmip-hero">
        <div className="dmip-hero-top">
          <div>
            <p className="dmip-eyebrow">
              <span>Civic-Help-Setu · Schema v{CURRENT_SCHEMA_VERSION}</span>
              <span className="dmip-badge dmip-badge--official">Issue #5641</span>
              <span className="dmip-badge">Ref Date: {CATALOG_REFERENCE_DATE}</span>
            </p>
            <h1>Public District Agricultural Market Infrastructure Grant &amp; Completion Portal</h1>
            <p className="dmip-subtitle">
              Trace agricultural market infrastructure projects across grant orders, tender documents,
              work milestones, completion records, and official public opening notices. Funding stages
              and completion evidence are kept strictly distinct; missing records are marked unavailable.
            </p>
          </div>

          <div className="dmip-role-bar">
            <label htmlFor="dmip-role-select">Editorial Role Preview</label>
            <select
              id="dmip-role-select"
              className="dmip-select"
              value={activeRole}
              onChange={(e) => setActiveRole(e.target.value)}
            >
              {ROLES.map((role) => (
                <option key={role} value={role}>
                  {ROLE_LABELS[role]}
                </option>
              ))}
            </select>
            <p className="dmip-role-note">
              Client-side preview only. Production enforces server-verified identity claims.
            </p>
          </div>
        </div>
      </header>

      <section className="dmip-banner-row" aria-label="Portal safeguards">
        <div className="dmip-callout">
          <strong>Funding ≠ Completion:</strong> A grant sanction or fund release never implies
          tender award, construction completion, or public opening.
        </div>
        <div className="dmip-callout dmip-callout--warn">
          <strong>Data Layers Separated:</strong>{' '}
          <span className="dmip-badge dmip-badge--official">{DATA_LAYER_LABELS.official}</span>{' '}
          <span className="dmip-badge dmip-badge--derived">{DATA_LAYER_LABELS.derived}</span>{' '}
          <span className="dmip-badge dmip-badge--public_submission">{DATA_LAYER_LABELS.public_submission}</span>
        </div>
        <div className="dmip-callout">
          <strong>Out of Scope:</strong> No official accreditation, compliance certification,
          legal decision, or automatic government transaction. Local preview storage: {storageMode}.
        </div>
      </section>

      {statusMessage && (
        <div className="dmip-callout dmip-callout--success" role="status" aria-live="polite" style={{ marginBottom: '1rem' }}>
          {statusMessage}
        </div>
      )}

      <nav className="dmip-tabs" role="tablist" aria-label="Portal sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`dmip-tab-${tab.id}`}
            type="button"
            role="tab"
            className="dmip-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`dmip-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: Overview & Projects */}
      {activeTab === 'projects' && (
        <section id="dmip-panel-projects" role="tabpanel" aria-labelledby="dmip-tab-projects">
          <div className="dmip-kpis" aria-label="Derived portfolio metrics">
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Total Projects <span className="dmip-badge dmip-badge--derived">Derived</span></p>
              <p className="dmip-kpi-value">{metrics.totalProjects}</p>
            </div>
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Funding ≠ Completion Gaps</p>
              <p className="dmip-kpi-value">{metrics.fundingCompletionGaps}</p>
            </div>
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Conflicting Records</p>
              <p className="dmip-kpi-value">{metrics.healthCounts.conflicting}</p>
            </div>
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Stale (&gt;180d)</p>
              <p className="dmip-kpi-value">{metrics.healthCounts.stale}</p>
            </div>
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Source Unavailable</p>
              <p className="dmip-kpi-value">{metrics.healthCounts.unavailable}</p>
            </div>
            <div className="dmip-kpi">
              <p className="dmip-kpi-label">Open Corrections</p>
              <p className="dmip-kpi-value">{metrics.openCorrections}</p>
            </div>
          </div>

          <div className="dmip-panel">
            <h2>Cross-Source Search &amp; Filters</h2>
            <div className="dmip-filters">
              <div className="dmip-field">
                <label htmlFor="dmip-search">Search projects, docs, grants, authorities</label>
                <input
                  id="dmip-search"
                  type="search"
                  className="dmip-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g. Nashik, UPMP, cold storage, EPROC"
                />
              </div>
              <div className="dmip-field">
                <label htmlFor="dmip-filter-state">State</label>
                <select id="dmip-filter-state" className="dmip-select" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                  <option value="all">All states</option>
                  {distinctStates.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="dmip-field">
                <label htmlFor="dmip-filter-authority">Authority</label>
                <select id="dmip-filter-authority" className="dmip-select" value={authorityFilter} onChange={(e) => setAuthorityFilter(e.target.value)}>
                  <option value="all">All authorities</option>
                  {catalog.authorities.map((a) => (
                    <option key={a.id} value={a.id}>{a.shortName}</option>
                  ))}
                </select>
              </div>
              <div className="dmip-field">
                <label htmlFor="dmip-filter-funding">Funding Stage</label>
                <select id="dmip-filter-funding" className="dmip-select" value={fundingFilter} onChange={(e) => setFundingFilter(e.target.value)}>
                  <option value="all">All funding stages</option>
                  {FUNDING_STAGES.map((st) => (
                    <option key={st} value={st}>{FUNDING_STAGE_LABELS[st]}</option>
                  ))}
                </select>
              </div>
              <div className="dmip-field">
                <label htmlFor="dmip-filter-completion">Completion Evidence</label>
                <select id="dmip-filter-completion" className="dmip-select" value={completionFilter} onChange={(e) => setCompletionFilter(e.target.value)}>
                  <option value="all">All completion stages</option>
                  {COMPLETION_STAGES.map((st) => (
                    <option key={st} value={st}>{COMPLETION_STAGE_LABELS[st]}</option>
                  ))}
                </select>
              </div>
              <div className="dmip-field">
                <label htmlFor="dmip-filter-health">Source Health</label>
                <select id="dmip-filter-health" className="dmip-select" value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)}>
                  <option value="all">All health states</option>
                  {SOURCE_HEALTH_STATES.map((st) => (
                    <option key={st} value={st}>{SOURCE_HEALTH_LABELS[st]}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="dmip-check-row">
              <label>
                <input type="checkbox" checked={gapOnly} onChange={(e) => setGapOnly(e.target.checked)} />
                Show only projects with funding-vs-completion gap
              </label>
              <label>
                <input type="checkbox" checked={missingDocsOnly} onChange={(e) => setMissingDocsOnly(e.target.checked)} />
                Show only projects with missing/unavailable lifecycle documents
              </label>
              <button type="button" className="dmip-btn" onClick={handleResetFilters}>
                Reset filters
              </button>
            </div>

            <div className="dmip-table-wrap">
              <table className="dmip-table">
                <caption>
                  Showing {filteredProjects.length} of {enrichedProjects.length} district market infrastructure projects.
                  Funding stage and completion evidence are displayed separately and linked to official records.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Project &amp; Location</th>
                    <th scope="col">Sanctioned</th>
                    <th scope="col">Funding Stage</th>
                    <th scope="col">Completion Evidence</th>
                    <th scope="col">Lifecycle Docs</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Review &amp; Source</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProjects.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        No matching project records. Absence from this view does not mean a grant or facility does not exist — verify directly on official portals.
                      </td>
                    </tr>
                  ) : (
                    filteredProjects.map((row) => {
                      const p = row.project;
                      return (
                        <tr key={p.id}>
                          <td>
                            <strong>{p.title}</strong>
                            <div className="dmip-muted">{p.district}, {p.state} · {p.id}</div>
                            <div className="dmip-muted">Grant Ref: {p.grantReferenceCode || 'Unavailable'}</div>
                          </td>
                          <td>
                            {formatInrCurrency(p.sanctionedAmountInr)}
                            {row.gap.hasGap && (
                              <div className="dmip-muted">
                                <span className="dmip-badge dmip-badge--derived">Gap Flagged</span>
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="dmip-badge dmip-badge--official">
                              {FUNDING_STAGE_LABELS[p.fundingStage] || p.fundingStage}
                            </span>
                          </td>
                          <td>
                            <span className="dmip-badge">
                              {COMPLETION_STAGE_LABELS[p.completionStage] || p.completionStage}
                            </span>
                          </td>
                          <td>
                            {5 - row.missingDocs.length}/5 linked
                            {row.missingDocs.length > 0 && (
                              <div className="dmip-muted">
                                Unavailable: {row.missingDocs.join(', ')}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className={`dmip-badge dmip-badge--${row.health.state}`}>
                              {row.health.label}
                            </span>
                          </td>
                          <td>
                            <div>v{p.provenance?.documentVersion}</div>
                            <div className="dmip-muted">Reviewed: {p.provenance?.reviewedAt}</div>
                            <a
                              href={p.provenance?.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="dmip-link"
                            >
                              {p.provenance?.sourceName}
                            </a>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="dmip-btn dmip-btn--primary"
                              onClick={() => handleInspectProject(p.id)}
                            >
                              Inspect lifecycle
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: Lifecycle Timeline */}
      {activeTab === 'timeline' && selectedEnriched && selectedTimeline && (
        <section id="dmip-panel-timeline" role="tabpanel" aria-labelledby="dmip-tab-timeline">
          <div className="dmip-panel">
            <h2>Project Lifecycle View <span className="dmip-badge dmip-badge--official">Official + Derived</span></h2>
            <div className="dmip-field" style={{ maxWidth: 520, marginBottom: '1rem' }}>
              <label htmlFor="dmip-project-select">Select Project</label>
              <select
                id="dmip-project-select"
                className="dmip-select"
                value={selectedEnriched.project.id}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {enrichedProjects.map((row) => (
                  <option key={row.project.id} value={row.project.id}>
                    {row.project.id} — {row.project.title} ({row.health.label})
                  </option>
                ))}
              </select>
            </div>

            <div className="dmip-callout" style={{ marginBottom: '0.9rem' }}>
              <strong>{selectedEnriched.project.title}</strong> — {selectedEnriched.project.summary}
              <div className="dmip-muted" style={{ marginTop: '0.35rem' }}>
                Funding Stage: <strong>{FUNDING_STAGE_LABELS[selectedEnriched.project.fundingStage]}</strong> ·
                Completion Evidence: <strong>{COMPLETION_STAGE_LABELS[selectedEnriched.project.completionStage]}</strong> ·
                Source Health: <span className={`dmip-badge dmip-badge--${selectedEnriched.health.state}`}>{selectedEnriched.health.label}</span> ·
                Last Reviewed: {selectedEnriched.project.provenance?.reviewedAt}
              </div>
              <div className="dmip-muted" style={{ marginTop: '0.25rem' }}>
                Derived Gap Assessment: {selectedEnriched.gap.summary}
              </div>
            </div>

            {selectedEnriched.conflicts.length > 0 && (
              <div className="dmip-callout dmip-callout--danger" role="alert" style={{ marginBottom: '1rem' }}>
                <strong>Conflicting Official Records Detected (not auto-resolved):</strong>
                <ul className="dmip-list">
                  {selectedEnriched.conflicts.map((c, idx) => (
                    <li key={`${c.conflictType}-${idx}`}>
                      {c.summary} (Docs: {c.documentIds.join(', ')})
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <h3>5-Stage Connected Lifecycle Slots</h3>
            <div className="dmip-pipeline">
              {selectedTimeline.slots.map((slot) => (
                <article
                  key={slot.stageKey}
                  className={`dmip-slot dmip-slot--${slot.availability}`}
                >
                  <strong>{slot.label}</strong>
                  <span className={`dmip-badge ${slot.availability === 'available' ? 'dmip-badge--healthy' : 'dmip-badge--unavailable'}`}>
                    {slot.availability === 'available'
                      ? 'Official Record Linked'
                      : slot.availability === 'source_unreachable'
                        ? 'Source Unreachable'
                        : 'Unavailable'}
                  </span>
                  <div className="dmip-muted">{slot.note}</div>
                  {slot.document && (
                    <a
                      href={slot.document.provenance?.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="dmip-link"
                    >
                      {slot.document.provenance?.sourceName}
                    </a>
                  )}
                </article>
              ))}
            </div>

            <h3>Chronological Official Record Timeline</h3>
            {selectedTimeline.events.length === 0 ? (
              <p className="dmip-muted">
                No official lifecycle documents are currently linked for this project. All five slots above are marked unavailable.
              </p>
            ) : (
              <ol className="dmip-timeline">
                {selectedTimeline.events.map((ev) => (
                  <li
                    key={ev.id}
                    className={`dmip-timeline-item ${ev.retrievalStatus === 'unavailable' ? 'dmip-timeline-item--unavailable' : ''}`}
                  >
                    <div className="dmip-timeline-head">
                      <div>
                        <span className="dmip-badge dmip-badge--official">{ev.typeLabel}</span>{' '}
                        <strong>{ev.title}</strong>
                      </div>
                      <span className="dmip-badge">v{ev.documentVersion}</span>
                    </div>
                    <p style={{ margin: '0.25rem 0 0.45rem', fontSize: '0.88rem' }}>{ev.summary}</p>
                    <div className="dmip-muted">
                      Ref: {ev.referenceNumber} · Authority: {ev.authorityName} · Published: {ev.publishedAt} · Retrieved: {ev.retrievedAt} · Reviewed: {ev.reviewedAt}
                      {ev.retrievalStatus !== 'available' && (
                        <> · <span className="dmip-badge dmip-badge--unavailable">Link {ev.retrievalStatus}</span></>
                      )}
                    </div>
                    <div className="dmip-btn-row" style={{ marginTop: '0.45rem' }}>
                      <a href={ev.sourceUrl} target="_blank" rel="noopener noreferrer" className="dmip-link">
                        Open official source ({ev.sourceName})
                      </a>
                      <button
                        type="button"
                        className="dmip-btn"
                        onClick={() =>
                          handleCopyCitation(
                            catalog.documents.find((d) => d.id === ev.id)
                          )
                        }
                      >
                        Copy citation
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            )}

            <h3>Version Diff Viewer (Historical Revisions) <span className="dmip-badge dmip-badge--derived">Derived</span></h3>
            {!selectedProjectDiffs ? (
              <p className="dmip-muted">
                No superseded revision archived for this project yet. Select <strong>PRJ-MKT-MH-001</strong> to inspect a live v1.0.0 → v2.0.0 comparison, or ingest a revision in the Ingestion Lab.
              </p>
            ) : (
              <div className="dmip-table-wrap">
                <table className="dmip-table">
                  <caption>
                    Field-level comparison from archived v{selectedProjectDiffs.previousVersion} to current v{selectedProjectDiffs.currentVersion}.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Field</th>
                      <th scope="col">Previous (v{selectedProjectDiffs.previousVersion})</th>
                      <th scope="col">Current (v{selectedProjectDiffs.currentVersion})</th>
                      <th scope="col">Change</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedProjectDiffs.diffs.map((d) => (
                      <tr key={d.field}>
                        <td><code>{d.field}</code></td>
                        <td className="dmip-diff-removed">{formatDiffValue(d.before)}</td>
                        <td className="dmip-diff-added">{formatDiffValue(d.after)}</td>
                        <td><span className="dmip-badge">{d.changeType}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 3: Documents & Health */}
      {activeTab === 'documents' && (
        <section id="dmip-panel-documents" role="tabpanel" aria-labelledby="dmip-tab-documents">
          <div className="dmip-panel">
            <h2>Cross-Source Conflicts <span className="dmip-badge dmip-badge--derived">Derived</span></h2>
            {conflicts.length === 0 ? (
              <p className="dmip-muted">No active cross-source conflicts detected.</p>
            ) : (
              conflicts.map((c, idx) => (
                <div key={`${c.projectId}-${idx}`} className="dmip-callout dmip-callout--danger" role="alert" style={{ marginBottom: '0.6rem' }}>
                  <strong>{c.projectTitle} ({c.projectId}):</strong> {c.summary}
                  <div className="dmip-muted">Linked records: {c.documentIds.join(', ')}</div>
                </div>
              ))
            )}
          </div>

          <div className="dmip-panel">
            <h2>Traceability Audit <span className="dmip-badge dmip-badge--derived">Derived</span></h2>
            <p className="dmip-muted">
              {traceabilityAudit.fullyTraceableCount}/{traceabilityAudit.totalProjects} projects have verified HTTPS .gov.in/.nic.in source URLs and review dates.
            </p>
            <div className="dmip-table-wrap">
              <table className="dmip-table">
                <caption>Every material claim must trace to an official source URL and review date.</caption>
                <thead>
                  <tr>
                    <th scope="col">Project</th>
                    <th scope="col">Official Source &amp; Review Date</th>
                    <th scope="col">Slots Linked</th>
                    <th scope="col">Missing / Unreachable</th>
                    <th scope="col">Conflict</th>
                  </tr>
                </thead>
                <tbody>
                  {traceabilityAudit.projectAudits.map((a) => (
                    <tr key={a.projectId}>
                      <td><strong>{a.projectId}</strong><div className="dmip-muted">{a.title}</div></td>
                      <td>
                        <span className={`dmip-badge ${a.traceableToOfficialSource ? 'dmip-badge--healthy' : 'dmip-badge--missing_provenance'}`}>
                          {a.traceableToOfficialSource ? 'Traceable' : 'Missing Provenance'}
                        </span>
                        <div className="dmip-muted">Reviewed: {a.reviewedAt || 'Missing'}</div>
                      </td>
                      <td>{a.linkedSlots}/{a.totalSlots}</td>
                      <td>{a.missingOrUnreachableSlots.length > 0 ? a.missingOrUnreachableSlots.join(', ') : 'None'}</td>
                      <td>{a.hasActiveConflict ? <span className="dmip-badge dmip-badge--conflicting">Yes</span> : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dmip-panel">
            <h2>Official Document Register <span className="dmip-badge dmip-badge--official">Official</span></h2>
            <div className="dmip-table-wrap">
              <table className="dmip-table">
                <caption>All linked official lifecycle documents with version, dates, and retrieval status.</caption>
                <thead>
                  <tr>
                    <th scope="col">Document ID &amp; Ref</th>
                    <th scope="col">Project</th>
                    <th scope="col">Type</th>
                    <th scope="col">Version &amp; Status</th>
                    <th scope="col">Dates (Pub / Ret / Rev)</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {catalog.documents.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <strong>{d.title}</strong>
                        <div className="dmip-muted">{d.id} · {d.referenceNumber}</div>
                      </td>
                      <td>{d.projectId}</td>
                      <td><span className="dmip-badge">{d.documentType}</span></td>
                      <td>
                        v{d.provenance?.documentVersion}
                        <div className="dmip-muted">
                          <span className={`dmip-badge ${d.provenance?.retrievalStatus === 'available' ? 'dmip-badge--healthy' : 'dmip-badge--unavailable'}`}>
                            {d.provenance?.retrievalStatus}
                          </span>
                        </div>
                      </td>
                      <td className="dmip-muted">
                        Pub: {d.provenance?.publishedAt}<br />
                        Ret: {d.provenance?.retrievedAt}<br />
                        Rev: {d.provenance?.reviewedAt}
                      </td>
                      <td>
                        <a href={d.provenance?.sourceUrl} target="_blank" rel="noopener noreferrer" className="dmip-link">
                          {d.provenance?.sourceName}
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* TAB 4: Ingestion Lab */}
      {activeTab === 'ingestion' && (
        <section id="dmip-panel-ingestion" role="tabpanel" aria-labelledby="dmip-tab-ingestion">
          <div className="dmip-panel">
            <h2>Validated Ingestion Pipeline &amp; Deduplication Lab</h2>
            <p className="dmip-muted">
              Validates all 6 versioned entity schemas, checks HTTPS .gov.in/.nic.in provenance for official records,
              deduplicates exact repeats, archives superseded revisions in <code>archivedHistory</code>, and rejects PII or out-of-scope certification keys.
            </p>

            {!canRunIngestion && (
              <div className="dmip-callout dmip-callout--warn" style={{ marginBottom: '0.85rem' }}>
                <strong>Role Boundary:</strong> Current role ({ROLE_LABELS[activeRole]}) may run dry-run validation only.
                Switch the role preview to <strong>Editor</strong> or <strong>Maintainer</strong> to commit records.
              </div>
            )}

            <div className="dmip-btn-row" style={{ marginBottom: '0.7rem' }}>
              <span className="dmip-muted">Load sample payload:</span>
              <button type="button" className="dmip-btn" onClick={() => setIngestionText(JSON.stringify(SAMPLE_INGESTION_PAYLOADS.validNew, null, 2))}>
                Valid new milestone
              </button>
              <button type="button" className="dmip-btn" onClick={() => setIngestionText(JSON.stringify(SAMPLE_INGESTION_PAYLOADS.versionRevision, null, 2))}>
                Version revision (archives old)
              </button>
              <button type="button" className="dmip-btn" onClick={() => setIngestionText(JSON.stringify(SAMPLE_INGESTION_PAYLOADS.legacyV090, null, 2))}>
                Legacy v0.9.0 record
              </button>
              <button type="button" className="dmip-btn" onClick={() => setIngestionText(JSON.stringify(SAMPLE_INGESTION_PAYLOADS.invalidSourceAndPii, null, 2))}>
                Invalid URL &amp; PII
              </button>
            </div>

            <div className="dmip-field">
              <label htmlFor="dmip-ingestion-json">Incoming Records JSON Array</label>
              <textarea
                id="dmip-ingestion-json"
                className="dmip-textarea"
                value={ingestionText}
                onChange={(e) => setIngestionText(e.target.value)}
              />
            </div>

            <div className="dmip-check-row" style={{ marginTop: '0.6rem' }}>
              <label>
                <input type="checkbox" checked={autoMigrate} onChange={(e) => setAutoMigrate(e.target.checked)} />
                Auto-migrate legacy schemaVersion 0.9.0 → 1.0.0
              </label>
            </div>

            <div className="dmip-btn-row">
              <button type="button" className="dmip-btn" onClick={() => handleRunIngestion(true)}>
                Dry-run validate
              </button>
              <button
                type="button"
                className="dmip-btn dmip-btn--primary"
                onClick={() => handleRunIngestion(false)}
                disabled={!canRunIngestion}
              >
                Commit ingestion batch
              </button>
            </div>

            {ingestionError && (
              <div className="dmip-callout dmip-callout--danger" role="alert" style={{ marginTop: '0.85rem' }}>
                {ingestionError}
              </div>
            )}

            {ingestionReport && (
              <div className="dmip-callout" role="status" style={{ marginTop: '0.9rem' }}>
                <strong>
                  {ingestionReport.dryRun ? 'Dry-Run Validation Result' : 'Committed Ingestion Result'}:
                </strong>{' '}
                Added: {ingestionReport.added.length} · Updated (archived previous): {ingestionReport.updated.length} ·
                Duplicates skipped: {ingestionReport.duplicates.length} · Rejected: {ingestionReport.rejected.length}
                {ingestionReport.rejected.length > 0 && (
                  <ul className="dmip-list">
                    {ingestionReport.rejected.map((rej) => (
                      <li key={`rej-${rej.index}`}>
                        Record #{rej.index} ({rej.id || 'no-id'}): {rej.errors.join(' | ')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* TAB 5: Correction Queue */}
      {activeTab === 'corrections' && (
        <section id="dmip-panel-corrections" role="tabpanel" aria-labelledby="dmip-tab-corrections">
          <div className="dmip-split">
            <div className="dmip-panel">
              <h2>Submit Public Correction <span className="dmip-badge dmip-badge--public_submission">Unverified Layer</span></h2>
              <p className="dmip-muted">
                Submissions are queued for role-based editorial review and NEVER overwrite official records automatically.
                Do not include personal names, phone numbers, emails, Aadhaar, PAN, or bank details.
              </p>

              <form onSubmit={handleSubmitCorrection}>
                <div className="dmip-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="dmip-corr-target">Target Project or Document ID</label>
                  <input
                    id="dmip-corr-target"
                    type="text"
                    className="dmip-input"
                    value={corrTargetId}
                    onChange={(e) => setCorrTargetId(e.target.value)}
                  />
                </div>
                <div className="dmip-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="dmip-corr-cat">Issue Category</label>
                  <select
                    id="dmip-corr-cat"
                    className="dmip-select"
                    value={corrCategory}
                    onChange={(e) => setCorrCategory(e.target.value)}
                  >
                    {CORRECTION_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c.replaceAll('_', ' ')}</option>
                    ))}
                  </select>
                </div>
                <div className="dmip-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="dmip-corr-url">Optional Public Source URL (HTTPS)</label>
                  <input
                    id="dmip-corr-url"
                    type="url"
                    className="dmip-input"
                    value={corrUrl}
                    onChange={(e) => setCorrUrl(e.target.value)}
                    placeholder="https://agmarknet.gov.in/..."
                  />
                </div>
                <div className="dmip-field" style={{ marginBottom: '0.65rem' }}>
                  <label htmlFor="dmip-corr-desc">Factual Description</label>
                  <textarea
                    id="dmip-corr-desc"
                    className="dmip-textarea"
                    style={{ minHeight: 110, fontFamily: 'inherit' }}
                    value={corrDesc}
                    onChange={(e) => setCorrDesc(e.target.value)}
                    placeholder="Describe the stale date, broken link, conflicting notice, or missing opening notice..."
                  />
                </div>

                {redactionPreview.changed && (
                  <div className="dmip-callout dmip-callout--warn" style={{ marginBottom: '0.65rem' }}>
                    <strong>Privacy Redaction Preview:</strong> {redactionPreview.redacted}
                  </div>
                )}

                {corrError && (
                  <div className="dmip-callout dmip-callout--danger" role="alert" style={{ marginBottom: '0.65rem' }}>
                    {corrError}
                  </div>
                )}

                <button type="submit" className="dmip-btn dmip-btn--primary">
                  Queue correction request
                </button>
              </form>
            </div>

            <div className="dmip-panel">
              <h2>Editorial Review Queue <span className="dmip-badge dmip-badge--public_submission">Public Submissions</span></h2>
              {!canViewQueue ? (
                <div className="dmip-callout dmip-callout--warn">
                  <strong>Access Boundary:</strong> Role <strong>{ROLE_LABELS[activeRole]}</strong> cannot inspect the full editorial review queue.
                  Switch to <strong>Contributor</strong>, <strong>Reviewer</strong>, <strong>Editor</strong>, or <strong>Maintainer</strong> to preview queue access.
                </div>
              ) : (
                catalog.correctionQueue.map((item) => (
                  <article key={item.id} className="dmip-queue-card">
                    <div className="dmip-timeline-head">
                      <strong>{item.id} · Target: {item.targetRecordId}</strong>
                      <span className="dmip-badge">{item.status}</span>
                    </div>
                    <p style={{ margin: '0.25rem 0', fontSize: '0.86rem' }}>{item.description}</p>
                    <div className="dmip-muted">
                      Layer: {DATA_LAYER_LABELS[item.dataLayer]} · Category: {item.issueCategory} · Official finding: No
                      {item.redactionApplied && ' · PII redacted'}
                    </div>
                    {(canTriage || canVerify || canArchive) && (
                      <div style={{ marginTop: '0.55rem' }}>
                        <label htmlFor={`dmip-note-${item.id}`} className="dmip-muted">Review note</label>
                        <input
                          id={`dmip-note-${item.id}`}
                          type="text"
                          className="dmip-input"
                          style={{ margin: '0.25rem 0 0.45rem' }}
                          value={reviewNotesById[item.id] || ''}
                          onChange={(e) =>
                            setReviewNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Add rationale citing official record..."
                        />
                        <div className="dmip-btn-row">
                          {canTriage && (
                            <>
                              <button type="button" className="dmip-btn" onClick={() => handleTransitionCorrection(item, 'under_review')}>
                                Under review
                              </button>
                              <button type="button" className="dmip-btn" onClick={() => handleTransitionCorrection(item, 'needs_evidence')}>
                                Needs evidence
                              </button>
                              <button type="button" className="dmip-btn dmip-btn--danger" onClick={() => handleTransitionCorrection(item, 'rejected')}>
                                Reject
                              </button>
                            </>
                          )}
                          {canVerify && (
                            <button type="button" className="dmip-btn dmip-btn--primary" onClick={() => handleTransitionCorrection(item, 'verified_for_draft')}>
                              Verify for draft
                            </button>
                          )}
                          {canArchive && (
                            <button type="button" className="dmip-btn" onClick={() => handleTransitionCorrection(item, 'archived')}>
                              Archive
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                ))
              )}

              {canViewAudit && (
                <>
                  <h3>Editorial Audit Trail</h3>
                  <ul className="dmip-audit-list">
                    {(catalog.auditTrail || []).map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.action}</strong> ({ROLE_LABELS[entry.role] || entry.role}) · {entry.targetId} — {entry.detail}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 6: Governance & Export */}
      {activeTab === 'governance' && (
        <section id="dmip-panel-governance" role="tabpanel" aria-labelledby="dmip-tab-governance">
          <div className="dmip-panel">
            <h2>Exportable References &amp; Privacy Safeguards</h2>
            <p className="dmip-muted">
              JSON exports keep <code>official</code>, <code>derived</code>, and optional <code>publicSubmissions</code> strictly separated and recursively strip forbidden PII/out-of-scope keys. CSV exports neutralize spreadsheet formula prefixes.
            </p>
            <div className="dmip-check-row">
              <label>
                <input
                  type="checkbox"
                  checked={includeSubmissionsExport}
                  onChange={(e) => setIncludeSubmissionsExport(e.target.checked)}
                />
                Include unverified public submissions in JSON export (Editor/Maintainer only)
              </label>
            </div>
            {includeSubmissionsExport && !canExportSubmissions && (
              <div className="dmip-callout dmip-callout--warn" style={{ marginBottom: '0.65rem' }}>
                Current role ({ROLE_LABELS[activeRole]}) cannot export unverified public submissions.
              </div>
            )}
            {exportError && (
              <div className="dmip-callout dmip-callout--danger" role="alert" style={{ marginBottom: '0.65rem' }}>
                {exportError}
              </div>
            )}
            <div className="dmip-btn-row">
              <button type="button" className="dmip-btn dmip-btn--primary" onClick={handleExportJson}>
                Export JSON references
              </button>
              <button type="button" className="dmip-btn" onClick={handleExportCsv}>
                Export filtered CSV
              </button>
              <button type="button" className="dmip-btn dmip-btn--danger" onClick={handleResetDemoState}>
                Reset local preview data
              </button>
            </div>
          </div>

          <div className="dmip-panel">
            <h2>Update Frequency &amp; Source Health Cadence</h2>
            <div className="dmip-table-wrap">
              <table className="dmip-table">
                <caption>Scheduled update frequencies and staleness review thresholds.</caption>
                <thead>
                  <tr>
                    <th scope="col">Data Stream</th>
                    <th scope="col">Cadence</th>
                    <th scope="col">Operational Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {GOVERNANCE_DOCS.updateFrequency.map((item) => (
                    <tr key={item.stream}>
                      <td><strong>{item.stream}</strong></td>
                      <td>{item.cadence}</td>
                      <td>{item.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Source Limitations</h3>
            <ul className="dmip-list">
              {GOVERNANCE_DOCS.sourceLimitations.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>

            <h3>Maintenance Ownership</h3>
            <ul className="dmip-list">
              <li><strong>Maintainers:</strong> {GOVERNANCE_DOCS.ownership.maintainers}</li>
              <li><strong>Editorial Review Role:</strong> {GOVERNANCE_DOCS.ownership.editorialRole}</li>
              <li><strong>Schema Steward:</strong> {GOVERNANCE_DOCS.ownership.schemaSteward}</li>
              <li><strong>Escalation Channel:</strong> {GOVERNANCE_DOCS.ownership.escalationChannel}</li>
              <li><strong>Backup Audit Cadence:</strong> {GOVERNANCE_DOCS.ownership.backupAuditCadence}</li>
            </ul>

            <h3>Versioned Schema Entities (v{CURRENT_SCHEMA_VERSION})</h3>
            <p className="dmip-muted">
              Supported entities: {ENTITY_TYPES.map((t) => `${t} `)} — all storing <code>schemaVersion</code>, <code>dataLayer</code>, and structured <code>provenance</code> (<code>sourceName</code>, <code>sourceUrl</code>, <code>publishedAt</code>, <code>retrievedAt</code>, <code>reviewedAt</code>, <code>documentVersion</code>).
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
