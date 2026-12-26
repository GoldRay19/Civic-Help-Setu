/**
 * @file PublicWorksQualityPortal.jsx
 * @description Public Works Quality Test Report and Defect Rectification Disclosure Portal (#6228).
 *
 * Indexes disclosed public works quality reports by department, contract reference, and geographic
 * jurisdiction; separates contractor-submitted records from independent inspection findings;
 * tracks defect rectification notices, absent test periods, unreadable attachments, and amended
 * source correction chains; provides a civil engineering glossary, accessible summary charts,
 * downloadable CSV/JSON exports, and a privacy-guarded factual information request drafter.
 */

import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  BookOpen,
  ClipboardCopy,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  GitBranch,
  Info,
  RefreshCw,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import {
  DATA_DISCLOSURE_NOTICE,
  DEFAULT_CATALOG_DATASET,
  DEFECT_STATUSES,
  ENGINEERING_DISCLAIMER,
  NEUTRALITY_NOTICE,
  PORTAL_REFERENCE_DATE,
  PROJECT_PHASES,
  PROTECTED_PROCUREMENT_NOTICE,
  RECORD_ORIGINS,
  STALE_THRESHOLD_DAYS,
} from './catalog.js';
import {
  buildChartSummaries,
  buildInformationRequestDraft,
  exportDefectsToCsv,
  exportReportsToCsv,
  filterDefectNotices,
  filterProjects,
  filterReports,
  getJurisdictionSummary,
  normalizePortalDataset,
} from './qualityEngine.js';
import { sanitizeExternalUrl } from './privacy.js';
import {
  clearPortalPreferences,
  loadPortalPreferences,
  savePortalPreferences,
} from './storage.js';
import QualitySummaryCharts from './QualitySummaryCharts.jsx';
import './workspace.css';

const TABS = [
  { id: 'reports', label: 'Quality Reports', icon: FileSearch },
  { id: 'projects', label: 'Projects & Milestones', icon: GitBranch },
  { id: 'defects', label: 'Defect Notices', icon: Wrench },
  { id: 'review', label: 'Gaps, Conflicts & Amendments', icon: AlertTriangle },
  { id: 'glossary', label: 'Glossary', icon: BookOpen },
  { id: 'request', label: 'Info Request Draft', icon: FileText },
];

const INITIAL_FILTERS = {
  query: '',
  departmentId: 'all',
  jurisdictionId: 'all',
  contractRef: 'all',
  contractorCode: 'all',
  projectPhase: 'all',
  testType: 'all',
  reviewFlag: 'all',
  defectStatus: 'all',
  includeSuperseded: false,
};

const REVIEW_FLAG_LABELS = {
  superseded: { text: 'Superseded', tone: 'neutral' },
  amended: { text: 'Amended / Revised', tone: 'info' },
  unreadable_attachment: { text: 'Unreadable / Incomplete Attachment', tone: 'danger' },
  stale: { text: 'Stale Verification', tone: 'warn' },
  origin_conflict: { text: 'Origin Difference — Review', tone: 'info' },
  source_unavailable: { text: 'Source Unavailable', tone: 'danger' },
  date_warning: { text: 'Date Check Needed', tone: 'warn' },
};

function triggerTextDownload(content, filename, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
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
  } catch {
    return false;
  }
}

