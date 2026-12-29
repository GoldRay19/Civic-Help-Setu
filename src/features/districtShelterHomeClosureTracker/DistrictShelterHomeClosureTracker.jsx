import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialShelterClosureDataset, createSampleIngestionBatch } from './dataset.js';
import {
  createPublicSubmission,
  ingestShelterClosureBatch,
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
  DATA_LAYERS,
  DATA_LAYER_META,
  DOCUMENT_TYPE_LABELS,
  FINDING_CATEGORY_LABELS,
  HEALTH_STATE_LABELS,
  HOME_CATEGORY_LABELS,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
  TRACKING_STATES,
  TRACKING_STATE_META,
} from './schemas.js';
import {
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import {
  buildLowBandwidthTrackerDigest,
  buildShelterClosureSnapshot,
  exportTrackerCsv,
  exportTrackerJson,
  filterTrackerRecommendations,
} from './trackerEngine.js';
import './tracker.css';

const TABS = [
  { id: 'tracker', label: '1. Recommendation & Closure Tracker' },
  { id: 'timelines', label: '2. Inspection & Action Timelines' },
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
    <span className={`dsh-badge dsh-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function TrackingStateBadge({ state }) {
  const meta = TRACKING_STATE_META[state] || TRACKING_STATE_META[TRACKING_STATES.UNVERIFIED];
  return (
    <span className={`dsh-badge dsh-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`dsh-badge dsh-badge--${state}`}>{label}</span>;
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
    <div className="dsh-details">
      <button
        type="button"
        className="dsh-btn"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        {open ? 'Hide provenance' : label} (Verified: {citation.lastVerifiedDate || 'Missing'})
      </button>
      {open && (
        <div style={{ marginTop: '0.5rem' }}>
          <p>
            <strong>Source:</strong> {citation.sourceName} · <strong>Ref:</strong>{' '}
            <span className="dsh-mono">{citation.referenceNumber}</span>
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
          <p className="dsh-mono">
            <strong>Checksum:</strong>{' '}
            {citation.checksum || citation.checksumUnavailableReason || 'Unavailable'}
          </p>
          {citation.availabilityNote && <p>{citation.availabilityNote}</p>}
        </div>
      )}
    </div>
  );
}

