/**
 * @file DistrictHealthReferralNetwork.jsx
 * @description Accessible service-network directory for Public District Government Health
 * Programme Referral and Diagnostic Networks (#5630).
 *
 * Strictly process-only: no triage, no diagnosis, no personal health information (PHI),
 * no certification, no entitlement decision, and no automatic government transaction.
 */

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DISTRICT_HEALTH_REFERRAL_SEED } from './dataset.js';
import {
  AVAILABILITY_LABELS,
  CORRECTION_TYPES,
  FACILITY_ROLE_LABELS,
  FACILITY_ROLES,
  HEALTH_STATUS_LABELS,
  HEALTH_STATUSES,
  PROVENANCE_LABELS,
  PROVENANCE_TYPES,
  isOfficialHttpsUrl,
} from './models.js';
import { matchJurisdiction, validateIngestionRecord } from './ingestion.js';
import {
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  buildSafeCsvExport,
  buildSafeJsonExport,
  canPerformRoleAction,
  redactHealthAndPiiText,
  sanitizeCorrectionSubmission,
  transitionReviewStatus,
} from './governance.js';
import {
  buildDiagnosticComparisonRows,
  buildDirectoryTimeline,
  buildEnrichedDirectory,
  buildSummaryMetrics,
  getFilterOptions,
  searchAndFilterDirectory,
} from './networkEngine.js';
import { clearDirectoryState, loadDirectoryState, saveDirectoryState } from './storage.js';
import './directory.css';

const TABS = [
  { id: 'directory', label: 'Referral Pathways & Directory' },
  { id: 'compare', label: 'Compare & Diagnostics' },
  { id: 'timeline', label: 'Provenance & Timeline' },
  { id: 'editorial', label: 'Editorial Review & Corrections' },
  { id: 'privacy', label: 'Privacy & Export' },
];

function ProvenanceBadge({ type }) {
  const safeType = PROVENANCE_LABELS[type] ? type : PROVENANCE_TYPES.OFFICIAL;
  return (
    <span className={`dhr-badge dhr-badge-${safeType}`}>
      {PROVENANCE_LABELS[safeType]}
    </span>
  );
}

function HealthBadge({ status }) {
  const safeStatus = HEALTH_STATUS_LABELS[status] ? status : HEALTH_STATUSES.MISSING_PROVENANCE;
  return (
    <span className={`dhr-badge dhr-health-${safeStatus}`}>
      {HEALTH_STATUS_LABELS[safeStatus]}
    </span>
  );
}

function ProvenanceFooter({ doc, lastVerifiedDate, health }) {
  const verified = lastVerifiedDate || doc?.lastVerifiedDate || '';
  const url = doc?.sourceUrl || '';
  const hasOfficialUrl = url && isOfficialHttpsUrl(url);

  return (
    <div className="dhr-prov-box">
      <div>
        <strong>Source:</strong> {doc?.title || 'Unlinked / Missing document'}{' '}
        {doc?.version ? `(v${doc.version})` : ''}
      </div>
      <div>
        <strong>Last verified:</strong> {verified || 'Missing verification date'}
        {doc?.retrievedAt ? ` | Retrieved: ${doc.retrievedAt}` : ''}
      </div>
      <div>
        <strong>Official URL:</strong>{' '}
        {hasOfficialUrl ? (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {url}
          </a>
        ) : (
          <span>Missing / unverified source URL</span>
        )}
      </div>
      {doc?.checksum && (
        <div className="dhr-mono">
          <strong>Checksum:</strong> {doc.checksum}
        </div>
      )}
      {health?.reason && (
        <div>
          <strong>Health note:</strong> {health.reason}
        </div>
      )}
    </div>
  );
}

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', objectUrl);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}

