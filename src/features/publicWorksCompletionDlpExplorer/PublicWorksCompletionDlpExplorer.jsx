import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_AS_OF,
  INITIAL_AUDIT_LOG,
  INITIAL_COMMUNITY_SUBMISSIONS,
  INITIAL_RECORDS,
  INITIAL_REVIEW_QUEUE,
  SAMPLE_INGESTION_BATCH,
} from './catalog.js';
import {
  buildLowBandwidthProjectBrief,
  buildProjectDisclosureGraph,
  buildProjectTimeline,
  filterWorkOrderNodes,
  getFilterOptions,
} from './explorerEngine.js';
import { ingestBatch } from './ingestion.js';
import {
  ROLES,
  ROLE_LABELS,
  buildSafeExportPayload,
  canTransitionReview,
  createAuditEntry,
  exportWorkOrdersToCsv,
  hasPermission,
  normalizeRole,
  sanitizeCommunitySubmission,
  transitionReviewItem,
} from './privacy.js';
import {
  COMPLETION_CERTIFICATE_LABELS,
  DATA_LAYER_LABELS,
  DLP_CONTRACT_STATUS_LABELS,
  HANDOVER_STATUS_LABELS,
  HEALTH_STATUSES,
  HEALTH_STATUS_LABELS,
  INSPECTION_OUTCOME_LABELS,
  REVIEW_CATEGORIES,
  REVIEW_CATEGORY_LABELS,
  REVIEW_STATUS_LABELS,
  SCHEMA_VERSION,
  WORK_CATEGORY_LABELS,
  WORK_ORDER_STATUS_LABELS,
  diffRecordVersions,
} from './schemas.js';
import { clearExplorerState, loadExplorerState, saveExplorerState } from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'projects', label: 'Projects & Timeline' },
  { id: 'jurisdictions', label: 'Jurisdictions & Handovers' },
  { id: 'review', label: 'Editorial Review & Community' },
  { id: 'ingestion', label: 'Ingestion & Source Health' },
  { id: 'exports', label: 'Exports, Schemas & Maintenance' },
];

const DEFAULT_FILTERS = {
  query: '',
  state: 'all',
  authorityId: 'all',
  workCategory: 'all',
  ccStatus: 'all',
  dlpStatus: 'all',
  handoverStatus: 'all',
  healthStatus: 'all',
};

function createInitialState() {
  let defaultLowBandwidth = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.connection?.saveData) {
      defaultLowBandwidth = true;
    }
  } catch {
    defaultLowBandwidth = false;
  }
  return {
    records: INITIAL_RECORDS,
    reviewQueue: INITIAL_REVIEW_QUEUE,
    communitySubmissions: INITIAL_COMMUNITY_SUBMISSIONS,
    auditLog: INITIAL_AUDIT_LOG,
    lowBandwidth: defaultLowBandwidth,
  };
}

function formatDate(value) {
  if (!value) return 'Not disclosed';
  return String(value).slice(0, 10);
}

function renderSafeUrl(url, label) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return <span>Source URL unavailable</span>;
  }
  return (
    <a className="pwdlp-link" href={url} target="_blank" rel="noopener noreferrer">
      {label || url}
    </a>
  );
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