export default function DistrictShelterHomeClosureTracker({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
} = {}) {
  const [dataset, setDataset] = useState(
    () => initialDataset || createInitialShelterClosureDataset(),
  );
  const [overlay, setOverlay] = useState(() => {
    const loaded = loadWorkspaceOverlay();
    return {
      ...loaded,
      lowBandwidthMode: loaded.lowBandwidthMode || detectSaveData(),
    };
  });
  const [role, setRole] = useState(() => normalizeRole(defaultRole));
  const [activeTab, setActiveTab] = useState('tracker');
  const [selectedRecommendationId, setSelectedRecommendationId] = useState(
    () =>
      (initialDataset || createInitialShelterClosureDataset()).recommendations[0]?.id || '',
  );
  const [filters, setFilters] = useState({
    query: '',
    state: 'all',
    homeCategory: 'all',
    findingCategory: 'all',
    trackingState: 'all',
    healthState: 'all',
    hideStaleOrMissing: false,
  });
  const [timelineScope, setTimelineScope] = useState('all');
  const [ingestionReport, setIngestionReport] = useState(null);
  const [subForm, setSubForm] = useState({
    recommendationId: 'rec-mh-pun-water-washroom',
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
      buildShelterClosureSnapshot(dataset, {
        publicSubmissions: mergedPublicSubmissions,
        reviewOverrides: overlay.reviewItems,
      }),
    [dataset, mergedPublicSubmissions, overlay.reviewItems],
  );

  const filteredItems = useMemo(
    () => filterTrackerRecommendations(snapshot.items, filters),
    [snapshot.items, filters],
  );

  const selectedItem = useMemo(
    () =>
      filteredItems.find((item) => item.recommendation.id === selectedRecommendationId) ||
      filteredItems[0] ||
      snapshot.items[0] ||
      null,
    [filteredItems, selectedRecommendationId, snapshot.items],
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
    const result = ingestShelterClosureBatch(dataset, batch, {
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
      const targetItem = snapshot.items.find(
        (item) => item.recommendation.id === subForm.recommendationId,
      );
      const created = createPublicSubmission({
        recommendationId: subForm.recommendationId,
        locationId: targetItem?.location?.id || '',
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
        ? `Submission queued under sensitive moderation hold (${created.id}); resident identity or personal PII was automatically redacted.`
        : `Public observation queued for editorial review (${created.id}); official records remain unchanged.`;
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
    const csv = exportTrackerCsv(filteredItems);
    setExportPreview(csv);
    triggerDownload(
      'district-shelter-home-inspection-closure-tracker.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setLiveStatus(
      'Generated public CSV export preserving source URLs, checksums, action dates, and disclaimers.',
    );
  }

  function handleExportJson() {
    try {
      const allowPub =
        includePublicInExport && hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);
      const json = exportTrackerJson(snapshot, {
        includePublicSubmissions: allowPub,
        role,
        exportedAt: `${snapshot.referenceDate}T12:00:00Z`,
      });
      setExportPreview(json);
      triggerDownload(
        'district-shelter-home-inspection-closure-tracker.json',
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
    setDataset(initialDataset || createInitialShelterClosureDataset());
    setIngestionReport(null);
    setExportPreview('');
    setSubmissionFeedback('');
    setLiveStatus('Local moderation overlay and sandbox preferences cleared.');
  }

  const timelineEvents = useMemo(() => {
    if (timelineScope === 'selected' && selectedItem) {
      return snapshot.timeline.filter(
        (e) => e.recommendationId === selectedItem.recommendation.id,
      );
    }
    return snapshot.timeline;
  }, [snapshot.timeline, timelineScope, selectedItem]);

  const canViewQueue = hasPermission(role, PERMISSIONS.VIEW_MODERATION_QUEUE);
  const canIngest = hasPermission(role, PERMISSIONS.RUN_INGESTION_BATCH);
  const canExportPublicSubs = hasPermission(role, PERMISSIONS.EXPORT_PUBLIC_SUBMISSIONS);

  return (
    <div
      className={`dsh-root${overlay.lowBandwidthMode ? ' dsh-low-bandwidth' : ''}`}
      data-testid="district-shelter-home-closure-tracker"
    >
      <header className="dsh-header">
        <Link className="dsh-back" to="/learn">
          ← Back to Civic Practice &amp; Transparency Directories
        </Link>
        <div className="dsh-header-row">
          <div>
            <p className="dsh-kicker">
              District Shelter Home Accountability · Schema v{SCHEMA_VERSION}
            </p>
            <h1>Public District Shelter Home Inspection Recommendation Closure Tracker</h1>
            <p className="dsh-lead">
              Source-linked tracker connecting published district shelter home inspection
              recommendations, responsible authority action responses, action dates, and subsequent
              follow-up inspection documents — with zero resident identity exposure.
            </p>
          </div>
          <div className="dsh-toolbar">
            <div className="dsh-field">
              <label htmlFor="dsh-role-select">Editorial Role Preview</label>
              <select
                id="dsh-role-select"
                className="dsh-select"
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
              className={`dsh-btn${overlay.lowBandwidthMode ? ' dsh-btn--pressed' : ''}`}
              aria-pressed={overlay.lowBandwidthMode}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {overlay.lowBandwidthMode ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="dsh-banner" role="note" aria-label="Out-of-scope and safety notice">
          <strong>Important Governance &amp; Out-of-Scope Notice:</strong> {OUT_OF_SCOPE_NOTICE}
        </div>

        {snapshot.health.conflicts.length > 0 && (
          <div className="dsh-banner dsh-banner--conflict" role="alert">
            <strong>Conflicting Official Records ({snapshot.health.conflicts.length}):</strong>{' '}
            Authority action bulletins and inspection committee logs disagree and are displayed
            side-by-side; derived indicators for conflicted recommendations are withheld.
          </div>
        )}

        {snapshot.health.counts.stale > 0 && (
          <div className="dsh-banner dsh-banner--stale" role="status">
            <strong>Stale Data Visible ({snapshot.health.counts.stale} record(s) &gt;90d):</strong>{' '}
            Recommendations with verification dates older than 90 days remain visibly tagged for
            re-verification.
          </div>
        )}

        {snapshot.health.counts.unavailable + snapshot.health.counts.missing_provenance > 0 && (
          <div className="dsh-banner dsh-banner--unavailable" role="status">
            <strong>
              Unavailable or Missing Provenance (
              {snapshot.health.counts.unavailable + snapshot.health.counts.missing_provenance}{' '}
              record(s)):
            </strong>{' '}
            Unreachable follow-up PDFs and missing source links are visibly marked and never
            inferred as verified closures.
          </div>
        )}

        <div className="dsh-live" role="status" aria-live="polite">
          {liveStatus && <p className="dsh-banner dsh-banner--ok">{liveStatus}</p>}
        </div>
      </header>

      {!overlay.lowBandwidthMode && (
        <section className="dsh-kpi-grid" aria-label="Recommendation and closure summary">
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">{snapshot.items.length}</span>
            <span className="dsh-kpi-label">Published Recommendations Tracked</span>
          </div>
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">
              {snapshot.trackingCounts[TRACKING_STATES.RECOMMENDATION_PUBLISHED]}
            </span>
            <span className="dsh-kpi-label">Recommendation Open</span>
          </div>
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">
              {snapshot.trackingCounts[TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED]}
            </span>
            <span className="dsh-kpi-label">Authority Response Recorded</span>
          </div>
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">
              {snapshot.trackingCounts[TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION]}
            </span>
            <span className="dsh-kpi-label">Follow-Up Pending Closure</span>
          </div>
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">
              {snapshot.trackingCounts[TRACKING_STATES.VERIFIED_CLOSURE]}
            </span>
            <span className="dsh-kpi-label">Verified Closures (Follow-Up Linked)</span>
          </div>
          <div className="dsh-kpi">
            <span className="dsh-kpi-value">
              {snapshot.trackingCounts[TRACKING_STATES.UNVERIFIED]}
            </span>
            <span className="dsh-kpi-label">Unverified / Conflicting / Unavailable</span>
          </div>
        </section>
      )}

      <nav className="dsh-tablist" role="tablist" aria-label="Shelter closure tracker sections">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el;
            }}
            id={`dsh-tab-${tab.id}`}
            role="tab"
            type="button"
            className="dsh-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`dsh-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'tracker' && (
        <section id="dsh-panel-tracker" role="tabpanel" aria-labelledby="dsh-tab-tracker">
          <div className="dsh-filters" aria-label="Recommendation and closure filters">
            <div className="dsh-field">
              <label htmlFor="dsh-q">Search Home, Recommendation or Ref</label>
              <input
                id="dsh-q"
                className="dsh-input"
                type="search"
                value={filters.query}
                placeholder="e.g. Pune, DUSIB, REC-DL, fire..."
                onChange={(e) => setFilters((prev) => ({ ...prev, query: e.target.value }))}
              />
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-state">State / UT</label>
              <select
                id="dsh-state"
                className="dsh-select"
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

            <div className="dsh-field">
              <label htmlFor="dsh-hcat">Shelter Home Category</label>
              <select
                id="dsh-hcat"
                className="dsh-select"
                value={filters.homeCategory}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, homeCategory: e.target.value }))
                }
              >
                <option value="all">All Shelter Categories</option>
                {snapshot.filterOptions.homeCategories.map((hc) => (
                  <option key={hc} value={hc}>
                    {HOME_CATEGORY_LABELS[hc]}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-fcat">Finding Category</label>
              <select
                id="dsh-fcat"
                className="dsh-select"
                value={filters.findingCategory}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, findingCategory: e.target.value }))
                }
              >
                <option value="all">All Findings</option>
                {snapshot.filterOptions.findingCategories.map((fc) => (
                  <option key={fc} value={fc}>
                    {FINDING_CATEGORY_LABELS[fc]}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-tstate">Closure Tracking State</label>
              <select
                id="dsh-tstate"
                className="dsh-select"
                value={filters.trackingState}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, trackingState: e.target.value }))
                }
              >
                <option value="all">All Tracking States</option>
                {snapshot.filterOptions.trackingStates.map((ts) => (
                  <option key={ts} value={ts}>
                    {TRACKING_STATE_META[ts].shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div className="dsh-field">
              <label htmlFor="dsh-health">Source Health</label>
              <select
                id="dsh-health"
                className="dsh-select"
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

            <label className="dsh-checkbox-row" htmlFor="dsh-hide-stale">
              <input
                id="dsh-hide-stale"
                type="checkbox"
                checked={!filters.hideStaleOrMissing}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, hideStaleOrMissing: !e.target.checked }))
                }
              />
              Show stale, unavailable &amp; conflicting records
            </label>
          </div>

          <div className="dsh-card">
            <h2>Published Inspection Recommendations &amp; Closure Status ({filteredItems.length})</h2>
            <div className="dsh-table-wrap">
              <table className="dsh-table">
                <caption>
                  District shelter home inspection recommendations separated from responsible
                  authority responses and verified follow-up closures (no resident identities; does
                  not certify facility safety).
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Recommendation &amp; Shelter Home</th>
                    <th scope="col">Issued &amp; Authority Action Date</th>
                    <th scope="col">Follow-Up / Verified Closure</th>
                    <th scope="col">Source Health</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => {
                    const isSelected = selectedItem?.recommendation.id === item.recommendation.id;
                    const primaryCitation =
                      item.materialClaims[2]?.citation || item.materialClaims[0]?.citation;
                    return (
                      <tr
                        key={item.recommendation.id}
                        data-selected={isSelected ? 'true' : 'false'}
                      >
                        <th scope="row" data-label="Recommendation & Shelter Home">
                          <strong>{item.recommendation.title}</strong>
                          <div>
                            <span className="dsh-mono">
                              {item.recommendation.recommendationCode}
                            </span>{' '}
                            · {item.location?.homeName} ({item.location?.facilityCode})
                          </div>
                          <div>
                            {item.location?.district}, {item.location?.state} ·{' '}
                            {item.findingCategoryLabel}
                          </div>
                        </th>
                        <td data-label="Issued & Authority Action Date">
                          <div>Issued: {item.recommendation.issuedDate}</div>
                          <div>
                            Action Date:{' '}
                            {item.primaryStatus?.authorityActionDate || 'None recorded'}
                          </div>
                          <div>{item.responsibleAuthority?.shortName}</div>
                        </td>
                        <td data-label="Follow-Up / Verified Closure">
                          <div className="dsh-badge-row">
                            <TrackingStateBadge state={item.effectiveTrackingState} />
                            <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                          </div>
                          <div style={{ marginTop: '0.3rem' }}>
                            Verified Closure:{' '}
                            <strong>{item.verifiedClosureRecorded ? 'Yes (Follow-Up Linked)' : 'No'}</strong>
                          </div>
                          {item.primaryStatus?.followUpInspectionDate && (
                            <div>Follow-Up Date: {item.primaryStatus.followUpInspectionDate}</div>
                          )}
                        </td>
                        <td data-label="Source Health">
                          <HealthBadge state={item.overallHealth} />
                        </td>
                        <td data-label="Last Verified">
                          {primaryCitation?.lastVerifiedDate || 'Missing'}
                        </td>
                        <td data-label="Inspect">
                          <button
                            type="button"
                            className="dsh-btn"
                            onClick={() => setSelectedRecommendationId(item.recommendation.id)}
                          >
                            {isSelected ? 'Inspecting' : 'Inspect Record'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredItems.length === 0 && (
                    <tr>
                      <td colSpan={6}>
                        No inspection recommendations match the selected filters. Reset filters to
                        view all tracked shelter homes.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {selectedItem && (
            <div className="dsh-card" aria-label="Selected recommendation inspector">
              <h2>
                {selectedItem.recommendation.recommendationCode}:{' '}
                {selectedItem.recommendation.title}
              </h2>
              <div className="dsh-badge-row" style={{ marginBottom: '0.75rem' }}>
                <TrackingStateBadge state={selectedItem.effectiveTrackingState} />
                <HealthBadge state={selectedItem.overallHealth} />
                <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                <span className="dsh-mono">
                  {selectedItem.effectivePeriod?.label} ({selectedItem.effectivePeriod?.effectiveFrom}{' '}
                  → {selectedItem.effectivePeriod?.effectiveTo || 'Open'})
                </span>
              </div>

              {overlay.lowBandwidthMode && (
                <div>
                  <h3>Low-Bandwidth Closure Brief</h3>
                  <pre className="dsh-pre">{buildLowBandwidthTrackerDigest(selectedItem)}</pre>
                </div>
              )}

              {selectedItem.conflict && (
                <div className="dsh-banner dsh-banner--conflict">
                  <h3>Conflicting Official Records (Preserved Side-by-Side)</h3>
                  <p>{selectedItem.conflict.reason}</p>
                  <div className="dsh-two-col">
                    {selectedItem.conflict.claims.map((claim) => (
                      <div key={claim.recordId} className="dsh-card">
                        <p>
                          <strong>{claim.sourceName}</strong> ({claim.referenceNumber})
                        </p>
                        <p>
                          Tracking State: <TrackingStateBadge state={claim.trackingState} /> ·
                          Verified Closure: {claim.verifiedClosureRecorded ? 'Yes' : 'No'}
                        </p>
                        <p>{claim.statusSummary}</p>
                        <p>
                          Action Date: {claim.authorityActionDate || 'None'} · Verified:{' '}
                          {claim.lastVerifiedDate} ·{' '}
                          <SafeOfficialLink url={claim.sourceUrl} label="Official Source" />
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="dsh-two-col">
                <div className="dsh-card">
                  <div className="dsh-badge-row">
                    <h3>Official Inspection, Response &amp; Closure Chain</h3>
                    <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                  </div>
                  <p>
                    <strong>Shelter Home (Zero Resident PII):</strong>{' '}
                    {selectedItem.location?.homeName} (
                    <span className="dsh-mono">{selectedItem.location?.facilityCode}</span>) ·{' '}
                    {selectedItem.homeCategoryLabel} · {selectedItem.location?.sanctionedCapacityBand}
                  </p>
                  <p>
                    <strong>District &amp; Jurisdiction:</strong>{' '}
                    {selectedItem.location?.municipalZoneOrBlock}, {selectedItem.location?.district},{' '}
                    {selectedItem.location?.state} (
                    <span className="dsh-mono">{selectedItem.location?.jurisdictionKey}</span>)
                  </p>
                  <p>
                    <strong>Responsible Authority:</strong>{' '}
                    {selectedItem.responsibleAuthority?.name} (
                    <SafeOfficialLink
                      url={selectedItem.responsibleAuthority?.officialPortalUrl}
                      label="Official Portal"
                    />
                    )
                  </p>
                  <p>
                    <strong>Published Recommendation:</strong>{' '}
                    {selectedItem.recommendation.recommendationSummary} (Issued{' '}
                    {selectedItem.recommendation.issuedDate} · Target{' '}
                    {selectedItem.recommendation.targetActionDate || 'N/A'})
                  </p>
                  <p>
                    <strong>Authority Action Date:</strong>{' '}
                    {selectedItem.primaryStatus?.authorityActionDate || 'Not yet recorded'} ·{' '}
                    <strong>Follow-Up Inspection Date:</strong>{' '}
                    {selectedItem.primaryStatus?.followUpInspectionDate || 'Not yet recorded'} ·{' '}
                    <strong>Verified Closure:</strong>{' '}
                    {selectedItem.verifiedClosureRecorded ? 'Yes (Document Linked)' : 'No'}
                  </p>
                  <p>
                    <strong>Public Enquiry Desk:</strong>{' '}
                    {selectedItem.location?.publicEnquiryDesk?.deskTitle} ·{' '}
                    <span className="dsh-mono">
                      {selectedItem.location?.publicEnquiryDesk?.deskEmail}
                    </span>{' '}
                    · {selectedItem.location?.publicEnquiryDesk?.officeHours}
                  </p>

                  <h4>Linked Official Documents ({selectedItem.documents.length})</h4>
                  {selectedItem.documents.map((doc) => (
                    <div key={doc.id} className="dsh-details">
                      <strong>{DOCUMENT_TYPE_LABELS[doc.documentType]}:</strong> {doc.title} (
                      <span className="dsh-mono">{doc.referenceNumber}</span>)
                      <p>{doc.summary}</p>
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

                <div className="dsh-card">
                  <div className="dsh-badge-row">
                    <h3>Derived Indicators (Not Official Fact / No Safety Certification)</h3>
                    <LayerBadge layer={DATA_LAYERS.DERIVED} />
                  </div>
                  {selectedItem.derived.indicatorStatus !== 'computed' ? (
                    <div className="dsh-banner dsh-banner--unavailable">
                      <strong>Withheld ({selectedItem.derived.indicatorStatus}):</strong>{' '}
                      {selectedItem.derived.withheldReason}
                    </div>
                  ) : (
                    <>
                      <p>
                        <strong>Days Since Recommendation Issued:</strong>{' '}
                        {selectedItem.derived.daysSinceIssued} day(s)
                      </p>
                      <p>
                        <strong>Days Since Last Verification:</strong>{' '}
                        {selectedItem.derived.daysSinceLastVerification} day(s)
                      </p>
                      {selectedItem.derived.responseLagDays !== null && (
                        <p>
                          <strong>Authority Response Lag:</strong>{' '}
                          {selectedItem.derived.responseLagDays} day(s)
                        </p>
                      )}
                      <p>
                        <strong>Documentation Chain:</strong> Initial Inspection:{' '}
                        {selectedItem.derived.documentationCompleteness.hasInitialInspection
                          ? 'Yes'
                          : 'No'}{' '}
                        · Authority Response:{' '}
                        {selectedItem.derived.documentationCompleteness.hasAuthorityResponse
                          ? 'Yes'
                          : 'No'}{' '}
                        · Follow-Up Report:{' '}
                        {selectedItem.derived.documentationCompleteness.hasFollowUpInspection
                          ? 'Yes'
                          : 'No'}{' '}
                        · Verified Closure:{' '}
                        {selectedItem.derived.documentationCompleteness.hasVerifiedClosureMemo
                          ? 'Yes'
                          : 'No'}
                      </p>
                    </>
                  )}
                  <p>
                    <strong>Tracking Advisory:</strong> {selectedItem.derived.trackingAdvisory}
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
        <section id="dsh-panel-timelines" role="tabpanel" aria-labelledby="dsh-tab-timelines">
          <div className="dsh-card">
            <div className="dsh-header-row">
              <h2>Inspection, Authority Action &amp; Follow-Up Timelines</h2>
              <div className="dsh-field">
                <label htmlFor="dsh-tl-scope">Timeline Scope</label>
                <select
                  id="dsh-tl-scope"
                  className="dsh-select"
                  value={timelineScope}
                  onChange={(e) => setTimelineScope(e.target.value)}
                >
                  <option value="all">All Recommendations ({snapshot.timeline.length})</option>
                  {selectedItem && (
                    <option value="selected">
                      Selected Recommendation ({selectedItem.recommendation.recommendationCode})
                    </option>
                  )}
                </select>
              </div>
            </div>

            <ol className="dsh-timeline">
              {timelineEvents.map((ev) => (
                <li key={ev.id} className="dsh-timeline-item">
                  <div className="dsh-badge-row">
                    <strong>{ev.timestamp}</strong>
                    <LayerBadge layer={ev.dataLayer} />
                    <HealthBadge state={ev.healthState} />
                    <span>{ev.eventKind}</span>
                  </div>
                  <h3>
                    {ev.recommendationCode} · {ev.homeName} ({ev.district}): {ev.title}
                  </h3>
                  <p>{ev.summary}</p>
                  <ProvenanceInspector citation={ev.citation} />
                </li>
              ))}
            </ol>
          </div>

          <div className="dsh-card">
            <h2>Archived Version History &amp; Field-Level Diffs</h2>
            {snapshot.items.flatMap((item) => item.archivedSnapshots).length === 0 ? (
              <p>No superseded record revisions recorded yet.</p>
            ) : (
              snapshot.items.flatMap((item) =>
                item.archivedSnapshots.map((arch) => (
                  <div
                    key={`${arch.seriesId}-${arch.previousRecord.id}`}
                    className="dsh-details"
                  >
                    <p>
                      <strong>Series:</strong> <span className="dsh-mono">{arch.seriesId}</span> ·{' '}
                      <strong>
                        v{arch.previousRecord.provenance?.documentVersion} → v
                        {arch.currentRecord.provenance?.documentVersion}
                      </strong>
                    </p>
                    <ul>
                      {arch.diffs.map((d) => (
                        <li key={d.field}>
                          <span className="dsh-mono">{d.field}</span>:{' '}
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
        <section id="dsh-panel-ingestion" role="tabpanel" aria-labelledby="dsh-tab-ingestion">
          <div className="dsh-card">
            <h2>Ingestion Validation, Deduplication &amp; Source-Health Checks</h2>
            <p>
              Reference Date: <span className="dsh-mono">{snapshot.health.referenceDate}</span> ·
              Healthy: {snapshot.health.counts.healthy} · Review Due Soon:{' '}
              {snapshot.health.counts.review_due_soon} · Stale (&gt;90d):{' '}
              {snapshot.health.counts.stale} · Conflicting: {snapshot.health.counts.conflicting} ·
              Unavailable: {snapshot.health.counts.unavailable} · Missing Provenance:{' '}
              {snapshot.health.counts.missing_provenance} · Linkage Failures:{' '}
              {snapshot.health.linkageFailures.length}
            </p>

            <div className="dsh-toolbar">
              <button
                type="button"
                className="dsh-btn dsh-btn--primary"
                disabled={!canIngest}
                onClick={handleRunSampleIngestion}
              >
                Run Sample Follow-Up Inspection Ingestion Batch
              </button>
              {!canIngest && (
                <span>
                  Permission boundary enforced: switch Role Preview to Editor or Maintainer to run
                  ingestion batches.
                </span>
              )}
            </div>

            {ingestionReport && (
              <div className="dsh-banner dsh-banner--ok" style={{ marginTop: '1rem' }}>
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
                        <span className="dsh-mono">{rej.id}</span>: {rej.reason}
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
        <section id="dsh-panel-moderation" role="tabpanel" aria-labelledby="dsh-tab-moderation">
          <div className="dsh-two-col">
            <div className="dsh-card">
              <div className="dsh-badge-row">
                <h2>Submit Public Observation or Broken-Link Notice</h2>
                <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
              </div>
              <p>
                Do NOT enter shelter resident names, inmate/case IDs, medical details, or personal
                phone numbers. Any detected sensitive identifiers trigger automatic redaction and a
                moderation hold.
              </p>
              <form onSubmit={handlePublicSubmission}>
                <div className="dsh-field">
                  <label htmlFor="dsh-sub-rec">Target Inspection Recommendation</label>
                  <select
                    id="dsh-sub-rec"
                    className="dsh-select"
                    value={subForm.recommendationId}
                    onChange={(e) =>
                      setSubForm((prev) => ({ ...prev, recommendationId: e.target.value }))
                    }
                  >
                    {snapshot.items.map((item) => (
                      <option key={item.recommendation.id} value={item.recommendation.id}>
                        {item.recommendation.recommendationCode} — {item.location?.homeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="dsh-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="dsh-sub-summary">Observation Summary (min 10 chars)</label>
                  <textarea
                    id="dsh-sub-summary"
                    className="dsh-textarea"
                    rows={3}
                    value={subForm.summary}
                    placeholder="e.g. Updated follow-up inspection circular posted on district portal noticeboard."
                    onChange={(e) => setSubForm((prev) => ({ ...prev, summary: e.target.value }))}
                  />
                </div>

                <div className="dsh-field" style={{ marginTop: '0.6rem' }}>
                  <label htmlFor="dsh-sub-url">Official Government Portal URL (optional)</label>
                  <input
                    id="dsh-sub-url"
                    className="dsh-input"
                    type="url"
                    value={subForm.referenceUrl}
                    placeholder="https://..."
                    onChange={(e) =>
                      setSubForm((prev) => ({ ...prev, referenceUrl: e.target.value }))
                    }
                  />
                </div>

                <div style={{ marginTop: '0.8rem' }}>
                  <button type="submit" className="dsh-btn dsh-btn--primary">
                    Queue Public Submission (Local Overlay)
                  </button>
                </div>
              </form>
              {submissionFeedback && (
                <p className="dsh-banner" role="status">
                  {submissionFeedback}
                </p>
              )}

              <h3>Isolated Public Submissions ({snapshot.publicSubmissions.length})</h3>
              {snapshot.publicSubmissions.map((sub) => (
                <div key={sub.id} className="dsh-details">
                  <div className="dsh-badge-row">
                    <LayerBadge layer={DATA_LAYERS.PUBLIC_SUBMISSION} />
                    <span>Status: {sub.status}</span>
                    <span>Verified Official: false</span>
                  </div>
                  <p>{sub.summary}</p>
                </div>
              ))}
            </div>

            <div className="dsh-card">
              <h2>Editorial Moderation &amp; Review Queue</h2>
              {!canViewQueue ? (
                <div className="dsh-banner dsh-banner--unavailable">
                  Permission boundary enforced: Public Viewers cannot inspect internal moderation
                  triage items. Switch Role Preview to Contributor, Reviewer, Editor, or Maintainer.
                </div>
              ) : (
                <>
                  {snapshot.moderationQueue.map((item) => {
                    const transitions = ALLOWED_REVIEW_TRANSITIONS[item.status] || [];
                    return (
                      <div key={item.id} className="dsh-details">
                        <div className="dsh-badge-row">
                          <strong className="dsh-mono">{item.id}</strong>
                          <span>Category: {item.category}</span>
                          <span>Status: {item.status}</span>
                        </div>
                        <p>{item.summary}</p>
                        <div className="dsh-field" style={{ marginBottom: '0.5rem' }}>
                          <label htmlFor={`dsh-note-${item.id}`}>Moderation Note</label>
                          <input
                            id={`dsh-note-${item.id}`}
                            className="dsh-input"
                            value={reviewNoteById[item.id] || ''}
                            placeholder="Optional verification note (auto-redacted)"
                            onChange={(e) =>
                              setReviewNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                          />
                        </div>
                        <div className="dsh-toolbar">
                          {transitions.map((nextStatus) => (
                            <button
                              key={nextStatus}
                              type="button"
                              className="dsh-btn"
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
                    <div className="dsh-details">
                      <h3>Moderation Audit Trail ({overlay.auditTrail.length})</h3>
                      {overlay.auditTrail.length === 0 ? (
                        <p>No moderation transitions recorded in this browser session yet.</p>
                      ) : (
                        <ul>
                          {overlay.auditTrail.map((entry) => (
                            <li key={entry.id}>
                              [{entry.timestamp}] <span className="dsh-mono">{entry.actorRole}</span>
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
        <section id="dsh-panel-governance" role="tabpanel" aria-labelledby="dsh-tab-governance">
          <div className="dsh-card">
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
              <strong>Resident &amp; Sensitive Data:</strong>{' '}
              {RETENTION_POLICY.residentAndSensitiveData}
            </p>
          </div>

          <div className="dsh-card">
            <h2>Public Exports (Source References &amp; Disclaimers Preserved)</h2>
            <label className="dsh-checkbox-row" htmlFor="dsh-export-public-subs">
              <input
                id="dsh-export-public-subs"
                type="checkbox"
                checked={includePublicInExport}
                disabled={!canExportPublicSubs}
                onChange={(e) => setIncludePublicInExport(e.target.checked)}
              />
              Include unverified public submissions in JSON bundle (Editor / Maintainer only)
            </label>
            <div className="dsh-toolbar" style={{ marginTop: '0.6rem' }}>
              <button type="button" className="dsh-btn dsh-btn--primary" onClick={handleExportCsv}>
                Export Public CSV (with Source &amp; Disclaimer)
              </button>
              <button type="button" className="dsh-btn" onClick={handleExportJson}>
                Export Safe JSON Bundle
              </button>
              <button type="button" className="dsh-btn" onClick={handleResetSandbox}>
                Reset Local Overlay
              </button>
            </div>
            {exportPreview && (
              <div style={{ marginTop: '0.85rem' }}>
                <h3>Export Preview</h3>
                <pre className="dsh-pre">{exportPreview}</pre>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
