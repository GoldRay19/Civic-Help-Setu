import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  SAMPLE_PORTAL_EXTRACT_BATCH,
  createInitialBuildingPlanDataset,
} from './dataset.js';
import {
  buildLowBandwidthPlanBrief,
  buildPlanExplorerSnapshot,
  exportPlanExplorerCsv,
  exportPlanExplorerJson,
  filterPlanCases,
} from './explorerEngine.js';
import {
  createPublicSubmission,
  ingestPlanBatch,
  transitionEditorialReviewItem,
} from './ingestion.js';
import {
  PERMISSIONS,
  ROLE_LABELS,
  ROLES,
  WORKFLOW_POLICIES,
  hasPermission,
  normalizeRole,
} from './privacy.js';
import {
  DATA_LAYER_META,
  DATA_LAYERS,
  DOCUMENT_CATEGORY_LABELS,
  HEALTH_STATE_LABELS,
  LIFECYCLE_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  PUBLICATION_PERMISSION_NOTICE,
  diffRecordVersions,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearExplorerOverlay,
  createEmptyExplorerOverlay,
  loadExplorerOverlay,
  saveExplorerOverlay,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'explorer', label: '1. Plan Notices & Timeline' },
  { id: 'revisions', label: '2. Revision Chains & Conditions' },
  { id: 'health', label: '3. Source Health & Ingestion' },
  { id: 'moderation', label: '4. Moderation & Public Notes' },
  { id: 'workflows', label: '5. Exports & Workflows' },
];

const DEFAULT_FILTERS = {
  query: '',
  stateCode: 'all',
  lifecycleState: 'all',
  healthState: 'all',
  documentCategory: 'all',
  dataLayer: 'all',
  includeSuperseded: true,
};

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

function triggerDownload(filename, content, mimeType) {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 400);
}

function SafeGovLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Official URL unavailable</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.OFFICIAL];
  return (
    <span className={`mbpe-badge mbpe-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  return (
    <span className={`mbpe-badge mbpe-badge--${state}`}>
      {HEALTH_STATE_LABELS[state] || state}
    </span>
  );
}

function ProvenanceInspector({ provenance, label = 'Inspect provenance & checksum' }) {
  const [open, setOpen] = useState(false);
  if (!provenance) return null;
  return (
    <div>
      <button
        type="button"
        className="mbpe-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide provenance' : label} (Verified: {provenance.lastVerifiedDate || 'Unverified'})
      </button>
      {open && (
        <div className="mbpe-provenance-box">
          <p>
            <strong>Source:</strong> {provenance.sourceName || 'Not listed'} ·{' '}
            <strong>Ref:</strong>{' '}
            <span className="mbpe-mono">{provenance.referenceNumber || 'UNLINKED'}</span>
          </p>
          <p>
            <strong>Source URL:</strong> <SafeGovLink url={provenance.sourceUrl} />
          </p>
          <p>
            <strong>Published:</strong> {provenance.publishedAt || 'Missing'} ·{' '}
            <strong>Retrieved:</strong> {provenance.retrievedAt || 'Missing'} ·{' '}
            <strong>Last Verified:</strong> {provenance.lastVerifiedDate || 'Unverified'}
          </p>
          <p>
            <strong>Document Version:</strong> v{provenance.documentVersion || '1.0.0'} ·{' '}
            <strong>Retrieval Status:</strong> {provenance.retrievalStatus}
          </p>
          <p>
            <strong>SHA-256 Checksum:</strong>{' '}
            <span className="mbpe-mono">
              {provenance.checksum ||
                provenance.checksumUnavailableReason ||
                'Unavailable'}
            </span>
          </p>
          {provenance.previousChecksum && (
            <p>
              <strong>Previous Version Checksum:</strong>{' '}
              <span className="mbpe-mono">{provenance.previousChecksum}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function VersionDiffInspector({ doc }) {
  const [open, setOpen] = useState(false);
  if (!Array.isArray(doc.archivedHistory) || doc.archivedHistory.length === 0) {
    return null;
  }
  const latestArchived = doc.archivedHistory[doc.archivedHistory.length - 1];
  const diffs = diffRecordVersions(latestArchived, doc);
  return (
    <div>
      <button
        type="button"
        className="mbpe-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open
          ? 'Hide version diff'
          : `Compare v${latestArchived.provenance?.documentVersion} → v${doc.provenance?.documentVersion}`}
      </button>
      {open && (
        <div className="mbpe-provenance-box">
          <p>
            <strong>Archived Prior Snapshot:</strong> v
            {latestArchived.provenance?.documentVersion} (checksum:{' '}
            <span className="mbpe-mono">{latestArchived.provenance?.checksum || 'n/a'}</span>)
          </p>
          {diffs.length === 0 ? (
            <p>No field differences detected.</p>
          ) : (
            <ul>
              {diffs.map((d) => (
                <li key={d.field}>
                  <strong>{d.field}:</strong>{' '}
                  <span className="mbpe-mono">{JSON.stringify(d.before)}</span> →{' '}
                  <span className="mbpe-mono">{JSON.stringify(d.after)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export default function MunicipalBuildingPlanExplorer({
  initialDataset = createInitialBuildingPlanDataset(),
  defaultRole = ROLES.PUBLIC_VIEWER,
}) {
  const [overlay, setOverlay] = useState(() => loadExplorerOverlay());
  const [lowBandwidthMode, setLowBandwidthMode] = useState(
    () => Boolean(loadExplorerOverlay().lowBandwidthMode || detectSaveData()),
  );
  const [activeRole, setActiveRole] = useState(() => normalizeRole(defaultRole));
  const [activeTab, setActiveTab] = useState('explorer');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [statusMessage, setStatusMessage] = useState('');
  const [ingestionReport, setIngestionReport] = useState(null);
  const [includePublicInExport, setIncludePublicInExport] = useState(false);

  const [subForm, setSubForm] = useState({
    planCaseId: initialDataset.planCases?.[0]?.id || '',
    submissionType: 'notice_board_discrepancy',
    referenceUrl: '',
    summary: '',
  });
  const [subError, setSubError] = useState('');

  const tabRefs = useRef([]);

  const mergedDataset = useMemo(() => {
    const baseDocs = initialDataset.documents || [];
    const docMap = new Map(baseDocs.map((d) => [d.id, d]));
    for (const ing of overlay.ingestedDocuments || []) {
      docMap.set(ing.id, ing);
    }

    const baseQueue = initialDataset.reviewQueue || [];
    const queueMap = new Map(baseQueue.map((r) => [r.id, r]));
    for (const item of overlay.reviewQueueOverlay || []) {
      queueMap.set(item.id, item);
    }

    return {
      ...initialDataset,
      documents: Array.from(docMap.values()),
      reviewQueue: Array.from(queueMap.values()),
      publicSubmissions: [
        ...(initialDataset.publicSubmissions || []),
        ...(overlay.publicSubmissions || []),
      ],
    };
  }, [initialDataset, overlay]);

  const snapshot = useMemo(
    () => buildPlanExplorerSnapshot(mergedDataset),
    [mergedDataset],
  );

  const filteredCases = useMemo(
    () => filterPlanCases(snapshot.cases, filters),
    [snapshot.cases, filters],
  );

  const lowBandwidthBriefs = useMemo(
    () => buildLowBandwidthPlanBrief(filteredCases, snapshot.referenceDate),
    [filteredCases, snapshot.referenceDate],
  );

  const stateOptions = useMemo(
    () => Array.from(new Set(snapshot.cases.map((c) => c.location?.stateCode).filter(Boolean))).sort(),
    [snapshot.cases],
  );

  const canViewQueue = hasPermission(activeRole, PERMISSIONS.VIEW_REVIEW_QUEUE);
  const canTriage = hasPermission(activeRole, PERMISSIONS.TRIAGE_REVIEW_ITEM);
  const canVerify = hasPermission(activeRole, PERMISSIONS.VERIFY_REVIEW_ITEM);
  const canResolve = hasPermission(activeRole, PERMISSIONS.RESOLVE_REVIEW_ITEM);
  const canIngest = hasPermission(activeRole, PERMISSIONS.RUN_INGESTION_BATCH);
  const canExportSubmissions = hasPermission(activeRole, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);

  function updateOverlayAndSave(updater, msg) {
    setOverlay((prev) => {
      const next = updater(prev);
      saveExplorerOverlay(next);
      return next;
    });
    if (msg) setStatusMessage(msg);
  }

  function handleToggleLowBandwidth() {
    const nextValue = !lowBandwidthMode;
    setLowBandwidthMode(nextValue);
    updateOverlayAndSave(
      (prev) => ({ ...prev, lowBandwidthMode: nextValue }),
      `Low-Bandwidth Mode ${nextValue ? 'enabled' : 'disabled'}.`,
    );
  }

  function handleResetSandbox() {
    clearExplorerOverlay();
    setOverlay(createEmptyExplorerOverlay());
    setLowBandwidthMode(detectSaveData());
    setIngestionReport(null);
    setIncludePublicInExport(false);
    setStatusMessage('Local browser overlay cleared.');
  }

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
    try {
      const { dataset: updated, report } = ingestPlanBatch(
        mergedDataset,
        SAMPLE_PORTAL_EXTRACT_BATCH,
        { actorRole: activeRole, sourceAdapter: 'portal_extract' },
      );
      const updatedDocIds = new Set([
        ...report.accepted.map((d) => d.id),
        ...report.archivedUpdates.map((d) => d.id),
      ]);
      const newlyIngested = updated.documents.filter((d) => updatedDocIds.has(d.id));
      setIngestionReport(report);
      updateOverlayAndSave(
        (prev) => {
          const docMap = new Map((prev.ingestedDocuments || []).map((d) => [d.id, d]));
          newlyIngested.forEach((d) => docMap.set(d.id, d));
          const revMap = new Map((prev.reviewQueueOverlay || []).map((r) => [r.id, r]));
          report.reviewQueueAdditions.forEach((r) => revMap.set(r.id, r));
          return {
            ...prev,
            ingestedDocuments: Array.from(docMap.values()),
            reviewQueueOverlay: Array.from(revMap.values()),
          };
        },
        `Portal ingestion finished: ${report.accepted.length} new, ${report.archivedUpdates.length} archived update(s), ${report.skippedDuplicates.length} duplicate(s) skipped.`,
      );
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  function handlePublicSubmissionSubmit(event) {
    event.preventDefault();
    setSubError('');
    try {
      const targetCase = snapshot.cases.find((c) => c.id === subForm.planCaseId);
      const { submission, reviewItem } = createPublicSubmission(
        {
          planCaseId: subForm.planCaseId,
          authorityId: targetCase?.authority?.id || '',
          submissionType: subForm.submissionType,
          referenceUrl: subForm.referenceUrl,
          summary: subForm.summary,
          actorRole: activeRole,
        },
        mergedDataset,
      );
      updateOverlayAndSave(
        (prev) => ({
          ...prev,
          publicSubmissions: [...(prev.publicSubmissions || []), submission],
          reviewQueueOverlay: [...(prev.reviewQueueOverlay || []), reviewItem],
          auditTrail: [...(prev.auditTrail || []), ...reviewItem.auditTrail],
        }),
        submission.hadSensitiveContent
          ? 'Public observation placed on sensitive redaction hold with personal identifiers masked.'
          : 'Public observation saved separately and queued for editorial review.',
      );
      setSubForm((prev) => ({ ...prev, summary: '', referenceUrl: '' }));
    } catch (err) {
      setSubError(err.message);
    }
  }

  function handleModerateItem(item, toStatus, { redactionConfirmed = false } = {}) {
    try {
      const nextItem = transitionEditorialReviewItem({
        reviewItem: item,
        toStatus,
        actorRole: activeRole,
        redactionConfirmed,
        reason: `Moderator (${ROLE_LABELS[activeRole]}) moved item to ${toStatus}.`,
      });
      const latestAudit = nextItem.auditTrail[nextItem.auditTrail.length - 1];
      updateOverlayAndSave(
        (prev) => {
          const map = new Map((prev.reviewQueueOverlay || []).map((r) => [r.id, r]));
          map.set(nextItem.id, nextItem);
          return {
            ...prev,
            reviewQueueOverlay: Array.from(map.values()),
            auditTrail: [...(prev.auditTrail || []), latestAudit],
          };
        },
        `Review item ${item.id} moved to "${toStatus}".`,
      );
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  function handleDownloadJson() {
    try {
      const bundle = exportPlanExplorerJson(snapshot, {
        publicSubmissions: mergedDataset.publicSubmissions,
        includePublicSubmissions: includePublicInExport && canExportSubmissions,
        role: activeRole,
      });
      triggerDownload(
        'municipal-building-plan-history-export.json',
        JSON.stringify(bundle, null, 2),
        'application/json;charset=utf-8',
      );
      setStatusMessage('Provenance-preserving JSON export prepared.');
    } catch (err) {
      setStatusMessage(err.message);
    }
  }

  function handleDownloadCsv() {
    const csv = exportPlanExplorerCsv(snapshot);
    triggerDownload(
      'municipal-building-plan-history-export.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setStatusMessage('Formula-safe CSV export prepared with source references and disclaimers.');
  }

  const combinedAuditTrail = useMemo(() => {
    const fromQueue = (mergedDataset.reviewQueue || []).flatMap((r) =>
      (r.auditTrail || []).map((entry, idx) => ({
        ...entry,
        reviewId: r.id,
        key: `${r.id}-${idx}-${entry.timestamp}`,
      })),
    );
    return fromQueue.slice(-12).reverse();
  }, [mergedDataset.reviewQueue]);

  return (
    <div className={`mbpe-root${lowBandwidthMode ? ' mbpe-low-bandwidth' : ''}`}>
      <a className="mbpe-skip-link" href="#mbpe-main-content">
        Skip to building plan explorer content
      </a>

      <nav aria-label="Breadcrumb">
        <Link className="mbpe-back-link" to="/learn">
          ← Back to Learn directory
        </Link>
      </nav>

      <header className="mbpe-header">
        <div className="mbpe-header-row">
          <div>
            <p className="mbpe-kicker">Civic Transparency Workspace · Issue #5611</p>
            <h1>Public Municipal Building Plan Approval Notice &amp; Revision History Explorer</h1>
            <p className="mbpe-lead">
              Trace whether a publicly disclosed municipal building plan approval has been revised,
              renewed, or superseded by later notices — linking every record to its issuing municipal
              authority, effective period, inspection summary, and authority-issued conditions where
              publication is permitted.
            </p>
          </div>
          <div className="mbpe-toolbar">
            <div className="mbpe-field">
              <label htmlFor="mbpe-role-select">Sandbox Role</label>
              <select
                id="mbpe-role-select"
                value={activeRole}
                onChange={(e) => setActiveRole(normalizeRole(e.target.value))}
              >
                {Object.values(ROLES).map((roleKey) => (
                  <option key={roleKey} value={roleKey}>
                    {ROLE_LABELS[roleKey]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className={`mbpe-btn${lowBandwidthMode ? ' mbpe-btn--active' : ''}`}
              aria-pressed={lowBandwidthMode}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {lowBandwidthMode ? 'ON' : 'OFF'}
            </button>
            <button type="button" className="mbpe-btn" onClick={handleResetSandbox}>
              Reset Local Overlay
            </button>
          </div>
        </div>

        <div className="mbpe-banner mbpe-banner--warn" role="note">
          <strong>Non-Determination &amp; Out-of-Scope Boundary:</strong> {OUT_OF_SCOPE_NOTICE}
        </div>
        <div className="mbpe-banner" role="note">
          <strong>Publication-Permitted Disclosure:</strong> {PUBLICATION_PERMISSION_NOTICE}
        </div>

        <div className="mbpe-layer-legend" aria-label="Data layer separation legend">
          {Object.values(DATA_LAYER_META).map((layer) => (
            <div key={layer.id} className="mbpe-card">
              <div className="mbpe-badge-row">
                <LayerBadge layer={layer.id} />
              </div>
              <p style={{ margin: 0, fontSize: '0.86rem' }}>{layer.description}</p>
            </div>
          ))}
        </div>
      </header>

      <section className="mbpe-kpi-grid" aria-label="Dataset summary metrics">
        <div className="mbpe-kpi">
          <span className="mbpe-kpi-label">Disclosed Plan Cases</span>
          <span className="mbpe-kpi-value">{snapshot.kpis.totalCases}</span>
        </div>
        <div className="mbpe-kpi">
          <span className="mbpe-kpi-label">Linked Official Notices</span>
          <span className="mbpe-kpi-value">{snapshot.kpis.totalDocuments}</span>
        </div>
        <div className="mbpe-kpi">
          <span className="mbpe-kpi-label">Superseded Notices Visible</span>
          <span className="mbpe-kpi-value">{snapshot.kpis.supersededDocumentsCount}</span>
        </div>
        <div className="mbpe-kpi">
          <span className="mbpe-kpi-label">Conflicting Disclosures</span>
          <span className="mbpe-kpi-value">{snapshot.kpis.conflictingCasesCount}</span>
        </div>
        <div className="mbpe-kpi">
          <span className="mbpe-kpi-label">Stale / Unavailable Cases</span>
          <span className="mbpe-kpi-value">
            {snapshot.kpis.staleCasesCount + snapshot.kpis.unavailableCasesCount}
          </span>
        </div>
      </section>

      <div
        className="mbpe-tablist"
        role="tablist"
        aria-label="Municipal building plan explorer sections"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            type="button"
            role="tab"
            id={`mbpe-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`mbpe-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="mbpe-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <p className="mbpe-status-live" role="status" aria-live="polite">
        {statusMessage ||
          `Reference date: ${snapshot.referenceDate} · Active role: ${ROLE_LABELS[activeRole]} · Showing ${filteredCases.length} of ${snapshot.cases.length} plan cases`}
      </p>

      <main id="mbpe-main-content" tabIndex={-1}>
        {activeTab === 'explorer' && (
          <section
            id="mbpe-panel-explorer"
            role="tabpanel"
            aria-labelledby="mbpe-tab-explorer"
          >
            <div className="mbpe-card">
              <h2>Filter Public Building Plan Records</h2>
              <div className="mbpe-filter-grid">
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-query">Search Case, Ward, or Notice Ref</label>
                  <input
                    id="mbpe-filter-query"
                    type="search"
                    value={filters.query}
                    placeholder="e.g. PMC/BP, Kothrud, BBMP..."
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, query: e.target.value }))
                    }
                  />
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-state">State</label>
                  <select
                    id="mbpe-filter-state"
                    value={filters.stateCode}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, stateCode: e.target.value }))
                    }
                  >
                    <option value="all">All states</option>
                    {stateOptions.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-lifecycle">Approval Lifecycle Status</label>
                  <select
                    id="mbpe-filter-lifecycle"
                    value={filters.lifecycleState}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, lifecycleState: e.target.value }))
                    }
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(LIFECYCLE_STATE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-health">Source Health</label>
                  <select
                    id="mbpe-filter-health"
                    value={filters.healthState}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, healthState: e.target.value }))
                    }
                  >
                    <option value="all">All health states</option>
                    {Object.entries(HEALTH_STATE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-category">Notice Category</label>
                  <select
                    id="mbpe-filter-category"
                    value={filters.documentCategory}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, documentCategory: e.target.value }))
                    }
                  >
                    <option value="all">All notice categories</option>
                    {Object.entries(DOCUMENT_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-filter-layer">Data Layer</label>
                  <select
                    id="mbpe-filter-layer"
                    value={filters.dataLayer}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, dataLayer: e.target.value }))
                    }
                  >
                    <option value="all">All data layers</option>
                    <option value={DATA_LAYERS.OFFICIAL}>Official Records</option>
                    <option value={DATA_LAYERS.DERIVED}>Derived Indicators</option>
                    <option value={DATA_LAYERS.PUBLIC_SUBMISSION}>
                      Cases with Public Notes
                    </option>
                  </select>
                </div>
              </div>
              <div className="mbpe-toolbar">
                <label className="mbpe-checkbox-row" htmlFor="mbpe-toggle-superseded">
                  <input
                    id="mbpe-toggle-superseded"
                    type="checkbox"
                    checked={filters.includeSuperseded}
                    onChange={(e) =>
                      setFilters((prev) => ({
                        ...prev,
                        includeSuperseded: e.target.checked,
                      }))
                    }
                  />
                  Keep superseded notices visible in timelines
                </label>
                <button
                  type="button"
                  className="mbpe-btn"
                  onClick={() => setFilters(DEFAULT_FILTERS)}
                >
                  Reset Filters
                </button>
              </div>
            </div>

            {lowBandwidthMode ? (
              <div className="mbpe-card">
                <h2>Compact Low-Bandwidth Disclosure Digest</h2>
                <p>
                  Showing concise text summaries for slow connections. Switch off Low-Bandwidth Mode
                  for full multi-card views.
                </p>
                <ul>
                  {lowBandwidthBriefs.map((brief) => (
                    <li key={brief.caseId} style={{ marginBottom: '0.8rem' }}>
                      <strong>{brief.caseNumber}</strong> — {brief.projectTitle} (
                      {brief.authorityName})
                      <br />
                      <span>
                        Status: {brief.lifecycleLabel} · Health: {brief.healthLabel} · Last
                        Verified: {brief.latestVerifiedDate} · Superseded Notices:{' '}
                        {brief.supersededCount}
                      </span>
                      <br />
                      <span className="mbpe-mono">{brief.noticeSummary}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              filteredCases.map((planCase) => (
                <article key={planCase.id} className="mbpe-card">
                  <div className="mbpe-badge-row">
                    <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                    <HealthBadge state={planCase.aggregateHealth} />
                    <span className="mbpe-badge mbpe-badge--official">
                      {planCase.lifecycleLabel}
                    </span>
                    {planCase.supersededDocuments.length > 0 && (
                      <span className="mbpe-badge mbpe-badge--superseded">
                        {planCase.supersededDocuments.length} Superseded Notice(s) Retained
                      </span>
                    )}
                  </div>

                  <h3>
                    {planCase.caseNumber} — {planCase.projectTitle}
                  </h3>
                  <p>
                    <strong>Issuing Authority:</strong>{' '}
                    {planCase.authority?.name || 'Unlinked Authority'} (
                    <SafeGovLink
                      url={planCase.authority?.portalUrl}
                      label={planCase.authority?.shortCode || 'Official Portal'}
                    />
                    )
                  </p>
                  <p>
                    <strong>Location Disclosure:</strong> {planCase.location?.ulbName} ·{' '}
                    {planCase.location?.wardOrZone} · {planCase.location?.surveyOrPlotReference} ·{' '}
                    <em>{planCase.location?.landUseZone}</em>
                  </p>
                  <p>
                    <strong>Disclosed Scale:</strong> {planCase.proposedFloorsOrScale} ·{' '}
                    <strong>Latest Verified:</strong> {planCase.latestVerifiedDate || 'Unverified'}
                  </p>

                  {planCase.hasConflict && planCase.conflictDetails && (
                    <div className="mbpe-banner mbpe-banner--danger" role="alert">
                      <strong>Data Conflict Detected (Displayed Side-by-Side):</strong>{' '}
                      {planCase.conflictDetails.reason}
                      <div className="mbpe-conflict-grid">
                        {planCase.conflictDetails.documents.map((doc) => (
                          <div key={doc.id} className="mbpe-provenance-box">
                            <p>
                              <strong>{doc.approvalNumber}</strong> ({doc.revisionSequence})
                            </p>
                            <p>{doc.sanctionedScaleSummary}</p>
                            <p>
                              Source: {doc.provenance?.sourceName} · Verified:{' '}
                              {doc.provenance?.lastVerifiedDate}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {planCase.hasUnavailable && (
                    <div className="mbpe-banner mbpe-banner--warn" role="status">
                      <strong>Source Unavailable / Missing Notice:</strong> One or more linked
                      notices could not be retrieved from the municipal portal. Prior reference
                      metadata is shown neutrally without inferring floors, conditions, or legality.
                    </div>
                  )}

                  {planCase.hasStale && (
                    <div className="mbpe-banner mbpe-banner--warn" role="status">
                      <strong>Stale Data / Expired Effective Period:</strong> Verification age
                      exceeds 90 days. Absence of a linked renewal notice does not determine
                      building legality.
                    </div>
                  )}

                  <div className="mbpe-provenance-box">
                    <div className="mbpe-badge-row">
                      <LayerBadge layer={DATA_LAYERS.DERIVED} />
                      <span>
                        <strong>Computed Timeline Summary (Not Official Fact)</strong>
                      </span>
                    </div>
                    {planCase.derivedIndicators.estimateStatus === 'computed' ? (
                      <p style={{ margin: '0.35rem 0 0' }}>
                        Notices Linked: {planCase.derivedIndicators.totalNoticesCount} · Revisions/Renewals:{' '}
                        {planCase.derivedIndicators.revisionCount} · Superseded Retained:{' '}
                        {planCase.derivedIndicators.supersededCount} · Inspections/CC:{' '}
                        {planCase.derivedIndicators.inspectionCount} · Permitted Conditions:{' '}
                        {planCase.derivedIndicators.permittedConditionsCount}
                      </p>
                    ) : (
                      <p style={{ margin: '0.35rem 0 0' }}>
                        <strong>Derived Indicators Withheld:</strong>{' '}
                        {planCase.derivedIndicators.withheldReason}
                      </p>
                    )}
                  </div>

                  {planCase.periods.length > 0 && (
                    <div style={{ marginTop: '0.75rem' }}>
                      <strong>Effective Periods:</strong>
                      <ul>
                        {planCase.periods.map((period) => (
                          <li key={period.id}>
                            {period.periodKind}: {period.effectiveFrom} to{' '}
                            {period.effectiveTo || 'Open'} ({period.evaluation.status}) —{' '}
                            {period.extensionRef}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <h4 style={{ marginTop: '0.9rem', marginBottom: '0.3rem' }}>
                    Public-Record Approval &amp; Revision Timeline
                  </h4>
                  <ol className="mbpe-timeline">
                    {planCase.visibleTimeline.map((doc) => (
                      <li
                        key={doc.id}
                        className={`mbpe-timeline-item${
                          doc.isSuperseded ? ' mbpe-timeline-item--superseded' : ''
                        }`}
                      >
                        <div className="mbpe-badge-row">
                          <LayerBadge layer={doc.dataLayer} />
                          <HealthBadge state={doc.health.status} />
                          <span className="mbpe-badge mbpe-badge--official">
                            {DOCUMENT_CATEGORY_LABELS[doc.documentCategory] || doc.documentCategory}
                          </span>
                          {doc.isSuperseded && (
                            <span className="mbpe-badge mbpe-badge--superseded">
                              Superseded by {doc.supersededByApprovalNumber || doc.supersededByDocumentId}
                            </span>
                          )}
                          {!doc.publicationPermitted && (
                            <span className="mbpe-badge mbpe-badge--review_due_soon">
                              Publication Restricted (Summary Metadata Only)
                            </span>
                          )}
                        </div>
                        <p style={{ margin: '0.25rem 0' }}>
                          <strong>{doc.approvalNumber}</strong> · {doc.title} ({doc.revisionSequence})
                        </p>
                        <p style={{ margin: '0.2rem 0', fontSize: '0.9rem' }}>
                          <strong>Authority:</strong> {doc.authorityName} ·{' '}
                          <strong>Published:</strong> {doc.provenance?.publishedAt} ·{' '}
                          <strong>Last Verified:</strong> {doc.provenance?.lastVerifiedDate}
                        </p>
                        {doc.sanctionedScaleSummary && (
                          <p style={{ margin: '0.25rem 0' }}>{doc.sanctionedScaleSummary}</p>
                        )}
                        {!doc.publicationPermitted && doc.publicationRestrictionNote && (
                          <p style={{ margin: '0.25rem 0', fontStyle: 'italic' }}>
                            {doc.publicationRestrictionNote}
                          </p>
                        )}
                        {doc.inspectionSummary && (
                          <p style={{ margin: '0.25rem 0' }}>
                            <strong>Inspection Summary ({doc.inspectionOutcome || 'Recorded'}):</strong>{' '}
                            {doc.inspectionSummary}
                          </p>
                        )}
                        {Array.isArray(doc.issuedConditions) && doc.issuedConditions.length > 0 && (
                          <div>
                            <strong>Authority-Issued Conditions:</strong>
                            <ul>
                              {doc.issuedConditions.map((cond, idx) => (
                                <li key={`${doc.id}-cond-${idx}`}>
                                  <span className="mbpe-mono">{cond.clauseRef}</span>:{' '}
                                  {cond.titleOnly}
                                  {doc.publicationPermitted && cond.detail ? ` — ${cond.detail}` : ''}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <div className="mbpe-toolbar" style={{ marginTop: '0.45rem' }}>
                          <ProvenanceInspector provenance={doc.provenance} />
                          <VersionDiffInspector doc={doc} />
                        </div>
                      </li>
                    ))}
                  </ol>
                </article>
              ))
            )}

            <div className="mbpe-card">
              <div className="mbpe-table-wrap">
                <table className="mbpe-table">
                  <caption>
                    Accessible Municipal Building Plan Notice Registry ({filteredCases.length} case
                    {filteredCases.length === 1 ? '' : 's'})
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Case Ref</th>
                      <th scope="col">Issuing Authority</th>
                      <th scope="col">Ward / Plot Disclosure</th>
                      <th scope="col">Lifecycle Status</th>
                      <th scope="col">Superseded Retained</th>
                      <th scope="col">Last Verified</th>
                      <th scope="col">Source Health</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCases.map((c) => (
                      <tr key={c.id}>
                        <th scope="row" data-label="Case Ref">
                          {c.caseNumber}
                        </th>
                        <td data-label="Issuing Authority">
                          {c.authority?.name || 'Unlinked Authority'}
                        </td>
                        <td data-label="Ward / Plot Disclosure">
                          {c.location?.wardOrZone} ({c.location?.surveyOrPlotReference})
                        </td>
                        <td data-label="Lifecycle Status">{c.lifecycleLabel}</td>
                        <td data-label="Superseded Retained">
                          {c.supersededDocuments.length}
                        </td>
                        <td data-label="Last Verified">{c.latestVerifiedDate || 'Unverified'}</td>
                        <td data-label="Source Health">{c.healthLabel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'revisions' && (
          <section
            id="mbpe-panel-revisions"
            role="tabpanel"
            aria-labelledby="mbpe-tab-revisions"
          >
            <div className="mbpe-card">
              <h2>Revision Chains, Superseded Links &amp; Authority Conditions</h2>
              <p>
                Every revision, renewal, inspection summary, and condition notice remains linked to
                its issuing municipal authority and effective period.
              </p>
              <div className="mbpe-table-wrap">
                <table className="mbpe-table">
                  <caption>Complete Notice Lineage &amp; Publication Permissions</caption>
                  <thead>
                    <tr>
                      <th scope="col">Notice Ref</th>
                      <th scope="col">Authority</th>
                      <th scope="col">Category &amp; Sequence</th>
                      <th scope="col">Supersession Link</th>
                      <th scope="col">Effective Window</th>
                      <th scope="col">Publication Scope</th>
                      <th scope="col">Last Verified</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.cases.flatMap((c) =>
                      c.timeline.map((doc) => (
                        <tr key={doc.id}>
                          <th scope="row" data-label="Notice Ref">
                            {doc.approvalNumber}
                          </th>
                          <td data-label="Authority">{doc.authorityName}</td>
                          <td data-label="Category & Sequence">
                            {DOCUMENT_CATEGORY_LABELS[doc.documentCategory]} · {doc.revisionSequence}
                          </td>
                          <td data-label="Supersession Link">
                            {doc.isSuperseded
                              ? `Superseded by ${doc.supersededByApprovalNumber || doc.supersededByDocumentId}`
                              : doc.supersedesDocumentId
                                ? `Supersedes ${doc.supersedesDocumentId}`
                                : 'Standalone / Current'}
                          </td>
                          <td data-label="Effective Window">
                            {doc.effectivePeriod
                              ? `${doc.effectivePeriod.effectiveFrom} to ${doc.effectivePeriod.effectiveTo || 'Open'} (${doc.effectivePeriod.evaluation.status})`
                              : 'Not linked'}
                          </td>
                          <td data-label="Publication Scope">
                            {doc.publicationPermitted ? 'Public Permitted' : 'Restricted Metadata Only'}
                          </td>
                          <td data-label="Last Verified">
                            {doc.provenance?.lastVerifiedDate || 'Unverified'}
                          </td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {activeTab === 'health' && (
          <section
            id="mbpe-panel-health"
            role="tabpanel"
            aria-labelledby="mbpe-tab-health"
          >
            <div className="mbpe-card">
              <h2>Source-Health Checks &amp; Portal Extract Ingestion</h2>
              <p>
                Health states are prioritized as Missing Provenance → Conflicting → Unavailable →
                Stale (&gt;90d) → Review Due Soon (61–90d) → Verified &amp; Current.
              </p>
              <ul>
                {Object.entries(snapshot.healthSummary.counts).map(([state, count]) => (
                  <li key={state}>
                    <strong>{HEALTH_STATE_LABELS[state] || state}:</strong> {count} notice(s)
                  </li>
                ))}
              </ul>
              <p>
                <strong>Expired Sanction Periods Detected:</strong>{' '}
                {snapshot.healthSummary.expiredPeriodIds.length}
              </p>

              <div className="mbpe-toolbar" style={{ marginTop: '0.85rem' }}>
                <button
                  type="button"
                  className="mbpe-btn mbpe-btn--primary"
                  disabled={!canIngest}
                  onClick={handleRunSampleIngestion}
                >
                  Run Sample Municipal Portal Ingestion Batch
                </button>
                {!canIngest && (
                  <span>
                    Role &ldquo;{ROLE_LABELS[activeRole]}&rdquo; cannot execute batch ingestion
                    (requires Editor or Maintainer).
                  </span>
                )}
              </div>

              {ingestionReport && (
                <div className="mbpe-provenance-box" style={{ marginTop: '0.85rem' }}>
                  <p>
                    <strong>Ingestion Result:</strong> Accepted: {ingestionReport.accepted.length} ·
                    Archived Updates: {ingestionReport.archivedUpdates.length} · Skipped Duplicates:{' '}
                    {ingestionReport.skippedDuplicates.length} · Quarantined Collisions:{' '}
                    {ingestionReport.quarantinedCollisions.length} · Rejected Regressions:{' '}
                    {ingestionReport.rejectedRegressions.length}
                  </p>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'moderation' && (
          <section
            id="mbpe-panel-moderation"
            role="tabpanel"
            aria-labelledby="mbpe-tab-moderation"
          >
            <div className="mbpe-card">
              <div className="mbpe-badge-row">
                <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
                <span>Isolated Resident &amp; Civic Observations</span>
              </div>
              <h2>Submit a Public Observation (Separated from Official Records)</h2>
              <p>
                Report a broken municipal link, site display-board mismatch, or missing revision
                notice. Personal contacts, names, Aadhaar, PAN, and phone numbers are automatically
                redacted and held for review.
              </p>
              <form onSubmit={handlePublicSubmissionSubmit}>
                <div className="mbpe-filter-grid">
                  <div className="mbpe-field">
                    <label htmlFor="mbpe-sub-case">Target Building Plan Case</label>
                    <select
                      id="mbpe-sub-case"
                      value={subForm.planCaseId}
                      onChange={(e) =>
                        setSubForm((prev) => ({ ...prev, planCaseId: e.target.value }))
                      }
                    >
                      {snapshot.cases.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.caseNumber} ({c.authority?.shortCode})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mbpe-field">
                    <label htmlFor="mbpe-sub-type">Observation Type</label>
                    <select
                      id="mbpe-sub-type"
                      value={subForm.submissionType}
                      onChange={(e) =>
                        setSubForm((prev) => ({ ...prev, submissionType: e.target.value }))
                      }
                    >
                      <option value="notice_board_discrepancy">
                        Site Notice Board Discrepancy
                      </option>
                      <option value="broken_portal_link">Broken Municipal Portal URL</option>
                      <option value="missing_revision_or_renewal">
                        Missing Revision or Renewal Reference
                      </option>
                    </select>
                  </div>
                  <div className="mbpe-field">
                    <label htmlFor="mbpe-sub-url">Official Reference URL (Optional)</label>
                    <input
                      id="mbpe-sub-url"
                      type="url"
                      value={subForm.referenceUrl}
                      placeholder="https://pmc.gov.in/..."
                      onChange={(e) =>
                        setSubForm((prev) => ({ ...prev, referenceUrl: e.target.value }))
                      }
                    />
                  </div>
                </div>
                <div className="mbpe-field">
                  <label htmlFor="mbpe-sub-summary">Observation Summary (No Personal Data)</label>
                  <textarea
                    id="mbpe-sub-summary"
                    rows={3}
                    value={subForm.summary}
                    onChange={(e) =>
                      setSubForm((prev) => ({ ...prev, summary: e.target.value }))
                    }
                    placeholder="Describe the notice discrepancy or official link issue without names or phone numbers..."
                  />
                </div>
                {subError && (
                  <p className="mbpe-banner mbpe-banner--danger" role="alert">
                    {subError}
                  </p>
                )}
                <div style={{ marginTop: '0.75rem' }}>
                  <button type="submit" className="mbpe-btn mbpe-btn--primary">
                    Submit Public Note for Moderation
                  </button>
                </div>
              </form>

              <h3 style={{ marginTop: '1rem' }}>
                Public Submissions ({mergedDataset.publicSubmissions.length})
              </h3>
              <ul>
                {mergedDataset.publicSubmissions.map((sub) => (
                  <li key={sub.id} style={{ marginBottom: '0.45rem' }}>
                    <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />{' '}
                    <strong>[{sub.status}]</strong> {sub.summary}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mbpe-card">
              <h2>Editorial Review &amp; Conflict Moderation Queue</h2>
              {!canViewQueue ? (
                <p>
                  Current role &ldquo;{ROLE_LABELS[activeRole]}&rdquo; cannot inspect the
                  moderation queue or audit trail. Switch Sandbox Role to Reviewer or Editor to
                  test moderation permissions.
                </p>
              ) : (
                <>
                  {mergedDataset.reviewQueue.map((item) => (
                    <div key={item.id} className="mbpe-provenance-box">
                      <p>
                        <strong>{item.id}</strong> · Category: <strong>{item.category}</strong> ·
                        Status: <strong>{item.status}</strong>
                      </p>
                      <p>{item.summary}</p>
                      <div className="mbpe-toolbar">
                        {canTriage && item.status === 'queued' && (
                          <button
                            type="button"
                            className="mbpe-btn"
                            onClick={() => handleModerateItem(item, 'under_review')}
                          >
                            Move to Under Review
                          </button>
                        )}
                        {canVerify &&
                          (item.status === 'under_review' ||
                            item.status === 'held_sensitive' ||
                            item.status === 'needs_official_source') && (
                            <button
                              type="button"
                              className="mbpe-btn"
                              onClick={() =>
                                handleModerateItem(item, 'verified_for_update', {
                                  redactionConfirmed: true,
                                })
                              }
                            >
                              {item.status === 'held_sensitive'
                                ? 'Confirm Redaction & Verify'
                                : 'Verify for Update'}
                            </button>
                          )}
                        {canResolve &&
                          (item.status === 'verified_for_update' ||
                            item.status === 'conflict_unresolved') && (
                            <button
                              type="button"
                              className="mbpe-btn mbpe-btn--primary"
                              onClick={() => handleModerateItem(item, 'resolved_applied')}
                            >
                              Resolve &amp; Apply Official Link
                            </button>
                          )}
                      </div>
                    </div>
                  ))}
                  <h3 style={{ marginTop: '1rem' }}>Append-Only Audit Trail</h3>
                  <ul>
                    {combinedAuditTrail.map((entry) => (
                      <li key={entry.key} className="mbpe-mono">
                        [{entry.timestamp}] {entry.reviewId} ({entry.actorRole}):{' '}
                        {entry.fromStatus || 'init'} → {entry.toStatus} — {entry.reason}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </section>
        )}

        {activeTab === 'workflows' && (
          <section
            id="mbpe-panel-workflows"
            role="tabpanel"
            aria-labelledby="mbpe-tab-workflows"
          >
            <div className="mbpe-card">
              <h2>Public Exports (With Provenance &amp; Disclaimers)</h2>
              <p>
                Exports preserve source URLs, document versions, SHA-256 checksums, last-verified
                dates, and out-of-scope disclaimers. Unverified public submissions are omitted by
                default.
              </p>
              <div className="mbpe-toolbar">
                <label className="mbpe-checkbox-row" htmlFor="mbpe-export-include-subs">
                  <input
                    id="mbpe-export-include-subs"
                    type="checkbox"
                    disabled={!canExportSubmissions}
                    checked={includePublicInExport && canExportSubmissions}
                    onChange={(e) => setIncludePublicInExport(e.target.checked)}
                  />
                  Include public submissions in JSON export (Editor / Maintainer only)
                </label>
              </div>
              <div className="mbpe-toolbar" style={{ marginTop: '0.65rem' }}>
                <button
                  type="button"
                  className="mbpe-btn mbpe-btn--primary"
                  onClick={handleDownloadJson}
                >
                  Export Provenance JSON
                </button>
                <button type="button" className="mbpe-btn" onClick={handleDownloadCsv}>
                  Export Formula-Safe CSV
                </button>
              </div>
              <p style={{ marginTop: '0.6rem', fontSize: '0.86rem' }}>
                Local browser storage key: <span className="mbpe-mono">{STORAGE_KEY}</span>
              </p>
            </div>

            {Object.values(WORKFLOW_POLICIES).map((policy) => (
              <article key={policy.title} className="mbpe-card">
                <h3>{policy.title}</h3>
                <p>{policy.summary}</p>
                <ul>
                  {policy.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </article>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