export default function DistrictHealthReferralNetwork({
  initialDataset = DISTRICT_HEALTH_REFERRAL_SEED,
  workspaceKey = 'default',
}) {
  const persisted = useMemo(() => loadDirectoryState(workspaceKey), [workspaceKey]);

  const [dataset, setDataset] = useState(() => ({
    ...initialDataset,
    communityReports: persisted.state?.communityReports || initialDataset.communityReports,
    editorialReviews: persisted.state?.editorialReviews || initialDataset.editorialReviews,
  }));
  const [activeTab, setActiveTab] = useState('directory');
  const [role, setRole] = useState('public_viewer');
  const [storageMode, setStorageMode] = useState(persisted.storageMode);

  const [filters, setFilters] = useState({
    query: '',
    state: '',
    district: '',
    programmeId: '',
    facilityRole: '',
    healthStatus: '',
    reportingPeriodId: '',
  });
  const [compareIds, setCompareIds] = useState([
    'diag-mh-cbnaat',
    'diag-mh-ct-a',
    'diag-mh-ct-b',
    'diag-mh-maval-usg',
  ]);
  const [includeCommunityExport, setIncludeCommunityExport] = useState(false);

  const [corrTitle, setCorrTitle] = useState('');
  const [corrTargetId, setCorrTargetId] = useState('diag-mh-maval-usg');
  const [corrType, setCorrType] = useState(CORRECTION_TYPES[0]);
  const [corrUrl, setCorrUrl] = useState('');
  const [corrSummary, setCorrSummary] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [ingestDraftTitle, setIngestDraftTitle] = useState('');
  const [ingestDraftUrl, setIngestDraftUrl] = useState('');
  const [ingestDraftVersion, setIngestDraftVersion] = useState('1.0.0');
  const [ingestValidationResult, setIngestValidationResult] = useState(null);

  const enriched = useMemo(() => buildEnrichedDirectory(dataset), [dataset]);
  const filterOptions = useMemo(() => getFilterOptions(dataset), [dataset]);
  const filtered = useMemo(
    () => searchAndFilterDirectory(enriched, filters),
    [enriched, filters],
  );
  const metrics = useMemo(() => buildSummaryMetrics(dataset, enriched), [dataset, enriched]);
  const timeline = useMemo(() => buildDirectoryTimeline(dataset), [dataset]);
  const comparisonRows = useMemo(
    () => buildDiagnosticComparisonRows(enriched.diagnosticServices, compareIds),
    [enriched.diagnosticServices, compareIds],
  );

  const liveRedactionPreview = useMemo(
    () => redactHealthAndPiiText(`${corrTitle} ${corrSummary}`),
    [corrTitle, corrSummary],
  );

  const jurisdictionMatch = useMemo(() => {
    if (!filters.state && !filters.district) return null;
    return enriched.facilities.map((fac) => ({
      id: fac.id,
      name: fac.name,
      ...matchJurisdiction(
        {
          state: fac.location?.state,
          district: fac.location?.district,
          block: fac.location?.block,
        },
        { state: filters.state, district: filters.district },
      ),
    }));
  }, [enriched.facilities, filters.state, filters.district]);

  function persistQueues(nextCommunityReports, nextEditorialReviews) {
    const result = saveDirectoryState(workspaceKey, {
      communityReports: nextCommunityReports,
      editorialReviews: nextEditorialReviews,
    });
    setStorageMode(result.storageMode);
  }

  function handleFilterChange(key, value) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function handleResetFilters() {
    setFilters({
      query: '',
      state: '',
      district: '',
      programmeId: '',
      facilityRole: '',
      healthStatus: '',
      reportingPeriodId: '',
    });
  }

  function toggleCompareId(id) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  function handleSubmitCorrection(event) {
    event.preventDefault();
    if (!corrSummary.trim()) {
      setStatusMessage('Please describe the published-process correction before submitting.');
      return;
    }
    const submission = sanitizeCorrectionSubmission({
      title: corrTitle || `Correction for ${corrTargetId}`,
      summary: corrSummary,
      targetRecordId: corrTargetId,
      correctionType: corrType,
      referenceUrl: corrUrl,
    });
    const nextCommunity = [submission.communityReport, ...dataset.communityReports];
    const nextReviews = [submission.reviewItem, ...dataset.editorialReviews];
    setDataset((prev) => ({
      ...prev,
      communityReports: nextCommunity,
      editorialReviews: nextReviews,
    }));
    persistQueues(nextCommunity, nextReviews);
    setCorrTitle('');
    setCorrSummary('');
    setCorrUrl('');

    if (submission.redactionApplied) {
      setStatusMessage(
        `Submission saved and automatically held for sensitive-disclosure review (redacted: ${submission.flags.join(', ')}). It is isolated from official records.`,
      );
    } else if (submission.urlRejected) {
      setStatusMessage(
        'Correction queued for editorial review. Non-official reference URL was omitted (only HTTPS .gov.in / .nic.in URLs are accepted as official sources).',
      );
    } else {
      setStatusMessage(
        'Correction queued as Community-Submitted (Unverified). It will not alter official records until verified against an official HTTPS source.',
      );
    }
  }

  function handleReviewAction(reviewId, action) {
    const target = dataset.editorialReviews.find((r) => r.id === reviewId);
    if (!target) return;
    const result = transitionReviewStatus(
      target,
      action,
      role,
      `Action "${action}" executed by ${ROLE_LABELS[role] || role} (preview).`,
    );
    if (!result.ok) {
      setStatusMessage(result.error);
      return;
    }
    const nextReviews = dataset.editorialReviews.map((r) =>
      r.id === reviewId ? result.reviewItem : r,
    );
    setDataset((prev) => ({ ...prev, editorialReviews: nextReviews }));
    persistQueues(dataset.communityReports, nextReviews);
    setStatusMessage(`Review ${reviewId} transitioned to "${result.reviewItem.status}".`);
  }

  function handleValidateDraft(event) {
    event.preventDefault();
    const res = validateIngestionRecord('document', {
      id: 'draft-preview',
      seriesId: 'series-draft-preview',
      title: ingestDraftTitle,
      documentType: 'referral_guideline',
      authorityId: 'auth-mh-dhs',
      locationId: 'loc-mh-pune-haveli',
      reportingPeriodId: 'rp-2026-q4',
      version: ingestDraftVersion,
      sourceUrl: ingestDraftUrl,
      lastVerifiedDate: '2026-12-25',
      provenance: PROVENANCE_TYPES.OFFICIAL,
    });
    setIngestValidationResult(res);
  }

  function handleExportCsv() {
    const columns = [
      { key: 'id', label: 'Record ID' },
      { key: 'serviceName', label: 'Diagnostic Service' },
      { key: 'modality', label: 'Modality' },
      { key: 'facilityName', label: 'Facility' },
      { key: 'district', label: 'District' },
      { key: 'availabilityStatus', label: 'Availability' },
      { key: 'reportingPeriod', label: 'Reporting Period' },
      { key: 'version', label: 'Version' },
      { key: 'lastVerifiedDate', label: 'Last Verified Date' },
      { key: 'healthStatus', label: 'Source Health' },
      { key: 'provenance', label: 'Provenance' },
      { key: 'sourceUrl', label: 'Official Source URL' },
    ];
    const rows = buildDiagnosticComparisonRows(
      enriched.diagnosticServices,
      enriched.diagnosticServices.map((d) => d.id),
    );
    const csv = buildSafeCsvExport(rows, columns);
    triggerDownload('district-health-referral-diagnostics.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage(
      `Exported ${rows.length} official diagnostic rows as formula-safe CSV.`,
    );
  }

  function handleExportJson() {
    const json = buildSafeJsonExport(dataset, {
      includeCommunity: includeCommunityExport,
      role,
    });
    triggerDownload('district-health-referral-directory.json', json, 'application/json');
    setStatusMessage(
      includeCommunityExport && canPerformRoleAction(role, 'export_with_community')
        ? 'Exported privacy-safe JSON including community queue.'
        : 'Exported privacy-safe official JSON (unverified community submissions excluded).',
    );
  }

  function handleResetLocalState() {
    clearDirectoryState(workspaceKey);
    setDataset({ ...initialDataset });
    setStatusMessage('Local workflow preview reset to illustrative seed catalog.');
  }

  return (
    <main className="dhr-page">
      <Link to="/learn" className="dhr-breadcrumb">
        ← Back to Civic Learning &amp; Reference Tools
      </Link>

      <header className="dhr-header">
        <span className="dhr-kicker">Issue #5630 · Public Health Process Directory</span>
        <h1>District Government Health Programme Referral &amp; Diagnostic Network Directory</h1>
        <p className="dhr-subtitle">
          Published facility roles, official referral routes, diagnostic hub availability, and
          patient grievance channels — with full source provenance, checksums, freshness checks,
          and editorial review.
        </p>

        <div className="dhr-guardrail" role="note" aria-label="Process-only safety notice">
          <strong>Important Notice — Official Process Only:</strong> This directory does{' '}
          <strong>not</strong> triage, provide medical advice, or diagnose conditions, and avoids
          storing personal health information (PHI). It issues no official certification, legal
          entitlement decision, or automatic government transaction. Always confirm live timings
          directly on the linked official <code>.gov.in</code> / <code>.nic.in</code> portals or
          via state helpline <strong>104</strong> / emergency <strong>108</strong>.
        </div>
      </header>

      <section className="dhr-metrics" aria-label="Directory summary metrics">
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">{metrics.referralRoutes}</span>
          <span className="dhr-metric-label">Published Referral Routes</span>
        </div>
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">{metrics.facilities}</span>
          <span className="dhr-metric-label">Facilities Mapped</span>
        </div>
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">{metrics.officialDocuments}</span>
          <span className="dhr-metric-label">Official Source Docs</span>
        </div>
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">{metrics.openConflicts}</span>
          <span className="dhr-metric-label">Active Source Conflicts</span>
        </div>
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">
            {metrics.staleCount + metrics.missingProvenanceCount + metrics.unavailableCount}
          </span>
          <span className="dhr-metric-label">Stale / Unavailable / Missing</span>
        </div>
        <div className="dhr-metric-card">
          <span className="dhr-metric-value">{metrics.communityReports}</span>
          <span className="dhr-metric-label">Community Notes (Isolated)</span>
        </div>
      </section>

      <div className="dhr-role-bar">
        <div className="dhr-role-control">
          <label htmlFor="dhr-role-select">
            <strong>Role preview:</strong>
          </label>
          <select
            id="dhr-role-select"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>
        <span className="dhr-role-note">
          Client-side permission boundary preview (production must enforce server-verified auth).
          Storage: <code>{storageMode}</code>
        </span>
      </div>

      {statusMessage && (
        <div className="dhr-status-msg" role="status" aria-live="polite">
          {statusMessage}
        </div>
      )}

      <nav className="dhr-tabs" role="tablist" aria-label="Directory sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`dhr-tab-${tab.id}`}
            aria-controls={`dhr-panel-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className="dhr-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === 'directory' && (
        <section
          role="tabpanel"
          id="dhr-panel-directory"
          aria-labelledby="dhr-tab-directory"
        >
          <div className="dhr-filters" aria-label="Search and filter directory">
            <div className="dhr-field">
              <label htmlFor="dhr-search">Search directory</label>
              <input
                id="dhr-search"
                type="search"
                placeholder="Facility, route, test, helpline..."
                value={filters.query}
                onChange={(e) => handleFilterChange('query', e.target.value)}
              />
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-state">State</label>
              <select
                id="dhr-state"
                value={filters.state}
                onChange={(e) => handleFilterChange('state', e.target.value)}
              >
                <option value="">All states</option>
                {filterOptions.states.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-district">District</label>
              <select
                id="dhr-district"
                value={filters.district}
                onChange={(e) => handleFilterChange('district', e.target.value)}
              >
                <option value="">All districts</option>
                {filterOptions.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-programme">Programme</label>
              <select
                id="dhr-programme"
                value={filters.programmeId}
                onChange={(e) => handleFilterChange('programmeId', e.target.value)}
              >
                <option value="">All programmes</option>
                {filterOptions.programmes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-role-filter">Facility Role</label>
              <select
                id="dhr-role-filter"
                value={filters.facilityRole}
                onChange={(e) => handleFilterChange('facilityRole', e.target.value)}
              >
                <option value="">All roles</option>
                {FACILITY_ROLES.map((fr) => (
                  <option key={fr} value={fr}>
                    {FACILITY_ROLE_LABELS[fr]}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-health-filter">Source Health</label>
              <select
                id="dhr-health-filter"
                value={filters.healthStatus}
                onChange={(e) => handleFilterChange('healthStatus', e.target.value)}
              >
                <option value="">All health states</option>
                {Object.values(HEALTH_STATUSES).map((hs) => (
                  <option key={hs} value={hs}>
                    {HEALTH_STATUS_LABELS[hs]}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field">
              <label htmlFor="dhr-period-filter">Reporting Period</label>
              <select
                id="dhr-period-filter"
                value={filters.reportingPeriodId}
                onChange={(e) => handleFilterChange('reportingPeriodId', e.target.value)}
              >
                <option value="">All periods</option>
                {filterOptions.reportingPeriods.map((rp) => (
                  <option key={rp.id} value={rp.id}>
                    {rp.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="dhr-field" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="dhr-btn" onClick={handleResetFilters}>
                Reset Filters
              </button>
            </div>
          </div>

          {jurisdictionMatch && (
            <div className="dhr-status-msg" role="region" aria-label="Jurisdiction match summary">
              <ProvenanceBadge type={PROVENANCE_TYPES.DERIVED} />{' '}
              <strong>Jurisdiction Check:</strong>{' '}
              {jurisdictionMatch.filter((m) => m.matched).length} of {jurisdictionMatch.length}{' '}
              facilities match selected state/district criteria.
            </div>
          )}

          {enriched.conflicts.length > 0 && (
            <div className="dhr-conflict-panel" role="alert">
              <div className="dhr-badge-row" style={{ marginBottom: '0.4rem' }}>
                <ProvenanceBadge type={PROVENANCE_TYPES.DERIVED} />
                <HealthBadge status={HEALTH_STATUSES.CONFLICTING} />
              </div>
              <strong>Active Source Conflict Detected:</strong>{' '}
              {enriched.conflicts.map((c) => (
                <div key={c.groupKey} style={{ marginTop: '0.35rem' }}>
                  {c.reason} ({c.claims.map((cl) => `${cl.documentId}: "${cl.value}"`).join(' vs. ')})
                </div>
              ))}
            </div>
          )}

          <div className="dhr-section">
            <h2>Published Referral Routes ({filtered.referralRoutes.length})</h2>
            {filtered.referralRoutes.length === 0 ? (
              <p className="dhr-empty">No referral routes match the current filters.</p>
            ) : (
              filtered.referralRoutes.map((route) => (
                <article key={route.id} className="dhr-card dhr-card-full">
                  <div className="dhr-badge-row">
                    <ProvenanceBadge type={route.provenance} />
                    <HealthBadge status={route.health.status} />
                    <span className="dhr-badge dhr-badge-derived">
                      {route.reportingPeriod?.label || route.reportingPeriodId}
                    </span>
                  </div>
                  <h3>{route.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>
                    <strong>Programme:</strong> {route.programme?.name} |{' '}
                    <strong>Authority:</strong> {route.authority?.name}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    <strong>Required referral paperwork:</strong> {route.requiredPaperwork}
                  </p>
                  <p style={{ margin: 0, fontSize: '0.88rem' }}>
                    <strong>Published turnaround / transport:</strong> {route.publishedTurnaround} (
                    {route.transportReference})
                  </p>
                  <ol className="dhr-steps">
                    {route.resolvedSteps.map((step) => (
                      <li key={step.order}>
                        <strong>
                          {step.facility?.name || step.facilityId} ({step.facilityRoleLabel}):
                        </strong>{' '}
                        {step.officialAction}
                      </li>
                    ))}
                  </ol>
                  <ProvenanceFooter
                    doc={route.sourceDocument}
                    lastVerifiedDate={route.lastVerifiedDate}
                    health={route.health}
                  />
                </article>
              ))
            )}
          </div>

          <div className="dhr-section">
            <h2>Facility Roles &amp; Directory ({filtered.facilities.length})</h2>
            {filtered.facilities.length === 0 ? (
              <p className="dhr-empty">No facilities match the current filters.</p>
            ) : (
              <div className="dhr-card-grid">
                {filtered.facilities.map((fac) => (
                  <article key={fac.id} className="dhr-card">
                    <div className="dhr-badge-row">
                      <ProvenanceBadge type={fac.provenance} />
                      <HealthBadge status={fac.health.status} />
                    </div>
                    <h3>{fac.name}</h3>
                    <div style={{ fontSize: '0.86rem' }}>
                      <strong>Role:</strong> {FACILITY_ROLE_LABELS[fac.role] || fac.role}
                      <br />
                      <strong>Code:</strong> <code>{fac.facilityCode}</code>
                      <br />
                      <strong>Location:</strong> {fac.location?.block}, {fac.location?.district},{' '}
                      {fac.location?.state}
                      <br />
                      <strong>Published hours:</strong> {fac.publishedTimings}
                    </div>
                    <p style={{ margin: 0, fontSize: '0.86rem' }}>{fac.referralDeskNote}</p>
                    <ProvenanceFooter
                      doc={fac.sourceDocument}
                      lastVerifiedDate={fac.lastVerifiedDate}
                      health={fac.health}
                    />
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="dhr-section">
            <h2>Patient Grievance &amp; Escalation Channels ({filtered.grievanceChannels.length})</h2>
            {filtered.grievanceChannels.length === 0 ? (
              <p className="dhr-empty">No grievance channels match the current filters.</p>
            ) : (
              <div className="dhr-card-grid">
                {filtered.grievanceChannels.map((ch) => (
                  <article key={ch.id} className="dhr-card">
                    <div className="dhr-badge-row">
                      <ProvenanceBadge type={ch.provenance} />
                      <HealthBadge status={ch.health.status} />
                      <span className="dhr-badge dhr-badge-derived">Level: {ch.level}</span>
                    </div>
                    <h3>{ch.title}</h3>
                    <div style={{ fontSize: '0.86rem' }}>
                      <strong>Channel:</strong> {ch.contactReference}
                      <br />
                      <strong>Escalation note:</strong> {ch.escalationNote}
                    </div>
                    <ProvenanceFooter
                      doc={ch.sourceDocument}
                      lastVerifiedDate={ch.lastVerifiedDate}
                      health={ch.health}
                    />
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'compare' && (
        <section
          role="tabpanel"
          id="dhr-panel-compare"
          aria-labelledby="dhr-tab-compare"
        >
          <div className="dhr-section">
            <h2>Diagnostic Service Comparison Table</h2>
            <p className="dhr-subtitle" style={{ marginBottom: '0.75rem' }}>
              Select diagnostic listings below to compare facility roles, published availability,
              reporting periods, source health, and provenance side by side.
            </p>
            <div className="dhr-card" style={{ marginBottom: '1rem' }}>
              <strong>Select services to compare:</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                {enriched.diagnosticServices.map((diag) => (
                  <label
                    key={diag.id}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.85rem' }}
                  >
                    <input
                      type="checkbox"
                      checked={compareIds.includes(diag.id)}
                      onChange={() => toggleCompareId(diag.id)}
                    />
                    {diag.serviceName}
                  </label>
                ))}
              </div>
            </div>

            <div className="dhr-table-wrap">
              <table className="dhr-table">
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Facility &amp; Role</th>
                    <th scope="col">Availability</th>
                    <th scope="col">Schedule Summary</th>
                    <th scope="col">Reporting Period</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Health &amp; Provenance</th>
                  </tr>
                </thead>
                <tbody>
                  {comparisonRows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.serviceName}</strong>
                        <div style={{ fontSize: '0.78rem' }}>{row.modality}</div>
                      </td>
                      <td>
                        {row.facilityName}
                        <div style={{ fontSize: '0.78rem' }}>
                          {FACILITY_ROLE_LABELS[row.facilityRole] || row.facilityRole}
                        </div>
                      </td>
                      <td>{AVAILABILITY_LABELS[row.availabilityStatus] || row.availabilityStatus}</td>
                      <td>{row.scheduleSummary}</td>
                      <td>{row.reportingPeriod}</td>
                      <td>
                        {row.lastVerifiedDate} (v{row.version})
                      </td>
                      <td>
                        <div className="dhr-badge-row">
                          <ProvenanceBadge type={row.provenance} />
                          <HealthBadge status={row.healthStatus} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {activeTab === 'timeline' && (
        <section
          role="tabpanel"
          id="dhr-panel-timeline"
          aria-labelledby="dhr-tab-timeline"
        >
          <div className="dhr-section">
            <h2>Source-Health Monitoring Report</h2>
            <div className="dhr-table-wrap" style={{ marginBottom: '1.25rem' }}>
              <table className="dhr-table">
                <thead>
                  <tr>
                    <th scope="col">Document</th>
                    <th scope="col">Version</th>
                    <th scope="col">Last Verified</th>
                    <th scope="col">Status</th>
                    <th scope="col">Checksum</th>
                    <th scope="col">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {enriched.healthReport.items.map((item) => (
                    <tr key={item.documentId}>
                      <td>
                        <strong>{item.title}</strong>
                        <div className="dhr-mono">{item.documentId}</div>
                      </td>
                      <td>v{item.version}</td>
                      <td>{item.lastVerifiedDate || 'Missing'}</td>
                      <td>
                        <HealthBadge status={item.status} />
                      </td>
                      <td className="dhr-mono">{item.checksum || 'Missing'}</td>
                      <td>{item.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dhr-section">
            <h2>Version History &amp; Activity Timeline ({timeline.length})</h2>
            <ul className="dhr-timeline">
              {timeline.map((evt) => (
                <li
                  key={evt.id}
                  className={`dhr-timeline-item dhr-tl-${evt.provenance}`}
                >
                  <div className="dhr-badge-row" style={{ marginBottom: '0.3rem' }}>
                    <ProvenanceBadge type={evt.provenance} />
                    <span className="dhr-mono">{evt.timestamp}</span>
                  </div>
                  <strong>{evt.title}</strong>
                  <p style={{ margin: '0.25rem 0 0', fontSize: '0.86rem' }}>{evt.detail}</p>
                  {evt.checksum && (
                    <div className="dhr-mono" style={{ marginTop: '0.25rem' }}>
                      Checksum: {evt.checksum}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {activeTab === 'editorial' && (
        <section
          role="tabpanel"
          id="dhr-panel-editorial"
          aria-labelledby="dhr-tab-editorial"
        >
          <div className="dhr-section">
            <h2>Submit a Directory Correction (Non-Clinical)</h2>
            <p className="dhr-subtitle" style={{ marginBottom: '0.75rem' }}>
              Do <strong>not</strong> enter symptoms, diagnoses, ABHA/health IDs, phone numbers,
              emails, or patient names. Sensitive patterns are auto-redacted and placed in{' '}
              <code>held_sensitive</code>.
            </p>
            <form className="dhr-card" onSubmit={handleSubmitCorrection}>
              <div className="dhr-filters" style={{ marginBottom: 0, border: 'none', padding: 0 }}>
                <div className="dhr-field">
                  <label htmlFor="dhr-corr-title">Correction title</label>
                  <input
                    id="dhr-corr-title"
                    value={corrTitle}
                    onChange={(e) => setCorrTitle(e.target.value)}
                    placeholder="e.g., Updated ultrasound counter days notice"
                  />
                </div>
                <div className="dhr-field">
                  <label htmlFor="dhr-corr-target">Target public record ID</label>
                  <input
                    id="dhr-corr-target"
                    value={corrTargetId}
                    onChange={(e) => setCorrTargetId(e.target.value)}
                  />
                </div>
                <div className="dhr-field">
                  <label htmlFor="dhr-corr-type">Correction type</label>
                  <select
                    id="dhr-corr-type"
                    value={corrType}
                    onChange={(e) => setCorrType(e.target.value)}
                  >
                    {CORRECTION_TYPES.map((ct) => (
                      <option key={ct} value={ct}>
                        {ct}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="dhr-field">
                  <label htmlFor="dhr-corr-url">Official HTTPS URL (optional)</label>
                  <input
                    id="dhr-corr-url"
                    type="url"
                    value={corrUrl}
                    onChange={(e) => setCorrUrl(e.target.value)}
                    placeholder="https://arogya.maharashtra.gov.in/..."
                  />
                </div>
              </div>
              <div className="dhr-field">
                <label htmlFor="dhr-corr-summary">Process correction details</label>
                <textarea
                  id="dhr-corr-summary"
                  rows={3}
                  value={corrSummary}
                  onChange={(e) => setCorrSummary(e.target.value)}
                  placeholder="Describe published circular/signage discrepancy without any personal or medical info..."
                />
              </div>
              {liveRedactionPreview.redactionApplied && (
                <div className="dhr-conflict-panel" role="alert" style={{ marginBottom: 0 }}>
                  <strong>Sensitive Pattern Detected:</strong> Submitting this text will redact{' '}
                  <code>{liveRedactionPreview.flags.join(', ')}</code> and hold it as{' '}
                  <code>held_sensitive</code>.
                </div>
              )}
              <div className="dhr-btn-row">
                <button type="submit" className="dhr-btn dhr-btn-primary">
                  Submit to Review Queue
                </button>
              </div>
            </form>
          </div>

          <div className="dhr-section">
            <h2>
              Community-Submitted Queue — Strictly Isolated ({dataset.communityReports.length})
            </h2>
            <div className="dhr-card-grid">
              {dataset.communityReports.map((rep) => (
                <article key={rep.id} className="dhr-card">
                  <div className="dhr-badge-row">
                    <ProvenanceBadge type={rep.provenance} />
                    <span className="dhr-badge dhr-health-unavailable">Status: {rep.status}</span>
                  </div>
                  <h3>{rep.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.86rem' }}>{rep.summary}</p>
                  <div className="dhr-mono">
                    Target: {rep.targetRecordId || 'Unspecified'} | Official:{' '}
                    {String(Boolean(rep.isOfficialRecord))}
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="dhr-section">
            <h2>Editorial Review &amp; Contradictions ({dataset.editorialReviews.length})</h2>
            <div className="dhr-card-grid">
              {dataset.editorialReviews.map((rev) => (
                <article key={rev.id} className="dhr-card">
                  <div className="dhr-badge-row">
                    <ProvenanceBadge type={PROVENANCE_TYPES.DERIVED} />
                    <span className="dhr-badge dhr-health-conflicting">{rev.reviewType}</span>
                    <span className="dhr-badge dhr-health-review_due_soon">{rev.status}</span>
                  </div>
                  <h3>Target: {rev.targetRecordId}</h3>
                  <p style={{ margin: 0, fontSize: '0.86rem' }}>{rev.summary}</p>
                  <div className="dhr-btn-row">
                    <button
                      type="button"
                      className="dhr-btn"
                      disabled={!canPerformRoleAction(role, 'triage_review')}
                      onClick={() => handleReviewAction(rev.id, 'mark_under_review')}
                    >
                      Mark Under Review
                    </button>
                    <button
                      type="button"
                      className="dhr-btn"
                      disabled={!canPerformRoleAction(role, 'verify_for_update')}
                      onClick={() => handleReviewAction(rev.id, 'verify_for_update')}
                    >
                      Verify for Update
                    </button>
                    <button
                      type="button"
                      className="dhr-btn"
                      disabled={!canPerformRoleAction(role, 'triage_review')}
                      onClick={() => handleReviewAction(rev.id, 'reject')}
                    >
                      Reject
                    </button>
                  </div>
                  {canPerformRoleAction(role, 'view_audit_trail') && (
                    <div className="dhr-prov-box">
                      <strong>Audit trail ({rev.auditTrail?.length || 0}):</strong>
                      {(rev.auditTrail || []).map((entry, idx) => (
                        <div key={`${entry.at}-${idx}`}>
                          <span className="dhr-mono">{entry.at}</span> — {entry.role} /{' '}
                          {entry.action}: {entry.note}
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>

          <div className="dhr-section">
            <h2>Ingestion Validator Check (Schema v1.0.0)</h2>
            <form className="dhr-card" onSubmit={handleValidateDraft}>
              <div className="dhr-filters" style={{ marginBottom: 0, border: 'none', padding: 0 }}>
                <div className="dhr-field">
                  <label htmlFor="dhr-ing-title">Document title</label>
                  <input
                    id="dhr-ing-title"
                    value={ingestDraftTitle}
                    onChange={(e) => setIngestDraftTitle(e.target.value)}
                    placeholder="Official referral circular title"
                  />
                </div>
                <div className="dhr-field">
                  <label htmlFor="dhr-ing-url">Official HTTPS URL</label>
                  <input
                    id="dhr-ing-url"
                    value={ingestDraftUrl}
                    onChange={(e) => setIngestDraftUrl(e.target.value)}
                    placeholder="https://nhm.maharashtra.gov.in/..."
                  />
                </div>
                <div className="dhr-field">
                  <label htmlFor="dhr-ing-ver">Semantic version</label>
                  <input
                    id="dhr-ing-ver"
                    value={ingestDraftVersion}
                    onChange={(e) => setIngestDraftVersion(e.target.value)}
                  />
                </div>
              </div>
              <div className="dhr-btn-row">
                <button type="submit" className="dhr-btn">
                  Validate Candidate Record
                </button>
              </div>
              {ingestValidationResult && (
                <div className="dhr-status-msg">
                  <strong>{ingestValidationResult.valid ? 'VALID' : 'REJECTED'}:</strong>{' '}
                  {ingestValidationResult.valid
                    ? `Dedupe key: ${ingestValidationResult.dedupeKey} | Fingerprint: ${ingestValidationResult.fingerprint}`
                    : ingestValidationResult.errors.join(' ')}
                </div>
              )}
            </form>
          </div>
        </section>
      )}

      {activeTab === 'privacy' && (
        <section
          role="tabpanel"
          id="dhr-panel-privacy"
          aria-labelledby="dhr-tab-privacy"
        >
          <div className="dhr-section">
            <h2>Accessible Exports</h2>
            <div className="dhr-card">
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Exports preserve source provenance and verification dates. CSV exports neutralize
                spreadsheet formula-injection prefixes. JSON exports strip forbidden PHI/triage
                keys and exclude unverified community notes by default.
              </p>
              <label
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.86rem' }}
              >
                <input
                  type="checkbox"
                  checked={includeCommunityExport}
                  disabled={!canPerformRoleAction(role, 'export_with_community')}
                  onChange={(e) => setIncludeCommunityExport(e.target.checked)}
                />
                Include unverified community queue in JSON (editor/maintainer role only)
              </label>
              <div className="dhr-btn-row">
                <button type="button" className="dhr-btn dhr-btn-primary" onClick={handleExportCsv}>
                  Download Diagnostics CSV
                </button>
                <button type="button" className="dhr-btn" onClick={handleExportJson}>
                  Download Directory JSON
                </button>
                <button
                  type="button"
                  className="dhr-btn"
                  onClick={() => {
                    if (typeof window !== 'undefined' && window.print) window.print();
                  }}
                >
                  Print Directory
                </button>
                <button type="button" className="dhr-btn" onClick={handleResetLocalState}>
                  Reset Local Preview Data
                </button>
              </div>
            </div>
          </div>

          <div className="dhr-section">
            <h2>Privacy, Security &amp; Retention Policy</h2>
            <div className="dhr-table-wrap">
              <table className="dhr-table">
                <thead>
                  <tr>
                    <th scope="col">Data Category</th>
                    <th scope="col">Retention &amp; Handling Rule</th>
                    <th scope="col">Storage Location</th>
                  </tr>
                </thead>
                <tbody>
                  {RETENTION_POLICY.map((row) => (
                    <tr key={row.category}>
                      <td>
                        <strong>{row.category}</strong>
                      </td>
                      <td>{row.retention}</td>
                      <td>{row.storage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
