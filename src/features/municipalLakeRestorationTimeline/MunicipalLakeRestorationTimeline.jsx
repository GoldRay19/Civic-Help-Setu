import { Fragment, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialLakeDataset, createSampleIngestionBatch } from './dataset.js';
import {
  createUserObservation,
  ingestLakeBatch,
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
  ACCESS_STATES,
  ACCESS_STATE_META,
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DATA_LAYER_META,
  DOCUMENT_TYPE_LABELS,
  HEALTH_STATES,
  HEALTH_STATE_LABELS,
  MILESTONE_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_CATEGORY_LABELS,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import {
  buildLakeTimelineSnapshot,
  buildLowBandwidthDigest,
  compareLakes,
  exportEvidenceBundleCsv,
  exportEvidenceBundleJson,
  filterTimelineEvents,
} from './timelineEngine.js';
import './timeline.css';

const TABS = [
  { id: 'timeline', label: '1. Searchable Timeline' },
  { id: 'compare', label: '2. Comparisons & Version Diffs' },
  { id: 'ingestion', label: '3. Ingestion & Source Health' },
  { id: 'review', label: '4. Observations & Editorial Review' },
  { id: 'exports', label: '5. Evidence Bundles & Governance' },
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
    <span className={`mlr-badge mlr-badge--${meta.id}`} title={meta.description}>
      {meta.shortLabel}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`mlr-badge mlr-badge--${state}`}>{label}</span>;
}

function SafeOfficialLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Missing / unverified URL</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer" className="mlr-link">
      {label || safe}
    </a>
  );
}

