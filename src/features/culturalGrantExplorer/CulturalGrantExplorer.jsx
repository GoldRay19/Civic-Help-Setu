import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DATA_LAYERS,
  DATA_LAYER_META,
  DOCUMENT_TYPE_LABELS,
  GRANT_CATEGORY_LABELS,
  SOURCE_HEALTH_META,
  SOURCE_HEALTH_STATUSES,
  diffRecordVersions,
} from './schemas.js';
import {
  CATALOG_REFERENCE_DATE,
  CORRECTION_WORKFLOW_STEPS,
  ILLUSTRATIVE_DATA_NOTICE,
  OUT_OF_SCOPE_NOTICE,
  SAMPLE_INGESTION_BATCH,
  SEED_COMMUNITY_SUBMISSIONS,
  SEED_DATASET,
  UPDATE_FREQUENCY_SCHEDULE,
} from './catalog.js';
import {
  ingestBatch,
  validateCrossEntityReferences,
} from './ingestion.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  RETENTION_POLICY,
  REVIEW_STATUS_LABELS,
  ROLES,
  ROLE_LIST,
  ROLE_META,
  createAuditEntry,
  detectSensitiveDisclosureSignals,
  hasRolePermission,
  redactSensitiveText,
  sanitizeCommunitySubmission,
  transitionSubmissionReview,
} from './privacy.js';
import {
  buildComparisonRows,
  buildDisclosureTimeline,
  buildDocumentsCsvExport,
  buildJsonExportEnvelope,
  computeFactualSummary,
  filterExplorerData,
  formatInrAmount,
} from './explorerEngine.js';
import { loadExplorerState, saveExplorerState } from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'explorer', label: 'Explorer & Provenance' },
  { id: 'compare', label: 'Compare Criteria & Awards' },
  { id: 'timeline', label: 'Timeline & Channels' },
  { id: 'ingestion', label: 'Ingestion & Source Health' },
  { id: 'review', label: 'Editorial Review & Corrections' },
  { id: 'governance', label: 'Privacy, Security & Docs' },
];

const INITIAL_FILTERS = {
  query: '',
  jurisdictionCode: 'ALL',
  reportingPeriodId: 'ALL',
  documentType: 'ALL',
  dataLayer: 'ALL',
  healthStatus: 'ALL',
  category: 'ALL',
};

