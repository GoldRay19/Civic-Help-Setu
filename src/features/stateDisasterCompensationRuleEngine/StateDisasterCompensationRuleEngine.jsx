import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYER_META,
  DISASTER_EVENT_LABELS,
  DISASTER_EVENT_TYPES,
  HEALTH_STATE_LABELS,
  LOSS_CATEGORY_LABELS,
  OPERATIONAL_STATUS_LABELS,
  OUT_OF_SCOPE_NOTICE,
  REVIEW_STATUSES,
  REVIEW_STATUS_LABELS,
  REVIEW_TRIGGER_LABELS,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  PERMISSIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  hasPermission,
  redactSensitiveText,
} from './privacy.js';
import { createInitialDataset, createSampleIngestionBatch } from './dataset.js';
import {
  buildIndex,
  detectActiveConflicts,
  evaluateRuleHealth,
  runIngestionBatch,
} from './ingestion.js';
import {
  buildCsvEvidenceBundle,
  buildJsonEvidenceBundle,
  buildRuleTimeline,
  compareJurisdictionAppealRoutes,
  compareRuleVersions,
  matchRulesForJurisdiction,
  submitUserObservation,
  transitionEditorialReview,
} from './ruleEngine.js';
import { clearOverlay, loadOverlay, saveOverlay } from './storage.js';
import './engine.css';

const TABS = [
  { id: 'rules', label: '1. Rules & Timeline' },
  { id: 'compare', label: '2. Compare Versions & Appeals' },
  { id: 'ingestion', label: '3. Ingestion & Source Health' },
  { id: 'editorial', label: '4. Editorial Review & Observations' },
  { id: 'export', label: '5. Evidence Bundle Export' },
];

function triggerDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof Blob === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function formatValue(val) {
  if (Array.isArray(val)) return val.join(' | ');
  if (val && typeof val === 'object') return JSON.stringify(val);
  return String(val ?? '');
}

function mergeOverlay(base, overlay) {
  if (!overlay) return base;
  const mergedObs = [
    ...(overlay.userObservations || []),
    ...(base.userObservations || []),
  ];
  const mergedQueue = [
    ...(overlay.reviewQueueOverlay || []),
    ...(base.reviewQueue || []).filter(
      (item) => !(overlay.reviewQueueOverlay || []).some((ov) => ov.id === item.id),
    ),
  ];
  const mergedAudit = [
    ...(overlay.auditTrailOverlay || []),
    ...(base.auditTrail || []),
  ];
  return {
    ...base,
    userObservations: mergedObs,
    reviewQueue: mergedQueue,
    auditTrail: mergedAudit,
  };
}

