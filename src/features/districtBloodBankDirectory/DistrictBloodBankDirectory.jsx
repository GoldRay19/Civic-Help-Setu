/**
 * @file DistrictBloodBankDirectory.jsx
 * @description Accessible, responsive, privacy-conscious District Blood Bank Licence,
 * Component Availability and Voluntary Donation Directory (#6442).
 *
 * Route: /learn/district-blood-bank-licence-directory
 * Auto-discovered via src/learn/routes/district-blood-bank-licence-directory.js
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DEFAULT_REFERENCE_DATE,
  OUT_OF_SCOPE_NOTICE,
  SAMPLE_DATA_NOTICE,
  validateDirectoryDataset,
} from './schemas.js';
import { createInitialDataset } from './catalog.js';
import {
  buildFilterOptions,
  enrichCentreRecord,
  exportDirectoryCsv,
  exportDirectoryJson,
  filterCentres,
  summarizeDirectoryHealth,
  validateAndCreateLocalReport,
} from './engine.js';
import { loadOverlay, saveOverlay } from './storage.js';
import {
  AuthorityAndDonationGuidePanel,
  CentreDirectoryPanel,
  LicenceCheckPanel,
  ReportListingPanel,
  SourcesAuditPanel,
} from './DirectoryPanels.jsx';
import './directory.css';

const TABS = [
  { id: 'directory', label: 'Blood Centres' },
  { id: 'guide', label: 'Authority & Donation Guide' },
  { id: 'licence', label: 'Licence Reference Helper' },
  { id: 'report', label: 'Report Incorrect Listing' },
  { id: 'sources', label: 'Official Sources' },
];

const INITIAL_FILTERS = {
  query: '',
  stateCode: 'all',
  district: 'all',
  department: 'all',
  centreType: 'all',
  component: 'all',
  healthStatus: 'all',
  voluntaryOnly: false,
  only24x7: false,
  bookmarkedOnly: false,
  sortBy: 'name',
};

const INITIAL_REPORT_DRAFT = {
  centreId: '',
  category: '',
  userLicenceRef: '',
  supportingSourceUrl: '',
  summary: '',
  evidenceNote: '',
};

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function DistrictBloodBankDirectory({
  initialDataset,
  referenceDate = DEFAULT_REFERENCE_DATE,
}) {
  const dataset = useMemo(() => initialDataset || createInitialDataset(), [initialDataset]);
  const datasetValidation = useMemo(() => validateDirectoryDataset(dataset), [dataset]);

  const [overlay, setOverlay] = useState(() => loadOverlay());
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [reportDraft, setReportDraft] = useState(INITIAL_REPORT_DRAFT);
  const [reportErrors, setReportErrors] = useState({});
  const [announcement, setAnnouncement] = useState('');
  const [copiedReportId, setCopiedReportId] = useState(null);

  const tabRefs = useRef([]);
  const reportHeadingRef = useRef(null);
  const shouldFocusReportRef = useRef(false);

  useEffect(() => {
    if (activeTab === 'report' && shouldFocusReportRef.current) {
      shouldFocusReportRef.current = false;
      reportHeadingRef.current?.focus();
    }
  }, [activeTab]);

  const authoritiesById = useMemo(
    () => new Map((dataset.authorities || []).map((auth) => [auth.id, auth])),
    [dataset.authorities],
  );

  const enrichedCentres = useMemo(
    () =>
      (dataset.centres || []).map((centre) =>
        enrichCentreRecord(centre, authoritiesById, referenceDate),
      ),
    [dataset.centres, authoritiesById, referenceDate],
  );

  const centresById = useMemo(
    () => new Map(enrichedCentres.map((centre) => [centre.id, centre])),
    [enrichedCentres],
  );

  const filterOptions = useMemo(() => buildFilterOptions(enrichedCentres), [enrichedCentres]);

  const filteredCentres = useMemo(
    () =>
      filterCentres(enrichedCentres, {
        ...filters,
        bookmarkedIds: overlay.bookmarkedCentreIds,
      }),
    [enrichedCentres, filters, overlay.bookmarkedCentreIds],
  );

  const healthSummary = useMemo(
    () => summarizeDirectoryHealth(enrichedCentres),
    [enrichedCentres],
  );

  function updateOverlay(nextOverlay) {
    setOverlay(nextOverlay);
    saveOverlay(nextOverlay);
  }

  function handleToggleLowBandwidth() {
    const nextMode = !overlay.lowBandwidthMode;
    updateOverlay({ ...overlay, lowBandwidthMode: nextMode });
    setAnnouncement(
      nextMode ? 'Low-bandwidth layout enabled.' : 'Standard layout enabled.',
    );
  }

  function handleFilterChange(field, value) {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    setAnnouncement('All directory filters cleared.');
  }

  function handleToggleBookmark(centreId) {
    const exists = overlay.bookmarkedCentreIds.includes(centreId);
    const nextIds = exists
      ? overlay.bookmarkedCentreIds.filter((id) => id !== centreId)
      : [...overlay.bookmarkedCentreIds, centreId];
    updateOverlay({ ...overlay, bookmarkedCentreIds: nextIds });
    setAnnouncement(exists ? 'Bookmark removed.' : 'Centre saved to local bookmarks.');
  }

  function handleStartReport(centreId) {
    setReportDraft((prev) => ({ ...prev, centreId }));
    setReportErrors({});
    shouldFocusReportRef.current = true;
    setActiveTab('report');
    setAnnouncement('Opened local incorrect-listing report form for the selected centre.');
  }

  function handleReportFieldChange(field, value) {
    setReportDraft((prev) => ({ ...prev, [field]: value }));
    if (reportErrors[field]) {
      setReportErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  }

  function handleSubmitReport(event) {
    event.preventDefault();
    const result = validateAndCreateLocalReport(
      reportDraft,
      centresById,
      new Date().toISOString(),
    );
    if (!result.valid) {
      setReportErrors(result.errors);
      setAnnouncement('Please fix the highlighted errors in the report form.');
      return;
    }
    const nextReports = [result.report, ...overlay.localReports];
    updateOverlay({ ...overlay, localReports: nextReports });
    setReportDraft(INITIAL_REPORT_DRAFT);
    setReportErrors({});
    setAnnouncement(
      result.report.redactionApplied
        ? 'Local draft saved with sensitive details automatically redacted. Nothing was submitted externally.'
        : 'Local draft saved in your browser. Nothing was submitted externally.',
    );
  }

  function handleDeleteReport(reportId) {
    const nextReports = overlay.localReports.filter((item) => item.id !== reportId);
    updateOverlay({ ...overlay, localReports: nextReports });
    setAnnouncement('Local report draft deleted.');
  }

  function handleClearAllReports() {
    updateOverlay({ ...overlay, localReports: [] });
    setAnnouncement('All local report drafts cleared.');
  }

  async function handleCopySummary(reportId, text) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedReportId(reportId);
      setAnnouncement('Redacted report summary copied to clipboard.');
    } catch {
      setCopiedReportId(null);
      setAnnouncement('Clipboard copy was unavailable; select the summary text manually.');
    }
  }

  function handleExportCsv() {
    const csv = exportDirectoryCsv(filteredCentres);
    triggerDownload('blood-centre-directory-sample.csv', csv, 'text/csv;charset=utf-8');
    setAnnouncement(`Exported ${filteredCentres.length} directory records as CSV.`);
  }

  function handleExportJson() {
    const json = exportDirectoryJson(filteredCentres, referenceDate);
    triggerDownload('blood-centre-directory-sample.json', json, 'application/json;charset=utf-8');
    setAnnouncement(`Exported ${filteredCentres.length} directory records as JSON.`);
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const target = TABS[nextIndex];
    setActiveTab(target.id);
    tabRefs.current[nextIndex]?.focus();
  }

  const attentionCount =
    healthSummary.stale +
    healthSummary.unavailable +
    healthSummary.conflicting +
    healthSummary.missing_provenance;

  return (
    <main className={`dbb-root ${overlay.lowBandwidthMode ? 'dbb-low-bandwidth' : ''}`}>
      <a href="#dbb-main-panel" className="dbb-skip-link">
        Skip to active section
      </a>

      <nav aria-label="Breadcrumb" className="dbb-breadcrumb">
        <Link to="/learn" className="dbb-back-link">
          &larr; Back to Learn directory
        </Link>
      </nav>

      <header className="dbb-header">
        <div className="dbb-header-top">
          <div>
            <p className="dbb-kicker">Public Health Directory · Issue #6442</p>
            <h1>District Blood Bank Licence, Component Availability &amp; Voluntary Donation Directory</h1>
            <p className="dbb-lead">
              Explore licensed blood centre reference records, component capabilities, operating
              details, official e-RaktKosh availability links, data freshness checks, and
              voluntary donation guidance across Indian states and districts.
            </p>
          </div>
          <div className="dbb-toolbar">
            <button
              type="button"
              className={`dbb-btn ${overlay.lowBandwidthMode ? 'dbb-btn--pressed' : ''}`}
              aria-pressed={overlay.lowBandwidthMode}
              onClick={handleToggleLowBandwidth}
            >
              {overlay.lowBandwidthMode ? 'Low-bandwidth mode: On' : 'Low-bandwidth mode'}
            </button>
          </div>
        </div>

        <div className="dbb-banner dbb-banner--warning" role="note">
          <p>
            <strong>Important limitations:</strong> {OUT_OF_SCOPE_NOTICE}
          </p>
        </div>

        <div className="dbb-banner dbb-banner--sample" role="note">
          <p>
            <strong>Sample data &amp; privacy notice:</strong> {SAMPLE_DATA_NOTICE} Reference date:{' '}
            <strong>{referenceDate}</strong>.
          </p>
        </div>

        {!datasetValidation.valid && (
          <div className="dbb-banner dbb-banner--warning" role="alert">
            <p>
              <strong>Dataset validation warning:</strong> {datasetValidation.errors.join(' ')}
            </p>
          </div>
        )}
      </header>

      <section aria-label="Directory freshness summary" className="dbb-stats">
        <div className="dbb-stat-card">
          <div className="dbb-stat-value">{healthSummary.total}</div>
          <div className="dbb-stat-label">Sample blood centres ({filterOptions.states.length} states/UTs)</div>
        </div>
        <div className="dbb-stat-card">
          <div className="dbb-stat-value">{healthSummary.healthy}</div>
          <div className="dbb-stat-label">Recently verified (&le;60 days)</div>
        </div>
        <div className="dbb-stat-card">
          <div className="dbb-stat-value">{healthSummary.review_due_soon}</div>
          <div className="dbb-stat-label">Review due (61–90 days)</div>
        </div>
        <div className="dbb-stat-card">
          <div className="dbb-stat-value">{attentionCount}</div>
          <div className="dbb-stat-label">
            Needs check (stale, unavailable, conflicting, or missing)
          </div>
        </div>
        <div className="dbb-stat-card">
          <div className="dbb-stat-value">{healthSummary.voluntaryCentres}</div>
          <div className="dbb-stat-label">Voluntary donation desks listed</div>
        </div>
      </section>

      <div className="dbb-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <div role="tablist" aria-label="Blood bank directory sections" className="dbb-tablist">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`dbb-tab-${tab.id}`}
              type="button"
              role="tab"
              className="dbb-tab"
              aria-selected={isSelected}
              aria-controls="dbb-main-panel"
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
              {tab.id === 'report' && overlay.localReports.length > 0
                ? ` (${overlay.localReports.length})`
                : ''}
            </button>
          );
        })}
      </div>

      <div
        id="dbb-main-panel"
        role="tabpanel"
        aria-labelledby={`dbb-tab-${activeTab}`}
        tabIndex={0}
      >
        {activeTab === 'directory' && (
          <CentreDirectoryPanel
            centres={filteredCentres}
            totalCount={enrichedCentres.length}
            filters={filters}
            filterOptions={filterOptions}
            bookmarkedIds={overlay.bookmarkedCentreIds}
            onFilterChange={handleFilterChange}
            onResetFilters={handleResetFilters}
            onToggleBookmark={handleToggleBookmark}
            onStartReport={handleStartReport}
            onExportCsv={handleExportCsv}
            onExportJson={handleExportJson}
          />
        )}

        {activeTab === 'guide' && (
          <AuthorityAndDonationGuidePanel referenceDate={referenceDate} />
        )}

        {activeTab === 'licence' && (
          <LicenceCheckPanel
            authorities={dataset.authorities}
            centres={enrichedCentres}
            referenceDate={referenceDate}
          />
        )}

        {activeTab === 'report' && (
          <ReportListingPanel
            centres={enrichedCentres}
            reportDraft={reportDraft}
            reportErrors={reportErrors}
            localReports={overlay.localReports}
            reportHeadingRef={reportHeadingRef}
            onFieldChange={handleReportFieldChange}
            onSubmitReport={handleSubmitReport}
            onDeleteReport={handleDeleteReport}
            onClearAllReports={handleClearAllReports}
            onCopySummary={handleCopySummary}
            copiedReportId={copiedReportId}
          />
        )}

        {activeTab === 'sources' && (
          <SourcesAuditPanel sources={dataset.sources} referenceDate={referenceDate} />
        )}
      </div>
    </main>
  );
}
