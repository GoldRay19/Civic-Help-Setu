import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { safeHttpUrl } from '../../utils/safeContent.js';
import { createInitialAnalyzerDataset } from './dataset.js';
import {
  ALLOWED_REVIEW_TRANSITIONS,
  createCommunitySubmission,
  ingestRuleRecords,
  transitionEditorialReview,
} from './ingestion.js';
import {
  PERMISSIONS,
  RETENTION_POLICY,
  ROLES,
  ROLE_LABELS,
  canPerformAction,
} from './privacy.js';
import {
  analyzeApplicantTransition,
  buildAnalyzerSnapshot,
  buildImmutableTimeline,
  buildLowBandwidthDigest,
  compareRuleVersions,
  exportAnalyzerCsv,
  exportAnalyzerJson,
  exportComparisonSummaryText,
  searchAmendments,
} from './analyzerEngine.js';
import {
  APPLICANT_COHORTS,
  APPLICANT_COHORT_LABELS,
  DATA_LAYERS,
  DATA_LAYER_META,
  GOVERNANCE_METADATA,
  HEALTH_STATES,
  HEALTH_STATE_LABELS,
  OUT_OF_SCOPE_NOTICE,
  SCHEMA_VERSION,
} from './schemas.js';
import {
  STORAGE_KEY,
  clearWorkspaceOverlay,
  createEmptyWorkspaceOverlay,
  loadWorkspaceOverlay,
  saveWorkspaceOverlay,
} from './storage.js';
import './analyzer.css';

const TABS = [
  { id: 'amendments', label: '1. Amendments & Search' },
  { id: 'compare', label: '2. Rule Version Diff' },
  { id: 'transition', label: '3. Applicant Transition' },
  { id: 'health', label: '4. Source Health & Ingestion' },
  { id: 'editorial', label: '5. Editorial & Community' },
  { id: 'governance', label: '6. Exports & Schemas' },
];

function detectSaveDataPreference() {
  if (typeof navigator === 'undefined') return false;
  return Boolean(navigator.connection && navigator.connection.saveData);
}

function triggerTextDownload(filename, content, mimeType) {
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
    <span className={`swra-badge swra-badge--${meta.id}`} title={meta.description}>
      {meta.label}
    </span>
  );
}

function HealthBadge({ state }) {
  const label = HEALTH_STATE_LABELS[state] || state;
  return <span className={`swra-badge swra-badge--${state}`}>{label}</span>;
}

function SafeGovLink({ url, label }) {
  const safe = safeHttpUrl(url);
  if (!safe) return <span>Unavailable URL</span>;
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe}
    </a>
  );
}

function CitationBlock({ citation, titlePrefix = 'Source' }) {
  if (!citation) return null;
  return (
    <div className="swra-details">
      <p>
        <strong>{titlePrefix}:</strong> {citation.referenceNumber} — {citation.title}
      </p>
      <p>
        <strong>Last Verified:</strong> {citation.lastVerifiedDate || 'Unverified'} |{' '}
        <strong>Published:</strong> {citation.publishedAt || 'Unknown'} |{' '}
        <strong>Availability:</strong> {citation.availability}
      </p>
      <p>
        <strong>Official URL:</strong> <SafeGovLink url={citation.sourceUrl} />
      </p>
      {citation.note && <p>{citation.note}</p>}
    </div>
  );
}

function buildSampleAdapterPayloads(referenceDate) {
  return {
    gazette: [
      {
        id: 'doc-mh-corrigendum-2026',
        orderNumber: 'GR-SGY-2026/CORR-142/SJSA',
        title: 'Maharashtra Sanjay Gandhi Niradhar DBT Seeding Grace Extension Notice',
        authorityId: 'auth-mh-sjsa',
        jurisdictionId: 'jur-mh-state',
        gazetteDate: '2026-12-19',
        effectiveDate: '2026-12-20',
        lastVerifiedDate: referenceDate,
        portalUrl: 'https://sjsa.maharashtra.gov.in/en/scheme-category/special-assistance',
        version: '2.1.0',
        sourceName: 'Maharashtra SJSA Gazette Feed',
      },
      {
        id: 'doc-bad-pii-rejected',
        orderNumber: 'UNOFFICIAL-01',
        title: 'Rejected Test Record With Sensitive Field',
        authorityId: 'auth-mh-sjsa',
        jurisdictionId: 'jur-mh-state',
        gazetteDate: referenceDate,
        portalUrl: 'https://unofficial-mirror.example.com/doc',
        aadhaarNumber: '1234-5678-9012',
      },
    ],
    portalRule: [
      {
        id: 'rv-mh-sjsa-v3',
        schemeId: 'scheme-mh-niradhar',
        seriesId: 'series-mh-sjsa-niradhar',
        versionNumber: 3,
        versionCode: 'v2.1.0 (2026 Corrigendum)',
        documentId: 'doc-mh-corrigendum-2026',
        authorityId: 'auth-mh-sjsa',
        jurisdictionId: 'jur-mh-state',
        effectiveDate: '2026-12-20',
        publishedAt: '2026-12-19',
        lastVerifiedDate: referenceDate,
        supersedesVersionId: 'rv-mh-sjsa-v2',
        incomeCeilingInr: 50000,
        benefitAmountInr: 1500,
        eligibilityCriteria: [
          'Annual family income <= Rs. 50,000',
          'Maharashtra resident >= 15 years',
          'DBT grace window extended for pending pre-cutoff applicants through 2027-03-31',
        ],
        requiredDocuments: [
          'Tehsildar Income Certificate',
          'Domicile / Residence Proof',
          'Digital Jeevan Pramaan OR Ward/Gram Sevak Attestation',
        ],
        applicationDeadlineRule: 'Extended grace period until 2027-03-31 per GR-SGY-2026/CORR-142/SJSA.',
        sourceUrl: 'https://sjsa.maharashtra.gov.in/en/scheme-category/special-assistance',
      },
    ],
  };
}

