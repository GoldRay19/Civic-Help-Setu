import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CATALOG_REFERENCE_DATE,
  CONSERVATION_NOTICES,
  DATASET_METADATA,
  HERITAGE_AUTHORITIES,
  PROTECTED_MONUMENTS,
} from './catalog.js';
import { SUPPORTED_LANGUAGES, getTranslation } from './i18n.js';
import {
  ACCESS_STATUSES,
  JURISDICTIONS,
  JURISDICTION_RULES,
  REPORT_CATEGORIES,
  REPORT_CATEGORY_LABELS,
  SOURCE_STATUSES,
  WORK_CATEGORIES,
  formatNoticeDate,
} from './schema.js';
import { loadTrackerState, saveTrackerState } from './storage.js';
import {
  buildAmendmentTimeline,
  buildPrintableVisitUpdate,
  computeSummaryMetrics,
  enrichNotices,
  exportNoticesToCsv,
  filterEnrichedNotices,
  getDirectoryFacets,
  loadConservationCatalog,
  resolveResponsibleAuthority,
  validateAndCreateSignageReport,
} from './trackerService.js';
import './tracker.css';

const TABS = [
  { id: 'directory', labelKey: 'directory' },
  { id: 'timeline', labelKey: 'timeline' },
  { id: 'glossary', labelKey: 'glossary' },
  { id: 'report', labelKey: 'report' },
];

const INITIAL_FILTERS = {
  search: '',
  jurisdiction: 'all',
  district: 'all',
  authorityId: 'all',
  workCategory: 'all',
  accessStatus: 'all',
  sourceFilter: 'all',
  includeHistorical: true,
};