function ProvenanceInspector({ record, claimLabel }) {
  const [expanded, setExpanded] = useState(false);
  if (!record?.provenance) return null;
  const prov = record.provenance;
  return (
    <div className="pwdlp-provenance-box">
      <div className="pwdlp-inline-actions" style={{ justifyContent: 'space-between' }}>
        <span>
          <strong>Source:</strong> {renderSafeUrl(prov.sourceUrl, prov.sourceName || prov.sourceUrl)}{' '}
          · <strong>Last Verified:</strong> {formatDate(prov.lastVerifiedDate)} ·{' '}
          <strong>v{prov.documentVersion}</strong>
        </span>
        <button
          type="button"
          className="pwdlp-btn pwdlp-btn-sm"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? `Hide Provenance` : `Inspect Source (${claimLabel})`}
        </button>
      </div>
      {expanded && (
        <div style={{ marginTop: '0.45rem' }}>
          <div>
            <strong>Record ID:</strong> <code>{record.id}</code> · <strong>Data Layer:</strong>{' '}
            {DATA_LAYER_LABELS[record.dataLayer] || record.dataLayer} ·{' '}
            <strong>Retrieval Status:</strong> {prov.retrievalStatus}
          </div>
          <div>
            <strong>Published:</strong> {formatDate(prov.publishedAt)} ·{' '}
            <strong>Retrieved:</strong> {formatDate(prov.retrievedAt)} ·{' '}
            <strong>Effective Window:</strong> {formatDate(record.effectiveFrom)} →{' '}
            {record.effectiveTo ? formatDate(record.effectiveTo) : 'Active'}
          </div>
          <div className="pwdlp-mono">
            <strong>SHA-256 Checksum:</strong>{' '}
            {prov.checksum || prov.checksumUnavailableReason || 'Unavailable'}
          </div>
          {prov.supersedesRecordId && (
            <div>
              <strong>Supersedes:</strong> <code>{prov.supersedesRecordId}</code>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function PublicWorksCompletionDlpExplorer({
  initialAsOf = DEFAULT_AS_OF,
  initialRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const [state, setState] = useState(() => loadExplorerState(createInitialState()));
  const [activeTab, setActiveTab] = useState('projects');
  const [role, setRole] = useState(() => normalizeRole(initialRole));
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [reviewCategoryFilter, setReviewCategoryFilter] = useState('all');
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState(
    INITIAL_RECORDS.find((r) => r.entityType === 'work_order')?.id || ''
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [ingestionReport, setIngestionReport] = useState(null);
  const [exportPreview, setExportPreview] = useState('');
  const [includeCommunityInExport, setIncludeCommunityInExport] = useState(false);

  const [commForm, setCommForm] = useState({
    targetWorkOrderId: 'wo-pmc-ward12-road',
    category: 'community_correction',
    wardOrCorridor: '',
    summary: '',
    details: '',
    referenceUrl: '',
  });
  const [commErrors, setCommErrors] = useState([]);
  const [reviewNoteById, setReviewNoteById] = useState({});

  useEffect(() => {
    saveExplorerState(state);
  }, [state]);

  const graph = useMemo(
    () => buildProjectDisclosureGraph(state.records, initialAsOf),
    [state.records, initialAsOf]
  );
  const filterOptions = useMemo(() => getFilterOptions(graph), [graph]);
  const visibleNodes = useMemo(
    () => filterWorkOrderNodes(graph.nodes, filters),
    [graph.nodes, filters]
  );
  const selectedNode = useMemo(() => {
    if (visibleNodes.length === 0) return null;
    const found = visibleNodes.find((n) => n.workOrder.id === selectedWorkOrderId);
    return found || visibleNodes[0];
  }, [visibleNodes, selectedWorkOrderId]);

  const selectedTimeline = useMemo(
    () => buildProjectTimeline(selectedNode),
    [selectedNode]
  );

  const selectedVersionDiff = useMemo(() => {
    const history = selectedNode?.workOrder?.archivedHistory || [];
    if (history.length === 0) return null;
    return diffRecordVersions(history[history.length - 1], selectedNode.workOrder);
  }, [selectedNode]);

  const selectedLowBandwidthBrief = useMemo(
    () => buildLowBandwidthProjectBrief(selectedNode),
    [selectedNode]
  );

  const visibleReviewQueue = useMemo(() => {
    if (reviewCategoryFilter === 'all') return state.reviewQueue;
    return state.reviewQueue.filter((item) => item.category === reviewCategoryFilter);
  }, [state.reviewQueue, reviewCategoryFilter]);

  const canViewQueue = hasPermission(role, 'view_review_queue');
  const canViewAuditLog = hasPermission(role, 'view_audit_log');
  const canRunIngestion = hasPermission(role, 'run_ingestion_batch');
  const canExportCommunity = hasPermission(role, 'export_community_submissions');

  const handleTabKeyDown = (event, currentIndex) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      const targetBtn = document.getElementById(`pwdlp-tab-${TABS[nextIndex].id}`);
      if (targetBtn) targetBtn.focus();
    }
  };

  const handleToggleLowBandwidth = () => {
    setState((prev) => {
      const next = !prev.lowBandwidth;
      setStatusMessage(
        next
          ? 'Low-bandwidth text-first view enabled.'
          : 'Standard multi-panel explorer view restored.'
      );
      return { ...prev, lowBandwidth: next };
    });
  };

  const handleSubmitCommunity = (event) => {
    event.preventDefault();
    const res = sanitizeCommunitySubmission(commForm, initialAsOf);
    if (!res.ok) {
      setCommErrors(res.errors);
      setStatusMessage('Please fix the community submission errors.');
      return;
    }
    setCommErrors([]);
    const audit = createAuditEntry({
      actorRole: role,
      action: 'submit_community_note',
      targetId: res.submission.id,
      previousStatus: null,
      nextStatus: res.submission.status,
      note: 'Community observation queued in non-official layer.',
      timestamp: initialAsOf,
    });
    setState((prev) => ({
      ...prev,
      communitySubmissions: [res.submission, ...prev.communitySubmissions],
      reviewQueue: [res.reviewItem, ...prev.reviewQueue],
      auditLog: [audit, ...prev.auditLog],
    }));
    setCommForm({
      targetWorkOrderId: selectedNode?.workOrder?.id || 'wo-pmc-ward12-road',
      category: 'community_correction',
      wardOrCorridor: '',
      summary: '',
      details: '',
      referenceUrl: '',
    });
    const redactionCount = res.submission.redactionsApplied.reduce((s, r) => s + r.count, 0);
    setStatusMessage(
      redactionCount > 0
        ? `Submission ${res.submission.id} placed on sensitive hold with ${redactionCount} PII pattern(s) automatically redacted.`
        : `Community submission ${res.submission.id} queued (unverified).`
    );
  };

  const handleTransitionReview = (itemId, nextStatus) => {
    const target = state.reviewQueue.find((r) => r.id === itemId);
    if (!target) return;
    const result = transitionReviewItem(target, {
      role,
      nextStatus,
      note: (reviewNoteById[itemId] || '').trim(),
      timestamp: initialAsOf,
    });
    if (!result.ok) {
      setStatusMessage(result.error);
      return;
    }
    const audit = createAuditEntry({
      actorRole: role,
      action: 'transition_review_item',
      targetId: itemId,
      previousStatus: target.status,
      nextStatus,
      note: result.item.auditTrail[result.item.auditTrail.length - 1]?.note || '',
      timestamp: initialAsOf,
    });
    setState((prev) => ({
      ...prev,
      reviewQueue: prev.reviewQueue.map((item) => (item.id === itemId ? result.item : item)),
      auditLog: [audit, ...prev.auditLog],
    }));
    setStatusMessage(
      `Review item ${itemId} updated to ${REVIEW_STATUS_LABELS[nextStatus] || nextStatus}.`
    );
  };

  const handleRunSampleIngestion = () => {
    if (!canRunIngestion) {
      setStatusMessage('Editor or Maintainer role preview required to run ingestion batches.');
      return;
    }
    const res = ingestBatch(state.records, SAMPLE_INGESTION_BATCH);
    const audit = createAuditEntry({
      actorRole: role,
      action: 'run_ingestion_batch',
      targetId: `batch-${SAMPLE_INGESTION_BATCH.length}`,
      nextStatus: 'completed',
      note: `Accepted ${res.report.accepted.length}, migrated ${res.report.migrated.length}, superseded ${res.report.superseded.length}, duplicates ${res.report.duplicatesSkipped.length}, rejected ${res.report.rejected.length}.`,
      timestamp: initialAsOf,
    });
    setState((prev) => ({
      ...prev,
      records: res.records,
      auditLog: [audit, ...prev.auditLog],
    }));
    setIngestionReport(res.report);
    setStatusMessage('Validated sample ingestion batch processed.');
  };

  const handleExportJson = () => {
    const payload = buildSafeExportPayload({
      records: state.records,
      communitySubmissions: state.communitySubmissions,
      reviewQueue: state.reviewQueue,
      includeCommunitySubmissions: includeCommunityInExport,
      role,
      exportedAt: initialAsOf,
    });
    const text = JSON.stringify(payload, null, 2);
    setExportPreview(text.slice(0, 2600));
    triggerDownload(
      'public-works-completion-dlp-references.json',
      text,
      'application/json'
    );
    setStatusMessage('Safe JSON disclosure export generated.');
  };

  const handleExportCsv = () => {
    const csv = exportWorkOrdersToCsv(visibleNodes);
    setExportPreview(csv.slice(0, 2600));
    triggerDownload(
      'public-works-completion-dlp-references.csv',
      csv,
      'text/csv;charset=utf-8'
    );
    setStatusMessage('Formula-injection-safe CSV export generated.');
  };

  const handleResetSandbox = () => {
    clearExplorerState();
    const fresh = createInitialState();
    setState(fresh);
    setIngestionReport(null);
    setExportPreview('');
    setStatusMessage('Sandbox state reset to initial illustrative catalog.');
  };

  return (
    <main
      id="main-content"
      className={`pwdlp-explorer ${state.lowBandwidth ? 'pwdlp-low-bandwidth' : ''}`}
    >
      <header className="pwdlp-header">
        <div className="pwdlp-header-top">
          <div>
            <p className="pwdlp-eyebrow">
              Civic-Help-Setu · Schema v{SCHEMA_VERSION} · Issue #5599
            </p>
            <h1>
              Public Works Completion Certificate &amp; Defect Liability Period Disclosure Explorer
            </h1>
            <p className="pwdlp-subtitle">
              Connects public work orders, completion certificates, inspection records,
              defect-liability clauses, and maintenance handover orders into a provenance-aware
              timeline — separating official contract facts, derived calculations, and unverified
              community notes.
            </p>
          </div>
          <div className="pwdlp-controls-box">
            <div>
              <label htmlFor="pwdlp-role-select">Editorial Role Preview</label>
              <select
                id="pwdlp-role-select"
                value={role}
                onChange={(e) => setRole(normalizeRole(e.target.value))}
              >
                {Object.values(ROLES).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="pwdlp-btn"
              aria-pressed={state.lowBandwidth}
              onClick={handleToggleLowBandwidth}
            >
              {state.lowBandwidth ? 'Standard View' : 'Low-Bandwidth View'}
            </button>
            <p className="pwdlp-muted" style={{ margin: 0, fontSize: '0.75rem' }}>
              Client-side preview only. Production deployments require server-verified identity.
            </p>
          </div>
        </div>
      </header>

      <section className="pwdlp-banner pwdlp-banner-scope" aria-label="Out of scope notice">
        <strong>Out of Scope &amp; Non-Determination Notice</strong>
        This explorer performs <strong>no automatic government submissions</strong>, issues{' '}
        <strong>no legal determinations or irregularity verdicts</strong>, and makes{' '}
        <strong>no claim of official endorsement</strong>. Missing completion certificates or
        unavailable records are <strong>not proof of irregularity</strong>. Always verify live
        status on the linked official government portal.
      </section>

      {statusMessage && (
        <div className="pwdlp-banner pwdlp-banner-status" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <section className="pwdlp-kpi-grid" aria-label="Disclosure summary counts">
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.totalWorkOrders}</div>
          <div className="pwdlp-kpi-label">Public Work Orders (Official)</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.certifiedComplete}</div>
          <div className="pwdlp-kpi-label">With Completion Certificate</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.activeDlpContractual}</div>
          <div className="pwdlp-kpi-label">Active DLP (Contract Fact)</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.missingOrPendingCc}</div>
          <div className="pwdlp-kpi-label">Pending / Unlinked CC (Neutral)</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.conflictingProjects}</div>
          <div className="pwdlp-kpi-label">Conflicting Official Claims</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.staleProjects}</div>
          <div className="pwdlp-kpi-label">Stale Disclosures (&gt;90d)</div>
        </div>
        <div className="pwdlp-kpi-card">
          <div className="pwdlp-kpi-value">{graph.kpis.unavailableProjects}</div>
          <div className="pwdlp-kpi-label">Unavailable Sources</div>
        </div>
      </section>

      <nav className="pwdlp-tabs" role="tablist" aria-label="Explorer sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`pwdlp-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`pwdlp-tabpanel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="pwdlp-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.id === 'review'
              ? `${tab.label} (${state.reviewQueue.length})`
              : tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'projects' && (
        <div
          id="pwdlp-tabpanel-projects"
          role="tabpanel"
          aria-labelledby="pwdlp-tab-projects"
        >
          <section className="pwdlp-panel" aria-label="Search and filters">
            <h2>Search &amp; Filter Public Works Disclosures</h2>
            <div className="pwdlp-filter-bar">
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-search">Search work order, CC, ward, or DLP clause</label>
                <input
                  id="pwdlp-search"
                  type="search"
                  value={filters.query}
                  placeholder="e.g. PMC/RD, Ward 85, GCC Clause 17"
                  onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                />
              </div>
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-state">State / Jurisdiction</label>
                <select
                  id="pwdlp-state"
                  value={filters.state}
                  onChange={(e) => setFilters((p) => ({ ...p, state: e.target.value }))}
                >
                  <option value="all">All states</option>
                  {filterOptions.states.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-authority">Authority</label>
                <select
                  id="pwdlp-authority"
                  value={filters.authorityId}
                  onChange={(e) => setFilters((p) => ({ ...p, authorityId: e.target.value }))}
                >
                  <option value="all">All authorities</option>
                  {filterOptions.authorities.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-cc">Completion Certificate</label>
                <select
                  id="pwdlp-cc"
                  value={filters.ccStatus}
                  onChange={(e) => setFilters((p) => ({ ...p, ccStatus: e.target.value }))}
                >
                  <option value="all">All certificate states</option>
                  {filterOptions.ccStatuses.map((s) => (
                    <option key={s} value={s}>
                      {COMPLETION_CERTIFICATE_LABELS[s] || s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-dlp">DLP Status (Contract Fact)</label>
                <select
                  id="pwdlp-dlp"
                  value={filters.dlpStatus}
                  onChange={(e) => setFilters((p) => ({ ...p, dlpStatus: e.target.value }))}
                >
                  <option value="all">All DLP states</option>
                  {filterOptions.dlpStatuses.map((s) => (
                    <option key={s} value={s}>
                      {DLP_CONTRACT_STATUS_LABELS[s] || s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="pwdlp-filter-field">
                <label htmlFor="pwdlp-health">Source Health</label>
                <select
                  id="pwdlp-health"
                  value={filters.healthStatus}
                  onChange={(e) => setFilters((p) => ({ ...p, healthStatus: e.target.value }))}
                >
                  <option value="all">All health states</option>
                  {filterOptions.healthStatuses.map((h) => (
                    <option key={h} value={h}>
                      {HEALTH_STATUS_LABELS[h] || h}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button
                  type="button"
                  className="pwdlp-btn"
                  onClick={() => {
                    setFilters(DEFAULT_FILTERS);
                    setStatusMessage('Filters cleared.');
                  }}
                >
                  Reset Filters
                </button>
              </div>
            </div>

            <div className="pwdlp-table-wrap">
              <table className="pwdlp-table">
                <caption>
                  Linked Public Works Projects ({visibleNodes.length} of {graph.nodes.length})
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Work Order &amp; Jurisdiction</th>
                    <th scope="col">Completion Certificate</th>
                    <th scope="col">Contractual DLP</th>
                    <th scope="col">Maintenance Handover</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleNodes.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        No matching public works records found. Adjust or reset filters.
                      </td>
                    </tr>
                  ) : (
                    visibleNodes.map((node) => {
                      const wo = node.workOrder;
                      const isSelected = selectedNode?.workOrder?.id === wo.id;
                      return (
                        <tr
                          key={wo.id}
                          className={isSelected ? 'pwdlp-row-selected' : undefined}
                        >
                          <td data-label="Work Order">
                            <strong>{wo.title}</strong>
                            <div className="pwdlp-muted">
                              <code>{wo.workOrderNumber}</code> ·{' '}
                              {node.jurisdiction?.wardOrZone || 'Ward unspecified'},{' '}
                              {node.jurisdiction?.state || ''}
                            </div>
                          </td>
                          <td data-label="Completion Certificate">
                            {COMPLETION_CERTIFICATE_LABELS[wo.completionCertificateStatus]}
                          </td>
                          <td data-label="Contractual DLP">
                            {DLP_CONTRACT_STATUS_LABELS[wo.dlpStatusContractFact]}
                          </td>
                          <td data-label="Handover">
                            {HANDOVER_STATUS_LABELS[wo.handoverStatus]}
                          </td>
                          <td data-label="Source Health">
                            <span className={`pwdlp-badge pwdlp-badge-${node.health.status}`}>
                              {HEALTH_STATUS_LABELS[node.health.status]}
                            </span>
                          </td>
                          <td data-label="Last Verified">
                            {formatDate(wo.provenance?.lastVerifiedDate)}
                          </td>
                          <td data-label="Action">
                            <button
                              type="button"
                              className="pwdlp-btn pwdlp-btn-sm"
                              aria-pressed={isSelected}
                              onClick={() => setSelectedWorkOrderId(wo.id)}
                            >
                              {isSelected ? 'Selected' : 'Inspect'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {selectedNode && (
            <section className="pwdlp-panel" aria-label="Selected project disclosure details">
              <div className="pwdlp-inline-actions" style={{ marginBottom: '0.5rem' }}>
                <span className="pwdlp-badge pwdlp-layer-official">
                  {DATA_LAYER_LABELS[selectedNode.workOrder.dataLayer]}
                </span>
                <span className={`pwdlp-badge pwdlp-badge-${selectedNode.health.status}`}>
                  {HEALTH_STATUS_LABELS[selectedNode.health.status]}
                </span>
                <span className="pwdlp-muted">
                  v{selectedNode.workOrder.provenance?.documentVersion} · Last verified{' '}
                  {formatDate(selectedNode.workOrder.provenance?.lastVerifiedDate)}
                </span>
              </div>

              <h2>{selectedNode.workOrder.title}</h2>
              <p className="pwdlp-muted">
                Work Order: <code>{selectedNode.workOrder.workOrderNumber}</code> · Tender:{' '}
                <code>{selectedNode.workOrder.tenderReferenceId || 'Not disclosed'}</code> · Category:{' '}
                {WORK_CATEGORY_LABELS[selectedNode.workOrder.workCategory]} · Contractor:{' '}
                {selectedNode.workOrder.contractorDisplayName || 'Corporate entity not disclosed'}
              </p>

              {selectedNode.derivedTimeline.missingCertificateNeutralNote && (
                <div className="pwdlp-banner pwdlp-banner-neutral">
                  <strong>Missing / Unlinked Completion Certificate (Neutral Disclosure)</strong>
                  {selectedNode.derivedTimeline.missingCertificateNeutralNote}
                </div>
              )}

              {selectedNode.health.status === HEALTH_STATUSES.UNAVAILABLE && (
                <div className="pwdlp-banner pwdlp-banner-unavailable">
                  <strong>Official Source Unavailable or Withdrawn</strong>
                  {selectedNode.health.reason} Missing completion dates, DLP durations, or handover
                  assignments are intentionally left blank rather than guessed.
                </div>
              )}

              {selectedNode.conflicts.length > 0 && (
                <div className="pwdlp-banner pwdlp-banner-conflict">
                  <strong>Data Conflict Detected — Side-by-Side Official Claims</strong>
                  Active official disclosures disagree. Conflicting values are shown side-by-side
                  without automatic resolution and queued for editorial review.
                  {selectedNode.conflicts.map((conflict) => (
                    <div key={conflict.id} style={{ marginTop: '0.6rem' }}>
                      <div>
                        <em>{conflict.label}</em>
                      </div>
                      <div className="pwdlp-split-grid">
                        {conflict.claims.map((claim) => (
                          <div key={claim.recordId} className="pwdlp-card">
                            <strong>{claim.title}</strong>
                            <div>Claimed value: {claim.value}</div>
                            <div className="pwdlp-muted">
                              Published: {formatDate(claim.publishedAt)} · Last verified:{' '}
                              {formatDate(claim.lastVerifiedDate)} · v{claim.documentVersion}
                            </div>
                            <div>{renderSafeUrl(claim.sourceUrl, claim.sourceName)}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {state.lowBandwidth ? (
                <div className="pwdlp-card" aria-label="Low-bandwidth text summary">
                  <span className="pwdlp-badge pwdlp-layer-official">Compact Low-Bandwidth Brief</span>
                  <pre className="pwdlp-brief">{selectedLowBandwidthBrief}</pre>
                </div>
              ) : (
                <div className="pwdlp-split-grid">
                  <article className="pwdlp-card">
                    <span className="pwdlp-badge pwdlp-layer-official">
                      Official Contract Facts
                    </span>
                    <h4>Work Order, Completion &amp; Contractual DLP</h4>
                    <div>
                      <strong>Work Order Status:</strong>{' '}
                      {WORK_ORDER_STATUS_LABELS[selectedNode.workOrder.workOrderStatus]}
                    </div>
                    <div>
                      <strong>Award / Stipulated / Actual Completion:</strong>{' '}
                      {formatDate(selectedNode.workOrder.awardEffectiveDate)} /{' '}
                      {formatDate(selectedNode.workOrder.stipulatedCompletionDate)} /{' '}
                      {formatDate(selectedNode.workOrder.actualCompletionDate)}
                    </div>
                    <div>
                      <strong>Completion Certificate Status:</strong>{' '}
                      {
                        COMPLETION_CERTIFICATE_LABELS[
                          selectedNode.workOrder.completionCertificateStatus
                        ]
                      }
                    </div>
                    <div>
                      <strong>Contractual DLP Status:</strong>{' '}
                      {DLP_CONTRACT_STATUS_LABELS[selectedNode.workOrder.dlpStatusContractFact]}
                    </div>
                    <div>
                      <strong>Contractual Maintenance Handover:</strong>{' '}
                      {HANDOVER_STATUS_LABELS[selectedNode.workOrder.handoverStatus]}
                    </div>
                    <ProvenanceInspector
                      record={selectedNode.workOrder}
                      claimLabel="Work Order"
                    />
                  </article>

                  <article className="pwdlp-card">
                    <span className="pwdlp-badge pwdlp-layer-derived">
                      Derived Timeline (Not Official Fact)
                    </span>
                    <h4>Computed Defect Liability Window &amp; Gap Checks</h4>
                    <div>
                      <strong>Derived DLP Start:</strong>{' '}
                      {selectedNode.derivedTimeline.derivedDlpStartDate || 'Not computed'}
                    </div>
                    <div>
                      <strong>Derived DLP End Estimate:</strong>{' '}
                      {selectedNode.derivedTimeline.computedDlpEndDate || 'Not computed'}
                    </div>
                    <div>
                      <strong>Days Remaining (as of {formatDate(initialAsOf)}):</strong>{' '}
                      {selectedNode.derivedTimeline.daysRemainingInDlp === null
                        ? 'Not computed'
                        : selectedNode.derivedTimeline.daysRemainingInDlp >= 0
                          ? `${selectedNode.derivedTimeline.daysRemainingInDlp} days`
                          : `Elapsed (${Math.abs(selectedNode.derivedTimeline.daysRemainingInDlp)} days past)`}
                    </div>
                    <p className="pwdlp-muted" style={{ margin: '0.4rem 0' }}>
                      {selectedNode.derivedTimeline.derivationBasis}
                    </p>
                    {selectedNode.derivedTimeline.handoverGapNote && (
                      <p className="pwdlp-muted" style={{ margin: '0.25rem 0' }}>
                        <strong>Handover observation:</strong>{' '}
                        {selectedNode.derivedTimeline.handoverGapNote}
                      </p>
                    )}
                  </article>
                </div>
              )}

              <h3>Linked Completion Certificates, Inspections, DLP Clauses &amp; Handovers</h3>
              <div className="pwdlp-split-grid">
                <div className="pwdlp-card">
                  <h4>Completion Certificates ({selectedNode.completionCertificates.length})</h4>
                  {selectedNode.completionCertificates.length === 0 ? (
                    <p className="pwdlp-muted">
                      No completion certificate record linked yet. Absence of a certificate is not
                      proof of irregularity.
                    </p>
                  ) : (
                    selectedNode.completionCertificates.map((cc) => (
                      <div key={cc.id} style={{ marginBottom: '0.65rem' }}>
                        <strong>{cc.certificateNumber}</strong> ({cc.certificateType})
                        <div>
                          Issued: {formatDate(cc.issuedDate)} · Effective completion:{' '}
                          {formatDate(cc.effectiveCompletionDate)}
                        </div>
                        <div className="pwdlp-muted">{cc.certifiedScopeNote}</div>
                        <ProvenanceInspector record={cc} claimLabel="CC" />
                      </div>
                    ))
                  )}
                </div>

                <div className="pwdlp-card">
                  <h4>Inspection Records ({selectedNode.inspectionRecords.length})</h4>
                  {selectedNode.inspectionRecords.length === 0 ? (
                    <p className="pwdlp-muted">No inspection records linked yet.</p>
                  ) : (
                    selectedNode.inspectionRecords.map((insp) => (
                      <div key={insp.id} style={{ marginBottom: '0.65rem' }}>
                        <strong>{insp.inspectionNumber}</strong> —{' '}
                        {INSPECTION_OUTCOME_LABELS[insp.outcome] || insp.outcome}
                        <div>
                          Stage: {insp.inspectionStage.replace(/_/g, ' ')} · Date:{' '}
                          {formatDate(insp.inspectionDate)}
                        </div>
                        <div className="pwdlp-muted">{insp.observationsSummary}</div>
                        <ProvenanceInspector record={insp} claimLabel="Inspection" />
                      </div>
                    ))
                  )}
                </div>

                <div className="pwdlp-card">
                  <h4>Defect Liability Clauses ({selectedNode.defectLiabilityClauses.length})</h4>
                  {selectedNode.defectLiabilityClauses.length === 0 ? (
                    <p className="pwdlp-muted">No DLP clause linked yet.</p>
                  ) : (
                    selectedNode.defectLiabilityClauses.map((dlp) => (
                      <div key={dlp.id} style={{ marginBottom: '0.65rem' }}>
                        <strong>{dlp.clauseReference}</strong>
                        <div>
                          Duration:{' '}
                          {dlp.dlpDurationMonths !== null
                            ? `${dlp.dlpDurationMonths} months`
                            : 'Unavailable'}{' '}
                          · Basis: {dlp.dlpStartBasis}
                        </div>
                        <div className="pwdlp-muted">{dlp.securityDepositRetentionRule}</div>
                        <ProvenanceInspector record={dlp} claimLabel="DLP" />
                      </div>
                    ))
                  )}
                </div>

                <div className="pwdlp-card">
                  <h4>Maintenance Handovers ({selectedNode.maintenanceHandovers.length})</h4>
                  {selectedNode.maintenanceHandovers.length === 0 ? (
                    <p className="pwdlp-muted">No post-completion handover order linked yet.</p>
                  ) : (
                    selectedNode.maintenanceHandovers.map((ho) => (
                      <div key={ho.id} style={{ marginBottom: '0.65rem' }}>
                        <strong>{ho.handoverOrderNumber}</strong> ({ho.handoverPhase})
                        <div>
                          Effective: {formatDate(ho.handoverEffectiveDate)} · Wing:{' '}
                          {ho.maintenanceWingTitle}
                        </div>
                        <div className="pwdlp-muted">{ho.outstandingSnagsNoted}</div>
                        <ProvenanceInspector record={ho} claimLabel="Handover" />
                      </div>
                    ))
                  )}
                </div>
              </div>

              <h3>Provenance-Aware Project Timeline</h3>
              <ul className="pwdlp-timeline">
                {selectedTimeline.map((evt) => (
                  <li key={evt.id}>
                    <div className="pwdlp-timeline-meta">
                      <strong>{formatDate(evt.date)}</strong>
                      <span className={`pwdlp-badge pwdlp-layer-${evt.dataLayer}`}>
                        {DATA_LAYER_LABELS[evt.dataLayer] || evt.dataLayer}
                      </span>
                      <span>{evt.label}</span>
                      <span>v{evt.documentVersion || '1.0.0'}</span>
                      <span>({evt.retrievalStatus})</span>
                    </div>
                    <div>
                      <strong>{evt.title}</strong>
                    </div>
                    <div className="pwdlp-muted">{evt.summary}</div>
                    <div className="pwdlp-muted">
                      Source: {renderSafeUrl(evt.sourceUrl, evt.sourceName || evt.sourceUrl)} · Last
                      verified: {formatDate(evt.lastVerifiedDate)}
                    </div>
                  </li>
                ))}
              </ul>

              {selectedVersionDiff && selectedVersionDiff.hasChanges && (
                <>
                  <h3>
                    Immutable Version History Diff (v{selectedVersionDiff.previousVersion} → v
                    {selectedVersionDiff.currentVersion})
                  </h3>
                  <div className="pwdlp-table-wrap">
                    <table className="pwdlp-table">
                      <caption>Field-level revision history</caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">v{selectedVersionDiff.previousVersion}</th>
                          <th scope="col">v{selectedVersionDiff.currentVersion}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedVersionDiff.changes.map((chg) => (
                          <tr key={chg.field}>
                            <td data-label="Field">
                              <code>{chg.field}</code>
                            </td>
                            <td data-label="Previous">{String(chg.before ?? 'null')}</td>
                            <td data-label="Current">{String(chg.after ?? 'null')}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          )}
        </div>
      )}

      {activeTab === 'jurisdictions' && (
        <section
          id="pwdlp-tabpanel-jurisdictions"
          role="tabpanel"
          aria-labelledby="pwdlp-tab-jurisdictions"
          className="pwdlp-panel"
        >
          <h2>Jurisdiction Relationships &amp; Inter-Agency Maintenance Handovers</h2>
          <p className="pwdlp-muted">
            Every work site is scoped to normalized State / District / ULB / Ward-or-Corridor
            keys (no personal addresses). Authority-to-jurisdiction boundaries and maintenance
            handover transfers are verified explicitly.
          </p>
          <div className="pwdlp-table-wrap">
            <table className="pwdlp-table">
              <caption>Authority Boundaries &amp; Maintenance Responsibility Transfers</caption>
              <thead>
                <tr>
                  <th scope="col">Work Order</th>
                  <th scope="col">Normalized Jurisdiction Key</th>
                  <th scope="col">Work-Site Boundary</th>
                  <th scope="col">Handover Transfers</th>
                  <th scope="col">Citation</th>
                </tr>
              </thead>
              <tbody>
                {graph.nodes.map((node) => (
                  <tr key={node.workOrder.id}>
                    <td data-label="Work Order">
                      <strong>{node.workOrder.workOrderNumber}</strong>
                      <div className="pwdlp-muted">{node.authority?.name}</div>
                    </td>
                    <td data-label="Jurisdiction Key">
                      <code>{node.jurisdiction?.jurisdictionKey}</code>
                      <div className="pwdlp-muted">{node.jurisdiction?.corridorOrAssetArea}</div>
                    </td>
                    <td data-label="Work-Site Boundary">
                      <span
                        className={`pwdlp-badge ${
                          node.jurisdictionCheck.workOrderBoundary.withinBoundary
                            ? 'pwdlp-badge-current'
                            : 'pwdlp-badge-conflicting'
                        }`}
                      >
                        {node.jurisdictionCheck.workOrderBoundary.boundaryStatus}
                      </span>
                      <div className="pwdlp-muted">
                        {node.jurisdictionCheck.workOrderBoundary.reason}
                      </div>
                    </td>
                    <td data-label="Handover Transfers">
                      {node.jurisdictionCheck.handoverBoundaries.length === 0 ? (
                        <span className="pwdlp-muted">No handover order linked</span>
                      ) : (
                        node.jurisdictionCheck.handoverBoundaries.map((hb) => (
                          <div key={hb.handoverId} style={{ marginBottom: '0.35rem' }}>
                            <strong>{hb.handoverOrderNumber}</strong>:{' '}
                            <span
                              className={`pwdlp-badge ${
                                hb.withinBoundary
                                  ? 'pwdlp-badge-current'
                                  : 'pwdlp-badge-conflicting'
                              }`}
                            >
                              {hb.boundaryStatus}
                            </span>
                            <div className="pwdlp-muted">{hb.reason}</div>
                          </div>
                        ))
                      )}
                    </td>
                    <td data-label="Citation">
                      <code>{node.jurisdiction?.geographicBasisDocumentId}</code>
                      <div>
                        {renderSafeUrl(
                          node.jurisdiction?.provenance?.sourceUrl,
                          'Official link'
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'review' && (
        <div
          id="pwdlp-tabpanel-review"
          role="tabpanel"
          aria-labelledby="pwdlp-tab-review"
        >
          <section className="pwdlp-panel" aria-label="Submit community note">
            <h2>Submit Community Observation or Source Correction</h2>
            <p className="pwdlp-muted">
              Stored strictly in the{' '}
              <span className="pwdlp-badge pwdlp-layer-community">
                Community Submission (Unverified)
              </span>{' '}
              layer. Never modifies official contract facts. Emails, Aadhaar, PAN, IFSC, UPI, phone
              numbers, tokens, and labeled/honorific personal names are automatically redacted.
            </p>
            {commErrors.length > 0 && (
              <div className="pwdlp-banner pwdlp-banner-conflict" role="alert">
                <strong>Unable to submit observation</strong>
                {commErrors.map((err) => (
                  <div key={err}>{err}</div>
                ))}
              </div>
            )}
            <form className="pwdlp-form" onSubmit={handleSubmitCommunity}>
              <div className="pwdlp-form-grid">
                <div className="pwdlp-form-field">
                  <label htmlFor="comm-wo">Target Work Order</label>
                  <select
                    id="comm-wo"
                    value={commForm.targetWorkOrderId}
                    onChange={(e) =>
                      setCommForm((p) => ({ ...p, targetWorkOrderId: e.target.value }))
                    }
                  >
                    {graph.nodes.map((n) => (
                      <option key={n.workOrder.id} value={n.workOrder.id}>
                        {n.workOrder.workOrderNumber} — {n.workOrder.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="pwdlp-form-field">
                  <label htmlFor="comm-cat">Observation Category</label>
                  <select
                    id="comm-cat"
                    value={commForm.category}
                    onChange={(e) => setCommForm((p) => ({ ...p, category: e.target.value }))}
                  >
                    <option value="community_correction">Community Observation / Correction</option>
                    <option value="missing_or_unavailable_source">Missing / Broken Source URL</option>
                    <option value="conflict">Conflicting Disclosure Report</option>
                    <option value="stale_record">Stale Data Flag</option>
                  </select>
                </div>
                <div className="pwdlp-form-field">
                  <label htmlFor="comm-ward">Ward / Public Corridor (optional)</label>
                  <input
                    id="comm-ward"
                    type="text"
                    value={commForm.wardOrCorridor}
                    placeholder="e.g. Ward 12 JM Road stretch"
                    onChange={(e) =>
                      setCommForm((p) => ({ ...p, wardOrCorridor: e.target.value }))
                    }
                  />
                </div>
                <div className="pwdlp-form-field">
                  <label htmlFor="comm-url">Reference Notice URL (optional)</label>
                  <input
                    id="comm-url"
                    type="url"
                    value={commForm.referenceUrl}
                    placeholder="https://..."
                    onChange={(e) => setCommForm((p) => ({ ...p, referenceUrl: e.target.value }))}
                  />
                </div>
              </div>
              <div className="pwdlp-form-field">
                <label htmlFor="comm-summary">Short Summary (required, min 10 characters)</label>
                <input
                  id="comm-summary"
                  type="text"
                  value={commForm.summary}
                  placeholder="Describe the missing notice, stale date, or visible site condition"
                  onChange={(e) => setCommForm((p) => ({ ...p, summary: e.target.value }))}
                />
              </div>
              <div className="pwdlp-form-field">
                <label htmlFor="comm-details">
                  Details (avoid personal names, phone numbers, Aadhaar, PAN, or bank info)
                </label>
                <textarea
                  id="comm-details"
                  value={commForm.details}
                  onChange={(e) => setCommForm((p) => ({ ...p, details: e.target.value }))}
                />
              </div>
              <button type="submit" className="pwdlp-btn pwdlp-btn-primary">
                Queue Community Submission
              </button>
            </form>
          </section>

          <section className="pwdlp-panel" aria-label="Editorial review queue">
            <div className="pwdlp-inline-actions" style={{ justifyContent: 'space-between' }}>
              <h2>Editorial Review Queue (Conflicts, Stale Records &amp; Holds)</h2>
              <div className="pwdlp-filter-field" style={{ minWidth: '220px' }}>
                <label htmlFor="rev-cat-filter">Filter queue category</label>
                <select
                  id="rev-cat-filter"
                  value={reviewCategoryFilter}
                  onChange={(e) => setReviewCategoryFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {REVIEW_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {REVIEW_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {!canViewQueue ? (
              <p className="pwdlp-muted">
                Current role (<strong>{ROLE_LABELS[role]}</strong>) can submit community notes
                but cannot inspect the full editorial review queue. Switch to Contributor,
                Editorial Reviewer, Editor, or Maintainer preview to inspect queue workflows.
              </p>
            ) : (
              <div className="pwdlp-table-wrap">
                <table className="pwdlp-table">
                  <caption>Editorial Review Items ({visibleReviewQueue.length})</caption>
                  <thead>
                    <tr>
                      <th scope="col">Item &amp; Category</th>
                      <th scope="col">Target &amp; Summary</th>
                      <th scope="col">Status</th>
                      <th scope="col">Reviewer Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleReviewQueue.map((item) => (
                      <tr key={item.id}>
                        <td data-label="Category">
                          <code>{item.id}</code>
                          <div>
                            <span className="pwdlp-badge pwdlp-layer-derived">
                              {REVIEW_CATEGORY_LABELS[item.category] || item.category}
                            </span>
                          </div>
                        </td>
                        <td data-label="Summary">
                          <strong>{item.summary}</strong>
                          <div className="pwdlp-muted">
                            Work Order: <code>{item.workOrderId}</code>
                          </div>
                          {item.details && <div className="pwdlp-muted">{item.details}</div>}
                        </td>
                        <td data-label="Status">
                          {REVIEW_STATUS_LABELS[item.status] || item.status}
                        </td>
                        <td data-label="Actions">
                          {hasPermission(role, 'triage_review_item') ? (
                            <div>
                              <input
                                type="text"
                                aria-label={`Editorial note for ${item.id}`}
                                placeholder="Review note"
                                value={reviewNoteById[item.id] || ''}
                                onChange={(e) =>
                                  setReviewNoteById((p) => ({
                                    ...p,
                                    [item.id]: e.target.value,
                                  }))
                                }
                                style={{ width: '100%', marginBottom: '0.35rem', padding: '0.35rem' }}
                              />
                              <div className="pwdlp-inline-actions">
                                {canTransitionReview(role, item.status, 'under_review') && (
                                  <button
                                    type="button"
                                    className="pwdlp-btn pwdlp-btn-sm"
                                    onClick={() =>
                                      handleTransitionReview(item.id, 'under_review')
                                    }
                                  >
                                    Under Review
                                  </button>
                                )}
                                {canTransitionReview(role, item.status, 'needs_official_source') && (
                                  <button
                                    type="button"
                                    className="pwdlp-btn pwdlp-btn-sm"
                                    onClick={() =>
                                      handleTransitionReview(item.id, 'needs_official_source')
                                    }
                                  >
                                    Needs Official Source
                                  </button>
                                )}
                                {canTransitionReview(role, item.status, 'verified_for_update') && (
                                  <button
                                    type="button"
                                    className="pwdlp-btn pwdlp-btn-sm pwdlp-btn-primary"
                                    onClick={() =>
                                      handleTransitionReview(item.id, 'verified_for_update')
                                    }
                                  >
                                    Verify Update
                                  </button>
                                )}
                                {canTransitionReview(role, item.status, 'rejected') && (
                                  <button
                                    type="button"
                                    className="pwdlp-btn pwdlp-btn-sm"
                                    onClick={() => handleTransitionReview(item.id, 'rejected')}
                                  >
                                    Reject
                                  </button>
                                )}
                              </div>
                            </div>
                          ) : (
                            <span className="pwdlp-muted">Reviewer role required</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {canViewAuditLog && (
              <>
                <h3>Editorial Audit Trail</h3>
                <div className="pwdlp-table-wrap">
                  <table className="pwdlp-table">
                    <caption>Immutable log of editorial actions</caption>
                    <thead>
                      <tr>
                        <th scope="col">Timestamp</th>
                        <th scope="col">Role</th>
                        <th scope="col">Action</th>
                        <th scope="col">Target</th>
                        <th scope="col">Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {state.auditLog.map((entry) => (
                        <tr key={entry.id}>
                          <td data-label="Time">{formatDate(entry.timestamp)}</td>
                          <td data-label="Role">
                            {ROLE_LABELS[entry.actorRole] || entry.actorRole}
                          </td>
                          <td data-label="Action">{entry.action}</td>
                          <td data-label="Target">
                            <code>{entry.targetId}</code>
                          </td>
                          <td data-label="Note">{entry.note}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {activeTab === 'ingestion' && (
        <section
          id="pwdlp-tabpanel-ingestion"
          role="tabpanel"
          aria-labelledby="pwdlp-tab-ingestion"
          className="pwdlp-panel"
        >
          <h2>Ingestion Adapters, Deduplication &amp; Source Health Monitor</h2>
          <p className="pwdlp-muted">
            Reference timestamp: <code>{graph.healthSummary.asOf}</code> · Traceable official
            records: <strong>{graph.traceability.traceableCount}</strong> /{' '}
            <strong>{graph.traceability.totalOfficialRecords}</strong>
          </p>

          <div className="pwdlp-inline-actions" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="pwdlp-btn pwdlp-btn-primary"
              disabled={!canRunIngestion}
              onClick={handleRunSampleIngestion}
            >
              Run Validated Sample Ingestion Batch
            </button>
            {!canRunIngestion && (
              <span className="pwdlp-muted">
                Requires Editor or Maintainer role preview to run ingestion batches.
              </span>
            )}
          </div>

          {ingestionReport && (
            <div className="pwdlp-banner pwdlp-banner-neutral" role="region" aria-label="Ingestion report">
              <strong>Ingestion Adapter Batch Summary</strong>
              Accepted: {ingestionReport.accepted.length} · Migrated (0.9.0 → {SCHEMA_VERSION}):{' '}
              {ingestionReport.migrated.length} · Superseded:{' '}
              {ingestionReport.superseded.length} · Duplicates Skipped:{' '}
              {ingestionReport.duplicatesSkipped.length} · Rejected:{' '}
              {ingestionReport.rejected.length}
              {ingestionReport.rejected.length > 0 && (
                <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.1rem' }}>
                  {ingestionReport.rejected.map((rej) => (
                    <li key={rej.id}>
                      <code>{rej.id}</code>: {rej.errors.join(' ')}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <div className="pwdlp-table-wrap">
            <table className="pwdlp-table">
              <caption>Official Record Provenance &amp; Source Health Status</caption>
              <thead>
                <tr>
                  <th scope="col">ID</th>
                  <th scope="col">Entity Type</th>
                  <th scope="col">Title / Source</th>
                  <th scope="col">Version</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Health</th>
                  <th scope="col">Traceable</th>
                </tr>
              </thead>
              <tbody>
                {graph.traceability.items.map((item) => {
                  const health = graph.healthSummary.healthById[item.id];
                  return (
                    <tr key={item.id}>
                      <td data-label="ID">
                        <code>{item.id}</code>
                      </td>
                      <td data-label="Type">{item.entityType}</td>
                      <td data-label="Source">
                        {item.title}
                        <div className="pwdlp-muted">
                          {renderSafeUrl(item.sourceUrl, item.sourceUrl)}
                        </div>
                      </td>
                      <td data-label="Version">v{item.documentVersion}</td>
                      <td data-label="Last Verified">{formatDate(item.lastVerifiedDate)}</td>
                      <td data-label="Health">
                        {health && (
                          <span className={`pwdlp-badge pwdlp-badge-${health.status}`}>
                            {HEALTH_STATUS_LABELS[health.status]}
                          </span>
                        )}
                      </td>
                      <td data-label="Traceable">{item.traceable ? 'Yes' : 'Needs Review'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'exports' && (
        <section
          id="pwdlp-tabpanel-exports"
          role="tabpanel"
          aria-labelledby="pwdlp-tab-exports"
          className="pwdlp-panel"
        >
          <h2>Safe Exports, Schema Overview &amp; Maintenance Procedures</h2>
          <p className="pwdlp-muted">
            JSON exports keep official records, derived analyses, and editorial review metadata
            separated and omit unverified community submissions by default. CSV exports neutralize
            formula-injection prefixes (<code>=</code>, <code>+</code>, <code>-</code>,{' '}
            <code>@</code>).
          </p>

          <div style={{ marginBottom: '0.75rem' }}>
            <label>
              <input
                type="checkbox"
                checked={includeCommunityInExport && canExportCommunity}
                disabled={!canExportCommunity}
                onChange={(e) => setIncludeCommunityInExport(e.target.checked)}
              />{' '}
              Include unverified community submissions in JSON export (Editor / Maintainer only)
            </label>
          </div>

          <div className="pwdlp-inline-actions" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="pwdlp-btn pwdlp-btn-primary"
              onClick={handleExportJson}
            >
              Export JSON References
            </button>
            <button type="button" className="pwdlp-btn" onClick={handleExportCsv}>
              Export CSV References
            </button>
            <button
              type="button"
              className="pwdlp-btn"
              onClick={() =>
                triggerDownload(
                  'public-works-low-bandwidth-brief.txt',
                  selectedLowBandwidthBrief,
                  'text/plain;charset=utf-8'
                )
              }
            >
              Download Selected Plain-Text Brief
            </button>
            <button type="button" className="pwdlp-btn" onClick={handleResetSandbox}>
              Reset Sandbox State
            </button>
          </div>

          {exportPreview && (
            <pre className="pwdlp-brief" aria-label="Export preview">
              {exportPreview}
            </pre>
          )}

          <div className="pwdlp-split-grid" style={{ marginTop: '1rem' }}>
            <div className="pwdlp-card">
              <h4>Normalized Schema Entities (v{SCHEMA_VERSION})</h4>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.86rem' }}>
                <li>
                  <code>authority</code>, <code>jurisdiction</code>: Normalized administrative units
                  and boundary links.
                </li>
                <li>
                  <code>work_order</code>, <code>completion_certificate</code>,{' '}
                  <code>inspection_record</code>: Official tender, execution, CC, and QA records.
                </li>
                <li>
                  <code>defect_liability_clause</code>, <code>maintenance_handover</code>: Contract
                  DLP rules and post-completion asset handover orders.
                </li>
                <li>
                  <code>derived_assessment</code> &amp; <code>community</code> layer: Strictly
                  non-official derivations and redacted observations.
                </li>
              </ul>
            </div>
            <div className="pwdlp-card">
              <h4>Maintenance Cadence &amp; Source Limitations</h4>
              <ul style={{ margin: 0, paddingLeft: '1.1rem', fontSize: '0.86rem' }}>
                <li>Staleness threshold: 90 days since last-verified date (warn at 60 days).</li>
                <li>
                  Official portals publish CC, DLP addenda, and handover memos across separate
                  divisions; missing documents never imply irregularity.
                </li>
                <li>
                  Documentation:{' '}
                  <code>docs/issue-5599-public-works-completion-dlp-explorer.md</code>
                </li>
                <li>
                  Local sandbox storage uses <code>localStorage</code> only; no remote submission
                  occurs.
                </li>
              </ul>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
