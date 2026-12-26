import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { createInitialRegistryState } from './catalog.js';
import {
  createCorrectionSubmission,
  ingestValidatedBatch,
  transitionCorrectionStatus,
} from './ingestion.js';
import {
  PERMISSIONS,
  ROLES,
  ROLE_LABELS,
  canPerformAction,
  isOfficialGovUrl,
} from './privacy.js';
import {
  buildRegistrySnapshot,
  buildRevisionTimeline,
  buildServiceTraceabilityReport,
  compareServiceVersions,
  exportCitationText,
  exportReferencesCsv,
  exportReferencesJson,
  searchRegistry,
} from './registryEngine.js';
import {
  CORRECTION_STATUSES,
  DATA_LAYERS,
  DATA_LAYER_LABELS,
  ENTITY_SCHEMA_DEFINITIONS,
  ENTITY_TYPES,
  GOVERNANCE_METADATA,
  HEALTH_STATES,
  LEGAL_FORCE_LABELS,
  LEGAL_FORCE_TYPES,
  NO_SCORE_POLICY_NOTICE,
  OUT_OF_SCOPE_NOTICE,
  RECORD_STATUS_CODES,
  SCHEMA_VERSION,
} from './schemas.js';
import { clearPortalState, loadPortalState, savePortalState } from './storage.js';
import './portal.css';

const TABS = [
  { id: 'registry', label: '1. Registry & Search' },
  { id: 'compare', label: '2. Version Comparison' },
  { id: 'timeline', label: '3. Timeline' },
  { id: 'corrections', label: '4. Public Corrections' },
  { id: 'editorial', label: '5. Editorial & Health' },
  { id: 'governance', label: '6. Exports & Governance' },
];

const HEALTH_DISPLAY_LABELS = {
  [HEALTH_STATES.HEALTHY]: 'Healthy / Verified',
  [HEALTH_STATES.STALE]: 'Stale (Needs Re-verification)',
  [HEALTH_STATES.CONFLICTING]: 'Conflicting Sources',
  [HEALTH_STATES.UNAVAILABLE]: 'Unavailable at Source',
  [HEALTH_STATES.MISSING_PROVENANCE]: 'Missing Provenance',
};

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildSampleIngestionPayload(referenceDate) {
  return [
    {
      id: 'svc-mh-income-v2',
      entityType: ENTITY_TYPES.SERVICE,
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      seriesId: 'series-mh-income-cert',
      authorityId: 'auth-mh-rts',
      locationId: 'loc-mh-state',
      projectId: 'proj-mh-2026-cycle',
      serviceName: 'Income Certificate',
      serviceCategory: 'Certificates & Revenue',
      documentVersion: '2.0.0',
      effectiveDate: '2026-09-15',
      timelineDays: 10,
      timelineUnit: 'working_days',
      requiredDocuments: [
        'Identity proof (Voter ID / Passport / Driving Licence)',
        'Address proof (Ration Card / Electricity Bill)',
        'Income proof / Salary Slip or Talathi report',
        'Signed Self-Declaration (replaces notarized affidavit)',
      ],
      feeStatement: 'Rs. 33.60 notified portal service charge (exemptions per GR)',
      grievanceRoute: {
        designatedOfficer: 'Tahsildar / Naib Tahsildar',
        appellateAuthority: 'Sub-Divisional Officer (SDO)',
        secondAppellateAuthority: 'District Collector / State RTS Commission Escalation',
        portalUrl: 'https://aaplesarkar.mahaonline.gov.in/',
      },
      legalForce: LEGAL_FORCE_TYPES.STATUTORY_RTPS_GUARANTEE,
      officialOrderDocumentId: 'doc-mh-rev-2026',
      statusCode: RECORD_STATUS_CODES.ACTIVE,
      provenance: {
        sourceName: 'Aaple Sarkar RTS Notifications',
        sourceUrl: 'https://aaplesarkar.mahaonline.gov.in/en/Home/RTSActs',
        publishedAt: '2026-08-20',
        retrievedAt: `${referenceDate}T09:00:00Z`,
        reviewedAt: referenceDate,
        documentVersion: '2.0.0',
      },
    },
    {
      id: 'svc-bad-score-record',
      entityType: ENTITY_TYPES.SERVICE,
      schemaVersion: SCHEMA_VERSION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      complianceScore: 92,
      seriesId: 'series-invalid',
      authorityId: 'auth-mh-rts',
      locationId: 'loc-mh-state',
      projectId: 'proj-mh-2026-cycle',
      serviceName: 'Invalid Scored Service',
      serviceCategory: 'Certificates & Revenue',
      documentVersion: '1.0.0',
      effectiveDate: referenceDate,
      timelineDays: 7,
      timelineUnit: 'working_days',
      requiredDocuments: ['ID proof'],
      feeStatement: 'None',
      grievanceRoute: {
        designatedOfficer: 'Officer',
        appellateAuthority: 'Authority',
      },
      legalForce: LEGAL_FORCE_TYPES.ADMINISTRATIVE_CHARTER_TARGET,
      officialOrderDocumentId: 'doc-mh-rev-2026',
      statusCode: RECORD_STATUS_CODES.ACTIVE,
      provenance: {
        sourceName: 'Rejected Example',
        sourceUrl: 'https://example.com/unofficial',
        publishedAt: referenceDate,
        retrievedAt: `${referenceDate}T09:00:00Z`,
        reviewedAt: referenceDate,
        documentVersion: '1.0.0',
      },
    },
  ];
}

