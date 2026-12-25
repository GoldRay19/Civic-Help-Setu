import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CATALOG_REFERENCE_DATE,
  INITIAL_PUBLIC_SUBMISSIONS,
  LEGACY_V090_SAMPLE,
  OFFICIAL_CATALOG_RECORDS,
} from './catalog.js';
import {
  DEFAULT_FILTERS,
  buildCitationMarkdown,
  buildCsvExport,
  buildExplorerState,
  buildTimelineEvents,
  filterExplorerItems,
  formatInr,
  formatShortDate,
} from './explorerEngine.js';
import {
  DOCUMENT_CATEGORIES,
  ENTITY_TYPES,
  HEALTH_STATUSES,
  diffRecordVersions,
  migrateRecordToCurrentVersion,
} from './schemas.js';
import {
  CORRECTION_TRANSITIONS,
  CORRECTION_TYPES,
  ROLES,
  ROLE_LABELS,
  buildSafeJsonExport,
  containsReadingHistoryOrPii,
  createCorrectionSubmission,
  hasPermission,
  redactSensitiveText,
  transitionCorrectionStatus,
} from './privacy.js';
import { validateRecord } from './ingestion.js';
import {
  loadAuditLog,
  loadSavedReferenceIds,
  loadSubmissions,
  saveAuditLog,
  saveSavedReferenceIds,
  saveSubmissions,
} from './storage.js';
import './explorer.css';

const HEALTH_LABELS = {
  healthy: 'Healthy',
  review_warning: 'Review Warning',
  stale: 'Stale',
  conflicting: 'Conflicting',
  unavailable: 'Unavailable',
  missing_provenance: 'Missing Provenance',
};

const LAYER_LABELS = {
  official: 'Official Record',
  derived: 'Derived Notice',
  public_submission: 'Public Submission',
};

const TABS = [
  { id: 'explorer', label: 'Explorer & Search' },
  { id: 'budgets', label: 'Budgets & Policies' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'versions', label: 'Version Diff & Validator' },
  { id: 'corrections', label: 'Corrections & Review' },
  { id: 'governance', label: 'Update & Ownership' },
];

const UPDATE_FREQUENCY_ROWS = [
  ['Collection Development Policies', 'Annually + within 15 working days of board revision', 'Official Portal PDF / Circular'],
  ['Public Acquisition Notices', 'Event-driven (at least 21 calendar days before close)', 'District Tender / Notice Board'],
  ['Approved Book Budgets', 'Post-sanction + supplementary grant addenda', 'Finance Division G.O. / Budget Sheet'],
  ['New Catalogue Updates', 'Quarterly reconciliation against public OPAC feeds', 'Public OPAC New Arrivals List'],
  ['Source Health & Link Integrity', 'Weekly HTTPS reachability and provenance audit', 'Automated Ingestion Validator'],
  ['Public Correction Queue', 'Target 7 working days triage SLA', 'Editorial Review Queue'],
];