export default function MunicipalLakeRestorationTimeline({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const [dataset, setDataset] = useState(() => initialDataset || createInitialLakeDataset());
  const [overlay, setOverlay] = useState(() => {
    const loaded = loadWorkspaceOverlay();
    return {
      ...loaded,
      lowBandwidthMode: loaded.lowBandwidthMode || detectSaveData(),
    };
  });
  const [activeRole, setActiveRole] = useState(() => normalizeRole(defaultRole));
  const [activeTab, setActiveTab] = useState('timeline');
  const [expandedRowId, setExpandedRowId] = useState(null);
  const [announcement, setAnnouncement] = useState('');

  // Search & filter state
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [accessFilter, setAccessFilter] = useState('all');

  // Comparison state
  const [compareLeftId, setCompareLeftId] = useState('prog-halasuru');
  const [compareRightId, setCompareRightId] = useState('prog-pashan');

  // Ingestion state
  const [lastIngestionReport, setLastIngestionReport] = useState(null);
  const [ingestionError, setIngestionError] = useState('');

  // Observation intake state
  const [obsProgrammeId, setObsProgrammeId] = useState('prog-halasuru');
  const [obsType, setObsType] = useState('access_signage_mismatch');
  const [obsDate, setObsDate] = useState('2026-12-28');
  const [obsSummary, setObsSummary] = useState('');
  const [obsReferenceUrl, setObsReferenceUrl] = useState('');
  const [obsFeedback, setObsFeedback] = useState('');
  const [reviewError, setReviewError] = useState('');

  // Export preview state
  const [includeObservationsInExport, setIncludeObservationsInExport] = useState(false);
  const [exportPreview, setExportPreview] = useState('');
  const [exportPreviewKind, setExportPreviewKind] = useState('');

  const tabRefs = useRef([]);

  const snapshot = useMemo(
    () =>
      buildLakeTimelineSnapshot(dataset, {
        referenceDate,
        userObservations: overlay.userObservations,
        reviewOverrides: overlay.reviewOverrides,
      }),
    [dataset, referenceDate, overlay.userObservations, overlay.reviewOverrides],
  );

  const filteredEvents = useMemo(
    () =>
      filterTimelineEvents(snapshot.timelineEvents, {
        query,
        stateCode: stateFilter,
        authorityId: authorityFilter,
        documentType: docTypeFilter,
        healthState: healthFilter,
        accessState: accessFilter,
      }),
    [snapshot.timelineEvents, query, stateFilter, authorityFilter, docTypeFilter, healthFilter, accessFilter],
  );

  const comparison = useMemo(
    () => compareLakes(snapshot, compareLeftId, compareRightId),
    [snapshot, compareLeftId, compareRightId],
  );

  const lowBandwidthDigest = useMemo(() => buildLowBandwidthDigest(snapshot), [snapshot]);

  const distinctStates = useMemo(() => {
    const map = new Map();
    for (const j of snapshot.jurisdictions) {
      if (j.stateCode && !map.has(j.stateCode)) {
        map.set(j.stateCode, j.stateName);
      }
    }
    return Array.from(map.entries());
  }, [snapshot.jurisdictions]);

  const canRunIngestion = hasPermission(activeRole, PERMISSIONS.RUN_INGESTION_BATCH);
  const canTriageReview = hasPermission(activeRole, PERMISSIONS.TRIAGE_REVIEW_ITEM);
  const canExportObservations = hasPermission(activeRole, PERMISSIONS.EXPORT_USER_OBSERVATIONS);

  function persistOverlay(nextOverlay) {
    setOverlay(nextOverlay);
    saveWorkspaceOverlay(nextOverlay);
  }

  function handleToggleLowBandwidth() {
    const nextValue = !overlay.lowBandwidthMode;
    persistOverlay({ ...overlay, lowBandwidthMode: nextValue });
    setAnnouncement(`Low-bandwidth mode ${nextValue ? 'enabled' : 'disabled'}.`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    const btn = tabRefs.current[nextIndex];
    if (btn) btn.focus();
  }

  function handleRunSampleIngestion() {
    setIngestionError('');
    try {
      const batch = createSampleIngestionBatch();
      const result = ingestLakeBatch(dataset, batch, {
        role: activeRole,
        referenceDate,
      });
      setDataset(result.dataset);
      setLastIngestionReport(result.report);
      setAnnouncement(
        `Ingestion complete: ${result.report.accepted} accepted, ${result.report.superseded} superseded, ${result.report.duplicatesSkipped} duplicate skipped, ${result.report.rejected} rejected.`,
      );
    } catch (err) {
      setIngestionError(err?.message || 'Ingestion failed.');
    }
  }

  function handleObservationSubmit(event) {
    event.preventDefault();
    setObsFeedback('');
    try {
      const created = createUserObservation(
        {
          programmeId: obsProgrammeId,
          observationType: obsType,
          observedDate: obsDate,
          summary: obsSummary,
          referenceUrl: obsReferenceUrl,
        },
        overlay.userObservations,
      );
      const nextOverlay = {
        ...overlay,
        userObservations: [created, ...overlay.userObservations],
      };
      persistOverlay(nextOverlay);
      setObsSummary('');
      setObsReferenceUrl('');
      if (created.sensitiveRedacted) {
        setObsFeedback(
          'Observation stored separately with automatic personal-data redaction and placed on sensitive moderation hold.',
        );
      } else if (created.flaggedLegalAmbiguity) {
        setObsFeedback(
          'Observation stored separately and flagged for human legal-ambiguity editorial review.',
        );
      } else {
        setObsFeedback(
          'Observation stored locally as unverified user observation; authority-published records were not modified.',
        );
      }
      setAnnouncement('User observation saved separately from authority-published records.');
    } catch (err) {
      setObsFeedback(err?.message || 'Could not submit observation.');
    }
  }

  function handleReviewTransition(item, nextStatus) {
    setReviewError('');
    try {
      const result = transitionEditorialReviewItem(item, nextStatus, {
        role: activeRole,
        note: `Reviewed in UI under ${ROLE_LABELS[activeRole]}`,
        actorLabel: ROLE_LABELS[activeRole],
      });
      const existingOverrides = overlay.reviewOverrides.filter((r) => r.id !== item.id);
      const nextOverlay = {
        ...overlay,
        reviewOverrides: [
          ...existingOverrides,
          {
            id: item.id,
            reviewCategory: result.item.reviewCategory,
            reviewStatus: result.item.reviewStatus,
            notes: result.item.notes,
          },
        ],
        auditTrail: [result.auditEntry, ...overlay.auditTrail],
      };
      persistOverlay(nextOverlay);
      setAnnouncement(`Editorial review item moved to ${nextStatus}.`);
    } catch (err) {
      setReviewError(err?.message || 'Transition denied.');
    }
  }

  function handleExportJson() {
    const jsonText = exportEvidenceBundleJson(snapshot, {
      filteredEvents,
      role: activeRole,
      includeObservations: includeObservationsInExport && canExportObservations,
      filtersApplied: {
        query,
        stateFilter,
        authorityFilter,
        docTypeFilter,
        healthFilter,
        accessFilter,
      },
    });
    setExportPreviewKind('JSON Evidence Bundle');
    setExportPreview(jsonText);
    triggerDownload('municipal-lake-restoration-evidence-bundle.json', jsonText, 'application/json');
    setAnnouncement('Safe JSON evidence bundle generated.');
  }

  function handleExportCsv() {
    const csvText = exportEvidenceBundleCsv(filteredEvents);
    setExportPreviewKind('CSV Evidence Export');
    setExportPreview(csvText);
    triggerDownload('municipal-lake-restoration-evidence.csv', csvText, 'text/csv;charset=utf-8');
    setAnnouncement('Formula-safe CSV evidence export generated.');
  }

  function handleResetLocalOverlay() {
    clearWorkspaceOverlay();
    setOverlay(createEmptyWorkspaceOverlay());
    setExportPreview('');
    setExportPreviewKind('');
    setAnnouncement('Local observation overlay cleared.');
  }

  return (
    <div className={`mlr-root${overlay.lowBandwidthMode ? ' mlr-low-bandwidth' : ''}`}>
      <div className="mlr-sr-only" aria-live="polite">
        {announcement}
      </div>

      <Link to="/learn" className="mlr-back">
        ← Back to Learn index
      </Link>

      <header className="mlr-header">
        <div className="mlr-header-row">
          <div>
            <p className="mlr-kicker">
              Public Environmental Transparency · Issue #5626 · Schema v{SCHEMA_VERSION}
            </p>
            <h1>Public Municipal Lake Restoration Timeline</h1>
            <p className="mlr-lead">
              Connects works contracts, contract milestones, published water quality monitoring
              reports, restoration notices, public access restrictions, and maintenance handover
              documents across jurisdictions with traceable sources, version history, and human
              editorial review. Illustrative reference catalog — verify live notices directly on
              issuing authority portals.
            </p>
          </div>
          <div className="mlr-toolbar">
            <button
              type="button"
              className={`mlr-btn${overlay.lowBandwidthMode ? ' mlr-btn--pressed' : ''}`}
              aria-pressed={overlay.lowBandwidthMode}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {overlay.lowBandwidthMode ? 'ON' : 'OFF'}
            </button>
            <div className="mlr-field">
              <label htmlFor="mlr-role-select">Role Preview</label>
              <select
                id="mlr-role-select"
                value={activeRole}
                onChange={(e) => setActiveRole(normalizeRole(e.target.value))}
              >
                {Object.entries(ROLE_LABELS).map(([roleKey, roleLabel]) => (
                  <option key={roleKey} value={roleKey}>
                    {roleLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </header>

      {/* Mandatory out-of-scope disclaimer */}
      <div className="mlr-banner" role="note" aria-label="Out-of-scope disclaimer">
        <strong>Non-Certification Notice:</strong> {OUT_OF_SCOPE_NOTICE}
      </div>

      {/* Explicit status alert banners */}
      {snapshot.alerts.conflictProgrammes.length > 0 && (
        <div className="mlr-banner mlr-banner--conflict" role="alert">
          <strong>Conflicting Official Records ({snapshot.alerts.conflictProgrammes.length}):</strong>{' '}
          {snapshot.alerts.conflictProgrammes.map((p) => p.name).join(', ')} show disagreeing
          authority notices for overlapping periods. Conflicting statuses are displayed side-by-side
          without declaring a winner; derived summaries are withheld.
        </div>
      )}

      {snapshot.alerts.staleEvents.length > 0 && (
        <div className="mlr-banner mlr-banner--stale" role="status">
          <strong>Stale Data Visible ({snapshot.alerts.staleEvents.length}):</strong> One or more
          records exceed the 90-day review freshness window or carry an expired active notice
          period. Original sample dates and source links are retained for transparency.
        </div>
      )}

      {(snapshot.alerts.unavailableEvents.length > 0 ||
        snapshot.alerts.missingProvenanceEvents.length > 0) && (
        <div className="mlr-banner mlr-banner--unavailable" role="status">
          <strong>
            Unavailable or Missing Provenance (
            {snapshot.alerts.unavailableEvents.length +
              snapshot.alerts.missingProvenanceEvents.length}
            ):
          </strong>{' '}
          Records with unreachable endpoints or missing source URLs, sample dates, or review dates
          are explicitly flagged and withheld from derived summaries.
        </div>
      )}

      {/* KPI summary */}
      <section aria-label="Timeline summary metrics" className="mlr-kpi-grid">
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Lakes / Programmes</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.programmeCount}</span>
        </div>
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Official Documents</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.documentCount}</span>
        </div>
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Conflicting Lakes</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.conflictLakeCount}</span>
        </div>
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Stale Records</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.staleRecordCount}</span>
        </div>
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Unavailable / Missing</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.unavailableOrMissingCount}</span>
        </div>
        <div className="mlr-kpi">
          <span className="mlr-kpi-label">Separate User Observations</span>
          <span className="mlr-kpi-value">{snapshot.kpiSummary.userObservationCount}</span>
        </div>
      </section>

      {/* Accessible tablist */}
      <div role="tablist" aria-label="Lake restoration timeline views" className="mlr-tablist">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`mlr-tab-${tab.id}`}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`mlr-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="mlr-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Searchable Timeline */}
      {activeTab === 'timeline' && (
        <section
          id="mlr-panel-timeline"
          role="tabpanel"
          aria-labelledby="mlr-tab-timeline"
        >
          {overlay.lowBandwidthMode && (
            <div className="mlr-card" aria-label="Low-bandwidth lake brief">
              <h2>Low-Bandwidth Lake Brief</h2>
              <ul>
                {lowBandwidthDigest.map((item) => (
                  <li key={item.id}>
                    <strong>{item.name}</strong> ({item.jurisdiction}) — Health: {item.health} ·
                    Access: {item.access} · Sample Date: {item.latestSampleDate} · Reviewed:{' '}
                    {item.reviewDate}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="mlr-filters" role="search" aria-label="Filter timeline records">
            <div className="mlr-field">
              <label htmlFor="mlr-search">Search timeline</label>
              <input
                id="mlr-search"
                type="search"
                value={query}
                placeholder="Lake, contract ref, BOD, walkway..."
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-state">State / Jurisdiction</label>
              <select
                id="mlr-state"
                value={stateFilter}
                onChange={(e) => setStateFilter(e.target.value)}
              >
                <option value="all">All states</option>
                {distinctStates.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name} ({code})
                  </option>
                ))}
              </select>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-authority">Authority</label>
              <select
                id="mlr-authority"
                value={authorityFilter}
                onChange={(e) => setAuthorityFilter(e.target.value)}
              >
                <option value="all">All authorities</option>
                {snapshot.authorities.map((auth) => (
                  <option key={auth.id} value={auth.id}>
                    {auth.shortName || auth.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-doctype">Document Type</label>
              <select
                id="mlr-doctype"
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
              >
                <option value="all">All document types</option>
                {Object.entries(DOCUMENT_TYPE_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-health">Health State</label>
              <select
                id="mlr-health"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
              >
                <option value="all">All health states</option>
                {Object.values(HEALTH_STATES).map((state) => (
                  <option key={state} value={state}>
                    {HEALTH_STATE_LABELS[state]}
                  </option>
                ))}
              </select>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-access">Access Notice State</label>
              <select
                id="mlr-access"
                value={accessFilter}
                onChange={(e) => setAccessFilter(e.target.value)}
              >
                <option value="all">All access states</option>
                {Object.values(ACCESS_STATES).map((state) => (
                  <option key={state} value={state}>
                    {ACCESS_STATE_META[state].shortLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mlr-table-wrap">
            <table className="mlr-table">
              <caption>
                Chronological Authority-Published Lake Restoration Timeline ({filteredEvents.length}{' '}
                record{filteredEvents.length === 1 ? '' : 's'}) — Reference Date {referenceDate}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Date / Sample</th>
                  <th scope="col">Lake &amp; Jurisdiction</th>
                  <th scope="col">Type &amp; Layer</th>
                  <th scope="col">Title &amp; Key Details</th>
                  <th scope="col">Effective Period</th>
                  <th scope="col">Health &amp; Review Date</th>
                  <th scope="col">Provenance</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.length === 0 ? (
                  <tr>
                    <td colSpan={7}>No timeline records match the active filters.</td>
                  </tr>
                ) : (
                  filteredEvents.map((ev) => {
                    const isExpanded = expandedRowId === ev.recordId;
                    return (
                      <Fragment key={ev.recordId}>
                        <tr>
                          <td>
                            <strong>{ev.eventDate}</strong>
                            {ev.waterQuality && (
                              <div>
                                Sample: {ev.waterQuality.sampleDate || 'Missing'}
                              </div>
                            )}
                          </td>
                          <td>
                            <strong>{ev.lakeName}</strong>
                            <div>
                              {ev.municipality}
                              {ev.wardOrZone ? `, ${ev.wardOrZone}` : ''} ({ev.stateCode})
                            </div>
                            <div>Authority: {ev.authorityShortName}</div>
                          </td>
                          <td>
                            <div>{ev.documentTypeLabel}</div>
                            <LayerBadge layer={ev.dataLayer} />
                          </td>
                          <td>
                            <strong>{ev.title}</strong>
                            <div>{ev.summary}</div>
                            {ev.waterQuality?.parameters?.length > 0 && (
                              <div>
                                {ev.waterQuality.parameters
                                  .map((p) => `${p.name}: ${p.value} ${p.unit}`)
                                  .join(' · ')}
                                {' '}(Monitoring only — not recovery certification)
                              </div>
                            )}
                            {ev.accessDetails && (
                              <div>
                                Access:{' '}
                                <span
                                  className={`mlr-badge mlr-badge--${ev.accessDetails.accessState}`}
                                >
                                  {ACCESS_STATE_META[ev.accessDetails.accessState]?.shortLabel ||
                                    ev.accessDetails.accessState}
                                </span>
                                {ev.accessDetails.restrictedZones?.length > 0 && (
                                  <span>
                                    {' '}· Restricted: {ev.accessDetails.restrictedZones.join(', ')}
                                  </span>
                                )}
                              </div>
                            )}
                            {ev.contractDetails && (
                              <div>
                                Milestone:{' '}
                                {MILESTONE_STATE_LABELS[ev.contractDetails.milestoneStatus] ||
                                  ev.contractDetails.milestoneStatus}
                                {typeof ev.contractDetails.reportedCompletionPct === 'number'
                                  ? ` (${ev.contractDetails.reportedCompletionPct}% reported)`
                                  : ''}
                              </div>
                            )}
                          </td>
                          <td>{ev.effectivePeriod?.label || 'Not published'}</td>
                          <td>
                            <HealthBadge state={ev.healthState} />
                            <div>Reviewed: {ev.citation.reviewDate || 'Missing'}</div>
                            <div>v{ev.citation.documentVersion || 'unknown'}</div>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="mlr-btn"
                              aria-expanded={isExpanded}
                              onClick={() =>
                                setExpandedRowId(isExpanded ? null : ev.recordId)
                              }
                            >
                              {isExpanded ? 'Hide provenance' : 'Inspect provenance'}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={7}>
                              <dl className="mlr-meta-list">
                                <div>
                                  <dt>Source Name</dt>
                                  <dd>{ev.citation.sourceName}</dd>
                                </div>
                                <div>
                                  <dt>Official Source URL</dt>
                                  <dd>
                                    <SafeOfficialLink url={ev.citation.sourceUrl} />
                                  </dd>
                                </div>
                                <div>
                                  <dt>Reference Number</dt>
                                  <dd>{ev.citation.referenceNumber}</dd>
                                </div>
                                <div>
                                  <dt>Published / Retrieved (UTC)</dt>
                                  <dd>
                                    {ev.citation.publishedAt || 'Missing'} /{' '}
                                    {ev.citation.retrievedAt || 'Missing'}
                                  </dd>
                                </div>
                                <div>
                                  <dt>Review Date</dt>
                                  <dd>{ev.citation.reviewDate || 'Missing'}</dd>
                                </div>
                                <div>
                                  <dt>SHA-256 Checksum</dt>
                                  <dd>
                                    {ev.citation.checksum ||
                                      ev.citation.checksumUnavailableReason ||
                                      'Unavailable'}
                                  </dd>
                                </div>
                                <div>
                                  <dt>Health Notes</dt>
                                  <dd>{ev.healthReasons.join(' ')}</dd>
                                </div>
                                {ev.waterQuality?.labAttribution !== undefined && (
                                  <div>
                                    <dt>Sampling Point &amp; Lab</dt>
                                    <dd>
                                      {ev.waterQuality.samplingPointLabel || 'Unconfirmed'} —{' '}
                                      {ev.waterQuality.labAttribution || 'Not attributed'}
                                    </dd>
                                  </div>
                                )}
                              </dl>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 2: Comparison Views & Version Diffs */}
      {activeTab === 'compare' && (
        <section
          id="mlr-panel-compare"
          role="tabpanel"
          aria-labelledby="mlr-tab-compare"
        >
          <h2>Neutral Side-by-Side Lake Comparison</h2>
          <p className="mlr-lead">
            Compares published contract status, latest water quality sample date/source, access
            effective period, and review health side-by-side without ranking or certifying
            ecological recovery.
          </p>

          <div className="mlr-filters">
            <div className="mlr-field">
              <label htmlFor="mlr-compare-left">Left Lake</label>
              <select
                id="mlr-compare-left"
                value={compareLeftId}
                onChange={(e) => setCompareLeftId(e.target.value)}
              >
                {snapshot.programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-compare-right">Right Lake</label>
              <select
                id="mlr-compare-right"
                value={compareRightId}
                onChange={(e) => setCompareRightId(e.target.value)}
              >
                {snapshot.programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mlr-compare-grid">
            {[comparison.left, comparison.right].filter(Boolean).map((col, idx) => (
              <article key={`${col.programmeId}-${idx}`} className="mlr-card">
                <h3>{col.name}</h3>
                <HealthBadge state={col.overallHealth} />
                <dl className="mlr-meta-list">
                  <div>
                    <dt>Jurisdiction</dt>
                    <dd>{col.jurisdictionLabel}</dd>
                  </div>
                  <div>
                    <dt>Lead Authority</dt>
                    <dd>{col.authorityName}</dd>
                  </div>
                  <div>
                    <dt>Access Status</dt>
                    <dd>{col.accessSummary}</dd>
                  </div>
                  <div>
                    <dt>Access Effective Period</dt>
                    <dd>{col.accessEffectivePeriod}</dd>
                  </div>
                  <div>
                    <dt>Latest Contract Milestone</dt>
                    <dd>{col.latestMilestone}</dd>
                  </div>
                  <div>
                    <dt>Latest Water Sample Date</dt>
                    <dd>{col.latestSampleDate}</dd>
                  </div>
                  <div>
                    <dt>Sample Lab / Source</dt>
                    <dd>
                      {col.latestSampleLab} ·{' '}
                      <SafeOfficialLink url={col.latestSampleSource} label="Official report" />
                    </dd>
                  </div>
                  <div>
                    <dt>Last Review Date</dt>
                    <dd>{col.lastReviewDate}</dd>
                  </div>
                  <div>
                    <dt>Derived Summary Note</dt>
                    <dd>{col.derivedNote}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <h2>Document Version Lineage &amp; Field Diffs</h2>
          {snapshot.versionedSeries.length === 0 ? (
            <p>No versioned document chains available.</p>
          ) : (
            snapshot.versionedSeries.map((series) => (
              <article key={series.logicalSeriesId} className="mlr-card">
                <h3>
                  {series.title} ({series.logicalSeriesId})
                </h3>
                <p>
                  Lake: {series.lakeName} · Authority: {series.authorityName} · Active Version: v
                  {series.activeVersion}
                </p>
                {series.diffs.map((diff) => (
                  <div key={`${diff.fromVersion}-${diff.toVersion}`}>
                    <h4>
                      v{diff.fromVersion} → v{diff.toVersion} ({diff.changeCount} field change
                      {diff.changeCount === 1 ? '' : 's'})
                    </h4>
                    <div className="mlr-table-wrap">
                      <table className="mlr-table">
                        <caption>
                          Changes from v{diff.fromVersion} to v{diff.toVersion}
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Field</th>
                            <th scope="col">Previous (v{diff.fromVersion})</th>
                            <th scope="col">Updated (v{diff.toVersion})</th>
                          </tr>
                        </thead>
                        <tbody>
                          {diff.changes.map((c) => (
                            <tr key={c.field}>
                              <td>{c.field}</td>
                              <td>{c.before === null ? '—' : String(c.before)}</td>
                              <td>{c.after === null ? '—' : String(c.after)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 3: Ingestion & Source Health */}
      {activeTab === 'ingestion' && (
        <section
          id="mlr-panel-ingestion"
          role="tabpanel"
          aria-labelledby="mlr-tab-ingestion"
        >
          <h2>Source Ingestion, Deduplication &amp; Health Monitor</h2>
          <p className="mlr-lead">
            Validates schema, calendar dates, official HTTPS URLs, jurisdiction boundaries,
            water quality sample dates, access notice effective periods, and PII/out-of-scope
            guards before deduplicating by SHA-256 hash or archiving superseded versions.
          </p>

          <div className="mlr-card">
            <p>
              <strong>Active Role Preview:</strong> {ROLE_LABELS[activeRole]} (Client-side preview;
              production ingestion must verify identity server-side.)
            </p>
            <button
              type="button"
              className="mlr-btn mlr-btn--primary"
              disabled={!canRunIngestion}
              onClick={handleRunSampleIngestion}
            >
              Run Sample Lake Source Ingestion Batch
            </button>
            {!canRunIngestion && (
              <p>
                Permission boundary enforced: switch Role Preview to <strong>Timeline Registry Editor</strong>{' '}
                or <strong>Repository Maintainer</strong> to execute ingestion batches.
              </p>
            )}
            {ingestionError && (
              <div className="mlr-banner mlr-banner--conflict" role="alert">
                {ingestionError}
              </div>
            )}
            {lastIngestionReport && (
              <div className="mlr-banner mlr-banner--ok" role="status">
                <strong>Batch Summary:</strong> Accepted {lastIngestionReport.accepted} · Superseded{' '}
                {lastIngestionReport.superseded} · Duplicates Skipped{' '}
                {lastIngestionReport.duplicatesSkipped} · Rejected {lastIngestionReport.rejected}
                <ul>
                  {lastIngestionReport.details.map((d) => (
                    <li key={`${d.id}-${d.code}`}>
                      <strong>{d.id}</strong> [{d.outcome} / {d.code}]: {d.reasons.join(' ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mlr-table-wrap">
            <table className="mlr-table">
              <caption>
                Source-Health Audit ({snapshot.healthReport.totalChecked} official records checked
                against {snapshot.healthReport.referenceDate})
              </caption>
              <thead>
                <tr>
                  <th scope="col">Record</th>
                  <th scope="col">Entity Type</th>
                  <th scope="col">Health State</th>
                  <th scope="col">Review Age</th>
                  <th scope="col">Last Review</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.healthReport.results.map((r) => (
                  <tr key={r.recordId}>
                    <td>
                      <strong>{r.title}</strong>
                      <div>{r.recordId}</div>
                    </td>
                    <td>{r.documentType || r.entityType}</td>
                    <td>
                      <HealthBadge state={r.state} />
                    </td>
                    <td>
                      {r.daysSinceReview === null ? 'Unknown' : `${r.daysSinceReview}d`}
                    </td>
                    <td>{r.reviewDate || 'Missing'}</td>
                    <td>{r.reasons.join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* TAB 4: Observations & Editorial Review */}
      {activeTab === 'review' && (
        <section
          id="mlr-panel-review"
          role="tabpanel"
          aria-labelledby="mlr-tab-review"
        >
          <h2>User-Submitted Observations (Strictly Separate from Official Records)</h2>
          <p className="mlr-lead">
            Civic observations are stored locally in browser overlay storage with automatic
            personal-data redaction. They never overwrite or alter authority-published records.
            Items flagging personal identifiers are placed on sensitive hold; court or boundary
            disputes trigger legal-ambiguity review.
          </p>

          <form className="mlr-card" onSubmit={handleObservationSubmit}>
            <div className="mlr-filters">
              <div className="mlr-field">
                <label htmlFor="mlr-obs-lake">Lake / Programme</label>
                <select
                  id="mlr-obs-lake"
                  value={obsProgrammeId}
                  onChange={(e) => setObsProgrammeId(e.target.value)}
                >
                  {snapshot.programmes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mlr-field">
                <label htmlFor="mlr-obs-type">Observation Category</label>
                <select
                  id="mlr-obs-type"
                  value={obsType}
                  onChange={(e) => setObsType(e.target.value)}
                >
                  <option value="access_signage_mismatch">Access Gate / Signage Mismatch</option>
                  <option value="broken_source_link">Broken Official Source Link</option>
                  <option value="new_notice_tip">Newly Posted Official Notice Tip</option>
                  <option value="maintenance_observation">General Public Facility Observation</option>
                </select>
              </div>
              <div className="mlr-field">
                <label htmlFor="mlr-obs-date">Observed Date</label>
                <input
                  id="mlr-obs-date"
                  type="date"
                  value={obsDate}
                  onChange={(e) => setObsDate(e.target.value)}
                />
              </div>
              <div className="mlr-field">
                <label htmlFor="mlr-obs-url">Official Notice URL (optional)</label>
                <input
                  id="mlr-obs-url"
                  type="url"
                  placeholder="https://example.gov.in/notice"
                  value={obsReferenceUrl}
                  onChange={(e) => setObsReferenceUrl(e.target.value)}
                />
              </div>
            </div>
            <div className="mlr-field">
              <label htmlFor="mlr-obs-summary">
                De-identified Observation Summary (do NOT enter personal names, phone numbers, or private addresses)
              </label>
              <textarea
                id="mlr-obs-summary"
                rows={3}
                value={obsSummary}
                onChange={(e) => setObsSummary(e.target.value)}
                placeholder="Describe public signage, notice mismatch, or broken document link..."
              />
            </div>
            <div className="mlr-toolbar" style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="mlr-btn mlr-btn--primary">
                Save Separate User Observation
              </button>
            </div>
            {obsFeedback && (
              <div className="mlr-banner mlr-banner--ok" role="status">
                {obsFeedback}
              </div>
            )}
          </form>

          {overlay.userObservations.length > 0 && (
            <div className="mlr-card">
              <h3>Saved User-Submitted Observations ({overlay.userObservations.length})</h3>
              <ul>
                {overlay.userObservations.map((obs) => (
                  <li key={obs.id}>
                    <LayerBadge layer={DATA_LAYERS.USER_OBSERVATION} />{' '}
                    <strong>[{obs.reviewStatus}]</strong> {obs.summary}
                    {obs.sensitiveRedacted && ' (Auto-redacted sensitive data)'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2>Human Editorial Review Queue ({snapshot.reviewQueue.length})</h2>
          {reviewError && (
            <div className="mlr-banner mlr-banner--conflict" role="alert">
              {reviewError}
            </div>
          )}
          <div className="mlr-table-wrap">
            <table className="mlr-table">
              <caption>
                Editorial Review Queue for Conflicts, Legal Ambiguity, Sensitive Holds &amp; Stale Sources
              </caption>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Layer</th>
                  <th scope="col">Category</th>
                  <th scope="col">Status</th>
                  <th scope="col">Summary</th>
                  <th scope="col">Human Review Action</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.reviewQueue.map((item) => {
                  const nextStates = (ALLOWED_REVIEW_TRANSITIONS[item.reviewStatus] || []).filter(
                    (st) => canTransitionReview(item.reviewStatus, st),
                  );
                  return (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.title}</strong>
                        <div>{item.recordId}</div>
                      </td>
                      <td>
                        <LayerBadge layer={item.sourceLayer} />
                      </td>
                      <td>{REVIEW_CATEGORY_LABELS[item.reviewCategory] || item.reviewCategory}</td>
                      <td>{item.reviewStatus}</td>
                      <td>{item.summary}</td>
                      <td>
                        {nextStates.length === 0 ? (
                          <span>Closed</span>
                        ) : (
                          <div className="mlr-toolbar">
                            {nextStates.slice(0, 2).map((nextSt) => (
                              <button
                                key={nextSt}
                                type="button"
                                className="mlr-btn"
                                disabled={!canTriageReview}
                                onClick={() => handleReviewTransition(item, nextSt)}
                              >
                                Transition → {nextSt}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h3>Editorial Audit Trail ({overlay.auditTrail.length})</h3>
          {overlay.auditTrail.length === 0 ? (
            <p>No editorial review transitions recorded in this session yet.</p>
          ) : (
            <ul>
              {overlay.auditTrail.map((entry) => (
                <li key={entry.auditId}>
                  {entry.timestamp} — <strong>{entry.reviewItemId}</strong> ({entry.fromStatus} →{' '}
                  {entry.toStatus}) by {entry.actorRole}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* TAB 5: Evidence Bundles & Governance */}
      {activeTab === 'exports' && (
        <section
          id="mlr-panel-exports"
          role="tabpanel"
          aria-labelledby="mlr-tab-exports"
        >
          <h2>Exportable Evidence Bundles</h2>
          <p className="mlr-lead">
            Exports include source URLs, retrieval timestamps, human review dates, effective
            periods, sample dates, SHA-256 checksums (or unavailable reasons), and the mandatory
            non-certification disclaimer. Personal fields are stripped and user observations remain
            excluded by default.
          </p>

          <div className="mlr-card">
            <label>
              <input
                type="checkbox"
                checked={includeObservationsInExport && canExportObservations}
                disabled={!canExportObservations}
                onChange={(e) => setIncludeObservationsInExport(e.target.checked)}
              />{' '}
              Include segregated <code>separateUserObservations</code> (Editor / Maintainer only)
            </label>
            <div className="mlr-toolbar" style={{ marginTop: '0.85rem' }}>
              <button
                type="button"
                className="mlr-btn mlr-btn--primary"
                onClick={handleExportJson}
              >
                Export Safe JSON Evidence Bundle
              </button>
              <button type="button" className="mlr-btn" onClick={handleExportCsv}>
                Export Safe CSV Evidence Bundle
              </button>
              <button type="button" className="mlr-btn" onClick={handleResetLocalOverlay}>
                Clear Local Observations &amp; Preferences
              </button>
            </div>
            {exportPreview && (
              <>
                <h3>{exportPreviewKind} Preview</h3>
                <pre className="mlr-pre">{exportPreview}</pre>
              </>
            )}
          </div>

          <h2>Privacy-by-Design, Retention &amp; Editorial Update Policy</h2>
          <div className="mlr-table-wrap">
            <table className="mlr-table">
              <caption>Data Retention, Separation &amp; Export Rules</caption>
              <thead>
                <tr>
                  <th scope="col">Data Class</th>
                  <th scope="col">Layer</th>
                  <th scope="col">Retention Rule</th>
                  <th scope="col">Export Policy</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION_POLICY.map((row) => (
                  <tr key={row.dataClass}>
                    <td>
                      <strong>{row.dataClass}</strong>
                    </td>
                    <td>{row.layer}</td>
                    <td>{row.retention}</td>
                    <td>{row.exportDefault}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
