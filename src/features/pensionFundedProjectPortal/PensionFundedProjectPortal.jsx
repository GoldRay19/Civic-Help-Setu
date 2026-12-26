import { useEffect, useMemo, useState } from 'react';
import {
  INITIAL_AUDIT_LOG,
  INITIAL_CORRECTION_QUEUE,
  INITIAL_RECORDS,
  REFERENCE_CLOCK_ISO,
  SAMPLE_INGESTION_BATCH,
} from './catalog.js';
import { buildSourceHealthReport, ingestRecordBatch } from './ingestion.js';
import {
  CORRECTION_CATEGORIES,
  EDITORIAL_TRANSITIONS,
  RETENTION_POLICY_TABLE,
  ROLES,
  buildSafeCsvExport,
  buildSafeJsonExport,
  getRolePermissions,
  sanitizeCorrectionSubmission,
  transitionCorrectionItem,
} from './privacy.js';
import {
  buildAccessibleSummaryText,
  buildComparisonRows,
  buildProjectDossiers,
  computeKpiRollups,
  filterDossiers,
} from './reconciliationEngine.js';
import {
  CATEGORY_LABELS,
  DATA_LAYERS,
  DATA_LAYER_META,
  NON_MISUSE_DISCLAIMER,
  OUT_OF_SCOPE_DISCLAIMER,
  PROGRAMME_CATEGORIES,
  SOURCE_HEALTH_STATUSES,
  diffRecordVersions,
  formatInrCroresFromLakhs,
  formatInrLakhs,
} from './schemas.js';
import { clearPortalState, loadPortalState, savePortalState } from './storage.js';
import './portal.css';

const HEALTH_LABELS = {
  healthy: 'Healthy',
  review_due_soon: 'Review due soon',
  stale: 'Stale (>120d)',
  unavailable: 'Unavailable',
  conflicting: 'Conflicting',
  missing_provenance: 'Missing provenance',
};

const TABS = [
  { id: 'explorer', label: 'Explorer & Timeline' },
  { id: 'compare', label: 'Comparison Table' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'editorial', label: 'Editorial Review & Corrections' },
  { id: 'exports', label: 'Exports, Privacy & Retention' },
];

