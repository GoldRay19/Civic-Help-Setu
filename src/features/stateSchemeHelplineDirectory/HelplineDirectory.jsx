/**
 * @file HelplineDirectory.jsx
 * @description Accessible UI for the Public State Government Scheme Helpline Quality
 * and Contact Change History Directory (#5642).
 *
 * Guarantees surfaced in UI:
 * - Official helpline numbers only (validated HTTPS `.gov.in` / `.nic.in` provenance).
 * - Changed and withdrawn numbers archived with effective dates and circular references.
 * - Stale, conflicting, unavailable, and missing-provenance records visibly distinguished.
 * - Strict visual and structural separation between `official`, `derived`, and
 *   `public_submission` layers; unverified crowd-sourced numbers are never promoted.
 * - Client-side role preview illustrates least-privilege editorial boundaries.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MAINTENANCE_OWNERSHIP,
  REFERENCE_AUDIT_DATE,
  SOURCE_LIMITATIONS,
  UPDATE_FREQUENCY_POLICY,
  createInitialDataset,
} from './catalog.js';
import {
  buildContactChangeTimeline,
  buildEnrichedDirectory,
  computeDirectoryMetrics,
  filterDirectoryRows,
  getArchivedAndWithdrawnContacts,
} from './directoryEngine.js';
import { buildDemoIngestionBatch, ingestBatch } from './ingestion.js';
import {
  ROLE_LABELS,
  ROLES,
  applyEditorialAction,
  canPerformAction,
  createCorrectionSubmission,
  exportCitationsAsMarkdown,
  exportDirectoryAsCsv,
  exportDirectoryAsJson,
  redactSensitiveText,
} from './privacy.js';
import {
  CONTACT_STATUSES,
  SCHEMA_DEFINITIONS,
  SCHEMA_VERSION,
  SCHEME_CATEGORIES,
  isOfficialHttpsUrl,
  isSafeHttpsUrl,
} from './schemas.js';
import { clearDirectoryState, loadDirectoryState, saveDirectoryState } from './storage.js';
import './helplineDirectory.css';

const STORAGE_NAMESPACE = 'state_scheme_helpline_5642';

const TABS = [
  { id: 'directory', label: 'Official Directory' },
  { id: 'timeline', label: 'Contact Change Timeline' },
  { id: 'archived', label: 'Archived & Withdrawn' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'corrections', label: 'Public Corrections & Review' },
  { id: 'schemas', label: 'Schemas & Docs' },
  { id: 'export', label: 'Export References' },
];

const HEALTH_LABELS = {
  healthy: 'Healthy',
  warning: 'Review Warning',
  stale: 'Stale (>180d)',
  conflicting: 'Conflicting Sources',
  unavailable: 'Unavailable Source',
  missing_provenance: 'Missing Provenance',
};

const ISSUE_TYPE_LABELS = {
  number_changed: 'Official number changed',
  number_withdrawn: 'Official number withdrawn',
  conflicting_official_pages: 'Conflicting official pages',
  stale_listing: 'Stale / outdated review date',
  hours_or_language_mismatch: 'Hours or language mismatch',
  broken_official_link: 'Broken / unreachable official link',
};

function SafeExternalLink({ url, label }) {
  if (!isSafeHttpsUrl(url)) {
    return <span>{label || 'Unavailable link'}</span>;
  }
  const officialTag = isOfficialHttpsUrl(url) ? ' (official HTTPS)' : ' (HTTPS)';
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {label || url}
      {officialTag}
    </a>
  );
}

export default function HelplineDirectory() {
  const [dataset, setDataset] = useState(() => createInitialDataset());
  const [storageMode, setStorageMode] = useState('memory');
  const [activeTab, setActiveTab] = useState('directory');
  const [activeRole, setActiveRole] = useState('public_viewer');
  const [selectedServiceId, setSelectedServiceId] = useState('svc-mh-agri-v2-active');

  // Filter state
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [includeArchived, setIncludeArchived] = useState(true);

  // Ingestion preview state
  const [ingestionResult, setIngestionResult] = useState(null);

  // Correction submission state
  const [corrTargetId, setCorrTargetId] = useState('svc-up-pds-stale');
  const [corrIssueType, setCorrIssueType] = useState('number_changed');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrOfficialUrl, setCorrOfficialUrl] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);

  // Editorial review state
  const [editorialNote, setEditorialNote] = useState('');
  const [promoDocNumber, setPromoDocNumber] = useState('');
  const [promoDocUrl, setPromoDocUrl] = useState('');
  const [promoEffectiveDate, setPromoEffectiveDate] = useState('');
  const [editorialFeedback, setEditorialFeedback] = useState(null);

  // Export state
  const [exportFormat, setExportFormat] = useState('json');
  const [includeUnverifiedInExport, setIncludeUnverifiedInExport] = useState(false);

  // Restore saved local workflow edits after mount (SSR safe)
  useEffect(() => {
    const loaded = loadDirectoryState(STORAGE_NAMESPACE);
    setStorageMode(loaded.storageMode);
    if (loaded.state && Array.isArray(loaded.state.correctionQueue) && Array.isArray(loaded.state.services)) {
      setDataset((prev) => ({
        ...prev,
        services: loaded.state.services,
        correctionQueue: loaded.state.correctionQueue,
      }));
    }
  }, []);

  function persistChanges(nextDataset) {
    setDataset(nextDataset);
    const saved = saveDirectoryState(STORAGE_NAMESPACE, {
      services: nextDataset.services,
      correctionQueue: nextDataset.correctionQueue,
    });
    setStorageMode(saved.storageMode);
  }

  function handleResetDemoData() {
    clearDirectoryState(STORAGE_NAMESPACE);
    setDataset(createInitialDataset());
    setIngestionResult(null);
    setCorrFeedback({ type: 'info', text: 'Reset directory state to initial illustrative seed data.' });
    setEditorialFeedback(null);
  }

  const enriched = useMemo(
    () => buildEnrichedDirectory(dataset, { referenceDate: REFERENCE_AUDIT_DATE }),
    [dataset],
  );

  const metrics = useMemo(
    () => computeDirectoryMetrics(enriched.rows, dataset, enriched.healthReport),
    [enriched, dataset],
  );

  const filteredRows = useMemo(
    () =>
      filterDirectoryRows(enriched.rows, {
        query,
        stateCode: stateFilter,
        category: categoryFilter,
        contactStatus: statusFilter,
        sourceHealth: healthFilter,
        officialOnly: true,
        includeArchived,
      }),
    [enriched.rows, query, stateFilter, categoryFilter, statusFilter, healthFilter, includeArchived],
  );

  const archivedRows = useMemo(
    () => getArchivedAndWithdrawnContacts(enriched.rows),
    [enriched.rows],
  );

  const timelineEvents = useMemo(() => buildContactChangeTimeline(dataset), [dataset]);

  const selectedService = useMemo(
    () => enriched.rows.find((r) => r.id === selectedServiceId) || enriched.rows[0] || null,
    [enriched.rows, selectedServiceId],
  );

  const liveRedactionPreview = useMemo(
    () => redactSensitiveText(corrSummary, { redactUnverifiedPhones: true }),
    [corrSummary],
  );

  const stateOptions = useMemo(() => {
    const map = new Map();
    (dataset.locations || []).forEach((l) => map.set(l.stateCode, l.stateName));
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [dataset.locations]);

  const exportOutput = useMemo(() => {
    if (exportFormat === 'csv') {
      return exportDirectoryAsCsv(enriched.rows);
    }
    if (exportFormat === 'markdown') {
      return exportCitationsAsMarkdown(enriched.rows, `${REFERENCE_AUDIT_DATE}T00:00:00Z`);
    }
    return exportDirectoryAsJson(enriched.rows, dataset.correctionQueue, {
      includePublicSubmissions: includeUnverifiedInExport,
      actorRole: activeRole,
      exportedAt: `${REFERENCE_AUDIT_DATE}T00:00:00Z`,
    });
  }, [exportFormat, enriched.rows, dataset.correctionQueue, includeUnverifiedInExport, activeRole]);

  function handleTabKeyDown(event, currentIndex) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveTab(TABS[(currentIndex + 1) % TABS.length].id);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveTab(TABS[(currentIndex - 1 + TABS.length) % TABS.length].id);
    }
  }

  function handleRunIngestionDemo() {
    if (!canPerformAction(activeRole, 'run_ingestion_batch')) return;
    const demoIncoming = buildDemoIngestionBatch();
    const result = ingestBatch(dataset.services, demoIncoming, {
      referenceDate: REFERENCE_AUDIT_DATE,
      allowMigration: true,
    });
    setIngestionResult(result);
    persistChanges({
      ...dataset,
      services: result.records,
    });
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const created = createCorrectionSubmission({
      targetServiceId: corrTargetId,
      issueType: corrIssueType,
      summary: corrSummary,
      citedOfficialUrl: corrOfficialUrl,
    });

    if (!created.ok) {
      setCorrFeedback({ type: 'error', text: created.errors.join(' ') });
      return;
    }

    const nextDataset = {
      ...dataset,
      correctionQueue: [created.submission, ...dataset.correctionQueue],
    };
    persistChanges(nextDataset);
    setCorrSummary('');
    setCorrOfficialUrl('');
    setCorrFeedback({
      type: 'success',
      text:
        created.submission.redactionCount > 0
          ? `Submission ${created.submission.id} queued in public_submission layer (unverified). ${created.submission.redactionCount} sensitive/unverified pattern(s) were automatically redacted.`
          : `Submission ${created.submission.id} queued in public_submission layer (unverified). It will not appear as an official helpline number.`,
    });
  }

  function handleEditorialDecision(submission, action) {
    const res = applyEditorialAction({
      submission,
      action,
      actorRole: activeRole,
      note: editorialNote,
      officialDocumentRef:
        action === 'promote_with_official_doc'
          ? {
              documentNumber: promoDocNumber,
              sourceUrl: promoDocUrl,
              effectiveDate: promoEffectiveDate,
            }
          : null,
    });

    if (!res.ok) {
      setEditorialFeedback({ type: 'error', text: res.error });
      return;
    }

    const nextQueue = dataset.correctionQueue.map((item) =>
      item.id === submission.id ? res.submission : item,
    );
    persistChanges({
      ...dataset,
      correctionQueue: nextQueue,
    });
    setEditorialNote('');
    setEditorialFeedback({
      type: 'success',
      text: `Updated ${submission.id} to "${res.submission.status}" as ${ROLE_LABELS[activeRole]}.`,
    });
  }

  function handleDownloadExport() {
    const ext = exportFormat === 'csv' ? 'csv' : exportFormat === 'markdown' ? 'md' : 'json';
    const mime =
      exportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : exportFormat === 'markdown'
          ? 'text/markdown;charset=utf-8'
          : 'application/json;charset=utf-8';
    const blob = new Blob([exportOutput], { type: mime });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `scheme-helpline-references-${REFERENCE_AUDIT_DATE}.${ext}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="section shd-workspace">
      <div className="container">
        <Link to="/learn" className="shd-back-link">
          ← Back to Learn tools
        </Link>

        <header className="shd-header">
          <p className="shd-kicker">NSOC26 · Provenance Registry v{SCHEMA_VERSION} · Issue #5642</p>
          <h1>State Government Scheme Helpline Quality &amp; Contact Change History Directory</h1>
          <p className="shd-lead">
            Track official state scheme helpline listings, circulars announcing contact changes, effective
            dates, withdrawn numbers, source-health checks, and verification history — with complete
            provenance and strict separation from unverified public submissions.
          </p>
        </header>

        <div className="shd-callout shd-callout--policy" role="note">
          <strong>Official-source-only &amp; non-certification guarantee:</strong> Helpline numbers appear
          only when backed by validated HTTPS <code>.gov.in</code> or <code>.nic.in</code> provenance.
          Changed and withdrawn numbers are archived rather than deleted. No unverified crowd-sourced number
          is promoted. This tool issues <strong>no official accreditation, compliance certification, legal
          decision, or automatic government transaction</strong>.
        </div>

        <div className="shd-callout shd-callout--info" role="note">
          <strong>Seed dataset notice:</strong> Records below illustrate the versioned schema using
          reference audit date <code>{REFERENCE_AUDIT_DATE}</code>. Always confirm live helpline numbers on
          the linked official government portal before calling.
        </div>

        <div className="shd-toolbar">
          <div className="shd-role-control">
            <label htmlFor="shd-role-select">
              <strong>Permission Preview Role:</strong>
            </label>
            <select
              id="shd-role-select"
              className="shd-select"
              value={activeRole}
              onChange={(e) => {
                setActiveRole(e.target.value);
                setEditorialFeedback(null);
              }}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <span className="shd-meta">
              Client-side preview only; production enforces server-verified identity claims.
            </span>
          </div>
          <div className="shd-role-control">
            <span className="shd-meta">
              Local persistence: <code>{storageMode}</code>
            </span>
            <button type="button" className="shd-btn" onClick={handleResetDemoData}>
              Reset seed data
            </button>
          </div>
        </div>

        <section className="shd-kpi-grid" aria-label="Directory summary metrics">
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.activeOfficialCount}</span>
            <span className="shd-kpi-label">Active Official Helplines</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.archivedOrWithdrawnCount}</span>
            <span className="shd-kpi-label">Archived / Withdrawn</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.healthyCount}</span>
            <span className="shd-kpi-label">Healthy Sources</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.staleCount + metrics.warningCount}</span>
            <span className="shd-kpi-label">Warning / Stale</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.conflictAlertCount}</span>
            <span className="shd-kpi-label">Conflicting Official</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.unavailableCount}</span>
            <span className="shd-kpi-label">Unavailable Sources</span>
          </div>
          <div className="shd-kpi-card">
            <span className="shd-kpi-value">{metrics.pendingQueueCount}</span>
            <span className="shd-kpi-label">Unverified Queue</span>
          </div>
        </section>

        <div className="shd-tablist" role="tablist" aria-label="Helpline directory views">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="shd-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Official Directory */}
        {activeTab === 'directory' && (
          <section id="panel-directory" role="tabpanel" aria-labelledby="tab-directory">
            <div className="shd-filters" aria-label="Search and filter official helplines">
              <label className="shd-field shd-field--wide" htmlFor="shd-search">
                <span>Search schemes, numbers, circulars, states, or departments</span>
                <input
                  id="shd-search"
                  type="search"
                  className="shd-input"
                  placeholder="e.g. MahaDBT, 1800, Karnataka, KRISHI/CIR/2026/089..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>

              <label className="shd-field" htmlFor="shd-state">
                <span>State</span>
                <select
                  id="shd-state"
                  className="shd-select"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                >
                  <option value="all">All states ({stateOptions.length})</option>
                  {stateOptions.map(([code, name]) => (
                    <option key={code} value={code}>
                      {name} ({code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="shd-field" htmlFor="shd-category">
                <span>Scheme Category</span>
                <select
                  id="shd-category"
                  className="shd-select"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                >
                  <option value="all">All categories</option>
                  {SCHEME_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>

              <label className="shd-field" htmlFor="shd-status">
                <span>Contact Status</span>
                <select
                  id="shd-status"
                  className="shd-select"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  {CONTACT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="shd-field" htmlFor="shd-health">
                <span>Source Health</span>
                <select
                  id="shd-health"
                  className="shd-select"
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value)}
                >
                  <option value="all">All health states</option>
                  {Object.entries(HEALTH_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="shd-field--wide shd-checkbox-row">
                <label>
                  <input
                    type="checkbox"
                    checked={includeArchived}
                    onChange={(e) => setIncludeArchived(e.target.checked)}
                  />{' '}
                  Show archived (changed &amp; withdrawn) contacts inline
                </label>
                <span className="shd-meta">
                  Layer lock: <span className="shd-badge shd-badge--official">official only</span> (unverified
                  submissions excluded)
                </span>
              </div>
            </div>

            <div className="shd-table-wrap">
              <table className="shd-table">
                <caption>
                  Verified Official State Scheme Helplines ({filteredRows.length} shown)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Scheme &amp; Authority</th>
                    <th scope="col">State</th>
                    <th scope="col">Official Helpline</th>
                    <th scope="col">Status &amp; Health</th>
                    <th scope="col">Effective &amp; Reviewed</th>
                    <th scope="col">Source &amp; Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        No official helpline records match the current filters. Try clearing your search or
                        changing the status filter.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const isArchived =
                        row.contactStatus === 'changed' || row.contactStatus === 'withdrawn';
                      return (
                        <tr key={row.id}>
                          <td>
                            <strong>{row.schemeName}</strong>
                            <div className="shd-meta">{row.authority?.name || row.authorityId}</div>
                            <div className="shd-meta">
                              {row.category} · <code>{row.serviceCode}</code>
                            </div>
                          </td>
                          <td>{row.location?.stateName || row.locationId}</td>
                          <td>
                            <span
                              className={`shd-number ${isArchived ? 'shd-number--archived' : ''}`}
                            >
                              {row.helplineNumber}
                            </span>
                            <div className="shd-meta">
                              {row.tollFree ? 'Toll-free' : 'Standard tariff'} · {row.operatingHours}
                            </div>
                            {row.replacedByServiceId && (
                              <div className="shd-meta">Replaced by {row.replacedByServiceId}</div>
                            )}
                          </td>
                          <td>
                            <span className={`shd-badge shd-badge--${row.contactStatus}`}>
                              {row.contactStatus}
                            </span>
                            <span className={`shd-badge shd-badge--${row.sourceHealth?.state}`}>
                              {HEALTH_LABELS[row.sourceHealth?.state] || row.sourceHealth?.state}
                            </span>
                            <span className="shd-badge shd-badge--official">official</span>
                          </td>
                          <td>
                            <div>From: {row.effectiveFrom}</div>
                            {row.effectiveTo && <div>To: {row.effectiveTo}</div>}
                            <div className="shd-meta">
                              Reviewed: {row.provenance?.reviewedAt}
                              {row.sourceHealth?.ageDays !== null
                                ? ` (${row.sourceHealth.ageDays}d ago)`
                                : ''}
                            </div>
                          </td>
                          <td>
                            <div>
                              <SafeExternalLink
                                url={row.provenance?.sourceUrl}
                                label={row.provenance?.sourceName}
                              />
                            </div>
                            <div className="shd-meta">v{row.provenance?.documentVersion}</div>
                            <button
                              type="button"
                              className="shd-btn"
                              style={{ marginTop: '0.35rem' }}
                              onClick={() => setSelectedServiceId(row.id)}
                            >
                              Inspect provenance
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {selectedService && (
              <article className="shd-card" aria-label="Selected record provenance details">
                <h3>Provenance &amp; Traceability Inspector: {selectedService.schemeName}</h3>
                <p className="shd-meta">
                  Record ID: <code>{selectedService.id}</code> · Layer:{' '}
                  <span className="shd-badge shd-badge--official">{selectedService.dataLayer}</span> ·
                  Schema: <code>v{selectedService.schemaVersion}</code> · Document Version:{' '}
                  <code>v{selectedService.provenance?.documentVersion}</code>
                </p>
                <p className="shd-meta">
                  Published: <code>{selectedService.provenance?.publishedAt}</code> · Retrieved:{' '}
                  <code>{selectedService.provenance?.retrievedAt}</code> · Last Reviewed:{' '}
                  <code>{selectedService.provenance?.reviewedAt}</code>
                </p>
                <p>{selectedService.changeSummary}</p>

                {selectedService.conflicts?.length > 0 && (
                  <div className="shd-callout shd-callout--danger">
                    <strong>Conflict detected:</strong>{' '}
                    {selectedService.conflicts.map((c) => c.summary).join(' ')}
                  </div>
                )}

                {selectedService.sourceHealth?.state === 'unavailable' && (
                  <div className="shd-callout shd-callout--warn">
                    <strong>Source unavailable:</strong>{' '}
                    {selectedService.sourceHealth.reasons.join(' ')}
                  </div>
                )}

                <h4>Traceable Statements (Every material fact linked to official source &amp; review date)</h4>
                <ul className="shd-diff-list">
                  {selectedService.traceabilityStatements.map((item, idx) => (
                    <li key={`${selectedService.id}-trace-${idx}`}>
                      {item.statement} — <em>{item.documentNumber}</em> (v{item.documentVersion}, reviewed{' '}
                      {item.reviewedAt}) · <SafeExternalLink url={item.sourceUrl} label="Source" />
                    </li>
                  ))}
                </ul>

                {selectedService.archivedHistory?.length > 0 && (
                  <>
                    <h4>Archived Previous Numbers</h4>
                    <ul className="shd-diff-list">
                      {selectedService.archivedHistory.map((h, i) => (
                        <li key={`${selectedService.id}-arch-${i}`}>
                          <code>{h.previousHelplineNumber || 'n/a'}</code> archived on {h.archivedAt} (v
                          {h.version}) — {h.reason}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </article>
            )}
          </section>
        )}

        {/* TAB 2: Contact Change Timeline */}
        {activeTab === 'timeline' && (
          <section id="panel-timeline" role="tabpanel" aria-labelledby="tab-timeline">
            <h2>Contact Change Circulars &amp; Version History Timeline</h2>
            <p className="shd-lead">
              Reverse-chronological timeline linking official helpline directories, change circulars,
              withdrawal notices, and computed field-level diffs between superseded and current versions.
            </p>
            {timelineEvents.map((evt) => (
              <article key={evt.id} className="shd-card">
                <div className="shd-meta">
                  <strong>{evt.date}</strong> · <span className="shd-badge shd-badge--official">{evt.eventType}</span>{' '}
                  {evt.availabilityState === 'unavailable' && (
                    <span className="shd-badge shd-badge--unavailable">Source Unavailable</span>
                  )}{' '}
                  · <code>{evt.documentNumber}</code> · v{evt.documentVersion}
                </div>
                <h3>{evt.title}</h3>
                <p>{evt.summary}</p>
                {(evt.previousHelplineNumber || evt.announcedHelplineNumber) && (
                  <p className="shd-meta">
                    {evt.previousHelplineNumber && (
                      <>
                        Previous: <span className="shd-number shd-number--archived">{evt.previousHelplineNumber}</span> →{' '}
                      </>
                    )}
                    {evt.announcedHelplineNumber && (
                      <>
                        Listed: <span className="shd-number">{evt.announcedHelplineNumber}</span>
                      </>
                    )}
                  </p>
                )}
                <p className="shd-meta">
                  Authority: {evt.authorityName} · Reviewed: {evt.reviewedAt} ·{' '}
                  <SafeExternalLink url={evt.sourceUrl} label="Official Document" />
                </p>
                {evt.diffs?.length > 0 && (
                  <details>
                    <summary>View field-level version diff ({evt.diffs.length} changed fields)</summary>
                    <ul className="shd-diff-list">
                      {evt.diffs.map((d) => (
                        <li key={`${evt.id}-${d.field}`}>
                          <code>{d.field}</code>: <span>{JSON.stringify(d.before)}</span> →{' '}
                          <strong>{JSON.stringify(d.after)}</strong>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </article>
            ))}
          </section>
        )}

        {/* TAB 3: Archived & Withdrawn */}
        {activeTab === 'archived' && (
          <section id="panel-archived" role="tabpanel" aria-labelledby="tab-archived">
            <h2>Archived, Changed &amp; Withdrawn Official Numbers</h2>
            <div className="shd-callout shd-callout--warn" role="note">
              Changed and withdrawn numbers are retained solely for audit history and citizen cross-checking
              against outdated posters or PDFs. Never delete superseded numbers silently.
            </div>
            <div className="shd-table-wrap">
              <table className="shd-table">
                <caption>Archived &amp; Replaced Helpline Records ({archivedRows.length})</caption>
                <thead>
                  <tr>
                    <th scope="col">Scheme &amp; State</th>
                    <th scope="col">Number</th>
                    <th scope="col">Lifecycle Warning</th>
                    <th scope="col">Replacement / History</th>
                    <th scope="col">Official Circular</th>
                  </tr>
                </thead>
                <tbody>
                  {archivedRows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.schemeName}</strong>
                        <div className="shd-meta">
                          {row.location?.stateName} · {row.authority?.name}
                        </div>
                      </td>
                      <td>
                        <span
                          className={`shd-number ${row.isArchivedRecord ? 'shd-number--archived' : ''}`}
                        >
                          {row.helplineNumber}
                        </span>
                        <div className="shd-meta">
                          <span className={`shd-badge shd-badge--${row.contactStatus}`}>
                            {row.contactStatus}
                          </span>
                        </div>
                      </td>
                      <td>{row.doNotDialWarning}</td>
                      <td>
                        {row.replacedByServiceId ? (
                          <div>
                            Active successor: <code>{row.replacedByServiceId}</code>
                          </div>
                        ) : (
                          <div>Has {row.archivedHistory?.length || 0} archived prior revision(s)</div>
                        )}
                        {row.effectiveTo && <div className="shd-meta">Ended: {row.effectiveTo}</div>}
                      </td>
                      <td>
                        <SafeExternalLink
                          url={row.provenance?.sourceUrl}
                          label={row.provenance?.sourceName}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB 4: Source Health & Ingestion */}
        {activeTab === 'health' && (
          <section id="panel-health" role="tabpanel" aria-labelledby="tab-health">
            <h2>Source Health, Cross-Source Conflicts &amp; Validated Ingestion</h2>
            <p className="shd-lead">
              Evaluated against reference date <code>{enriched.healthReport.checkedAt}</code>. Warning
              window: 121–180 days; Stale threshold: &gt;180 days.
            </p>

            <h3>Derived Cross-Source Alerts (layer: <code>derived</code>)</h3>
            <div className="shd-card-grid">
              {enriched.healthReport.conflicts.map((conflict) => (
                <article key={conflict.id} className="shd-card">
                  <span className="shd-badge shd-badge--derived">derived</span>
                  <span className="shd-badge shd-badge--conflicting">{conflict.severity} conflict</span>
                  <h3>{conflict.logicalSeriesId}</h3>
                  <p>{conflict.summary}</p>
                  <p className="shd-meta">Conflicting values: {conflict.values.join(' vs ')}</p>
                  <p className="shd-meta">Records: {conflict.recordIds.join(', ')}</p>
                </article>
              ))}
              {dataset.derivedNotes.map((note) => (
                <article key={note.id} className="shd-card">
                  <span className="shd-badge shd-badge--derived">derived</span>
                  <span className="shd-badge shd-badge--warning">{note.noteType}</span>
                  <h3>{note.title}</h3>
                  <p>{note.summary}</p>
                  <p className="shd-meta">Generated: {note.generatedAt}</p>
                </article>
              ))}
            </div>

            <article className="shd-card">
              <h3>Validated Ingestion Batch Runner (Deduplication &amp; Archival)</h3>
              <p>
                Demonstrates schema validation, exact duplicate skipping, crowd-sourced rejection from the
                official layer, and archival preservation when updating an existing official record.
              </p>
              <button
                type="button"
                className="shd-btn shd-btn--primary"
                disabled={!canPerformAction(activeRole, 'run_ingestion_batch')}
                onClick={handleRunIngestionDemo}
              >
                Run validated sample ingestion batch
              </button>
              {!canPerformAction(activeRole, 'run_ingestion_batch') && (
                <p className="shd-meta">
                  Switch Permission Preview Role to <strong>Directory Editor</strong> or{' '}
                  <strong>Schema Maintainer</strong> to execute ingestion batches.
                </p>
              )}

              {ingestionResult && (
                <div style={{ marginTop: '0.85rem' }}>
                  <p>
                    <strong>Summary:</strong> {ingestionResult.summary.totalIncoming} incoming ·{' '}
                    {ingestionResult.summary.acceptedCount} accepted ·{' '}
                    {ingestionResult.summary.duplicateCount} duplicate skipped ·{' '}
                    {ingestionResult.summary.archivedUpdateCount} archived update ·{' '}
                    {ingestionResult.summary.rejectedCount} rejected
                  </p>
                  {ingestionResult.rejected.length > 0 && (
                    <div className="shd-callout shd-callout--danger">
                      <strong>Rejected records:</strong>
                      <ul className="shd-diff-list">
                        {ingestionResult.rejected.map((r) => (
                          <li key={r.id}>
                            <code>{r.id}</code>: {r.errors.join(' ')}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {ingestionResult.archivedUpdates.length > 0 && (
                    <div className="shd-callout shd-callout--info">
                      <strong>Archived updates preserved:</strong>
                      <ul className="shd-diff-list">
                        {ingestionResult.archivedUpdates.map((u) => (
                          <li key={u.id}>
                            <code>{u.id}</code>: v{u.previousVersion} → v{u.newVersion} (prior snapshot
                            saved to <code>archivedHistory</code>)
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </article>
          </section>
        )}

        {/* TAB 5: Public Corrections & Editorial Review */}
        {activeTab === 'corrections' && (
          <section id="panel-corrections" role="tabpanel" aria-labelledby="tab-corrections">
            <h2>Public Correction Workflow &amp; Role-Based Editorial Review</h2>
            <div className="shd-callout shd-callout--policy" role="note">
              <strong>Strict data separation:</strong> Citizen submissions are stored only in{' '}
              <code>public_submission</code> with <code>isOfficialNumber: false</code>. Personal mobile
              numbers, emails, Aadhaar/PAN IDs, credentials, honorific names, and unverified phone numbers
              are automatically redacted before entering the queue. No crowd-sourced number can ever be
              promoted without attaching a verified HTTPS <code>.gov.in</code> / <code>.nic.in</code>{' '}
              official document reference as an authorized editor.
            </div>

            <article className="shd-card">
              <h3>Submit a Public Correction Report (Unverified Queue)</h3>
              <form onSubmit={handleCorrectionSubmit} className="shd-filters" style={{ border: 'none', padding: 0 }}>
                <label className="shd-field" htmlFor="corr-target">
                  <span>Scheme Helpline Record</span>
                  <select
                    id="corr-target"
                    className="shd-select"
                    value={corrTargetId}
                    onChange={(e) => setCorrTargetId(e.target.value)}
                  >
                    {dataset.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.schemeName} ({s.helplineNumber})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="shd-field" htmlFor="corr-issue">
                  <span>Discrepancy Type</span>
                  <select
                    id="corr-issue"
                    className="shd-select"
                    value={corrIssueType}
                    onChange={(e) => setCorrIssueType(e.target.value)}
                  >
                    {Object.entries(ISSUE_TYPE_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="shd-field shd-field--wide" htmlFor="corr-url">
                  <span>Official Source URL (optional, must be HTTPS .gov.in / .nic.in)</span>
                  <input
                    id="corr-url"
                    type="url"
                    className="shd-input"
                    placeholder="https://example-department.gov.in/circular.pdf"
                    value={corrOfficialUrl}
                    onChange={(e) => setCorrOfficialUrl(e.target.value)}
                  />
                </label>

                <label className="shd-field shd-field--wide" htmlFor="corr-summary">
                  <span>Description of Discrepancy (avoid personal data; auto-redacted on submit)</span>
                  <textarea
                    id="corr-summary"
                    rows={3}
                    className="shd-textarea"
                    placeholder="Describe the outdated link, circular mismatch, or withdrawn line..."
                    value={corrSummary}
                    onChange={(e) => setCorrSummary(e.target.value)}
                  />
                </label>

                {liveRedactionPreview.redactionCount > 0 && (
                  <div className="shd-field--wide shd-callout shd-callout--warn">
                    <strong>Privacy auto-redaction preview:</strong> {liveRedactionPreview.redactionCount}{' '}
                    sensitive/unverified pattern(s) detected ({liveRedactionPreview.detectedTypes.join(', ')}
                    ). Stored text will read: <em>{liveRedactionPreview.redacted}</em>
                  </div>
                )}

                <div className="shd-field--wide">
                  <button type="submit" className="shd-btn shd-btn--primary">
                    Queue unverified correction report
                  </button>
                </div>
              </form>
              {corrFeedback && (
                <div
                  role="status"
                  className={`shd-callout ${
                    corrFeedback.type === 'error'
                      ? 'shd-callout--danger'
                      : corrFeedback.type === 'success'
                        ? 'shd-callout--policy'
                        : 'shd-callout--info'
                  }`}
                >
                  {corrFeedback.text}
                </div>
              )}
            </article>

            <h3>Editorial Correction Queue (layer: <code>public_submission</code>)</h3>
            {!canPerformAction(activeRole, 'view_correction_queue') ? (
              <div className="shd-callout shd-callout--info">
                Your current preview role (<strong>{ROLE_LABELS[activeRole]}</strong>) can submit public
                corrections, but viewing and triaging the editorial queue requires{' '}
                <strong>Contributor</strong>, <strong>Editorial Reviewer</strong>,{' '}
                <strong>Directory Editor</strong>, or <strong>Schema Maintainer</strong>.
              </div>
            ) : (
              <>
                {canPerformAction(activeRole, 'triage_submission') && (
                  <div className="shd-card">
                    <h3>Reviewer Notes &amp; Official Document Citation for Promotion</h3>
                    <div className="shd-filters" style={{ border: 'none', padding: 0, margin: 0 }}>
                      <label className="shd-field shd-field--wide" htmlFor="ed-note">
                        <span>Editorial Note (PII auto-redacted)</span>
                        <input
                          id="ed-note"
                          type="text"
                          className="shd-input"
                          placeholder="Verified against portal circular / awaiting corrigendum..."
                          value={editorialNote}
                          onChange={(e) => setEditorialNote(e.target.value)}
                        />
                      </label>
                      <label className="shd-field" htmlFor="promo-doc-num">
                        <span>Official Document No. (required to promote)</span>
                        <input
                          id="promo-doc-num"
                          type="text"
                          className="shd-input"
                          placeholder="DEPT/CIR/2026/101"
                          value={promoDocNumber}
                          onChange={(e) => setPromoDocNumber(e.target.value)}
                        />
                      </label>
                      <label className="shd-field" htmlFor="promo-doc-url">
                        <span>Official HTTPS URL (.gov.in/.nic.in)</span>
                        <input
                          id="promo-doc-url"
                          type="url"
                          className="shd-input"
                          placeholder="https://dept.gov.in/circular-101"
                          value={promoDocUrl}
                          onChange={(e) => setPromoDocUrl(e.target.value)}
                        />
                      </label>
                      <label className="shd-field" htmlFor="promo-eff-date">
                        <span>Effective Date (YYYY-MM-DD)</span>
                        <input
                          id="promo-eff-date"
                          type="date"
                          className="shd-input"
                          value={promoEffectiveDate}
                          onChange={(e) => setPromoEffectiveDate(e.target.value)}
                        />
                      </label>
                    </div>
                  </div>
                )}

                {editorialFeedback && (
                  <div
                    role="status"
                    className={`shd-callout ${
                      editorialFeedback.type === 'error' ? 'shd-callout--danger' : 'shd-callout--policy'
                    }`}
                  >
                    {editorialFeedback.text}
                  </div>
                )}

                {dataset.correctionQueue.map((item) => (
                  <article key={item.id} className="shd-card">
                    <div className="shd-meta">
                      <span className="shd-badge shd-badge--public_submission">public_submission (unverified)</span>
                      <span className="shd-badge shd-badge--derived">{item.status}</span>
                      <code>{item.id}</code> · Target: <code>{item.targetServiceId}</code> · Submitted:{' '}
                      {item.submittedAt}
                    </div>
                    <p>{item.summary}</p>
                    {item.citedOfficialUrl && (
                      <p className="shd-meta">
                        Cited URL: <SafeExternalLink url={item.citedOfficialUrl} label={item.citedOfficialUrl} />
                      </p>
                    )}
                    {item.reviewerNotes && (
                      <p className="shd-meta">
                        <strong>Reviewer note:</strong> {item.reviewerNotes}
                      </p>
                    )}
                    <div className="shd-actions-row">
                      <button
                        type="button"
                        className="shd-btn"
                        disabled={!canPerformAction(activeRole, 'triage_submission')}
                        onClick={() => handleEditorialDecision(item, 'mark_under_review')}
                      >
                        Mark Under Review
                      </button>
                      <button
                        type="button"
                        className="shd-btn"
                        disabled={!canPerformAction(activeRole, 'triage_submission')}
                        onClick={() => handleEditorialDecision(item, 'needs_evidence')}
                      >
                        Needs Evidence
                      </button>
                      <button
                        type="button"
                        className="shd-btn"
                        disabled={!canPerformAction(activeRole, 'verify_for_draft')}
                        onClick={() => handleEditorialDecision(item, 'verify_for_draft')}
                      >
                        Verify for Draft
                      </button>
                      <button
                        type="button"
                        className="shd-btn shd-btn--danger"
                        disabled={!canPerformAction(activeRole, 'reject_submission')}
                        onClick={() => handleEditorialDecision(item, 'reject')}
                      >
                        Reject
                      </button>
                      <button
                        type="button"
                        className="shd-btn shd-btn--primary"
                        disabled={!canPerformAction(activeRole, 'promote_official_update')}
                        onClick={() => handleEditorialDecision(item, 'promote_with_official_doc')}
                      >
                        Promote with Official Doc
                      </button>
                    </div>
                    {canPerformAction(activeRole, 'view_audit_trail') && (
                      <details style={{ marginTop: '0.55rem' }}>
                        <summary>Audit trail ({item.auditTrail?.length || 0} entries)</summary>
                        <ul className="shd-diff-list">
                          {(item.auditTrail || []).map((entry, idx) => (
                            <li key={`${item.id}-audit-${idx}`}>
                              <code>{entry.at}</code> · <strong>{entry.actorRole}</strong> ·{' '}
                              <code>{entry.action}</code> — {entry.note}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </article>
                ))}
              </>
            )}
          </section>
        )}

        {/* TAB 6: Schemas & Documentation */}
        {activeTab === 'schemas' && (
          <section id="panel-schemas" role="tabpanel" aria-labelledby="tab-schemas">
            <h2>Versioned Entity Schemas (v{SCHEMA_VERSION}) &amp; Maintainer Documentation</h2>
            <div className="shd-card-grid">
              {Object.values(SCHEMA_DEFINITIONS).map((def) => (
                <article key={def.entityType} className="shd-card">
                  <span className="shd-badge shd-badge--official">v{def.version}</span>
                  <h3>{def.entityType}</h3>
                  <p>{def.purpose}</p>
                  <p className="shd-meta">
                    <strong>Required:</strong> {def.requiredFields.join(', ')}
                  </p>
                </article>
              ))}
            </div>

            <div className="shd-card">
              <h3>Update Frequency Policy</h3>
              <ul className="shd-diff-list">
                {UPDATE_FREQUENCY_POLICY.map((item) => (
                  <li key={item.recordGroup}>
                    <strong>{item.recordGroup}:</strong> {item.cadence} — <em>{item.slaNote}</em>
                  </li>
                ))}
              </ul>
            </div>

            <div className="shd-card">
              <h3>Source Limitations</h3>
              <ul className="shd-diff-list">
                {SOURCE_LIMITATIONS.map((lim, i) => (
                  <li key={`lim-${i}`}>{lim}</li>
                ))}
              </ul>
            </div>

            <div className="shd-card">
              <h3>Maintenance Ownership</h3>
              <ul className="shd-diff-list">
                <li>
                  <strong>Primary Team:</strong> {MAINTENANCE_OWNERSHIP.primaryTeam}
                </li>
                <li>
                  <strong>Editorial Role:</strong> {MAINTENANCE_OWNERSHIP.editorialRole}
                </li>
                <li>
                  <strong>Schema Owner:</strong> {MAINTENANCE_OWNERSHIP.schemaOwner}
                </li>
                <li>
                  <strong>Escalation Channel:</strong> {MAINTENANCE_OWNERSHIP.escalationChannel}
                </li>
                <li>
                  <strong>Backup Audit Cadence:</strong> {MAINTENANCE_OWNERSHIP.backupAuditCadence}
                </li>
              </ul>
            </div>
          </section>
        )}

        {/* TAB 7: Export References */}
        {activeTab === 'export' && (
          <section id="panel-export" role="tabpanel" aria-labelledby="tab-export">
            <h2>Exportable Official References</h2>
            <p className="shd-lead">
              Exports contain verified <code>official</code> records only by default. CSV exports neutralize
              formula-injection prefixes (<code>=</code>, <code>+</code>, <code>-</code>, <code>@</code>).
              Forbidden PII and certification keys are recursively stripped.
            </p>
            <div className="shd-toolbar">
              <div className="shd-role-control">
                <label htmlFor="export-format">Format:</label>
                <select
                  id="export-format"
                  className="shd-select"
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                >
                  <option value="json">JSON (structured + traceability)</option>
                  <option value="csv">CSV (formula-safe table)</option>
                  <option value="markdown">Markdown (citation pack)</option>
                </select>
                {exportFormat === 'json' && (
                  <label>
                    <input
                      type="checkbox"
                      checked={includeUnverifiedInExport}
                      disabled={!canPerformAction(activeRole, 'export_unverified_queue')}
                      onChange={(e) => setIncludeUnverifiedInExport(e.target.checked)}
                    />{' '}
                    Include unverified queue (editor/maintainer only)
                  </label>
                )}
              </div>
              <button type="button" className="shd-btn shd-btn--primary" onClick={handleDownloadExport}>
                Download reference file
              </button>
            </div>
            <pre className="shd-code-preview" aria-label="Export preview">
              {exportOutput}
            </pre>
          </section>
        )}
      </div>
    </div>
  );
}