const DEFAULT_VALIDATOR_SAMPLE = JSON.stringify(LEGACY_V090_SAMPLE, null, 2);

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function LibraryAcquisitionExplorer({
  initialRole = 'public_viewer',
  referenceDate = CATALOG_REFERENCE_DATE,
} = {}) {
  const [activeTab, setActiveTab] = useState('explorer');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedItemId, setSelectedItemId] = useState('');
  const [actorRole, setActorRole] = useState(initialRole);

  const [submissions, setSubmissions] = useState(() => loadSubmissions(INITIAL_PUBLIC_SUBMISSIONS));
  const [auditLog, setAuditLog] = useState(() => loadAuditLog([]));
  const [savedRefIds, setSavedRefIds] = useState(() => loadSavedReferenceIds());

  // Export preview state
  const [exportPreview, setExportPreview] = useState({ format: '', text: '' });
  const [includeUnverifiedInExport, setIncludeUnverifiedInExport] = useState(false);

  // Correction submission form state
  const [corrTargetId, setCorrTargetId] = useState('doc-pune-budget-2026-pdf');
  const [corrType, setCorrType] = useState('broken_or_unavailable_link');
  const [corrDescription, setCorrDescription] = useState('');
  const [corrUrl, setCorrUrl] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);

  // Editorial review note state
  const [reviewNote, setReviewNote] = useState('');
  const [reviewFeedback, setReviewFeedback] = useState(null);

  // Ingestion validator sandbox state
  const [validatorInput, setValidatorInput] = useState(DEFAULT_VALIDATOR_SAMPLE);
  const [validatorResult, setValidatorResult] = useState(null);

  const explorerState = useMemo(
    () =>
      buildExplorerState(OFFICIAL_CATALOG_RECORDS, {
        referenceDate,
        submissions,
      }),
    [referenceDate, submissions]
  );

  const filteredItems = useMemo(
    () => filterExplorerItems(explorerState, filters),
    [explorerState, filters]
  );

  const timelineEvents = useMemo(
    () =>
      buildTimelineEvents(explorerState, {
        locationId: filters.locationId,
        includeSubmissions: filters.dataLayer === 'all' || filters.dataLayer === 'public_submission',
      }),
    [explorerState, filters.locationId, filters.dataLayer]
  );

  const selectedItem = useMemo(
    () => filteredItems.find((item) => item.id === selectedItemId) || null,
    [filteredItems, selectedItemId]
  );

  const versionedDocs = useMemo(
    () => explorerState.documents.filter((d) => Array.isArray(d.archivedHistory) && d.archivedHistory.length > 0),
    [explorerState.documents]
  );

  const migratedLegacyDemo = useMemo(() => {
    try {
      return migrateRecordToCurrentVersion(LEGACY_V090_SAMPLE);
    } catch {
      return null;
    }
  }, []);

  const livePiiCheck = useMemo(
    () => containsReadingHistoryOrPii(corrDescription),
    [corrDescription]
  );

  const liveRedactionPreview = useMemo(
    () => (livePiiCheck.detected ? redactSensitiveText(corrDescription) : null),
    [livePiiCheck.detected, corrDescription]
  );

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setSelectedItemId('');
  };

  const toggleSaveReference = (id) => {
    setSavedRefIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      saveSavedReferenceIds(next);
      return next;
    });
  };

  const handleGenerateExport = (format) => {
    let text;
    let filename = 'library-disclosure-references';
    let mime;

    if (format === 'csv') {
      text = buildCsvExport(filteredItems);
      filename = `${filename}.csv`;
      mime = 'text/csv;charset=utf-8';
    } else if (format === 'markdown') {
      text = buildCitationMarkdown(filteredItems);
      filename = `${filename}.md`;
      mime = 'text/markdown;charset=utf-8';
    } else {
      const payload = buildSafeJsonExport({
        records: filteredItems.map((i) => i.record),
        submissions,
        role: actorRole,
        includeUnverifiedSubmissions: includeUnverifiedInExport,
        exportedAt: referenceDate,
      });
      text = JSON.stringify(payload, null, 2);
      filename = `${filename}.json`;
      mime = 'application/json;charset=utf-8';
    }

    setExportPreview({ format, text });
    triggerDownload(filename, text, mime);
  };

  const handleSubmitCorrection = (event) => {
    event.preventDefault();
    const res = createCorrectionSubmission({
      targetRecordId: corrTargetId,
      correctionType: corrType,
      description: corrDescription,
      referenceUrl: corrUrl,
      now: referenceDate,
    });
    if (!res.ok) {
      setCorrFeedback({ ok: false, messages: res.errors });
      return;
    }
    const nextSubmissions = [res.submission, ...submissions];
    setSubmissions(nextSubmissions);
    saveSubmissions(nextSubmissions);
    setCorrDescription('');
    setCorrUrl('');
    setCorrFeedback({
      ok: true,
      messages: [
        `Queued as unverified public submission (${res.submission.id}).`,
        res.submission.redactionsApplied.length > 0
          ? `Redacted sensitive patterns: ${res.submission.redactionsApplied.map((r) => r.type).join(', ')}.`
          : 'No reading-history or sensitive identifiers detected.',
      ],
    });
  };

  const handleReviewTransition = (submission, nextStatus) => {
    const res = transitionCorrectionStatus({
      submission,
      nextStatus,
      actorRole,
      note: reviewNote,
      now: referenceDate,
    });
    if (!res.ok) {
      setReviewFeedback({ ok: false, message: res.error });
      return;
    }
    const nextSubmissions = submissions.map((item) =>
      item.id === submission.id ? res.submission : item
    );
    const nextAudit = [res.auditEntry, ...auditLog];
    setSubmissions(nextSubmissions);
    setAuditLog(nextAudit);
    saveSubmissions(nextSubmissions);
    saveAuditLog(nextAudit);
    setReviewNote('');
    setReviewFeedback({
      ok: true,
      message: `Updated ${submission.id} to "${nextStatus}" as ${ROLE_LABELS[actorRole]}.`,
    });
  };

  const handleValidateInput = () => {
    try {
      const parsed = JSON.parse(validatorInput);
      setValidatorResult(validateRecord(parsed));
    } catch (err) {
      setValidatorResult({
        valid: false,
        errors: [`Invalid JSON: ${err.message}`],
        warnings: [],
        record: null,
      });
    }
  };

  const canViewQueue = hasPermission(actorRole, 'view_correction_queue');
  const canViewAudit = hasPermission(actorRole, 'view_audit_trail');
  const canExportUnverified = hasPermission(actorRole, 'export_unverified_submissions');
  const canRunValidator = hasPermission(actorRole, 'run_ingestion_batch');

  return (
    <div className="section lae-root">
      <main className="container" id="main-content">
        <Link to="/learn" className="lae-back-link">
          ← Back to Civic Learning &amp; Public Tools
        </Link>

        <header className="lae-header">
          <p className="lae-kicker">Issue #5643 · Public Disclosure Explorer · Schema v1.0.0</p>
          <h1>Public District Public Library Collection Development &amp; Acquisition Disclosure Explorer</h1>
          <p className="lae-lead">
            Cross-source reference linking published collection development policies, public acquisition notices,
            approved book budgets, and new catalogue updates across district public libraries.
          </p>
        </header>

        <div className="lae-callout lae-callout--scope" role="region" aria-label="Scope and privacy notice">
          <strong>Scope, Non-Certification &amp; Privacy Notice:</strong> This explorer provides{' '}
          <strong>no</strong> official accreditation, compliance certification, legal decision, or automatic government
          transaction. Every official policy and budget figure carries a source URL and review date.{' '}
          <strong>User suggestions are strictly separated from acquisition decisions</strong>, and{' '}
          <strong>zero personal reading history or patron borrowing data is collected</strong>.
          Illustrative catalog entries demonstrate the schema — verify live disclosures on the linked official portals.
        </div>

        {explorerState.conflicts.length > 0 && (
          <div className="lae-callout lae-callout--danger" role="alert">
            <strong>{explorerState.conflicts.length} Cross-Source Conflict(s) Detected:</strong>{' '}
            {explorerState.conflicts.map((c) => c.summary).join(' ')}
          </div>
        )}

        <section aria-label="Disclosure summary metrics">
          <div className="lae-kpi-grid">
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Official Records</span>
              <span className="lae-kpi-value">{explorerState.records.length}</span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Traceable Material Docs</span>
              <span className="lae-kpi-value">
                {explorerState.traceability.tracedCount}/{explorerState.traceability.totalMaterialRecords}
              </span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Healthy</span>
              <span className="lae-kpi-value">{explorerState.healthCounts.healthy}</span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Conflicting</span>
              <span className="lae-kpi-value">{explorerState.healthCounts.conflicting}</span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Stale / Warning</span>
              <span className="lae-kpi-value">
                {explorerState.healthCounts.stale + explorerState.healthCounts.review_warning}
              </span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Unavailable</span>
              <span className="lae-kpi-value">{explorerState.healthCounts.unavailable}</span>
            </div>
            <div className="lae-kpi-card">
              <span className="lae-kpi-label">Public Submissions</span>
              <span className="lae-kpi-value">{submissions.length}</span>
            </div>
          </div>
        </section>

        {/* Role preview control — strictly client-side demonstration */}
        <div className="lae-callout lae-callout--info">
          <div className="lae-actions-row" style={{ marginBlock: 0 }}>
            <label htmlFor="lae-role-select">
              <strong>Editorial Role Preview (client-side only):</strong>
            </label>
            <select
              id="lae-role-select"
              className="lae-select"
              style={{ maxWidth: '15rem' }}
              value={actorRole}
              onChange={(e) => setActorRole(e.target.value)}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <span>
              Production deployments must enforce permissions via server-verified identity claims.
            </span>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="lae-tablist" role="tablist" aria-label="Library disclosure explorer sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              className="lae-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* ── TAB 1: Explorer & Cross-Source Search ── */}
        {activeTab === 'explorer' && (
          <section
            id="panel-explorer"
            role="tabpanel"
            aria-labelledby="tab-explorer"
          >
            <div className="lae-filter-bar" role="search" aria-label="Filter library disclosures">
              <div className="lae-field">
                <label htmlFor="lae-q">Search across sources</label>
                <input
                  id="lae-q"
                  type="search"
                  className="lae-input"
                  placeholder="Policy, budget, OPAC, Braille..."
                  value={filters.query}
                  onChange={(e) => updateFilter('query', e.target.value)}
                />
              </div>

              <div className="lae-field">
                <label htmlFor="lae-loc">District Library</label>
                <select
                  id="lae-loc"
                  className="lae-select"
                  value={filters.locationId}
                  onChange={(e) => updateFilter('locationId', e.target.value)}
                >
                  <option value="all">All district libraries</option>
                  {explorerState.locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.district} — {loc.state}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lae-field">
                <label htmlFor="lae-layer">Data Layer</label>
                <select
                  id="lae-layer"
                  className="lae-select"
                  value={filters.dataLayer}
                  onChange={(e) => updateFilter('dataLayer', e.target.value)}
                >
                  <option value="all">All layers (clearly tagged)</option>
                  <option value="official">Official records only</option>
                  <option value="derived">Derived notices only</option>
                  <option value="public_submission">Public submissions only</option>
                </select>
              </div>

              <div className="lae-field">
                <label htmlFor="lae-entity">Entity Type</label>
                <select
                  id="lae-entity"
                  className="lae-select"
                  value={filters.entityType}
                  onChange={(e) => updateFilter('entityType', e.target.value)}
                >
                  <option value="all">All entities</option>
                  {ENTITY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                  <option value="derived_notice">derived_notice</option>
                  <option value="public_submission">public_submission</option>
                </select>
              </div>

              <div className="lae-field">
                <label htmlFor="lae-cat">Document Category</label>
                <select
                  id="lae-cat"
                  className="lae-select"
                  value={filters.category}
                  onChange={(e) => updateFilter('category', e.target.value)}
                >
                  <option value="all">All categories</option>
                  {DOCUMENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lae-field">
                <label htmlFor="lae-fy">Fiscal Year</label>
                <select
                  id="lae-fy"
                  className="lae-select"
                  value={filters.fiscalYear}
                  onChange={(e) => updateFilter('fiscalYear', e.target.value)}
                >
                  <option value="all">All years</option>
                  {explorerState.fiscalYears.map((fy) => (
                    <option key={fy} value={fy}>
                      FY {fy}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lae-field">
                <label htmlFor="lae-health">Source Health</label>
                <select
                  id="lae-health"
                  className="lae-select"
                  value={filters.healthStatus}
                  onChange={(e) => updateFilter('healthStatus', e.target.value)}
                >
                  <option value="all">All health states</option>
                  {HEALTH_STATUSES.map((hs) => (
                    <option key={hs} value={hs}>
                      {HEALTH_LABELS[hs]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="lae-actions-row">
              <button type="button" className="lae-btn" onClick={resetFilters}>
                Reset filters
              </button>
              <button
                type="button"
                className="lae-btn lae-btn--primary"
                onClick={() => handleGenerateExport('json')}
              >
                Export JSON
              </button>
              <button
                type="button"
                className="lae-btn"
                onClick={() => handleGenerateExport('csv')}
              >
                Export CSV (Safe)
              </button>
              <button
                type="button"
                className="lae-btn"
                onClick={() => handleGenerateExport('markdown')}
              >
                Export Citations (.md)
              </button>
              {canExportUnverified && (
                <label>
                  <input
                    type="checkbox"
                    checked={includeUnverifiedInExport}
                    onChange={(e) => setIncludeUnverifiedInExport(e.target.checked)}
                  />{' '}
                  Include unverified submissions in JSON export
                </label>
              )}
              <span>
                Showing <strong>{filteredItems.length}</strong> record(s) · Saved refs:{' '}
                <strong>{savedRefIds.length}</strong>
              </span>
            </div>

            {exportPreview.text && (
              <div className="lae-card" aria-label="Export preview">
                <div className="lae-actions-row" style={{ marginTop: 0 }}>
                  <strong>Latest Export Preview ({exportPreview.format.toUpperCase()})</strong>
                  <button
                    type="button"
                    className="lae-btn"
                    onClick={() => setExportPreview({ format: '', text: '' })}
                  >
                    Close preview
                  </button>
                </div>
                <pre className="lae-export-preview">{exportPreview.text}</pre>
              </div>
            )}

            <div className="lae-table-wrap">
              <table className="lae-table">
                <caption>
                  Cross-source library disclosure register ({filteredItems.length} rows — official, derived, and public
                  submissions clearly separated)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Title &amp; ID</th>
                    <th scope="col">Data Layer</th>
                    <th scope="col">Entity / Category</th>
                    <th scope="col">District / Scope</th>
                    <th scope="col">Version &amp; Dates</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.length === 0 ? (
                    <tr>
                      <td colSpan={7}>No disclosure records match the current filters.</td>
                    </tr>
                  ) : (
                    filteredItems.map((item) => {
                      const isSaved = savedRefIds.includes(item.id);
                      return (
                        <tr key={`${item.dataLayer}-${item.id}`}>
                          <td>
                            <strong>{item.title}</strong>
                            <div>
                              <code>{item.id}</code>
                              {item.fiscalYear ? ` · FY ${item.fiscalYear}` : ''}
                            </div>
                          </td>
                          <td>
                            <span className={`lae-badge lae-badge--layer-${item.dataLayer}`}>
                              {LAYER_LABELS[item.dataLayer] || item.dataLayer}
                            </span>
                          </td>
                          <td>
                            {item.entityType}
                            <div>{item.category.replace(/_/g, ' ')}</div>
                          </td>
                          <td>{item.locationName}</td>
                          <td>
                            v{item.documentVersion || '1.0.0'}
                            <div>Pub: {formatShortDate(item.publishedAt)}</div>
                            <div>Rev: {formatShortDate(item.reviewedAt)}</div>
                          </td>
                          <td>
                            <span className={`lae-badge lae-badge--${item.healthStatus}`}>
                              {HEALTH_LABELS[item.healthStatus] || item.healthStatus}
                            </span>
                          </td>
                          <td>
                            <div className="lae-actions-row" style={{ marginBlock: 0 }}>
                              <button
                                type="button"
                                className="lae-btn"
                                onClick={() => setSelectedItemId(item.id)}
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                className="lae-btn"
                                aria-pressed={isSaved}
                                onClick={() => toggleSaveReference(item.id)}
                              >
                                {isSaved ? 'Saved' : 'Save ref'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {selectedItem && (
              <aside className="lae-detail-panel" aria-label="Selected disclosure provenance details">
                <div className="lae-actions-row" style={{ marginTop: 0 }}>
                  <h2 style={{ margin: 0 }}>{selectedItem.title}</h2>
                  <button
                    type="button"
                    className="lae-btn"
                    onClick={() => setSelectedItemId('')}
                  >
                    Close details
                  </button>
                </div>
                <p>{selectedItem.summary}</p>
                <dl className="lae-meta-list">
                  <dt>Record ID</dt>
                  <dd>
                    <code>{selectedItem.id}</code>
                  </dd>
                  <dt>Data Layer</dt>
                  <dd>{LAYER_LABELS[selectedItem.dataLayer] || selectedItem.dataLayer}</dd>
                  <dt>Source Name</dt>
                  <dd>{selectedItem.sourceName || 'Unavailable'}</dd>
                  <dt>Source URL</dt>
                  <dd>
                    {selectedItem.sourceUrl ? (
                      <a href={selectedItem.sourceUrl} target="_blank" rel="noopener noreferrer">
                        {selectedItem.sourceUrl}
                      </a>
                    ) : (
                      'No external source URL (derived / internal)'
                    )}
                  </dd>
                  <dt>Published</dt>
                  <dd>{formatShortDate(selectedItem.publishedAt)}</dd>
                  <dt>Retrieved</dt>
                  <dd>{formatShortDate(selectedItem.retrievedAt)}</dd>
                  <dt>Reviewed</dt>
                  <dd>{formatShortDate(selectedItem.reviewedAt)}</dd>
                  <dt>Document Version</dt>
                  <dd>v{selectedItem.documentVersion}</dd>
                  <dt>Health Check</dt>
                  <dd>
                    <span className={`lae-badge lae-badge--${selectedItem.healthStatus}`}>
                      {HEALTH_LABELS[selectedItem.healthStatus]}
                    </span>{' '}
                    — {selectedItem.healthReason}
                  </dd>
                </dl>
              </aside>
            )}
          </section>
        )}

        {/* ── TAB 2: Budgets, Policies & Separation from Suggestions ── */}
        {activeTab === 'budgets' && (
          <section id="panel-budgets" role="tabpanel" aria-labelledby="tab-budgets">
            <h2>Approved Budgets, Policies &amp; Official Acquisition Decisions</h2>
            <p>
              Total official approved book budgets across catalogued cycles:{' '}
              <strong>{formatInr(explorerState.budgetSummary.totalApprovedBudgetInr)}</strong> · Committed:{' '}
              <strong>{formatInr(explorerState.budgetSummary.totalCommittedInr)}</strong> · Newly catalogued titles:{' '}
              <strong>{explorerState.budgetSummary.totalTitlesAdded.toLocaleString('en-IN')}</strong>.
            </p>

            <div className="lae-split-grid">
              <div className="lae-card">
                <h3>Official Acquisition Decisions (Sourced)</h3>
                <p>
                  Backed by published collection policies, sanction orders, and OPAC catalogue lists.
                </p>
                {explorerState.projects.map((proj) => {
                  const loc = explorerState.locationMap.get(proj.locationId);
                  const health = explorerState.healthById[proj.id];
                  return (
                    <article key={proj.id} className="lae-callout lae-callout--scope">
                      <div className="lae-actions-row" style={{ marginTop: 0 }}>
                        <strong>{proj.title}</strong>
                        <span className={`lae-badge lae-badge--${health?.status || 'healthy'}`}>
                          {HEALTH_LABELS[health?.status] || 'Healthy'}
                        </span>
                      </div>
                      <dl className="lae-meta-list">
                        <dt>Library</dt>
                        <dd>{loc?.name || proj.locationId}</dd>
                        <dt>Fiscal Year</dt>
                        <dd>FY {proj.fiscalYear}</dd>
                        <dt>Decision Status</dt>
                        <dd>{proj.decisionStatus.replace(/_/g, ' ')}</dd>
                        <dt>Approved Budget</dt>
                        <dd>{formatInr(proj.approvedBudgetInr)}</dd>
                        <dt>Titles Added</dt>
                        <dd>{proj.titlesAddedCount.toLocaleString('en-IN')}</dd>
                        <dt>Source</dt>
                        <dd>
                          <a href={proj.provenance.sourceUrl} target="_blank" rel="noopener noreferrer">
                            {proj.provenance.sourceName}
                          </a>{' '}
                          (reviewed {formatShortDate(proj.provenance.reviewedAt)})
                        </dd>
                      </dl>
                    </article>
                  );
                })}
              </div>

              <div className="lae-card">
                <h3>User Suggestions &amp; Observations (Not Decisions)</h3>
                <p>
                  Public suggestions never alter approved budgets or acquisition decisions without formal selection
                  committee approval and published official notice.
                </p>
                {submissions.length === 0 ? (
                  <p>No public suggestions queued.</p>
                ) : (
                  submissions.map((sub) => (
                    <article key={sub.id} className="lae-callout lae-callout--warn">
                      <span className="lae-badge lae-badge--layer-public_submission">
                        Public Submission · Not an Acquisition Decision
                      </span>
                      <p style={{ marginBlock: '0.4rem' }}>{sub.description}</p>
                      <small>
                        Target: <code>{sub.targetRecordId}</code> · Status: <strong>{sub.status}</strong> · Submitted:{' '}
                        {formatShortDate(sub.submittedAt)}
                      </small>
                    </article>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── TAB 3: Chronological Timeline ── */}
        {activeTab === 'timeline' && (
          <section id="panel-timeline" role="tabpanel" aria-labelledby="tab-timeline">
            <h2>Cross-Source Disclosure Timeline</h2>
            <p>
              Reverse-chronological record of policy revisions, public acquisition notices, approved budgets, catalogue
              additions, and public submissions (visually tagged by data layer).
            </p>
            <ol className="lae-timeline">
              {timelineEvents.map((ev) => (
                <li key={ev.id} className="lae-timeline-item">
                  <div className="lae-actions-row" style={{ marginTop: 0 }}>
                    <strong>{formatShortDate(ev.date)}</strong>
                    <span className={`lae-badge lae-badge--layer-${ev.dataLayer}`}>
                      {LAYER_LABELS[ev.dataLayer]}
                    </span>
                    <span className={`lae-badge lae-badge--${ev.healthStatus}`}>
                      {HEALTH_LABELS[ev.healthStatus]}
                    </span>
                  </div>
                  <h3 style={{ marginBlock: '0.3rem' }}>{ev.title}</h3>
                  <p style={{ marginBlock: '0.25rem' }}>{ev.summary}</p>
                  <small>
                    {ev.locationName} · Version: {ev.documentVersion} · Source: {ev.sourceName}
                  </small>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* ── TAB 4: Version Diff & Ingestion Validator ── */}
        {activeTab === 'versions' && (
          <section id="panel-versions" role="tabpanel" aria-labelledby="tab-versions">
            <h2>Schema Version Changes &amp; Document Revision Diffs</h2>

            {versionedDocs.map((doc) => {
              const previous = doc.archivedHistory[doc.archivedHistory.length - 1];
              const diff = diffRecordVersions(previous, doc);
              return (
                <div key={doc.id} className="lae-card" style={{ marginBottom: '1rem' }}>
                  <h3>
                    {doc.title} — v{diff.previousVersion} → v{diff.nextVersion} ({diff.changeCount} field changes)
                  </h3>
                  <div className="lae-table-wrap">
                    <table className="lae-table">
                      <caption>Field-level revision diff for {doc.id}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">Previous (v{diff.previousVersion})</th>
                          <th scope="col">Current (v{diff.nextVersion})</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diff.changes.map((ch) => (
                          <tr key={ch.field}>
                            <td>
                              <code>{ch.field}</code>
                            </td>
                            <td>{typeof ch.before === 'object' ? JSON.stringify(ch.before) : String(ch.before)}</td>
                            <td>{typeof ch.after === 'object' ? JSON.stringify(ch.after) : String(ch.after)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}

            {migratedLegacyDemo && (
              <div className="lae-callout lae-callout--info">
                <strong>Legacy Schema Migration Check (v0.9.0 → v1.0.0):</strong> Record{' '}
                <code>{migratedLegacyDemo.id}</code> auto-migrated from{' '}
                <code>{migratedLegacyDemo.migratedFromVersion}</code> to{' '}
                <code>{migratedLegacyDemo.schemaVersion}</code> with preserved official URL{' '}
                <code>{migratedLegacyDemo.provenance.sourceUrl}</code>.
              </div>
            )}

            <div className="lae-card">
              <h3>Source Record Validation Sandbox</h3>
              {!canRunValidator ? (
                <p>
                  Running batch ingestion validation requires the <strong>Disclosure Editor</strong> or{' '}
                  <strong>Schema Maintainer</strong> role preview above.
                </p>
              ) : (
                <>
                  <label htmlFor="lae-validator-input">
                    Paste a disclosure record JSON (supports schema v0.9.0 migration &amp; reading-history checks):
                  </label>
                  <textarea
                    id="lae-validator-input"
                    className="lae-textarea"
                    style={{ minHeight: '10rem', marginTop: '0.4rem', fontFamily: 'monospace' }}
                    value={validatorInput}
                    onChange={(e) => setValidatorInput(e.target.value)}
                  />
                  <div className="lae-actions-row">
                    <button
                      type="button"
                      className="lae-btn lae-btn--primary"
                      onClick={handleValidateInput}
                    >
                      Validate Record
                    </button>
                  </div>
                  {validatorResult && (
                    <div
                      className={`lae-callout ${validatorResult.valid ? 'lae-callout--scope' : 'lae-callout--danger'}`}
                      role="status"
                    >
                      <strong>{validatorResult.valid ? 'VALID RECORD' : 'VALIDATION FAILED'}</strong>
                      {validatorResult.errors.length > 0 && (
                        <ul>
                          {validatorResult.errors.map((err) => (
                            <li key={err}>{err}</li>
                          ))}
                        </ul>
                      )}
                      {validatorResult.warnings.length > 0 && (
                        <ul>
                          {validatorResult.warnings.map((w) => (
                            <li key={w}>Warning: {w}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* ── TAB 5: Public Correction Workflow & Editorial Review Queue ── */}
        {activeTab === 'corrections' && (
          <section id="panel-corrections" role="tabpanel" aria-labelledby="tab-corrections">
            <h2>Public Correction Workflow &amp; Role-Based Editorial Review</h2>
            <div className="lae-split-grid">
              <div className="lae-card">
                <h3>Submit a Public Correction or Collection Observation</h3>
                <p>
                  Do <strong>not</strong> enter personal reading history, library card numbers, emails, phone numbers,
                  Aadhaar, or PAN details. Automatic client-side redaction runs before queuing. Stored locally in this
                  browser preview only.
                </p>
                <form onSubmit={handleSubmitCorrection}>
                  <div className="lae-field" style={{ marginBottom: '0.7rem' }}>
                    <label htmlFor="lae-corr-target">Target Record ID</label>
                    <select
                      id="lae-corr-target"
                      className="lae-select"
                      value={corrTargetId}
                      onChange={(e) => setCorrTargetId(e.target.value)}
                    >
                      {explorerState.records.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.id} — {r.title || r.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lae-field" style={{ marginBottom: '0.7rem' }}>
                    <label htmlFor="lae-corr-type">Submission Category</label>
                    <select
                      id="lae-corr-type"
                      className="lae-select"
                      value={corrType}
                      onChange={(e) => setCorrType(e.target.value)}
                    >
                      {CORRECTION_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lae-field" style={{ marginBottom: '0.7rem' }}>
                    <label htmlFor="lae-corr-desc">Description (minimum 15 characters)</label>
                    <textarea
                      id="lae-corr-desc"
                      className="lae-textarea"
                      value={corrDescription}
                      onChange={(e) => setCorrDescription(e.target.value)}
                      placeholder="Cite the public notice, broken link, or discrepancy..."
                    />
                  </div>

                  {liveRedactionPreview && (
                    <div className="lae-callout lae-callout--warn" role="status">
                      <strong>Privacy Redaction Preview:</strong> Detected{' '}
                      {livePiiCheck.types.join(', ')}. Stored text will be sanitized to:{' '}
                      <code>{liveRedactionPreview.sanitizedText}</code>
                    </div>
                  )}

                  <div className="lae-field" style={{ marginBottom: '0.7rem' }}>
                    <label htmlFor="lae-corr-url">Optional Public HTTPS Reference URL</label>
                    <input
                      id="lae-corr-url"
                      type="url"
                      className="lae-input"
                      placeholder="https://dpl.gov.in/..."
                      value={corrUrl}
                      onChange={(e) => setCorrUrl(e.target.value)}
                    />
                  </div>

                  <button type="submit" className="lae-btn lae-btn--primary">
                    Queue Public Submission
                  </button>
                </form>

                {corrFeedback && (
                  <div
                    className={`lae-callout ${corrFeedback.ok ? 'lae-callout--scope' : 'lae-callout--danger'}`}
                    role="status"
                  >
                    {corrFeedback.messages.map((msg) => (
                      <div key={msg}>{msg}</div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lae-card">
                <h3>Editorial Review Queue ({ROLE_LABELS[actorRole]})</h3>
                {!canViewQueue ? (
                  <p>
                    The editorial review queue is restricted to <strong>Contributor</strong>,{' '}
                    <strong>Editorial Reviewer</strong>, <strong>Disclosure Editor</strong>, and{' '}
                    <strong>Schema Maintainer</strong> roles. Switch the role preview selector above to inspect review
                    controls.
                  </p>
                ) : (
                  <>
                    <div className="lae-field" style={{ marginBottom: '0.75rem' }}>
                      <label htmlFor="lae-review-note">Review Note (auto-redacted)</label>
                      <input
                        id="lae-review-note"
                        type="text"
                        className="lae-input"
                        value={reviewNote}
                        onChange={(e) => setReviewNote(e.target.value)}
                        placeholder="Optional verification note..."
                      />
                    </div>
                    {reviewFeedback && (
                      <div
                        className={`lae-callout ${reviewFeedback.ok ? 'lae-callout--scope' : 'lae-callout--danger'}`}
                        role="status"
                      >
                        {reviewFeedback.message}
                      </div>
                    )}
                    {submissions.map((sub) => {
                      const nextOptions = CORRECTION_TRANSITIONS[sub.status] || [];
                      return (
                        <article key={sub.id} className="lae-callout lae-callout--info">
                          <div className="lae-actions-row" style={{ marginTop: 0 }}>
                            <code>{sub.id}</code>
                            <span className="lae-badge lae-badge--layer-public_submission">{sub.status}</span>
                          </div>
                          <p style={{ marginBlock: '0.35rem' }}>{sub.description}</p>
                          <small>
                            Target: <code>{sub.targetRecordId}</code> · Official Decision: <strong>No</strong>
                          </small>
                          {nextOptions.length > 0 && (
                            <div className="lae-actions-row">
                              {nextOptions.map((targetStatus) => (
                                <button
                                  key={targetStatus}
                                  type="button"
                                  className="lae-btn"
                                  onClick={() => handleReviewTransition(sub, targetStatus)}
                                >
                                  Mark {targetStatus.replace(/_/g, ' ')}
                                </button>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}

                    {canViewAudit && auditLog.length > 0 && (
                      <div style={{ marginTop: '1rem' }}>
                        <h4>Editorial Audit Trail ({auditLog.length})</h4>
                        <ul>
                          {auditLog.slice(0, 8).map((entry) => (
                            <li key={entry.id}>
                              <code>{formatShortDate(entry.at)}</code> — <strong>{entry.actorRole}</strong>:{' '}
                              {entry.targetId} ({entry.fromStatus} → {entry.toStatus})
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ── TAB 6: Governance, Update Frequency & Maintenance Ownership ── */}
        {activeTab === 'governance' && (
          <section id="panel-governance" role="tabpanel" aria-labelledby="tab-governance">
            <h2>Update Frequency, Source Limitations &amp; Maintenance Ownership</h2>

            <div className="lae-table-wrap" style={{ marginBottom: '1rem' }}>
              <table className="lae-table">
                <caption>Scheduled update frequencies and verification sources</caption>
                <thead>
                  <tr>
                    <th scope="col">Dataset / Check</th>
                    <th scope="col">Target Frequency</th>
                    <th scope="col">Primary Source Channel</th>
                  </tr>
                </thead>
                <tbody>
                  {UPDATE_FREQUENCY_ROWS.map(([name, freq, source]) => (
                    <tr key={name}>
                      <td>{name}</td>
                      <td>{freq}</td>
                      <td>{source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lae-card-grid">
              <div className="lae-card">
                <h3>Source Limitations</h3>
                <ul>
                  <li>
                    District library boards publish policies, budget orders, and OPAC new-arrival lists on independent
                    schedules; gaps between sanction and catalogue publication are expected.
                  </li>
                  <li>
                    Supplementary budget sheets may appear without explicit supersession language, triggering an
                    automated <strong>Conflicting</strong> badge until clarified by official corrigendum.
                  </li>
                  <li>
                    Unreachable PDFs retain the last verified snapshot with an explicit <strong>Unavailable</strong>{' '}
                    badge and original retrieval timestamp.
                  </li>
                  <li>
                    Illustrative catalog data demonstrates schema compliance and must be cross-checked on the linked
                    official government portals.
                  </li>
                </ul>
              </div>

              <div className="lae-card">
                <h3>Maintenance Ownership</h3>
                <dl className="lae-meta-list">
                  <dt>Module Maintainers</dt>
                  <dd>Civic-Help-Setu Public Knowledge &amp; Library Transparency Working Group</dd>
                  <dt>Editorial Review</dt>
                  <dd>Designated District Library Disclosure Reviewer</dd>
                  <dt>Schema Steward</dt>
                  <dd>Civic Data Schema Working Group (v1.0.0)</dd>
                  <dt>Escalation Channel</dt>
                  <dd>Repository Issue Tracker (label: library-acquisition-explorer) citing public record IDs only</dd>
                  <dt>Out-of-Scope</dt>
                  <dd>No official accreditation, compliance certification, legal decision, or automatic transaction</dd>
                </dl>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
