import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Download,
  ExternalLink,
  FileDiff,
  History,
  MessageSquarePlus,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { EmptyState } from '../../components/common/AsyncStatePanel.jsx';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CURRENT_SCHEMA_VERSION,
  DATA_LAYERS,
  EDITORIAL_STATUS_LABELS,
  HEALTH_LABELS,
  STAGE_LABELS,
  STATUS_LABELS,
  isApprovedOfficialUrl,
} from './schemas.js';
import {
  EDITORIAL_CATEGORIES,
  EDITORIAL_CATEGORY_LABELS,
  EDITORIAL_TRANSITIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  applyEditorialTransition,
  buildEvidenceBundleJson,
  buildSanitizedObservation,
  canPerform,
} from './privacy.js';
import { ingestBatch } from './ingestion.js';
import {
  REFERENCE_DATE,
  SAMPLE_INGESTION_PRESETS,
  createInitialDataset,
} from './catalog.js';
import {
  buildAuditTimelines,
  buildTimelineCsv,
  compareDocuments,
  computeSummaryMetrics,
  filterTimelines,
  flattenTimelineEvents,
  getFilterFacets,
} from './auditEngine.js';
import { clearAuditState, loadAuditState, saveAuditState } from './storage.js';
import './audit.css';

const TABS = [
  { id: 'timelines', label: 'Notice Timelines', Icon: History },
  { id: 'compare', label: 'Version Compare & Table', Icon: FileDiff },
  { id: 'health', label: 'Source Health & Ingestion', Icon: Database },
  { id: 'editorial', label: 'Editorial Review Queue', Icon: ClipboardCheck },
  { id: 'submit', label: 'Submit Observation', Icon: MessageSquarePlus },
];

const DATA_LAYER_LABELS = {
  [DATA_LAYERS.OFFICIAL]: 'Official Published',
  [DATA_LAYERS.DERIVED]: 'Derived Analysis',
  [DATA_LAYERS.COMMUNITY_SUBMITTED]: 'User-Submitted (Unverified)',
};

function getSafeOfficialHref(url) {
  const safe = safeHttpUrl(url);
  return safe && isApprovedOfficialUrl(safe) ? safe : null;
}

function healthBadgeClass(status) {
  if (status === 'healthy') return 'deeva-badge deeva-badge--official';
  if (status === 'conflicting' || status === 'missing_provenance') {
    return 'deeva-badge deeva-badge--danger';
  }
  if (status === 'stale' || status === 'unavailable' || status === 'review_due_soon') {
    return 'deeva-badge deeva-badge--warn';
  }
  return 'deeva-badge';
}

