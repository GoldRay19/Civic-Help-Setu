import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DOCUMENT_TYPE_LABELS,
  GRIEVANCE_STATUS_LABELS,
  HEALTH_LABELS,
  HOSTEL_PROGRAMME_LABELS,
  PROVENANCE,
  PROVENANCE_DESCRIPTIONS,
  PROVENANCE_LABELS,
  RETRIEVAL_STATUS,
  matchJurisdiction,
} from './models.js';
import { AS_OF_DATE, HOSTEL_MESS_DATASET } from './dataset.js';
import {
  buildSourceHealthSummary,
  diffDocumentVersions,
  ingestDocumentBatch,
} from './ingestion.js';
import {
  ALLOWED_EDITORIAL_TRANSITIONS,
  EDITORIAL_STATUS,
  EDITORIAL_STATUS_LABELS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  buildSafeCsvExport,
  buildSafeJsonExport,
  canPerformAction,
  createCorrectionRequest,
  createSanitizedCommunityReport,
  transitionEditorialStatus,
} from './governance.js';
import {
  buildDisclosureTimeline,
  buildEnrichedContractRows,
  buildProvenanceAudit,
  buildSummaryKpis,
  filterContractRows,
} from './explorerEngine.js';
import {
  clearLocalExplorerState,
  loadLocalExplorerState,
  saveLocalExplorerState,
} from './storage.js';
import './explorer.css';

const TABS = [
  { id: 'explorer', label: 'Explorer & Directory' },
  { id: 'comparison', label: 'Comparison Table' },
  { id: 'timeline', label: 'Timeline & Versions' },
  { id: 'health', label: 'Source Health & Ingestion' },
  { id: 'review', label: 'Editorial Review & Corrections' },
  { id: 'privacy', label: 'Privacy, Retention & Exports' },
];

const INITIAL_FILTERS = {
  search: '',
  state: 'all',
  district: 'all',
  authorityId: 'all',
  programmeType: 'all',
  reportingPeriodId: 'all',
  healthStatus: 'all',
  provenance: 'all',
  grievanceStatus: 'all',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return true;
}