export default function StateDisasterCompensationRuleEngine({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
}) {
  const [overlayState, setOverlayState] = useState(() => loadOverlay());
  const [dataset, setDataset] = useState(() => {
    const base = initialDataset || createInitialDataset();
    return initialDataset ? base : mergeOverlay(base, loadOverlay());
  });
  const [role, setRole] = useState(defaultRole);
  const [activeTab, setActiveTab] = useState('rules');
  const [lowBandwidth, setLowBandwidth] = useState(() => Boolean(overlayState.lowBandwidthMode));
  const [announcement, setAnnouncement] = useState('');

  // Filters for Rules & Timeline tab
  const [jurisdictionFilter, setJurisdictionFilter] = useState('all');
  const [eventFilter, setEventFilter] = useState('all');
  const [lossFilter, setLossFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [asOfDate, setAsOfDate] = useState('');
  const [searchText, setSearchText] = useState('');
  const [selectedRuleId, setSelectedRuleId] = useState('');

  // Compare tab controls
  const [compareMode, setCompareMode] = useState('versions');
  const [compareSeriesId, setCompareSeriesId] = useState('series-rule-mha-housing');
  const [leftVersionId, setLeftVersionId] = useState('rule-mha-housing-v1-0');
  const [rightVersionId, setRightVersionId] = useState('rule-mha-housing-v2-1');
  const [leftJurisdictionId, setLeftJurisdictionId] = useState('jur-in-od');
  const [rightJurisdictionId, setRightJurisdictionId] = useState('jur-in-up');
  const [compareEventType, setCompareEventType] = useState('flood');

  // Ingestion tab state
  const [lastBatchReport, setLastBatchReport] = useState(null);
  const [ingestionError, setIngestionError] = useState('');

  // User observation form state (privacy-by-design: minimal non-personal fields only!)
  const [obsJurisdictionId, setObsJurisdictionId] = useState('jur-in-od-puri');
  const [obsEventType, setObsEventType] = useState(DISASTER_EVENT_TYPES.FLOOD);
  const [obsKind, setObsKind] = useState('form_link_mismatch');
  const [obsRef, setObsRef] = useState('');
  const [obsUrl, setObsUrl] = useState('');
  const [obsSummary, setObsSummary] = useState('');
  const [obsFeedback, setObsFeedback] = useState('');
  const [editorialNote, setEditorialNote] = useState('');
  const [editorialFeedback, setEditorialFeedback] = useState('');

  // Export tab state
  const [includeObsInExport, setIncludeObsInExport] = useState(false);
  const [exportMessage, setExportMessage] = useState('');

  const referenceDate = dataset.referenceDate || CATALOG_REFERENCE_DATE;
  const index = useMemo(() => buildIndex(dataset), [dataset]);
  const conflictsMap = useMemo(() => detectActiveConflicts(dataset), [dataset]);

  const allRuleHealth = useMemo(() => {
    const counts = {
      total: (dataset.ruleVersions || []).length,
      healthy: 0,
      review_due_soon: 0,
      stale: 0,
      conflicting: 0,
      unavailable: 0,
      missing_provenance: 0,
    };
    const byId = new Map();
    for (const r of dataset.ruleVersions || []) {
      const h = evaluateRuleHealth(r, dataset, { referenceDate, conflictsMap });
      byId.set(r.id, h);
      counts[h.healthState] = (counts[h.healthState] || 0) + 1;
    }
    return { counts, byId };
  }, [dataset, referenceDate, conflictsMap]);

  const matchedRules = useMemo(
    () =>
      matchRulesForJurisdiction(dataset, {
        jurisdictionId: jurisdictionFilter,
        eventType: eventFilter,
        lossCategory: lossFilter,
        healthState: healthFilter,
        asOfDate,
        searchText,
        referenceDate,
      }),
    [dataset, jurisdictionFilter, eventFilter, lossFilter, healthFilter, asOfDate, searchText, referenceDate],
  );

  const timelineEntries = useMemo(
    () =>
      buildRuleTimeline(dataset, {
        jurisdictionId: jurisdictionFilter,
        eventType: eventFilter,
        lossCategory: lossFilter,
        healthState: healthFilter,
        asOfDate,
        searchText,
        referenceDate,
      }),
    [dataset, jurisdictionFilter, eventFilter, lossFilter, healthFilter, asOfDate, searchText, referenceDate],
  );

  const selectedMatch = useMemo(
    () => matchedRules.find((m) => m.rule.id === selectedRuleId || m.latestRule.id === selectedRuleId) || null,
    [matchedRules, selectedRuleId],
  );

  // Version series options for comparison view
  const versionedSeries = useMemo(
    () => (dataset.ruleVersions || []).filter((r) => (r.archivedHistory || []).length > 0),
    [dataset],
  );
  const selectedSeriesLatest = useMemo(
    () =>
      versionedSeries.find((r) => r.logicalSeriesId === compareSeriesId) ||
      versionedSeries[0] ||
      null,
    [versionedSeries, compareSeriesId],
  );
  const availableSeriesVersions = useMemo(() => {
    if (!selectedSeriesLatest) return [];
    return [...(selectedSeriesLatest.archivedHistory || []), selectedSeriesLatest];
  }, [selectedSeriesLatest]);

  const versionComparison = useMemo(() => {
    const left =
      availableSeriesVersions.find((v) => v.id === leftVersionId) ||
      availableSeriesVersions[0] ||
      null;
    const right =
      availableSeriesVersions.find((v) => v.id === rightVersionId) ||
      availableSeriesVersions[availableSeriesVersions.length - 1] ||
      null;
    return compareRuleVersions(left, right, dataset);
  }, [availableSeriesVersions, leftVersionId, rightVersionId, dataset]);

  const jurisdictionComparison = useMemo(
    () =>
      compareJurisdictionAppealRoutes(dataset, leftJurisdictionId, rightJurisdictionId, {
        eventType: compareEventType,
        referenceDate,
      }),
    [dataset, leftJurisdictionId, rightJurisdictionId, compareEventType, referenceDate],
  );

  const liveRedactionPreview = useMemo(() => redactSensitiveText(obsSummary, { max: 1200 }), [obsSummary]);

  const canRunIngestion = hasPermission(role, PERMISSIONS.RUN_INGESTION);
  const canTriage = hasPermission(role, PERMISSIONS.TRIAGE_REVIEW_ITEM);
  const canViewAudit = hasPermission(role, PERMISSIONS.VIEW_AUDIT_TRAIL);

  function handleSeriesChange(nextSeriesId) {
    setCompareSeriesId(nextSeriesId);
    const series = versionedSeries.find((r) => r.logicalSeriesId === nextSeriesId);
    if (series) {
      const versions = [...(series.archivedHistory || []), series];
      setLeftVersionId(versions[0]?.id || '');
      setRightVersionId(versions[versions.length - 1]?.id || '');
    }
  }

  function handleToggleLowBandwidth() {
    const nextVal = !lowBandwidth;
    setLowBandwidth(nextVal);
    const updatedOverlay = { ...overlayState, lowBandwidthMode: nextVal };
    setOverlayState(updatedOverlay);
    saveOverlay(updatedOverlay);
    setAnnouncement(`Low-bandwidth mode turned ${nextVal ? 'ON' : 'OFF'}.`);
  }

  function handleTabKeyDown(event, idx) {
    if (event.key === 'ArrowRight') {
      const next = TABS[(idx + 1) % TABS.length];
      setActiveTab(next.id);
    } else if (event.key === 'ArrowLeft') {
      const prev = TABS[(idx - 1 + TABS.length) % TABS.length];
      setActiveTab(prev.id);
    }
  }

  function handleRunIngestion() {
    setIngestionError('');
    try {
      const batch = createSampleIngestionBatch(dataset);
      const report = runIngestionBatch(dataset, batch, { role, referenceDate });
      setDataset(report.dataset);
      setLastBatchReport(report);
      setAnnouncement(
        `Ingestion batch finished: ${report.counts.accepted} accepted, ${report.counts.superseded} superseded, ${report.counts.duplicatesSkipped} duplicates skipped, ${report.counts.rejected} rejected.`,
      );
    } catch (err) {
      setIngestionError(err.message);
    }
  }

  function handleObservationSubmit(event) {
    event.preventDefault();
    setObsFeedback('');
    try {
      const result = submitUserObservation(dataset, {
        jurisdictionId: obsJurisdictionId,
        eventType: obsEventType,
        observationKind: obsKind,
        referenceNumber: obsRef,
        sourceUrl: obsUrl,
        summary: obsSummary,
      });
      setDataset(result.nextDataset);
      const nextOverlay = {
        ...overlayState,
        userObservations: [result.observation, ...(overlayState.userObservations || [])],
        reviewQueueOverlay: [result.reviewItem, ...(overlayState.reviewQueueOverlay || [])],
        auditTrailOverlay: [result.auditEntry, ...(overlayState.auditTrailOverlay || [])],
      };
      setOverlayState(nextOverlay);
      saveOverlay(nextOverlay);
      setObsRef('');
      setObsUrl('');
      setObsSummary('');
      const msg = result.observation.hadSensitiveContent
        ? `Observation saved locally with sensitive data auto-redacted (${result.observation.detectedSensitiveTypes.join(', ')}) and placed in Held (Sensitive Redacted) review status.`
        : 'De-identified observation saved separately in your local browser overlay and queued for editorial review.';
      setObsFeedback(result.urlWarning ? `${msg} ${result.urlWarning}` : msg);
      setAnnouncement(msg);
    } catch (err) {
      setObsFeedback(err.message);
    }
  }

  function handleEditorialTransition(itemId, toStatus) {
    setEditorialFeedback('');
    try {
      const res = transitionEditorialReview(dataset, {
        reviewItemId: itemId,
        toStatus,
        role,
        note: editorialNote || `Moved to ${REVIEW_STATUS_LABELS[toStatus] || toStatus}.`,
      });
      setDataset(res.nextDataset);
      const nextOverlay = {
        ...overlayState,
        reviewQueueOverlay: [
          res.updatedItem,
          ...(overlayState.reviewQueueOverlay || []).filter((r) => r.id !== itemId),
        ],
        auditTrailOverlay: [res.auditEntry, ...(overlayState.auditTrailOverlay || [])],
      };
      setOverlayState(nextOverlay);
      saveOverlay(nextOverlay);
      setEditorialNote('');
      const msg = `Updated review item ${itemId} to ${REVIEW_STATUS_LABELS[toStatus]}.`;
      setEditorialFeedback(msg);
      setAnnouncement(msg);
    } catch (err) {
      setEditorialFeedback(err.message);
    }
  }

  function handleClearLocalOverlay() {
    clearOverlay();
    const empty = {
      version: 1,
      lowBandwidthMode: false,
      userObservations: [],
      reviewQueueOverlay: [],
      auditTrailOverlay: [],
      updatedAt: null,
    };
    setOverlayState(empty);
    setLowBandwidth(false);
    setDataset(initialDataset || createInitialDataset());
    setAnnouncement('Local browser overlay cleared.');
  }

  function handleExportJson() {
    const bundle = buildJsonEvidenceBundle(dataset, {
      filters: {
        jurisdictionId: jurisdictionFilter,
        eventType: eventFilter,
        lossCategory: lossFilter,
        healthState: healthFilter,
        asOfDate,
        searchText,
      },
      includeObservations: includeObsInExport,
      referenceDate,
    });
    triggerDownload(
      JSON.stringify(bundle, null, 2),
      'disaster-compensation-evidence-bundle.json',
      'application/json',
    );
    setExportMessage(
      `Exported JSON evidence bundle with ${bundle.officialRecords.length} authority-published rule record(s)` +
        (includeObsInExport ? ` and ${bundle.userObservations.length} separate unverified observation(s).` : '.'),
    );
  }

  function handleExportCsv() {
    const csv = buildCsvEvidenceBundle(dataset, {
      filters: {
        jurisdictionId: jurisdictionFilter,
        eventType: eventFilter,
        lossCategory: lossFilter,
        healthState: healthFilter,
        asOfDate,
        searchText,
      },
      includeObservations: includeObsInExport,
      referenceDate,
    });
    triggerDownload(csv, 'disaster-compensation-evidence-bundle.csv', 'text/csv;charset=utf-8');
    setExportMessage('Exported formula-safe CSV evidence bundle with provenance and disclaimer columns.');
  }

  const exportPreview = useMemo(
    () =>
      buildJsonEvidenceBundle(dataset, {
        filters: {
          jurisdictionId: jurisdictionFilter,
          eventType: eventFilter,
          lossCategory: lossFilter,
          healthState: healthFilter,
          asOfDate,
          searchText,
        },
        includeObservations: includeObsInExport,
        referenceDate,
      }),
    [dataset, jurisdictionFilter, eventFilter, lossFilter, healthFilter, asOfDate, searchText, includeObsInExport, referenceDate],
  );

  return (
    <div className={`sdcre-root${lowBandwidth ? ' sdcre-low-bandwidth' : ''}`}>
      <div className="sdcre-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <Link className="sdcre-back" to="/learn">
        ← Back to Learn Tools
      </Link>

      <header className="sdcre-header">
        <div className="sdcre-header-row">
          <div>
            <p className="sdcre-kicker">
              Issue #5625 · Schema v{SCHEMA_VERSION} · Reference Date {referenceDate}
            </p>
            <h1>State Disaster Compensation Rule Version &amp; Appeal Route Comparison Engine</h1>
            <p className="sdcre-lead">
              Compare official disaster compensation orders, historical amendments, covered loss
              categories, evidence checklists, effective periods, and appeal pathways across
              jurisdictions — with traceable provenance and explicit conflict, stale, and
              unavailable states.
            </p>
          </div>
          <div className="sdcre-toolbar">
            <label className="sdcre-sr-only" htmlFor="sdcre-role-select">
              Preview access role
            </label>
            <select
              id="sdcre-role-select"
              className="sdcre-btn"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              aria-label="Preview access role"
            >
              {Object.values(ROLES).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={`sdcre-btn${lowBandwidth ? ' sdcre-btn--pressed' : ''}`}
              aria-pressed={lowBandwidth}
              onClick={handleToggleLowBandwidth}
            >
              Low-Bandwidth Mode: {lowBandwidth ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </header>

      <section className="sdcre-banner" aria-label="Out-of-scope disclaimer">
        <strong>Not an entitlement decision or application portal.</strong>
        <p>{OUT_OF_SCOPE_NOTICE}</p>
      </section>

      {allRuleHealth.counts.conflicting > 0 && (
        <section className="sdcre-banner sdcre-banner--conflict" aria-label="Conflicting official orders alert">
          <strong>Conflicting Official Orders Visible ({allRuleHealth.counts.conflicting} records)</strong>
          <p>
            Multiple active official orders disagree on evidence windows for the same jurisdiction
            and loss category (for example, Puri District 7-day note vs. 15-day state addendum).
            Both are preserved side-by-side without guessing precedence.
          </p>
        </section>
      )}

      {allRuleHealth.counts.stale > 0 && (
        <section className="sdcre-banner sdcre-banner--stale" aria-label="Stale verification alert">
          <strong>Stale Data Visible ({allRuleHealth.counts.stale} rule series &gt;90 days old)</strong>
          <p>
            Records past the 90-day review window remain visibly flagged. Re-verify active orders
            and forms directly on the official state disaster portal.
          </p>
        </section>
      )}

      {(allRuleHealth.counts.unavailable > 0 || allRuleHealth.counts.missing_provenance > 0) && (
        <section
          className="sdcre-banner sdcre-banner--unavailable"
          aria-label="Unavailable or missing provenance alert"
        >
          <strong>
            Unavailable ({allRuleHealth.counts.unavailable}) or Missing Provenance (
            {allRuleHealth.counts.missing_provenance})
          </strong>
          <p>
            Unreachable upstream documents withhold checksums with an explicit reason instead of
            fabricating hashes, and incomplete entries are surfaced openly for editorial review.
          </p>
        </section>
      )}

      {lowBandwidth && (
        <div className="sdcre-banner sdcre-banner--ok">
          <strong>Low-Bandwidth Rule Brief Active</strong>
          <p>
            Simplified layout showing text-first tables and official portal references for slower
            connections.
          </p>
        </div>
      )}

      <div className="sdcre-summary-grid" aria-label="Source health summary">
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Tracked Rule Series</span>
          <span className="sdcre-stat-value">{allRuleHealth.counts.total}</span>
        </div>
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Verified &amp; Current</span>
          <span className="sdcre-stat-value">{allRuleHealth.counts.healthy}</span>
        </div>
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Review Due Soon</span>
          <span className="sdcre-stat-value">{allRuleHealth.counts.review_due_soon}</span>
        </div>
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Stale (&gt;90d)</span>
          <span className="sdcre-stat-value">{allRuleHealth.counts.stale}</span>
        </div>
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Conflicting</span>
          <span className="sdcre-stat-value">{allRuleHealth.counts.conflicting}</span>
        </div>
        <div className="sdcre-stat">
          <span className="sdcre-stat-label">Unavailable / Missing</span>
          <span className="sdcre-stat-value">
            {allRuleHealth.counts.unavailable + allRuleHealth.counts.missing_provenance}
          </span>
        </div>
      </div>

      <div className="sdcre-tablist" role="tablist" aria-label="Disaster compensation engine views">
        {TABS.map((tab, idx) => (
          <button
            key={tab.id}
            id={`sdcre-tab-${tab.id}`}
            role="tab"
            type="button"
            className="sdcre-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`sdcre-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={(e) => handleTabKeyDown(e, idx)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SEARCHABLE RULES & TIMELINE */}
      <section
        id="sdcre-panel-rules"
        role="tabpanel"
        aria-labelledby="sdcre-tab-rules"
        hidden={activeTab !== 'rules'}
      >
        <div className="sdcre-card">
          <h2>Filter Rules &amp; Effective-Date Lookup</h2>
          <div className="sdcre-filters">
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-jur">Jurisdiction</label>
              <select
                id="sdcre-filter-jur"
                value={jurisdictionFilter}
                onChange={(e) => setJurisdictionFilter(e.target.value)}
              >
                <option value="all">All jurisdictions</option>
                {(dataset.jurisdictions || []).map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name} ({j.level})
                  </option>
                ))}
              </select>
            </div>
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-event">Disaster Event Type</label>
              <select
                id="sdcre-filter-event"
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
              >
                <option value="all">All event types</option>
                {Object.entries(DISASTER_EVENT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-loss">Covered Loss Category</label>
              <select
                id="sdcre-filter-loss"
                value={lossFilter}
                onChange={(e) => setLossFilter(e.target.value)}
              >
                <option value="all">All loss categories</option>
                {Object.entries(LOSS_CATEGORY_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-health">Record Health State</label>
              <select
                id="sdcre-filter-health"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value)}
              >
                <option value="all">All states</option>
                {Object.entries(HEALTH_STATE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-asof">Effective As-Of Date</label>
              <input
                id="sdcre-filter-asof"
                type="date"
                value={asOfDate}
                onChange={(e) => setAsOfDate(e.target.value)}
              />
            </div>
            <div className="sdcre-field">
              <label htmlFor="sdcre-filter-search">Search text / order ref</label>
              <input
                id="sdcre-filter-search"
                type="search"
                placeholder="e.g. panchnama, 33-7/2021, Odisha"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="sdcre-card">
          <div className="sdcre-table-wrap">
            <table className="sdcre-table">
              <caption>
                Authority-Published Disaster Compensation Rules ({matchedRules.length} matched)
              </caption>
              <thead>
                <tr>
                  <th scope="col">Rule &amp; Version</th>
                  <th scope="col">Jurisdiction &amp; Match</th>
                  <th scope="col">Events &amp; Loss Categories</th>
                  <th scope="col">Source Health &amp; Review Date</th>
                  <th scope="col">Official Citation</th>
                  <th scope="col">Inspect</th>
                </tr>
              </thead>
              <tbody>
                {matchedRules.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No rules match the current filters. Try clearing the date or search query.</td>
                  </tr>
                ) : (
                  matchedRules.map((item) => {
                    const url = safeHttpUrl(item.rule.provenance?.sourceUrl);
                    return (
                      <tr key={`${item.latestRule.id}-${item.rule.id}`}>
                        <th scope="row">
                          <div>{item.rule.title}</div>
                          <div className="sdcre-muted">
                            {item.rule.ruleCode} · v{item.rule.provenance?.documentVersion || 'missing'}
                            {item.resolvedFromArchive ? ' (historical snapshot)' : ''}
                          </div>
                        </th>
                        <td>
                          <div>{item.jurisdiction?.name || item.rule.jurisdictionId}</div>
                          <div className="sdcre-muted">
                            {item.matchScope === 'exact'
                              ? 'Exact match'
                              : item.matchScope.startsWith('parent_')
                                ? 'Inherited parent framework'
                                : item.jurisdiction?.level}
                          </div>
                        </td>
                        <td>
                          <div>
                            {item.rule.eventTypes.map((e) => DISASTER_EVENT_LABELS[e] || e).join(', ')}
                          </div>
                          <div className="sdcre-muted">
                            {item.rule.coveredLossCategories
                              .map((c) => LOSS_CATEGORY_LABELS[c] || c)
                              .join('; ')}
                          </div>
                        </td>
                        <td>
                          <span className={`sdcre-badge sdcre-badge--${item.health.healthState}`}>
                            {HEALTH_STATE_LABELS[item.health.healthState]}
                          </span>
                          <div className="sdcre-muted">
                            Verified: {item.rule.provenance?.lastVerifiedDate || 'missing'}
                          </div>
                          <div className="sdcre-muted">
                            Status: {OPERATIONAL_STATUS_LABELS[item.status?.operationalState] || 'Unverified'}
                          </div>
                        </td>
                        <td>
                          <div>{item.rule.provenance?.referenceNumber || 'No ref recorded'}</div>
                          {url ? (
                            <a className="sdcre-link" href={url} target="_blank" rel="noreferrer">
                              {item.rule.provenance?.sourceName || url}
                            </a>
                          ) : (
                            <span className="sdcre-muted">Source link missing</span>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sdcre-btn sdcre-btn--sm"
                            onClick={() => setSelectedRuleId(item.rule.id)}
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
        </div>

        {selectedMatch && (
          <div className="sdcre-card" aria-label="Rule provenance and appeal route details">
            <div className="sdcre-header-row">
              <h3>{selectedMatch.rule.title} — Provenance &amp; Appeal Route</h3>
              <button
                type="button"
                className="sdcre-btn sdcre-btn--sm"
                onClick={() => setSelectedRuleId('')}
              >
                Close inspector
              </button>
            </div>
            <p>{selectedMatch.rule.normSummary}</p>
            <p className="sdcre-muted">
              <span className="sdcre-badge sdcre-badge--derived">Derived Summary (non-binding)</span>{' '}
              {selectedMatch.derived.summaryText}
            </p>
            <div className="sdcre-compare-grid">
              <div>
                <h4>Provenance &amp; Effective Period</h4>
                <ul>
                  <li>Authority: {selectedMatch.authority?.name}</li>
                  <li>Programme / Facility: {selectedMatch.programme?.name} ({selectedMatch.programme?.kind})</li>
                  <li>Order Reference: {selectedMatch.rule.provenance?.referenceNumber || 'Missing'}</li>
                  <li>Version: v{selectedMatch.rule.provenance?.documentVersion || 'Missing'}</li>
                  <li>
                    Effective Window: {selectedMatch.effectivePeriod?.effectiveFrom || 'unspecified'} to{' '}
                    {selectedMatch.effectivePeriod?.effectiveTo || 'open-ended'}
                  </li>
                  <li>Retrieved At: {selectedMatch.rule.provenance?.retrievedAt || 'Missing'}</li>
                  <li>Last Verified: {selectedMatch.rule.provenance?.lastVerifiedDate || 'Missing'}</li>
                  <li className="sdcre-code">
                    Checksum:{' '}
                    {selectedMatch.rule.provenance?.checksum ||
                      `Withheld — ${selectedMatch.rule.provenance?.checksumUnavailableReason || 'No reason provided'}`}
                  </li>
                </ul>
              </div>
              <div>
                <h4>Evidence Requirements &amp; Forms</h4>
                <ul>
                  {selectedMatch.rule.evidenceRequirements.map((req) => (
                    <li key={req}>{req}</li>
                  ))}
                </ul>
                <p className="sdcre-muted">
                  Form References:{' '}
                  {(selectedMatch.rule.formReferences || []).length > 0
                    ? selectedMatch.rule.formReferences.join(', ')
                    : 'None confirmed'}
                </p>
                {selectedMatch.rule.overlapFlags?.length > 0 && (
                  <div className="sdcre-banner sdcre-banner--stale">
                    <strong>Overlap / Legal Ambiguity Warnings</strong>
                    <ul>
                      {selectedMatch.rule.overlapFlags.map((flag) => (
                        <li key={flag.id}>
                          <strong>{flag.title}:</strong> {flag.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
            {selectedMatch.appealRoute && (
              <div>
                <h4>Review &amp; Appeal Pathway: {selectedMatch.appealRoute.title}</h4>
                <ol>
                  {selectedMatch.appealRoute.tiers.map((tier) => (
                    <li key={tier.tier}>
                      <strong>{tier.deskTitle}</strong> — Window: {tier.filingWindow}. Mode:{' '}
                      {tier.filingMode}. Trigger: {tier.escalationTrigger}.
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </div>
        )}

        <div className="sdcre-card">
          <h2>Searchable Rule Version &amp; Amendment Timeline ({timelineEntries.length} snapshots)</h2>
          <p className="sdcre-muted">
            Current orders and preserved historical snapshots in reverse chronological order.
          </p>
          <ul className="sdcre-timeline-list">
            {timelineEntries.map((entry) => (
              <li
                key={entry.id}
                className={`sdcre-timeline-item${entry.isCurrent ? '' : ' sdcre-timeline-item--archived'}`}
              >
                <div>
                  <strong>{entry.ruleCode}</strong> · v{entry.version} —{' '}
                  {entry.isCurrent ? 'Current Active Entry' : 'Archived Historical Version'}
                </div>
                <div>{entry.title}</div>
                <div className="sdcre-meta-row">
                  <span>Published: {entry.publishedAt || 'Missing'}</span>
                  <span>Effective: {entry.effectiveFrom || 'Unspecified'} to {entry.effectiveTo || 'open'}</span>
                  <span>Ref: {entry.referenceNumber || 'None'}</span>
                  <span>Jurisdiction: {entry.jurisdictionName}</span>
                  <span>Verified: {entry.lastVerifiedDate || 'Missing'}</span>
                </div>
                {entry.diffsFromPrevious.length > 0 && (
                  <p className="sdcre-muted">
                    Changed from prior version:{' '}
                    {entry.diffsFromPrevious.map((d) => d.field).join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* TAB 2: COMPARE VERSIONS & APPEAL ROUTES */}
      <section
        id="sdcre-panel-compare"
        role="tabpanel"
        aria-labelledby="sdcre-tab-compare"
        hidden={activeTab !== 'compare'}
      >
        <div className="sdcre-card">
          <h2>Side-by-Side Comparison Workspace</h2>
          <p className="sdcre-muted">
            <span className="sdcre-badge sdcre-badge--derived">Derived Comparison — Not Legal Advice</span>{' '}
            Highlights differences between historical orders or state appeal routes without deciding
            individual entitlement.
          </p>
          <div className="sdcre-toolbar" role="group" aria-label="Comparison mode">
            <button
              type="button"
              className={`sdcre-btn${compareMode === 'versions' ? ' sdcre-btn--primary' : ''}`}
              aria-pressed={compareMode === 'versions'}
              onClick={() => setCompareMode('versions')}
            >
              Compare Rule Versions
            </button>
            <button
              type="button"
              className={`sdcre-btn${compareMode === 'jurisdictions' ? ' sdcre-btn--primary' : ''}`}
              aria-pressed={compareMode === 'jurisdictions'}
              onClick={() => setCompareMode('jurisdictions')}
            >
              Compare Jurisdiction Appeal Routes
            </button>
          </div>
        </div>

        {compareMode === 'versions' ? (
          <div className="sdcre-card">
            <div className="sdcre-filters">
              <div className="sdcre-field">
                <label htmlFor="sdcre-cmp-series">Versioned Rule Series</label>
                <select
                  id="sdcre-cmp-series"
                  value={compareSeriesId}
                  onChange={(e) => handleSeriesChange(e.target.value)}
                >
                  {versionedSeries.map((s) => (
                    <option key={s.logicalSeriesId} value={s.logicalSeriesId}>
                      {s.ruleCode} — {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-cmp-left">Baseline Version</label>
                <select
                  id="sdcre-cmp-left"
                  value={leftVersionId}
                  onChange={(e) => setLeftVersionId(e.target.value)}
                >
                  {availableSeriesVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.provenance?.documentVersion} ({v.provenance?.referenceNumber})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-cmp-right">Target Version</label>
                <select
                  id="sdcre-cmp-right"
                  value={rightVersionId}
                  onChange={(e) => setRightVersionId(e.target.value)}
                >
                  {availableSeriesVersions.map((v) => (
                    <option key={v.id} value={v.id}>
                      v{v.provenance?.documentVersion} ({v.provenance?.referenceNumber})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {versionComparison.valid && (
              <div className="sdcre-compare-grid" style={{ marginTop: '1rem' }}>
                <div>
                  <h3>
                    v{versionComparison.leftVersion} → v{versionComparison.rightVersion}
                  </h3>
                  <p className="sdcre-muted">
                    Baseline effective: {versionComparison.leftEffective} ({versionComparison.leftRef})
                    <br />
                    Target effective: {versionComparison.rightEffective} ({versionComparison.rightRef})
                  </p>
                  <h4>Loss Categories Delta</h4>
                  <ul>
                    {versionComparison.lossCategories.added.map((c) => (
                      <li key={`add-${c}`} className="sdcre-diff-added">
                        + Added: {LOSS_CATEGORY_LABELS[c] || c}
                      </li>
                    ))}
                    {versionComparison.lossCategories.removed.map((c) => (
                      <li key={`rem-${c}`} className="sdcre-diff-removed">
                        - Removed: {LOSS_CATEGORY_LABELS[c] || c}
                      </li>
                    ))}
                    {versionComparison.lossCategories.retained.map((c) => (
                      <li key={`ret-${c}`}>Retained: {LOSS_CATEGORY_LABELS[c] || c}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4>Evidence &amp; Forms Delta</h4>
                  <ul>
                    {versionComparison.evidenceRequirements.added.map((e) => (
                      <li key={`e-add-${e}`} className="sdcre-diff-added">
                        + Added: {e}
                      </li>
                    ))}
                    {versionComparison.evidenceRequirements.removed.map((e) => (
                      <li key={`e-rem-${e}`} className="sdcre-diff-removed">
                        - Removed: {e}
                      </li>
                    ))}
                    {versionComparison.evidenceRequirements.retained.map((e) => (
                      <li key={`e-ret-${e}`}>Retained: {e}</li>
                    ))}
                  </ul>
                  <p className="sdcre-muted">
                    Forms added: {versionComparison.formReferences.added.join(', ') || 'none'} ·
                    Forms removed: {versionComparison.formReferences.removed.join(', ') || 'none'}
                  </p>
                </div>
                <div>
                  <h4>Field-Level Audit Diff ({versionComparison.fieldDiffs.length} change(s))</h4>
                  <div className="sdcre-table-wrap">
                    <table className="sdcre-table" style={{ minWidth: '520px' }}>
                      <caption>Structured Field Diff</caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          <th scope="col">Before</th>
                          <th scope="col">After</th>
                        </tr>
                      </thead>
                      <tbody>
                        {versionComparison.fieldDiffs.length === 0 ? (
                          <tr>
                            <td colSpan={3}>Identical snapshot selected on both sides.</td>
                          </tr>
                        ) : (
                          versionComparison.fieldDiffs.map((d) => (
                            <tr key={d.field}>
                              <th scope="row">{d.field}</th>
                              <td>{formatValue(d.before)}</td>
                              <td>{formatValue(d.after)}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="sdcre-card">
            <div className="sdcre-filters">
              <div className="sdcre-field">
                <label htmlFor="sdcre-jcmp-left">Jurisdiction A</label>
                <select
                  id="sdcre-jcmp-left"
                  value={leftJurisdictionId}
                  onChange={(e) => setLeftJurisdictionId(e.target.value)}
                >
                  {(dataset.jurisdictions || []).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-jcmp-right">Jurisdiction B</label>
                <select
                  id="sdcre-jcmp-right"
                  value={rightJurisdictionId}
                  onChange={(e) => setRightJurisdictionId(e.target.value)}
                >
                  {(dataset.jurisdictions || []).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-jcmp-event">Event Type</label>
                <select
                  id="sdcre-jcmp-event"
                  value={compareEventType}
                  onChange={(e) => setCompareEventType(e.target.value)}
                >
                  <option value="all">All event types</option>
                  {Object.entries(DISASTER_EVENT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="sdcre-compare-grid" style={{ marginTop: '1rem' }}>
              {[jurisdictionComparison.left, jurisdictionComparison.right].map((side) => (
                <div key={side.jurisdiction?.id || 'side'} className="sdcre-card">
                  <h3>{side.jurisdiction?.name || 'Unknown Jurisdiction'}</h3>
                  <p className="sdcre-muted">
                    Matched rules: {side.matchedRuleCount}
                    {side.usedParentFallback ? ' (using parent state/Union fallback)' : ''}
                  </p>
                  <div className="sdcre-meta-row">
                    {side.healthStates.map((hs) => (
                      <span key={hs} className={`sdcre-badge sdcre-badge--${hs}`}>
                        {HEALTH_STATE_LABELS[hs]}
                      </span>
                    ))}
                  </div>
                  <h4>Review &amp; Appeal Tiers</h4>
                  {side.appealRoutes.map((route) => (
                    <div key={route.id}>
                      <strong>{route.title}</strong>
                      <ol>
                        {route.tiers.map((t) => (
                          <li key={t.tier}>
                            {t.deskTitle} — {t.filingWindow}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))}
                  <h4>Evidence Checklist</h4>
                  <ul>
                    {side.evidenceRequirements.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                  {side.overlapFlags.length > 0 && (
                    <p className="sdcre-muted">
                      Overlap flags: {side.overlapFlags.map((f) => f.title).join('; ')}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* TAB 3: INGESTION & SOURCE HEALTH */}
      <section
        id="sdcre-panel-ingestion"
        role="tabpanel"
        aria-labelledby="sdcre-tab-ingestion"
        hidden={activeTab !== 'ingestion'}
      >
        <div className="sdcre-card">
          <h2>Source Ingestion Pipeline (Validated &amp; Deduplicated)</h2>
          <p className="sdcre-muted">
            Enforces schema v{SCHEMA_VERSION}, official HTTPS `.gov.in` / `.nic.in` domains, real
            calendar dates, foreign-key integrity, jurisdiction boundaries, SHA-256 deduplication,
            immutable version collision guards, and zero personal/out-of-scope fields.
          </p>
          {!canRunIngestion && (
            <div className="sdcre-banner sdcre-banner--stale">
              <strong>Permission boundary enforced.</strong>
              <p>
                Switch role selector to <em>Registry Editor</em> to execute ingestion batches.
                Current role: {ROLE_LABELS[role]}.
              </p>
            </div>
          )}
          <button
            type="button"
            className="sdcre-btn sdcre-btn--primary"
            disabled={!canRunIngestion}
            onClick={handleRunIngestion}
          >
            Run Sample Official Order Ingestion Batch
          </button>
          {ingestionError && <p className="sdcre-diff-removed">{ingestionError}</p>}

          {lastBatchReport && (
            <div style={{ marginTop: '1rem' }}>
              <p>
                <strong>Batch Summary:</strong> Accepted {lastBatchReport.counts.accepted} ·
                Superseded {lastBatchReport.counts.superseded} · Duplicates Skipped{' '}
                {lastBatchReport.counts.duplicatesSkipped} · Rejected{' '}
                {lastBatchReport.counts.rejected}
              </p>
              <div className="sdcre-table-wrap">
                <table className="sdcre-table">
                  <caption>Ingestion Outcome Ledger</caption>
                  <thead>
                    <tr>
                      <th scope="col">Record ID</th>
                      <th scope="col">Outcome</th>
                      <th scope="col">Code</th>
                      <th scope="col">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lastBatchReport.outcomes.map((o) => (
                      <tr key={`${o.id}-${o.code}`}>
                        <th scope="row">{o.id}</th>
                        <td>{o.outcome}</td>
                        <td className="sdcre-code">{o.code}</td>
                        <td>{o.reasons.join(' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="sdcre-card">
          <h2>Explicit Source Health Monitor</h2>
          <div className="sdcre-table-wrap">
            <table className="sdcre-table">
              <caption>Health &amp; Provenance Check per Rule Series</caption>
              <thead>
                <tr>
                  <th scope="col">Rule Code</th>
                  <th scope="col">Health State</th>
                  <th scope="col">Verification Age</th>
                  <th scope="col">Reasons</th>
                </tr>
              </thead>
              <tbody>
                {(dataset.ruleVersions || []).map((rule) => {
                  const h = allRuleHealth.byId.get(rule.id);
                  return (
                    <tr key={rule.id}>
                      <th scope="row">
                        {rule.ruleCode} (v{rule.provenance?.documentVersion || 'missing'})
                      </th>
                      <td>
                        <span className={`sdcre-badge sdcre-badge--${h.healthState}`}>
                          {HEALTH_STATE_LABELS[h.healthState]}
                        </span>
                      </td>
                      <td>{h.ageDays === null ? 'Unknown' : `${h.ageDays} day(s)`}</td>
                      <td>{h.reasons.join(' ')}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* TAB 4: EDITORIAL REVIEW & USER OBSERVATIONS */}
      <section
        id="sdcre-panel-editorial"
        role="tabpanel"
        aria-labelledby="sdcre-tab-editorial"
        hidden={activeTab !== 'editorial'}
      >
        <div className="sdcre-card">
          <h2>Layer Separation Guarantee</h2>
          <div className="sdcre-compare-grid">
            {Object.values(DATA_LAYER_META).map((layer) => (
              <div key={layer.id} className="sdcre-card">
                <span className={`sdcre-badge sdcre-badge--${layer.id}`}>{layer.label}</span>
                <p className="sdcre-muted">{layer.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="sdcre-compare-grid">
          <div className="sdcre-card">
            <h2>Submit De-Identified Observation (Unverified Layer)</h2>
            <p className="sdcre-muted">
              Privacy-by-design: do NOT enter names, Aadhaar, PAN, phone numbers, bank accounts,
              claim IDs, or medical records. Any detected identifiers are redacted automatically and
              held for editorial review.
            </p>
            <form onSubmit={handleObservationSubmit} className="sdcre-field" style={{ gap: '0.65rem' }}>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-jur">Jurisdiction</label>
                <select
                  id="sdcre-obs-jur"
                  value={obsJurisdictionId}
                  onChange={(e) => setObsJurisdictionId(e.target.value)}
                >
                  {(dataset.jurisdictions || []).map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-event">Disaster Event Type</label>
                <select
                  id="sdcre-obs-event"
                  value={obsEventType}
                  onChange={(e) => setObsEventType(e.target.value)}
                >
                  {Object.entries(DISASTER_EVENT_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-kind">Observation Category</label>
                <select
                  id="sdcre-obs-kind"
                  value={obsKind}
                  onChange={(e) => setObsKind(e.target.value)}
                >
                  <option value="form_link_mismatch">Outdated / Broken Form or Portal Link</option>
                  <option value="conflicting_notice">Conflicting Official Notice Seen</option>
                  <option value="legal_ambiguity_note">Legal Overlap / Ambiguity Flag</option>
                  <option value="appeal_desk_update">Appeal Desk Process Change</option>
                </select>
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-ref">Official Order Reference (optional)</label>
                <input
                  id="sdcre-obs-ref"
                  type="text"
                  value={obsRef}
                  onChange={(e) => setObsRef(e.target.value)}
                  placeholder="e.g. PURI-DM-2026-44"
                />
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-url">Official .gov.in / .nic.in URL (optional)</label>
                <input
                  id="sdcre-obs-url"
                  type="url"
                  value={obsUrl}
                  onChange={(e) => setObsUrl(e.target.value)}
                  placeholder="https://revenue.odisha.gov.in/..."
                />
              </div>
              <div className="sdcre-field">
                <label htmlFor="sdcre-obs-summary">Factual Observation Note</label>
                <textarea
                  id="sdcre-obs-summary"
                  value={obsSummary}
                  onChange={(e) => setObsSummary(e.target.value)}
                  placeholder="Describe the circular mismatch, stale link, or ambiguity without personal data."
                />
              </div>
              {liveRedactionPreview.hadSensitiveContent && (
                <div className="sdcre-banner sdcre-banner--conflict">
                  <strong>Sensitive pattern detected — will be redacted on save:</strong>
                  <p>{liveRedactionPreview.detected.map((d) => d.label).join(', ')}</p>
                </div>
              )}
              <button type="submit" className="sdcre-btn sdcre-btn--primary">
                Save Observation Separately
              </button>
              {obsFeedback && <p className="sdcre-muted">{obsFeedback}</p>}
            </form>

            <h3 style={{ marginTop: '1rem' }}>
              Local Unverified Observations ({(dataset.userObservations || []).length})
            </h3>
            <ul>
              {(dataset.userObservations || []).map((obs) => (
                <li key={obs.id}>
                  <span className="sdcre-badge sdcre-badge--user_observation">Unverified</span>{' '}
                  {obs.summary}{' '}
                  <span className="sdcre-muted">
                    ({index.jurisdictions.get(obs.jurisdictionId)?.name || obs.jurisdictionId}
                    {obs.hadSensitiveContent ? ' · Sensitive text redacted' : ''})
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="sdcre-btn sdcre-btn--sm" onClick={handleClearLocalOverlay}>
              Clear Local Overlay Data
            </button>
          </div>

          <div className="sdcre-card">
            <h2>Human Editorial Review Queue ({(dataset.reviewQueue || []).length})</h2>
            <p className="sdcre-muted">
              Conflicts, sensitive redacted notes, legal ambiguities, and stale/unavailable sources
              require human review. Current role: <strong>{ROLE_LABELS[role]}</strong>.
            </p>
            <div className="sdcre-field" style={{ marginBottom: '0.75rem' }}>
              <label htmlFor="sdcre-editorial-note">Editorial Decision Note</label>
              <input
                id="sdcre-editorial-note"
                type="text"
                value={editorialNote}
                onChange={(e) => setEditorialNote(e.target.value)}
                placeholder="Optional PII-free rationale recorded in audit trail"
              />
            </div>
            {editorialFeedback && <p className="sdcre-muted">{editorialFeedback}</p>}
            <ul className="sdcre-timeline-list">
              {(dataset.reviewQueue || []).map((item) => {
                const nextOptions = (ALLOWED_REVIEW_TRANSITIONS[item.status] || []).filter((st) =>
                  st === REVIEW_STATUSES.RESOLVED_APPLIED
                    ? hasPermission(role, PERMISSIONS.RESOLVE_REVIEW_ITEM)
                    : canTriage,
                );
                return (
                  <li key={item.id} className="sdcre-timeline-item">
                    <div>
                      <span className="sdcre-badge sdcre-badge--stale">
                        {REVIEW_TRIGGER_LABELS[item.triggerType] || item.triggerType}
                      </span>{' '}
                      <strong>{REVIEW_STATUS_LABELS[item.status] || item.status}</strong>
                    </div>
                    <p>{item.summary}</p>
                    <div className="sdcre-toolbar">
                      {nextOptions.map((st) => (
                        <button
                          key={st}
                          type="button"
                          className="sdcre-btn sdcre-btn--sm"
                          onClick={() => handleEditorialTransition(item.id, st)}
                        >
                          Mark {REVIEW_STATUS_LABELS[st]}
                        </button>
                      ))}
                      {!canTriage && (
                        <span className="sdcre-muted">
                          Reviewer or Registry Editor role required to triage.
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>

            {canViewAudit && (
              <div style={{ marginTop: '1rem' }}>
                <h3>Editorial Audit Trail ({(dataset.auditTrail || []).length})</h3>
                <ul>
                  {(dataset.auditTrail || []).slice(0, 8).map((entry) => (
                    <li key={entry.id} className="sdcre-muted">
                      {entry.timestamp} · {entry.actorRole} · {entry.action}: {entry.note}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* TAB 5: EVIDENCE BUNDLE EXPORT */}
      <section
        id="sdcre-panel-export"
        role="tabpanel"
        aria-labelledby="sdcre-tab-export"
        hidden={activeTab !== 'export'}
      >
        <div className="sdcre-card">
          <h2>Exportable Evidence Bundle</h2>
          <p className="sdcre-muted">
            Exports preserve official order references, source URLs, document versions, effective
            periods, retrieval &amp; review dates, SHA-256 checksums (or explicit unavailable
            reasons), appeal route tiers, retention policy, and the non-determination disclaimer.
            CSV cells neutralize spreadsheet formula injection.
          </p>
          <div className="sdcre-field" style={{ marginBottom: '0.9rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <input
                type="checkbox"
                checked={includeObsInExport}
                onChange={(e) => setIncludeObsInExport(e.target.checked)}
                style={{ minHeight: '20px', width: '20px' }}
              />
              Include de-identified unverified user observations in a separate array/layer (excluded
              by default)
            </label>
          </div>
          <div className="sdcre-toolbar">
            <button type="button" className="sdcre-btn sdcre-btn--primary" onClick={handleExportJson}>
              Download Evidence Bundle (JSON)
            </button>
            <button type="button" className="sdcre-btn" onClick={handleExportCsv}>
              Download Evidence Bundle (CSV)
            </button>
          </div>
          {exportMessage && <p className="sdcre-muted">{exportMessage}</p>}
          <div className="sdcre-banner" style={{ marginTop: '1rem' }}>
            <strong>Bundle Preview ({exportPreview.officialRecords.length} official rule records)</strong>
            <p>
              Layers included: {exportPreview.metadata.includedLayers.join(', ')} · Retention:{' '}
              {RETENTION_POLICY.personalRecords}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