export default function StateWelfareRuleAmendmentAnalyzer({
  initialDataset = null,
  defaultRole = ROLES.PUBLIC_VIEWER,
}) {
  const [seedDataset] = useState(() => initialDataset || createInitialAnalyzerDataset());
  const [overlay, setOverlay] = useState(() =>
    initialDataset
      ? createEmptyWorkspaceOverlay()
      : {
          ...loadWorkspaceOverlay(),
          lowBandwidthMode: loadWorkspaceOverlay().lowBandwidthMode || detectSaveDataPreference(),
        },
  );
  const [ingestedDataset, setIngestedDataset] = useState(seedDataset);
  const [activeTab, setActiveTab] = useState('amendments');
  const [activeRole, setActiveRole] = useState(defaultRole);
  const [announcement, setAnnouncement] = useState('');

  // Filters
  const [query, setQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');
  const [cohortFilter, setCohortFilter] = useState('all');
  const [includeHistorical, setIncludeHistorical] = useState(true);

  // Version Diff controls
  const [selectedAmendmentId, setSelectedAmendmentId] = useState(
    seedDataset.amendments[0]?.id || 'amend-mh-niradhar-2026',
  );
  const [baseVersionId, setBaseVersionId] = useState('rv-mh-sjsa-v1');
  const [targetVersionId, setTargetVersionId] = useState('rv-mh-sjsa-v2');

  // Applicant Transition Analyzer controls (no personal details requested)
  const [transAmendmentId, setTransAmendmentId] = useState(
    seedDataset.amendments[0]?.id || 'amend-mh-niradhar-2026',
  );
  const [transCohort, setTransCohort] = useState(APPLICANT_COHORTS.PENDING_PRE_CUTOFF);
  const [transAppDate, setTransAppDate] = useState('2026-06-15');
  const [transStateCode, setTransStateCode] = useState('MH');
  const [transDistrict, setTransDistrict] = useState('');
  const [transUrbanRural, setTransUrbanRural] = useState('all');

  // Community Submission form
  const [commTargetId, setCommTargetId] = useState(
    seedDataset.amendments[0]?.id || 'amend-mh-niradhar-2026',
  );
  const [commSummary, setCommSummary] = useState('');
  const [commGovUrl, setCommGovUrl] = useState('');
  const [commFeedback, setCommFeedback] = useState(null);

  // Ingestion & Export state
  const [ingestionReport, setIngestionReport] = useState(null);
  const [editorialError, setEditorialError] = useState('');
  const [exportFormat, setExportFormat] = useState('json');
  const [exportIncludeCommunity, setExportIncludeCommunity] = useState(false);

  const effectiveDataset = useMemo(() => {
    const mergedReviews = (ingestedDataset.editorialReviews || []).map(
      (rev) => overlay.reviewOverrides[rev.id] || rev,
    );
    return {
      ...ingestedDataset,
      communitySubmissions: [
        ...(ingestedDataset.communitySubmissions || []),
        ...(overlay.communitySubmissions || []),
      ],
      editorialReviews: mergedReviews,
      auditLog: [...(overlay.customAuditEntries || []), ...(ingestedDataset.auditLog || [])],
    };
  }, [ingestedDataset, overlay]);

  useEffect(() => {
    if (!initialDataset) {
      saveWorkspaceOverlay(overlay);
    }
  }, [overlay, initialDataset]);

  const snapshot = useMemo(() => buildAnalyzerSnapshot(effectiveDataset), [effectiveDataset]);

  const filteredAmendments = useMemo(
    () =>
      searchAmendments(snapshot, {
        query,
        stateCode: stateFilter,
        category: categoryFilter,
        healthState: healthFilter,
        cohort: cohortFilter,
        includeHistorical,
      }),
    [snapshot, query, stateFilter, categoryFilter, healthFilter, cohortFilter, includeHistorical],
  );

  const comparison = useMemo(
    () => compareRuleVersions(snapshot, baseVersionId, targetVersionId),
    [snapshot, baseVersionId, targetVersionId],
  );

  const transitionAnalysis = useMemo(
    () =>
      analyzeApplicantTransition(snapshot, {
        amendmentId: transAmendmentId,
        applicantCohort: transCohort,
        applicationDate: transAppDate,
        stateCode: transStateCode,
        district: transDistrict,
        urbanRuralType: transUrbanRural,
      }),
    [snapshot, transAmendmentId, transCohort, transAppDate, transStateCode, transDistrict, transUrbanRural],
  );

  const timelineEvents = useMemo(
    () => buildImmutableTimeline(snapshot, { stateCode: stateFilter, includeCommunity: false }),
    [snapshot, stateFilter],
  );

  const lowBandwidthDigest = useMemo(
    () => buildLowBandwidthDigest(snapshot, comparison, transitionAnalysis),
    [snapshot, comparison, transitionAnalysis],
  );

  const exportText = useMemo(() => {
    if (exportFormat === 'csv') return exportAnalyzerCsv(snapshot);
    if (exportFormat === 'text') return exportComparisonSummaryText(comparison, transitionAnalysis);
    return exportAnalyzerJson(snapshot, { includeCommunity: exportIncludeCommunity });
  }, [snapshot, exportFormat, exportIncludeCommunity, comparison, transitionAnalysis]);

  const categories = useMemo(
    () => Array.from(new Set(snapshot.layers.official.schemes.map((s) => s.category))).sort(),
    [snapshot],
  );

  const healthCounts = snapshot.layers.derived.healthReport.summaryCounts;
  const canTriage = canPerformAction(activeRole, PERMISSIONS.TRIAGE_REVIEW);
  const canVerify = canPerformAction(activeRole, PERMISSIONS.VERIFY_AMENDMENT);
  const canIngest = canPerformAction(activeRole, PERMISSIONS.INGEST_RECORDS);
  const canViewAudit = canPerformAction(activeRole, PERMISSIONS.VIEW_AUDIT_TRAIL);

  function handleSelectAmendmentForDiff(amend) {
    setSelectedAmendmentId(amend.id);
    setBaseVersionId(amend.baseRuleVersionId);
    setTargetVersionId(amend.targetRuleVersionId);
    setActiveTab('compare');
    setAnnouncement(`Loaded comparison for ${amend.amendmentTitle}.`);
  }

  function handleSelectAmendmentForTransition(amend, stateCode) {
    setTransAmendmentId(amend.id);
    setTransStateCode(stateCode);
    setTransDistrict('');
    setActiveTab('transition');
    setAnnouncement(`Opened applicant transition analyzer for ${amend.amendmentTitle}.`);
  }

  function handleCommunitySubmit(event) {
    event.preventDefault();
    const targetAmend = snapshot.layers.official.amendments.find((a) => a.id === commTargetId);
    const targetJur = targetAmend
      ? snapshot.maps.jurisdictionById.get(targetAmend.jurisdictionId)
      : null;

    const result = createCommunitySubmission(
      {
        targetAmendmentId: commTargetId,
        stateCode: targetJur?.stateCode || '',
        summary: commSummary,
        citedOfficialUrl: commGovUrl,
      },
      { referenceDate: snapshot.referenceDate },
    );

    if (!result.ok) {
      setCommFeedback({ ok: false, messages: result.errors });
      setAnnouncement('Community note rejected. Review validation feedback.');
      return;
    }

    setOverlay((prev) => ({
      ...prev,
      communitySubmissions: [result.submission, ...prev.communitySubmissions],
      customAuditEntries: [
        {
          id: `audit-comm-${result.submission.id}`,
          at: result.submission.submittedAt,
          actorRole: activeRole,
          actorLabel: ROLE_LABELS[activeRole],
          action: 'community_submission_isolated',
          summary: `Logged unverified community submission ${result.submission.id} (official rules unchanged).`,
        },
        ...prev.customAuditEntries,
      ],
    }));
    setCommSummary('');
    setCommGovUrl('');
    setCommFeedback({
      ok: true,
      messages: [
        `Saved unverified community note (${result.submission.id}) in isolated community layer.`,
        ...(result.findings.length > 0
          ? [`Sensitive identifiers automatically redacted: ${result.findings.join(', ')}.`]
          : []),
      ],
    });
    setAnnouncement('Community note logged in isolated queue.');
  }

  function handleReviewTransition(reviewItem, nextStatus) {
    setEditorialError('');
    try {
      const updated = transitionEditorialReview(reviewItem, nextStatus, {
        actorRole: activeRole,
        note: `Updated by ${ROLE_LABELS[activeRole]} in editorial review queue.`,
        referenceDate: snapshot.referenceDate,
      });
      setOverlay((prev) => ({
        ...prev,
        reviewOverrides: {
          ...prev.reviewOverrides,
          [reviewItem.id]: updated,
        },
        customAuditEntries: [
          {
            id: `audit-rev-${reviewItem.id}-${Date.now()}`,
            at: `${snapshot.referenceDate}T12:00:00Z`,
            actorRole: activeRole,
            actorLabel: ROLE_LABELS[activeRole],
            action: `editorial_review:${nextStatus}`,
            summary: `Moved ${reviewItem.id} to ${nextStatus}.`,
          },
          ...prev.customAuditEntries,
        ],
      }));
      setAnnouncement(`Editorial review ${reviewItem.id} moved to ${nextStatus}.`);
    } catch (err) {
      setEditorialError(err.message);
      setAnnouncement(err.message);
    }
  }

  function handleRunAdapterDemo() {
    setEditorialError('');
    try {
      const samples = buildSampleAdapterPayloads(snapshot.referenceDate);
      const step1 = ingestRuleRecords(ingestedDataset, samples.gazette, {
        actorRole: activeRole,
        actorLabel: ROLE_LABELS[activeRole],
        referenceDate: snapshot.referenceDate,
        adapterType: 'gazette_notice',
      });
      const step2 = ingestRuleRecords(step1.nextState, samples.portalRule, {
        actorRole: activeRole,
        actorLabel: ROLE_LABELS[activeRole],
        referenceDate: snapshot.referenceDate,
        adapterType: 'portal_rule',
      });
      setIngestedDataset(step2.nextState);
      setIngestionReport({
        acceptedIds: [...step1.report.acceptedIds, ...step2.report.acceptedIds],
        duplicates: [...step1.report.duplicates, ...step2.report.duplicates],
        rejectedRecords: [...step1.report.rejectedRecords, ...step2.report.rejectedRecords],
      });
      setAnnouncement('Ran gazette and portal rule ingestion adapters with deduplication and validation.');
    } catch (err) {
      setEditorialError(err.message);
      setAnnouncement(err.message);
    }
  }

  function handleDownloadExport() {
    const ext = exportFormat === 'csv' ? 'csv' : exportFormat === 'text' ? 'txt' : 'json';
    const mime =
      exportFormat === 'csv'
        ? 'text/csv;charset=utf-8'
        : exportFormat === 'text'
          ? 'text/plain;charset=utf-8'
          : 'application/json;charset=utf-8';
    triggerTextDownload(`welfare-amendment-analysis-${snapshot.referenceDate}.${ext}`, exportText, mime);
    setAnnouncement(`Downloaded ${ext.toUpperCase()} export.`);
  }

  function handleResetWorkspace() {
    clearWorkspaceOverlay();
    setOverlay(createEmptyWorkspaceOverlay());
    setIngestedDataset(seedDataset);
    setIngestionReport(null);
    setCommFeedback(null);
    setEditorialError('');
    setAnnouncement('Reset local workspace overlay and restored baseline reference dataset.');
  }

  return (
    <div className={`section swra-root ${overlay.lowBandwidthMode ? 'swra-low-bandwidth' : ''}`}>
      <div className="container">
        <Link to="/learn" className="swra-back">
          ← Back to Learn Tools
        </Link>

        <header className="swra-header">
          <div className="swra-header-row">
            <div>
              <p className="swra-kicker">
                Issue #5600 · Schema v{SCHEMA_VERSION} · Reference Date {snapshot.referenceDate}
              </p>
              <h1>State Welfare Scheme Rule Amendment Impact &amp; Applicant Transition Analyzer</h1>
            </div>
            <div className="swra-toolbar">
              <button
                type="button"
                className={`swra-btn ${overlay.lowBandwidthMode ? 'swra-btn--pressed' : ''}`}
                aria-pressed={overlay.lowBandwidthMode}
                onClick={() =>
                  setOverlay((prev) => ({ ...prev, lowBandwidthMode: !prev.lowBandwidthMode }))
                }
              >
                {overlay.lowBandwidthMode ? 'Low-Bandwidth View: ON' : 'Low-Bandwidth View: OFF'}
              </button>
            </div>
          </div>
          <p className="swra-lead">
            Compare prior and amended welfare scheme rules, review effective-date and cutoff logic, inspect
            pending vs. future applicant transitions across states, and verify source provenance and health.
          </p>
        </header>

        <div className="swra-banner" role="note" aria-label="Out of scope notice">
          <strong>{OUT_OF_SCOPE_NOTICE}</strong>
        </div>

        <div className="swra-badge-row" aria-label="Data provenance layers">
          <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
          <LayerBadge layer={DATA_LAYERS.DERIVED} />
          <LayerBadge layer={DATA_LAYERS.COMMUNITY} />
        </div>

        <div aria-live="polite" className="swra-sr-only">
          {announcement}
        </div>

        <section className="swra-kpi-grid" aria-label="Dataset status overview">
          <div className="swra-kpi">
            <span className="swra-kpi-value">{snapshot.layers.official.amendments.length}</span>
            <span className="swra-kpi-label">Tracked Rule Amendments</span>
          </div>
          <div className="swra-kpi">
            <span className="swra-kpi-value">{snapshot.layers.official.ruleVersions.length}</span>
            <span className="swra-kpi-label">Versioned Rule Snapshots</span>
          </div>
          <div className="swra-kpi">
            <span className="swra-kpi-value">{healthCounts.conflicting}</span>
            <span className="swra-kpi-label">Conflicting Notices</span>
          </div>
          <div className="swra-kpi">
            <span className="swra-kpi-value">{healthCounts.stale}</span>
            <span className="swra-kpi-label">Stale Sources (&gt;180d)</span>
          </div>
          <div className="swra-kpi">
            <span className="swra-kpi-value">{healthCounts.unavailable}</span>
            <span className="swra-kpi-label">Unavailable Sources</span>
          </div>
          <div className="swra-kpi">
            <span className="swra-kpi-value">{snapshot.layers.community.length}</span>
            <span className="swra-kpi-label">Isolated Community Notes</span>
          </div>
        </section>

        <nav className="swra-tablist" role="tablist" aria-label="Analyzer workspace tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className="swra-tab"
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {activeTab === 'amendments' && (
          <section role="tabpanel" aria-label="Amendments and search">
            <div className="swra-panel">
              <h2>Search &amp; Filter Scheme Amendments Across States</h2>
              <div className="swra-filters">
                <div className="swra-field">
                  <label htmlFor="swra-query">Search scheme, circular, rule clause</label>
                  <input
                    id="swra-query"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. Gruha Lakshmi, NPCI, ceiling, Odisha..."
                  />
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-state">State / Jurisdiction</label>
                  <select id="swra-state" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
                    <option value="all">All States</option>
                    {snapshot.layers.official.authorities.map((a) => (
                      <option key={a.id} value={a.stateCode}>
                        {a.stateCode} — {a.stateName}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-category">Scheme Category</label>
                  <select
                    id="swra-category"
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
                <div className="swra-field">
                  <label htmlFor="swra-cohort">Applicant Cohort</label>
                  <select id="swra-cohort" value={cohortFilter} onChange={(e) => setCohortFilter(e.target.value)}>
                    <option value="all">All Cohorts</option>
                    {Object.values(APPLICANT_COHORTS).map((c) => (
                      <option key={c} value={c}>
                        {APPLICANT_COHORT_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-health">Source Health State</label>
                  <select id="swra-health" value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)}>
                    <option value="all">All Health States</option>
                    {Object.values(HEALTH_STATES).map((h) => (
                      <option key={h} value={h}>
                        {HEALTH_STATE_LABELS[h]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="swra-checkbox-row">
                <input
                  type="checkbox"
                  checked={includeHistorical}
                  onChange={(e) => setIncludeHistorical(e.target.checked)}
                />
                Include amendments whose transitional window has closed (historical archive)
              </label>

              {overlay.lowBandwidthMode && (
                <div className="swra-banner" role="status">
                  <strong>Compact Low-Bandwidth Digest ({lowBandwidthDigest.amendmentCount} amendments):</strong>{' '}
                  Showing text-first cards with minimal layout overhead.
                </div>
              )}
            </div>

            <div className="swra-cards-grid">
              {filteredAmendments.map(({ officialRecord: amend, derivedContext: ctx }) => {
                const amendDoc = snapshot.maps.documentById.get(amend.amendmentDocumentId);
                return (
                  <article key={amend.id} className="swra-card">
                    <div className="swra-badge-row">
                      <LayerBadge layer={amend.dataLayer} />
                      <HealthBadge state={ctx.derivedHealth} />
                    </div>
                    <h3>
                      {ctx.stateCode}: {ctx.schemeName}
                    </h3>
                    <p>
                      <strong>{amend.amendmentTitle}</strong>
                    </p>
                    <p>{amend.applicantImpactSummary}</p>

                    {ctx.hasConflict && (
                      <div className="swra-banner swra-banner--conflict" role="alert">
                        <strong>Conflicting Notices Detected:</strong> Multiple official notices disagree on
                        transitional rules. Uncertain cases require official confirmation.
                      </div>
                    )}
                    {ctx.isUnavailable && (
                      <div className="swra-banner swra-banner--unavailable" role="alert">
                        <strong>Source Unavailable:</strong> {amendDoc?.availabilityNote || 'Source URL unavailable; prior rule baseline preserved.'}
                      </div>
                    )}
                    {ctx.isStale && (
                      <div className="swra-banner swra-banner--stale" role="alert">
                        <strong>Stale Data (&gt;180 days):</strong> Last verified on {ctx.lastVerifiedDate}. Re-verify
                        with {ctx.authorityName}.
                      </div>
                    )}

                    <p>
                      <strong>Versions:</strong> {ctx.baseVersionCode} → {ctx.targetVersionCode}
                    </p>
                    <p>
                      <strong>Effective Date:</strong> {amend.effectiveDate} |{' '}
                      <strong>Pending Cutoff:</strong> {amend.pendingCutoffDate || 'None'} |{' '}
                      <strong>Grace Ends:</strong> {amend.transitionalWindowEndDate || 'None'}
                    </p>

                    <details className="swra-details">
                      <summary>Inspect Source &amp; Last-Verified Date ({ctx.lastVerifiedDate})</summary>
                      <p>
                        <strong>Official Document:</strong> {ctx.amendmentDocRef}
                      </p>
                      <p>
                        <strong>Last Verified:</strong> {ctx.lastVerifiedDate} |{' '}
                        <strong>Availability:</strong> {ctx.availability}
                      </p>
                      <p>
                        <strong>Portal Link:</strong> <SafeGovLink url={ctx.amendmentDocUrl} />
                      </p>
                    </details>

                    <div className="swra-toolbar" style={{ marginTop: '0.75rem' }}>
                      <button
                        type="button"
                        className="swra-btn swra-btn--primary"
                        onClick={() => handleSelectAmendmentForDiff(amend)}
                      >
                        Compare Versions
                      </button>
                      <button
                        type="button"
                        className="swra-btn"
                        onClick={() => handleSelectAmendmentForTransition(amend, ctx.stateCode)}
                      >
                        Analyze Applicant Transition
                      </button>
                    </div>
                  </article>
                );
              })}
              {filteredAmendments.length === 0 && (
                <div className="swra-panel">
                  <p>No amendments match your current search and filter criteria.</p>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'compare' && (
          <section role="tabpanel" aria-label="Rule version diff">
            <div className="swra-panel">
              <h2>Versioned Rule Comparison (Cites Both Rule Versions)</h2>
              <div className="swra-filters">
                <div className="swra-field">
                  <label htmlFor="swra-amend-preset">Jump to Tracked Amendment</label>
                  <select
                    id="swra-amend-preset"
                    value={selectedAmendmentId}
                    onChange={(e) => {
                      const found = snapshot.layers.official.amendments.find((a) => a.id === e.target.value);
                      if (found) {
                        setSelectedAmendmentId(found.id);
                        setBaseVersionId(found.baseRuleVersionId);
                        setTargetVersionId(found.targetRuleVersionId);
                      }
                    }}
                  >
                    {snapshot.layers.derived.enrichedAmendments.map(({ officialRecord: a, derivedContext: c }) => (
                      <option key={a.id} value={a.id}>
                        {c.stateCode} — {a.amendmentTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-base-ver">Base Rule Version (Old)</label>
                  <select
                    id="swra-base-ver"
                    value={baseVersionId}
                    onChange={(e) => setBaseVersionId(e.target.value)}
                  >
                    {snapshot.layers.official.ruleVersions.map((rv) => (
                      <option key={rv.id} value={rv.id}>
                        {rv.schemeId} — {rv.versionCode} ({rv.effectiveDate})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-target-ver">Target Rule Version (New)</label>
                  <select
                    id="swra-target-ver"
                    value={targetVersionId}
                    onChange={(e) => setTargetVersionId(e.target.value)}
                  >
                    {snapshot.layers.official.ruleVersions.map((rv) => (
                      <option key={rv.id} value={rv.id}>
                        {rv.schemeId} — {rv.versionCode} ({rv.effectiveDate})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {comparison.ok && (
                <>
                  <div className="swra-cards-grid">
                    <div className="swra-card">
                      <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                      <HealthBadge state={comparison.citedVersions.base.healthState} />
                      <h3>Prior Version: {comparison.citedVersions.base.versionCode}</h3>
                      <p>
                        <strong>Effective:</strong> {comparison.citedVersions.base.effectiveDate} |{' '}
                        <strong>Status:</strong> {comparison.citedVersions.base.statusCode}
                      </p>
                      <CitationBlock citation={comparison.citedVersions.base.citation} titlePrefix="Base Rule Source" />
                    </div>
                    <div className="swra-card">
                      <LayerBadge layer={DATA_LAYERS.OFFICIAL} />
                      <HealthBadge state={comparison.citedVersions.target.healthState} />
                      <h3>Amended Version: {comparison.citedVersions.target.versionCode}</h3>
                      <p>
                        <strong>Effective:</strong> {comparison.citedVersions.target.effectiveDate} |{' '}
                        <strong>Status:</strong> {comparison.citedVersions.target.statusCode}
                      </p>
                      <CitationBlock
                        citation={comparison.citedVersions.target.citation}
                        titlePrefix="Amended Rule Source"
                      />
                    </div>
                  </div>

                  <div className="swra-table-wrap">
                    <table className="swra-table">
                      <thead>
                        <tr>
                          <th>Rule Dimension</th>
                          <th>Prior ({comparison.citedVersions.base.versionCode})</th>
                          <th>Amended ({comparison.citedVersions.target.versionCode})</th>
                          <th>Changed</th>
                        </tr>
                      </thead>
                      <tbody>
                        {comparison.fieldDiffs.map((row) => (
                          <tr key={row.field}>
                            <td data-label="Rule Dimension">{row.field}</td>
                            <td data-label="Prior">{row.priorValue}</td>
                            <td data-label="Amended">{row.amendedValue}</td>
                            <td data-label="Changed">{row.changed ? 'Changed' : 'Unchanged'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {comparison.transitionalProvisions.length > 0 && (
                    <div className="swra-panel">
                      <h3>Transitional Provisions Between Both Versions</h3>
                      {comparison.transitionalProvisions.map((tp) => {
                        const doc = snapshot.maps.documentById.get(tp.sourceDocumentId);
                        return (
                          <div key={tp.id} className="swra-card" style={{ marginBottom: '0.6rem' }}>
                            <p>
                              <strong>{APPLICANT_COHORT_LABELS[tp.cohort] || tp.cohort}:</strong> {tp.ruleText}
                            </p>
                            <p>
                              <strong>Clause:</strong> {tp.clauseRef} | <strong>Last Verified:</strong>{' '}
                              {tp.lastVerifiedDate}{' '}
                              {doc?.sourceUrl && (
                                <>
                                  | <SafeGovLink url={doc.sourceUrl} label="Official Source" />
                                </>
                              )}
                            </p>
                            {tp.uncertaintyFlag && (
                              <div className="swra-banner swra-banner--conflict" role="status">
                                <strong>Uncertain Transition Case:</strong> Flagged for official department confirmation.
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="swra-panel">
                    <h3>Immutable Rule Change History</h3>
                    <ul>
                      {comparison.immutableChangeHistory.map((item) => (
                        <li key={`${item.fromVersion}-${item.changeId}`}>
                          <strong>{item.at.slice(0, 10)}</strong> [{item.fromVersion}] ({item.action}): {item.summary}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </section>
        )}

        {activeTab === 'transition' && (
          <section role="tabpanel" aria-label="Applicant transition analyzer">
            <div className="swra-panel">
              <h2>Existing &amp; Future Applicant Transition Analyzer</h2>
              <p>
                Enter anonymized scenario parameters only (no personal names, Aadhaar, phone, or bank identifiers).
                All effective-date comparisons and jurisdiction boundary checks are shown step-by-step for review.
              </p>

              <div className="swra-filters">
                <div className="swra-field">
                  <label htmlFor="swra-trans-amend">Scheme Amendment</label>
                  <select
                    id="swra-trans-amend"
                    value={transAmendmentId}
                    onChange={(e) => {
                      const found = snapshot.layers.derived.enrichedAmendments.find(
                        (entry) => entry.officialRecord.id === e.target.value,
                      );
                      setTransAmendmentId(e.target.value);
                      if (found) {
                        setTransStateCode(found.derivedContext.stateCode);
                        setTransDistrict('');
                      }
                    }}
                  >
                    {snapshot.layers.derived.enrichedAmendments.map(({ officialRecord: a, derivedContext: c }) => (
                      <option key={a.id} value={a.id}>
                        {c.stateCode} — {c.schemeName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="swra-field">
                  <label htmlFor="swra-trans-cohort">Applicant Cohort</label>
                  <select
                    id="swra-trans-cohort"
                    value={transCohort}
                    onChange={(e) => setTransCohort(e.target.value)}
                  >
                    {Object.values(APPLICANT_COHORTS).map((c) => (
                      <option key={c} value={c}>
                        {APPLICANT_COHORT_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="swra-field">
                  <label htmlFor="swra-trans-date">Application Filing Date (YYYY-MM-DD)</label>
                  <input
                    id="swra-trans-date"
                    type="date"
                    value={transAppDate}
                    onChange={(e) => setTransAppDate(e.target.value)}
                  />
                </div>

                <div className="swra-field">
                  <label htmlFor="swra-trans-state">Applicant State Code</label>
                  <select
                    id="swra-trans-state"
                    value={transStateCode}
                    onChange={(e) => setTransStateCode(e.target.value)}
                  >
                    <option value="MH">MH — Maharashtra</option>
                    <option value="KA">KA — Karnataka</option>
                    <option value="TN">TN — Tamil Nadu</option>
                    <option value="UP">UP — Uttar Pradesh</option>
                    <option value="OD">OD — Odisha</option>
                    <option value="DL">DL — Delhi (Out-of-State Boundary Check)</option>
                  </select>
                </div>

                <div className="swra-field">
                  <label htmlFor="swra-trans-district">District / Area (Optional Boundary Check)</label>
                  <input
                    id="swra-trans-district"
                    type="text"
                    value={transDistrict}
                    onChange={(e) => setTransDistrict(e.target.value)}
                    placeholder="e.g. Pune, Khordha, Out-of-State Temporary Arrivals"
                  />
                </div>

                <div className="swra-field">
                  <label htmlFor="swra-trans-urban">Area Type</label>
                  <select
                    id="swra-trans-urban"
                    value={transUrbanRural}
                    onChange={(e) => setTransUrbanRural(e.target.value)}
                  >
                    <option value="all">All / Not Specified</option>
                    <option value="rural">Rural / Gram Panchayat</option>
                    <option value="urban_notified">Urban (Notified ULB)</option>
                    <option value="urban_non_notified">Urban (Non-Notified ULB)</option>
                  </select>
                </div>
              </div>

              {transitionAnalysis.ok && (
                <>
                  <div
                    className={`swra-banner ${
                      transitionAnalysis.requiresOfficialConfirmation
                        ? 'swra-banner--conflict'
                        : transitionAnalysis.boundaryCheck.inBoundary
                          ? 'swra-banner--ok'
                          : 'swra-banner--stale'
                    }`}
                    role="status"
                  >
                    <LayerBadge layer={DATA_LAYERS.DERIVED} />
                    <h3>{transitionAnalysis.outcomeLabel}</h3>
                    <p>
                      <strong>Jurisdiction Boundary:</strong> {transitionAnalysis.boundaryCheck.reason}
                    </p>
                    {transitionAnalysis.requiresOfficialConfirmation && (
                      <p>
                        <strong>Official Confirmation Flagged:</strong>{' '}
                        {transitionAnalysis.uncertaintyReasons.join(' ') ||
                          'Confirm applicability directly with the competent authority.'}
                      </p>
                    )}
                    <p>
                      <strong>Enquiry Desk:</strong> {transitionAnalysis.enquiryDesk} |{' '}
                      <SafeGovLink url={transitionAnalysis.officialPortalUrl} label="Official Portal" />
                    </p>
                  </div>

                  <h3>Reviewable Effective-Date &amp; Cutoff Logic</h3>
                  <div className="swra-table-wrap">
                    <table className="swra-table">
                      <thead>
                        <tr>
                          <th>Step</th>
                          <th>Rule Evaluated</th>
                          <th>Dates Compared</th>
                          <th>Result</th>
                          <th>Cited Order &amp; Last Verified</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transitionAnalysis.effectiveDateTrace.map((step) => (
                          <tr key={step.step}>
                            <td data-label="Step">{step.step}</td>
                            <td data-label="Rule Evaluated">{step.rule}</td>
                            <td data-label="Dates Compared">{step.comparedDates}</td>
                            <td data-label="Result">{step.result}</td>
                            <td data-label="Cited Order">
                              {step.citedReference} (verified {step.lastVerifiedDate})
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h3>Applicant-Facing Changes &amp; Action Steps</h3>
                  <div className="swra-cards-grid">
                    {transitionAnalysis.applicantFacingChanges.map((change) => {
                      const doc = snapshot.maps.documentById.get(change.sourceDocumentId);
                      return (
                        <div key={change.domain} className="swra-card">
                          <h4>{change.domain}</h4>
                          <p>{change.changeSummary}</p>
                          <p>
                            <strong>Action Needed:</strong> {change.actionNeeded}
                          </p>
                          <p>
                            <strong>Source:</strong> {doc?.referenceNumber || change.sourceDocumentId} |{' '}
                            <strong>Last Verified:</strong> {change.lastVerifiedDate}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <h3>Material Citations &amp; Last-Verified Dates</h3>
                  {transitionAnalysis.citations.map((cit, idx) => (
                    <CitationBlock
                      key={`${cit.documentId}-${idx}`}
                      citation={cit}
                      titlePrefix={`Citation ${idx + 1}`}
                    />
                  ))}
                </>
              )}
            </div>
          </section>
        )}

        {activeTab === 'health' && (
          <section role="tabpanel" aria-label="Source health and ingestion">
            <div className="swra-panel">
              <h2>Source-Health Monitor (Stale, Conflicting &amp; Unavailable States)</h2>
              <p>
                Checks official `.gov.in`/`.nic.in` links, provenance completeness, document availability,
                120-day aging warning, and 180-day stale threshold as of {snapshot.referenceDate}.
              </p>

              <div className="swra-table-wrap">
                <table className="swra-table">
                  <thead>
                    <tr>
                      <th>Document</th>
                      <th>Reference</th>
                      <th>Last Verified</th>
                      <th>Age (Days)</th>
                      <th>Health State</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.layers.derived.healthReport.checks.map((chk) => (
                      <tr key={chk.documentId}>
                        <td data-label="Document">{chk.title}</td>
                        <td data-label="Reference">{chk.referenceNumber}</td>
                        <td data-label="Last Verified">{chk.lastVerifiedDate}</td>
                        <td data-label="Age (Days)">{Number.isFinite(chk.ageDays) ? chk.ageDays : 'N/A'}</td>
                        <td data-label="Health State">
                          <HealthBadge state={chk.healthState} />
                        </td>
                        <td data-label="Details">{chk.reasons.join(' ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="swra-panel">
              <h2>Ingestion Adapters, Validation &amp; Deduplication Demo</h2>
              <p>
                Switch to an <strong>Editor</strong> or <strong>Maintainer</strong> preview role in the Editorial
                tab to run the sample gazette + portal rule ingestion adapters (validates official URLs, rejects
                PII/sensitive fields, deduplicates re-imports, and appends immutable rule versions).
              </p>
              <button
                type="button"
                className="swra-btn swra-btn--primary"
                disabled={!canIngest}
                onClick={handleRunAdapterDemo}
              >
                Run Sample Gazette &amp; Portal Rule Ingestion
              </button>
              {!canIngest && (
                <p>
                  Current preview role ({ROLE_LABELS[activeRole]}) is read-only for ingestion; select Editor in
                  Tab 5 to test ingestion.
                </p>
              )}
              {editorialError && (
                <div className="swra-banner swra-banner--conflict" role="alert">
                  {editorialError}
                </div>
              )}
              {ingestionReport && (
                <div className="swra-banner swra-banner--ok" role="status">
                  <strong>Ingestion Report:</strong> Accepted {ingestionReport.acceptedIds.length} record(s) (
                  {ingestionReport.acceptedIds.join(', ') || 'none'}), skipped{' '}
                  {ingestionReport.duplicates.length} duplicate(s), rejected{' '}
                  {ingestionReport.rejectedRecords.length} invalid record(s).
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'editorial' && (
          <section role="tabpanel" aria-label="Editorial queue and community submissions">
            <div className="swra-panel">
              <h2>Preview Role Boundary (Client Demo Only)</h2>
              <div className="swra-field" style={{ maxWidth: '22rem' }}>
                <label htmlFor="swra-role">Active Editorial Preview Role</label>
                <select id="swra-role" value={activeRole} onChange={(e) => setActiveRole(e.target.value)}>
                  {Object.values(ROLES).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <p>
                Production deployments must derive reviewer/editor permissions strictly from verified server claims,
                never client inputs.
              </p>
            </div>

            <div className="swra-panel">
              <h2>Editorial Review Queue (Conflicts, Stale Sources &amp; Unavailable Annexes)</h2>
              {editorialError && (
                <div className="swra-banner swra-banner--conflict" role="alert">
                  {editorialError}
                </div>
              )}
              {snapshot.editorialReviews.map((rev) => {
                const nextStatuses = ALLOWED_REVIEW_TRANSITIONS[rev.status] || [];
                return (
                  <div key={rev.id} className="swra-card" style={{ marginBottom: '0.75rem' }}>
                    <div className="swra-badge-row">
                      <LayerBadge layer={rev.dataLayer} />
                      <span className="swra-badge swra-badge--stale">{rev.issueCategory}</span>
                      <span className="swra-badge swra-badge--official">Status: {rev.status}</span>
                    </div>
                    <p>
                      <strong>
                        {rev.stateCode} ({rev.targetId}):
                      </strong>{' '}
                      {rev.summary}
                    </p>
                    <p>
                      <strong>Citations:</strong> {rev.conflictingCitations.join(' | ')}
                    </p>
                    {canTriage && nextStatuses.length > 0 && (
                      <div className="swra-toolbar">
                        {nextStatuses.map((nextStatus) => {
                          const disabled = nextStatus === 'verified_update' && !canVerify;
                          return (
                            <button
                              key={nextStatus}
                              type="button"
                              className="swra-btn"
                              disabled={disabled}
                              onClick={() => handleReviewTransition(rev, nextStatus)}
                            >
                              Move to {nextStatus}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="swra-panel">
              <h2>Submit Community Field Observation (Isolated &amp; PII-Protected)</h2>
              <p>
                Community submissions never overwrite official records. Personal IDs (Aadhaar, PAN, phone, email,
                IFSC, ration/pension numbers) are automatically redacted on intake.
              </p>
              <form onSubmit={handleCommunitySubmit}>
                <div className="swra-filters">
                  <div className="swra-field">
                    <label htmlFor="swra-comm-amend">Related Scheme Amendment</label>
                    <select
                      id="swra-comm-amend"
                      value={commTargetId}
                      onChange={(e) => setCommTargetId(e.target.value)}
                    >
                      {snapshot.layers.derived.enrichedAmendments.map(({ officialRecord: a, derivedContext: c }) => (
                        <option key={a.id} value={a.id}>
                          {c.stateCode} — {a.amendmentTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="swra-field">
                    <label htmlFor="swra-comm-url">Official .gov.in / .nic.in Reference URL (Optional)</label>
                    <input
                      id="swra-comm-url"
                      type="url"
                      value={commGovUrl}
                      onChange={(e) => setCommGovUrl(e.target.value)}
                      placeholder="https://..."
                    />
                  </div>
                </div>
                <div className="swra-field">
                  <label htmlFor="swra-comm-summary">Observation Summary (Do Not Enter Personal Data)</label>
                  <textarea
                    id="swra-comm-summary"
                    rows={3}
                    value={commSummary}
                    onChange={(e) => setCommSummary(e.target.value)}
                    placeholder="Describe circular discrepancy, counter notice, or updated deadline observed..."
                  />
                </div>
                <button type="submit" className="swra-btn swra-btn--primary" style={{ marginTop: '0.6rem' }}>
                  Queue Unverified Community Note
                </button>
              </form>

              {commFeedback && (
                <div
                  className={`swra-banner ${commFeedback.ok ? 'swra-banner--ok' : 'swra-banner--conflict'}`}
                  role="status"
                >
                  {commFeedback.messages.map((m) => (
                    <p key={m}>{m}</p>
                  ))}
                </div>
              )}

              <h3>Isolated Community Submissions ({snapshot.layers.community.length})</h3>
              {snapshot.layers.community.map((sub) => (
                <div key={sub.id} className="swra-card" style={{ marginBottom: '0.6rem' }}>
                  <LayerBadge layer={DATA_LAYERS.COMMUNITY} />
                  <p>
                    <strong>{sub.stateCode}</strong> ({sub.submittedAt.slice(0, 10)}): {sub.summary}
                  </p>
                  <p>
                    <strong>Official Verified:</strong> {sub.verifiedOfficial ? 'Yes' : 'No (Unverified)'}
                  </p>
                </div>
              ))}
            </div>

            {canViewAudit && (
              <div className="swra-panel">
                <h3>Audit Log &amp; Immutable History ({timelineEvents.length} events)</h3>
                <ul>
                  {snapshot.auditLog.slice(0, 10).map((entry) => (
                    <li key={entry.id}>
                      <strong>{entry.at.slice(0, 10)}</strong> [{entry.actorLabel}] — {entry.summary}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {activeTab === 'governance' && (
          <section role="tabpanel" aria-label="Exports, schemas, and maintenance">
            <div className="swra-panel">
              <h2>Exports (Formula-Safe CSV, Layered JSON &amp; Low-Bandwidth Text Brief)</h2>
              <div className="swra-filters">
                <div className="swra-field">
                  <label htmlFor="swra-export-fmt">Export Format</label>
                  <select
                    id="swra-export-fmt"
                    value={exportFormat}
                    onChange={(e) => setExportFormat(e.target.value)}
                  >
                    <option value="json">Layered JSON</option>
                    <option value="csv">Formula-Safe CSV</option>
                    <option value="text">Low-Bandwidth Plain Text Brief</option>
                  </select>
                </div>
              </div>
              {exportFormat === 'json' && (
                <label className="swra-checkbox-row">
                  <input
                    type="checkbox"
                    checked={exportIncludeCommunity}
                    onChange={(e) => setExportIncludeCommunity(e.target.checked)}
                  />
                  Include isolated unverified community submissions block
                </label>
              )}
              <button type="button" className="swra-btn swra-btn--primary" onClick={handleDownloadExport}>
                Download Export
              </button>
              <pre className="swra-pre" style={{ marginTop: '0.75rem' }}>
                {exportText}
              </pre>
            </div>

            <div className="swra-panel">
              <h2>Maintenance Cadence, Source Limitations &amp; Privacy Policy</h2>
              <p>
                <strong>Documentation:</strong> {GOVERNANCE_METADATA.maintenanceOwnership.documentationPath}
              </p>
              <ul>
                <li>
                  <strong>Rule Amendments:</strong> {GOVERNANCE_METADATA.updateCadence.ruleAmendments}
                </li>
                <li>
                  <strong>Health Monitoring:</strong> {GOVERNANCE_METADATA.updateCadence.sourceHealthMonitoring}
                </li>
                <li>
                  <strong>Editorial Queue SLA:</strong> {GOVERNANCE_METADATA.updateCadence.editorialQueueSla}
                </li>
                <li>
                  <strong>Local Storage Key:</strong> <code>{STORAGE_KEY}</code> — {RETENTION_POLICY.localWorkspaceState}
                </li>
              </ul>
              <h3>Known Source Limitations</h3>
              <ul>
                {GOVERNANCE_METADATA.sourceLimitations.map((lim) => (
                  <li key={lim}>{lim}</li>
                ))}
              </ul>
              <button type="button" className="swra-btn" onClick={handleResetWorkspace}>
                Clear Local Overlay &amp; Reset Preview State
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
