import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialEthicsDataset, createSampleIngestionBatch } from './dataset.js';
import {
  buildEthicsDirectorySnapshot,
  buildLowBandwidthCommitteeDigest,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterDirectoryCommittees,
} from './directoryEngine.js';
import {
  createPublicSubmission,
  ingestEthicsBatch,
  transitionEditorialReviewItem,
} from './ingestion.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  PERMISSIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  canTransitionReview,
  hasPermission,
  normalizeRole,
} from './privacy.js';
import {
  COMMITTEE_TYPE_LABELS,
  DATA_LAYERS,
  DATA_LAYER_META,
  DOCUMENT_TYPE_LABELS,
  HEALTH_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  PROCESS_STATES,
  PROCESS_STATE_META,
  RECOGNITION_STATUS_LABELS,
  SCHEMA_VERSION,
  STUDY_REVIEW_SCOPE_LABELS,
} from './schemas.js';
import {
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import './directory.css';

const TABS = [
  { id: 'directory', label: '1. Ethics Committee Directory' },
  { id: 'timelines', label: '2. Meeting Notices & Update History' },
  { id: 'ingestion', label: '3. Ingestion & Source Health' },
  { id: 'moderation', label: '4. Moderation & Public Submissions' },
  { id: 'governance', label: '5. Retention & Public Exports' },
];

function detectSaveData() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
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
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

function LayerBadge({ layer }) {
  const meta = DATA_LAYER_META[layer] || DATA_LAYER_META[DATA_LAYERS.OFFICIAL];
  return (
    <span className={`ure-badge ure-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function ProcessStateBadge({ state }) {
  const meta = PROCESS_STATE_META[state] || PROCESS_STATE_META[PROCESS_STATES.UNVERIFIED];
  return (
    <span className={`ure-badge ure-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`ure-badge ure-badge--${state}`}>{label}</span>;
}

function SafeOfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Missing / Unverified URL</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function ProvenanceInspector({ citation, label = 'Inspect provenance' }) {
  const [open, setOpen] = useState(false);
  if (!citation) return null;
  return (
    <div className="ure-details">
      <button
        type="button"
        className="ure-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide provenance' : label} (Verified: {citation.lastVerifiedDate || 'Missing'})
      </button>
      {open && (
        <div style={{ marginTop: '0.5rem' }}>
          <p>
            <strong>Source:</strong> {citation.sourceName} · <strong>Ref:</strong>{' '}
            <span className="ure-mono">{citation.referenceNumber}</span>
          </p>
          <p>
            <strong>Last Verified:</strong> {citation.lastVerifiedDate || 'Missing'} |{' '}
            <strong>Published:</strong> {citation.publishedAt || 'Missing'} |{' '}
            <strong>Retrieved:</strong> {citation.retrievedAt || 'Missing'} |{' '}
            <strong>Version:</strong> {citation.documentVersion || 'N/A'} |{' '}
            <strong>Status:</strong> {citation.retrievalStatus}
          </p>
          <p>
            <strong>Source URL:</strong> <SafeOfficialLink url={citation.sourceUrl} />
          </p>
          <p className="ure-mono">
            <strong>Checksum:</strong>{' '}
            {citation.checksum || citation.checksumUnavailableReason || 'Unavailable'}
          </p>
          {citation.availabilityNote && <p>{citation.availabilityNote}</p>}
        </div>
      )}
    </div>
  );
}

export default function PublicUniversityEthicsDirectory({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const [dataset, setDataset] = useState(() => initialDataset || createInitialEthicsDataset());
  const [overlay, setOverlay] = useState(() => {
    const loaded = loadWorkspaceOverlay();
    return {
      ...loaded,
      lowBandwidthMode: loaded.lowBandwidthMode || detectSaveData(),
    };
  });
  const [role, setRole] = useState(() => normalizeRole(defaultRole));
  const [activeTab, setActiveTab] = useState('directory');
  const [selectedCommitteeId, setSelectedCommitteeId] = useState(
    () => (initialDataset || createInitialEthicsDataset()).committees[0]?.id || '',
  );
  const [filters, setFilters] = useState({
    query: '',
    state: 'all',
    committeeType: 'all',
    reviewScope: 'all',
    processState: 'all',
    healthState: 'all',
    hideStaleOrMissing: false,
  });
  const [timelineScope, setTimelineScope] = useState('all');
  const [ingestionReport, setIngestionReport] = useState(null);
  const [subForm, setSubForm] = useState({
    committeeId: 'comm-sppu-iec',
    category: 'public_submission',
    summary: '',
    details: '',
    referenceUrl: '',
  });
  const [submissionFeedback, setSubmissionFeedback] = useState('');
  const [reviewNoteById, setReviewNoteById] = useState({});
  const [includePublicInExport, setIncludePublicInExport] = useState(false);
  const [exportPreview, setExportPreview] = useState('');
  const [liveStatus, setLiveStatus] = useState('');

  const tabRefs = useRef({});

  const mergedPublicSubmissions = useMemo(() => {
    const byId = new Map();
    for (const s of dataset.publicSubmissions || []) byId.set(s.id, s);
    for (const s of overlay.publicSubmissions || []) byId.set(s.id, s);
    return Array.from(byId.values());
  }, [dataset.publicSubmissions, overlay.publicSubmissions]);

  const snapshot = useMemo(
    () =>
      buildEthicsDirectorySnapshot(dataset, {
        publicSubmissions: mergedPublicSubmissions,
        reviewOverrides: overlay.reviewItems,
      }),
    [dataset, mergedPublicSubmissions, overlay.reviewItems],
  );

  const filteredCommittees = useMemo(
    () => filterDirectoryCommittees(snapshot.committeeItems, filters),
    [snapshot.committeeItems, filters],
  );

  const selectedItem = useMemo(
    () =>
      filteredCommittees.find((item) => item.committee.id === selectedCommitteeId) ||
      filteredCommittees[0] ||
      snapshot.committeeItems[0] ||
      null,
    [filteredCommittees, selectedCommitteeId, snapshot.committeeItems],
  );

  function persistOverlay(next) {
    setOverlay(next);
    saveWorkspaceOverlay(next);
  }

  function handleToggleLowBandwidth() {
    const nextMode = !overlay.lowBandwidthMode;
    persistOverlay({ ...overlay, lowBandwidthMode: nextMode });
    setLiveStatus(`Low-bandwidth mode ${nextMode ? 'enabled' : 'disabled'}.`);
  }

  function handleTabKeyDown(event, currentIndex) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  function handleRunSampleIngestion() {
    if (!hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH)) {
      setLiveStatus('Permission denied: only Editor or Maintainer can run ingestion batches.');
      return;
    }
    const batch = createSampleIngestionBatch(snapshot.referenceDate);
    const result = ingestEthicsBatch(dataset, batch, {
      role,
      referenceDate: snapshot.referenceDate,
    });
    setDataset(result.dataset);
    setIngestionReport(result);
    setLiveStatus(
      `Ingestion completed: ${result.accepted.length} accepted, ${result.superseded.length} superseded, ${result.duplicatesSkipped.length} duplicates skipped, ${result.rejected.length} rejected.`,
    );
  }

  function handlePublicSubmission(event) {
    event.preventDefault();
    try {
      const targetCommittee = snapshot.committeeItems.find(
        (c) => c.committee.id === subForm.committeeId,
      );
      const created = createPublicSubmission({
        committeeId: subForm.committeeId,
        locationId: targetCommittee?.location?.id || '',
        category: subForm.category,
        summary: subForm.summary,
        details: subForm.details,
        referenceUrl: subForm.referenceUrl,
        submittedAt: snapshot.referenceDate,
      });
      const nextSubmissions = [created, ...(overlay.publicSubmissions || [])];
      persistOverlay({ ...overlay, publicSubmissions: nextSubmissions });
      setSubForm((prev) => ({ ...prev, summary: '', details: '', referenceUrl: '' }));
      const msg = created.hadSensitiveContent
        ? `Submission queued under sensitive moderation hold (${created.id}); participant/protocol/PII patterns were automatically redacted.`
        : `Public submission queued for editorial review (${created.id}); official records remain unchanged.`;
      setSubmissionFeedback(msg);
      setLiveStatus(msg);
    } catch (err) {
      setSubmissionFeedback(err.message);
      setLiveStatus(err.message);
    }
  }

  function handleTransitionReview(itemId, nextStatus) {
    try {
      const result = transitionEditorialReviewItem({
        reviewItems: snapshot.moderationQueue,
        auditTrail: overlay.auditTrail || [],
        itemId,
        nextStatus,
        role,
        reviewerNote: reviewNoteById[itemId] || '',
        timestamp: `${snapshot.referenceDate}T12:00:00Z`,
      });
      persistOverlay({
        ...overlay,
        reviewItems: result.reviewItems,
        auditTrail: result.auditTrail,
      });
      setLiveStatus(`Moderation item ${itemId} moved to ${nextStatus}.`);
    } catch (err) {
      setLiveStatus(err.message);
    }
  }

  function handleExportCsv() {
    const csv = exportDirectoryCsv(filteredCommittees);
    setExportPreview(csv);
    triggerDownload('public-university-ethics-directory.csv', csv, 'text/csv;charset=utf-8');
    setLiveStatus('Generated public CSV export preserving source URLs, checksums, and disclaimers.');
  }

  function handleExportJson() {
    try {
      const allowPub =
        includePublicInExport && hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
      const json = exportDirectoryJson(snapshot, {
        includePublicSubmissions: allowPub,
        role,
        exportedAt: `${snapshot.referenceDate}T12:00:00Z`,
      });
      setExportPreview(json);
      triggerDownload(
        'public-university-ethics-directory.json',
        json,
        'application/json;charset=utf-8',
      );
      setLiveStatus('Generated layer-separated JSON export with provenance and disclaimers.');
    } catch (err) {
      setLiveStatus(err.message);
    }
  }

  function handleResetSandbox() {
    clearWorkspaceOverlay();
    setOverlay(createEmptyWorkspaceOverlay());
    setDataset(initialDataset || createInitialEthicsDataset());
    setIngestionReport(null);
    setExportPreview('');
    setSubmissionFeedback('');
    setLiveStatus('Local moderation overlay and sandbox preferences cleared.');
  }

  const timelineEvents = useMemo(() => {
    if (timelineScope === 'selected' && selectedItem) {
      return snapshot.timeline.filter((e) => e.committeeId === selectedItem.committee.id);
    }
    return snapshot.timeline;
  }, [snapshot.timeline, timelineScope, selectedItem]);

  const canViewQueue = hasPermission(role, PERMISSIONS.VIEW_MODERATION_QUEUE);
  const canIngest = hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);
  const canExportPublicSubs = hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);

  return (
    <div
      className={`ure-root${overlay.lowBandwidthMode ? ' ure-low-bandwidth' : ''}`}
      data-testid="public-university-ethics-directory"
    >
      <header className="ure-header">
        <Link className="ure-back" to="/learn">
          ← Back to Civic Practice &amp; Transparency Directories
        </Link>
        <div className="ure-header-row">
          <div>
            <p className="ure-kicker">
              Public University Research Ethics Transparency · Schema v{SCHEMA_VERSION}
            </p>
            <h1>
              Public University Research Ethics Committee Process &amp; Approval Status Directory
            </h1>
            <p className="ure-lead">
              Verified public directory of institutional ethics committees (IEC / IRB / IBSC /
              IAEC), published submission SOPs, meeting notices, committee registration statuses, and
              official procedural helpdesks.
            </p>
          </div>
          <div className="ure-toolbar">
            <div className="ure-field">
              <label htmlFor="ure-role-select">Editorial Role Preview</label>
              <select
                id="ure-role-select"
                className="ure-select"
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
              className={`ure-btn${overlay.lowBandwidthMode ? ' ure-btn--pressed' : ''}`}
              aria-pressed={overlay.lowBandwidthMode}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {overlay.lowBandwidthMode ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="ure-banner" role="note" aria-label="Out-of-scope and non-approval notice">
          <strong>Important Governance &amp; Out-of-Scope Notice:</strong> {OUT_OF_SCOPE_NOTICE}
        </div>

        {snapshot.health.conflicts.length > 0 && (
          <div className="ure-banner ure-banner--conflict" role="alert">
            <strong>Conflicting Official Notices ({snapshot.health.conflicts.length}):</strong>{' '}
            Conflicting university and DHR-NECRBHR records are displayed side-by-side without
            automated resolution; derived indicators for conflicted committees are withheld.
          </div>
        )}

        {snapshot.health.counts.stale > 0 && (
          <div className="ure-banner ure-banner--stale" role="status">
            <strong>Stale Data Visible ({snapshot.health.counts.stale} record(s) &gt;90d):</strong>{' '}
            Committees with verification dates older than 90 days remain visibly tagged for
            re-verification.
          </div>
        )}

        {snapshot.health.counts.unavailable + snapshot.health.counts.missing_provenance > 0 && (
          <div className="ure-banner ure-banner--unavailable" role="status">
            <strong>
              Unavailable or Missing Provenance (
              {snapshot.health.counts.unavailable + snapshot.health.counts.missing_provenance}{' '}
              record(s)):
            </strong>{' '}
            Unreachable portal PDFs and missing source links are never guessed or inferred.
          </div>
        )}

        <div className="ure-live" role="status" aria-live="polite">
          {liveStatus && <p className="ure-banner ure-banner--ok">{liveStatus}</p>}
        </div>
      </header>

      {!overlay.lowBandwidthMode && (
        <section className="ure-kpi-grid" aria-label="Directory process summary">
          <div className="ure-kpi">
            <span className="ure-kpi-value">{snapshot.committeeItems.length}</span>
            <span className="ure-kpi-label">Institutional Committees Tracked</span>
          </div>
          <div className="ure-kpi">
            <span className="ure-kpi-value">
              {snapshot.processCounts[PROCESS_STATES.ACCEPTING_SUBMISSIONS]}
            </span>
            <span className="ure-kpi-label">Accepting Submissions</span>
          </div>
          <div className="ure-kpi">
            <span className="ure-kpi-value">
              {snapshot.processCounts[PROCESS_STATES.SCHEDULED_REVIEW_CYCLE]}
            </span>
            <span className="ure-kpi-label">Scheduled Review Cycle Open</span>
          </div>
          <div className="ure-kpi">
            <span className="ure-kpi-value">
              {snapshot.processCounts[PROCESS_STATES.RECONSTITUTION_OR_PAUSED]}
            </span>
            <span className="ure-kpi-label">Reconstitution / Paused</span>
          </div>
          <div className="ure-kpi">
            <span className="ure-kpi-value">
              {snapshot.processCounts[PROCESS_STATES.UNVERIFIED]}
            </span>
            <span className="ure-kpi-label">Unverified / Conflicting / Unavailable</span>
          </div>
        </section>
      )}

      <nav className="ure-tablist" role="tablist" aria-label="Ethics directory sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`ure-tab-${tab.id}`}
            role="tab"
            type="button"
            className="ure-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`ure-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'directory' && (
        <section
          id="ure-panel-directory"
          role="tabpanel"
          aria-labelledby="ure-tab-directory"
        >
          <div className="ure-filters" aria-label="Directory filters">
            <div className="ure-field">
              <label htmlFor="ure-q">Search University, Committee or SOP</label>
              <input
                id="ure-q"
                className="ure-input"
                type="search"
                value={filters.query}
                placeholder="e.g. SPPU, IRB, Biosafety, DHR..."
                onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              />
            </div>

            <div className="ure-field">
              <label htmlFor="ure-state">State / UT</label>
              <select
                id="ure-state"
                className="ure-select"
                value={filters.state}
                onChange={(e) => setFilters((prev) => ({ ...prev, state: e.target.value }))}
              >
                <option value="all">All States</option>
                {snapshot.filterOptions.states.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="ure-field">
              <label htmlFor="ure-ctype">Committee Type</label>
              <select
                id="ure-ctype"
                className="ure-select"
                value={filters.committeeType}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, committeeType: e.target.value }))
                }
              >
                <option value="all">All Committee Types</option>
                {snapshot.filterOptions.committeeTypes.map((ct) => (
                  <option key={ct} value={ct}>
                    {COMMITTEE_TYPE_LABELS[ct]}
                  </option>
                ))}
              </select>
            </div>

            <div className="ure-field">
              <label htmlFor="ure-scope">Study Review Scope</label>
              <select
                id="ure-scope"
                className="ure-select"
                value={filters.reviewScope}
                onChange={(e) => setFilters((prev) => ({ ...prev, reviewScope: e.target.value }))}
              >
                <option value="all">All Study Scopes</option>
                {snapshot.filterOptions.reviewScopes.map((sc) => (
                  <option key={sc} value={sc}>
                    {STUDY_REVIEW_SCOPE_LABELS[sc]}
                  </option>
                ))}
              </select>
            </div>

            <div className="ure-field">
              <label htmlFor="ure-pstate">Process Status</label>
              <select
                id="ure-pstate"
                className="ure-select"
                value={filters.processState}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, processState: e.target.value }))
                }
              >
                <option value="all">All Process States</option>
                {snapshot.filterOptions.processStates.map((ps) => (
                  <option key={ps} value={ps}>
                    {PROCESS_STATE_META[ps].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="ure-field">
              <label htmlFor="ure-health">Source Health</label>
              <select
                id="ure-health"
                className="ure-select"
                value={filters.healthState}
                onChange={(e) => setFilters((prev) => ({ ...prev, healthState: e.target.value }))}
              >
                <option value="all">All Health States</option>
                {snapshot.filterOptions.healthStates.map((hs) => (
                  <option key={hs} value={hs}>
                    {HEALTH_STATE_LABELS[hs]}
                  </option>
                ))}
              </select>
            </div>

            <label className="ure-checkbox-row" htmlFor="ure-hide-stale">
              <input
                id="ure-hide-stale"
                type="checkbox"
                checked={!filters.hideStaleOrMissing}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, hideStaleOrMissing: !e.target.checked }))
                }
              />
              Show stale, unavailable &amp; conflicting records
            </label>
          </div>

          <div className="ure-card">
            <h2>Institutional Research Ethics Committees ({filteredCommittees.length})</h2>
            <div className="ure-table-wrap">
              <table className="ure-table">
                <caption>
                  Public university ethics committees with official process status, recognition
                  disclosure, process contact desk, and verification health (does not approve
                  studies).
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Committee &amp; University</th>
                    <th scope="col">Type &amp; Review Scope</th>
                    <th scope="col">Process &amp; Recognition Status</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Public Process Contact</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCommittees.map((item) => {
                    const isSelected = selectedItem?.committee.id === item.committee.id;
                    const contact = item.committee.publicProcessContact || {};
                    const primaryCitation = item.materialClaims[0]?.citation;
                    return (
                      <tr key={item.committee.id} data-selected={isSelected ? 'true' : 'false'}>
                        <th scope="row" data-label="Committee & University">
                          <strong>{item.committee.committeeName}</strong>
                          <div>
                            <span className="ure-mono">{item.committee.committeeCode}</span> ·{' '}
                            {item.authority?.name} · {item.location?.cityOrTown},{' '}
                            {item.location?.state}
                          </div>
                          <div className="ure-mono">{item.committee.registrationReference}</div>
                        </th>
                        <td data-label="Type & Review Scope">
                          <div>{item.committeeTypeLabel}</div>
                          <div>{item.reviewScopeLabels.join(' · ')}</div>
                        </td>
                        <td data-label="Process & Recognition Status">
                          <div className="ure-badge-row">
                            <ProcessStateBadge state={item.effectiveProcessState} />
                            <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          </div>
                          <div style={{ marginTop: '0.3rem' }}>
                            {RECOGNITION_STATUS_LABELS[item.effectiveRecognitionStatus]}
                          </div>
                        </td>
                        <td data-label="Source Health">
                          <HealthBadge state={item.overallHealth} />
                        </td>
                        <td data-label="Public Process Contact">
                          <div>{contact.deskTitle}</div>
                          <div className="ure-mono">{contact.deskEmail}</div>
                        </td>
                        <td data-label="Last Verified">
                          {primaryCitation?.lastVerifiedDate || 'Missing'}
                        </td>
                        <td data-label="Details">
                          <button
                            type="button"
                            className="ure-btn"
                            onClick={() => setSelectedCommitteeId(item.committee.id)}
                          >
                            {isSelected ? 'Inspecting' : 'Inspect Committee'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCommittees.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        No committees match the selected filters. Reset filters to view all tracked
                        institutions.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {selectedItem && (
            <div className="ure-card" aria-label="Selected committee inspector">
              <h2>{selectedItem.committee.committeeName}</h2>
              <div className="ure-badge-row" style={{ marginBottom: '0.75rem' }}>
                <ProcessStateBadge state={selectedItem.effectiveProcessState} />
                <HealthBadge state={selectedItem.overallHealth} />
                <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                <span className="ure-mono">
                  {selectedItem.effectivePeriod?.label} ({selectedItem.effectivePeriod?.effectiveFrom}{' '}
                  → {selectedItem.effectivePeriod?.effectiveTo || 'Open'})
                </span>
              </div>

              {overlay.lowBandwidthMode && (
                <div>
                  <h3>Low-Bandwidth Committee Brief</h3>
                  <pre className="ure-pre">{buildLowBandwidthCommitteeDigest(selectedItem)}</pre>
                </div>
              )}

              {selectedItem.conflict && (
                <div className="ure-banner ure-banner--conflict">
                  <h3>Conflicting Official Disclosures (Preserved Side-by-Side)</h3>
                  <p>{selectedItem.conflict.reason}</p>
                  <div className="ure-two-col">
                    {selectedItem.conflict.claims.map((claim) => (
                      <div key={claim.recordId} className="ure-card">
                        <p>
                          <strong>{claim.sourceName}</strong> ({claim.referenceNumber})
                        </p>
                        <p>
                          Process:{' '}
                          <ProcessStateBadge state={claim.processState} /> · Recognition:{' '}
                          {RECOGNITION_STATUS_LABELS[claim.recognitionStatus]}
                        </p>
                        <p>{claim.stateSummary}</p>
                        <p>
                          Verified: {claim.lastVerifiedDate} ·{' '}
                          <SafeOfficialLink url={claim.sourceUrl} label="Official Source" />
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="ure-two-col">
                <div className="ure-card">
                  <div className="ure-badge-row">
                    <h3>Official Records &amp; Public Process Contacts</h3>
                    <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                  </div>
                  <p>
                    <strong>University / Authority:</strong> {selectedItem.authority?.name} (
                    <SafeOfficialLink
                      url={selectedItem.authority?.officialPortalUrl}
                      label="Official Portal"
                    />
                    )
                  </p>
                  <p>
                    <strong>Campus / Jurisdiction:</strong>{' '}
                    {selectedItem.location?.campusOrUnitName} (
                    <span className="ure-mono">{selectedItem.location?.jurisdictionKey}</span>)
                  </p>
                  <p>
                    <strong>Registration Reference:</strong>{' '}
                    {selectedItem.committee.registrationReference}
                  </p>
                  <p>
                    <strong>Submission Window Guidance:</strong>{' '}
                    {selectedItem.committee.submissionWindowSummary}
                  </p>
                  <p>
                    <strong>Public Process Desk:</strong>{' '}
                    {selectedItem.committee.publicProcessContact?.deskTitle} ·{' '}
                    <span className="ure-mono">
                      {selectedItem.committee.publicProcessContact?.deskEmail}
                    </span>{' '}
                    · {selectedItem.committee.publicProcessContact?.officeHours} ·{' '}
                    {selectedItem.committee.publicProcessContact?.officeLocation}
                  </p>
                  <h4>Published SOPs, Checklists &amp; Meeting Notices ({selectedItem.documents.length})</h4>
                  {selectedItem.documents.map((doc) => (
                    <div key={doc.id} className="ure-details">
                      <strong>{DOCUMENT_TYPE_LABELS[doc.documentType]}:</strong> {doc.title} (
                      <span className="ure-mono">{doc.referenceNumber}</span>)
                      <p>{doc.summary}</p>
                      {doc.meetingDate && (
                        <p>
                          <strong>Meeting Date:</strong> {doc.meetingDate} ·{' '}
                          <strong>Submission Cutoff:</strong>{' '}
                          {doc.submissionCutoffDate || 'Check circular'}
                        </p>
                      )}
                      <ProvenanceInspector
                        citation={{
                          recordId: doc.id,
                          referenceNumber: doc.referenceNumber,
                          sourceName: doc.provenance?.sourceName,
                          sourceUrl: doc.provenance?.sourceUrl,
                          publishedAt: doc.provenance?.publishedAt,
                          retrievedAt: doc.provenance?.retrievedAt,
                          lastVerifiedDate: doc.provenance?.lastVerifiedDate,
                          documentVersion: doc.provenance?.documentVersion,
                          checksum: doc.provenance?.checksum,
                          checksumUnavailableReason: doc.provenance?.checksumUnavailableReason,
                          retrievalStatus: doc.provenance?.retrievalStatus,
                          availabilityNote: doc.provenance?.availabilityNote,
                        }}
                        label="Inspect document provenance"
                      />
                    </div>
                  ))}
                </div>

                <div className="ure-card">
                  <div className="ure-badge-row">
                    <h3>Derived Procedural Indicators (Not Official Fact)</h3>
                    <LayerBadge layer={DATA_LAYERS.DERIVED} />
                  </div>
                  {selectedItem.derived.indicatorStatus !== 'computed' ? (
                    <div className="ure-banner ure-banner--unavailable">
                      <strong>Withheld ({selectedItem.derived.indicatorStatus}):</strong>{' '}
                      {selectedItem.derived.withheldReason}
                    </div>
                  ) : (
                    <>
                      <p>
                        <strong>Days Since Last Verification:</strong>{' '}
                        {selectedItem.derived.daysSinceLastVerification} day(s)
                      </p>
                      {selectedItem.derived.daysUntilSubmissionCutoff !== null && (
                        <p>
                          <strong>Days Until Next Published Submission Cutoff:</strong>{' '}
                          {selectedItem.derived.daysUntilSubmissionCutoff} day(s)
                        </p>
                      )}
                      <p>
                        <strong>Evidence Completeness:</strong> SOP:{' '}
                        {selectedItem.derived.evidenceCompleteness.hasSubmissionSop ? 'Yes' : 'No'}{' '}
                        · Meeting Notice:{' '}
                        {selectedItem.derived.evidenceCompleteness.hasMeetingNotice ? 'Yes' : 'No'}{' '}
                        · Process Desk:{' '}
                        {selectedItem.derived.evidenceCompleteness.hasPublicProcessContact
                          ? 'Yes'
                          : 'No'}
                      </p>
                    </>
                  )}
                  <p>
                    <strong>Procedural Routing Note:</strong> {selectedItem.derived.routingNote}
                  </p>
                  <hr />
                  <h3>Material Claims &amp; Provenance Index</h3>
                  {selectedItem.materialClaims.map((claim) => (
                    <div key={claim.claimType} style={{ marginBottom: '0.75rem' }}>
                      <div>
                        <strong>{claim.claimType}:</strong> {claim.claimValue}
                      </div>
                      <ProvenanceInspector citation={claim.citation} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {activeTab === 'timelines' && (
        <section
          id="ure-panel-timelines"
          role="tabpanel"
          aria-labelledby="ure-tab-timelines"
        >
          <div className="ure-card">
            <div className="ure-header-row">
              <h2>Meeting Notices, Guidance Revisions &amp; Update Timeline</h2>
              <div className="ure-field">
                <label htmlFor="ure-tl-scope">Timeline Scope</label>
                <select
                  id="ure-tl-scope"
                  className="ure-select"
                  value={timelineScope}
                  onChange={(e) => setTimelineScope(e.target.value)}
                >
                  <option value="all">All Tracked Committees ({snapshot.timeline.length})</option>
                  {selectedItem && (
                    <option value="selected">
                      Selected Committee ({selectedItem.committee.committeeCode})
                    </option>
                  )}
                </select>
              </div>
            </div>

            <ol className="ure-timeline">
              {timelineEvents.map((ev) => (
                <li key={ev.id} className="ure-timeline-item">
                  <div className="ure-badge-row">
                    <strong>{ev.timestamp}</strong>
                    <LayerBadge layer={ev.dataLayer} />
                    <HealthBadge state={ev.healthState} />
                    <span>{ev.eventKind}</span>
                  </div>
                  <h3>
                    {ev.institutionName}: {ev.title}
                  </h3>
                  <p>{ev.summary}</p>
                  <ProvenanceInspector citation={ev.citation} />
                </li>
              ))}
            </ol>
          </div>

          <div className="ure-card">
            <h2>Archived Version History &amp; Field-Level Diffs</h2>
            {snapshot.committeeItems.flatMap((item) => item.archivedSnapshots).length === 0 ? (
              <p>No superseded record revisions recorded yet.</p>
            ) : (
              snapshot.committeeItems.flatMap((item) =>
                item.archivedSnapshots.map((arch) => (
                  <div
                    key={`${arch.seriesId}-${arch.previousRecord.id}`}
                    className="ure-details"
                  >
                    <p>
                      <strong>Series:</strong> <span className="ure-mono">{arch.seriesId}</span> ·{' '}
                      <strong>
                        v{arch.previousRecord.provenance?.documentVersion} → v
                        {arch.currentRecord.provenance?.documentVersion}
                      </strong>
                    </p>
                    <ul>
                      {arch.diffs.map((d) => (
                        <li key={d.field}>
                          <span className="ure-mono">{d.field}</span>:{' '}
                          {JSON.stringify(d.previousValue)} → {JSON.stringify(d.currentValue)}
                        </li>
                      ))}
                    </ul>
                  </div>
                )),
              )
            )}
          </div>
        </section>
      )}

      {activeTab === 'ingestion' && (
        <section
          id="ure-panel-ingestion"
          role="tabpanel"
          aria-labelledby="ure-tab-ingestion"
        >
          <div className="ure-card">
            <h2>Source-Health Checks &amp; Linkage Validation</h2>
            <p>
              Reference Date: <span className="ure-mono">{snapshot.health.referenceDate}</span> ·
              Healthy: {snapshot.health.counts.healthy} · Review Due Soon:{' '}
              {snapshot.health.counts.review_due_soon} · Stale (&gt;90d):{' '}
              {snapshot.health.counts.stale} · Conflicting: {snapshot.health.counts.conflicting} ·
              Unavailable: {snapshot.health.counts.unavailable} · Missing Provenance:{' '}
              {snapshot.health.counts.missing_provenance} · Linkage Failures:{' '}
              {snapshot.health.linkageFailures.length}
            </p>

            <div className="ure-toolbar">
              <button
                type="button"
                className="ure-btn ure-btn--primary"
                disabled={!canIngest}
                onClick={handleRunSampleIngestion}
              >
                Run Sample University Circular Ingestion Batch
              </button>
              {!canIngest && (
                <span>
                  Permission boundary enforced: switch Role Preview to Editor or Maintainer to run
                  ingestion batches.
                </span>
              )}
            </div>

            {ingestionReport && (
              <div className="ure-banner ure-banner--ok" style={{ marginTop: '1rem' }}>
                <h3>Ingestion Batch Report</h3>
                <p>
                  Accepted {ingestionReport.accepted.length} · Superseded{' '}
                  {ingestionReport.superseded.length} · Duplicates Skipped{' '}
                  {ingestionReport.duplicatesSkipped.length} · Rejected{' '}
                  {ingestionReport.rejected.length}
                </p>
                {ingestionReport.rejected.length > 0 && (
                  <ul>
                    {ingestionReport.rejected.map((rej) => (
                      <li key={rej.id}>
                        <span className="ure-mono">{rej.id}</span>: {rej.reason}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'moderation' && (
        <section
          id="ure-panel-moderation"
          role="tabpanel"
          aria-labelledby="ure-tab-moderation"
        >
          <div className="ure-two-col">
            <div className="ure-card">
              <div className="ure-badge-row">
                <h2>Submit Public Procedural Note or Link Correction</h2>
                <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
              </div>
              <p>
                Do NOT enter participant names, clinical IDs, confidential study protocols, or
                personal contact numbers. Any detected sensitive identifiers trigger automatic
                redaction and a moderation hold.
              </p>
              <form onSubmit={handlePublicSubmission}>
                <div className="ure-field">
                  <label htmlFor="ure-sub-comm">Target Ethics Committee</label>
                  <select
                    id="ure-sub-comm"
                    className="ure-select"
                    value={subForm.committeeId}
                    onChange={(e) =>
                      setSubForm((prev) => ({ ...prev, committeeId: e.target.value }))
                    }
                  >
                    {snapshot.committeeItems.map((item) => (
                      <option key={item.committee.id} value={item.committee.id}>
                        {item.committee.committeeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ure-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="ure-sub-summary">Procedural Summary (min 10 chars)</label>
                  <textarea
                    id="ure-sub-summary"
                    className="ure-textarea"
                    rows={3}
                    value={subForm.summary}
                    placeholder="e.g. Updated SOP PDF posted on university research cell noticeboard."
                    onChange={(e) => setSubForm((prev) => ({ ...prev, summary: e.target.value }))}
                  />
                </div>

                <div className="ure-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="ure-sub-url">Official Institution URL (optional)</label>
                  <input
                    id="ure-sub-url"
                    className="ure-input"
                    type="url"
                    value={subForm.referenceUrl}
                    placeholder="https://..."
                    onChange={(e) =>
                      setSubForm((prev) => ({ ...prev, referenceUrl: e.target.value }))
                    }
                  />
                </div>

                <div style={{ marginTop: '0.8rem' }}>
                  <button type="submit" className="ure-btn ure-btn--primary">
                    Queue Public Submission (Local Overlay)
                  </button>
                </div>
              </form>
              {submissionFeedback && (
                <p className="ure-banner" role="status">
                  {submissionFeedback}
                </p>
              )}

              <h3>Isolated Public Submissions ({snapshot.publicSubmissions.length})</h3>
              {snapshot.publicSubmissions.map((sub) => (
                <div key={sub.id} className="ure-details">
                  <div className="ure-badge-row">
                    <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
                    <span>Status: {sub.status}</span>
                    <span>Verified Official: false</span>
                  </div>
                  <p>{sub.summary}</p>
                </div>
              ))}
            </div>

            <div className="ure-card">
              <h2>Editorial Moderation &amp; Review Queue</h2>
              {!canViewQueue ? (
                <div className="ure-banner ure-banner--unavailable">
                  Permission boundary enforced: Public Viewers cannot inspect internal moderation
                  triage items. Switch Role Preview to Contributor, Reviewer, Editor, or Maintainer.
                </div>
              ) : (
                <>
                  {snapshot.moderationQueue.map((item) => {
                    const transitions = ALLOWED_REVIEW_TRANSITIONS[item.status] || [];
                    return (
                      <div key={item.id} className="ure-details">
                        <div className="ure-badge-row">
                          <strong className="ure-mono">{item.id}</strong>
                          <span>Category: {item.category}</span>
                          <span>Status: {item.status}</span>
                        </div>
                        <p>{item.summary}</p>
                        <div className="ure-field" style={{ marginBottom: '0.5rem' }}>
                          <label htmlFor={`ure-note-${item.id}`}>Moderation Note</label>
                          <input
                            id={`ure-note-${item.id}`}
                            className="ure-input"
                            value={reviewNoteById[item.id] || ''}
                            placeholder="Optional institutional verification note (auto-redacted)"
                            onChange={(e) =>
                              setReviewNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                          />
                        </div>
                        <div className="ure-toolbar">
                          {transitions.map((nextStatus) => (
                            <button
                              key={nextStatus}
                              type="button"
                              className="ure-btn"
                              disabled={!canTransitionReview(role, item.status, nextStatus)}
                              onClick={() => handleTransitionReview(item.id, nextStatus)}
                            >
                              Transition → {nextStatus}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {hasPermission(role, PERMISSIONS.VIEW_AUDIT_TRAIL) && (
                    <div className="ure-details">
                      <h3>Moderation Audit Trail ({overlay.auditTrail.length})</h3>
                      {overlay.auditTrail.length === 0 ? (
                        <p>No moderation transitions recorded in this browser session yet.</p>
                      ) : (
                        <ul>
                          {overlay.auditTrail.map((entry) => (
                            <li key={entry.id}>
                              [{entry.timestamp}] <span className="ure-mono">{entry.actorRole}</span>
                              : {entry.itemId} ({entry.previousStatus} → {entry.nextStatus}) —{' '}
                              {entry.note}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'governance' && (
        <section
          id="ure-panel-governance"
          role="tabpanel"
          aria-labelledby="ure-tab-governance"
        >
          <div className="ure-card">
            <h2>Retention, Correction &amp; Update Workflows</h2>
            <p>
              <strong>Official Records:</strong> {RETENTION_POLICY.officialRecords}
            </p>
            <p>
              <strong>Derived Indicators:</strong> {RETENTION_POLICY.derivedIndicators}
            </p>
            <p>
              <strong>Public Submissions:</strong> {RETENTION_POLICY.publicSubmissions}
            </p>
            <p>
              <strong>Participant &amp; Protocol Data:</strong>{' '}
              {RETENTION_POLICY.participantAndProtocolData}
            </p>
          </div>

          <div className="ure-card">
            <h2>Public Exports (Source References &amp; Disclaimers Preserved)</h2>
            <label className="ure-checkbox-row" htmlFor="ure-export-public-subs">
              <input
                id="ure-export-public-subs"
                type="checkbox"
                checked={includePublicInExport}
                disabled={!canExportPublicSubs}
                onChange={(e) => setIncludePublicInExport(e.target.checked)}
              />
              Include unverified public submissions in JSON bundle (Editor / Maintainer only)
            </label>
            <div className="ure-toolbar" style={{ marginTop: '0.6rem' }}>
              <button type="button" className="ure-btn ure-btn--primary" onClick={handleExportCsv}>
                Export Public CSV (with Source &amp; Disclaimer)
              </button>
              <button type="button" className="ure-btn" onClick={handleExportJson}>
                Export Safe JSON Bundle
              </button>
              <button type="button" className="ure-btn" onClick={handleResetSandbox}>
                Reset Local Overlay
              </button>
            </div>
            {exportPreview && (
              <div style={{ marginTop: '0.85rem' }}>
                <h3>Export Preview</h3>
                <pre className="ure-pre">{exportPreview}</pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