function isSafeHttpsUrl(url) {
  return typeof url === 'string' && /^https:\/\//i.test(url.trim());
}

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function DataLayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.DERIVED];
  return (
    <span className={`cgex-badge cgex-badge--${meta.badgeTone}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ status }) {
  const meta = SOURCE_HEALTH_META[status] || { label: status, tone: 'info' };
  return <span className={`cgex-badge cgex-badge--${meta.tone}`}>{meta.label}</span>;
}

export default function CulturalGrantExplorer() {
  const [activeTab, setActiveTab] = useState('explorer');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [role, setRole] = useState(ROLES.PUBLIC_VIEWER);
  const [initialLoaded] = useState(() => loadExplorerState('default'));
  const [dataset, setDataset] = useState(() =>
    initialLoaded.state?.dataset?.documents && Array.isArray(initialLoaded.state.dataset.documents)
      ? initialLoaded.state.dataset
      : structuredClone(SEED_DATASET)
  );
  const [submissions, setSubmissions] = useState(() =>
    initialLoaded.state?.submissions && Array.isArray(initialLoaded.state.submissions)
      ? initialLoaded.state.submissions
      : structuredClone(SEED_COMMUNITY_SUBMISSIONS)
  );
  const [auditLog, setAuditLog] = useState(() =>
    initialLoaded.state?.auditLog && Array.isArray(initialLoaded.state.auditLog)
      ? initialLoaded.state.auditLog
      : [
          createAuditEntry({
            action: 'seed_initialized',
            actorRole: ROLES.MAINTAINER,
            recordId: 'catalog-v1.0.0',
            nextStatus: 'ready',
            reason: 'Illustrative seed catalog initialized with SHA-256 checksums.',
            timestamp: '2026-12-25T00:00:00Z',
          }),
        ]
  );
  const [storageMode, setStorageMode] = useState(initialLoaded.storageMode);
  const [statusMessage, setStatusMessage] = useState('');
  const [selectedDiffDocId, setSelectedDiffDocId] = useState('doc-cfpg-criteria-2627-v110');
  const [includeCommunityInExport, setIncludeCommunityInExport] = useState(false);

  // Ingestion sandbox state
  const [ingestionText, setIngestionText] = useState(() =>
    JSON.stringify(SAMPLE_INGESTION_BATCH, null, 2)
  );
  const [ingestionResult, setIngestionResult] = useState(null);

  // Community submission form state
  const [subForm, setSubForm] = useState({
    submissionType: 'criteria_correction',
    targetRecordId: 'doc-mh-corrigendum-2627',
    jurisdictionCode: 'IN-MH',
    summary: '',
    description: '',
    referenceUrl: '',
  });
  const [reviewNotes, setReviewNotes] = useState({});

  const persistState = (nextDataset, nextSubmissions, nextAuditLog) => {
    const result = saveExplorerState('default', {
      dataset: nextDataset,
      submissions: nextSubmissions,
      auditLog: nextAuditLog,
    });
    setStorageMode(result.storageMode);
  };

  const filtered = useMemo(
    () => filterExplorerData(dataset, filters, CATALOG_REFERENCE_DATE),
    [dataset, filters]
  );

  const summary = useMemo(
    () => computeFactualSummary(dataset, submissions, CATALOG_REFERENCE_DATE),
    [dataset, submissions]
  );

  const comparisonRows = useMemo(
    () => buildComparisonRows(filtered.programmes, dataset, CATALOG_REFERENCE_DATE),
    [filtered.programmes, dataset]
  );

  const timelineEvents = useMemo(
    () => buildDisclosureTimeline(filtered.documents, dataset, CATALOG_REFERENCE_DATE),
    [filtered.documents, dataset]
  );

  const referenceAudit = useMemo(
    () => validateCrossEntityReferences(dataset),
    [dataset]
  );

  const diffTargetDoc = useMemo(
    () =>
      dataset.documents.find(
        (d) => d.id === selectedDiffDocId && Array.isArray(d.archivedHistory) && d.archivedHistory.length > 0
      ) ||
      dataset.documents.find((d) => Array.isArray(d.archivedHistory) && d.archivedHistory.length > 0) ||
      null,
    [dataset.documents, selectedDiffDocId]
  );

  const versionDiffs = useMemo(() => {
    if (!diffTargetDoc) return [];
    const prev = diffTargetDoc.archivedHistory[diffTargetDoc.archivedHistory.length - 1];
    return diffRecordVersions(prev, diffTargetDoc);
  }, [diffTargetDoc]);

  const liveSensitiveSignals = useMemo(
    () => detectSensitiveDisclosureSignals(`${subForm.summary} ${subForm.description}`),
    [subForm.summary, subForm.description]
  );

  const canExportCommunity = hasRolePermission(role, 'export_community_submissions');
  const canIngest = hasRolePermission(role, 'run_ingestion_batch');
  const canViewQueue = hasRolePermission(role, 'view_review_queue');
  const canTriage = hasRolePermission(role, 'triage_submission');
  const canViewAudit = hasRolePermission(role, 'view_audit_log');

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExportCsv = () => {
    const csv = buildDocumentsCsvExport(filtered.documents, dataset, {
      role,
      includeCommunitySubmissions: includeCommunityInExport && canExportCommunity,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    triggerDownload(csv, 'cultural-grant-disclosures.csv', 'text/csv;charset=utf-8');
    setStatusMessage(`Exported ${filtered.documents.length} record(s) to CSV with formula-injection protection.`);
  };

  const handleExportJson = () => {
    const envelope = buildJsonExportEnvelope(filtered.documents, submissions, {
      role,
      includeCommunitySubmissions: includeCommunityInExport && canExportCommunity,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    triggerDownload(
      JSON.stringify(envelope, null, 2),
      'cultural-grant-disclosures.json',
      'application/json;charset=utf-8'
    );
    setStatusMessage(
      `Exported JSON envelope (${envelope.officialDocuments.length} official, ${envelope.communitySubmissions.length} community).`
    );
  };

  const handleRunIngestion = () => {
    if (!canIngest) {
      setStatusMessage('Role preview: switch to Editor or Maintainer to run batch ingestion.');
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(ingestionText);
    } catch (err) {
      setIngestionResult({ parseError: `Invalid JSON: ${err.message}` });
      return;
    }
    const records = Array.isArray(parsed) ? parsed : [parsed];
    const result = ingestBatch(dataset, records, {
      referenceDate: CATALOG_REFERENCE_DATE,
      verifyChecksum: true,
    });
    setIngestionResult(result);
    if (result.accepted.length > 0) {
      const nextLog = [
        createAuditEntry({
          action: 'ingestion_batch_run',
          actorRole: role,
          recordId: `batch-${Date.now()}`,
          nextStatus: `accepted:${result.summary.acceptedCount},rejected:${result.summary.rejectedCount}`,
          reason: `Batch validated with ${result.summary.duplicateCount} duplicate(s) and ${result.summary.supersededCount} superseded.`,
        }),
        ...auditLog,
      ];
      setDataset(result.dataset);
      setAuditLog(nextLog);
      persistState(result.dataset, submissions, nextLog);
    }
    setStatusMessage(
      `Ingestion complete: ${result.summary.acceptedCount} accepted, ${result.summary.duplicateCount} duplicate, ${result.summary.rejectedCount} rejected.`
    );
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    if (!subForm.summary.trim() || !subForm.description.trim()) {
      setStatusMessage('Please enter both a short summary and description for the correction report.');
      return;
    }
    const sanitized = sanitizeCommunitySubmission(subForm);
    const nextSubmissions = [sanitized, ...submissions];
    const nextLog = [
      createAuditEntry({
        action: 'community_submission_received',
        actorRole: role,
        recordId: sanitized.id,
        nextStatus: sanitized.reviewStatus,
        reason:
          sanitized.sensitiveSignals.length > 0
            ? `Auto-redacted sensitive signals: ${sanitized.sensitiveSignals.join(', ')}`
            : 'Queued for editorial verification.',
      }),
      ...auditLog,
    ];
    setSubmissions(nextSubmissions);
    setAuditLog(nextLog);
    persistState(dataset, nextSubmissions, nextLog);
    setSubForm({
      submissionType: 'criteria_correction',
      targetRecordId: 'doc-mh-corrigendum-2627',
      jurisdictionCode: 'IN-MH',
      summary: '',
      description: '',
      referenceUrl: '',
    });
    setStatusMessage(
      sanitized.sensitiveSignals.length > 0
        ? `Submission queued as "${REVIEW_STATUS_LABELS[sanitized.reviewStatus]}" after automatic redaction (${sanitized.sensitiveSignals.join(', ')}).`
        : 'Sanitized community submission queued for editorial review.'
    );
  };

  const handleReviewTransition = (submission, nextStatus) => {
    const res = transitionSubmissionReview(submission, nextStatus, {
      role,
      note: reviewNotes[submission.id] || '',
    });
    if (!res.ok) {
      setStatusMessage(res.error);
      return;
    }
    const nextSubmissions = submissions.map((s) => (s.id === submission.id ? res.submission : s));
    const nextLog = [res.auditEntry, ...auditLog];
    setSubmissions(nextSubmissions);
    setAuditLog(nextLog);
    persistState(dataset, nextSubmissions, nextLog);
    setStatusMessage(`Updated ${submission.id} to ${REVIEW_STATUS_LABELS[nextStatus]}.`);
  };

  const handleResetSandbox = () => {
    const freshData = structuredClone(SEED_DATASET);
    const freshSubs = structuredClone(SEED_COMMUNITY_SUBMISSIONS);
    const freshLog = [
      createAuditEntry({
        action: 'sandbox_reset',
        actorRole: role,
        recordId: 'catalog-v1.0.0',
        nextStatus: 'ready',
        reason: 'Sandbox restored to illustrative seed dataset.',
      }),
    ];
    setDataset(freshData);
    setSubmissions(freshSubs);
    setAuditLog(freshLog);
    setIngestionResult(null);
    persistState(freshData, freshSubs, freshLog);
    setStatusMessage('Reset explorer state to illustrative seed dataset.');
  };

  const jurisdictionOptions = Array.from(
    new Map(dataset.locations.map((l) => [l.jurisdictionCode, l.stateName])).entries()
  );

  const docsWithHistory = dataset.documents.filter(
    (d) => Array.isArray(d.archivedHistory) && d.archivedHistory.length > 0
  );

  return (
    <main className="section cgex-page">
      <div className="container">
        <Link className="cgex-back-link" to="/learn">
          ← Back to Learn tools
        </Link>

        <header className="cgex-header">
          <p className="cgex-kicker">NSOC26 · Issue #5633 · Versioned Public Disclosure Explorer</p>
          <h1>Public State Cultural Grant Evaluation Criteria &amp; Award Disclosure Explorer</h1>
          <p className="cgex-lead">
            Connect scheme rules, published evaluation criteria, application notices, corrigenda,
            aggregate award disclosures, and official clarification channels — with explicit
            provenance, last-verified dates, SHA-256 checksums, and conflict visibility.
          </p>
        </header>

        <div className="cgex-callout cgex-callout--scope" role="note">
          <strong>Important boundary:</strong> {OUT_OF_SCOPE_NOTICE}
        </div>
        <div className="cgex-callout cgex-callout--illustrative" role="note">
          {ILLUSTRATIVE_DATA_NOTICE} Reference date: <strong>{CATALOG_REFERENCE_DATE}</strong> ·
          Local persistence: <strong>{storageMode}</strong>.
        </div>

        <section aria-label="Dataset status summary" className="cgex-stats-grid">
          <div className="cgex-stat-card">
            <span className="cgex-stat-label">Authorities / Programmes</span>
            <span className="cgex-stat-value">
              {summary.authorityCount} / {summary.programmeCount}
            </span>
          </div>
          <div className="cgex-stat-card">
            <span className="cgex-stat-label">Tracked Documents</span>
            <span className="cgex-stat-value">{summary.documentCount}</span>
          </div>
          <div className="cgex-stat-card">
            <span className="cgex-stat-label">Verified &amp; Current</span>
            <span className="cgex-stat-value">{summary.healthyCount}</span>
          </div>
          <div className="cgex-stat-card cgex-stat-card--danger">
            <span className="cgex-stat-label">Conflicting Sources</span>
            <span className="cgex-stat-value">{summary.conflictingCount}</span>
          </div>
          <div className="cgex-stat-card cgex-stat-card--warn">
            <span className="cgex-stat-label">Stale / Unavailable</span>
            <span className="cgex-stat-value">
              {summary.staleCount + summary.unavailableCount}
            </span>
          </div>
          <div className="cgex-stat-card cgex-stat-card--danger">
            <span className="cgex-stat-label">Missing Provenance / Bad Hash</span>
            <span className="cgex-stat-value">
              {summary.missingProvenanceCount + summary.checksumMismatchCount}
            </span>
          </div>
          <div className="cgex-stat-card">
            <span className="cgex-stat-label">Pending Editorial Review</span>
            <span className="cgex-stat-value">{summary.pendingReviewCount}</span>
          </div>
        </section>

        <div className="cgex-legend" aria-label="Data layer legend">
          <strong>Information layers:</strong>
          {Object.values(DATA_LAYER_META).map((meta) => (
            <span key={meta.id}>
              <DataLayerBadge layer={meta.id} />{' '}
              <span>{meta.label}</span>
            </span>
          ))}
        </div>

        <section aria-label="Search and filters" className="cgex-toolbar">
          <div className="cgex-field">
            <label htmlFor="cgex-search">Search schemes, criteria, notices</label>
            <input
              id="cgex-search"
              type="search"
              value={filters.query}
              onChange={(e) => handleFilterChange('query', e.target.value)}
              placeholder="e.g. theatre, rural, rubric, RTI"
            />
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-jurisdiction">State / Jurisdiction</label>
            <select
              id="cgex-jurisdiction"
              value={filters.jurisdictionCode}
              onChange={(e) => handleFilterChange('jurisdictionCode', e.target.value)}
            >
              <option value="ALL">All jurisdictions</option>
              {jurisdictionOptions.map(([code, name]) => (
                <option key={code} value={code}>
                  {name} ({code})
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-period">Reporting Period</label>
            <select
              id="cgex-period"
              value={filters.reportingPeriodId}
              onChange={(e) => handleFilterChange('reportingPeriodId', e.target.value)}
            >
              <option value="ALL">All reporting periods</option>
              {dataset.reportingPeriods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-doctype">Document Type</label>
            <select
              id="cgex-doctype"
              value={filters.documentType}
              onChange={(e) => handleFilterChange('documentType', e.target.value)}
            >
              <option value="ALL">All document types</option>
              {Object.entries(DOCUMENT_TYPE_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-category">Grant Category</label>
            <select
              id="cgex-category"
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
            >
              <option value="ALL">All categories</option>
              {Object.entries(GRANT_CATEGORY_LABELS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-health">Source Health</label>
            <select
              id="cgex-health"
              value={filters.healthStatus}
              onChange={(e) => handleFilterChange('healthStatus', e.target.value)}
            >
              <option value="ALL">All health statuses</option>
              {Object.values(SOURCE_HEALTH_META).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-layer">Data Layer</label>
            <select
              id="cgex-layer"
              value={filters.dataLayer}
              onChange={(e) => handleFilterChange('dataLayer', e.target.value)}
            >
              <option value="ALL">All layers</option>
              {Object.values(DATA_LAYER_META).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="cgex-field">
            <label htmlFor="cgex-role">Preview Role (UI Boundary Only)</label>
            <select
              id="cgex-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {ROLE_LIST.map((r) => (
                <option key={r} value={r}>
                  {ROLE_META[r].label}
                </option>
              ))}
            </select>
          </div>
        </section>

        <div className="cgex-export-bar">
          <div className="cgex-actions">
            <button type="button" className="cgex-btn" onClick={() => setFilters(INITIAL_FILTERS)}>
              Clear filters
            </button>
            <button type="button" className="cgex-btn" onClick={handleResetSandbox}>
              Reset sandbox
            </button>
            {canExportCommunity && (
              <label style={{ fontSize: '0.84rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <input
                  type="checkbox"
                  checked={includeCommunityInExport}
                  onChange={(e) => setIncludeCommunityInExport(e.target.checked)}
                />
                Include unverified community drafts
              </label>
            )}
          </div>
          <div className="cgex-actions">
            <button type="button" className="cgex-btn cgex-btn--primary" onClick={handleExportCsv}>
              Export CSV ({filtered.documents.length})
            </button>
            <button type="button" className="cgex-btn cgex-btn--primary" onClick={handleExportJson}>
              Export JSON
            </button>
          </div>
        </div>

        <div role="status" aria-live="polite" className={statusMessage ? 'cgex-callout cgex-callout--illustrative' : 'cgex-sr-only'}>
          {statusMessage}
        </div>

        <nav className="cgex-tabs" role="tablist" aria-label="Explorer sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`cgex-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`cgex-panel-${tab.id}`}
              className={`cgex-tab ${activeTab === tab.id ? 'cgex-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {/* --- TAB 1: EXPLORER & PROVENANCE --- */}
        {activeTab === 'explorer' && (
          <section
            id="cgex-panel-explorer"
            role="tabpanel"
            aria-labelledby="cgex-tab-explorer"
            className="cgex-panel"
          >
            <h2>
              Showing {filtered.documents.length} document(s) across {filtered.programmes.length}{' '}
              programme(s)
            </h2>
            {filtered.documents.length === 0 ? (
              <div className="cgex-empty">
                No documents match the current filters. Clear filters to view all disclosures.
              </div>
            ) : (
              <div className="cgex-card-grid">
                {filtered.documents.map((doc) => {
                  const prov = doc._derived.provenanceSummary;
                  return (
                    <article key={doc.id} className="cgex-card">
                      <div className="cgex-badge-row">
                        <DataLayerBadge layer={doc.dataLayer} />
                        <HealthBadge status={prov.healthStatus} />
                        <span className="cgex-badge cgex-badge--info">
                          {DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}
                        </span>
                      </div>

                      <h3>{doc.title}</h3>
                      <p style={{ margin: 0, fontSize: '0.9rem' }}>{doc.summary}</p>

                      {prov.conflicts.length > 0 && (
                        <div className="cgex-callout cgex-callout--danger" role="alert">
                          <strong>Active conflict detected (not auto-resolved):</strong>
                          <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.1rem' }}>
                            {prov.conflicts.map((c, idx) => (
                              <li key={`${doc.id}-c-${idx}`}>
                                Field <code>{c.field}</code>: this record reports{' '}
                                <strong>{String(c.thisValue)}</strong>, while{' '}
                                <em>{c.conflictingTitle}</em> (v{c.conflictingVersion}, published{' '}
                                {c.conflictingPublishedAt}) reports{' '}
                                <strong>{String(c.otherValue)}</strong>.
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {doc.criteriaSummary?.criteria && (
                        <div>
                          <strong style={{ fontSize: '0.86rem' }}>
                            Published evaluation criteria (total: {doc.criteriaSummary.totalWeightPercent}%, no applicant ranking inferred):
                          </strong>
                          <ul className="cgex-criteria-list">
                            {doc.criteriaSummary.criteria.map((item) => (
                              <li key={item.label}>
                                <strong>{item.label}</strong> — {item.weightPercent}%{' '}
                                {item.notes ? `(${item.notes})` : ''}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {doc.awardSummary && (
                        <div className="cgex-callout cgex-callout--scope">
                          <strong>Aggregate award disclosure (applicant details minimized):</strong>{' '}
                          {doc.awardSummary.awardedCount} institutional award(s) · Total:{' '}
                          {formatInrAmount(doc.awardSummary.totalAwardAmountInr)} · Median:{' '}
                          {formatInrAmount(doc.awardSummary.medianGrantInr)}.
                        </div>
                      )}

                      {doc.applicationDeadline && (
                        <p style={{ margin: 0, fontSize: '0.88rem' }}>
                          <strong>Listed application deadline:</strong> {doc.applicationDeadline}{' '}
                          (verify on official portal for extensions)
                        </p>
                      )}

                      <dl className="cgex-meta-list">
                        <dt>Authority</dt>
                        <dd>{doc._derived.authorityName}</dd>
                        <dt>Programme / Period</dt>
                        <dd>
                          {doc._derived.programmeTitle} · {doc._derived.reportingPeriodLabel}
                        </dd>
                        <dt>Version / Status</dt>
                        <dd>
                          v{prov.documentVersion} ({prov.retrievalStatus})
                          {doc.archivedHistory?.length > 0 && ` · ${doc.archivedHistory.length} archived revision(s)`}
                        </dd>
                        <dt>Published</dt>
                        <dd>{prov.publishedAt}</dd>
                        <dt>Retrieved</dt>
                        <dd>{prov.retrievedAt}</dd>
                        <dt>Last verified</dt>
                        <dd>
                          {prov.lastVerifiedAt}
                          {prov.daysSinceVerified !== null && ` (${prov.daysSinceVerified} days ago)`}
                        </dd>
                        <dt>Source URL</dt>
                        <dd>
                          {isSafeHttpsUrl(prov.sourceUrl) ? (
                            <a href={prov.sourceUrl} target="_blank" rel="noopener noreferrer">
                              {prov.sourceUrl}
                            </a>
                          ) : (
                            <span style={{ color: '#991b1b', fontWeight: 600 }}>
                              Missing or unverified URL
                            </span>
                          )}
                        </dd>
                        <dt>SHA-256 checksum</dt>
                        <dd className="cgex-mono">
                          {prov.checksumSha256
                            ? `${prov.checksumSha256.slice(0, 20)}… (${prov.checksumStatus})`
                            : 'Missing'}
                        </dd>
                      </dl>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* --- TAB 2: COMPARE CRITERIA & AWARDS --- */}
        {activeTab === 'compare' && (
          <section
            id="cgex-panel-compare"
            role="tabpanel"
            aria-labelledby="cgex-tab-compare"
            className="cgex-panel"
          >
            <div className="cgex-badge-row" style={{ marginBottom: '0.5rem' }}>
              <DataLayerBadge layer={DATA_LAYERS.DERIVED} />
              <span style={{ fontSize: '0.88rem' }}>
                Side-by-side factual comparison of published documents. No applicant ranking or
                eligibility score is inferred.
              </span>
            </div>

            <div className="cgex-table-wrap">
              <table className="cgex-table">
                <caption>Criteria &amp; Award Disclosure Comparison Table</caption>
                <thead>
                  <tr>
                    <th scope="col">Programme &amp; Jurisdiction</th>
                    <th scope="col">Rules Published</th>
                    <th scope="col">Evaluation Criteria (Version / Weight / Date)</th>
                    <th scope="col">Application Deadline</th>
                    <th scope="col">Award Disclosure (Aggregate / Date)</th>
                    <th scope="col">Integrity Flags</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.programmeId}>
                      <td>
                        <strong>{row.title}</strong>
                        <div style={{ fontSize: '0.82rem' }}>
                          {row.authorityName} ({row.jurisdictionCode})
                        </div>
                      </td>
                      <td>{row.rulesPublishedAt}</td>
                      <td>
                        v{row.criteriaVersion} ·{' '}
                        {row.criteriaWeightTotal !== null ? `${row.criteriaWeightTotal}%` : 'Missing'}
                        <div style={{ fontSize: '0.8rem' }}>
                          Published: {row.criteriaPublishedAt} · Verified: {row.criteriaLastVerifiedAt}
                        </div>
                        <HealthBadge status={row.criteriaHealth} />
                      </td>
                      <td>
                        {row.applicationDeadline}
                        {row.corrigendumDeadline && (
                          <div style={{ color: '#991b1b', fontWeight: 600, fontSize: '0.82rem' }}>
                            Corrigendum: {row.corrigendumDeadline}
                          </div>
                        )}
                      </td>
                      <td>
                        {row.awardAvailability === 'unavailable' ? (
                          <span style={{ color: '#92400e', fontWeight: 600 }}>Unavailable (not inferred)</span>
                        ) : row.awardCount !== null ? (
                          <>
                            {row.awardCount} award(s) · {formatInrAmount(row.awardTotalInr)}
                          </>
                        ) : (
                          'Not published'
                        )}
                        <div style={{ fontSize: '0.8rem' }}>
                          Published: {row.awardPublishedAt} · Verified: {row.awardLastVerifiedAt}
                        </div>
                      </td>
                      <td>
                        {row.hasConflict ? (
                          <span className="cgex-badge cgex-badge--danger">Conflict</span>
                        ) : (
                          <HealthBadge status={row.awardHealth} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {docsWithHistory.length > 0 && (
              <div className="cgex-card" style={{ marginTop: '1rem' }}>
                <div className="cgex-badge-row">
                  <DataLayerBadge layer={DATA_LAYERS.DERIVED} />
                  <strong>Version History Diff Viewer</strong>
                </div>
                <div className="cgex-field" style={{ maxWidth: '30rem' }}>
                  <label htmlFor="cgex-diff-select">Select versioned document</label>
                  <select
                    id="cgex-diff-select"
                    value={diffTargetDoc?.id || ''}
                    onChange={(e) => setSelectedDiffDocId(e.target.value)}
                  >
                    {docsWithHistory.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title} (v{d.provenance.documentVersion})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="cgex-table-wrap">
                  <table className="cgex-table">
                    <caption>Field-level differences (previous archived version → active version)</caption>
                    <thead>
                      <tr>
                        <th scope="col">Field</th>
                        <th scope="col">Archived (Previous)</th>
                        <th scope="col">Active (Current)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {versionDiffs.map((change) => (
                        <tr key={change.field}>
                          <td className="cgex-mono">{change.field}</td>
                          <td className="cgex-mono">{String(change.before ?? '—')}</td>
                          <td className="cgex-mono">{String(change.after ?? '—')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* --- TAB 3: TIMELINE & CHANNELS --- */}
        {activeTab === 'timeline' && (
          <section
            id="cgex-panel-timeline"
            role="tabpanel"
            aria-labelledby="cgex-tab-timeline"
            className="cgex-panel"
          >
            <h2>Chronological Disclosure Timeline</h2>
            <p style={{ marginTop: 0, fontSize: '0.9rem' }}>
              Connects published scheme rules, evaluation criteria, application notices, corrigenda,
              award disclosures, and clarification channels by publication date. Undated entries
              appear last to highlight provenance gaps.
            </p>
            <ol className="cgex-timeline">
              {timelineEvents.map((ev) => (
                <li key={ev.id} className="cgex-timeline-item">
                  <div className="cgex-badge-row">
                    <strong>{ev.publishedAt}</strong>
                    <DataLayerBadge layer={ev.dataLayer} />
                    <HealthBadge status={ev.healthStatus} />
                    <span className="cgex-badge cgex-badge--info">{ev.documentTypeLabel}</span>
                    <span className="cgex-mono">v{ev.version}</span>
                  </div>
                  <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>{ev.title}</div>
                  <div style={{ fontSize: '0.86rem' }}>
                    {ev.authorityName} · {ev.programmeTitle} · {ev.reportingPeriodLabel} · Last
                    verified: {ev.lastVerifiedAt}
                  </div>
                </li>
              ))}
            </ol>

            <h2>Public Clarification, RTI &amp; Grievance Channels</h2>
            <div className="cgex-table-wrap">
              <table className="cgex-table">
                <caption>Official HTTPS government clarification channels by authority</caption>
                <thead>
                  <tr>
                    <th scope="col">Authority</th>
                    <th scope="col">Jurisdiction</th>
                    <th scope="col">Scheme Portal</th>
                    <th scope="col">RTI Portal</th>
                    <th scope="col">Grievance Portal</th>
                    <th scope="col">Last Verified</th>
                  </tr>
                </thead>
                <tbody>
                  {dataset.authorities.map((auth) => (
                    <tr key={auth.id}>
                      <td><strong>{auth.name}</strong></td>
                      <td>{auth.jurisdictionCode}</td>
                      <td>
                        <a href={auth.portalUrl} target="_blank" rel="noopener noreferrer">
                          Portal
                        </a>
                      </td>
                      <td>
                        {isSafeHttpsUrl(auth.rtiPortalUrl) ? (
                          <a href={auth.rtiPortalUrl} target="_blank" rel="noopener noreferrer">
                            RTI Online
                          </a>
                        ) : (
                          'Not listed'
                        )}
                      </td>
                      <td>
                        {isSafeHttpsUrl(auth.grievancePortalUrl) ? (
                          <a href={auth.grievancePortalUrl} target="_blank" rel="noopener noreferrer">
                            Grievance
                          </a>
                        ) : (
                          'Not listed'
                        )}
                      </td>
                      <td>{auth.provenance.lastVerifiedAt}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* --- TAB 4: INGESTION & SOURCE HEALTH --- */}
        {activeTab === 'ingestion' && (
          <section
            id="cgex-panel-ingestion"
            role="tabpanel"
            aria-labelledby="cgex-tab-ingestion"
            className="cgex-panel"
          >
            <h2>Source-Health Monitoring &amp; Cross-Entity Integrity</h2>
            <div className="cgex-card-grid">
              <div className="cgex-card">
                <div className="cgex-badge-row">
                  <DataLayerBadge layer={DATA_LAYERS.DERIVED} />
                  <h3>Health Breakdown</h3>
                </div>
                <dl className="cgex-meta-list">
                  {Object.values(SOURCE_HEALTH_STATUSES).map((st) => (
                    <div key={st} style={{ display: 'contents' }}>
                      <dt>{SOURCE_HEALTH_META[st].label}</dt>
                      <dd>
                        {
                          dataset.documents.filter((d) => {
                            const filteredSingle = filterExplorerData(
                              dataset,
                              { healthStatus: st },
                              CATALOG_REFERENCE_DATE
                            );
                            return filteredSingle.documents.some((fd) => fd.id === d.id);
                          }).length
                        }
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
              <div className="cgex-card">
                <div className="cgex-badge-row">
                  <DataLayerBadge layer={DATA_LAYERS.DERIVED} />
                  <h3>Referential &amp; Jurisdiction Audit</h3>
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem' }}>
                  Foreign-key integrity across authorities, programmes, documents, locations, and
                  reporting periods:{' '}
                  <strong>{referenceAudit.valid ? 'PASS' : 'ERRORS FOUND'}</strong> (
                  {referenceAudit.issues.length} issue(s)).
                </p>
                {referenceAudit.issues.length > 0 && (
                  <ul className="cgex-criteria-list">
                    {referenceAudit.issues.map((issue, i) => (
                      <li key={i}>
                        [{issue.severity}] {issue.entityType}:{issue.id} — {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="cgex-card" style={{ marginTop: '1rem' }}>
              <h3>Batch Ingestion Validator &amp; Duplicate Detector Sandbox</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Validates schema v1.0.0 (and migrates v0.9.0), enforces HTTPS `.gov.in`/`.nic.in`
                URLs, checks ISO date order, rejects forbidden PII/ranking keys, detects duplicates
                and version-reuse conflicts, verifies SHA-256 checksums, and archives superseded
                versions.
              </p>
              {!canIngest && (
                <div className="cgex-callout cgex-callout--warn">
                  Current preview role (<strong>{ROLE_META[role].label}</strong>) is read-only for
                  ingestion. Switch the Preview Role selector above to <strong>Editor</strong> or{' '}
                  <strong>Maintainer</strong> to test batch ingestion.
                </div>
              )}
              <div className="cgex-field">
                <label htmlFor="cgex-ingest-json">Incoming JSON payload (array or object)</label>
                <textarea
                  id="cgex-ingest-json"
                  className="cgex-mono"
                  style={{ minHeight: '14rem' }}
                  value={ingestionText}
                  onChange={(e) => setIngestionText(e.target.value)}
                />
              </div>
              <div className="cgex-actions">
                <button
                  type="button"
                  className="cgex-btn cgex-btn--primary"
                  disabled={!canIngest}
                  onClick={handleRunIngestion}
                >
                  Validate &amp; Ingest Batch
                </button>
                <button
                  type="button"
                  className="cgex-btn"
                  onClick={() => setIngestionText(JSON.stringify(SAMPLE_INGESTION_BATCH, null, 2))}
                >
                  Restore sample batch
                </button>
              </div>
              {ingestionResult?.parseError && (
                <div className="cgex-callout cgex-callout--danger">{ingestionResult.parseError}</div>
              )}
              {ingestionResult?.summary && (
                <div className="cgex-callout cgex-callout--illustrative">
                  <strong>Batch summary:</strong> Accepted {ingestionResult.summary.acceptedCount} ·
                  Duplicates {ingestionResult.summary.duplicateCount} · Rejected{' '}
                  {ingestionResult.summary.rejectedCount} · Superseded{' '}
                  {ingestionResult.summary.supersededCount}
                  {ingestionResult.rejected.length > 0 && (
                    <ul className="cgex-criteria-list">
                      {ingestionResult.rejected.map((rej) => (
                        <li key={`${rej.index}-${rej.id}`}>
                          <strong>{rej.id || `item[${rej.index}]`}</strong>: {rej.errors.join(' | ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </section>
        )}

        {/* --- TAB 5: EDITORIAL REVIEW & CORRECTIONS --- */}
        {activeTab === 'review' && (
          <section
            id="cgex-panel-review"
            role="tabpanel"
            aria-labelledby="cgex-tab-review"
            className="cgex-panel"
          >
            <h2>Submit a Sanitized Correction or Sensitive Disclosure Report</h2>
            <form className="cgex-card" onSubmit={handleSubmitCorrection}>
              <div className="cgex-badge-row">
                <DataLayerBadge layer={DATA_LAYERS.COMMUNITY_SUBMITTED} />
                <span style={{ fontSize: '0.86rem' }}>
                  Submissions never overwrite official records directly; they enter editorial review.
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14rem, 1fr))', gap: '0.7rem' }}>
                <div className="cgex-field">
                  <label htmlFor="cgex-sub-type">Report Type</label>
                  <select
                    id="cgex-sub-type"
                    value={subForm.submissionType}
                    onChange={(e) => setSubForm((p) => ({ ...p, submissionType: e.target.value }))}
                  >
                    <option value="criteria_correction">Criteria Correction</option>
                    <option value="contradiction_report">Contradiction Between Official Docs</option>
                    <option value="broken_source_link">Broken / Unavailable Source Link</option>
                    <option value="sensitive_disclosure_report">Sensitive Personal Disclosure Flag</option>
                  </select>
                </div>
                <div className="cgex-field">
                  <label htmlFor="cgex-sub-target">Target Record ID</label>
                  <input
                    id="cgex-sub-target"
                    value={subForm.targetRecordId}
                    onChange={(e) => setSubForm((p) => ({ ...p, targetRecordId: e.target.value }))}
                  />
                </div>
                <div className="cgex-field">
                  <label htmlFor="cgex-sub-jurisdiction">Jurisdiction Code</label>
                  <input
                    id="cgex-sub-jurisdiction"
                    value={subForm.jurisdictionCode}
                    onChange={(e) => setSubForm((p) => ({ ...p, jurisdictionCode: e.target.value }))}
                  />
                </div>
              </div>
              <div className="cgex-field">
                <label htmlFor="cgex-sub-summary">Short Summary</label>
                <input
                  id="cgex-sub-summary"
                  value={subForm.summary}
                  onChange={(e) => setSubForm((p) => ({ ...p, summary: e.target.value }))}
                  placeholder="Describe the discrepancy or missing source (no personal names/IDs)"
                />
              </div>
              <div className="cgex-field">
                <label htmlFor="cgex-sub-desc">Details &amp; Public Reference</label>
                <textarea
                  id="cgex-sub-desc"
                  value={subForm.description}
                  onChange={(e) => setSubForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Cite the public notice section or date. Personal details are automatically redacted."
                />
              </div>
              <div className="cgex-field">
                <label htmlFor="cgex-sub-url">Official HTTPS Reference URL (optional)</label>
                <input
                  id="cgex-sub-url"
                  type="url"
                  value={subForm.referenceUrl}
                  onChange={(e) => setSubForm((p) => ({ ...p, referenceUrl: e.target.value }))}
                  placeholder="https://..."
                />
              </div>
              {liveSensitiveSignals.length > 0 && (
                <div className="cgex-callout cgex-callout--warn" role="alert">
                  <strong>Sensitive data detected (will be redacted on submit):</strong>{' '}
                  {liveSensitiveSignals.join(', ')}. Preview:{' '}
                  <span className="cgex-mono">{redactSensitiveText(subForm.description)}</span>
                </div>
              )}
              <div className="cgex-actions">
                <button type="submit" className="cgex-btn cgex-btn--primary">
                  Submit Sanitized Report
                </button>
              </div>
            </form>

            <h2 style={{ marginTop: '1.25rem' }}>Editorial Review Queue</h2>
            {!canViewQueue ? (
              <div className="cgex-callout cgex-callout--warn">
                Queue visibility is restricted for <strong>{ROLE_META[role].label}</strong>. Select{' '}
                <strong>Contributor</strong>, <strong>Editorial Reviewer</strong>,{' '}
                <strong>Editor</strong>, or <strong>Maintainer</strong> in the Preview Role menu to
                inspect and triage submissions.
              </div>
            ) : (
              <div className="cgex-card-grid">
                {submissions.map((sub) => {
                  const nextStates = ALLOWED_REVIEW_TRANSITIONS[sub.reviewStatus] || [];
                  return (
                    <article key={sub.id} className="cgex-card">
                      <div className="cgex-badge-row">
                        <DataLayerBadge layer={DATA_LAYERS.COMMUNITY_SUBMITTED} />
                        <span
                          className={`cgex-badge ${
                            sub.reviewStatus === 'flagged_sensitive'
                              ? 'cgex-badge--danger'
                              : 'cgex-badge--warn'
                          }`}
                        >
                          {REVIEW_STATUS_LABELS[sub.reviewStatus] || sub.reviewStatus}
                        </span>
                      </div>
                      <h3>{sub.summary}</h3>
                      <p style={{ margin: 0, fontSize: '0.88rem' }}>{sub.description}</p>
                      <dl className="cgex-meta-list">
                        <dt>Target ID</dt>
                        <dd className="cgex-mono">{sub.targetRecordId}</dd>
                        <dt>Jurisdiction</dt>
                        <dd>{sub.jurisdictionCode}</dd>
                        <dt>Submitted</dt>
                        <dd>{sub.submittedAt}</dd>
                        <dt>Sensitive flags</dt>
                        <dd>{sub.sensitiveSignals?.join(', ') || 'None'}</dd>
                        {sub.reviewerNote && (
                          <>
                            <dt>Reviewer note</dt>
                            <dd>{sub.reviewerNote}</dd>
                          </>
                        )}
                      </dl>
                      {canTriage && nextStates.length > 0 && (
                        <>
                          <div className="cgex-field">
                            <label htmlFor={`note-${sub.id}`}>Redacted reviewer note</label>
                            <input
                              id={`note-${sub.id}`}
                              value={reviewNotes[sub.id] || ''}
                              onChange={(e) =>
                                setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              placeholder="Cite checked circular or redaction reason"
                            />
                          </div>
                          <div className="cgex-actions">
                            {nextStates.map((st) => (
                              <button
                                key={st}
                                type="button"
                                className={`cgex-btn ${st === 'rejected' ? 'cgex-btn--danger' : ''}`}
                                onClick={() => handleReviewTransition(sub, st)}
                              >
                                → {REVIEW_STATUS_LABELS[st]}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {canViewAudit && (
              <div className="cgex-table-wrap" style={{ marginTop: '1rem' }}>
                <table className="cgex-table">
                  <caption>Editorial &amp; Ingestion Audit Log</caption>
                  <thead>
                    <tr>
                      <th scope="col">Timestamp</th>
                      <th scope="col">Role</th>
                      <th scope="col">Action</th>
                      <th scope="col">Record</th>
                      <th scope="col">Transition</th>
                      <th scope="col">Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLog.map((entry) => (
                      <tr key={entry.id}>
                        <td className="cgex-mono">{entry.timestamp}</td>
                        <td>{entry.actorRole}</td>
                        <td className="cgex-mono">{entry.action}</td>
                        <td className="cgex-mono">{entry.recordId}</td>
                        <td>
                          {entry.previousStatus ? `${entry.previousStatus} → ` : ''}
                          {entry.nextStatus || '—'}
                        </td>
                        <td>{entry.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* --- TAB 6: GOVERNANCE & DOCS --- */}
        {activeTab === 'governance' && (
          <section
            id="cgex-panel-governance"
            role="tabpanel"
            aria-labelledby="cgex-tab-governance"
            className="cgex-panel"
          >
            <h2>Privacy, Security &amp; Retention Policy</h2>
            <div className="cgex-card-grid">
              <div className="cgex-card">
                <h3>Data Minimization &amp; Retention</h3>
                <dl className="cgex-meta-list">
                  <dt>Browser storage</dt>
                  <dd>{RETENTION_POLICY.browserPreviewStorage}</dd>
                  <dt>Official archives</dt>
                  <dd>{RETENTION_POLICY.officialVersionHistory}</dd>
                  <dt>Community drafts</dt>
                  <dd>{RETENTION_POLICY.communitySubmissions}</dd>
                  <dt>Audit log</dt>
                  <dd>{RETENTION_POLICY.auditLog}</dd>
                  <dt>Prohibited fields</dt>
                  <dd>{RETENTION_POLICY.prohibitedPersonalData}</dd>
                </dl>
              </div>
              <div className="cgex-card">
                <h3>Security Controls</h3>
                <ul className="cgex-criteria-list">
                  <li>Official records restricted to HTTPS <code>.gov.in</code> / <code>.nic.in</code> URLs with no embedded credentials.</li>
                  <li>Pure-JS FIPS 180-4 SHA-256 checksums detect tampering or silent drift between snapshots.</li>
                  <li>CSV exports prefix-neutralize formula-injection triggers (<code>= + - @ \t \r</code>).</li>
                  <li>JSON exports strip forbidden PII/ranking keys and omit unverified community drafts by default.</li>
                  <li>React renders all text safely with zero raw HTML sinks or dynamic script evaluation.</li>
                  <li>Role selector in this UI is a client-side boundary preview; production deployments must enforce server-verified auth claims.</li>
                </ul>
              </div>
            </div>

            <h2 style={{ marginTop: '1.25rem' }}>Update Frequency Schedule</h2>
            <div className="cgex-table-wrap">
              <table className="cgex-table">
                <caption>Expected refresh cadence by disclosure source</caption>
                <thead>
                  <tr>
                    <th scope="col">Source Category</th>
                    <th scope="col">Cadence</th>
                    <th scope="col">Verification Method</th>
                  </tr>
                </thead>
                <tbody>
                  {UPDATE_FREQUENCY_SCHEDULE.map((row) => (
                    <tr key={row.source}>
                      <td><strong>{row.source}</strong></td>
                      <td>{row.cadence}</td>
                      <td>{row.method}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h2 style={{ marginTop: '1.25rem' }}>Maintainer Correction Workflow</h2>
            <ol className="cgex-timeline">
              {CORRECTION_WORKFLOW_STEPS.map((item) => (
                <li key={item.step} className="cgex-timeline-item">
                  <strong>
                    Step {item.step}: {item.title}
                  </strong>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>{item.detail}</p>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </main>
  );
}