function SafeSourceLink({ url, label }) {
  const safe = sanitizeExternalUrl(url);
  if (!safe) {
    return <span className="pwq-muted">Official URL not published</span>;
  }
  return (
    <a href={safe} target="_blank" rel="noopener noreferrer">
      {label || safe} <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

function ReportTable({
  id,
  heading,
  description,
  toneClass,
  records,
  onPrepareRequest,
  savedContractRefs,
  onToggleBookmark,
}) {
  return (
    <section className={`pwq-origin-section ${toneClass}`} aria-labelledby={id}>
      <div className="pwq-section-head">
        <div>
          <h3 id={id}>
            {heading} ({records.length})
          </h3>
          <p className="pwq-muted">{description}</p>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="pwq-empty-state">
          <p>No records in this origin category match the active filters.</p>
        </div>
      ) : (
        <div
          className="pwq-table-scroll"
          tabIndex={0}
          role="region"
          aria-label={`${heading} scrollable table`}
        >
          <table className="pwq-table">
            <thead>
              <tr>
                <th scope="col">Report / Version</th>
                <th scope="col">Project, Dept &amp; Contract</th>
                <th scope="col">Test Type &amp; Result</th>
                <th scope="col">Origin &amp; Attachment</th>
                <th scope="col">Key Dates (Published)</th>
                <th scope="col">Status &amp; Review Flags</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => {
                const isBookmarked = savedContractRefs.includes(r.contractRef);
                return (
                  <tr
                    key={r.id}
                    className={r.isSuperseded ? 'pwq-row-superseded' : undefined}
                  >
                    <td>
                      <strong>{r.id}</strong>
                      <div className="pwq-muted">
                        {r.reportVersion}
                        {r.isSuperseded && r.supersededById
                          ? ` → replaced by ${r.supersededById}`
                          : ''}
                        {r.supersedesId ? ` (revises ${r.supersedesId})` : ''}
                      </div>
                      <div className="pwq-muted">Milestone: {r.milestoneRef}</div>
                    </td>
                    <td>
                      <div>{r.projectTitle}</div>
                      <div className="pwq-muted">
                        {r.contractRef} · {r.contractorCode}
                      </div>
                      <div className="pwq-muted">
                        {r.departmentName} · {r.jurisdictionLabel}
                      </div>
                      <div>
                        <SafeSourceLink url={r.officialSourceUrl} label="Official source root" />
                      </div>
                    </td>
                    <td>
                      <div>{r.testType}</div>
                      <div>
                        <strong>
                          {r.resultValue !== null && r.resultValue !== undefined
                            ? `${r.resultValue} ${r.resultUnit}`
                            : 'Unreadable / unavailable'}
                        </strong>
                      </div>
                      <div className="pwq-muted">Sample date: {r.sampleDate}</div>
                      <div className="pwq-muted">{r.specifiedReferenceLabel}</div>
                    </td>
                    <td>
                      <span
                        className={`pwq-badge ${
                          r.recordOrigin === 'independent_inspection'
                            ? 'pwq-badge-independent'
                            : 'pwq-badge-contractor'
                        }`}
                      >
                        {r.originShortLabel}
                      </span>
                      <div className="pwq-muted">{r.attachmentStatusLabel}</div>
                      <div className="pwq-muted">{r.attachmentLabel}</div>
                    </td>
                    <td>
                      <div>Pub: {r.publicationDate}</div>
                      <div>Eff: {r.effectiveDate}</div>
                      <div>Verified: {r.lastVerifiedDate}</div>
                      <div className="pwq-muted">{r.freshness?.label}</div>
                    </td>
                    <td>
                      <div>{r.statusAsPublished}</div>
                      <div className="pwq-badge-list" style={{ marginTop: '0.3rem' }}>
                        {r.reviewFlags.map((flag) => {
                          const meta = REVIEW_FLAG_LABELS[flag] || {
                            text: flag,
                            tone: 'neutral',
                          };
                          return (
                            <span
                              key={flag}
                              className={`pwq-badge pwq-badge-${meta.tone}`}
                            >
                              {meta.text}
                            </span>
                          );
                        })}
                      </div>
                      {r.dateWarnings?.length > 0 && (
                        <div className="pwq-muted" style={{ marginTop: '0.25rem' }}>
                          {r.dateWarnings[0]}
                        </div>
                      )}
                    </td>
                    <td>
                      <div className="pwq-inline-actions">
                        <button
                          type="button"
                          className="pwq-btn pwq-btn-sm"
                          onClick={() => onToggleBookmark(r.contractRef)}
                          aria-pressed={isBookmarked}
                          aria-label={
                            isBookmarked
                              ? `Remove bookmark for ${r.contractRef}`
                              : `Bookmark ${r.contractRef}`
                          }
                        >
                          <Bookmark size={13} aria-hidden="true" />
                          {isBookmarked ? 'Saved' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="pwq-btn pwq-btn-sm"
                          onClick={() =>
                            onPrepareRequest({
                              jurisdictionLabel: r.jurisdictionLabel,
                              departmentName: r.departmentName,
                              contractRef: r.contractRef,
                              projectTitle: r.projectTitle,
                              milestoneRef: r.milestoneRef,
                              issueType: r.sourceUnavailable
                                ? 'source_unavailable'
                                : r.attachmentNeedsReview
                                  ? 'unreadable_attachment'
                                  : r.isSuperseded || r.versionNumber > 1
                                    ? 'amendment_history'
                                    : 'missing_report',
                              periodOrDocumentRef: `${r.id} (${r.periodKey})`,
                              officialSourceUrl: r.officialSourceUrl || '',
                            })
                          }
                        >
                          Request copy
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default function PublicWorksQualityPortal({
  initialDataset = DEFAULT_CATALOG_DATASET,
  referenceDate = PORTAL_REFERENCE_DATE,
  staleThresholdDays = STALE_THRESHOLD_DAYS,
  initialLoadState = 'ready',
  simulatedSourceError = null,
  storage = null,
  onDownload = triggerTextDownload,
}) {
  const [loadState, setLoadState] = useState(initialLoadState);
  const [loadError, setLoadError] = useState(simulatedSourceError);
  const [rawDataset, setRawDataset] = useState(initialDataset);
  const [activeTab, setActiveTab] = useState('reports');
  const [filters, setFilters] = useState(() => {
    const prefs = loadPortalPreferences(storage);
    return {
      ...INITIAL_FILTERS,
      jurisdictionId: prefs.preferredJurisdictionId || 'all',
    };
  });
  const [savedContractRefs, setSavedContractRefs] = useState(
    () => loadPortalPreferences(storage).savedContractRefs
  );
  const [glossaryQuery, setGlossaryQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [requestForm, setRequestForm] = useState(() => {
    const prefs = loadPortalPreferences(storage);
    return {
      jurisdictionLabel: 'Maharashtra — Pune Division',
      departmentName: 'Public Works Department (PWD)',
      contractRef: 'PWD/MH/PN/2026/CW-041',
      projectTitle: 'Pune Ring Feeder Culvert & Approach Road Strengthening',
      milestoneRef: 'MS-03',
      issueType: 'missing_report',
      periodOrDocumentRef: 'November 2026 (2026-11)',
      officialSourceUrl: 'https://pwd.maharashtra.gov.in/',
      additionalNotes: prefs.requestDraftNote || '',
    };
  });

  const tabRefs = useRef([]);

  const datasetResult = useMemo(() => {
    if (loadState !== 'ready') return { data: null, error: null };
    try {
      const normalized = normalizePortalDataset(rawDataset, {
        referenceDate,
        staleThresholdDays,
      });
      return { data: normalized, error: null };
    } catch (err) {
      return { data: null, error: err?.message || 'Failed to parse quality portal dataset.' };
    }
  }, [rawDataset, loadState, referenceDate, staleThresholdDays]);

  const effectiveError = loadState === 'error' ? loadError || 'Source dataset could not be loaded.' : datasetResult.error;
  const dataset = datasetResult.data;

  const updateFilter = (key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'jurisdictionId') {
        savePortalPreferences({ preferredJurisdictionId: value }, storage);
      }
      return next;
    });
  };

  const resetFilters = () => {
    setFilters({ ...INITIAL_FILTERS });
    savePortalPreferences({ preferredJurisdictionId: 'all' }, storage);
    setStatusMessage('All filters reset.');
  };

  const toggleBookmark = (contractRef) => {
    setSavedContractRefs((prev) => {
      const exists = prev.includes(contractRef);
      const next = exists ? prev.filter((item) => item !== contractRef) : [...prev, contractRef];
      savePortalPreferences({ savedContractRefs: next }, storage);
      setStatusMessage(
        exists ? `Removed ${contractRef} from saved list.` : `Saved ${contractRef} locally.`
      );
      return next;
    });
  };

  const handlePrepareRequest = (prefill) => {
    setRequestForm((prev) => ({
      ...prev,
      ...prefill,
    }));
    setActiveTab('request');
    setStatusMessage(`Prepared factual request draft for ${prefill.contractRef || 'selected record'}.`);
  };

  const handleRetryLoad = () => {
    setLoadError(null);
    setRawDataset(initialDataset || DEFAULT_CATALOG_DATASET);
    setLoadState('ready');
    setStatusMessage('Loaded disclosure dataset snapshot.');
  };

  const handleLoadBundledSnapshot = () => {
    setLoadError(null);
    setRawDataset(DEFAULT_CATALOG_DATASET);
    setLoadState('ready');
    setStatusMessage('Loaded bundled synthetic demonstration snapshot.');
  };

  const handleTabKeyDown = (event, index) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let nextIdx = index;
    if (event.key === 'ArrowRight') nextIdx = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIdx = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIdx = 0;
    if (event.key === 'End') nextIdx = TABS.length - 1;
    setActiveTab(TABS[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const filterOptions = useMemo(() => {
    if (!dataset) {
      return { contracts: [], contractors: [], testTypes: [] };
    }
    const contracts = Array.from(new Set(dataset.projects.map((p) => p.contractRef))).sort();
    const contractorSet = new Set();
    for (const p of dataset.projects) {
      contractorSet.add(p.contractorCode);
      if (Array.isArray(p.previousContractors)) {
        for (const pc of p.previousContractors) contractorSet.add(pc.contractorCode);
      }
    }
    const testTypes = Array.from(new Set(dataset.reports.map((r) => r.testType))).sort();
    return {
      contracts,
      contractors: Array.from(contractorSet).sort(),
      testTypes,
    };
  }, [dataset]);

  const filteredReports = useMemo(
    () => (dataset ? filterReports(dataset.reports, filters) : []),
    [dataset, filters]
  );

  const contractorReports = useMemo(
    () => filteredReports.filter((r) => r.recordOrigin === 'contractor_submitted'),
    [filteredReports]
  );

  const independentReports = useMemo(
    () => filteredReports.filter((r) => r.recordOrigin === 'independent_inspection'),
    [filteredReports]
  );

  const filteredDefects = useMemo(
    () => (dataset ? filterDefectNotices(dataset.defectNotices, filters) : []),
    [dataset, filters]
  );

  const filteredProjects = useMemo(
    () => (dataset ? filterProjects(dataset.projects, filters) : []),
    [dataset, filters]
  );

  const filteredAbsentPeriods = useMemo(() => {
    if (!dataset) return [];
    return dataset.absentPeriods.filter((gap) => {
      if (filters.departmentId !== 'all' && gap.departmentId !== filters.departmentId) return false;
      if (filters.jurisdictionId !== 'all' && gap.jurisdictionId !== filters.jurisdictionId) {
        return false;
      }
      if (filters.contractRef !== 'all' && gap.contractRef !== filters.contractRef) return false;
      if (filters.query.trim()) {
        const hay = `${gap.contractRef} ${gap.projectTitle} ${gap.testType} ${gap.periodLabel}`.toLowerCase();
        if (!hay.includes(filters.query.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [dataset, filters]);

  const filteredGlossary = useMemo(() => {
    if (!dataset) return [];
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return dataset.glossaryTerms;
    return dataset.glossaryTerms.filter((g) =>
      `${g.term} ${g.symbolOrUnit} ${g.plainMeaning} ${g.doesNotAutomaticallyProve}`
        .toLowerCase()
        .includes(q)
    );
  }, [dataset, glossaryQuery]);

  const chartSummaries = useMemo(
    () => buildChartSummaries(filteredReports, filteredDefects, filteredAbsentPeriods),
    [filteredReports, filteredDefects, filteredAbsentPeriods]
  );

  const jurisdictionSummary = useMemo(() => {
    if (!dataset || filters.jurisdictionId === 'all') return null;
    return getJurisdictionSummary(filters.jurisdictionId, dataset);
  }, [dataset, filters.jurisdictionId]);

  const requestDraft = useMemo(
    () => buildInformationRequestDraft(requestForm),
    [requestForm]
  );

  const handleDownloadReportsCsv = () => {
    const csv = exportReportsToCsv(filteredReports, { referenceDate });
    const ok = onDownload(csv, `public-works-quality-reports-${referenceDate}.csv`, 'text/csv;charset=utf-8');
    setStatusMessage(
      ok
        ? `Exported ${filteredReports.length} quality report rows to CSV.`
        : 'Could not trigger CSV download in this browser environment.'
    );
  };

  const handleDownloadDefectsCsv = () => {
    const csv = exportDefectsToCsv(filteredDefects, { referenceDate });
    const ok = onDownload(csv, `public-works-defect-notices-${referenceDate}.csv`, 'text/csv;charset=utf-8');
    setStatusMessage(
      ok
        ? `Exported ${filteredDefects.length} defect notices to CSV.`
        : 'Could not trigger defect CSV download in this browser environment.'
    );
  };

  const handleDownloadJson = () => {
    const payload = {
      referenceDate,
      engineeringDisclaimer: ENGINEERING_DISCLAIMER,
      neutralityNotice: NEUTRALITY_NOTICE,
      dataDisclosureNotice: DATA_DISCLOSURE_NOTICE,
      protectedProcurementNotice: PROTECTED_PROCUREMENT_NOTICE,
      reports: filteredReports,
      defectNotices: filteredDefects,
      absentPeriods: filteredAbsentPeriods,
    };
    const ok = onDownload(
      JSON.stringify(payload, null, 2),
      `public-works-quality-disclosure-${referenceDate}.json`,
      'application/json;charset=utf-8'
    );
    setStatusMessage(
      ok
        ? `Exported JSON bundle with ${filteredReports.length} reports and ${filteredDefects.length} defect notices.`
        : 'Could not trigger JSON download in this browser environment.'
    );
  };

  const handleCopyDraft = async () => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(requestDraft.draftText);
        setStatusMessage('Copied factual information request draft to clipboard.');
        return;
      }
      setStatusMessage('Clipboard API unavailable — select and copy the preview text manually.');
    } catch {
      setStatusMessage('Could not copy automatically — select and copy the preview text manually.');
    }
  };

  const handleDownloadDraft = () => {
    const ok = onDownload(
      requestDraft.draftText,
      `factual-info-request-${requestForm.contractRef.replace(/[^A-Za-z0-9-_]/g, '_') || 'draft'}.txt`,
      'text/plain;charset=utf-8'
    );
    setStatusMessage(
      ok ? 'Downloaded plain-text request draft.' : 'Could not download draft in this environment.'
    );
  };

  const handleSaveDraftNote = () => {
    const saved = savePortalPreferences({ requestDraftNote: requestForm.additionalNotes }, storage);
    setRequestForm((prev) => ({ ...prev, additionalNotes: saved.requestDraftNote }));
    setStatusMessage('Saved redacted draft note locally on this device.');
  };

  const handleClearSavedPrefs = () => {
    clearPortalPreferences(storage);
    setSavedContractRefs([]);
    setRequestForm((prev) => ({ ...prev, additionalNotes: '' }));
    setStatusMessage('Cleared locally saved bookmarks and draft note.');
  };

  return (
    <main className="pwq-portal" aria-label="Public Works Quality Disclosure Portal">
      <div className="container">
        <Link to="/learn" className="pwq-back-link">
          <ArrowLeft size={14} aria-hidden="true" /> Back to Civic Tools
        </Link>

        <header className="pwq-header">
          <div className="pwq-header-main">
            <p className="pwq-kicker">Public Infrastructure Transparency</p>
            <h1>Public Works Quality Test Report &amp; Defect Rectification Disclosure Portal</h1>
            <p className="pwq-lead">
              Index disclosed quality test reports, independent inspection observations, defect
              rectification notices, amendment histories, and missing-report review items by
              department, contract reference, and jurisdiction.
            </p>
            <div className="pwq-meta-strip">
              <span className="pwq-badge pwq-badge-neutral">Reference date: {referenceDate}</span>
              <span className="pwq-badge pwq-badge-neutral">
                Freshness window: {staleThresholdDays} days
              </span>
              <span className="pwq-badge pwq-badge-warn">Synthetic demonstration snapshot</span>
            </div>
          </div>

          <div className="pwq-header-actions">
            <button
              type="button"
              className="pwq-btn"
              onClick={handleDownloadReportsCsv}
              disabled={!dataset || filteredReports.length === 0}
            >
              <Download size={14} aria-hidden="true" /> Reports CSV
            </button>
            <button
              type="button"
              className="pwq-btn"
              onClick={handleDownloadJson}
              disabled={!dataset}
            >
              <Download size={14} aria-hidden="true" /> JSON Bundle
            </button>
          </div>
        </header>

        {/* Always-visible disclaimers & guardrails */}
        <div className="pwq-banner-stack">
          <div className="pwq-banner pwq-banner-disclaimer" role="note">
            <div className="pwq-banner-body">
              <ShieldAlert size={18} className="pwq-banner-icon" aria-hidden="true" />
              <p>
                <strong>{ENGINEERING_DISCLAIMER}</strong>
              </p>
            </div>
          </div>

          <div className="pwq-banner pwq-banner-info" role="note">
            <div className="pwq-banner-body">
              <Info size={18} className="pwq-banner-icon" aria-hidden="true" />
              <p>
                {DATA_DISCLOSURE_NOTICE} {NEUTRALITY_NOTICE}
              </p>
            </div>
          </div>
        </div>

        {/* Loading state */}
        {loadState === 'loading' && (
          <section className="pwq-loading-box" role="status" aria-busy="true">
            <h2>Loading disclosed quality reports...</h2>
            <p className="pwq-muted">
              Validating publication dates, amendment chains, attachment readability, and protected
              procurement exclusions.
            </p>
            <button type="button" className="pwq-btn" onClick={handleLoadBundledSnapshot}>
              Load bundled snapshot immediately
            </button>
          </section>
        )}

        {/* Error state with recovery */}
        {loadState !== 'loading' && effectiveError && (
          <section className="pwq-banner pwq-banner-error" role="alert">
            <div className="pwq-banner-body">
              <AlertTriangle size={18} className="pwq-banner-icon" aria-hidden="true" />
              <div>
                <p>
                  <strong>Unable to load disclosure dataset.</strong> {effectiveError}
                </p>
                <p className="pwq-muted">
                  Recovery options: retry fetching the source, switch to the bundled synthetic
                  demonstration snapshot, or prepare a factual request directly with the issuing
                  department.
                </p>
              </div>
            </div>
            <div className="pwq-inline-actions">
              <button type="button" className="pwq-btn" onClick={handleRetryLoad}>
                <RefreshCw size={14} aria-hidden="true" /> Retry loading
              </button>
              <button
                type="button"
                className="pwq-btn pwq-btn-primary"
                onClick={handleLoadBundledSnapshot}
              >
                Load bundled snapshot
              </button>
            </div>
          </section>
        )}

        {dataset && !effectiveError && (
          <>
            {/* Stale-data warning banner */}
            {dataset.meta.staleActiveReports > 0 && (
              <div className="pwq-banner pwq-banner-warn" role="status" style={{ marginBottom: '0.75rem' }}>
                <div className="pwq-banner-body">
                  <AlertTriangle size={18} className="pwq-banner-icon" aria-hidden="true" />
                  <p>
                    <strong>Stale data indicator:</strong> {dataset.meta.staleActiveReports} active
                    quality report(s) were last verified more than {dataset.staleThresholdDays} days
                    before {dataset.referenceDate} (oldest verification date:{' '}
                    {dataset.meta.oldestVerifiedDate || 'not recorded'}). Always check the official
                    portal for newer amendments or re-tests.
                  </p>
                </div>
                <button
                  type="button"
                  className="pwq-btn pwq-btn-sm"
                  onClick={() => {
                    updateFilter('reviewFlag', 'stale');
                    setActiveTab('reports');
                  }}
                >
                  View stale records
                </button>
              </div>
            )}

            {/* Unavailable-source warning banner */}
            {dataset.meta.unavailableSourcesCount > 0 && (
              <div className="pwq-banner pwq-banner-error" role="status" style={{ marginBottom: '1rem' }}>
                <div className="pwq-banner-body">
                  <AlertTriangle size={18} className="pwq-banner-icon" aria-hidden="true" />
                  <p>
                    <strong>Source unavailable notice:</strong>{' '}
                    {dataset.meta.unavailableSourcesCount} project source feed(s) are currently
                    unavailable in this snapshot. Unavailable feeds do not imply missing compliance;
                    use the official state portal or draft a factual information request.
                  </p>
                </div>
                <button
                  type="button"
                  className="pwq-btn pwq-btn-sm"
                  onClick={() => {
                    updateFilter('reviewFlag', 'source_unavailable');
                    setActiveTab('reports');
                  }}
                >
                  Inspect affected items
                </button>
              </div>
            )}

            {/* Summary KPI strip */}
            <section className="pwq-kpi-grid" aria-label="Portal summary indicators">
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Contractor-submitted (filtered)</span>
                <span className="pwq-kpi-value">{contractorReports.length}</span>
              </div>
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Independent inspection (filtered)</span>
                <span className="pwq-kpi-value">{independentReports.length}</span>
              </div>
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Absent expected periods</span>
                <span className="pwq-kpi-value">{filteredAbsentPeriods.length}</span>
              </div>
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Amended / correction entries</span>
                <span className="pwq-kpi-value">{dataset.correctionLog.length}</span>
              </div>
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Published defect notices</span>
                <span className="pwq-kpi-value">{filteredDefects.length}</span>
              </div>
              <div className="pwq-kpi-card">
                <span className="pwq-kpi-label">Origin differences flagged</span>
                <span className="pwq-kpi-value">{dataset.conflicts.length}</span>
              </div>
            </section>

            {/* Filter controls */}
            <section className="pwq-filter-panel" aria-labelledby="pwq-filters-heading">
              <div className="pwq-filter-head">
                <h2 id="pwq-filters-heading">Filter Quality Disclosures</h2>
                <div className="pwq-inline-actions">
                  <button type="button" className="pwq-btn pwq-btn-sm" onClick={resetFilters}>
                    Reset all filters
                  </button>
                </div>
              </div>

              <div className="pwq-filter-grid">
                <div className="pwq-field pwq-field-wide">
                  <label className="pwq-label" htmlFor="pwq-search">
                    Search projects, contracts, tests, or IDs
                  </label>
                  <input
                    id="pwq-search"
                    type="search"
                    className="pwq-input"
                    value={filters.query}
                    onChange={(e) => updateFilter('query', e.target.value)}
                    placeholder="e.g. CW-041, Bitumen, honeycombing, RPT-MH-003"
                  />
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-dept">
                    Department
                  </label>
                  <select
                    id="pwq-dept"
                    className="pwq-select"
                    value={filters.departmentId}
                    onChange={(e) => updateFilter('departmentId', e.target.value)}
                  >
                    <option value="all">All departments</option>
                    {dataset.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-jurisdiction">
                    Geographic jurisdiction
                  </label>
                  <select
                    id="pwq-jurisdiction"
                    className="pwq-select"
                    value={filters.jurisdictionId}
                    onChange={(e) => updateFilter('jurisdictionId', e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {dataset.jurisdictions.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.jurisdictionLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-contract">
                    Contract reference
                  </label>
                  <select
                    id="pwq-contract"
                    className="pwq-select"
                    value={filters.contractRef}
                    onChange={(e) => updateFilter('contractRef', e.target.value)}
                  >
                    <option value="all">All contracts</option>
                    {filterOptions.contracts.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-contractor">
                    Contractor code
                  </label>
                  <select
                    id="pwq-contractor"
                    className="pwq-select"
                    value={filters.contractorCode}
                    onChange={(e) => updateFilter('contractorCode', e.target.value)}
                  >
                    <option value="all">All contractors</option>
                    {filterOptions.contractors.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-phase">
                    Project phase
                  </label>
                  <select
                    id="pwq-phase"
                    className="pwq-select"
                    value={filters.projectPhase}
                    onChange={(e) => updateFilter('projectPhase', e.target.value)}
                  >
                    <option value="all">All phases</option>
                    {Object.values(PROJECT_PHASES).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-test-type">
                    Test type
                  </label>
                  <select
                    id="pwq-test-type"
                    className="pwq-select"
                    value={filters.testType}
                    onChange={(e) => updateFilter('testType', e.target.value)}
                  >
                    <option value="all">All test types</option>
                    {filterOptions.testTypes.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pwq-field">
                  <label className="pwq-label" htmlFor="pwq-review-flag">
                    Review flag
                  </label>
                  <select
                    id="pwq-review-flag"
                    className="pwq-select"
                    value={filters.reviewFlag}
                    onChange={(e) => updateFilter('reviewFlag', e.target.value)}
                  >
                    <option value="all">All review statuses</option>
                    <option value="amended">Amended / Revised</option>
                    <option value="superseded">Superseded versions</option>
                    <option value="unreadable_attachment">Unreadable / Incomplete Attachment</option>
                    <option value="stale">Stale Verification (&gt;90 days)</option>
                    <option value="origin_conflict">Origin Difference — Review</option>
                    <option value="source_unavailable">Source Unavailable</option>
                    <option value="date_warning">Date Check Needed</option>
                  </select>
                </div>
              </div>

              <label className="pwq-checkbox-row">
                <input
                  type="checkbox"
                  checked={filters.includeSuperseded}
                  onChange={(e) => updateFilter('includeSuperseded', e.target.checked)}
                />
                Include superseded historical report versions alongside current versions
              </label>

              <p className="pwq-status-line" aria-live="polite">
                Showing {filteredReports.length} report(s) ({contractorReports.length}{' '}
                contractor-submitted, {independentReports.length} independent inspection),{' '}
                {filteredProjects.length} project(s), and {filteredDefects.length} defect notice(s).
                {statusMessage ? ` ${statusMessage}` : ''}
              </p>
            </section>

            {/* Jurisdiction provenance card when narrowed to one jurisdiction */}
            {jurisdictionSummary && (
              <section className="pwq-jurisdiction-box" aria-labelledby="pwq-jur-heading">
                <h2 id="pwq-jur-heading">
                  Jurisdiction Source Provenance: {jurisdictionSummary.jurisdictionLabel}
                </h2>
                <p>
                  <strong>Official source:</strong>{' '}
                  <SafeSourceLink
                    url={jurisdictionSummary.officialSourceUrl}
                    label={jurisdictionSummary.sourceLabel}
                  />
                </p>
                <p>
                  <strong>Published:</strong> {jurisdictionSummary.publicationDate} ·{' '}
                  <strong>Effective:</strong> {jurisdictionSummary.effectiveDate} ·{' '}
                  <strong>Last verified:</strong> {jurisdictionSummary.lastVerifiedDate} (
                  {jurisdictionSummary.freshness.label})
                </p>
                <p className="pwq-muted">{jurisdictionSummary.localTerminologyNote}</p>
              </section>
            )}

            {/* Keyboard-accessible tablist */}
            <nav
              className="pwq-tablist"
              role="tablist"
              aria-label="Portal workspace sections"
            >
              {TABS.map((tab, idx) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`pwq-tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`pwq-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className="pwq-tab"
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  >
                    <Icon size={15} aria-hidden="true" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* TAB 1: Quality Reports (separated by origin) + Charts */}
            {activeTab === 'reports' && (
              <div
                id="pwq-panel-reports"
                role="tabpanel"
                aria-labelledby="pwq-tab-reports"
              >
                {filteredReports.length === 0 ? (
                  <div className="pwq-empty-state">
                    <h2>No quality reports match your filters</h2>
                    <p>
                      Try clearing the search text, switching jurisdictions, or enabling superseded
                      versions to view historical records.
                    </p>
                    <button type="button" className="pwq-btn pwq-btn-primary" onClick={resetFilters}>
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  <>
                    <ReportTable
                      id="pwq-contractor-heading"
                      heading="Contractor-Submitted Quality Test Records"
                      description={RECORD_ORIGINS.contractor_submitted.description}
                      toneClass="pwq-origin-contractor"
                      records={contractorReports}
                      onPrepareRequest={handlePrepareRequest}
                      savedContractRefs={savedContractRefs}
                      onToggleBookmark={toggleBookmark}
                    />

                    <ReportTable
                      id="pwq-independent-heading"
                      heading="Independent Inspection Findings"
                      description={RECORD_ORIGINS.independent_inspection.description}
                      toneClass="pwq-origin-independent"
                      records={independentReports}
                      onPrepareRequest={handlePrepareRequest}
                      savedContractRefs={savedContractRefs}
                      onToggleBookmark={toggleBookmark}
                    />
                  </>
                )}

                <QualitySummaryCharts summaries={chartSummaries} />
              </div>
            )}

            {/* TAB 2: Projects, Phase History & Milestones */}
            {activeTab === 'projects' && (
              <section
                id="pwq-panel-projects"
                role="tabpanel"
                aria-labelledby="pwq-tab-projects"
                className="pwq-section"
              >
                <div className="pwq-section-head">
                  <div>
                    <h2>Projects, Phase Changes &amp; Public Milestone References</h2>
                    <p className="pwq-muted">{PROTECTED_PROCUREMENT_NOTICE}</p>
                  </div>
                </div>

                {filteredProjects.length === 0 ? (
                  <div className="pwq-empty-state">
                    <h3>No projects match the active filters</h3>
                    <p>Reset filters to browse all indexed public works contracts.</p>
                    <button type="button" className="pwq-btn pwq-btn-primary" onClick={resetFilters}>
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  <div className="pwq-card-grid">
                    {filteredProjects.map((p) => {
                      const phaseLabel = PROJECT_PHASES[p.currentPhase]?.label || p.currentPhase;
                      return (
                        <article key={p.id} className="pwq-card">
                          <h3>{p.title}</h3>
                          <div className="pwq-badge-list">
                            <span className="pwq-badge pwq-badge-contractor">{phaseLabel}</span>
                            {p.sourceAvailability === 'unavailable' && (
                              <span className="pwq-badge pwq-badge-danger">Source unavailable</span>
                            )}
                            {p.freshness.isStale && (
                              <span className="pwq-badge pwq-badge-warn">{p.freshness.label}</span>
                            )}
                          </div>

                          <dl className="pwq-dl">
                            <dt>Contract ref</dt>
                            <dd>{p.contractRef}</dd>
                            <dt>Department</dt>
                            <dd>{p.departmentName}</dd>
                            <dt>Jurisdiction</dt>
                            <dd>{p.jurisdictionLabel}</dd>
                            <dt>Current contractor</dt>
                            <dd>{p.contractorLabel}</dd>
                            <dt>Source</dt>
                            <dd>
                              <SafeSourceLink url={p.officialSourceUrl} label={p.sourceLabel} />
                            </dd>
                            <dt>Dates</dt>
                            <dd>
                              Pub: {p.publicationDate} · Eff: {p.effectiveDate} · Verified:{' '}
                              {p.lastVerifiedDate}
                            </dd>
                          </dl>

                          {p.previousContractors?.length > 0 && (
                            <p className="pwq-muted">
                              <strong>Prior contractor transition:</strong>{' '}
                              {p.previousContractors
                                .map((c) => `${c.contractorLabel} (${c.phaseWindow})`)
                                .join('; ')}
                            </p>
                          )}

                          <h4 style={{ margin: '0.6rem 0 0.2rem', fontSize: '0.92rem' }}>
                            Phase transition history
                          </h4>
                          <ul className="pwq-timeline">
                            {p.phaseHistory.map((step, i) => (
                              <li key={`${p.id}-phase-${i}`}>
                                <strong>{step.changedDate}</strong> —{' '}
                                {PROJECT_PHASES[step.phase]?.label || step.phase}: {step.note}
                              </li>
                            ))}
                          </ul>

                          <h4 style={{ margin: '0.7rem 0 0.25rem', fontSize: '0.92rem' }}>
                            Milestone references (non-confidential)
                          </h4>
                          <ul className="pwq-timeline">
                            {p.milestones.map((m) => (
                              <li key={`${p.id}-${m.milestoneRef}`}>
                                <strong>{m.milestoneRef}</strong>: {m.title} ({m.scheduledWindow}) —{' '}
                                {m.disclosureStatus}
                              </li>
                            ))}
                          </ul>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* TAB 3: Defect Notices & Rectifications */}
            {activeTab === 'defects' && (
              <section
                id="pwq-panel-defects"
                role="tabpanel"
                aria-labelledby="pwq-tab-defects"
                className="pwq-section"
              >
                <div className="pwq-section-head">
                  <div>
                    <h2>Published Defect Notices &amp; Rectification Responses</h2>
                    <p className="pwq-muted">
                      Tracks published observations and contractor/authority responses as stated in
                      official sources without assigning legal fault.
                    </p>
                  </div>
                  <div className="pwq-inline-actions">
                    <label className="pwq-label" htmlFor="pwq-defect-status">
                      Notice status
                    </label>
                    <select
                      id="pwq-defect-status"
                      className="pwq-select"
                      style={{ width: 'auto' }}
                      value={filters.defectStatus}
                      onChange={(e) => updateFilter('defectStatus', e.target.value)}
                    >
                      <option value="all">All statuses</option>
                      {Object.values(DEFECT_STATUSES).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="pwq-btn pwq-btn-sm"
                      onClick={handleDownloadDefectsCsv}
                      disabled={filteredDefects.length === 0}
                    >
                      <Download size={13} aria-hidden="true" /> Export CSV
                    </button>
                  </div>
                </div>

                {filteredDefects.length === 0 ? (
                  <div className="pwq-empty-state">
                    <h3>No defect notices match the active filters</h3>
                    <button type="button" className="pwq-btn pwq-btn-primary" onClick={resetFilters}>
                      Reset all filters
                    </button>
                  </div>
                ) : (
                  <div
                    className="pwq-table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Defect notices and rectification responses table"
                  >
                    <table className="pwq-table">
                      <thead>
                        <tr>
                          <th scope="col">Notice ID / Dates</th>
                          <th scope="col">Project &amp; Milestone</th>
                          <th scope="col">Published Observation</th>
                          <th scope="col">Rectification Response</th>
                          <th scope="col">Status &amp; Verification</th>
                          <th scope="col">Source &amp; Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredDefects.map((n) => (
                          <tr key={n.id}>
                            <td>
                              <strong>{n.id}</strong>
                              <div className="pwq-muted">Notice: {n.publishedNoticeDate}</div>
                              <div className="pwq-muted">Eff: {n.effectiveDate}</div>
                              <div className="pwq-muted">Verified: {n.lastVerifiedDate}</div>
                            </td>
                            <td>
                              <div>{n.projectTitle}</div>
                              <div className="pwq-muted">
                                {n.contractRef} · {n.milestoneRef}
                              </div>
                              <div className="pwq-muted">{n.contractorCode}</div>
                            </td>
                            <td>
                              <strong>{n.defectCategory}</strong>
                              <div className="pwq-muted">{n.severityAsPublished}</div>
                              <p style={{ margin: '0.25rem 0 0' }}>{n.summary}</p>
                            </td>
                            <td>
                              {n.rectificationResponse ? (
                                <>
                                  <div>{n.rectificationResponse}</div>
                                  <div className="pwq-muted">Response date: {n.responseDate}</div>
                                </>
                              ) : (
                                <span className="pwq-muted">No response published yet</span>
                              )}
                            </td>
                            <td>
                              <span
                                className={`pwq-badge ${
                                  n.status === 'rectification_verified_by_authority'
                                    ? 'pwq-badge-independent'
                                    : n.status === 'open_response_awaited'
                                      ? 'pwq-badge-warn'
                                      : 'pwq-badge-info'
                                }`}
                              >
                                {n.statusLabel}
                              </span>
                              <div className="pwq-muted" style={{ marginTop: '0.25rem' }}>
                                Verification ref: {n.verificationReportRef || 'Pending / not published'}
                              </div>
                            </td>
                            <td>
                              <div>
                                <SafeSourceLink url={n.officialSourceUrl} label="Official root" />
                              </div>
                              <button
                                type="button"
                                className="pwq-btn pwq-btn-sm"
                                style={{ marginTop: '0.35rem' }}
                                onClick={() =>
                                  handlePrepareRequest({
                                    jurisdictionLabel: n.jurisdictionLabel,
                                    departmentName: n.departmentName,
                                    contractRef: n.contractRef,
                                    projectTitle: n.projectTitle,
                                    milestoneRef: n.milestoneRef,
                                    issueType: 'defect_rectification',
                                    periodOrDocumentRef: n.id,
                                    officialSourceUrl: n.officialSourceUrl || '',
                                  })
                                }
                              >
                                Request update
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* TAB 4: Gaps, Conflicts & Source Correction Log */}
            {activeTab === 'review' && (
              <div
                id="pwq-panel-review"
                role="tabpanel"
                aria-labelledby="pwq-tab-review"
              >
                <section className="pwq-section" aria-labelledby="pwq-absent-heading">
                  <div className="pwq-section-head">
                    <div>
                      <h2 id="pwq-absent-heading">
                        Absent Test Periods &amp; Unreadable-Only Windows ({filteredAbsentPeriods.length})
                      </h2>
                      <p className="pwq-muted">
                        Flags expected reporting windows with no readable disclosed test report so
                        reviewers can request factual clarification.
                      </p>
                    </div>
                  </div>
                  {filteredAbsentPeriods.length === 0 ? (
                    <div className="pwq-empty-state">
                      <p>No absent test periods match the current filter selection.</p>
                    </div>
                  ) : (
                    <div
                      className="pwq-table-scroll"
                      tabIndex={0}
                      role="region"
                      aria-label="Absent test periods table"
                    >
                      <table className="pwq-table">
                        <thead>
                          <tr>
                            <th scope="col">Project / Contract</th>
                            <th scope="col">Milestone &amp; Period</th>
                            <th scope="col">Expected Test Type</th>
                            <th scope="col">Gap Flag</th>
                            <th scope="col">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredAbsentPeriods.map((gap) => (
                            <tr key={gap.id}>
                              <td>
                                <strong>{gap.projectTitle}</strong>
                                <div className="pwq-muted">{gap.contractRef}</div>
                                <div className="pwq-muted">{gap.jurisdictionLabel}</div>
                              </td>
                              <td>
                                {gap.milestoneRef} · {gap.periodLabel}
                              </td>
                              <td>{gap.testType}</td>
                              <td>
                                <span className="pwq-badge pwq-badge-warn">
                                  {gap.gapType === 'unreadable_only'
                                    ? 'Unreadable attachment only'
                                    : 'Absent test period'}
                                </span>
                                <div className="pwq-muted">{gap.reason}</div>
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="pwq-btn pwq-btn-sm"
                                  onClick={() =>
                                    handlePrepareRequest({
                                      jurisdictionLabel: gap.jurisdictionLabel,
                                      departmentName: gap.departmentName,
                                      contractRef: gap.contractRef,
                                      projectTitle: gap.projectTitle,
                                      milestoneRef: gap.milestoneRef,
                                      issueType:
                                        gap.gapType === 'unreadable_only'
                                          ? 'unreadable_attachment'
                                          : 'missing_report',
                                      periodOrDocumentRef: `${gap.periodLabel} (${gap.periodKey}) — ${gap.testType}`,
                                      officialSourceUrl: gap.officialSourceUrl || '',
                                    })
                                  }
                                >
                                  Prepare request
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="pwq-section" aria-labelledby="pwq-conflicts-heading">
                  <h2 id="pwq-conflicts-heading">
                    Contractor vs Independent Record Differences ({dataset.conflicts.length})
                  </h2>
                  <p className="pwq-muted" style={{ marginTop: 0 }}>
                    Lists records where status labels differ or numeric readings diverge by 10% or
                    more. Differences require location/date/method reconciliation and do not allege
                    fraud or prove structural unsafety.
                  </p>
                  <div className="pwq-card-grid">
                    {dataset.conflicts.map((cf) => (
                      <article key={cf.conflictId} className="pwq-card">
                        <h3>
                          {cf.contractRef} · {cf.milestoneRef}
                        </h3>
                        <p className="pwq-muted" style={{ margin: 0 }}>
                          {cf.testType} ({cf.periodKey})
                        </p>
                        <dl className="pwq-dl">
                          <dt>Contractor ({cf.contractorReportId})</dt>
                          <dd>{cf.contractorSummary}</dd>
                          <dt>Independent ({cf.independentReportId})</dt>
                          <dd>{cf.independentSummary}</dd>
                          <dt>Relative difference</dt>
                          <dd>{cf.relativeDiffPct !== null ? `${cf.relativeDiffPct}%` : 'Status differs'}</dd>
                        </dl>
                        <p className="pwq-muted">{cf.note}</p>
                      </article>
                    ))}
                  </div>
                </section>

                <section className="pwq-section" aria-labelledby="pwq-corrections-heading">
                  <h2 id="pwq-corrections-heading">
                    Source Corrections &amp; Revised Reports Log ({dataset.correctionLog.length})
                  </h2>
                  <p className="pwq-muted" style={{ marginTop: 0 }}>
                    Preserves every published revision, unit correction, clerical correction, and
                    corrigendum rather than silently overwriting earlier reports.
                  </p>
                  <div
                    className="pwq-table-scroll"
                    tabIndex={0}
                    role="region"
                    aria-label="Source corrections and amended reports table"
                  >
                    <table className="pwq-table">
                      <thead>
                        <tr>
                          <th scope="col">Amended Date</th>
                          <th scope="col">Contract &amp; Test</th>
                          <th scope="col">Version Chain</th>
                          <th scope="col">Amendment Type</th>
                          <th scope="col">Previous → Revised</th>
                          <th scope="col">Published Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dataset.correctionLog.map((c) => (
                          <tr key={c.id}>
                            <td>{c.amendedDate}</td>
                            <td>
                              <strong>{c.contractRef}</strong>
                              <div className="pwq-muted">{c.testType}</div>
                            </td>
                            <td>
                              {c.previousReportId} ({c.previousVersion}) → {c.revisedReportId} (
                              {c.revisedVersion})
                              <div>
                                <span
                                  className={`pwq-badge ${
                                    c.isCurrent ? 'pwq-badge-independent' : 'pwq-badge-neutral'
                                  }`}
                                >
                                  {c.isCurrent ? 'Current version' : 'Superseded later'}
                                </span>
                              </div>
                            </td>
                            <td>{c.amendmentLabel}</td>
                            <td>
                              <div>{c.previousValueSummary}</div>
                              <div>
                                <strong>→ {c.revisedValueSummary}</strong>
                              </div>
                            </td>
                            <td>{c.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {/* TAB 5: Civil Engineering Quality Glossary */}
            {activeTab === 'glossary' && (
              <section
                id="pwq-panel-glossary"
                role="tabpanel"
                aria-labelledby="pwq-tab-glossary"
                className="pwq-section"
              >
                <div className="pwq-section-head">
                  <div>
                    <h2>Civil Engineering Quality Glossary</h2>
                    <p className="pwq-muted">
                      Plain-language definitions for common test types, units, and disclosure terms.
                    </p>
                  </div>
                  <div className="pwq-field" style={{ minWidth: '240px' }}>
                    <label className="pwq-label" htmlFor="pwq-glossary-search">
                      Filter glossary terms
                    </label>
                    <input
                      id="pwq-glossary-search"
                      type="search"
                      className="pwq-input"
                      value={glossaryQuery}
                      onChange={(e) => setGlossaryQuery(e.target.value)}
                      placeholder="e.g. slump, MPa, DLP, NCR"
                    />
                  </div>
                </div>

                {filteredGlossary.length === 0 ? (
                  <div className="pwq-empty-state">
                    <p>No glossary entries match “{glossaryQuery}”.</p>
                    <button
                      type="button"
                      className="pwq-btn"
                      onClick={() => setGlossaryQuery('')}
                    >
                      Clear glossary search
                    </button>
                  </div>
                ) : (
                  <div className="pwq-card-grid">
                    {filteredGlossary.map((g) => (
                      <article key={g.id} className="pwq-card">
                        <h3>{g.term}</h3>
                        <span className="pwq-badge pwq-badge-info">{g.symbolOrUnit}</span>
                        <p style={{ marginTop: '0.55rem' }}>{g.plainMeaning}</p>
                        <p className="pwq-muted">
                          <strong>What it does not automatically prove:</strong>{' '}
                          {g.doesNotAutomaticallyProve}
                        </p>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* TAB 6: Factual Information Request Draft Builder */}
            {activeTab === 'request' && (
              <section
                id="pwq-panel-request"
                role="tabpanel"
                aria-labelledby="pwq-tab-request"
                className="pwq-section"
              >
                <div className="pwq-section-head">
                  <div>
                    <h2>Prepare a Factual Information Request Draft</h2>
                    <p className="pwq-muted">
                      Client-side draft helper only — nothing is transmitted externally. Personal
                      identifiers (phone, email, Aadhaar, PAN, IFSC, bank numbers) typed in notes are
                      auto-redacted. Verify official PIO offices, fees, and procedures before sending.
                    </p>
                  </div>
                </div>

                <div className="pwq-draft-layout">
                  <div className="pwq-card">
                    <h3>Request Details</h3>
                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-type">
                        Information gap type
                      </label>
                      <select
                        id="pwq-req-type"
                        className="pwq-select"
                        value={requestForm.issueType}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, issueType: e.target.value }))
                        }
                      >
                        <option value="missing_report">Missing / absent test period report</option>
                        <option value="unreadable_attachment">Unreadable or missing annexure</option>
                        <option value="amendment_history">Amendment / corrigendum history</option>
                        <option value="defect_rectification">Defect notice / rectification update</option>
                        <option value="source_unavailable">Unavailable source feed copy</option>
                      </select>
                    </div>

                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-jur">
                        Jurisdiction
                      </label>
                      <input
                        id="pwq-req-jur"
                        className="pwq-input"
                        value={requestForm.jurisdictionLabel}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, jurisdictionLabel: e.target.value }))
                        }
                      />
                    </div>

                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-dept">
                        Department
                      </label>
                      <input
                        id="pwq-req-dept"
                        className="pwq-input"
                        value={requestForm.departmentName}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, departmentName: e.target.value }))
                        }
                      />
                    </div>

                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-contract">
                        Contract reference
                      </label>
                      <input
                        id="pwq-req-contract"
                        className="pwq-input"
                        value={requestForm.contractRef}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, contractRef: e.target.value }))
                        }
                      />
                    </div>

                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-milestone">
                        Milestone reference
                      </label>
                      <input
                        id="pwq-req-milestone"
                        className="pwq-input"
                        value={requestForm.milestoneRef}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, milestoneRef: e.target.value }))
                        }
                      />
                    </div>

                    <div className="pwq-field" style={{ marginBottom: '0.55rem' }}>
                      <label className="pwq-label" htmlFor="pwq-req-period">
                        Period or document reference
                      </label>
                      <input
                        id="pwq-req-period"
                        className="pwq-input"
                        value={requestForm.periodOrDocumentRef}
                        onChange={(e) =>
                          setRequestForm((prev) => ({
                            ...prev,
                            periodOrDocumentRef: e.target.value,
                          }))
                        }
                      />
                    </div>

                    <div className="pwq-field">
                      <label className="pwq-label" htmlFor="pwq-req-notes">
                        Optional factual notes (auto-redacts PII)
                      </label>
                      <textarea
                        id="pwq-req-notes"
                        className="pwq-textarea"
                        value={requestForm.additionalNotes}
                        onChange={(e) =>
                          setRequestForm((prev) => ({ ...prev, additionalNotes: e.target.value }))
                        }
                        placeholder="Describe the missing period or unreadable page factually. Do not enter personal IDs."
                      />
                    </div>

                    {requestDraft.hasRedactions && (
                      <div className="pwq-banner pwq-banner-warn" role="status" style={{ marginTop: '0.6rem' }}>
                        <p style={{ margin: 0 }}>
                          Auto-redacted sensitive patterns from your draft:{' '}
                          {requestDraft.redactionFindings
                            .map((f) => `${f.type} (${f.count})`)
                            .join(', ')}
                          .
                        </p>
                      </div>
                    )}

                    <div className="pwq-inline-actions" style={{ marginTop: '0.75rem' }}>
                      <button type="button" className="pwq-btn" onClick={handleSaveDraftNote}>
                        Save note locally
                      </button>
                      <button type="button" className="pwq-btn" onClick={handleClearSavedPrefs}>
                        Clear saved data
                      </button>
                    </div>
                  </div>

                  <div className="pwq-card">
                    <h3>Preview &amp; Export Draft</h3>
                    <pre className="pwq-draft-preview" aria-label="Generated factual information request draft">
                      {requestDraft.draftText}
                    </pre>
                    <div className="pwq-inline-actions">
                      <button
                        type="button"
                        className="pwq-btn pwq-btn-primary"
                        onClick={handleCopyDraft}
                      >
                        <ClipboardCopy size={14} aria-hidden="true" /> Copy draft
                      </button>
                      <button type="button" className="pwq-btn" onClick={handleDownloadDraft}>
                        <Download size={14} aria-hidden="true" /> Download .txt
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        <footer className="pwq-footer-note">
          <p>{PROTECTED_PROCUREMENT_NOTICE}</p>
          <p>{NEUTRALITY_NOTICE}</p>
        </footer>
      </div>
    </main>
  );
}