function safeExternalHttpsUrl(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  return /^https:\/\//i.test(trimmed) ? trimmed : null;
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
  URL.revokeObjectURL(url);
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META.derived;
  return (
    <span className={`pfpp-badge pfpp-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ status }) {
  return (
    <span className={`pfpp-badge pfpp-badge--${status || 'missing_provenance'}`}>
      {HEALTH_LABELS[status] || status}
    </span>
  );
}

export default function PensionFundedProjectPortal() {
  const initialPersisted = useMemo(() => loadPortalState('workspace'), []);
  const [records, setRecords] = useState(
    () => (Array.isArray(initialPersisted.state?.records) && initialPersisted.state.records.length > 0
      ? initialPersisted.state.records
      : INITIAL_RECORDS),
  );
  const [correctionQueue, setCorrectionQueue] = useState(
    () => (Array.isArray(initialPersisted.state?.correctionQueue)
      ? initialPersisted.state.correctionQueue
      : INITIAL_CORRECTION_QUEUE),
  );
  const [auditLog, setAuditLog] = useState(
    () => (Array.isArray(initialPersisted.state?.auditLog)
      ? initialPersisted.state.auditLog
      : INITIAL_AUDIT_LOG),
  );

  const [activeTab, setActiveTab] = useState('explorer');
  const [rolePreview, setRolePreview] = useState('public_viewer');
  const [statusMessage, setStatusMessage] = useState('');

  // Explorer filters
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [fiscalYearFilter, setFiscalYearFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [layerFilter, setLayerFilter] = useState('all');
  const [sortBy, setSortBy] = useState('title_asc');
  const [selectedProgrammeId, setSelectedProgrammeId] = useState('prog-mh-pune-senior-hub');

  // Ingestion tester state
  const [batchJson, setBatchJson] = useState(() => JSON.stringify(SAMPLE_INGESTION_BATCH, null, 2));
  const [ingestionResult, setIngestionResult] = useState(null);

  // Correction submission state
  const [corrProgrammeId, setCorrProgrammeId] = useState('prog-up-varanasi-geriatric-clinic');
  const [corrCategory, setCorrCategory] = useState('amount_discrepancy');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrContext, setCorrContext] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [reviewerNoteDrafts, setReviewerNoteDrafts] = useState({});

  // Export state
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);

  const permissions = useMemo(() => getRolePermissions(rolePreview), [rolePreview]);

  useEffect(() => {
    savePortalState('workspace', {
      records,
      correctionQueue,
      auditLog,
    });
  }, [records, correctionQueue, auditLog]);

  const dossiers = useMemo(
    () => buildProjectDossiers(records, { now: REFERENCE_CLOCK_ISO }),
    [records],
  );

  const filteredDossiers = useMemo(
    () =>
      filterDossiers(dossiers, {
        query,
        state: stateFilter,
        authorityId: authorityFilter,
        category: categoryFilter,
        fiscalYear: fiscalYearFilter,
        healthStatus: healthFilter,
        dataLayer: layerFilter,
        sortBy,
      }),
    [dossiers, query, stateFilter, authorityFilter, categoryFilter, fiscalYearFilter, healthFilter, layerFilter, sortBy],
  );

  const kpis = useMemo(() => computeKpiRollups(filteredDossiers), [filteredDossiers]);
  const comparisonRows = useMemo(() => buildComparisonRows(filteredDossiers), [filteredDossiers]);

  const documentsByProgramme = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      if (r.entityType !== 'document') continue;
      const list = map.get(r.programmeId) || [];
      list.push(r);
      map.set(r.programmeId, list);
    }
    return map;
  }, [records]);

  const periodsById = useMemo(() => {
    const map = new Map();
    for (const r of records) {
      if (r.entityType === 'reporting_period') map.set(r.id, r);
    }
    return map;
  }, [records]);

  const healthReport = useMemo(
    () =>
      buildSourceHealthReport(records, {
        now: REFERENCE_CLOCK_ISO,
        documentsByProgramme,
        periodsById,
      }),
    [records, documentsByProgramme, periodsById],
  );

  const stateOptions = useMemo(
    () =>
      Array.from(new Set(dossiers.map((d) => d.location?.state).filter(Boolean))).sort(),
    [dossiers],
  );
  const authorityOptions = useMemo(
    () =>
      records
        .filter((r) => r.entityType === 'authority')
        .sort((a, b) => a.name.localeCompare(b.name)),
    [records],
  );
  const fiscalYearOptions = useMemo(
    () =>
      Array.from(new Set(dossiers.map((d) => d.reportingPeriod?.fiscalYear).filter(Boolean))).sort(),
    [dossiers],
  );

  const activeDossier =
    filteredDossiers.find((d) => d.programme.id === selectedProgrammeId) ||
    filteredDossiers[0] ||
    null;

  const accessibleSummaryPreview = useMemo(
    () => buildAccessibleSummaryText(filteredDossiers),
    [filteredDossiers],
  );

  function handleRunIngestion(applyChanges) {
    try {
      const parsed = JSON.parse(batchJson);
      if (!Array.isArray(parsed)) {
        setStatusMessage('Ingestion batch JSON must be an array of normalized records.');
        return;
      }
      if (applyChanges && !permissions.canRunIngestionBatch) {
        setStatusMessage(
          `Dry-run only: role "${permissions.role}" cannot apply ingestion updates. Switch role preview to editor or maintainer.`,
        );
        return;
      }
      const result = ingestRecordBatch(records, parsed);
      setIngestionResult({ ...result, applied: applyChanges });
      if (applyChanges) {
        setRecords(result.records);
        setAuditLog((prev) => [
          {
            id: `audit-ing-${Date.now().toString(36)}`,
            timestamp: new Date().toISOString(),
            actorRole: permissions.role,
            action: `ingestion_applied:+${result.summary.acceptedCount}_superseded:${result.summary.supersededCount}_dup:${result.summary.duplicateCount}_rej:${result.summary.rejectedCount}`,
            targetType: 'batch',
            targetId: 'manual-batch',
            programmeId: null,
            redactionTriggered: false,
          },
          ...prev,
        ]);
        setStatusMessage(
          `Ingestion applied: ${result.summary.acceptedCount} added, ${result.summary.supersededCount} superseded, ${result.summary.duplicateCount} duplicates skipped, ${result.summary.rejectedCount} rejected.`,
        );
      } else {
        setStatusMessage(
          `Dry-run complete: ${result.summary.acceptedCount} valid new, ${result.summary.supersededCount} version updates, ${result.summary.duplicateCount} duplicates, ${result.summary.rejectedCount} rejected.`,
        );
      }
    } catch {
      setStatusMessage('Invalid JSON syntax in ingestion batch editor.');
    }
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!corrSummary.trim()) {
      setStatusMessage('Please enter a short factual summary before submitting.');
      return;
    }
    const sanitized = sanitizeCorrectionSubmission({
      programmeId: corrProgrammeId,
      category: corrCategory,
      summary: corrSummary,
      supportingContext: corrContext,
      officialSourceUrl: corrUrl,
    });
    setCorrectionQueue((prev) => [sanitized, ...prev]);
    setCorrSummary('');
    setCorrContext('');
    setCorrUrl('');
    setStatusMessage(
      sanitized.redactionApplied
        ? `Correction submitted to review queue (${sanitized.redactionCount} sensitive pattern(s) automatically redacted: ${sanitized.redactedKinds.join(', ')}).`
        : 'Correction submitted as community-submitted tip pending editorial review.',
    );
  }

  function handleTriage(item, nextStatus) {
    const note = reviewerNoteDrafts[item.id] || '';
    const res = transitionCorrectionItem(item, nextStatus, permissions.role, note);
    if (!res.ok) {
      setStatusMessage(res.error);
      return;
    }
    setCorrectionQueue((prev) => prev.map((c) => (c.id === item.id ? res.item : c)));
    setAuditLog((prev) => [res.auditEntry, ...prev]);
    setReviewerNoteDrafts((prev) => ({ ...prev, [item.id]: '' }));
    setStatusMessage(`Updated ${item.id} to "${nextStatus}".`);
  }

  function handleResetWorkspace() {
    clearPortalState('workspace');
    setRecords(INITIAL_RECORDS);
    setCorrectionQueue(INITIAL_CORRECTION_QUEUE);
    setAuditLog(INITIAL_AUDIT_LOG);
    setIngestionResult(null);
    setStatusMessage('Reset workspace to illustrative seed dataset.');
  }

  function handleExportJson() {
    const content = buildSafeJsonExport(
      { dossiers: filteredDossiers, communityItems: correctionQueue },
      { role: permissions.role, includeCommunity: includeCommunityExport },
    );
    triggerDownload('pension-funded-projects-reconciliation.json', content, 'application/json');
    setStatusMessage('Generated privacy-sanitized JSON export.');
  }

  function handleExportCsv() {
    const content = buildSafeCsvExport(comparisonRows);
    triggerDownload('pension-funded-projects-comparison.csv', content, 'text/csv;charset=utf-8');
    setStatusMessage('Generated formula-injection-safe CSV export.');
  }

  function handleExportSummaryTxt() {
    triggerDownload(
      'pension-funded-projects-accessible-summary.txt',
      accessibleSummaryPreview,
      'text/plain;charset=utf-8',
    );
    setStatusMessage('Generated plain-text accessible summary export.');
  }

  const maxFundScale = activeDossier
    ? Math.max(
        activeDossier.reconciliation.allocatedAmountLakhs || 0,
        activeDossier.reconciliation.releasedAmountLakhs || 0,
        activeDossier.reconciliation.utilizedAmountLakhs || 0,
        1,
      )
    : 1;

  return (
    <main className="pfpp-shell" id="pfpp-main">
      <a href="#pfpp-panel" className="pfpp-skip-link">
        Skip to active workspace panel
      </a>

      <header className="pfpp-header">
        <div className="pfpp-eyebrow">
          <span>Issue #5627</span>
          <span>•</span>
          <span>Disclosure &amp; Reconciliation Explorer</span>
        </div>
        <h1 className="pfpp-title">
          Public Government Pension Funded Project Disclosure &amp; Outcome Reconciliation Portal
        </h1>
        <p className="pfpp-subtitle">
          Links administrative sanctions, fund releases, implementing agencies, milestones,
          utilization certificates, completion evidence, and outcome claims with source URLs,
          retrieval timestamps, SHA-256 checksums, version history, and editorial review.
        </p>

        <div className="pfpp-notice pfpp-notice--neutral" role="note">
          <strong>Distinct Funding Stages &amp; Non-Misuse Rule:</strong> {NON_MISUSE_DISCLAIMER}
        </div>
        <div className="pfpp-notice pfpp-notice--warning" role="note">
          <strong>Scope &amp; Illustrative Data Notice:</strong> {OUT_OF_SCOPE_DISCLAIMER}
        </div>

        <div className="pfpp-legend" aria-label="Data layer legend">
          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Data layers:</span>
          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
          <LayerBadge layer={DATA_LAYERS.DERIVED} />
          <LayerBadge layer={DATA_LAYERS.COMMUNITY_SUBMITTED} />
          <span style={{ fontSize: '0.78rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
            Reference clock: {REFERENCE_CLOCK_ISO.slice(0, 10)}
          </span>
        </div>
      </header>

      <section className="pfpp-kpi-grid" aria-label="Derived portfolio summary">
        <article className="pfpp-kpi-card pfpp-kpi-card--allocated">
          <div className="pfpp-kpi-label">
            <span>Total Allocated</span>
            <LayerBadge layer={DATA_LAYERS.DERIVED} />
          </div>
          <div className="pfpp-kpi-value">{formatInrLakhs(kpis.totalAllocatedLakhs)}</div>
          <div className="pfpp-kpi-sub">
            {formatInrCroresFromLakhs(kpis.totalAllocatedLakhs)} • {kpis.allocatedReportedCount}/{kpis.totalProgrammes} reporting
          </div>
        </article>
        <article className="pfpp-kpi-card pfpp-kpi-card--released">
          <div className="pfpp-kpi-label">
            <span>Total Released</span>
            <LayerBadge layer={DATA_LAYERS.DERIVED} />
          </div>
          <div className="pfpp-kpi-value">{formatInrLakhs(kpis.totalReleasedLakhs)}</div>
          <div className="pfpp-kpi-sub">
            {formatInrCroresFromLakhs(kpis.totalReleasedLakhs)} • {kpis.releasedReportedCount}/{kpis.totalProgrammes} reporting
          </div>
        </article>
        <article className="pfpp-kpi-card pfpp-kpi-card--utilized">
          <div className="pfpp-kpi-label">
            <span>Total Utilized</span>
            <LayerBadge layer={DATA_LAYERS.DERIVED} />
          </div>
          <div className="pfpp-kpi-value">{formatInrLakhs(kpis.totalUtilizedLakhs)}</div>
          <div className="pfpp-kpi-sub">
            {formatInrCroresFromLakhs(kpis.totalUtilizedLakhs)} • {kpis.utilizedReportedCount}/{kpis.totalProgrammes} reporting
          </div>
        </article>
        <article className="pfpp-kpi-card pfpp-kpi-card--health">
          <div className="pfpp-kpi-label">
            <span>Contradictions / Attention</span>
            <LayerBadge layer={DATA_LAYERS.DERIVED} />
          </div>
          <div className="pfpp-kpi-value">{kpis.openContradictions}</div>
          <div className="pfpp-kpi-sub">
            {kpis.healthCounts.healthy} healthy • {kpis.healthCounts.stale} stale • {kpis.healthCounts.missing_provenance + kpis.healthCounts.unavailable} missing/unavailable
          </div>
        </article>
      </section>

      {statusMessage && (
        <div className="pfpp-status-banner" role="status" aria-live="polite" style={{ marginBottom: '1rem' }}>
          {statusMessage}
        </div>
      )}

      <div className="pfpp-tablist" role="tablist" aria-label="Portal workspace views">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`pfpp-tab-${tab.id}`}
            aria-controls="pfpp-panel"
            aria-selected={activeTab === tab.id}
            className="pfpp-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section
        id="pfpp-panel"
        role="tabpanel"
        aria-labelledby={`pfpp-tab-${activeTab}`}
        tabIndex={-1}
      >
        {(activeTab === 'explorer' || activeTab === 'compare') && (
          <div className="pfpp-controls" aria-label="Search and filter projects">
            <div className="pfpp-field">
              <label htmlFor="pfpp-search">Search projects, agencies, or refs</label>
              <input
                id="pfpp-search"
                className="pfpp-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Pune, GR/MH-FIN, UC, geriatric"
              />
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-state">State / Jurisdiction</label>
              <select
                id="pfpp-state"
                className="pfpp-select"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All states</option>
                {stateOptions.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-authority">Authority / Implementing Agency</label>
              <select
                id="pfpp-authority"
                className="pfpp-select"
                value={authorityFilter}
                onChange={(e) => setAuthorityFilter(e.target.value)}
              >
                <option value="all">All authorities</option>
                {authorityOptions.map((a) => (
                  <option key={a.id} value={a.id}>{a.shortCode || a.name}</option>
                ))}
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-category">Category</label>
              <select
                id="pfpp-category"
                className="pfpp-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All categories</option>
                {PROGRAMME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{CATEGORY_LABELS[cat] || cat}</option>
                ))}
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-fy">Fiscal Year</label>
              <select
                id="pfpp-fy"
                className="pfpp-select"
                value={fiscalYearFilter}
                onChange={(e) => setFiscalYearFilter(e.target.value)}
              >
                <option value="all">All periods</option>
                {fiscalYearOptions.map((fy) => (
                  <option key={fy} value={fy}>{fy}</option>
                ))}
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-health">Source Health</label>
              <select
                id="pfpp-health"
                className="pfpp-select"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                {SOURCE_HEALTH_STATUSES.map((st) => (
                  <option key={st} value={st}>{HEALTH_LABELS[st]}</option>
                ))}
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-layer">Data Layer</label>
              <select
                id="pfpp-layer"
                className="pfpp-select"
                value={layerFilter}
                onChange={(e) => setLayerFilter(e.target.value)}
              >
                <option value="all">All layers</option>
                <option value="official">Official</option>
                <option value="derived">Derived</option>
                <option value="community_submitted">Community-submitted</option>
              </select>
            </div>
            <div className="pfpp-field">
              <label htmlFor="pfpp-sort">Sort By</label>
              <select
                id="pfpp-sort"
                className="pfpp-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="title_asc">Title (A–Z)</option>
                <option value="allocated_desc">Allocated (High–Low)</option>
                <option value="released_desc">Released (High–Low)</option>
                <option value="utilized_desc">Utilized (High–Low)</option>
                <option value="verified_desc">Last verified (Newest)</option>
                <option value="health_priority">Needs attention first</option>
              </select>
            </div>
          </div>
        )}

        {activeTab === 'explorer' && (
          filteredDossiers.length === 0 ? (
            <div className="pfpp-empty">
              No projects match the current filters. Try clearing your search or status filter.
            </div>
          ) : (
            <div className="pfpp-split">
              <div className="pfpp-list" aria-label="Matched pension-funded projects">
                {filteredDossiers.map((dossier) => {
                  const isSelected = activeDossier?.programme.id === dossier.programme.id;
                  return (
                    <button
                      key={dossier.programme.id}
                      type="button"
                      className="pfpp-list-btn"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedProgrammeId(dossier.programme.id)}
                    >
                      <span className="pfpp-list-title">{dossier.programme.title}</span>
                      <span className="pfpp-list-meta">
                        {dossier.location?.district}, {dossier.location?.state} • {dossier.reportingPeriod?.fiscalYear}
                      </span>
                      <span className="pfpp-row-wrap">
                        <LayerBadge layer={dossier.programme.dataLayer} />
                        <HealthBadge status={dossier.health.status} />
                        {dossier.contradictions.length > 0 && (
                          <span className="pfpp-badge pfpp-badge--conflicting">
                            {dossier.contradictions.length} conflict(s)
                          </span>
                        )}
                      </span>
                      <span className="pfpp-list-meta">
                        Alloc {formatInrLakhs(dossier.reconciliation.allocatedAmountLakhs)} · Rel{' '}
                        {formatInrLakhs(dossier.reconciliation.releasedAmountLakhs)} · Util{' '}
                        {formatInrLakhs(dossier.reconciliation.utilizedAmountLakhs)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeDossier && (
                <article className="pfpp-panel" aria-label={`Project dossier for ${activeDossier.programme.title}`}>
                  <div>
                    <div className="pfpp-row-wrap" style={{ marginBottom: '0.45rem' }}>
                      <LayerBadge layer={activeDossier.programme.dataLayer} />
                      <HealthBadge status={activeDossier.health.status} />
                      <span className="pfpp-badge pfpp-badge--derived">
                        v{activeDossier.programme.provenance?.documentVersion || '1.0.0'}
                      </span>
                      <span className="pfpp-badge pfpp-badge--official">
                        {CATEGORY_LABELS[activeDossier.programme.category] || activeDossier.programme.category}
                      </span>
                    </div>
                    <h2 style={{ margin: '0 0 0.35rem', fontSize: '1.35rem' }}>
                      {activeDossier.programme.title}
                    </h2>
                    <p style={{ margin: 0, color: 'var(--text-secondary, #b4b4bd)', lineHeight: 1.5 }}>
                      {activeDossier.programme.summary}
                    </p>
                  </div>

                  {activeDossier.contradictions.length > 0 && (
                    <section aria-label="Side-by-side contradictions">
                      <h3 className="pfpp-section-title" style={{ marginBottom: '0.5rem' }}>
                        Open Contradictions (Side-by-Side — Not Auto-Resolved)
                        <LayerBadge layer={DATA_LAYERS.DERIVED} />
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                        {activeDossier.contradictions.map((c) => (
                          <div key={c.id} className="pfpp-contradiction">
                            <strong>{c.title}</strong>
                            <span>{c.summary}</span>
                            <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary, #d4d4d8)' }}>
                              Flagged for editorial review • Treated as discrepancy awaiting official reconciliation, NOT proof of misuse.
                            </span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <section className="pfpp-card" aria-label="Funding reconciliation">
                    <h3 className="pfpp-section-title">
                      Funding Stages (Kept Distinct)
                      <LayerBadge layer={DATA_LAYERS.DERIVED} />
                    </h3>
                    <div className="pfpp-fund-bars">
                      <div className="pfpp-fund-row">
                        <span>Allocated</span>
                        <div className="pfpp-bar-track" aria-hidden="true">
                          <div
                            className="pfpp-bar-fill pfpp-bar-fill--allocated"
                            style={{
                              width: `${((activeDossier.reconciliation.allocatedAmountLakhs || 0) / maxFundScale) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="pfpp-fund-amount">
                          {formatInrLakhs(activeDossier.reconciliation.allocatedAmountLakhs)}
                        </span>
                      </div>
                      <div className="pfpp-fund-row">
                        <span>Released</span>
                        <div className="pfpp-bar-track" aria-hidden="true">
                          <div
                            className="pfpp-bar-fill pfpp-bar-fill--released"
                            style={{
                              width: `${((activeDossier.reconciliation.releasedAmountLakhs || 0) / maxFundScale) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="pfpp-fund-amount">
                          {formatInrLakhs(activeDossier.reconciliation.releasedAmountLakhs)}
                        </span>
                      </div>
                      <div className="pfpp-fund-row">
                        <span>Utilized</span>
                        <div className="pfpp-bar-track" aria-hidden="true">
                          <div
                            className="pfpp-bar-fill pfpp-bar-fill--utilized"
                            style={{
                              width: `${((activeDossier.reconciliation.utilizedAmountLakhs || 0) / maxFundScale) * 100}%`,
                            }}
                          />
                        </div>
                        <span className="pfpp-fund-amount">
                          {formatInrLakhs(activeDossier.reconciliation.utilizedAmountLakhs)}
                        </span>
                      </div>
                    </div>
                    <dl className="pfpp-dl">
                      <div>
                        <dt>Unreleased gap (Allocated − Released)</dt>
                        <dd>{formatInrLakhs(activeDossier.reconciliation.unreleasedGapLakhs)}</dd>
                      </div>
                      <div>
                        <dt>Unutilized gap (Released − Utilized)</dt>
                        <dd>{formatInrLakhs(activeDossier.reconciliation.unutilizedGapLakhs)}</dd>
                      </div>
                      <div>
                        <dt>Missing stages</dt>
                        <dd>
                          {activeDossier.reconciliation.missingStages.length > 0
                            ? activeDossier.reconciliation.missingStages.join(', ')
                            : 'None'}
                        </dd>
                      </div>
                      <div>
                        <dt>Outcome claim status</dt>
                        <dd>
                          {activeDossier.programme.outcomeClaim?.completionClaimStatus || 'unreported'} (evidence:{' '}
                          {activeDossier.programme.outcomeClaim?.outcomeEvidenceStatus || 'missing'})
                        </dd>
                      </div>
                    </dl>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
                      Gap interpretation: timing lags, pending tranche approvals, or unlinked utilization certificates — never treated as proof of misuse.
                    </p>
                  </section>

                  <section className="pfpp-card" aria-label="Source provenance and jurisdiction">
                    <h3 className="pfpp-section-title">
                      Source Provenance, Checksum &amp; Jurisdiction Alignment
                      <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                    </h3>
                    <dl className="pfpp-dl">
                      <div>
                        <dt>Sanctioning authority</dt>
                        <dd>
                          {activeDossier.sanctioningAuthority?.name || 'Missing'} (
                          {activeDossier.jurisdictionCheck.sanctioning.matched ? 'Matched' : 'Mismatch'})
                        </dd>
                      </div>
                      <div>
                        <dt>Implementing agency</dt>
                        <dd>
                          {activeDossier.implementingAgency?.name || 'Missing'} (
                          {activeDossier.jurisdictionCheck.implementing.matched ? 'Matched' : 'Mismatch'})
                        </dd>
                      </div>
                      <div>
                        <dt>Location &amp; asset code</dt>
                        <dd>
                          {activeDossier.location?.siteName}, {activeDossier.location?.district},{' '}
                          {activeDossier.location?.state} ({activeDossier.location?.assetCode})
                        </dd>
                      </div>
                      <div>
                        <dt>Reporting period</dt>
                        <dd>
                          {activeDossier.reportingPeriod?.periodLabel} ({activeDossier.reportingPeriod?.startDate} to{' '}
                          {activeDossier.reportingPeriod?.endDate})
                        </dd>
                      </div>
                      <div>
                        <dt>Published / Retrieved / Last verified</dt>
                        <dd>
                          {activeDossier.programme.provenance?.publishedAt || 'Missing'} /{' '}
                          {activeDossier.programme.provenance?.retrievedAt || 'Missing'} /{' '}
                          <strong>{activeDossier.programme.provenance?.reviewedAt || 'Missing'}</strong>
                        </dd>
                      </div>
                      <div>
                        <dt>Checksum (SHA-256)</dt>
                        <dd className="pfpp-mono">
                          {activeDossier.programme.provenance?.checksumStatus}:{' '}
                          {activeDossier.programme.provenance?.checksumSha256
                            ? `${activeDossier.programme.provenance.checksumSha256.slice(0, 16)}…`
                            : 'unavailable'}
                        </dd>
                      </div>
                      <div>
                        <dt>Official source URL</dt>
                        <dd>
                          {safeExternalHttpsUrl(activeDossier.programme.provenance?.sourceUrl) ? (
                            <a
                              className="pfpp-link"
                              href={safeExternalHttpsUrl(activeDossier.programme.provenance.sourceUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {activeDossier.programme.provenance.sourceUrl}
                            </a>
                          ) : (
                            'Missing or invalid URL'
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>Health rationale</dt>
                        <dd>{activeDossier.health.reasons.join(' ')}</dd>
                      </div>
                    </dl>
                  </section>

                  <section aria-label="Linked funding-to-outcome document timeline">
                    <h3 className="pfpp-section-title" style={{ marginBottom: '0.6rem' }}>
                      Funding-to-Outcome Document Timeline ({activeDossier.timeline.length})
                    </h3>
                    {activeDossier.timeline.length === 0 ? (
                      <div className="pfpp-empty">No linked documents indexed yet.</div>
                    ) : (
                      <ol className="pfpp-timeline">
                        {activeDossier.timeline.map((doc) => (
                          <li
                            key={doc.id}
                            className={`pfpp-timeline-item${doc.hasDiscrepancyFlag ? ' pfpp-timeline-item--conflict' : ''}`}
                          >
                            <div className="pfpp-row-wrap">
                              <strong>{doc.stageLabel}</strong>
                              <LayerBadge layer={doc.dataLayer} />
                              <HealthBadge status={doc.health.status} />
                              {doc.reportedAmountLakhs !== null && doc.reportedAmountLakhs !== undefined && (
                                <span className="pfpp-badge pfpp-badge--official">
                                  {doc.amountCategory}: {formatInrLakhs(doc.reportedAmountLakhs)}
                                </span>
                              )}
                            </div>
                            <div>{doc.title}</div>
                            <div style={{ color: 'var(--text-secondary, #b4b4bd)' }}>{doc.summary}</div>
                            <div style={{ fontSize: '0.76rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
                              Issuer: {doc.issuerName} • Ref: {doc.provenance?.referenceNumber || '—'} • Published:{' '}
                              {doc.provenance?.publishedAt || 'missing'} • Verified:{' '}
                              {doc.provenance?.reviewedAt || 'missing'} • Checksum:{' '}
                              {doc.provenance?.checksumStatus}
                              {safeExternalHttpsUrl(doc.provenance?.sourceUrl) && (
                                <>
                                  {' • '}
                                  <a
                                    className="pfpp-link"
                                    href={safeExternalHttpsUrl(doc.provenance.sourceUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    Source
                                  </a>
                                </>
                              )}
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </section>

                  <section className="pfpp-card" aria-label="Version history and deterministic diff">
                    <h3 className="pfpp-section-title">
                      Version History ({(activeDossier.programme.archivedHistory || []).length} archived revision(s))
                      <LayerBadge layer={DATA_LAYERS.DERIVED} />
                    </h3>
                    {(!activeDossier.programme.archivedHistory || activeDossier.programme.archivedHistory.length === 0) ? (
                      <p style={{ margin: 0, fontSize: '0.83rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                        No superseded revisions yet. Apply a higher semver update in the Source Health &amp; Ingestion tab to observe automatic version archiving and diffing.
                      </p>
                    ) : (
                      activeDossier.programme.archivedHistory.map((archived, idx) => {
                        const newer =
                          idx === 0
                            ? activeDossier.programme
                            : activeDossier.programme.archivedHistory[idx - 1];
                        const diffs = diffRecordVersions(archived, newer);
                        return (
                          <div key={`${archived.id}-${archived.provenance?.documentVersion}-${idx}`}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.4rem' }}>
                              v{archived.provenance?.documentVersion || '1.0.0'} → v
                              {newer.provenance?.documentVersion || '1.0.0'} ({diffs.length} changed field(s))
                            </div>
                            <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.8rem' }}>
                              {diffs.map((d) => (
                                <li key={d.field}>
                                  <span className="pfpp-mono">{d.field}</span>: {JSON.stringify(d.before)} →{' '}
                                  <strong>{JSON.stringify(d.after)}</strong>
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })
                    )}
                  </section>
                </article>
              )}
            </div>
          )
        )}

        {activeTab === 'compare' && (
          <div className="pfpp-table-wrap">
            <table className="pfpp-table">
              <caption>
                Side-by-side comparison of allocated, released, and utilized amounts, outcome claims,
                health status, and provenance (Derived view — gaps are not proof of misuse).
              </caption>
              <thead>
                <tr>
                  <th scope="col">Project</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Period</th>
                  <th scope="col" className="pfpp-num">Allocated</th>
                  <th scope="col" className="pfpp-num">Released</th>
                  <th scope="col" className="pfpp-num">Utilized</th>
                  <th scope="col" className="pfpp-num">Unutilized Gap</th>
                  <th scope="col">Completion</th>
                  <th scope="col">Health</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Checksum</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.title}</strong>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
                        {row.sanctioningAuthority} → {row.implementingAgency}
                      </div>
                    </td>
                    <td>{row.district}, {row.state}</td>
                    <td>{row.fiscalYear}</td>
                    <td className="pfpp-num">{formatInrLakhs(row.allocatedAmountLakhs)}</td>
                    <td className="pfpp-num">{formatInrLakhs(row.releasedAmountLakhs)}</td>
                    <td className="pfpp-num">{formatInrLakhs(row.utilizedAmountLakhs)}</td>
                    <td className="pfpp-num">{formatInrLakhs(row.unutilizedGapLakhs)}</td>
                    <td>
                      {row.completionClaimStatus}
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
                        {row.outcomeEvidenceStatus}
                      </div>
                    </td>
                    <td><HealthBadge status={row.healthStatus} /></td>
                    <td>{row.lastVerifiedAt || 'Missing'}</td>
                    <td>{row.checksumStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'health' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <section className="pfpp-panel">
              <div className="pfpp-row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="pfpp-section-title">
                  Source Health Monitor ({healthReport.totalRecords} indexed records)
                  <LayerBadge layer={DATA_LAYERS.DERIVED} />
                </h2>
                <button type="button" className="pfpp-btn" onClick={handleResetWorkspace}>
                  Reset to seed dataset
                </button>
              </div>
              <div className="pfpp-row-wrap">
                {SOURCE_HEALTH_STATUSES.map((st) => (
                  <span key={st} className={`pfpp-badge pfpp-badge--${st}`}>
                    {HEALTH_LABELS[st]}: {healthReport.counts[st]}
                  </span>
                ))}
              </div>
              <div className="pfpp-table-wrap">
                <table className="pfpp-table">
                  <caption>Health status across all normalized authorities, locations, periods, programmes, and documents</caption>
                  <thead>
                    <tr>
                      <th scope="col">ID</th>
                      <th scope="col">Type</th>
                      <th scope="col">Title</th>
                      <th scope="col">Layer</th>
                      <th scope="col">Status</th>
                      <th scope="col">Verified</th>
                      <th scope="col">Checksum</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {healthReport.items.map((item) => (
                      <tr key={item.id}>
                        <td className="pfpp-mono">{item.id}</td>
                        <td>{item.entityType}</td>
                        <td>{item.title}</td>
                        <td><LayerBadge layer={item.dataLayer} /></td>
                        <td><HealthBadge status={item.healthStatus} /></td>
                        <td>{item.reviewedAt || 'Missing'}</td>
                        <td>{item.checksumStatus}</td>
                        <td>{item.reasons.join(' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="pfpp-panel">
              <h2 className="pfpp-section-title">
                Ingestion Validator, Dedupe &amp; Version Update Console
              </h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                Validates schema compliance, official HTTPS domains, SHA-256 format, authority-to-location
                jurisdiction matching, duplicate fingerprints, semver update archiving, and blocks forbidden PII keys.
                Current role preview: <strong>{permissions.role}</strong> (applying changes requires editor/maintainer).
              </p>
              <div className="pfpp-field">
                <label htmlFor="pfpp-role-select-ing">Role preview (client-side preview only)</label>
                <select
                  id="pfpp-role-select-ing"
                  className="pfpp-select"
                  value={rolePreview}
                  onChange={(e) => setRolePreview(e.target.value)}
                  style={{ maxWidth: 260 }}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="pfpp-field">
                <label htmlFor="pfpp-batch-json">Incoming record batch (JSON array)</label>
                <textarea
                  id="pfpp-batch-json"
                  className="pfpp-textarea"
                  value={batchJson}
                  onChange={(e) => setBatchJson(e.target.value)}
                />
              </div>
              <div className="pfpp-row-wrap">
                <button type="button" className="pfpp-btn" onClick={() => handleRunIngestion(false)}>
                  Validate batch (dry run)
                </button>
                <button
                  type="button"
                  className="pfpp-btn pfpp-btn--primary"
                  onClick={() => handleRunIngestion(true)}
                >
                  Apply valid updates
                </button>
              </div>
              {ingestionResult && (
                <div className="pfpp-card">
                  <strong>
                    {ingestionResult.applied ? 'Applied' : 'Dry-run'} summary:
                  </strong>
                  <div className="pfpp-row-wrap">
                    <span className="pfpp-badge pfpp-badge--healthy">Added: {ingestionResult.summary.acceptedCount}</span>
                    <span className="pfpp-badge pfpp-badge--official">Superseded: {ingestionResult.summary.supersededCount}</span>
                    <span className="pfpp-badge pfpp-badge--review_due_soon">Duplicates: {ingestionResult.summary.duplicateCount}</span>
                    <span className="pfpp-badge pfpp-badge--conflicting">Rejected: {ingestionResult.summary.rejectedCount}</span>
                  </div>
                  {ingestionResult.superseded.map((s) => (
                    <div key={s.id} style={{ fontSize: '0.82rem' }}>
                      Updated <span className="pfpp-mono">{s.id}</span>: v{s.previousVersion} → v{s.newVersion} (prior snapshot archived)
                    </div>
                  ))}
                  {ingestionResult.duplicates.map((d, i) => (
                    <div key={`${d.id}-${i}`} style={{ fontSize: '0.82rem' }}>
                      Duplicate skipped: <span className="pfpp-mono">{d.id}</span> — {d.reason}
                    </div>
                  ))}
                  {ingestionResult.rejected.map((rej, i) => (
                    <div key={`${rej.id || 'rej'}-${i}`} style={{ fontSize: '0.82rem', color: '#fb7185' }}>
                      Rejected <span className="pfpp-mono">{rej.id || '(no id)'}</span>: {rej.errors.join(' | ')}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'editorial' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <section className="pfpp-panel">
              <div className="pfpp-row-wrap" style={{ justifyContent: 'space-between' }}>
                <h2 className="pfpp-section-title">
                  Submit Correction or Sensitive-Disclosure Flag
                  <LayerBadge layer={DATA_LAYERS.COMMUNITY_SUBMITTED} />
                </h2>
                <div className="pfpp-field" style={{ minWidth: 220 }}>
                  <label htmlFor="pfpp-role-select">Role preview (server-side enforced in prod)</label>
                  <select
                    id="pfpp-role-select"
                    className="pfpp-select"
                    value={rolePreview}
                    onChange={(e) => setRolePreview(e.target.value)}
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </div>
              </div>
              <form onSubmit={handleSubmitCorrection} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="pfpp-controls" style={{ marginBottom: 0 }}>
                  <div className="pfpp-field">
                    <label htmlFor="pfpp-corr-prog">Affected project</label>
                    <select
                      id="pfpp-corr-prog"
                      className="pfpp-select"
                      value={corrProgrammeId}
                      onChange={(e) => setCorrProgrammeId(e.target.value)}
                    >
                      {dossiers.map((d) => (
                        <option key={d.programme.id} value={d.programme.id}>
                          {d.programme.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="pfpp-field">
                    <label htmlFor="pfpp-corr-cat">Issue category</label>
                    <select
                      id="pfpp-corr-cat"
                      className="pfpp-select"
                      value={corrCategory}
                      onChange={(e) => setCorrCategory(e.target.value)}
                    >
                      {CORRECTION_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                  <div className="pfpp-field">
                    <label htmlFor="pfpp-corr-url">Official HTTPS source URL (optional)</label>
                    <input
                      id="pfpp-corr-url"
                      className="pfpp-input"
                      type="url"
                      value={corrUrl}
                      onChange={(e) => setCorrUrl(e.target.value)}
                      placeholder="https://example.gov.in/order.pdf"
                    />
                  </div>
                </div>
                <div className="pfpp-field">
                  <label htmlFor="pfpp-corr-summary">Factual discrepancy summary (personal data is auto-redacted)</label>
                  <textarea
                    id="pfpp-corr-summary"
                    className="pfpp-textarea"
                    style={{ minHeight: 74, fontFamily: 'inherit' }}
                    value={corrSummary}
                    onChange={(e) => setCorrSummary(e.target.value)}
                    placeholder="Describe which document, amount, or claim needs verification."
                  />
                </div>
                <div className="pfpp-field">
                  <label htmlFor="pfpp-corr-context">Supporting context (optional)</label>
                  <input
                    id="pfpp-corr-context"
                    className="pfpp-input"
                    type="text"
                    value={corrContext}
                    onChange={(e) => setCorrContext(e.target.value)}
                    placeholder="Reference number or publication date — do not include personal pensioner details"
                  />
                </div>
                <div>
                  <button type="submit" className="pfpp-btn pfpp-btn--primary">
                    Submit sanitized correction tip
                  </button>
                </div>
              </form>
            </section>

            <section className="pfpp-panel">
              <h2 className="pfpp-section-title">
                Editorial Review Queue ({correctionQueue.length})
                <LayerBadge layer={DATA_LAYERS.COMMUNITY_SUBMITTED} />
              </h2>
              {!permissions.canViewCorrectionQueue ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                  Switch role preview to <strong>contributor</strong>, <strong>reviewer</strong>,{' '}
                  <strong>editor</strong>, or <strong>maintainer</strong> to view and triage the editorial queue.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {correctionQueue.map((item) => {
                    const allowedNext = EDITORIAL_TRANSITIONS[item.status] || [];
                    return (
                      <div key={item.id} className="pfpp-card">
                        <div className="pfpp-row-wrap">
                          <span className="pfpp-mono">{item.id}</span>
                          <LayerBadge layer={item.dataLayer} />
                          <span className="pfpp-badge pfpp-badge--official">{item.status}</span>
                          {item.sensitiveDisclosureFlag && (
                            <span className="pfpp-badge pfpp-badge--conflicting">Sensitive disclosure flag</span>
                          )}
                          {item.redactionApplied && (
                            <span className="pfpp-badge pfpp-badge--review_due_soon">
                              Redacted ({item.redactionCount})
                            </span>
                          )}
                        </div>
                        <div><strong>{item.category.replace(/_/g, ' ')}</strong> — {item.summary}</div>
                        {item.supportingContext && (
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                            {item.supportingContext}
                          </div>
                        )}
                        {item.reviewerNote && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary, #a1a1aa)' }}>
                            Reviewer note ({item.reviewedByRole}): {item.reviewerNote}
                          </div>
                        )}
                        {permissions.canTriageEditorialQueue && allowedNext.length > 0 && (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <input
                              className="pfpp-input"
                              type="text"
                              aria-label={`Reviewer note for ${item.id}`}
                              placeholder="Optional reviewer note (auto-redacted)"
                              value={reviewerNoteDrafts[item.id] || ''}
                              onChange={(e) =>
                                setReviewerNoteDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                            />
                            <div className="pfpp-row-wrap">
                              {allowedNext.map((nextSt) => (
                                <button
                                  key={nextSt}
                                  type="button"
                                  className="pfpp-btn"
                                  onClick={() => handleTriage(item, nextSt)}
                                >
                                  Move to {nextSt.replace(/_/g, ' ')}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="pfpp-panel">
              <h2 className="pfpp-section-title">
                Non-PII Editorial Audit Log
                <LayerBadge layer={DATA_LAYERS.DERIVED} />
              </h2>
              {!permissions.canViewAuditLog ? (
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                  Audit log preview requires <strong>reviewer</strong>, <strong>editor</strong>, or{' '}
                  <strong>maintainer</strong> role preview.
                </p>
              ) : (
                <ul style={{ margin: 0, paddingLeft: '1.15rem', fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  {auditLog.map((entry) => (
                    <li key={entry.id}>
                      <span className="pfpp-mono">{entry.timestamp}</span> — <strong>{entry.actorRole}</strong>:{' '}
                      {entry.action} on <span className="pfpp-mono">{entry.targetId}</span>
                      {entry.redactionTriggered ? ' [note redacted]' : ''}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}

        {activeTab === 'exports' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <section className="pfpp-panel">
              <h2 className="pfpp-section-title">Accessible &amp; Privacy-Safe Exports</h2>
              <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary, #b4b4bd)' }}>
                JSON exports recursively strip prohibited PII keys and omit unverified community submissions by default.
                CSV exports neutralize spreadsheet formula-injection prefixes (<code>= + - @ \t \r</code>).
              </p>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.84rem' }}>
                <input
                  type="checkbox"
                  checked={includeCommunityExport}
                  disabled={!permissions.canExportUnverifiedCommunity}
                  onChange={(e) => setIncludeCommunityExport(e.target.checked)}
                />
                Include unverified community-submitted tips in JSON export (editor/maintainer role only)
              </label>
              <div className="pfpp-row-wrap">
                <button type="button" className="pfpp-btn pfpp-btn--primary" onClick={handleExportJson}>
                  Download JSON export
                </button>
                <button type="button" className="pfpp-btn" onClick={handleExportCsv}>
                  Download safe CSV export
                </button>
                <button type="button" className="pfpp-btn" onClick={handleExportSummaryTxt}>
                  Download plain-text summary
                </button>
              </div>
              <pre className="pfpp-pre" aria-label="Accessible plain-text summary preview">
                {accessibleSummaryPreview}
              </pre>
            </section>

            <section className="pfpp-panel">
              <h2 className="pfpp-section-title">Privacy, Security &amp; Retention Policy</h2>
              <div className="pfpp-table-wrap">
                <table className="pfpp-table">
                  <caption>Retention schedule and data-handling boundaries</caption>
                  <thead>
                    <tr>
                      <th scope="col">Data Class</th>
                      <th scope="col">Layer</th>
                      <th scope="col">Retention Window</th>
                      <th scope="col">Rationale</th>
                    </tr>
                  </thead>
                  <tbody>
                    {RETENTION_POLICY_TABLE.map((row) => (
                      <tr key={row.dataClass}>
                        <td><strong>{row.dataClass}</strong></td>
                        <td>{row.layer}</td>
                        <td>{row.retention}</td>
                        <td>{row.rationale}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '0.84rem', lineHeight: 1.6 }}>
                <li><strong>Security controls:</strong> Strict HTTPS official domain allowlist, SHA-256 checksum validation, zero raw HTML injection, formula-injection-safe CSV export, fail-closed role preview (enforce server-side in production).</li>
                <li><strong>Privacy boundary:</strong> Zero personal pensioner/beneficiary data stored. Aggregate footfall/beneficiary counts only. Free-text submissions and reviewer notes are automatically redacted.</li>
                <li><strong>Out of scope:</strong> No official certification, legal entitlement decision, or automatic government transaction.</li>
              </ul>
            </section>
          </div>
        )}
      </section>
    </main>
  );
}