export default function HostelMessContractExplorer() {
  const [activeTab, setActiveTab] = useState('explorer');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [timelineAssetId, setTimelineAssetId] = useState('all');
  const [showCommunityInTimeline, setShowCommunityInTimeline] = useState(true);
  const [role, setRole] = useState(ROLES.REVIEWER);
  const [localState, setLocalState] = useState(() => loadLocalExplorerState());
  const [feedback, setFeedback] = useState(null);
  const [exportIncludeCommunity, setExportIncludeCommunity] = useState(false);

  // Community report draft form
  const [commAssetId, setCommAssetId] = useState(HOSTEL_MESS_DATASET.assets[0].id);
  const [commCategory, setCommCategory] = useState('menu_mismatch');
  const [commSummary, setCommSummary] = useState('');
  const [commDate, setCommDate] = useState(AS_OF_DATE);

  // Correction request draft form
  const [corrTargetId, setCorrTargetId] = useState(HOSTEL_MESS_DATASET.documents[0].id);
  const [corrIssueType, setCorrIssueType] = useState('stale_or_missing');
  const [corrDescription, setCorrDescription] = useState('');
  const [corrEvidenceUrl, setCorrEvidenceUrl] = useState('');

  // Jurisdiction matcher inputs
  const [matchState, setMatchState] = useState('Karnataka');
  const [matchDistrict, setMatchDistrict] = useState('Bengaluru Urban');
  const [matchProgramme, setMatchProgramme] = useState('');

  // Sandbox ingestion note
  const [ingestionOutcome, setIngestionOutcome] = useState(null);

  useEffect(() => {
    saveLocalExplorerState(localState);
  }, [localState]);

  const mergedDataset = useMemo(() => {
    const baseDocs = HOSTEL_MESS_DATASET.documents;
    const sandboxDocs = localState.sandboxDocuments || [];
    const docs = sandboxDocs.length > 0 ? sandboxDocs : baseDocs;

    const editorialReviews = [
      ...HOSTEL_MESS_DATASET.editorialReviews,
      ...(localState.correctionRequests || []).map((c) => ({
        id: c.id,
        targetRecordId: c.targetRecordId,
        targetType: 'correction_request',
        category: c.issueType,
        status: c.status,
        summary: c.description,
        evidenceUrl: c.evidenceUrl,
        reviewedByRole: null,
        lastUpdatedDate: c.submittedDate,
        auditTrail: c.auditTrail || [],
      })),
    ].map((item) =>
      localState.editorialOverrides && localState.editorialOverrides[item.id]
        ? localState.editorialOverrides[item.id]
        : item,
    );

    return {
      ...HOSTEL_MESS_DATASET,
      documents: docs,
      communityReports: [
        ...HOSTEL_MESS_DATASET.communityReports,
        ...(localState.communityReports || []),
      ],
      editorialReviews,
    };
  }, [localState]);

  const healthSummary = useMemo(
    () => buildSourceHealthSummary(mergedDataset.documents, AS_OF_DATE),
    [mergedDataset.documents],
  );
  const allRows = useMemo(
    () => buildEnrichedContractRows(mergedDataset, AS_OF_DATE),
    [mergedDataset],
  );
  const filteredRows = useMemo(
    () => filterContractRows(allRows, filters),
    [allRows, filters],
  );
  const kpis = useMemo(
    () => buildSummaryKpis(mergedDataset, healthSummary),
    [mergedDataset, healthSummary],
  );
  const provenanceAudit = useMemo(
    () => buildProvenanceAudit(mergedDataset),
    [mergedDataset],
  );
  const timelineEvents = useMemo(
    () =>
      buildDisclosureTimeline(mergedDataset, {
        assetId: timelineAssetId,
        includeCommunity: showCommunityInTimeline,
      }),
    [mergedDataset, timelineAssetId, showCommunityInTimeline],
  );

  const states = useMemo(
    () => Array.from(new Set(allRows.map((r) => r.state))).sort(),
    [allRows],
  );
  const districts = useMemo(() => {
    const scope = filters.state !== 'all' ? allRows.filter((r) => r.state === filters.state) : allRows;
    return Array.from(new Set(scope.map((r) => r.district))).sort();
  }, [allRows, filters.state]);

  const versionPairs = useMemo(() => {
    const pairs = [];
    mergedDataset.documents.forEach((doc) => {
      if (Array.isArray(doc.archivedHistory) && doc.archivedHistory.length > 0) {
        const previous = doc.archivedHistory[doc.archivedHistory.length - 1];
        const prevFull = mergedDataset.documents.find((d) => d.id === previous.id) || previous;
        pairs.push({
          seriesId: doc.logicalSeriesId,
          previous: prevFull,
          current: doc,
          diffs: diffDocumentVersions(prevFull, doc),
        });
      }
    });
    return pairs;
  }, [mergedDataset.documents]);

  const jurisdictionMatches = useMemo(() => {
    return allRows
      .map((row) => ({
        row,
        match: matchJurisdiction(
          {
            state: row.state,
            district: row.district,
            block: row.block,
            programmeType: row.programmeType,
          },
          {
            state: matchState,
            district: matchDistrict,
            programmeType: matchProgramme,
          },
        ),
      }))
      .filter((entry) => entry.match.matched)
      .sort((a, b) => b.match.score - a.match.score);
  }, [allRows, matchState, matchDistrict, matchProgramme]);

  function handleCommunitySubmit(event) {
    event.preventDefault();
    const res = createSanitizedCommunityReport(
      {
        assetId: commAssetId,
        category: commCategory,
        summary: commSummary,
        observedDate: commDate,
      },
      mergedDataset.assets.map((a) => a.id),
      AS_OF_DATE,
    );
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.errors.join(' ') });
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      communityReports: [...(prev.communityReports || []), res.report],
    }));
    setCommSummary('');
    setFeedback({
      type: 'status',
      text:
        res.redactionsApplied.length > 0
          ? `Community report saved locally (separated from official records) and auto-held after redacting: ${res.redactionsApplied.join(', ')}.`
          : 'Community report saved locally under provenance="community" (isOfficialFinding=false).',
    });
  }

  function handleCorrectionSubmit(event) {
    event.preventDefault();
    const res = createCorrectionRequest(
      {
        targetRecordId: corrTargetId,
        issueType: corrIssueType,
        description: corrDescription,
        evidenceUrl: corrEvidenceUrl,
      },
      AS_OF_DATE,
    );
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.errors.join(' ') });
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      correctionRequests: [...(prev.correctionRequests || []), res.correction],
    }));
    setCorrDescription('');
    setCorrEvidenceUrl('');
    setFeedback({
      type: 'status',
      text:
        res.redactionsApplied.length > 0
          ? `Correction request queued and auto-held after redacting: ${res.redactionsApplied.join(', ')}.`
          : 'Correction request queued for editorial review against official portal records.',
    });
  }

  function handleEditorialTransition(reviewItem, nextStatus) {
    const result = transitionEditorialStatus(
      reviewItem,
      nextStatus,
      role,
      `Reviewed under ${ROLE_LABELS[role]} permission boundary.`,
      AS_OF_DATE,
    );
    if (!result.ok) {
      setFeedback({ type: 'error', text: result.error });
      return;
    }
    setLocalState((prev) => ({
      ...prev,
      editorialOverrides: {
        ...(prev.editorialOverrides || {}),
        [reviewItem.id]: result.review,
      },
    }));
    setFeedback({
      type: 'status',
      text: `Updated "${reviewItem.id}" to ${EDITORIAL_STATUS_LABELS[nextStatus]}.`,
    });
  }

  function handleRunSampleIngestion() {
    if (!canPerformAction(role, 'run_ingestion')) {
      setFeedback({
        type: 'error',
        text: `Role "${ROLE_LABELS[role]}" cannot run ingestion batches. Switch preview role to Disclosure Editor or Maintainer.`,
      });
      return;
    }
    const sampleBatch = [
      // Exact duplicate of existing official record -> should be caught
      { ...mergedDataset.documents.find((d) => d.id === 'doc-ka-y-menu') },
      // Invalid record with forbidden student PII & HTTP url -> should be rejected
      {
        id: 'doc-invalid-pii',
        logicalSeriesId: 'series-invalid',
        documentType: 'inspection_report',
        title: 'Invalid Upload',
        assetId: 'asset-ka-yelahanka',
        authorityId: 'auth-ka-swd',
        provenance: PROVENANCE.OFFICIAL,
        sourceUrl: 'http://insecure.example.com/report',
        studentName: 'Should Be Blocked',
      },
      // Legacy 0.9.0 inspection update superseding doc-tn-g-insp (1.0.0 -> 1.1.0)
      {
        id: 'doc-tn-g-insp-v2',
        schemaVersion: '0.9.0',
        seriesId: 'series-tn-guindy-insp',
        type: 'inspection_report',
        title: 'District Officer Follow-Up Kitchen Verification (v1.1.0)',
        hostelId: 'asset-tn-guindy',
        authorityId: 'auth-tn-bcmbcd',
        period: '2026-Q4',
        layer: PROVENANCE.OFFICIAL,
        publisher: 'TN Backward Classes Welfare Portal',
        url: 'https://bcmbcmw.tn.gov.in/',
        publishDate: '2026-12-20',
        fetchedAt: '2026-12-21T09:00:00Z',
        verifiedDate: '2026-12-21',
        version: '1.1.0',
        summary: 'Follow-up inspection update noting pantry ventilation fan replacement scheduled by PWD.',
        reportedDeficienciesCount: 0,
      },
    ];

    const result = ingestDocumentBatch(mergedDataset.documents, sampleBatch);
    setIngestionOutcome({
      accepted: result.accepted.length,
      superseded: result.superseded.length,
      duplicates: result.duplicates.length,
      rejected: result.rejected.length,
      details: {
        superseded: result.superseded,
        duplicates: result.duplicates,
        rejected: result.rejected,
      },
    });
    if (result.accepted.length > 0) {
      setLocalState((prev) => ({
        ...prev,
        sandboxDocuments: result.documents,
      }));
    }
    setFeedback({
      type: 'status',
      text: `Sample ingestion completed: ${result.accepted.length} accepted (${result.superseded.length} superseded), ${result.duplicates.length} duplicate(s) skipped, ${result.rejected.length} invalid record(s) rejected.`,
    });
  }

  function handleExportCsv() {
    const csv = buildSafeCsvExport(filteredRows);
    triggerDownload(`hostel-mess-disclosures-${AS_OF_DATE}.csv`, csv, 'text/csv;charset=utf-8');
    setFeedback({ type: 'status', text: `Prepared formula-safe CSV export with ${filteredRows.length} row(s).` });
  }

  function handleExportJson() {
    const allowComm = exportIncludeCommunity && canPerformAction(role, 'export_with_community');
    const json = buildSafeJsonExport(mergedDataset, {
      includeCommunity: allowComm,
      role,
    });
    triggerDownload(`hostel-mess-disclosures-${AS_OF_DATE}.json`, json, 'application/json;charset=utf-8');
    setFeedback({
      type: 'status',
      text: allowComm
        ? 'Prepared redacted JSON export including separated community reports.'
        : 'Prepared redacted JSON export (official + derived layers only; community drafts excluded).',
    });
  }

  function handleResetLocalDrafts() {
    clearLocalExplorerState();
    setLocalState({
      schemaVersion: mergedDataset.schemaVersion,
      communityReports: [],
      correctionRequests: [],
      editorialOverrides: {},
      sandboxDocuments: [],
    });
    setIngestionOutcome(null);
    setFeedback({ type: 'status', text: 'Cleared all local browser drafts, overrides, and sandbox ingestion records.' });
  }

  return (
    <main className="hmc-page" aria-labelledby="hmc-page-title">
      <Link to="/learn" className="hmc-breadcrumb">
        ← Back to Civic Learning &amp; Disclosure Tools
      </Link>

      <header className="hmc-header">
        <span className="hmc-kicker">Issue #5631 · Public Disclosure Explorer</span>
        <h1 id="hmc-page-title">
          Public State Student Hostel Mess Contract &amp; Food Service Inspection Disclosure
        </h1>
        <p className="hmc-subtitle">
          Connect published hostel mess contracts, weekly menu obligations, food-service inspection
          summaries, anonymized grievance responses, and authority action notices across state
          welfare departments — with source provenance, checksums, version history, and clear
          separation between official, derived, and community-submitted records.
        </p>
        <div className="hmc-guardrail" role="note" aria-label="Scope and privacy disclaimer">
          <strong>Important Scope &amp; Privacy Notice:</strong> This explorer provides{' '}
          <strong>no</strong> official certification, legal entitlement decision, hygiene rating,
          or automatic government transaction. <strong>Student identities are never published.</strong>{' '}
          Illustrative catalog records reference authentic government portal domains (<code>.gov.in</code> /{' '}
          <code>.nic.in</code>); always verify current notices directly on official portals.
          Evaluation date: <strong>{AS_OF_DATE}</strong>.
        </div>
      </header>

      <section aria-label="Key disclosure metrics" className="hmc-kpi-grid">
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.totalHostels}</div>
          <div className="hmc-kpi-label">Public Hostels Linked</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.activeContracts}</div>
          <div className="hmc-kpi-label">Mess Contracts</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.officialDocuments}</div>
          <div className="hmc-kpi-label">Official Source Docs</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.actionNotices}</div>
          <div className="hmc-kpi-label">Action Notices</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.openConflicts}</div>
          <div className="hmc-kpi-label">Conflicting Claims</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.flaggedHealthRecords}</div>
          <div className="hmc-kpi-label">Flagged Health Items</div>
        </div>
        <div className="hmc-kpi-card">
          <div className="hmc-kpi-value">{kpis.communityReports}</div>
          <div className="hmc-kpi-label">Community Reports</div>
        </div>
      </section>

      <div className="hmc-legend" aria-label="Provenance layer legend">
        <span>Data Layers:</span>
        <span className="hmc-badge hmc-badge-official" title={PROVENANCE_DESCRIPTIONS.official}>
          {PROVENANCE_LABELS.official}
        </span>
        <span className="hmc-badge hmc-badge-derived" title={PROVENANCE_DESCRIPTIONS.derived}>
          {PROVENANCE_LABELS.derived}
        </span>
        <span className="hmc-badge hmc-badge-community" title={PROVENANCE_DESCRIPTIONS.community}>
          {PROVENANCE_LABELS.community}
        </span>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={feedback.type === 'error' ? 'hmc-error-msg' : 'hmc-status-msg'}
        >
          {feedback.text}
        </div>
      )}

      <div role="tablist" aria-label="Explorer sections" className="hmc-tabs" style={{ marginTop: '1rem' }}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`hmc-tab-${tab.id}`}
            aria-controls={`hmc-panel-${tab.id}`}
            aria-selected={activeTab === tab.id}
            className="hmc-tab"
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'explorer' && (
        <section
          role="tabpanel"
          id="hmc-panel-explorer"
          aria-labelledby="hmc-tab-explorer"
          className="hmc-panel"
        >
          <h2>Search &amp; Filter Hostel Mess Disclosures</h2>
          <div className="hmc-filters">
            <div className="hmc-field">
              <label htmlFor="hmc-search">Search hostels, contracts, findings</label>
              <input
                id="hmc-search"
                type="search"
                className="hmc-input"
                placeholder="e.g. Pune, menu, FSSAI, oil"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              />
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-state">State</label>
              <select
                id="hmc-state"
                className="hmc-select"
                value={filters.state}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, state: e.target.value, district: 'all' }))
                }
              >
                <option value="all">All States</option>
                {states.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-district">District</label>
              <select
                id="hmc-district"
                className="hmc-select"
                value={filters.district}
                onChange={(e) => setFilters((prev) => ({ ...prev, district: e.target.value }))}
              >
                <option value="all">All Districts</option>
                {districts.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-programme">Programme Type</label>
              <select
                id="hmc-programme"
                className="hmc-select"
                value={filters.programmeType}
                onChange={(e) => setFilters((prev) => ({ ...prev, programmeType: e.target.value }))}
              >
                <option value="all">All Programmes</option>
                {Object.entries(HOSTEL_PROGRAMME_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-period">Reporting Period</label>
              <select
                id="hmc-period"
                className="hmc-select"
                value={filters.reportingPeriodId}
                onChange={(e) =>
                  setFilters((prev) => ({ ...prev, reportingPeriodId: e.target.value }))
                }
              >
                <option value="all">All Periods</option>
                {mergedDataset.reportingPeriods.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-health">Source Health</label>
              <select
                id="hmc-health"
                className="hmc-select"
                value={filters.healthStatus}
                onChange={(e) => setFilters((prev) => ({ ...prev, healthStatus: e.target.value }))}
              >
                <option value="all">All Health States</option>
                {Object.entries(HEALTH_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field">
              <label htmlFor="hmc-provenance">Data Layer</label>
              <select
                id="hmc-provenance"
                className="hmc-select"
                value={filters.provenance}
                onChange={(e) => setFilters((prev) => ({ ...prev, provenance: e.target.value }))}
              >
                <option value="all">All Layers</option>
                <option value={PROVENANCE.OFFICIAL}>{PROVENANCE_LABELS.official}</option>
                <option value={PROVENANCE.DERIVED}>Records with Derived Conflicts</option>
                <option value={PROVENANCE.COMMUNITY}>With Community Reports</option>
              </select>
            </div>
          </div>

          <div className="hmc-btn-row" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="hmc-btn"
              onClick={() => setFilters(INITIAL_FILTERS)}
            >
              Reset Filters
            </button>
            <span className="hmc-meta">
              Showing <strong>{filteredRows.length}</strong> of {allRows.length} contract records
            </span>
          </div>

          <div className="hmc-card-grid">
            {filteredRows.map((row) => (
              <article key={row.contractId} className="hmc-card">
                <div className="hmc-card-header">
                  <div>
                    <h3>{row.hostelName}</h3>
                    <p className="hmc-meta">
                      {row.district}, {row.state} · {row.programmeLabel}
                    </p>
                  </div>
                  <span className={`hmc-badge hmc-badge-${row.healthStatus}`}>
                    {row.healthLabel}
                  </span>
                </div>

                <div className="hmc-btn-row">
                  <span className="hmc-badge hmc-badge-official">
                    {PROVENANCE_LABELS.official}
                  </span>
                  <span className="hmc-meta">
                    Contract: <code>{row.contractNumber}</code>
                  </span>
                </div>

                <p className="hmc-meta">
                  <strong>Authority:</strong> {row.authorityName} · <strong>Period:</strong>{' '}
                  {row.reportingPeriodId} · <strong>Last Verified:</strong>{' '}
                  {row.lastVerifiedDate || 'missing'}
                </p>

                <p className="hmc-meta">
                  <strong>Meal Rate:</strong>{' '}
                  {row.mealRateInr !== null ? `₹${row.mealRateInr}/student/day` : 'Missing / omitted in extract'} ·{' '}
                  <strong>Meals/Day:</strong> {row.mealsPerDay ?? 'Missing'} ·{' '}
                  <strong>Weekly Menu Published:</strong>{' '}
                  {row.menuObligation?.weeklyRotationPublished ? 'Yes' : 'Not linked'}
                </p>

                <p className="hmc-meta">
                  <strong>Latest Inspection:</strong>{' '}
                  {row.latestInspection
                    ? `${row.latestInspection.inspectionDate} (${row.latestInspection.deficienciesCount ?? 'missing'} deficiencies noted by ${row.latestInspection.inspectingBody})`
                    : 'No inspection record linked'}
                </p>

                <p className="hmc-meta">
                  <strong>Grievance Summary:</strong> {row.grievanceStatusLabel}
                  {row.grievanceResponse?.medianResponseDays !== null &&
                  row.grievanceResponse?.medianResponseDays !== undefined
                    ? ` (median ${row.grievanceResponse.medianResponseDays} days)`
                    : ''}
                </p>

                {row.conflicts.length > 0 && (
                  <div className="hmc-conflict-box" role="note">
                    <span className="hmc-badge hmc-badge-derived" style={{ marginBottom: '0.25rem' }}>
                      {PROVENANCE_LABELS.derived} · Conflict Alert
                    </span>
                    <div>{row.conflicts.map((c) => c.description).join(' ')}</div>
                  </div>
                )}

                <div>
                  <strong style={{ fontSize: '0.8rem' }}>Linked Source Documents:</strong>
                  <ul className="hmc-doc-list">
                    {row.documents.map((doc) => {
                      const docHealth = row.healthByDocId.get(doc.id);
                      return (
                        <li key={doc.id}>
                          <strong>{DOCUMENT_TYPE_LABELS[doc.documentType] || doc.documentType}</strong>{' '}
                          (v{doc.documentVersion}) —{' '}
                          <span className={`hmc-badge hmc-badge-${docHealth?.status || 'healthy'}`}>
                            {docHealth?.label || 'Healthy'}
                          </span>
                          <div className="hmc-meta">
                            Verified: {doc.lastVerifiedDate || 'missing'} ·{' '}
                            {doc.sourceUrl ? (
                              <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                                Official Source ↗
                              </a>
                            ) : (
                              <span>No verifiable HTTPS URL linked</span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {row.communityReports.length > 0 && (
                  <div
                    style={{
                      borderTop: '1px dashed #d97706',
                      paddingTop: '0.5rem',
                    }}
                  >
                    <span className="hmc-badge hmc-badge-community">
                      {PROVENANCE_LABELS.community} ({row.communityReports.length}) — Not Official
                    </span>
                    <ul className="hmc-doc-list">
                      {row.communityReports.map((rep) => (
                        <li key={rep.id}>
                          {rep.observedDate}: {rep.summary} (
                          <em>{EDITORIAL_STATUS_LABELS[rep.editorialStatus] || rep.editorialStatus}</em>)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'comparison' && (
        <section
          role="tabpanel"
          id="hmc-panel-comparison"
          aria-labelledby="hmc-tab-comparison"
          className="hmc-panel"
        >
          <h2>Side-by-Side Contract, Menu, Inspection &amp; Grievance Comparison</h2>
          <p className="hmc-meta" style={{ marginBottom: '0.75rem' }}>
            Factual side-by-side extract of published terms and linked disclosures. No star ratings,
            rankings, or compliance verdicts are computed. Missing, stale, and conflicting records
            remain visibly labeled.
          </p>
          <div className="hmc-table-wrap">
            <table className="hmc-table">
              <caption>Hostel mess contract and food-service inspection comparison table</caption>
              <thead>
                <tr>
                  <th scope="col">Hostel &amp; Jurisdiction</th>
                  <th scope="col">Authority &amp; Period</th>
                  <th scope="col">Contracted Meal Rate</th>
                  <th scope="col">Menu Obligation</th>
                  <th scope="col">Latest Inspection</th>
                  <th scope="col">Grievance &amp; Action</th>
                  <th scope="col">Health &amp; Provenance</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => (
                  <tr key={row.contractId}>
                    <td>
                      <strong>{row.hostelName}</strong>
                      <div className="hmc-meta">
                        {row.district}, {row.state} ({row.facilityCode})
                      </div>
                    </td>
                    <td>
                      {row.authorityShortName}
                      <div className="hmc-meta">{row.reportingPeriodId}</div>
                    </td>
                    <td>
                      {row.mealRateInr !== null ? `₹${row.mealRateInr}/day` : 'Missing'}
                      <div className="hmc-meta">{row.mealsPerDay ?? 'Missing'} meals/day</div>
                    </td>
                    <td>
                      {row.menuObligation?.weeklyRotationPublished ? 'Weekly menu linked' : 'Not linked'}
                      <div className="hmc-meta">
                        {row.menuObligation?.calorieTargetKcal
                          ? `${row.menuObligation.calorieTargetKcal} kcal/day target`
                          : 'Calorie target omitted'}
                      </div>
                    </td>
                    <td>
                      {row.latestInspectionDate || 'Missing'}
                      <div className="hmc-meta">
                        Deficiencies: {row.deficienciesCount ?? 'Missing'}
                      </div>
                    </td>
                    <td>
                      {row.grievanceStatusLabel}
                      <div className="hmc-meta">{row.actionNoticeSummary}</div>
                    </td>
                    <td>
                      <span className={`hmc-badge hmc-badge-${row.healthStatus}`}>
                        {row.healthLabel}
                      </span>
                      <div className="hmc-meta">
                        Verified: {row.lastVerifiedDate || 'missing'}
                        {row.sourceUrl ? (
                          <>
                            {' · '}
                            <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer">
                              Source ↗
                            </a>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'timeline' && (
        <section
          role="tabpanel"
          id="hmc-panel-timeline"
          aria-labelledby="hmc-tab-timeline"
          className="hmc-panel"
        >
          <h2>Chronological Disclosure Timeline &amp; Version History</h2>
          <div className="hmc-filters" style={{ maxWidth: 640 }}>
            <div className="hmc-field">
              <label htmlFor="hmc-tl-hostel">Filter Timeline by Hostel</label>
              <select
                id="hmc-tl-hostel"
                className="hmc-select"
                value={timelineAssetId}
                onChange={(e) => setTimelineAssetId(e.target.value)}
              >
                <option value="all">All Hostels</option>
                {mergedDataset.assets.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div className="hmc-field" style={{ justifyContent: 'flex-end' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <input
                  type="checkbox"
                  checked={showCommunityInTimeline}
                  onChange={(e) => setShowCommunityInTimeline(e.target.checked)}
                />
                Include separated community observations
              </label>
            </div>
          </div>

          <ul className="hmc-timeline">
            {timelineEvents.map((ev) => (
              <li
                key={ev.id}
                className={`hmc-timeline-item ${
                  ev.provenance === PROVENANCE.COMMUNITY ? 'hmc-timeline-item-community' : ''
                }`}
              >
                <div className="hmc-btn-row" style={{ marginBottom: '0.25rem' }}>
                  <strong>{ev.date}</strong>
                  <span className={`hmc-badge hmc-badge-${ev.provenance}`}>
                    {PROVENANCE_LABELS[ev.provenance] || ev.provenance}
                  </span>
                  {ev.version && <span className="hmc-badge hmc-badge-archived">v{ev.version}</span>}
                </div>
                <div>
                  <strong>{ev.title}</strong> — {ev.hostelName}
                </div>
                <p className="hmc-meta">{ev.summary}</p>
                {ev.checksum && (
                  <div className="hmc-meta hmc-code">Checksum: {ev.checksum}</div>
                )}
              </li>
            ))}
          </ul>

          <div style={{ marginTop: '1.5rem' }}>
            <h3>Superseded Document Version Diffs</h3>
            {versionPairs.length === 0 ? (
              <p className="hmc-meta">No superseded document series recorded yet.</p>
            ) : (
              versionPairs.map((pair) => (
                <div key={pair.current.id} className="hmc-card" style={{ marginBottom: '0.75rem' }}>
                  <strong>
                    Series <code>{pair.seriesId}</code>: {pair.previous.id} (v{pair.previous.documentVersion}) →{' '}
                    {pair.current.id} (v{pair.current.documentVersion})
                  </strong>
                  <ul className="hmc-doc-list">
                    {pair.diffs.map((d) => (
                      <li key={d.field}>
                        <code>{d.field}</code>: <em>{String(d.before)}</em> → <strong>{String(d.after)}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {activeTab === 'health' && (
        <section
          role="tabpanel"
          id="hmc-panel-health"
          aria-labelledby="hmc-tab-health"
          className="hmc-panel"
        >
          <h2>Source-Health Monitoring, Jurisdiction Matching &amp; Sandbox Ingestion</h2>
          <div className="hmc-kpi-grid">
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.healthy}</div>
              <div className="hmc-kpi-label">Healthy</div>
            </div>
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.conflicting}</div>
              <div className="hmc-kpi-label">Conflicting</div>
            </div>
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.stale}</div>
              <div className="hmc-kpi-label">Stale (&gt;180d)</div>
            </div>
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.unavailable}</div>
              <div className="hmc-kpi-label">Unavailable / Withdrawn</div>
            </div>
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.missing_provenance}</div>
              <div className="hmc-kpi-label">Missing Provenance</div>
            </div>
            <div className="hmc-kpi-card">
              <div className="hmc-kpi-value">{healthSummary.counts.archived}</div>
              <div className="hmc-kpi-label">Archived Snapshots</div>
            </div>
          </div>

          <p className="hmc-meta" style={{ marginBottom: '0.75rem' }}>
            Provenance completeness across <strong>{provenanceAudit.totalOfficialDocs}</strong> official
            documents: {provenanceAudit.withUrl} with source URL · {provenanceAudit.withTimestamp} with
            retrieval timestamp · {provenanceAudit.withVerifiedDate} with last-verified date ·{' '}
            {provenanceAudit.withChecksum} with deterministic checksum · {provenanceAudit.archivedVersions}{' '}
            archived version snapshot(s).
          </p>

          <div className="hmc-two-col">
            <div className="hmc-card">
              <h3>Jurisdiction Matcher</h3>
              <div className="hmc-field">
                <label htmlFor="hmc-jm-state">State</label>
                <select
                  id="hmc-jm-state"
                  className="hmc-select"
                  value={matchState}
                  onChange={(e) => setMatchState(e.target.value)}
                >
                  {states.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-jm-district">District (optional)</label>
                <input
                  id="hmc-jm-district"
                  className="hmc-input"
                  value={matchDistrict}
                  onChange={(e) => setMatchDistrict(e.target.value)}
                />
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-jm-programme">Programme Type (optional)</label>
                <select
                  id="hmc-jm-programme"
                  className="hmc-select"
                  value={matchProgramme}
                  onChange={(e) => setMatchProgramme(e.target.value)}
                >
                  <option value="">Any Programme</option>
                  {Object.entries(HOSTEL_PROGRAMME_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>{label}</option>
                  ))}
                </select>
              </div>
              <p className="hmc-meta">
                Matched <strong>{jurisdictionMatches.length}</strong> record(s):
              </p>
              <ul className="hmc-doc-list">
                {jurisdictionMatches.map(({ row, match }) => (
                  <li key={row.contractId}>
                    <strong>{row.hostelName}</strong> (score {match.score}, scope: {match.scope}) —{' '}
                    {match.reasons.join(' ')}
                  </li>
                ))}
              </ul>
            </div>

            <div className="hmc-card">
              <h3>Ingestion Validation &amp; Deduplication Demo</h3>
              <p className="hmc-meta">
                Runs a sandbox batch containing 1 exact duplicate, 1 insecure PII-bearing invalid
                record, and 1 legacy <code>v0.9.0</code> update superseding <code>doc-tn-g-insp</code>.
                Requires Editor or Maintainer role.
              </p>
              <div className="hmc-btn-row">
                <button
                  type="button"
                  className="hmc-btn hmc-btn-primary"
                  onClick={handleRunSampleIngestion}
                >
                  Run Sample Ingestion Batch
                </button>
              </div>
              {ingestionOutcome && (
                <div className="hmc-meta">
                  Accepted: <strong>{ingestionOutcome.accepted}</strong> · Superseded:{' '}
                  <strong>{ingestionOutcome.superseded}</strong> · Duplicates:{' '}
                  <strong>{ingestionOutcome.duplicates}</strong> · Rejected:{' '}
                  <strong>{ingestionOutcome.rejected}</strong>
                </div>
              )}
            </div>
          </div>

          {healthSummary.conflicts.length > 0 && (
            <div style={{ marginTop: '1rem' }}>
              <h3>Active Cross-Source Conflicts</h3>
              {healthSummary.conflicts.map((conflict) => (
                <div key={conflict.id} className="hmc-conflict-box" style={{ marginBottom: '0.5rem' }}>
                  <strong>{conflict.field}</strong> ({conflict.reportingPeriodId}):{' '}
                  {conflict.description} Sources: <code>{conflict.documentIds.join(', ')}</code>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {activeTab === 'review' && (
        <section
          role="tabpanel"
          id="hmc-panel-review"
          aria-labelledby="hmc-tab-review"
          className="hmc-panel"
        >
          <h2>Editorial Review Queue, Community Reports &amp; Correction Workflow</h2>

          <div className="hmc-field" style={{ maxWidth: 320, marginBottom: '1rem' }}>
            <label htmlFor="hmc-role-select">
              Preview Permission Role (client-side boundary demo)
            </label>
            <select
              id="hmc-role-select"
              className="hmc-select"
              value={role}
              onChange={(e) => setRole(e.target.value)}
            >
              {Object.entries(ROLE_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </select>
          </div>

          <div className="hmc-two-col" style={{ marginBottom: '1.25rem' }}>
            <form className="hmc-card" onSubmit={handleCommunitySubmit}>
              <h3>Submit Sanitized Community Report</h3>
              <p className="hmc-meta">
                Stored separately as <strong>Community-Submitted</strong> (<code>isOfficialFinding: false</code>).
                Names, roll/room numbers, phone, email, Aadhaar, and PAN are automatically redacted.
              </p>
              <div className="hmc-field">
                <label htmlFor="hmc-comm-hostel">Hostel</label>
                <select
                  id="hmc-comm-hostel"
                  className="hmc-select"
                  value={commAssetId}
                  onChange={(e) => setCommAssetId(e.target.value)}
                >
                  {mergedDataset.assets.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-comm-cat">Observation Category</label>
                <select
                  id="hmc-comm-cat"
                  className="hmc-select"
                  value={commCategory}
                  onChange={(e) => setCommCategory(e.target.value)}
                >
                  <option value="menu_mismatch">Menu mismatch vs posted schedule</option>
                  <option value="hygiene_observation">Kitchen / dining hygiene observation</option>
                  <option value="drinking_water">Drinking water quality or availability</option>
                  <option value="meal_timing">Meal timing irregularity</option>
                  <option value="grievance_delay">Delayed grievance response</option>
                  <option value="other">Other factual observation</option>
                </select>
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-comm-date">Observed Date</label>
                <input
                  id="hmc-comm-date"
                  type="date"
                  className="hmc-input"
                  value={commDate}
                  onChange={(e) => setCommDate(e.target.value)}
                />
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-comm-summary">Observation Summary (do not enter student identities)</label>
                <textarea
                  id="hmc-comm-summary"
                  className="hmc-textarea"
                  placeholder="Describe the factual observation (min. 15 characters)..."
                  value={commSummary}
                  onChange={(e) => setCommSummary(e.target.value)}
                />
              </div>
              <button type="submit" className="hmc-btn hmc-btn-primary">
                Save Community Draft Locally
              </button>
            </form>

            <form className="hmc-card" onSubmit={handleCorrectionSubmit}>
              <h3>Request a Record Correction</h3>
              <p className="hmc-meta">
                Flag stale links, contradictory official numbers, missing documents, or sensitive
                disclosures requiring editorial review.
              </p>
              <div className="hmc-field">
                <label htmlFor="hmc-corr-target">Target Record ID</label>
                <select
                  id="hmc-corr-target"
                  className="hmc-select"
                  value={corrTargetId}
                  onChange={(e) => setCorrTargetId(e.target.value)}
                >
                  {mergedDataset.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.id} — {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-corr-type">Issue Type</label>
                <select
                  id="hmc-corr-type"
                  className="hmc-select"
                  value={corrIssueType}
                  onChange={(e) => setCorrIssueType(e.target.value)}
                >
                  <option value="stale_or_missing">Stale or Missing Official Update</option>
                  <option value="contradiction">Contradiction Between Sources</option>
                  <option value="sensitive_disclosure">Sensitive Disclosure / PII Risk</option>
                  <option value="broken_link">Broken Source URL</option>
                </select>
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-corr-url">Official HTTPS Source URL (optional)</label>
                <input
                  id="hmc-corr-url"
                  type="url"
                  className="hmc-input"
                  placeholder="https://example.gov.in/..."
                  value={corrEvidenceUrl}
                  onChange={(e) => setCorrEvidenceUrl(e.target.value)}
                />
              </div>
              <div className="hmc-field">
                <label htmlFor="hmc-corr-desc">Discrepancy Description</label>
                <textarea
                  id="hmc-corr-desc"
                  className="hmc-textarea"
                  placeholder="Explain what should be verified or corrected (min. 15 characters)..."
                  value={corrDescription}
                  onChange={(e) => setCorrDescription(e.target.value)}
                />
              </div>
              <button type="submit" className="hmc-btn hmc-btn-primary">
                Queue Correction Request
              </button>
            </form>
          </div>

          <h3>Editorial Review Queue ({mergedDataset.editorialReviews.length})</h3>
          <div className="hmc-card-grid">
            {mergedDataset.editorialReviews.map((item) => {
              const allowedNext = ALLOWED_EDITORIAL_TRANSITIONS[item.status] || [];
              return (
                <article key={item.id} className="hmc-card">
                  <div className="hmc-card-header">
                    <div>
                      <strong>{item.id}</strong>
                      <div className="hmc-meta">
                        Target: <code>{item.targetRecordId}</code> · {item.category}
                      </div>
                    </div>
                    <span className="hmc-badge hmc-badge-derived">
                      {EDITORIAL_STATUS_LABELS[item.status] || item.status}
                    </span>
                  </div>
                  <p className="hmc-meta">{item.summary}</p>
                  {canPerformAction(role, 'triage_review') && allowedNext.length > 0 ? (
                    <div className="hmc-btn-row">
                      {allowedNext.slice(0, 3).map((status) => (
                        <button
                          key={status}
                          type="button"
                          className="hmc-btn"
                          onClick={() => handleEditorialTransition(item, status)}
                        >
                          Mark: {EDITORIAL_STATUS_LABELS[status]}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="hmc-meta">
                      {item.status === EDITORIAL_STATUS.WITHDRAWN
                        ? 'Terminal state: withdrawn.'
                        : 'Switch role to Editorial Reviewer, Editor, or Maintainer to triage.'}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'privacy' && (
        <section
          role="tabpanel"
          id="hmc-panel-privacy"
          aria-labelledby="hmc-tab-privacy"
          className="hmc-panel"
        >
          <h2>Privacy, Security, Retention &amp; Accessible Exports</h2>

          <div className="hmc-two-col" style={{ marginBottom: '1rem' }}>
            <div className="hmc-card">
              <h3>Privacy Safeguards</h3>
              <ul className="hmc-doc-list">
                {RETENTION_POLICY.privacyRules.map((rule) => (
                  <li key={rule}>{rule}</li>
                ))}
              </ul>
            </div>
            <div className="hmc-card">
              <h3>Security Controls</h3>
              <ul className="hmc-doc-list">
                {RETENTION_POLICY.securityControls.map((ctrl) => (
                  <li key={ctrl}>{ctrl}</li>
                ))}
              </ul>
            </div>
          </div>

          <h3>Retention Schedule</h3>
          <p className="hmc-meta" style={{ marginBottom: '0.5rem' }}>
            Storage scope: {RETENTION_POLICY.storageScope} (key: <code>{RETENTION_POLICY.storageKey}</code>)
          </p>
          <div className="hmc-table-wrap" style={{ marginBottom: '1rem' }}>
            <table className="hmc-table">
              <caption>Data retention schedule</caption>
              <thead>
                <tr>
                  <th scope="col">Data Class</th>
                  <th scope="col">Retention Window</th>
                  <th scope="col">Governance Basis</th>
                </tr>
              </thead>
              <tbody>
                {RETENTION_POLICY.schedules.map((row) => (
                  <tr key={row.dataClass}>
                    <td>{row.dataClass}</td>
                    <td>{row.retention}</td>
                    <td>{row.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="hmc-card">
            <h3>Accessible Exports</h3>
            <p className="hmc-meta">
              CSV exports neutralize formula injection. JSON exports strip forbidden PII and
              unsupported verdict keys and exclude unverified community reports by default.
            </p>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem' }}>
              <input
                type="checkbox"
                checked={exportIncludeCommunity}
                disabled={!canPerformAction(role, 'export_with_community')}
                onChange={(e) => setExportIncludeCommunity(e.target.checked)}
              />
              Include separated community reports in JSON export (requires Editor or Maintainer role)
            </label>
            <div className="hmc-btn-row">
              <button type="button" className="hmc-btn hmc-btn-primary" onClick={handleExportCsv}>
                Download CSV Comparison
              </button>
              <button type="button" className="hmc-btn hmc-btn-primary" onClick={handleExportJson}>
                Download Redacted JSON
              </button>
              <button
                type="button"
                className="hmc-btn"
                onClick={() => typeof window !== 'undefined' && window.print()}
              >
                Print View
              </button>
              <button type="button" className="hmc-btn hmc-btn-danger" onClick={handleResetLocalDrafts}>
                Clear Local Drafts
              </button>
            </div>
          </div>

          <p className="hmc-meta" style={{ marginTop: '0.75rem' }}>
            Active retrieval statuses tracked:{' '}
            {Object.values(RETRIEVAL_STATUS).join(', ')}.
          </p>
        </section>
      )}
    </main>
  );
}