export default function ServiceCharterPortal({
  initialState = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
}) {
  const [registryState, setRegistryState] = useState(() => {
    if (initialState) return initialState;
    const loaded = loadPortalState('default').state;
    if (loaded && Array.isArray(loaded.services) && Array.isArray(loaded.documents)) {
      return loaded;
    }
    return createInitialRegistryState();
  });

  const [activeTab, setActiveTab] = useState('registry');
  const [activeRole, setActiveRole] = useState(defaultRole);
  const [announcement, setAnnouncement] = useState('');

  // Search & filter state
  const [query, setQuery] = useState('');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [legalForceFilter, setLegalForceFilter] = useState('all');
  const [includeSuperseded, setIncludeSuperseded] = useState(true);
  const [selectedServiceId, setSelectedServiceId] = useState('svc-mh-income-v2');

  // Version comparison state
  const [baseVersionId, setBaseVersionId] = useState('svc-mh-income-v1');
  const [targetVersionId, setTargetVersionId] = useState('svc-mh-income-v2');

  // Timeline state
  const [timelineIncludePublic, setTimelineIncludePublic] = useState(false);

  // Public correction submission form state
  const [corrTargetId, setCorrTargetId] = useState('svc-dl-domicile-v1');
  const [corrIssueType, setCorrIssueType] = useState('stale_record');
  const [corrSummary, setCorrSummary] = useState('');
  const [corrOfficialUrl, setCorrOfficialUrl] = useState('');
  const [corrOrderRef, setCorrOrderRef] = useState('');
  const [corrSubmitterLabel, setCorrSubmitterLabel] = useState('');
  const [corrFeedback, setCorrFeedback] = useState(null);

  // Editorial ingestion state
  const [ingestionReport, setIngestionReport] = useState(null);
  const [editorialError, setEditorialError] = useState('');

  // Export state
  const [exportFormat, setExportFormat] = useState('json');
  const [exportIncludePublic, setExportIncludePublic] = useState(false);

  useEffect(() => {
    if (!initialState) {
      savePortalState('default', registryState);
    }
  }, [registryState, initialState]);

  const snapshot = useMemo(() => buildRegistrySnapshot(registryState), [registryState]);

  const categories = useMemo(
    () => Array.from(new Set(snapshot.layers.official.services.map((s) => s.serviceCategory))).sort(),
    [snapshot],
  );

  const searchResults = useMemo(
    () =>
      searchRegistry(snapshot, {
        query,
        authorityId: authorityFilter,
        category: categoryFilter,
        status: statusFilter,
        health: healthFilter,
        legalForce: legalForceFilter,
        includeSuperseded,
      }),
    [snapshot, query, authorityFilter, categoryFilter, statusFilter, healthFilter, legalForceFilter, includeSuperseded],
  );

  const comparison = useMemo(
    () => compareServiceVersions(snapshot, baseVersionId, targetVersionId),
    [snapshot, baseVersionId, targetVersionId],
  );

  const traceabilityReport = useMemo(
    () => (selectedServiceId ? buildServiceTraceabilityReport(snapshot, selectedServiceId) : null),
    [snapshot, selectedServiceId],
  );

  const timelineEvents = useMemo(
    () =>
      buildRevisionTimeline(snapshot, {
        includePublicSubmissions: timelineIncludePublic,
        authorityId: authorityFilter,
      }),
    [snapshot, timelineIncludePublic, authorityFilter],
  );

  const exportPreview = useMemo(() => {
    if (exportFormat === 'csv') return exportReferencesCsv(snapshot);
    if (exportFormat === 'text') return exportCitationText(snapshot);
    return exportReferencesJson(snapshot, { includePublicSubmissions: exportIncludePublic });
  }, [snapshot, exportFormat, exportIncludePublic]);

  const healthCounts = snapshot.layers.derived.healthReport.summaryCounts;
  const supersededCount = snapshot.layers.official.services.filter(
    (s) => s.statusCode === RECORD_STATUS_CODES.SUPERSEDED,
  ).length;
  const canViewQueue = canPerformAction(activeRole, PERMISSIONS.VIEW_QUEUE);
  const canTriage = canPerformAction(activeRole, PERMISSIONS.TRIAGE_CORRECTION);
  const canVerify = canPerformAction(activeRole, PERMISSIONS.VERIFY_CORRECTION);
  const canPublish = canPerformAction(activeRole, PERMISSIONS.PUBLISH_OVERLAY);
  const canIngest = canPerformAction(activeRole, PERMISSIONS.INGEST_BATCH);
  const canViewAudit = canPerformAction(activeRole, PERMISSIONS.VIEW_AUDIT_LOG);

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const result = createCorrectionSubmission(
      {
        targetEntityType: ENTITY_TYPES.SERVICE,
        targetId: corrTargetId,
        issueType: corrIssueType,
        summary: corrSummary,
        citedOfficialUrl: corrOfficialUrl,
        citedReferenceNumber: corrOrderRef,
        submittedByLabel: corrSubmitterLabel,
      },
      { actorRole: activeRole, referenceDate: snapshot.referenceDate },
    );

    if (!result.ok) {
      setCorrFeedback({ ok: false, messages: result.errors, findings: [] });
      setAnnouncement('Correction submission rejected. Review validation messages.');
      return;
    }

    setRegistryState((prev) => ({
      ...prev,
      correctionQueue: [result.submission, ...prev.correctionQueue],
      auditLog: [
        {
          id: `audit-corr-${Date.now()}`,
          at: result.submission.submittedAt,
          actorRole: activeRole,
          actorLabel: result.submission.submittedByLabel,
          action: 'public_correction_queued',
          summary: `Queued correction ${result.submission.id} for ${result.submission.targetId} (official record unchanged).`,
        },
        ...prev.auditLog,
      ],
    }));
    setCorrSummary('');
    setCorrOfficialUrl('');
    setCorrOrderRef('');
    setCorrSubmitterLabel('');
    setCorrFeedback({
      ok: true,
      messages: [
        `Submitted to public correction queue (${result.submission.id}). Official registry records remain unchanged pending editorial review.`,
      ],
      findings: result.findings,
    });
    setAnnouncement('Correction submission added to the public queue.');
  }

  function handleCorrectionTransition(submissionId, nextStatus) {
    setEditorialError('');
    try {
      setRegistryState((prev) => {
        const nextQueue = prev.correctionQueue.map((item) => {
          if (item.id !== submissionId) return item;
          return transitionCorrectionStatus(item, nextStatus, {
            actorRole: activeRole,
            actorLabel: ROLE_LABELS[activeRole],
            note: `Status updated by ${ROLE_LABELS[activeRole]} via editorial review panel.`,
            referenceDate: prev.referenceDate,
          });
        });
        return {
          ...prev,
          correctionQueue: nextQueue,
          auditLog: [
            {
              id: `audit-tr-${Date.now()}`,
              at: `${prev.referenceDate}T12:00:00Z`,
              actorRole: activeRole,
              actorLabel: ROLE_LABELS[activeRole],
              action: `correction_transition:${nextStatus}`,
              summary: `Moved ${submissionId} to ${nextStatus}.`,
            },
            ...prev.auditLog,
          ],
        };
      });
      setAnnouncement(`Updated correction item ${submissionId} to ${nextStatus}.`);
    } catch (err) {
      setEditorialError(err.message);
      setAnnouncement(err.message);
    }
  }

  function handleRunSampleIngestion() {
    setEditorialError('');
    try {
      const samplePayload = buildSampleIngestionPayload(snapshot.referenceDate);
      const { nextState, report } = ingestValidatedBatch(registryState, samplePayload, {
        actorRole: activeRole,
        actorLabel: ROLE_LABELS[activeRole],
        referenceDate: snapshot.referenceDate,
      });
      setRegistryState(nextState);
      setIngestionReport(report);
      setAnnouncement('Validated ingestion batch completed.');
    } catch (err) {
      setEditorialError(err.message);
      setAnnouncement(err.message);
    }
  }

  function handleExportDownload() {
    const ext = exportFormat === 'csv' ? 'csv' : exportFormat === 'text' ? 'txt' : 'json';
    const mime =
      exportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : exportFormat === 'text'
          ? 'text/plain;charset=utf-8'
          : 'application/json;charset=utf-8';
    triggerDownload(`service-charter-references-${snapshot.referenceDate}.${ext}`, exportPreview, mime);
    setAnnouncement(`Downloaded ${ext.toUpperCase()} reference export.`);
  }

  function handleResetLocalState() {
    clearPortalState('default');
    setRegistryState(createInitialRegistryState());
    setIngestionReport(null);
    setEditorialError('');
    setCorrFeedback(null);
    setAnnouncement('Reset local portal preview state to seed records.');
  }

  return (
    <div className="section sscp-portal">
      <div className="container">
        <Link to="/learn" className="sscp-back-link">
          ← Back to Learn Tools
        </Link>

        <header className="sscp-header">
          <p className="sscp-kicker">
            Issue #5646 · Schema v{SCHEMA_VERSION} · Reference Date {snapshot.referenceDate}
          </p>
          <h1>Public State Government Service Charter Revision &amp; Department Compliance Disclosure Portal</h1>
          <p className="sscp-lead">
            Versioned registry linking department service standards, official revision notices, effective dates,
            and published compliance disclosures — keeping historical versions accessible and separating official
            sources, derived indexes, and public submissions.
          </p>
        </header>

        <div className="sscp-callout sscp-callout--scope" role="note" aria-label="Out of scope notice">
          <strong>{OUT_OF_SCOPE_NOTICE}</strong>
        </div>

        <div className="sscp-callout sscp-callout--policy" role="note" aria-label="No compliance score policy">
          {NO_SCORE_POLICY_NOTICE}
        </div>

        <div aria-live="polite" className="sscp-sr-only">
          {announcement}
        </div>

        <section className="sscp-metrics-grid" aria-label="Registry record counts (no score inferred)">
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{snapshot.layers.official.services.length}</p>
            <p className="sscp-metric-card__label">Official Service Versions</p>
          </div>
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{supersededCount}</p>
            <p className="sscp-metric-card__label">Historical Superseded Editions</p>
          </div>
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{healthCounts.stale}</p>
            <p className="sscp-metric-card__label">Stale Sources (&gt;180d)</p>
          </div>
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{healthCounts.conflicting}</p>
            <p className="sscp-metric-card__label">Conflicting Documents</p>
          </div>
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{healthCounts.unavailable}</p>
            <p className="sscp-metric-card__label">Unavailable at Source</p>
          </div>
          <div className="sscp-metric-card">
            <p className="sscp-metric-card__value">{snapshot.layers.publicSubmissions.length}</p>
            <p className="sscp-metric-card__label">Public Queue Items</p>
          </div>
        </section>

        <nav className="sscp-tabs" role="tablist" aria-label="Service charter portal sections">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`sscp-tab ${activeTab === tab.id ? 'sscp-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === 'registry' && (
          <div role="tabpanel" aria-label="Registry search and tables">
            <section className="sscp-panel">
              <h2>Cross-Source Search &amp; Filters</h2>
              <p>
                <span className="sscp-badge sscp-badge--official">{DATA_LAYER_LABELS[DATA_LAYERS.OFFICIAL]}</span>
                <span className="sscp-badge sscp-badge--derived">{DATA_LAYER_LABELS[DATA_LAYERS.DERIVED]}</span>
                <span className="sscp-badge sscp-badge--public_submission">
                  {DATA_LAYER_LABELS[DATA_LAYERS.PUBLIC_SUBMISSION]}
                </span>
              </p>

              <div className="sscp-filters">
                <div className="sscp-field">
                  <label htmlFor="sscp-search">Search services, orders, officers, docs</label>
                  <input
                    id="sscp-search"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Income, Sakala, GR-208, Tahsildar..."
                  />
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-auth-filter">Authority / State</label>
                  <select
                    id="sscp-auth-filter"
                    value={authorityFilter}
                    onChange={(e) => setAuthorityFilter(e.target.value)}
                  >
                    <option value="all">All Authorities</option>
                    {snapshot.layers.official.authorities.map((auth) => (
                      <option key={auth.id} value={auth.id}>
                        {auth.stateCode} — {auth.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-category-filter">Service Category</label>
                  <select
                    id="sscp-category-filter"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                  >
                    <option value="all">All Categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-status-filter">Record Lifecycle Status</label>
                  <select
                    id="sscp-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    {Object.values(RECORD_STATUS_CODES).map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-health-filter">Source Health State</label>
                  <select
                    id="sscp-health-filter"
                    value={healthFilter}
                    onChange={(e) => setHealthFilter(e.target.value)}
                  >
                    <option value="all">All Health States</option>
                    {Object.values(HEALTH_STATES).map((state) => (
                      <option key={state} value={state}>
                        {HEALTH_DISPLAY_LABELS[state]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-legal-filter">Legal Force Basis</label>
                  <select
                    id="sscp-legal-filter"
                    value={legalForceFilter}
                    onChange={(e) => setLegalForceFilter(e.target.value)}
                  >
                    <option value="all">All Legal Classifications</option>
                    {Object.values(LEGAL_FORCE_TYPES).map((lf) => (
                      <option key={lf} value={lf}>
                        {LEGAL_FORCE_LABELS[lf]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="sscp-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeSuperseded}
                  onChange={(e) => setIncludeSuperseded(e.target.checked)}
                />
                Include historical superseded versions (keeps older editions accessible)
              </label>

              <div className="sscp-table-wrap">
                <table className="sscp-table">
                  <caption>
                    Official Service Charter Standards ({searchResults.services.length} matching records)
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Service &amp; Version</th>
                      <th scope="col">Authority &amp; Location</th>
                      <th scope="col">Standard Timeline</th>
                      <th scope="col">Status &amp; Source Health</th>
                      <th scope="col">Official Order Trace</th>
                      <th scope="col">Dates (Pub / Reviewed)</th>
                      <th scope="col">Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.services.map(({ officialRecord: svc, derivedContext: ctx }) => (
                      <tr key={svc.id}>
                        <td>
                          <strong>{svc.serviceName}</strong>
                          <div>v{svc.documentVersion}</div>
                          <span className={`sscp-badge sscp-badge--${svc.dataLayer}`}>
                            {svc.dataLayer}
                          </span>
                        </td>
                        <td>
                          <div>{ctx.authorityName}</div>
                          <small>{ctx.locationLabel}</small>
                        </td>
                        <td>
                          {svc.timelineDays} {svc.timelineUnit.replace('_', ' ')}
                          <div>
                            <small>{LEGAL_FORCE_LABELS[svc.legalForce]}</small>
                          </div>
                        </td>
                        <td>
                          <span className={`sscp-badge sscp-badge--${svc.statusCode}`}>
                            {svc.statusCode.toUpperCase()}
                          </span>
                          <span className={`sscp-badge sscp-badge--${ctx.derivedHealth}`}>
                            {HEALTH_DISPLAY_LABELS[ctx.derivedHealth]}
                          </span>
                        </td>
                        <td>
                          <div>{ctx.officialOrderRef}</div>
                          {isOfficialGovUrl(ctx.officialOrderUrl) ? (
                            <a href={ctx.officialOrderUrl} target="_blank" rel="noopener noreferrer">
                              Official Source ↗
                            </a>
                          ) : (
                            <span>Source link unavailable</span>
                          )}
                        </td>
                        <td>
                          <div>Eff: {svc.effectiveDate}</div>
                          <div>Pub: {svc.provenance.publishedAt}</div>
                          <div>Rev: {svc.provenance.reviewedAt}</div>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="sscp-btn"
                            onClick={() => setSelectedServiceId(svc.id)}
                          >
                            Trace
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {traceabilityReport && (
              <section className="sscp-panel" aria-label="Material statement traceability report">
                <h2>
                  Traceability Report: {traceabilityReport.serviceName} v{traceabilityReport.documentVersion}
                </h2>
                <p>
                  <span className="sscp-badge sscp-badge--derived">Derived Traceability Check</span>{' '}
                  All material statements traced:{' '}
                  <strong>{traceabilityReport.allStatementsTraced ? 'Yes' : 'Incomplete'}</strong> · Source health:{' '}
                  <span className={`sscp-badge sscp-badge--${traceabilityReport.derivedHealth}`}>
                    {HEALTH_DISPLAY_LABELS[traceabilityReport.derivedHealth]}
                  </span>
                </p>
                <div className="sscp-table-wrap">
                  <table className="sscp-table">
                    <caption>Every material statement mapped to an official order and review date</caption>
                    <thead>
                      <tr>
                        <th scope="col">Material Statement</th>
                        <th scope="col">Published Value</th>
                        <th scope="col">Order Reference</th>
                        <th scope="col">Published / Retrieved / Reviewed</th>
                      </tr>
                    </thead>
                    <tbody>
                      {traceabilityReport.statements.map((st) => (
                        <tr key={st.label}>
                          <td>{st.label}</td>
                          <td>{st.statement}</td>
                          <td>
                            {st.orderReference || 'UNLINKED'}{' '}
                            {isOfficialGovUrl(st.sourceUrl) && (
                              <a href={st.sourceUrl} target="_blank" rel="noopener noreferrer">
                                ↗
                              </a>
                            )}
                          </td>
                          <td>
                            Pub: {st.publishedAt || '—'} · Ret: {st.retrievedAt || '—'} · Rev: {st.reviewedAt || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="sscp-panel">
              <h2>Official Documents &amp; Raw Compliance Disclosures</h2>
              <p>
                Published disclosure metrics appear verbatim as reported by the issuing department.{' '}
                <strong>No compliance score or ranking is inferred.</strong>
              </p>
              <div className="sscp-table-wrap">
                <table className="sscp-table">
                  <caption>Registered Official Documents ({searchResults.documents.length})</caption>
                  <thead>
                    <tr>
                      <th scope="col">Reference &amp; Title</th>
                      <th scope="col">Kind / Version</th>
                      <th scope="col">Availability &amp; Status</th>
                      <th scope="col">Raw Disclosure Counts (If Published)</th>
                      <th scope="col">Official Link</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResults.documents.map((doc) => (
                      <tr key={doc.id}>
                        <td>
                          <strong>{doc.referenceNumber}</strong>
                          <div>{doc.title}</div>
                          <small>{doc.summary}</small>
                        </td>
                        <td>
                          {doc.documentKind}
                          <div>v{doc.documentVersion}</div>
                        </td>
                        <td>
                          <span className={`sscp-badge sscp-badge--${doc.statusCode}`}>
                            {doc.statusCode.toUpperCase()}
                          </span>
                          <div>Availability: {doc.availability}</div>
                        </td>
                        <td>
                          {doc.disclosureMetricsRaw ? (
                            <div>
                              <div>Period: {doc.disclosureMetricsRaw.reportingPeriod}</div>
                              <div>
                                Reported Received: {doc.disclosureMetricsRaw.applicationsReportedReceived.toLocaleString()}
                              </div>
                              <div>
                                Reported Disposed in Timeline:{' '}
                                {doc.disclosureMetricsRaw.applicationsReportedDisposedWithinStatedTimeline.toLocaleString()}
                              </div>
                              <div>
                                Reported Appeals Pending:{' '}
                                {doc.disclosureMetricsRaw.appealsReportedPending.toLocaleString()}
                              </div>
                            </div>
                          ) : (
                            <span>No numerical disclosure attached</span>
                          )}
                        </td>
                        <td>
                          {isOfficialGovUrl(doc.sourceUrl) && doc.availability !== 'unavailable' ? (
                            <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                              Open Source ↗
                            </a>
                          ) : (
                            <span>Unavailable at source</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'compare' && (
          <div role="tabpanel" aria-label="Service charter version comparison" className="sscp-panel">
            <h2>Compare Charter Versions &amp; Trace Changes</h2>
            <p>
              <span className="sscp-badge sscp-badge--derived">Derived Comparison</span> Historical versions remain
              accessible so citizens and reviewers can verify what changed, when it took effect, and which official
              order authorized it.
            </p>
            <div className="sscp-filters">
              <div className="sscp-field">
                <label htmlFor="sscp-base-version">Base Version (Earlier)</label>
                <select
                  id="sscp-base-version"
                  value={baseVersionId}
                  onChange={(e) => setBaseVersionId(e.target.value)}
                >
                  {snapshot.layers.official.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.serviceName} v{s.documentVersion} ({s.effectiveDate} · {s.statusCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sscp-field">
                <label htmlFor="sscp-target-version">Target Version (Newer / Alternate)</label>
                <select
                  id="sscp-target-version"
                  value={targetVersionId}
                  onChange={(e) => setTargetVersionId(e.target.value)}
                >
                  {snapshot.layers.official.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.serviceName} v{s.documentVersion} ({s.effectiveDate} · {s.statusCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {comparison && (
              <>
                {!comparison.sameSeries && (
                  <div className="sscp-callout sscp-callout--warn">
                    Note: You are comparing records from two different service series.
                  </div>
                )}

                <div className="sscp-table-wrap">
                  <table className="sscp-table">
                    <caption>
                      Detected Revisions: {comparison.base.record.serviceName} v{comparison.base.record.documentVersion} →{' '}
                      {comparison.target.record.serviceName} v{comparison.target.record.documentVersion}
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Field</th>
                        <th scope="col">Base Version</th>
                        <th scope="col">Target Version</th>
                        <th scope="col">Traced Official Order &amp; Review Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.changes.length === 0 ? (
                        <tr>
                          <td colSpan="4">No material differences detected between the selected versions.</td>
                        </tr>
                      ) : (
                        comparison.changes.map((ch) => (
                          <tr key={ch.field}>
                            <td>
                              <strong>{ch.field}</strong>
                            </td>
                            <td>{ch.before}</td>
                            <td>{ch.after}</td>
                            <td>
                              <div>{ch.tracedToOrderRef}</div>
                              <small>Reviewed: {ch.reviewDate}</small>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="sscp-diff-grid">
                  <div className="sscp-panel">
                    <h3>Added Required Documents</h3>
                    <ul>
                      {comparison.documentDiff.addedDocuments.length === 0 ? (
                        <li>None added</li>
                      ) : (
                        comparison.documentDiff.addedDocuments.map((d) => <li key={d}>{d}</li>)
                      )}
                    </ul>
                  </div>
                  <div className="sscp-panel">
                    <h3>Removed Required Documents</h3>
                    <ul>
                      {comparison.documentDiff.removedDocuments.length === 0 ? (
                        <li>None removed</li>
                      ) : (
                        comparison.documentDiff.removedDocuments.map((d) => <li key={d}>{d}</li>)
                      )}
                    </ul>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div role="tabpanel" aria-label="Revision and disclosure timeline" className="sscp-panel">
            <h2>Chronological Revision &amp; Disclosure Timeline</h2>
            <label className="sscp-checkbox-row">
              <input
                type="checkbox"
                checked={timelineIncludePublic}
                onChange={(e) => setTimelineIncludePublic(e.target.checked)}
              />
              Overlay unverified public correction submissions (clearly tagged separately)
            </label>
            <ol className="sscp-timeline">
              {timelineEvents.map((ev) => (
                <li
                  key={ev.id}
                  className={`sscp-timeline__item sscp-timeline__item--${ev.dataLayer}`}
                >
                  <div>
                    <strong>{ev.date}</strong> ·{' '}
                    <span className={`sscp-badge sscp-badge--${ev.dataLayer}`}>
                      {DATA_LAYER_LABELS[ev.dataLayer]}
                    </span>
                    <span className={`sscp-badge sscp-badge--${ev.statusCode}`}>
                      {ev.statusCode}
                    </span>
                  </div>
                  <div>
                    <strong>{ev.title}</strong>
                  </div>
                  <small>
                    {ev.authorityName} · Ref: {ev.reference} · Version: {ev.version}
                    {ev.reviewedAt ? ` · Reviewed: ${ev.reviewedAt}` : ' · Unreviewed public entry'}
                  </small>
                </li>
              ))}
            </ol>
          </div>
        )}

        {activeTab === 'corrections' && (
          <div role="tabpanel" aria-label="Public correction submission workflow" className="sscp-panel">
            <h2>Public Correction Submission Workflow</h2>
            <p>
              <span className="sscp-badge sscp-badge--public_submission">
                {DATA_LAYER_LABELS[DATA_LAYERS.PUBLIC_SUBMISSION]}
              </span>{' '}
              Submissions are queued strictly for editorial review. They <strong>never</strong> modify official
              records directly. Do not submit personal IDs, passwords, OTPs, or file uploads — sensitive patterns are
              automatically redacted.
            </p>

            <form onSubmit={handleCorrectionSubmit} className="sscp-panel">
              <h3>Submit a Correction or Conflict Report</h3>
              <div className="sscp-filters">
                <div className="sscp-field">
                  <label htmlFor="sscp-corr-target">Target Record</label>
                  <select
                    id="sscp-corr-target"
                    value={corrTargetId}
                    onChange={(e) => setCorrTargetId(e.target.value)}
                  >
                    {snapshot.layers.official.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.serviceName} v{s.documentVersion} ({s.id})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-corr-type">Issue Type</label>
                  <select
                    id="sscp-corr-type"
                    value={corrIssueType}
                    onChange={(e) => setCorrIssueType(e.target.value)}
                  >
                    <option value="stale_record">Stale / Outdated Standard</option>
                    <option value="conflicting_standard">Conflicting Official Sources</option>
                    <option value="unavailable_link">Unavailable / Broken Source Link</option>
                    <option value="metadata_correction">Metadata / Order Reference Correction</option>
                  </select>
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-corr-url">Cited Official URL (.gov.in / .nic.in)</label>
                  <input
                    id="sscp-corr-url"
                    type="url"
                    value={corrOfficialUrl}
                    onChange={(e) => setCorrOfficialUrl(e.target.value)}
                    placeholder="https://example.gov.in/order"
                  />
                </div>
                <div className="sscp-field">
                  <label htmlFor="sscp-corr-ref">Official Order / Notification Number</label>
                  <input
                    id="sscp-corr-ref"
                    type="text"
                    value={corrOrderRef}
                    onChange={(e) => setCorrOrderRef(e.target.value)}
                    placeholder="e.g. GAD/RTS/2026/GR-208"
                  />
                </div>
              </div>

              <div className="sscp-field">
                <label htmlFor="sscp-corr-summary">Factual Description of Correction or Conflict</label>
                <textarea
                  id="sscp-corr-summary"
                  rows={3}
                  value={corrSummary}
                  onChange={(e) => setCorrSummary(e.target.value)}
                  placeholder="Describe the discrepancy and cite the official notice date or clause..."
                />
              </div>

              <div className="sscp-field" style={{ marginTop: '0.6rem', maxWidth: '24rem' }}>
                <label htmlFor="sscp-corr-label">Optional Attribution Label (No personal contact details)</label>
                <input
                  id="sscp-corr-label"
                  type="text"
                  value={corrSubmitterLabel}
                  onChange={(e) => setCorrSubmitterLabel(e.target.value)}
                  placeholder="Anonymous Citizen Contributor"
                />
              </div>

              <div className="sscp-actions-row">
                <button type="submit" className="sscp-btn sscp-btn--primary">
                  Submit to Correction Queue
                </button>
              </div>
            </form>

            {corrFeedback && (
              <div
                role="status"
                className={`sscp-callout ${corrFeedback.ok ? 'sscp-callout--scope' : 'sscp-callout--danger'}`}
              >
                {corrFeedback.messages.map((m) => (
                  <p key={m} style={{ margin: '0.2rem 0' }}>
                    {m}
                  </p>
                ))}
                {corrFeedback.findings.length > 0 && (
                  <p style={{ margin: '0.2rem 0' }}>
                    <strong>Privacy Safeguard Active:</strong> Redacted{' '}
                    {corrFeedback.findings.map((f) => `${f.label} (${f.count})`).join(', ')} before storing.
                  </p>
                )}
              </div>
            )}

            <section className="sscp-panel">
              <h3>Current Public Submission Queue ({snapshot.layers.publicSubmissions.length})</h3>
              <p>
                Shown separately from official records. Editorial status transitions are gated by role in Tab 5.
              </p>
              <div className="sscp-table-wrap">
                <table className="sscp-table">
                  <caption>Unverified Public Correction Queue</caption>
                  <thead>
                    <tr>
                      <th scope="col">Queue ID / Target</th>
                      <th scope="col">Issue Type &amp; Summary</th>
                      <th scope="col">Status</th>
                      <th scope="col">Privacy Check</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.layers.publicSubmissions.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.id}</strong>
                          <div>Target: {item.targetId}</div>
                        </td>
                        <td>
                          <div>
                            <strong>{item.issueType}</strong>
                          </div>
                          <div>{item.summary}</div>
                          <small>Order Ref: {item.citedReferenceNumber || '—'}</small>
                        </td>
                        <td>
                          <span className="sscp-badge sscp-badge--public_submission">{item.status}</span>
                        </td>
                        <td>{item.piiRedacted ? 'Sensitive text redacted' : 'Clean'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'editorial' && (
          <div role="tabpanel" aria-label="Role-based editorial review and source health" className="sscp-panel">
            <h2>Role-Based Editorial Review, Ingestion &amp; Source Health</h2>
            <div className="sscp-callout sscp-callout--warn">
              <strong>Local RBAC Preview Boundary:</strong> Switching roles below demonstrates enforced permission
              boundaries for this client preview. Production deployments enforce roles strictly from server-verified
              identity claims, never client-supplied role selectors.
            </div>

            <div className="sscp-filters" style={{ maxWidth: '30rem' }}>
              <div className="sscp-field">
                <label htmlFor="sscp-role-select">Active Preview Role</label>
                <select
                  id="sscp-role-select"
                  value={activeRole}
                  onChange={(e) => {
                    setActiveRole(e.target.value);
                    setEditorialError('');
                  }}
                >
                  {Object.values(ROLES).map((role) => (
                    <option key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {editorialError && (
              <div role="alert" className="sscp-callout sscp-callout--danger">
                {editorialError}
              </div>
            )}

            <section className="sscp-panel">
              <h3>Correction Queue Moderation</h3>
              {!canViewQueue ? (
                <p>
                  Access boundary: Role <strong>{ROLE_LABELS[activeRole]}</strong> cannot moderate the editorial queue.
                  Switch to Reviewer, Editor, or Maintainer to inspect moderation actions.
                </p>
              ) : (
                <div className="sscp-table-wrap">
                  <table className="sscp-table">
                    <caption>Editorial Queue Actions</caption>
                    <thead>
                      <tr>
                        <th scope="col">ID / Target</th>
                        <th scope="col">Current Status</th>
                        <th scope="col">Permitted Editorial Transitions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.layers.publicSubmissions.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <strong>{item.id}</strong> ({item.targetId})
                            <div>{item.summary}</div>
                          </td>
                          <td>{item.status}</td>
                          <td>
                            <div className="sscp-actions-row">
                              {item.status === CORRECTION_STATUSES.PENDING_TRIAGE && (
                                <button
                                  type="button"
                                  className="sscp-btn"
                                  disabled={!canTriage}
                                  onClick={() =>
                                    handleCorrectionTransition(item.id, CORRECTION_STATUSES.UNDER_REVIEW)
                                  }
                                >
                                  Start Review
                                </button>
                              )}
                              {item.status === CORRECTION_STATUSES.UNDER_REVIEW && (
                                <button
                                  type="button"
                                  className="sscp-btn"
                                  disabled={!canVerify}
                                  onClick={() =>
                                    handleCorrectionTransition(item.id, CORRECTION_STATUSES.VERIFIED_FOR_DRAFT)
                                  }
                                >
                                  Verify for Draft
                                </button>
                              )}
                              {item.status === CORRECTION_STATUSES.VERIFIED_FOR_DRAFT && (
                                <button
                                  type="button"
                                  className="sscp-btn sscp-btn--primary"
                                  disabled={!canPublish}
                                  onClick={() =>
                                    handleCorrectionTransition(item.id, CORRECTION_STATUSES.PUBLISHED_TO_OVERLAY)
                                  }
                                >
                                  Publish Overlay
                                </button>
                              )}
                              {!canTriage && !canVerify && !canPublish && (
                                <span>Read-only for {ROLE_LABELS[activeRole]}</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="sscp-panel">
              <h3>Validated Ingestion &amp; Deduplication Check</h3>
              <p>
                Tests a sample batch containing (a) one duplicate official record and (b) one invalid record carrying a
                forbidden <code>complianceScore</code> field and non-government URL.
              </p>
              <div className="sscp-actions-row">
                <button
                  type="button"
                  className="sscp-btn sscp-btn--primary"
                  disabled={!canIngest}
                  onClick={handleRunSampleIngestion}
                >
                  Run Validated Sample Ingestion
                </button>
                <button type="button" className="sscp-btn" onClick={handleResetLocalState}>
                  Reset Local Preview State
                </button>
              </div>
              {!canIngest && (
                <p>
                  <small>
                    Access boundary: <strong>{ROLE_LABELS[activeRole]}</strong> lacks ingestion permission. Requires
                    Registry Editor or Portal Maintainer.
                  </small>
                </p>
              )}
              {ingestionReport && (
                <div className="sscp-callout sscp-callout--scope" role="status">
                  <strong>Ingestion Report:</strong> Accepted {ingestionReport.acceptedCount} · Duplicates skipped:{' '}
                  {ingestionReport.duplicateCount} · Rejected invalid: {ingestionReport.rejectedCount}
                  <ul>
                    {ingestionReport.rejectedRecords.map((r) => (
                      <li key={r.id || r.index}>
                        Rejected <code>{r.id || `row ${r.index}`}</code>: {r.errors.join('; ')}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>

            <section className="sscp-panel">
              <h3>Source Health Checks (No Composite Score)</h3>
              <div className="sscp-table-wrap">
                <table className="sscp-table">
                  <caption>Document Source Health as of {snapshot.referenceDate}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Document Ref</th>
                      <th scope="col">Health State</th>
                      <th scope="col">Review Age (Days)</th>
                      <th scope="col">Health Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.layers.derived.healthReport.checks.map((check) => (
                      <tr key={check.documentId}>
                        <td>
                          <strong>{check.referenceNumber}</strong>
                          <div>{check.title}</div>
                        </td>
                        <td>
                          <span className={`sscp-badge sscp-badge--${check.healthState}`}>
                            {HEALTH_DISPLAY_LABELS[check.healthState]}
                          </span>
                        </td>
                        <td>{Number.isFinite(check.reviewAgeDays) ? check.reviewAgeDays : '—'}</td>
                        <td>{check.reasons.length ? check.reasons.join(' ') : 'Within review window'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {canViewAudit && (
              <section className="sscp-panel">
                <h3>Editorial Audit Trail ({snapshot.auditLog.length} events)</h3>
                <ul>
                  {snapshot.auditLog.slice(0, 12).map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.at}</strong> · {entry.actorRole} ({entry.action}): {entry.summary}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {activeTab === 'governance' && (
          <div role="tabpanel" aria-label="Exportable references and maintainer documentation" className="sscp-panel">
            <h2>Exportable References</h2>
            <div className="sscp-filters" style={{ maxWidth: '30rem' }}>
              <div className="sscp-field">
                <label htmlFor="sscp-export-format">Export Format</label>
                <select
                  id="sscp-export-format"
                  value={exportFormat}
                  onChange={(e) => setExportFormat(e.target.value)}
                >
                  <option value="json">JSON (Provenance Bundle)</option>
                  <option value="csv">CSV (Formula-Injection Safe)</option>
                  <option value="text">Plain-Text Citations</option>
                </select>
              </div>
            </div>
            {exportFormat === 'json' && (
              <label className="sscp-checkbox-row">
                <input
                  type="checkbox"
                  checked={exportIncludePublic}
                  onChange={(e) => setExportIncludePublic(e.target.checked)}
                />
                Include unverified public submissions layer (off by default)
              </label>
            )}
            <div className="sscp-actions-row">
              <button type="button" className="sscp-btn sscp-btn--primary" onClick={handleExportDownload}>
                Download {exportFormat.toUpperCase()} Reference Export
              </button>
            </div>
            <pre className="sscp-export-pre" aria-label="Export preview">
              {exportPreview}
            </pre>

            <h2>Update Frequency, Source Limitations &amp; Ownership</h2>
            <div className="sscp-diff-grid">
              <div className="sscp-panel">
                <h3>Update Frequency</h3>
                <ul>
                  <li>
                    <strong>Charter Editions:</strong> {GOVERNANCE_METADATA.updateFrequency.charterEditions}
                  </li>
                  <li>
                    <strong>Compliance Disclosures:</strong>{' '}
                    {GOVERNANCE_METADATA.updateFrequency.complianceDisclosures}
                  </li>
                  <li>
                    <strong>Source Health Checks:</strong> {GOVERNANCE_METADATA.updateFrequency.sourceHealthChecks}
                  </li>
                  <li>
                    <strong>Correction Queue Triage:</strong>{' '}
                    {GOVERNANCE_METADATA.updateFrequency.correctionQueueTriage}
                  </li>
                </ul>
              </div>
              <div className="sscp-panel">
                <h3>Maintenance Ownership</h3>
                <ul>
                  <li>
                    <strong>Primary Team:</strong> {GOVERNANCE_METADATA.maintenanceOwnership.primaryTeam}
                  </li>
                  <li>
                    <strong>Editorial Review Role:</strong>{' '}
                    {GOVERNANCE_METADATA.maintenanceOwnership.editorialReviewRole}
                  </li>
                  <li>
                    <strong>Schema Owner:</strong> {GOVERNANCE_METADATA.maintenanceOwnership.schemaOwner}
                  </li>
                  <li>
                    <strong>Docs:</strong> <code>{GOVERNANCE_METADATA.maintenanceOwnership.documentationPath}</code>
                  </li>
                </ul>
              </div>
            </div>

            <div className="sscp-panel">
              <h3>Source Limitations</h3>
              <ul>
                {GOVERNANCE_METADATA.sourceLimitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
            </div>

            <div className="sscp-panel">
              <h3>Versioned Schema Inventory (v{SCHEMA_VERSION})</h3>
              <div className="sscp-table-wrap">
                <table className="sscp-table">
                  <caption>All six registered schema entities</caption>
                  <thead>
                    <tr>
                      <th scope="col">Entity Type</th>
                      <th scope="col">Version</th>
                      <th scope="col">Required Fields</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(ENTITY_SCHEMA_DEFINITIONS).map(([entityType, def]) => (
                      <tr key={entityType}>
                        <td>
                          <code>{entityType}</code>
                        </td>
                        <td>{def.schemaVersion}</td>
                        <td>{def.requiredFields.join(', ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