function downloadTextFile(filename, content, mimeType = 'text/plain;charset=utf-8') {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatZoneLabel(zone) {
  return String(zone || 'core_monument')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function MonumentConservationTracker({
  loaderFn = loadConservationCatalog,
  initialLoadMode = 'normal',
  autoLoad = false,
  initialCatalog = null,
}) {
  const headingId = useId();
  const printSectionId = useId();
  const tabRefs = useRef({});

  const stored = useMemo(() => loadTrackerState(), []);
  const [language, setLanguage] = useState(stored.language || 'en');
  const [reports, setReports] = useState(stored.reports || []);
  const [activeTab, setActiveTab] = useState('directory');

  // Catalog load state: supports SSR-ready default catalog plus async reload/error/unavailable states
  const defaultCatalog = useMemo(
    () =>
      initialCatalog || {
        sourceAvailable: true,
        unavailableReason: null,
        metadata: DATASET_METADATA,
        authorities: HERITAGE_AUTHORITIES,
        monuments: PROTECTED_MONUMENTS,
        notices: CONSERVATION_NOTICES,
      },
    [initialCatalog],
  );

  const [loadState, setLoadState] = useState(autoLoad ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [catalogMode, setCatalogMode] = useState(initialLoadMode);
  const [catalog, setCatalog] = useState(defaultCatalog);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [timelineMonumentId, setTimelineMonumentId] = useState('all');
  const [printMonumentId, setPrintMonumentId] = useState(PROTECTED_MONUMENTS[0].id);
  const [printGroupName, setPrintGroupName] = useState('');
  const [showPrintPanel, setShowPrintPanel] = useState(false);
  const [liveMessage, setLiveMessage] = useState('');

  // Report form state
  const [reportForm, setReportForm] = useState({
    monumentId: PROTECTED_MONUMENTS[1].id, // multi-agency site by default to highlight routing
    zone: 'approach_road',
    category: REPORT_CATEGORIES.DAMAGED_SIGNAGE,
    observationDate: CATALOG_REFERENCE_DATE,
    locationHint: '',
    description: '',
  });
  const [reportErrors, setReportErrors] = useState([]);
  const [reportSuccess, setReportSuccess] = useState(null);

  const t = useMemo(() => getTranslation(language), [language]);

  const fetchCatalog = useCallback(
    async (mode = 'normal', isRetry = false) => {
      setLoadState('loading');
      setLoadError('');
      setCatalogMode(mode);
      if (isRetry) {
        setRetryCount((prev) => prev + 1);
      } else {
        setRetryCount(0);
      }
      try {
        const result = await loaderFn({ simulateMode: mode });
        setCatalog(result);
        setLoadState('ready');
        if (!result.sourceAvailable) {
          setLiveMessage('Upstream heritage notice source is currently unavailable.');
        } else {
          setLiveMessage(`Loaded ${result.notices.length} conservation notices.`);
        }
      } catch (err) {
        setLoadState('error');
        setLoadError(err?.message || 'Unable to load conservation notices.');
        setLiveMessage('Failed to load conservation notices. You can retry or check official portals.');
      }
    },
    [loaderFn],
  );

  useEffect(() => {
    if (autoLoad) {
      fetchCatalog(initialLoadMode, false);
    }
  }, [autoLoad, initialLoadMode, fetchCatalog]);

  useEffect(() => {
    saveTrackerState({ language, reports });
  }, [language, reports]);

  const effectiveNoticesRaw = useMemo(
    () => catalog.notices ?? [],
    [catalog.notices],
  );

  const referenceDate = catalog.metadata?.referenceDate || CATALOG_REFERENCE_DATE;
  const monuments = catalog.monuments || PROTECTED_MONUMENTS;
  const authorities = catalog.authorities || HERITAGE_AUTHORITIES;

  const enrichedNotices = useMemo(
    () =>
      enrichNotices({
        notices: effectiveNoticesRaw,
        monuments,
        authorities,
        referenceDate,
      }),
    [effectiveNoticesRaw, monuments, authorities, referenceDate],
  );

  const facets = useMemo(
    () => getDirectoryFacets(monuments, authorities),
    [monuments, authorities],
  );

  const filteredNotices = useMemo(
    () => filterEnrichedNotices(enrichedNotices, filters),
    [enrichedNotices, filters],
  );

  const metrics = useMemo(() => computeSummaryMetrics(enrichedNotices), [enrichedNotices]);

  const activeEmergencies = useMemo(
    () => filteredNotices.filter((n) => n.isEmergency && !n.isHistorical),
    [filteredNotices],
  );
  const routineAndOther = useMemo(
    () => filteredNotices.filter((n) => !(n.isEmergency && !n.isHistorical)),
    [filteredNotices],
  );

  const timelineEvents = useMemo(
    () => buildAmendmentTimeline(enrichedNotices, timelineMonumentId),
    [enrichedNotices, timelineMonumentId],
  );

  const printMonument = useMemo(
    () => monuments.find((m) => m.id === printMonumentId) || monuments[0] || null,
    [monuments, printMonumentId],
  );

  const printableUpdate = useMemo(
    () =>
      buildPrintableVisitUpdate({
        monument: printMonument,
        notices: enrichedNotices,
        referenceDate,
        groupName: printGroupName,
      }),
    [printMonument, enrichedNotices, referenceDate, printGroupName],
  );

  const reportMonument = useMemo(
    () => monuments.find((m) => m.id === reportForm.monumentId) || null,
    [monuments, reportForm.monumentId],
  );

  const availableZones = useMemo(() => {
    if (!reportMonument?.zoneAuthorityMap) return ['core_monument'];
    return Object.keys(reportMonument.zoneAuthorityMap);
  }, [reportMonument]);

  const liveRouting = useMemo(
    () =>
      resolveResponsibleAuthority({
        monumentId: reportForm.monumentId,
        zone: reportForm.zone,
        monuments,
        authorities,
        referenceDate,
      }),
    [reportForm.monumentId, reportForm.zone, monuments, authorities, referenceDate],
  );

  const handleTabKeyDown = (event, idx) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (idx + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (idx - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      setActiveTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setLiveMessage('All search and filter criteria cleared.');
  };

  const handleReportMonumentChange = (newId) => {
    const target = monuments.find((m) => m.id === newId);
    const firstZone = target?.zoneAuthorityMap ? Object.keys(target.zoneAuthorityMap)[0] : 'core_monument';
    setReportForm((prev) => ({ ...prev, monumentId: newId, zone: firstZone }));
    setReportErrors([]);
    setReportSuccess(null);
  };

  const handleReportSubmit = (event) => {
    event.preventDefault();
    setReportErrors([]);
    setReportSuccess(null);

    const result = validateAndCreateSignageReport(reportForm, {
      monuments,
      authorities,
      referenceDate,
    });

    if (!result.ok) {
      setReportErrors(result.errors);
      setLiveMessage('Report validation failed. Please review highlighted safeguards.');
      return;
    }

    setReports((prev) => [result.report, ...prev]);
    setReportSuccess(result.report);
    setReportForm((prev) => ({ ...prev, locationHint: '', description: '' }));
    setLiveMessage(
      `Local report draft ${result.report.id} prepared for ${result.report.routedAuthority.name}.`,
    );
  };

  const handlePrintUpdate = () => {
    setShowPrintPanel(true);
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleCopyPrintable = async () => {
    if (!printableUpdate) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(printableUpdate.plainText);
        setLiveMessage('Printable site visit update copied to clipboard.');
      } else {
        setLiveMessage('Clipboard API unavailable in this browser; use Download TXT instead.');
      }
    } catch {
      setLiveMessage('Could not copy automatically; use Download TXT instead.');
    }
  };

  const handleExportCsv = () => {
    const csv = exportNoticesToCsv(filteredNotices);
    downloadTextFile('monument-conservation-notices.csv', csv, 'text/csv;charset=utf-8');
    setLiveMessage(`Exported ${filteredNotices.length} notice rows as formula-safe CSV.`);
  };

  return (
    <main className="mct-root" aria-labelledby={headingId}>
      <div className="mct-sr-only" role="status" aria-live="polite">
        {liveMessage}
      </div>

      <header className="mct-header mct-no-print">
        <div className="mct-header-top">
          <div>
            <p className="mct-eyebrow">{t.pageEyebrow}</p>
            <h1 id={headingId}>{t.pageTitle}</h1>
          </div>
          <div className="mct-lang-box">
            <label htmlFor="mct-language-select">Language</label>
            <select
              id="mct-language-select"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                setLiveMessage(`Switched guidance language to ${e.target.value}.`);
              }}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </div>
        </div>
        <p className="mct-subtitle">{t.pageSubtitle}</p>

        <section className="mct-banner-grid" aria-label="Provenance and safety policies">
          <div className="mct-banner mct-banner-provenance">
            <strong>Reference Data &amp; Official Source Separation</strong>
            <p>
              {catalog.metadata?.disclaimer || DATASET_METADATA.disclaimer} Official source metadata
              is displayed separately from plain-language editorial notes. Reference date:{' '}
              {formatNoticeDate(referenceDate)}.
            </p>
          </div>
          <div className="mct-banner mct-banner-security">
            <strong>Monument Security &amp; Privacy Safeguard</strong>
            <p>
              Exact sensitive GPS coordinates, CCTV/alarm details, guard schedules, artifact storage
              locations, and personal identifiers are blocked or redacted to protect heritage sites
              and visitors.
            </p>
          </div>
          <div className="mct-banner mct-banner-lang">
            <strong>Source Language Transparency</strong>
            <p>{t.sourceLanguageNote}</p>
          </div>
        </section>
      </header>

      {/* Summary KPIs */}
      <section className="mct-kpi-grid mct-no-print" aria-label="Conservation directory summary">
        <div className="mct-kpi-card">
          <span className="mct-kpi-label">Indexed Monuments</span>
          <strong className="mct-kpi-value">{metrics.monumentCount}</strong>
        </div>
        <div className="mct-kpi-card mct-kpi-emergency">
          <span className="mct-kpi-label">Active Emergency Advisories</span>
          <strong className="mct-kpi-value">{metrics.emergencyCount}</strong>
        </div>
        <div className="mct-kpi-card">
          <span className="mct-kpi-label">Active Routine Notices</span>
          <strong className="mct-kpi-value">{metrics.routineCount}</strong>
        </div>
        <div className="mct-kpi-card mct-kpi-warning">
          <span className="mct-kpi-label">Conflicting Multi-Agency</span>
          <strong className="mct-kpi-value">{metrics.conflictCount}</strong>
        </div>
        <div className="mct-kpi-card mct-kpi-warning">
          <span className="mct-kpi-label">Stale / Unavailable Source</span>
          <strong className="mct-kpi-value">{metrics.staleOrUnavailableCount}</strong>
        </div>
        <div className="mct-kpi-card">
          <span className="mct-kpi-label">Public Tender Linked</span>
          <strong className="mct-kpi-value">{metrics.tenderLinkedCount}</strong>
        </div>
      </section>

      {/* Navigation Tabs */}
      <div
        className="mct-tabs mct-no-print"
        role="tablist"
        aria-label="Conservation tracker sections"
      >
        {TABS.map((tab, idx) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              id={`mct-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`mct-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className={`mct-tab${isSelected ? ' mct-tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {t.tabs[tab.labelKey]}
            </button>
          );
        })}
      </div>

      {/* Data source recovery toolbar */}
      <div className="mct-toolbar mct-no-print" role="region" aria-label="Source controls and exports">
        <div className="mct-toolbar-group">
          <button
            type="button"
            className="mct-btn mct-btn-secondary"
            onClick={() => fetchCatalog('normal', false)}
          >
            Refresh Source Feed
          </button>
          <button
            type="button"
            className="mct-btn mct-btn-secondary"
            onClick={() => setShowPrintPanel((prev) => !prev)}
            aria-expanded={showPrintPanel}
            aria-controls={printSectionId}
          >
            {showPrintPanel ? 'Hide Printable Group Update' : 'Printable School / Tour Update'}
          </button>
        </div>
        <div className="mct-toolbar-group">
          <button
            type="button"
            className="mct-btn mct-btn-secondary"
            onClick={handleExportCsv}
            disabled={filteredNotices.length === 0}
          >
            Export Filtered CSV
          </button>
        </div>
      </div>

      {/* Printable School & Tour Group Update Panel */}
      {showPrintPanel && printableUpdate && (
        <section
          id={printSectionId}
          className="mct-print-panel"
          aria-labelledby="mct-print-heading"
        >
          <div className="mct-print-controls mct-no-print">
            <h2 id="mct-print-heading">Printable Site Visit Update (Schools &amp; Tour Groups)</h2>
            <div className="mct-filter-row">
              <div className="mct-field">
                <label htmlFor="mct-print-monument">Monument</label>
                <select
                  id="mct-print-monument"
                  value={printMonumentId}
                  onChange={(e) => setPrintMonumentId(e.target.value)}
                >
                  {monuments.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.district} ({m.id})
                    </option>
                  ))}
                </select>
              </div>
              <div className="mct-field">
                <label htmlFor="mct-print-group">School / Group Name (optional)</label>
                <input
                  id="mct-print-group"
                  type="text"
                  placeholder="e.g., Grade 8 History Club"
                  value={printGroupName}
                  onChange={(e) => setPrintGroupName(e.target.value)}
                />
              </div>
            </div>
            <div className="mct-toolbar-group">
              <button type="button" className="mct-btn mct-btn-primary" onClick={handlePrintUpdate}>
                Print Update
              </button>
              <button type="button" className="mct-btn mct-btn-secondary" onClick={handleCopyPrintable}>
                Copy Plain Text
              </button>
              <button
                type="button"
                className="mct-btn mct-btn-secondary"
                onClick={() =>
                  downloadTextFile(
                    `site-visit-update-${printableUpdate.monument.id.toLowerCase()}.txt`,
                    printableUpdate.plainText,
                  )
                }
              >
                Download TXT
              </button>
            </div>
          </div>

          <article className="mct-print-sheet">
            <h3>
              {printableUpdate.monument.name} ({printableUpdate.monument.id})
            </h3>
            <p className="mct-print-meta">
              {printableUpdate.monument.district}, {printableUpdate.monument.state} ·{' '}
              {printableUpdate.monument.protectionLevel} · Reference Date:{' '}
              {formatNoticeDate(printableUpdate.referenceDate)}
              {printableUpdate.groupName ? ` · Group: ${printableUpdate.groupName}` : ''}
            </p>
            {printableUpdate.monument.duplicateGroupKey && (
              <p className="mct-callout mct-callout-warning">
                <strong>Duplicate name check:</strong> {printableUpdate.monument.schoolGroupNote}
              </p>
            )}
            {printableUpdate.hasConflict && (
              <p className="mct-callout mct-callout-emergency">
                <strong>Conflicting notices detected:</strong> Verify both issuing authorities before
                confirming group travel.
              </p>
            )}
            {printableUpdate.hasStaleOrUnavailable && (
              <p className="mct-callout mct-callout-warning">
                <strong>Freshness alert:</strong> At least one notice is stale or has an unavailable
                official source link.
              </p>
            )}
            <pre className="mct-print-pre">{printableUpdate.plainText}</pre>
          </article>
        </section>
      )}

      {/* Async / Error / Unavailable Source States */}
      {loadState === 'loading' && (
        <LoadingState
          title="Loading conservation notices"
          message="Fetching monument directories, official source references, and verification dates..."
        />
      )}

      {loadState === 'error' && (
        <ErrorState
          title="Unable to retrieve conservation notice feed"
          message={loadError}
          errorCode="SOURCE_FETCH_ERROR"
          onRetry={() => fetchCatalog('normal', true)}
          retryLabel="Retry Source Feed"
          retryCount={retryCount}
          maxRetries={3}
          fallbackContent={
            <div className="mct-recovery-box">
              <p>
                <strong>Recovery guidance:</strong> Do not assume a monument is open or closed while
                the feed is unreachable. Check official portals directly:
              </p>
              <ul>
                <li>
                  <a href="https://asi.nic.in/" target="_blank" rel="noopener noreferrer">
                    Archaeological Survey of India (asi.nic.in)
                  </a>
                </li>
                <li>
                  <a href="https://eprocure.gov.in/" target="_blank" rel="noopener noreferrer">
                    Central Public Procurement Portal (eprocure.gov.in)
                  </a>
                </li>
              </ul>
            </div>
          }
        />
      )}

      {loadState === 'ready' && !catalog.sourceAvailable && (
        <section className="mct-callout mct-callout-warning" role="alert">
          <h2>Official Source Feed Currently Unavailable</h2>
          <p>{catalog.unavailableReason}</p>
          <p>
            <strong>Recovery guidance:</strong> Retry later or verify directly via the ASI or State
            Archaeology portals listed under the verified authority directory.
          </p>
          <button
            type="button"
            className="mct-btn mct-btn-secondary"
            onClick={() => fetchCatalog('normal', false)}
          >
            Reconnect to Notice Feed
          </button>
        </section>
      )}

      {/* Main Tab Panels */}
      {loadState === 'ready' && catalog.sourceAvailable && (
        <>
          {/* TAB 1: DIRECTORY & NOTICES */}
          <section
            id="mct-panel-directory"
            role="tabpanel"
            aria-labelledby="mct-tab-directory"
            hidden={activeTab !== 'directory'}
            className="mct-panel"
          >
            <h2 className="mct-section-title">Search &amp; Filter Conservation Notices</h2>
            <form
              className="mct-filters mct-no-print"
              onSubmit={(e) => e.preventDefault()}
              aria-label="Filter monuments and notices"
            >
              <div className="mct-filter-grid">
                <div className="mct-field mct-field-wide">
                  <label htmlFor="mct-search">
                    Search monument name, ID, district, notice ref, or tender
                  </label>
                  <input
                    id="mct-search"
                    type="search"
                    placeholder="e.g., Royal Stepwell, ASI-RJ-055, Dausa, PMC..."
                    value={filters.search}
                    onChange={(e) => handleFilterChange('search', e.target.value)}
                  />
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-jurisdiction">Jurisdiction</label>
                  <select
                    id="mct-filter-jurisdiction"
                    value={filters.jurisdiction}
                    onChange={(e) => handleFilterChange('jurisdiction', e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {Object.values(JURISDICTION_RULES).map((rule) => (
                      <option key={rule.id} value={rule.id}>
                        {rule.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-district">District</label>
                  <select
                    id="mct-filter-district"
                    value={filters.district}
                    onChange={(e) => handleFilterChange('district', e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {facets.districts.map((dist) => (
                      <option key={dist} value={dist}>
                        {dist}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-authority">Authority</label>
                  <select
                    id="mct-filter-authority"
                    value={filters.authorityId}
                    onChange={(e) => handleFilterChange('authorityId', e.target.value)}
                  >
                    <option value="all">All authorities</option>
                    {facets.authorities.map((auth) => (
                      <option key={auth.id} value={auth.id}>
                        {auth.shortName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-category">Work Category</label>
                  <select
                    id="mct-filter-category"
                    value={filters.workCategory}
                    onChange={(e) => handleFilterChange('workCategory', e.target.value)}
                  >
                    <option value="all">Routine &amp; Emergency</option>
                    <option value={WORK_CATEGORIES.EMERGENCY_STRUCTURAL_ADVISORY}>
                      Emergency Structural Advisories only
                    </option>
                    <option value={WORK_CATEGORIES.ROUTINE_CONSERVATION}>
                      Routine Conservation Work only
                    </option>
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-status">Visitor Access Status</label>
                  <select
                    id="mct-filter-status"
                    value={filters.accessStatus}
                    onChange={(e) => handleFilterChange('accessStatus', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.values(ACCESS_STATUSES).map((st) => (
                      <option key={st} value={st}>
                        {t.statusLabels[st] || st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-filter-source">Source / Verification Filter</label>
                  <select
                    id="mct-filter-source"
                    value={filters.sourceFilter}
                    onChange={(e) => handleFilterChange('sourceFilter', e.target.value)}
                  >
                    <option value="all">All source states</option>
                    <option value="with_tender">With public tender / work-order link</option>
                    <option value="stale_or_unavailable">Stale or unavailable source</option>
                    <option value="conflicts_only">Conflicting multi-agency notices</option>
                  </select>
                </div>
              </div>

              <div className="mct-filter-footer">
                <label className="mct-checkbox">
                  <input
                    type="checkbox"
                    checked={filters.includeHistorical}
                    onChange={(e) => handleFilterChange('includeHistorical', e.target.checked)}
                  />
                  Include superseded &amp; withdrawn notices
                </label>
                <div className="mct-toolbar-group">
                  <span className="mct-result-count" aria-live="polite">
                    Showing {filteredNotices.length} of {enrichedNotices.length} notices
                  </span>
                  <button type="button" className="mct-btn mct-btn-secondary" onClick={handleResetFilters}>
                    Reset Filters
                  </button>
                </div>
              </div>
            </form>

            {filteredNotices.length === 0 ? (
              <EmptyState
                title="No matching conservation notices"
                message="Try broadening your search term, switching district or jurisdiction to All, or including historical superseded notices."
                actionLabel="Reset Filters"
                onAction={handleResetFilters}
                provenanceNote={`Dataset mode: ${catalogMode === 'normal' ? 'Reference fixtures' : catalogMode}`}
              />
            ) : (
              <>
                {/* Separated Emergency Structural Advisories Section */}
                {activeEmergencies.length > 0 && (
                  <section
                    className="mct-notice-group mct-group-emergency"
                    aria-labelledby="mct-emergency-heading"
                  >
                    <h3 id="mct-emergency-heading" className="mct-group-heading mct-heading-emergency">
                      Emergency Structural Advisories ({activeEmergencies.length})
                    </h3>
                    <p className="mct-group-note">
                      Strictly separated from routine conservation work. Reopening dates stay
                      explicitly unpublished until an official structural clearance order is issued.
                    </p>
                    <div className="mct-card-list">
                      {activeEmergencies.map((item) => (
                        <NoticeCard
                          key={item.id}
                          item={item}
                          t={t}
                          onSelectForTimeline={(monumentId) => {
                            setTimelineMonumentId(monumentId);
                            setActiveTab('timeline');
                          }}
                          onSelectForReport={(monumentId) => {
                            handleReportMonumentChange(monumentId);
                            setActiveTab('report');
                          }}
                          onSelectForPrint={(monumentId) => {
                            setPrintMonumentId(monumentId);
                            setShowPrintPanel(true);
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {/* Routine Conservation & Historical Records Section */}
                {routineAndOther.length > 0 && (
                  <section
                    className="mct-notice-group"
                    aria-labelledby="mct-routine-heading"
                  >
                    <h3 id="mct-routine-heading" className="mct-group-heading">
                      Routine Conservation Works &amp; Notice History ({routineAndOther.length})
                    </h3>
                    <div className="mct-card-list">
                      {routineAndOther.map((item) => (
                        <NoticeCard
                          key={item.id}
                          item={item}
                          t={t}
                          onSelectForTimeline={(monumentId) => {
                            setTimelineMonumentId(monumentId);
                            setActiveTab('timeline');
                          }}
                          onSelectForReport={(monumentId) => {
                            handleReportMonumentChange(monumentId);
                            setActiveTab('report');
                          }}
                          onSelectForPrint={(monumentId) => {
                            setPrintMonumentId(monumentId);
                            setShowPrintPanel(true);
                          }}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </section>

          {/* TAB 2: AMENDMENT TIMELINE */}
          <section
            id="mct-panel-timeline"
            role="tabpanel"
            aria-labelledby="mct-tab-timeline"
            hidden={activeTab !== 'timeline'}
            className="mct-panel"
          >
            <div className="mct-section-header">
              <h2 className="mct-section-title">Notice Amendments &amp; Withdrawn Restrictions Timeline</h2>
              <div className="mct-field">
                <label htmlFor="mct-timeline-monument">Filter timeline by monument</label>
                <select
                  id="mct-timeline-monument"
                  value={timelineMonumentId}
                  onChange={(e) => setTimelineMonumentId(e.target.value)}
                >
                  <option value="all">All monuments</option>
                  {monuments.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.district} ({m.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {timelineEvents.length === 0 ? (
              <EmptyState
                title="No timeline records"
                message="No amendments or notices are recorded for the selected monument."
                actionLabel="Show All Monuments"
                onAction={() => setTimelineMonumentId('all')}
              />
            ) : (
              <ol className="mct-timeline">
                {timelineEvents.map((evt) => (
                  <li key={evt.id} className={`mct-timeline-item mct-evt-${evt.eventType}`}>
                    <div className="mct-timeline-head">
                      <span className="mct-badge mct-badge-neutral">{evt.eventType.replace('_', ' ')}</span>
                      <span className="mct-timeline-date">
                        Published: {formatNoticeDate(evt.date, t.unpublishedText)}
                      </span>
                      <span className="mct-timeline-date">
                        Effective: {formatNoticeDate(evt.effectiveDate, t.unpublishedText)}
                      </span>
                      <span className="mct-timeline-date">
                        Verified: {formatNoticeDate(evt.lastVerifiedDate, t.unpublishedText)}
                      </span>
                    </div>
                    <h3>
                      {evt.monumentName} <span className="mct-mono">({evt.monumentId})</span> — {evt.district}
                    </h3>
                    <p className="mct-timeline-ref">
                      Notice Ref: <strong>{evt.documentRef || t.unpublishedText}</strong> · {evt.authorityName}
                    </p>
                    <p>{evt.title}</p>
                    {evt.supersedesRef && (
                      <p className="mct-timeline-link">Supersedes / amends: {evt.supersedesRef}</p>
                    )}
                    {evt.supersededByRef && (
                      <p className="mct-callout mct-callout-warning">
                        Replaced by newer notice: <strong>{evt.supersededByRef}</strong>
                      </p>
                    )}
                    {evt.conflictsWithRef && (
                      <p className="mct-callout mct-callout-emergency">
                        Conflicts with active notice: <strong>{evt.conflictsWithRef}</strong>
                      </p>
                    )}
                    {evt.withdrawalReason && (
                      <p className="mct-timeline-link">Withdrawal reason: {evt.withdrawalReason}</p>
                    )}
                    {evt.isStale && (
                      <p className="mct-badge mct-badge-warning">Needs re-verification</p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* TAB 3: MULTILINGUAL GUIDANCE & GLOSSARY */}
          <section
            id="mct-panel-glossary"
            role="tabpanel"
            aria-labelledby="mct-tab-glossary"
            hidden={activeTab !== 'glossary'}
            className="mct-panel"
          >
            <h2 className="mct-section-title">Multilingual Heritage Terminology &amp; Visitor Guidance</h2>
            <p className="mct-group-note">{t.sourceLanguageNote}</p>

            <div className="mct-glossary-grid">
              {t.glossary.map((entry) => (
                <article key={entry.term} className="mct-glossary-card">
                  <h3>{entry.term}</h3>
                  <p>{entry.definition}</p>
                </article>
              ))}
            </div>

            <section className="mct-checklist-box" aria-labelledby="mct-checklist-heading">
              <h3 id="mct-checklist-heading">Pre-Visit Checklist (Accessible &amp; Group Visits)</h3>
              <ul>
                {t.visitorChecklist.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </section>

            <section className="mct-jurisdiction-box" aria-labelledby="mct-jurisdiction-heading">
              <h3 id="mct-jurisdiction-heading">Jurisdiction Rules Reference</h3>
              <div className="mct-table-wrap">
                <table className="mct-table">
                  <thead>
                    <tr>
                      <th scope="col">Jurisdiction</th>
                      <th scope="col">Framework</th>
                      <th scope="col">Stale Threshold</th>
                      <th scope="col">Visitor Guidance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.values(JURISDICTION_RULES).map((rule) => (
                      <tr key={rule.id}>
                        <td>{rule.label}</td>
                        <td>{rule.statuteLabel}</td>
                        <td>{rule.staleAfterDays} days</td>
                        <td>{rule.guidance}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </section>

          {/* TAB 4: REPORT DAMAGED SIGNAGE / INACCESSIBLE INFO */}
          <section
            id="mct-panel-report"
            role="tabpanel"
            aria-labelledby="mct-tab-report"
            hidden={activeTab !== 'report'}
            className="mct-panel"
          >
            <h2 className="mct-section-title">Report Damaged Signage or Inaccessible Visitor Information</h2>
            <p className="mct-group-note">
              Drafts stay strictly inside your browser storage (nothing is transmitted externally).
              Select the affected monument and zone to resolve the verified responsible heritage
              authority, including on multi-agency sites.
            </p>

            <div className="mct-report-layout">
              <form className="mct-report-form" onSubmit={handleReportSubmit} noValidate>
                <div className="mct-field">
                  <label htmlFor="mct-report-monument">Protected Monument</label>
                  <select
                    id="mct-report-monument"
                    value={reportForm.monumentId}
                    onChange={(e) => handleReportMonumentChange(e.target.value)}
                  >
                    {monuments.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} — {m.district}, {m.state} ({m.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-report-zone">Affected Site Zone</label>
                  <select
                    id="mct-report-zone"
                    value={reportForm.zone}
                    onChange={(e) => setReportForm((prev) => ({ ...prev, zone: e.target.value }))}
                  >
                    {availableZones.map((zone) => (
                      <option key={zone} value={zone}>
                        {formatZoneLabel(zone)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-report-category">Issue Category</label>
                  <select
                    id="mct-report-category"
                    value={reportForm.category}
                    onChange={(e) => setReportForm((prev) => ({ ...prev, category: e.target.value }))}
                  >
                    {Object.entries(REPORT_CATEGORY_LABELS).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-report-date">Observation Date (optional)</label>
                  <input
                    id="mct-report-date"
                    type="date"
                    value={reportForm.observationDate}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, observationDate: e.target.value }))
                    }
                  />
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-report-location">
                    Public Landmark / Gate Location (no exact GPS coordinates)
                  </label>
                  <input
                    id="mct-report-location"
                    type="text"
                    placeholder="e.g., East Public Gate ticket queue board"
                    value={reportForm.locationHint}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, locationHint: e.target.value }))
                    }
                  />
                </div>

                <div className="mct-field">
                  <label htmlFor="mct-report-description">
                    Factual Issue Description (personal info auto-redacted; security gaps blocked)
                  </label>
                  <textarea
                    id="mct-report-description"
                    rows={4}
                    placeholder="Describe damaged signage, missing diversion arrows, or unreadable accessibility notice..."
                    value={reportForm.description}
                    onChange={(e) =>
                      setReportForm((prev) => ({ ...prev, description: e.target.value }))
                    }
                  />
                </div>

                {reportErrors.length > 0 && (
                  <div className="mct-callout mct-callout-emergency" role="alert">
                    <strong>Report not saved — review safeguards:</strong>
                    <ul>
                      {reportErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {reportSuccess && (
                  <div className="mct-callout mct-callout-success" role="status">
                    <strong>Draft report saved locally: {reportSuccess.id}</strong>
                    <p>
                      Routed to: <strong>{reportSuccess.routedAuthority.name}</strong> (
                      {reportSuccess.routedAuthority.publicDeskLabel}).
                    </p>
                    {reportSuccess.redactionsApplied.length > 0 && (
                      <p>
                        Auto-redacted personal fields:{' '}
                        {reportSuccess.redactionsApplied.join(', ')}.
                      </p>
                    )}
                  </div>
                )}

                <button type="submit" className="mct-btn mct-btn-primary">
                  Prepare Routed Report Draft
                </button>
              </form>

              <aside className="mct-routing-card" aria-labelledby="mct-routing-heading">
                <h3 id="mct-routing-heading">Verified Authority Routing Target</h3>
                {liveRouting.resolved ? (
                  <>
                    <p className="mct-routing-name">{liveRouting.authority.name}</p>
                    <p>
                      <strong>Desk:</strong> {liveRouting.authority.publicDeskLabel}
                    </p>
                    <p>
                      <strong>Monument ID:</strong>{' '}
                      <span className="mct-mono">{liveRouting.monument.id}</span>
                    </p>
                    <p>
                      <strong>Zone Selected:</strong> {formatZoneLabel(liveRouting.zone)}
                    </p>
                    {liveRouting.isMultiAgency && (
                      <p className="mct-badge mct-badge-info">
                        Multi-agency site: changing zone updates custodian routing
                      </p>
                    )}
                    <p>
                      <strong>Contact Verification Date:</strong>{' '}
                      {formatNoticeDate(liveRouting.authority.lastVerifiedDate, t.unpublishedText)}
                    </p>
                    <p>
                      <strong>Direct Email / Phone:</strong> Not hardcoded (verify on official
                      portal to avoid stale contacts).
                    </p>
                    <p>
                      <a
                        href={liveRouting.authority.verifiedContactUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Open Official Authority Contact Portal
                      </a>
                    </p>
                    {liveRouting.contactWarning && (
                      <p className="mct-callout mct-callout-warning">{liveRouting.contactWarning}</p>
                    )}
                  </>
                ) : (
                  <p>{liveRouting.reason}</p>
                )}

                {reports.length > 0 && (
                  <div className="mct-saved-reports">
                    <h4>Saved Local Drafts ({reports.length})</h4>
                    <ul>
                      {reports.map((rep) => (
                        <li key={rep.id}>
                          <strong>{rep.id}</strong> — {rep.monumentName} ({rep.monumentId}) →{' '}
                          {rep.routedAuthority.name}
                          <div className="mct-report-desc">{rep.description}</div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </aside>
            </div>
          </section>
        </>
      )}
    </main>
  );
}

function NoticeCard({
  item,
  t,
  onSelectForTimeline,
  onSelectForReport,
  onSelectForPrint,
}) {
  const statusLabel = t.statusLabels[item.accessStatus] || item.accessStatus;
  const categoryLabel = t.categoryLabels[item.workCategory] || item.workCategory;
  const rule = JURISDICTION_RULES[item.jurisdiction];

  return (
    <article
      className={`mct-card${item.isEmergency ? ' mct-card-emergency' : ''}${
        item.isHistorical ? ' mct-card-historical' : ''
      }`}
    >
      <div className="mct-card-top">
        <div className="mct-badges">
          <span
            className={`mct-badge ${
              item.isEmergency ? 'mct-badge-emergency' : 'mct-badge-routine'
            }`}
          >
            {categoryLabel}
          </span>
          <span className={`mct-badge mct-badge-status-${item.accessStatus}`}>{statusLabel}</span>
          {rule && <span className="mct-badge mct-badge-neutral">{rule.shortLabel}</span>}
          {item.jurisdiction === JURISDICTIONS.MULTI_AGENCY && (
            <span className="mct-badge mct-badge-info">Multi-Agency Site</span>
          )}
          {item.isDuplicateName && (
            <span className="mct-badge mct-badge-warning">Duplicate Name — Check ID</span>
          )}
          {item.freshness.status === SOURCE_STATUSES.STALE && (
            <span className="mct-badge mct-badge-warning">Stale Verification</span>
          )}
          {item.sourceStatus === SOURCE_STATUSES.UNAVAILABLE && (
            <span className="mct-badge mct-badge-emergency">Source Unavailable</span>
          )}
        </div>
        <span className="mct-mono mct-doc-ref">{item.documentRef || t.unpublishedText}</span>
      </div>

      <h4 className="mct-card-title">
        {item.monument?.name || item.monumentId}{' '}
        <span className="mct-mono">({item.monumentId})</span>
      </h4>
      <p className="mct-card-location">
        {item.monument ? `${item.monument.district}, ${item.monument.state}` : 'District unavailable'}{' '}
        · {item.authority?.name || item.authorityId}
        {item.phaseLabel ? ` · ${item.phaseLabel}` : ''}
      </p>
      <p className="mct-card-headline">{item.title}</p>

      {/* Alerts for conflicts, supersession, stale/unavailable data */}
      {item.hasConflict && (
        <div className="mct-callout mct-callout-emergency" role="note">
          <strong>Conflicting active notice:</strong> Conflicts with{' '}
          <span className="mct-mono">{item.conflictsWithRef}</span> issued by another authority for
          this site. Verify both notices before travelling.
        </div>
      )}
      {item.supersededByRef && (
        <div className="mct-callout mct-callout-warning" role="note">
          <strong>Superseded record:</strong> Replaced by newer notice{' '}
          <span className="mct-mono">{item.supersededByRef}</span>.
        </div>
      )}
      {item.withdrawalReason && (
        <div className="mct-callout mct-callout-info" role="note">
          <strong>Restriction withdrawn:</strong> {item.withdrawalReason}
        </div>
      )}
      {item.freshness.isStale && (
        <div className="mct-callout mct-callout-warning" role="note">
          <strong>Verification notice:</strong> {item.freshness.reason}
        </div>
      )}

      {/* Separated Official Source Record vs Editorial Explanation */}
      <div className="mct-layer-grid">
        <div className="mct-layer-box mct-layer-official">
          <h5>Official Source Record ({item.officialRecord.sourceLanguage.toUpperCase()})</h5>
          <p>{item.officialRecord.summary || t.unpublishedText}</p>
          <dl className="mct-meta-dl">
            <div>
              <dt>Jurisdiction</dt>
              <dd>{rule ? rule.label : item.jurisdiction}</dd>
            </div>
            <div>
              <dt>Publication Date</dt>
              <dd>{formatNoticeDate(item.publicationDate, t.unpublishedText)}</dd>
            </div>
            <div>
              <dt>Effective Date</dt>
              <dd>{formatNoticeDate(item.effectiveDate, t.unpublishedText)}</dd>
            </div>
            <div>
              <dt>Expected Reopening</dt>
              <dd>{formatNoticeDate(item.expectedReopeningDate, t.unpublishedText)}</dd>
            </div>
            <div>
              <dt>Last Verified</dt>
              <dd>{formatNoticeDate(item.lastVerifiedDate, t.unpublishedText)}</dd>
            </div>
            <div>
              <dt>Official Source</dt>
              <dd>
                {item.sourceUrl ? (
                  <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
                    {item.officialRecord.sourceLabel || 'Open Official Notice'}
                  </a>
                ) : (
                  <span>Unavailable / Not published</span>
                )}
              </dd>
            </div>
            <div>
              <dt>Tender / Work Order</dt>
              <dd>
                {item.tenderUrl ? (
                  <a href={item.tenderUrl} target="_blank" rel="noopener noreferrer">
                    {item.tenderRef || 'View Public Tender Notice'}
                  </a>
                ) : (
                  <span>No public tender/work-order link published</span>
                )}
              </dd>
            </div>
          </dl>
        </div>

        <div className="mct-layer-box mct-layer-editorial">
          <h5>Plain-Language Editorial Guide</h5>
          <p>{item.editorialExplanation.plainSummary || 'No editorial explanation added yet.'}</p>
          {item.editorialExplanation.diversionNotes && (
            <p>
              <strong>Temporary Diversion:</strong> {item.editorialExplanation.diversionNotes}
            </p>
          )}
          {item.accessibleRoutes.length > 0 && (
            <div className="mct-sublist">
              <strong>Accessible Routes:</strong>
              <ul>
                {item.accessibleRoutes.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          )}
          {item.facilitiesAffected.length > 0 && (
            <div className="mct-sublist">
              <strong>Facilities Impact:</strong>
              <ul>
                {item.facilitiesAffected.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}
          {item.editorialExplanation.reviewNote && (
            <p className="mct-review-note">
              <em>Reviewer note:</em> {item.editorialExplanation.reviewNote}
            </p>
          )}
        </div>
      </div>

      <div className="mct-card-actions mct-no-print">
        <button
          type="button"
          className="mct-btn mct-btn-secondary"
          onClick={() => onSelectForTimeline(item.monumentId)}
        >
          View Amendment Timeline
        </button>
        <button
          type="button"
          className="mct-btn mct-btn-secondary"
          onClick={() => onSelectForPrint(item.monumentId)}
        >
          Printable Visit Sheet
        </button>
        <button
          type="button"
          className="mct-btn mct-btn-secondary"
          onClick={() => onSelectForReport(item.monumentId)}
        >
          Report Signage Issue
        </button>
      </div>
    </article>
  );
}