function formatValueForDiff(value) {
  if (value === undefined) return '— (not set)';
  if (value === null) return 'null';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatChecksum(value, status) {
  if (!value) return `Unavailable (${status || 'unavailable'})`;
  return `${value.slice(0, 12)}…${value.slice(-8)} (${status || 'computed_local'})`;
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function DistrictEmploymentExchangeVacancyAudit({ initialDataset = null }) {
  const persisted = useMemo(
    () => (initialDataset ? { found: false, state: null } : loadAuditState('workspace')),
    [initialDataset],
  );

  const [dataset, setDataset] = useState(
    () => initialDataset || persisted.state || createInitialDataset(),
  );
  const [activeTab, setActiveTab] = useState('timelines');
  const [role, setRole] = useState('public_viewer');
  const [liveMessage, setLiveMessage] = useState('');
  const [isOffline, setIsOffline] = useState(
    () => (typeof navigator !== 'undefined' ? navigator.onLine === false : false),
  );

  // Filters
  const [query, setQuery] = useState('');
  const [jurisdictionId, setJurisdictionId] = useState('all');
  const [authorityId, setAuthorityId] = useState('all');
  const [statusCode, setStatusCode] = useState('all');
  const [healthStatus, setHealthStatus] = useState('all');
  const [stageType, setStageType] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);

  // Comparison & Export
  const [compareLeftId, setCompareLeftId] = useState('doc-lko-001-v1');
  const [compareRightId, setCompareRightId] = useState('doc-lko-003-corr');
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);

  // Ingestion Preview
  const [ingestionPreset, setIngestionPreset] = useState('valid_superseding_amendment');
  const [ingestionJson, setIngestionJson] = useState(() =>
    JSON.stringify(SAMPLE_INGESTION_PRESETS.valid_superseding_amendment.payload, null, 2),
  );
  const [ingestionReport, setIngestionReport] = useState(null);

  // Editorial Review draft state
  const [reviewTargets, setReviewTargets] = useState({});
  const [reviewNotes, setReviewNotes] = useState({});
  const [reviewUrls, setReviewUrls] = useState({});
  const [reviewFeedback, setReviewFeedback] = useState(null);

  // Observation Submission state
  const [obsTargetId, setObsTargetId] = useState('doc-pune-001-notice');
  const [obsCategory, setObsCategory] = useState('conflict_report');
  const [obsSummary, setObsSummary] = useState('');
  const [obsUrl, setObsUrl] = useState('');
  const [obsFeedback, setObsFeedback] = useState(null);

  const tabRefs = useRef([]);

  useEffect(() => {
    if (initialDataset) return;
    saveAuditState('workspace', dataset);
  }, [dataset, initialDataset]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const goOnline = () => setIsOffline(false);
    const goOffline = () => setIsOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const { timelines, conflicts } = useMemo(
    () => buildAuditTimelines(dataset, { referenceDate: REFERENCE_DATE }),
    [dataset],
  );

  const facets = useMemo(() => getFilterFacets(timelines), [timelines]);

  const filteredTimelines = useMemo(
    () =>
      filterTimelines(timelines, {
        query,
        jurisdictionId,
        authorityId,
        statusCode,
        healthStatus,
        stageType,
        includeSuperseded,
      }),
    [
      timelines,
      query,
      jurisdictionId,
      authorityId,
      statusCode,
      healthStatus,
      stageType,
      includeSuperseded,
    ],
  );

  const metrics = useMemo(
    () => computeSummaryMetrics(timelines, conflicts, dataset.communityObservations),
    [timelines, conflicts, dataset.communityObservations],
  );

  const allEvents = useMemo(() => flattenTimelineEvents(filteredTimelines), [filteredTimelines]);

  const allComparableDocuments = useMemo(() => {
    const out = [];
    for (const doc of dataset.documents || []) {
      out.push(doc);
      if (Array.isArray(doc.archivedHistory)) {
        for (const h of doc.archivedHistory) out.push(h);
      }
    }
    return out;
  }, [dataset.documents]);

  const comparison = useMemo(() => {
    const docA = allComparableDocuments.find((d) => d.id === compareLeftId) || null;
    const docB = allComparableDocuments.find((d) => d.id === compareRightId) || null;
    return { docA, docB, result: compareDocuments(docA, docB) };
  }, [allComparableDocuments, compareLeftId, compareRightId]);

  const resetFilters = () => {
    setQuery('');
    setJurisdictionId('all');
    setAuthorityId('all');
    setStatusCode('all');
    setHealthStatus('all');
    setStageType('all');
    setIncludeSuperseded(true);
    setLiveMessage('All timeline filters reset.');
  };

  const resetWorkspace = () => {
    clearAuditState('workspace');
    setDataset(createInitialDataset());
    setIngestionReport(null);
    setReviewFeedback(null);
    setObsFeedback(null);
    setLiveMessage('Workspace reset to illustrative seed catalog.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = -1;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === -1) return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleExportJson = () => {
    const json = buildEvidenceBundleJson({
      timelines: filteredTimelines,
      conflicts,
      healthSummary: metrics.healthCounts,
      auditLog: dataset.auditLog,
      communityObservations: dataset.communityObservations,
      includeCommunityObservations: includeCommunityExport,
      role,
      filterSummary: {
        query,
        jurisdictionId,
        authorityId,
        statusCode,
        healthStatus,
        stageType,
        includeSuperseded,
      },
    });
    triggerDownload(
      'district-employment-exchange-evidence-bundle.json',
      json,
      'application/json',
    );
    setLiveMessage('Downloaded privacy-safe JSON evidence bundle.');
  };

  const handleExportCsv = () => {
    const csv = buildTimelineCsv(filteredTimelines);
    triggerDownload(
      'district-employment-exchange-audit-table.csv',
      csv,
      'text/csv;charset=utf-8',
    );
    setLiveMessage('Downloaded formula-safe CSV audit table.');
  };

  const handleSelectPreset = (presetKey) => {
    setIngestionPreset(presetKey);
    const preset = SAMPLE_INGESTION_PRESETS[presetKey];
    if (preset) setIngestionJson(JSON.stringify(preset.payload, null, 2));
    setIngestionReport(null);
  };

  const handleRunIngestion = () => {
    if (!canPerform(role, 'ingest_records')) {
      setIngestionReport({
        error: `Role "${role}" cannot run ingestion. Switch preview role to Editor or Maintainer.`,
      });
      return;
    }

    let parsed;
    try {
      const value = JSON.parse(ingestionJson);
      parsed = Array.isArray(value) ? value : [value];
    } catch (err) {
      setIngestionReport({ error: `Invalid JSON syntax: ${err.message}` });
      return;
    }

    const report = ingestBatch(parsed, dataset, { strictOfficialUrl: true });
    setIngestionReport(report);

    if (report.accepted.length > 0 || report.superseded.length > 0 || report.archivedHistorical.length > 0) {
      setDataset((prev) => ({
        ...prev,
        ...report.nextState,
      }));
    }

    setLiveMessage(
      `Ingestion complete: ${report.summary.acceptedCount} accepted, ${report.summary.supersededCount} superseded, ${report.summary.skippedDuplicatesCount} skipped duplicates, ${report.summary.rejectedCount} rejected.`,
    );
  };

  const handleSubmitObservation = (event) => {
    event.preventDefault();
    const result = buildSanitizedObservation({
      targetRecordId: obsTargetId,
      category: obsCategory,
      summary: obsSummary,
      referenceUrl: obsUrl,
    });

    if (!result.ok) {
      setObsFeedback({ ok: false, errors: result.errors });
      setLiveMessage('Observation submission needs attention.');
      return;
    }

    setDataset((prev) => ({
      ...prev,
      communityObservations: [result.item, ...(prev.communityObservations || [])],
    }));
    setObsSummary('');
    setObsUrl('');
    setObsFeedback({
      ok: true,
      item: result.item,
    });
    setLiveMessage(
      result.item.sensitiveContentDetected
        ? 'Observation queued as unverified user-submitted record with sensitive text redacted.'
        : 'Observation queued as unverified user-submitted record for editorial review.',
    );
  };

  const handleEditorialAction = (obs) => {
    const allowed = EDITORIAL_TRANSITIONS[obs.editorialStatus] || [];
    const targetStatus = reviewTargets[obs.id] || allowed[0] || '';
    const note = reviewNotes[obs.id] || '';
    const resolutionUrl = reviewUrls[obs.id] || '';

    const result = applyEditorialTransition(obs, {
      targetStatus,
      role,
      note,
      resolutionUrl,
    });

    if (!result.ok) {
      setReviewFeedback({ ok: false, itemId: obs.id, errors: result.errors });
      setLiveMessage('Editorial review transition blocked.');
      return;
    }

    setDataset((prev) => ({
      ...prev,
      communityObservations: prev.communityObservations.map((item) =>
        item.id === obs.id ? result.item : item,
      ),
      auditLog: [result.auditEntry, ...(prev.auditLog || [])],
    }));
    setReviewNotes((prev) => ({ ...prev, [obs.id]: '' }));
    setReviewUrls((prev) => ({ ...prev, [obs.id]: '' }));
    setReviewFeedback({
      ok: true,
      itemId: obs.id,
      message: `Updated ${obs.id} to ${EDITORIAL_STATUS_LABELS[targetStatus] || targetStatus}.`,
    });
    setLiveMessage(`Editorial item ${obs.id} updated.`);
  };

  const canTriage = canPerform(role, 'triage_editorial');
  const canIngest = canPerform(role, 'ingest_records');
  const canViewAudit = canPerform(role, 'view_audit_log');
  const canExportCommunity = canPerform(role, 'export_community_observations');

  return (
    <main className="deeva-page" aria-labelledby="deeva-title">
      <div className="deeva-sr-only" role="status" aria-live="polite" aria-atomic="true">
        {liveMessage}
      </div>

      <header className="deeva-hero">
        <span className="deeva-hero__eyebrow">
          <Archive size={16} aria-hidden="true" />
          Public Records Audit Trail · Issue #5617 · Schema v{CURRENT_SCHEMA_VERSION}
        </span>
        <h1 id="deeva-title">
          District Employment Exchange Vacancy Notice &amp; Employer Response Audit Trail
        </h1>
        <p className="deeva-hero__lead">
          Track how vacancy publications, eligibility amendments, official corrigenda, deadline
          changes, employer responses, aggregate selection notices, and official response channels
          connect across time — with full issuer provenance, version comparison, stale/conflict
          flags, and separate human-reviewed user observations.
        </p>

        <div className="deeva-badges" aria-label="Data layer legend">
          <span className="deeva-badge deeva-badge--official">
            {DATA_LAYER_LABELS[DATA_LAYERS.OFFICIAL]}
          </span>
          <span className="deeva-badge deeva-badge--derived">
            {DATA_LAYER_LABELS[DATA_LAYERS.DERIVED]}
          </span>
          <span className="deeva-badge deeva-badge--community">
            {DATA_LAYER_LABELS[DATA_LAYERS.COMMUNITY_SUBMITTED]}
          </span>
        </div>

        <div className="deeva-banner deeva-banner--warn" role="note">
          <strong>Out of Scope &amp; Privacy Notice:</strong> This platform is an informational
          public-record audit tool. It does <strong>NOT</strong> decide legal rights, certify
          employer compliance, or submit official applications automatically. Applicant personal
          data (names, roll numbers, registration IDs, phone, email, Aadhaar, PAN, resumes, scores)
          is <strong>NOT</strong> collected. Seed records shown below are clearly labeled
          illustrative fixtures referencing official <code>.gov.in</code> / <code>.nic.in</code>{' '}
          domains (reference date: {REFERENCE_DATE}).
        </div>

        {isOffline && (
          <div className="deeva-banner deeva-banner--danger" role="alert">
            You appear to be offline. Showing locally persisted workspace records; official portal
            links require connectivity.
          </div>
        )}

        {conflicts.length > 0 && (
          <div className="deeva-banner deeva-banner--danger" role="status">
            <AlertTriangle size={15} aria-hidden="true" />{' '}
            <strong>{metrics.activeConflictCount} Conflicting Official Disclosure(s):</strong>{' '}
            Exchange notices and employer responses disagree and are shown side-by-side without
            auto-resolution pending human editorial review.
          </div>
        )}

        {metrics.healthCounts.stale + metrics.healthCounts.unavailable > 0 && (
          <div className="deeva-banner deeva-banner--info" role="status">
            <strong>Stale / Unavailable Records Visible:</strong> {metrics.healthCounts.stale}{' '}
            stale and {metrics.healthCounts.unavailable} unavailable record(s) remain explicitly
            flagged rather than hidden.
          </div>
        )}

        <div className="deeva-controls-row">
          <div className="deeva-role-control">
            <label htmlFor="deeva-role-select">
              <strong>Editorial Role Preview</strong> (local demo only; enforce server-side in
              production):
            </label>
            <select
              id="deeva-role-select"
              className="deeva-select"
              style={{ width: 'auto', minWidth: 230 }}
              value={role}
              onChange={(e) => {
                setRole(e.target.value);
                setLiveMessage(`Switched preview role to ${ROLE_LABELS[e.target.value]}.`);
              }}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="deeva-btn-row">
            <button type="button" className="deeva-btn" onClick={resetWorkspace}>
              <RotateCcw size={15} aria-hidden="true" /> Reset Seed Data
            </button>
          </div>
        </div>
      </header>

      <section className="deeva-metrics" aria-label="Audit trail summary metrics">
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Programmes / Facilities</span>
          <span className="deeva-metric-card__value">{metrics.programmeCount}</span>
        </div>
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Tracked Notice Events</span>
          <span className="deeva-metric-card__value">{metrics.totalEvents}</span>
        </div>
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Superseded (Archived)</span>
          <span className="deeva-metric-card__value">{metrics.supersededEvents}</span>
        </div>
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Active Conflicts</span>
          <span className="deeva-metric-card__value">{metrics.activeConflictCount}</span>
        </div>
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Stale / Unavailable</span>
          <span className="deeva-metric-card__value">
            {metrics.healthCounts.stale + metrics.healthCounts.unavailable}
          </span>
        </div>
        <div className="deeva-metric-card">
          <span className="deeva-metric-card__label">Open Editorial Reviews</span>
          <span className="deeva-metric-card__value">{metrics.pendingEditorialCount}</span>
        </div>
      </section>

      <div className="deeva-tabs" role="tablist" aria-label="Audit trail workspace sections">
        {TABS.map(({ id, label, Icon }, index) => (
          <button
            key={id}
            ref={(el) => {
              tabRefs.current[index] = el;
            }}
            id={`deeva-tab-${id}`}
            type="button"
            role="tab"
            className="deeva-tab"
            aria-selected={activeTab === id}
            aria-controls={`deeva-panel-${id}`}
            tabIndex={activeTab === id ? 0 : -1}
            onClick={() => setActiveTab(id)}
            onKeyDown={(e) => handleTabKeyDown(e, index)}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'timelines' && (
        <section
          id="deeva-panel-timelines"
          role="tabpanel"
          aria-labelledby="deeva-tab-timelines"
          className="deeva-panel"
        >
          <h2>Searchable Notice Lifecycle Timelines</h2>
          <p className="deeva-muted">
            Every notice event links to its issuing authority, published date, retrieval timestamp,
            review date, effective window, and official source URL. Superseded notices stay
            accessible by default.
          </p>

          <div className="deeva-filters">
            <div className="deeva-field">
              <label htmlFor="deeva-search">Search notices &amp; issuers</label>
              <input
                id="deeva-search"
                type="search"
                className="deeva-input"
                placeholder="e.g., Lucknow, corrigendum, Pune, employer..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="deeva-field">
              <label htmlFor="deeva-jurisdiction">Jurisdiction</label>
              <select
                id="deeva-jurisdiction"
                className="deeva-select"
                value={jurisdictionId}
                onChange={(e) => setJurisdictionId(e.target.value)}
              >
                <option value="all">All jurisdictions</option>
                {facets.jurisdictions.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="deeva-field">
              <label htmlFor="deeva-authority">Issuing Authority</label>
              <select
                id="deeva-authority"
                className="deeva-select"
                value={authorityId}
                onChange={(e) => setAuthorityId(e.target.value)}
              >
                <option value="all">All authorities</option>
                {facets.authorities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="deeva-field">
              <label htmlFor="deeva-status">Official Status</label>
              <select
                id="deeva-status"
                className="deeva-select"
                value={statusCode}
                onChange={(e) => setStatusCode(e.target.value)}
              >
                <option value="all">All statuses</option>
                {facets.statuses.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s] || s}
                  </option>
                ))}
              </select>
            </div>

            <div className="deeva-field">
              <label htmlFor="deeva-health">Source Health</label>
              <select
                id="deeva-health"
                className="deeva-select"
                value={healthStatus}
                onChange={(e) => setHealthStatus(e.target.value)}
              >
                <option value="all">All health states</option>
                {facets.healthStatuses.map((h) => (
                  <option key={h} value={h}>
                    {HEALTH_LABELS[h] || h}
                  </option>
                ))}
              </select>
            </div>

            <div className="deeva-field">
              <label htmlFor="deeva-stage">Lifecycle Stage</label>
              <select
                id="deeva-stage"
                className="deeva-select"
                value={stageType}
                onChange={(e) => setStageType(e.target.value)}
              >
                <option value="all">All stages</option>
                {facets.stages.map((st) => (
                  <option key={st} value={st}>
                    {STAGE_LABELS[st] || st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="deeva-btn-row" style={{ marginBottom: '1rem' }}>
            <label className="deeva-checkbox-row">
              <input
                type="checkbox"
                checked={includeSuperseded}
                onChange={(e) => setIncludeSuperseded(e.target.checked)}
              />
              Show superseded &amp; archived notices
            </label>
            <button type="button" className="deeva-btn" onClick={resetFilters}>
              Clear Filters
            </button>
          </div>

          {filteredTimelines.length === 0 ? (
            <EmptyState
              title="No matching notice timelines"
              message="Try clearing one or more filters or broadening your search query."
              actionLabel="Reset filters"
              onAction={resetFilters}
              compact
            />
          ) : (
            filteredTimelines.map((tl) => {
              const progHref = getSafeOfficialHref(tl.provenance?.sourceUrl);
              return (
                <article key={tl.id} className="deeva-card">
                  <div className="deeva-card__header">
                    <div>
                      <h3>{tl.title}</h3>
                      <p className="deeva-muted">{tl.summary}</p>
                    </div>
                    <div className="deeva-badges">
                      <span className="deeva-badge deeva-badge--official">Official Published</span>
                      <span className="deeva-badge">{tl.statusLabel}</span>
                      <span className={healthBadgeClass(tl.health.status)}>
                        {HEALTH_LABELS[tl.health.status] || tl.health.status}
                      </span>
                      {tl.conflictCount > 0 && (
                        <span className="deeva-badge deeva-badge--danger">
                          {tl.conflictCount} Conflict(s)
                        </span>
                      )}
                      {tl.relatedObservationCount > 0 && (
                        <span className="deeva-badge deeva-badge--community">
                          {tl.relatedObservationCount} Separate User Note(s)
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="deeva-meta-grid">
                    <div>
                      <strong>Exchange / Authority:</strong> {tl.authorityName}
                    </div>
                    <div>
                      <strong>Jurisdiction:</strong> {tl.jurisdictionName} ({tl.jurisdictionLevel})
                    </div>
                    <div>
                      <strong>Effective Window:</strong> {tl.effectivePeriod?.startAt || 'N/A'} to{' '}
                      {tl.effectivePeriod?.endAt || 'Unavailable'}
                      {tl.effectivePeriod?.originalEndAt &&
                        tl.effectivePeriod?.extendedEndAt &&
                        tl.effectivePeriod.originalEndAt !== tl.effectivePeriod.extendedEndAt && (
                          <span> (orig. {tl.effectivePeriod.originalEndAt})</span>
                        )}
                    </div>
                    <div>
                      <strong>Last Reviewed:</strong> {tl.latestReviewedAt || 'Unavailable'}
                    </div>
                    <div>
                      <strong>Official Source:</strong>{' '}
                      {progHref ? (
                        <a
                          href={progHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="deeva-link"
                        >
                          {tl.provenance?.sourceName}{' '}
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      ) : (
                        <span>Unavailable</span>
                      )}
                    </div>
                    <div>
                      <strong>Aggregate Vacancies:</strong>{' '}
                      {typeof tl.aggregateCounts?.vacancies === 'number'
                        ? tl.aggregateCounts.vacancies
                        : 'Not disclosed / unavailable'}
                    </div>
                  </div>

                  {tl.conflicts.length > 0 && (
                    <div className="deeva-banner deeva-banner--danger" role="status">
                      <strong>Conflict Details (Derived Alert — No Auto-Resolution):</strong>
                      <ul className="deeva-rules-list">
                        {tl.conflicts.map((conflict) => (
                          <li key={conflict.id}>
                            <code>{conflict.conflictType}</code>: {conflict.summary}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <ol className="deeva-timeline" aria-label={`Lifecycle events for ${tl.title}`}>
                    {tl.visibleEvents.map((ev) => {
                      const evHref = getSafeOfficialHref(ev.provenance?.sourceUrl);
                      const eventClass = ev.isSuperseded
                        ? 'deeva-event deeva-event--superseded'
                        : ev.health.status === 'conflicting'
                          ? 'deeva-event deeva-event--conflict'
                          : ev.health.status === 'unavailable'
                            ? 'deeva-event deeva-event--unavailable'
                            : 'deeva-event';

                      return (
                        <li key={`${ev.id}-${ev.provenance?.documentVersion}`} className={eventClass}>
                          <div className="deeva-card__header" style={{ marginBottom: '0.25rem' }}>
                            <div>
                              <strong>{ev.title}</strong>{' '}
                              <span className="deeva-muted">({ev.stageLabel})</span>
                            </div>
                            <div className="deeva-badges">
                              <span className="deeva-badge">v{ev.provenance?.documentVersion}</span>
                              <span className="deeva-badge">{ev.statusLabel}</span>
                              <span className={healthBadgeClass(ev.health.status)}>
                                {HEALTH_LABELS[ev.health.status]}
                              </span>
                              {ev.isSuperseded && (
                                <span className="deeva-badge deeva-badge--warn">
                                  Superseded
                                  {ev.provenance?.supersededBy
                                    ? ` by ${ev.provenance.supersededBy}`
                                    : ''}
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="deeva-muted">{ev.summary}</p>

                          <div className="deeva-event__meta">
                            <span>
                              <strong>Issuer:</strong> {ev.issuerName}
                            </span>
                            <span>
                              <strong>Notice #:</strong> {ev.noticeNumber || 'Not issued'}
                            </span>
                            <span>
                              <strong>Published:</strong> {ev.provenance?.publishedAt || 'Unavailable'}
                            </span>
                            <span>
                              <strong>Retrieved:</strong> {ev.provenance?.retrievedAt || 'Unavailable'}
                            </span>
                            <span>
                              <strong>Reviewed:</strong> {ev.provenance?.reviewedAt || 'Unavailable'}
                            </span>
                            <span>
                              <strong>Effective:</strong> {ev.effectivePeriod?.startAt || 'N/A'} →{' '}
                              {ev.effectivePeriod?.endAt || 'Unavailable'}
                            </span>
                            <span className="deeva-code">
                              <strong>Checksum:</strong>{' '}
                              {formatChecksum(
                                ev.provenance?.checksumSha256,
                                ev.provenance?.checksumStatus,
                              )}
                            </span>
                            {evHref && (
                              <a
                                href={evHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="deeva-link"
                              >
                                Official Source <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          {Array.isArray(ev.eligibilityRules) && ev.eligibilityRules.length > 0 && (
                            <div style={{ marginTop: '0.55rem' }}>
                              <strong style={{ fontSize: '0.84rem' }}>
                                Traceable Published Rules (Verify with Official Notice):
                              </strong>
                              <ul className="deeva-rules-list">
                                {ev.eligibilityRules.map((rule) => {
                                  const ruleHref = getSafeOfficialHref(rule.sourceUrl);
                                  return (
                                    <li key={rule.ruleId}>
                                      {rule.ruleText}{' '}
                                      <span className="deeva-muted">
                                        (reviewed {rule.reviewedAt || 'unverified'})
                                      </span>{' '}
                                      {ruleHref && (
                                        <a
                                          href={ruleHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="deeva-link"
                                        >
                                          source
                                        </a>
                                      )}
                                    </li>
                                  );
                                })}
                              </ul>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </article>
              );
            })
          )}
        </section>
      )}

      {activeTab === 'compare' && (
        <section
          id="deeva-panel-compare"
          role="tabpanel"
          aria-labelledby="deeva-tab-compare"
          className="deeva-panel"
        >
          <h2>Version Comparison View, Accessible Table &amp; Evidence Export</h2>
          <p className="deeva-muted">
            Compare any two published notices or archived snapshots field-by-field, inspect the
            accessible full audit table, and export privacy-safe JSON evidence bundles or CSV
            sheets.
          </p>

          <div className="deeva-compare-grid">
            <div className="deeva-field">
              <label htmlFor="deeva-compare-left">Base Notice / Earlier Version</label>
              <select
                id="deeva-compare-left"
                className="deeva-select"
                value={compareLeftId}
                onChange={(e) => setCompareLeftId(e.target.value)}
              >
                {allComparableDocuments.map((doc) => (
                  <option key={`left-${doc.id}-${doc.provenance?.documentVersion}`} value={doc.id}>
                    {doc.id} (v{doc.provenance?.documentVersion}) — {doc.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="deeva-field">
              <label htmlFor="deeva-compare-right">Comparison Notice / Revised Version</label>
              <select
                id="deeva-compare-right"
                className="deeva-select"
                value={compareRightId}
                onChange={(e) => setCompareRightId(e.target.value)}
              >
                {allComparableDocuments.map((doc) => (
                  <option key={`right-${doc.id}-${doc.provenance?.documentVersion}`} value={doc.id}>
                    {doc.id} (v{doc.provenance?.documentVersion}) — {doc.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {comparison.result.ready && (
            <div className="deeva-table-wrap">
              <table className="deeva-table">
                <caption>
                  Field-level diff: {comparison.result.diff.previousId} (v
                  {comparison.result.diff.previousVersion}) vs {comparison.result.diff.nextId} (v
                  {comparison.result.diff.nextVersion}) — {comparison.result.diff.changeCount}{' '}
                  difference(s)
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Field</th>
                    <th scope="col">Change</th>
                    <th scope="col">Before</th>
                    <th scope="col">After</th>
                  </tr>
                </thead>
                <tbody>
                  {comparison.result.diff.changes.length === 0 ? (
                    <tr>
                      <td colSpan={4}>Selected notices are identical across tracked fields.</td>
                    </tr>
                  ) : (
                    comparison.result.diff.changes.map((chg) => (
                      <tr key={chg.field}>
                        <td className="deeva-code">{chg.field}</td>
                        <td>
                          <span className="deeva-badge deeva-badge--derived">{chg.changeType}</span>
                        </td>
                        <td className="deeva-code">{formatValueForDiff(chg.before)}</td>
                        <td className="deeva-code">{formatValueForDiff(chg.after)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          <div
            className="deeva-btn-row"
            style={{ marginTop: '1.25rem', justifyContent: 'space-between' }}
          >
            <div>
              {canExportCommunity && (
                <label className="deeva-checkbox-row">
                  <input
                    type="checkbox"
                    checked={includeCommunityExport}
                    onChange={(e) => setIncludeCommunityExport(e.target.checked)}
                  />
                  Include unverified user-submitted observations (separate JSON key)
                </label>
              )}
              {!canExportCommunity && (
                <span className="deeva-muted">
                  Exports exclude unverified user observations by default for public viewers.
                </span>
              )}
            </div>
            <div className="deeva-btn-row">
              <button
                type="button"
                className="deeva-btn deeva-btn--primary"
                onClick={handleExportJson}
              >
                <Download size={15} aria-hidden="true" /> Export Evidence Bundle (JSON)
              </button>
              <button type="button" className="deeva-btn" onClick={handleExportCsv}>
                <Download size={15} aria-hidden="true" /> Export Audit Table (CSV)
              </button>
            </div>
          </div>

          <div className="deeva-table-wrap">
            <table className="deeva-table">
              <caption>
                Complete Accessible Notice Audit Table ({allEvents.length} event row(s))
              </caption>
              <thead>
                <tr>
                  <th scope="col">Notice / Version</th>
                  <th scope="col">Stage</th>
                  <th scope="col">Issuing Authority</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Published / Reviewed</th>
                  <th scope="col">Effective Window</th>
                  <th scope="col">Vacancies</th>
                  <th scope="col">Status &amp; Health</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {allEvents.map((row) => {
                  const href = getSafeOfficialHref(row.sourceUrl);
                  return (
                    <tr key={`${row.documentId}-${row.version}-${row.superseded}`}>
                      <td>
                        <strong>{row.title}</strong>
                        <div className="deeva-muted deeva-code">
                          {row.documentId} · v{row.version} · {row.superseded}
                        </div>
                      </td>
                      <td>{row.stageLabel}</td>
                      <td>{row.issuerName}</td>
                      <td>{row.jurisdictionName}</td>
                      <td>
                        <div>Pub: {row.publishedAt || 'Unavailable'}</div>
                        <div className="deeva-muted">Rev: {row.reviewedAt || 'Unavailable'}</div>
                      </td>
                      <td>
                        {row.effectiveStart || 'N/A'} → {row.effectiveEnd}
                      </td>
                      <td>{row.vacancies}</td>
                      <td>
                        <div>{row.statusLabel}</div>
                        <span className={healthBadgeClass(row.healthStatus)}>
                          {HEALTH_LABELS[row.healthStatus] || row.healthStatus}
                        </span>
                      </td>
                      <td>
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="deeva-link"
                          >
                            Official Link
                          </a>
                        ) : (
                          'Unavailable'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'health' && (
        <section
          id="deeva-panel-health"
          role="tabpanel"
          aria-labelledby="deeva-tab-health"
          className="deeva-panel"
        >
          <h2>Source Health, Retention Policy &amp; Ingestion Validator</h2>
          <p className="deeva-muted">
            Health evaluation runs in strict priority order: missing provenance → conflicting →
            unavailable → stale (&gt;120 days or open past deadline) → review due soon (91–120
            days) → healthy.
          </p>

          <div className="deeva-table-wrap">
            <table className="deeva-table">
              <caption>Programme source health monitor (reference date: {REFERENCE_DATE})</caption>
              <thead>
                <tr>
                  <th scope="col">Programme / Facility</th>
                  <th scope="col">Health State</th>
                  <th scope="col">Age (days)</th>
                  <th scope="col">Last Reviewed</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {timelines.map((tl) => (
                  <tr key={`health-${tl.id}`}>
                    <td>
                      <strong>{tl.title}</strong>
                      <div className="deeva-code deeva-muted">{tl.id}</div>
                    </td>
                    <td>
                      <span className={healthBadgeClass(tl.health.status)}>
                        {HEALTH_LABELS[tl.health.status] || tl.health.status}
                      </span>
                    </td>
                    <td>{tl.health.ageDays !== null ? tl.health.ageDays : '—'}</td>
                    <td>{tl.provenance?.reviewedAt || 'Unavailable'}</td>
                    <td>{tl.health.reasons.join(' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 style={{ marginTop: '1.5rem' }}>Ingestion Validator Preview</h3>
          <p className="deeva-muted">
            Test schema validation, v0.9.0 → v1.0.0 migration, PII blocking, jurisdiction matching,
            deduplication, and superseding archival. Requires <strong>Editor</strong> or{' '}
            <strong>Maintainer</strong> preview role.
          </p>

          <div className="deeva-btn-row" style={{ margin: '0.75rem 0' }}>
            {Object.entries(SAMPLE_INGESTION_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                type="button"
                className={`deeva-btn${ingestionPreset === key ? ' deeva-btn--primary' : ''}`}
                onClick={() => handleSelectPreset(key)}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="deeva-field">
            <label htmlFor="deeva-ingestion-json">Incoming JSON batch</label>
            <textarea
              id="deeva-ingestion-json"
              className="deeva-textarea deeva-textarea--code"
              value={ingestionJson}
              onChange={(e) => setIngestionJson(e.target.value)}
            />
          </div>

          <div className="deeva-btn-row" style={{ marginTop: '0.75rem' }}>
            <button
              type="button"
              className="deeva-btn deeva-btn--primary"
              onClick={handleRunIngestion}
              disabled={!canIngest}
            >
              Validate &amp; Ingest Batch
            </button>
            {!canIngest && (
              <span className="deeva-muted">
                Switch Editorial Role Preview to Editor or Maintainer to execute ingestion.
              </span>
            )}
          </div>

          {ingestionReport && (
            <div
              className={`deeva-banner ${
                ingestionReport.error || ingestionReport.summary?.rejectedCount > 0
                  ? 'deeva-banner--danger'
                  : 'deeva-banner--info'
              }`}
              role="status"
            >
              {ingestionReport.error ? (
                <p>{ingestionReport.error}</p>
              ) : (
                <div>
                  <strong>Batch Result:</strong> {ingestionReport.summary.acceptedCount} accepted,{' '}
                  {ingestionReport.summary.supersededCount} superseded,{' '}
                  {ingestionReport.summary.archivedHistoricalCount} archived historical,{' '}
                  {ingestionReport.summary.skippedDuplicatesCount} skipped duplicate(s),{' '}
                  {ingestionReport.summary.rejectedCount} rejected.
                  {ingestionReport.rejected.length > 0 && (
                    <ul className="deeva-rules-list">
                      {ingestionReport.rejected.map((rej) => (
                        <li key={`rej-${rej.index}`}>
                          <code>{rej.id || `row-${rej.index}`}</code>: {rej.errors.join(' | ')}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <h3 style={{ marginTop: '1.5rem' }}>Data Retention &amp; Minimization Policy</h3>
          <div className="deeva-table-wrap">
            <table className="deeva-table">
              <caption>Retention windows and privacy guarantees</caption>
              <thead>
                <tr>
                  <th scope="col">Data Category</th>
                  <th scope="col">Retention Window</th>
                  <th scope="col">Rationale</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION_POLICY.map((row) => (
                  <tr key={row.category}>
                    <td>
                      <strong>{row.category}</strong>
                    </td>
                    <td>{row.retention}</td>
                    <td>{row.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'editorial' && (
        <section
          id="deeva-panel-editorial"
          role="tabpanel"
          aria-labelledby="deeva-tab-editorial"
          className="deeva-panel"
        >
          <h2>Human Editorial Review Queue &amp; Audit Log</h2>
          <div className="deeva-banner deeva-banner--community" role="note">
            <ShieldAlert size={15} aria-hidden="true" />{' '}
            <strong>Strict Separation:</strong> Items below are{' '}
            <strong>user-submitted observations (unverified)</strong>. They never alter
            authority-published records automatically. Conflicts, sensitive content, and legal
            ambiguity require explicit human review.
          </div>

          {reviewFeedback && (
            <div
              className={`deeva-banner ${reviewFeedback.ok ? 'deeva-banner--info' : 'deeva-banner--danger'}`}
              role="status"
            >
              {reviewFeedback.ok ? reviewFeedback.message : reviewFeedback.errors.join(' ')}
            </div>
          )}

          {dataset.communityObservations.length === 0 ? (
            <EmptyState title="No pending observations" message="Queue is currently empty." compact />
          ) : (
            dataset.communityObservations.map((obs) => {
              const allowedNext = EDITORIAL_TRANSITIONS[obs.editorialStatus] || [];
              const targetStatus = reviewTargets[obs.id] || allowedNext[0] || '';
              return (
                <article key={obs.id} className="deeva-card">
                  <div className="deeva-card__header">
                    <div>
                      <h3>
                        Observation <code>{obs.id}</code> → Target <code>{obs.targetRecordId}</code>
                      </h3>
                      <p className="deeva-muted">{obs.summary}</p>
                    </div>
                    <div className="deeva-badges">
                      <span className="deeva-badge deeva-badge--community">
                        User-Submitted (Unverified)
                      </span>
                      <span className="deeva-badge">
                        {EDITORIAL_CATEGORY_LABELS[obs.category] || obs.category}
                      </span>
                      <span
                        className={`deeva-badge${
                          obs.editorialStatus === 'legal_ambiguity_hold' ||
                          obs.editorialStatus === 'conflict_escalated'
                            ? ' deeva-badge--danger'
                            : ' deeva-badge--derived'
                        }`}
                      >
                        {EDITORIAL_STATUS_LABELS[obs.editorialStatus] || obs.editorialStatus}
                      </span>
                      {obs.sensitiveContentDetected && (
                        <span className="deeva-badge deeva-badge--warn">Sensitive Text Redacted</span>
                      )}
                    </div>
                  </div>

                  <div className="deeva-event__meta">
                    <span>
                      <strong>Submitted:</strong> {obs.submittedAt}
                    </span>
                    <span>
                      <strong>Official Record:</strong> No
                    </span>
                    {obs.referenceUrl && (
                      <span>
                        <strong>Reference:</strong> {obs.referenceUrl}{' '}
                        ({obs.referenceUrlIsOfficialDomain ? 'official domain' : 'non-official domain'})
                      </span>
                    )}
                  </div>

                  {obs.reviewNotes?.length > 0 && (
                    <ul className="deeva-rules-list" aria-label={`Review history for ${obs.id}`}>
                      {obs.reviewNotes.map((rn, idx) => (
                        <li key={`${obs.id}-rn-${idx}`}>
                          <strong>{rn.role}</strong> ({rn.at}): {rn.fromStatus} →{' '}
                          {rn.toStatus} — {rn.note}
                        </li>
                      ))}
                    </ul>
                  )}

                  {allowedNext.length > 0 && (
                    <div className="deeva-filters" style={{ marginBottom: 0 }}>
                      <div className="deeva-field">
                        <label htmlFor={`target-${obs.id}`}>Next Review State</label>
                        <select
                          id={`target-${obs.id}`}
                          className="deeva-select"
                          value={targetStatus}
                          disabled={!canTriage}
                          onChange={(e) =>
                            setReviewTargets((prev) => ({ ...prev, [obs.id]: e.target.value }))
                          }
                        >
                          {allowedNext.map((st) => (
                            <option key={st} value={st}>
                              {EDITORIAL_STATUS_LABELS[st] || st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="deeva-field">
                        <label htmlFor={`note-${obs.id}`}>Reviewer Rationale (min 10 chars)</label>
                        <input
                          id={`note-${obs.id}`}
                          type="text"
                          className="deeva-input"
                          placeholder="Document evidence checked (no personal data)..."
                          disabled={!canTriage}
                          value={reviewNotes[obs.id] || ''}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({ ...prev, [obs.id]: e.target.value }))
                          }
                        />
                      </div>
                      <div className="deeva-field">
                        <label htmlFor={`url-${obs.id}`}>Official HTTPS Resolution URL (optional)</label>
                        <input
                          id={`url-${obs.id}`}
                          type="url"
                          className="deeva-input"
                          placeholder="https://sewayojan.up.nic.in/..."
                          disabled={!canTriage}
                          value={reviewUrls[obs.id] || ''}
                          onChange={(e) =>
                            setReviewUrls((prev) => ({ ...prev, [obs.id]: e.target.value }))
                          }
                        />
                      </div>
                      <div className="deeva-field" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="deeva-btn deeva-btn--primary"
                          disabled={!canTriage}
                          onClick={() => handleEditorialAction(obs)}
                        >
                          <CheckCircle2 size={15} aria-hidden="true" /> Apply Review Action
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}

          <h3 style={{ marginTop: '1.5rem' }}>Non-PII Editorial Audit Log</h3>
          {canViewAudit ? (
            <div className="deeva-table-wrap">
              <table className="deeva-table">
                <caption>Editorial transitions recorded (zero personal data)</caption>
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    <th scope="col">Actor Role</th>
                    <th scope="col">Item ID</th>
                    <th scope="col">Target Record</th>
                    <th scope="col">Transition</th>
                    <th scope="col">Redacted?</th>
                  </tr>
                </thead>
                <tbody>
                  {(dataset.auditLog || []).map((entry) => (
                    <tr key={entry.id}>
                      <td>{entry.at}</td>
                      <td>{entry.actorRole}</td>
                      <td className="deeva-code">{entry.itemId}</td>
                      <td className="deeva-code">{entry.targetRecordId}</td>
                      <td className="deeva-code">{entry.action}</td>
                      <td>{entry.sensitiveContentRedacted ? 'Yes' : 'No'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="deeva-muted">
              Switch Editorial Role Preview to Reviewer, Editor, or Maintainer to view the audit
              log.
            </p>
          )}
        </section>
      )}

      {activeTab === 'submit' && (
        <section
          id="deeva-panel-submit"
          role="tabpanel"
          aria-labelledby="deeva-tab-submit"
          className="deeva-panel"
        >
          <h2>Submit a Separate Public Observation (No Personal Data)</h2>
          <p className="deeva-muted">
            Flag a discrepancy, employer response mismatch, stale notice, sensitive-content issue,
            or legal ambiguity. Submissions are automatically redacted, labeled{' '}
            <strong>User-Submitted (Unverified)</strong>, and routed to human editorial review. Do{' '}
            <strong>not</strong> enter applicant names, roll numbers, phone numbers, emails,
            Aadhaar, PAN, or registration IDs.
          </p>

          <form onSubmit={handleSubmitObservation} style={{ marginTop: '1rem' }}>
            <div className="deeva-compare-grid">
              <div className="deeva-field">
                <label htmlFor="deeva-obs-target">Affected Notice or Programme</label>
                <select
                  id="deeva-obs-target"
                  className="deeva-select"
                  value={obsTargetId}
                  onChange={(e) => setObsTargetId(e.target.value)}
                >
                  {dataset.documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.id} — {doc.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="deeva-field">
                <label htmlFor="deeva-obs-category">Review Category</label>
                <select
                  id="deeva-obs-category"
                  className="deeva-select"
                  value={obsCategory}
                  onChange={(e) => setObsCategory(e.target.value)}
                >
                  {EDITORIAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {EDITORIAL_CATEGORY_LABELS[cat]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="deeva-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="deeva-obs-summary">
                Describe the discrepancy or notice issue (min 12 characters; zero PII)
              </label>
              <textarea
                id="deeva-obs-summary"
                className="deeva-textarea"
                placeholder="Example: Employer notice mentions a revised closing date without matching corrigendum on the exchange board..."
                value={obsSummary}
                onChange={(e) => setObsSummary(e.target.value)}
              />
            </div>

            <div className="deeva-field" style={{ marginTop: '0.75rem' }}>
              <label htmlFor="deeva-obs-url">Optional Public Reference URL</label>
              <input
                id="deeva-obs-url"
                type="url"
                className="deeva-input"
                placeholder="https://sewayojan.up.nic.in/"
                value={obsUrl}
                onChange={(e) => setObsUrl(e.target.value)}
              />
            </div>

            <div className="deeva-btn-row" style={{ marginTop: '1rem' }}>
              <button type="submit" className="deeva-btn deeva-btn--primary">
                Queue Observation for Editorial Review
              </button>
            </div>
          </form>

          {obsFeedback && (
            <div
              className={`deeva-banner ${obsFeedback.ok ? 'deeva-banner--info' : 'deeva-banner--danger'}`}
              role="status"
            >
              {obsFeedback.ok ? (
                <div>
                  Queued <code>{obsFeedback.item.id}</code> as{' '}
                  <strong>User-Submitted (Unverified)</strong>. It remains strictly separate from
                  authority-published notices.
                  {obsFeedback.item.sensitiveContentDetected && (
                    <span>
                      {' '}
                      Sensitive patterns detected and automatically redacted:{' '}
                      {obsFeedback.item.sensitiveCategories.join(', ')}.
                    </span>
                  )}
                </div>
              ) : (
                obsFeedback.errors.join(' ')
              )}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
