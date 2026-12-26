import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CATEGORY_BY_ID,
  CERTIFICATE_TYPE_LABELS,
  DEFAULT_REFERENCE_DATE,
  JURISDICTION_RULES,
  NATIONAL_PORTALS,
  PHYSICAL_STATUS_LABELS,
  PUBLICATION_STATUS,
  QUERY_MISSING_RECORD_OPTIONS,
  SOURCE_AVAILABILITY,
  STALE_AFTER_DAYS,
  TERMINOLOGY_GUIDE,
  WORK_CATEGORIES,
} from './constants.js';
import { GRANT_DATASET_METADATA } from './dataset.js';
import {
  buildAnalyticsSummary,
  buildDocumentTimeline,
  buildFactualQueryDraft,
  buildFilterOptions,
  exportWorksToCsv,
  exportWorksToJson,
  filterGrantWorks,
  formatInrAmount,
  loadGrantDataset,
  triggerFileDownload,
} from './grantEngine.js';
import { sanitizeOfficialUrl } from './privacy.js';
import { CategoryBreakdownCharts } from './Charts.jsx';
import './styles.css';

const TABS = [
  { id: 'works', label: 'Grants & Works' },
  { id: 'certificates', label: 'Certificates & Inspections' },
  { id: 'charts', label: 'Charts & Downloads' },
  { id: 'flags', label: 'Flags & Revisions' },
  { id: 'glossary', label: 'Plain-Language Guide' },
  { id: 'query', label: 'Prepare Records Query' },
];

export default function SchoolInfrastructureGrantExplorer({
  initialRecords = null,
  loader = null,
  initialMode = 'ready',
  referenceDate = DEFAULT_REFERENCE_DATE,
  showStatePreviewControls = true,
}) {
  const [dataMode, setDataMode] = useState(initialMode);
  const [status, setStatus] = useState(initialRecords ? 'ready' : 'loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [metadata, setMetadata] = useState(GRANT_DATASET_METADATA);
  const [indexedRecords, setIndexedRecords] = useState(() =>
    Array.isArray(initialRecords) ? initialRecords : []
  );

  const [activeTab, setActiveTab] = useState('works');
  const [searchQuery, setSearchQuery] = useState('');
  const [stateFilter, setStateFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [schemeFilter, setSchemeFilter] = useState('all');
  const [fyFilter, setFyFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [specialFilter, setSpecialFilter] = useState('all');
  const [expandedWorkId, setExpandedWorkId] = useState(null);

  // Certificates tab filters
  const [docTypeFilter, setDocTypeFilter] = useState('all');
  const [docSortOrder, setDocSortOrder] = useState('desc');

  // Glossary tab filter
  const [glossaryQuery, setGlossaryQuery] = useState('');

  // Query builder state (strictly local, never sent anywhere)
  const [queryWorkId, setQueryWorkId] = useState('');
  const [queryStateCode, setQueryStateCode] = useState('MH');
  const [queryCustomSchoolName, setQueryCustomSchoolName] = useState('');
  const [queryCustomSchoolCode, setQueryCustomSchoolCode] = useState('');
  const [queryCustomDistrict, setQueryCustomDistrict] = useState('');
  const [queryRequestedRecords, setQueryRequestedRecords] = useState([
    'sanction_order',
    'completion_certificate',
  ]);
  const [queryNotes, setQueryNotes] = useState('');

  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  const fetchData = useCallback(
    async (modeToLoad) => {
      setStatus('loading');
      setErrorMessage('');
      setErrorCode('');
      try {
        const result = await loadGrantDataset({
          mode: modeToLoad,
          loader,
          referenceDate,
        });
        setMetadata(result.metadata || GRANT_DATASET_METADATA);
        setIndexedRecords(result.records || []);
        setStatus(result.records.length === 0 ? 'empty' : 'ready');
        setAnnouncement(
          result.records.length === 0
            ? 'No grant disclosure records are currently loaded.'
            : `Loaded ${result.records.length} school infrastructure grant records.`
        );
      } catch (err) {
        setIndexedRecords([]);
        const isUnavailable = err?.code === 'SOURCE_UNAVAILABLE';
        setErrorCode(isUnavailable ? 'SOURCE_UNAVAILABLE' : 'LOAD_ERROR');
        setErrorMessage(err?.message || 'Unable to load school infrastructure grant disclosures.');
        setStatus(isUnavailable ? 'unavailable' : 'error');
        setAnnouncement(
          isUnavailable
            ? 'Official disclosure source is temporarily unavailable.'
            : 'Error loading grant disclosures. Recovery options are shown.'
        );
      }
    },
    [loader, referenceDate]
  );

  useEffect(() => {
    if (Array.isArray(initialRecords) && dataMode === 'ready' && !loader) {
      return;
    }
    let cancelled = false;
    (async () => {
      if (!cancelled) {
        await fetchData(dataMode);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [dataMode, fetchData, initialRecords, loader]);

  const filterOptions = useMemo(() => buildFilterOptions(indexedRecords), [indexedRecords]);

  const filteredWorks = useMemo(
    () =>
      filterGrantWorks(indexedRecords, {
        query: searchQuery,
        stateCode: stateFilter,
        district: districtFilter,
        scheme: schemeFilter,
        financialYear: fyFilter,
        category: categoryFilter,
        specialFilter,
      }),
    [
      indexedRecords,
      searchQuery,
      stateFilter,
      districtFilter,
      schemeFilter,
      fyFilter,
      categoryFilter,
      specialFilter,
    ]
  );

  const summary = useMemo(() => buildAnalyticsSummary(filteredWorks), [filteredWorks]);
  const fullSummary = useMemo(() => buildAnalyticsSummary(indexedRecords), [indexedRecords]);

  const documentTimeline = useMemo(
    () =>
      buildDocumentTimeline(indexedRecords, {
        sortOrder: docSortOrder,
        docType: docTypeFilter,
        category: categoryFilter,
      }),
    [indexedRecords, docSortOrder, docTypeFilter, categoryFilter]
  );

  const allFlags = useMemo(
    () => indexedRecords.flatMap((record) => record._flags || []),
    [indexedRecords]
  );

  const worksWithRevisions = useMemo(
    () =>
      indexedRecords.filter(
        (record) =>
          record._revisions?.hasRevisedSanction ||
          (record.expenditure?.revisions || []).length > 0
      ),
    [indexedRecords]
  );

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return TERMINOLOGY_GUIDE;
    return TERMINOLOGY_GUIDE.filter(
      (item) =>
        item.term.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.plainMeaning.toLowerCase().includes(q) ||
        item.commonMisreading.toLowerCase().includes(q)
    );
  }, [glossaryQuery]);

  const selectedQueryWork = useMemo(
    () => indexedRecords.find((r) => r.id === queryWorkId) || null,
    [indexedRecords, queryWorkId]
  );

  const queryDraft = useMemo(
    () =>
      buildFactualQueryDraft({
        work: selectedQueryWork,
        stateCode: queryStateCode,
        customSchoolName: queryCustomSchoolName,
        customSchoolCode: queryCustomSchoolCode,
        customDistrict: queryCustomDistrict,
        requestedRecords: queryRequestedRecords,
        additionalNotes: queryNotes,
        referenceDate,
      }),
    [
      selectedQueryWork,
      queryStateCode,
      queryCustomSchoolName,
      queryCustomSchoolCode,
      queryCustomDistrict,
      queryRequestedRecords,
      queryNotes,
      referenceDate,
    ]
  );

  const handleResetFilters = () => {
    setSearchQuery('');
    setStateFilter('all');
    setDistrictFilter('all');
    setSchemeFilter('all');
    setFyFilter('all');
    setCategoryFilter('all');
    setSpecialFilter('all');
    setAnnouncement('All filters reset.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handlePrepareQueryForWork = (work) => {
    setQueryWorkId(work.id);
    setQueryStateCode(work.jurisdiction?.stateCode || 'MH');
    const suggested = [];
    if (!work.sanction?.orderNumber) suggested.push('sanction_order');
    if (work.releases?.publicationStatus !== PUBLICATION_STATUS.PUBLISHED) {
      suggested.push('release_stages');
    }
    if (!work.procurement?.linked) suggested.push('procurement_notice');
    if (work._flags?.some((f) => f.code === 'split_funding_mismatch')) {
      suggested.push('split_funding');
    }
    if (work._flags?.some((f) => f.code === 'missing_reporting_period')) {
      suggested.push('missing_period');
    }
    if (
      work._flags?.some(
        (f) => f.code === 'expenditure_exceeds_released' || f.code === 'tranche_total_mismatch'
      )
    ) {
      suggested.push('total_reconciliation');
    }
    if (work._revisions?.hasCorrectedExpenditure) suggested.push('expenditure_revision');
    suggested.push('inspection_record', 'completion_certificate');
    setQueryRequestedRecords([...new Set(suggested)]);
    setActiveTab('query');
    setAnnouncement(`Opened factual query builder pre-filled for ${work.schoolName}.`);
  };

  const handleDownloadCsv = () => {
    const csv = exportWorksToCsv(filteredWorks);
    triggerFileDownload('school-infrastructure-grants.csv', csv, 'text/csv;charset=utf-8');
    setAnnouncement(`Downloaded CSV table for ${filteredWorks.length} works.`);
  };

  const handleDownloadJson = () => {
    const json = exportWorksToJson(filteredWorks, { referenceDate });
    triggerFileDownload(
      'school-infrastructure-grants.json',
      json,
      'application/json;charset=utf-8'
    );
    setAnnouncement(`Downloaded JSON dataset for ${filteredWorks.length} works.`);
  };

  const handleCopyDraft = async () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(queryDraft.text);
        setAnnouncement('Factual query draft copied to clipboard.');
        return;
      } catch {
        // Fallback announcement below
      }
    }
    setAnnouncement('Select and copy the query draft text, or download the .txt file.');
  };

  const handleDownloadDraft = () => {
    triggerFileDownload(
      'factual-records-query-draft.txt',
      queryDraft.text,
      'text/plain;charset=utf-8'
    );
    setAnnouncement('Downloaded factual public records query draft.');
  };

  const toggleQueryRecordOption = (id) => {
    setQueryRequestedRecords((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="sige-page">
      <div className="sige-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <header className="sige-hero">
        <p className="sige-eyebrow">Public Education Infrastructure Accountability</p>
        <h1>School Infrastructure Grant Utilization &amp; Completion Certificate Explorer</h1>
        <p className="sige-lead">
          Source-linked explorer separating sanctioned amounts, published release stages, reported
          expenditure, and independently verified physical completion certificates for classrooms,
          sanitation, laboratories, ramps, and drinking water works.
        </p>
        <div className="sige-notice-banner" role="note">
          <strong>Data provenance notice:</strong> {metadata.disclaimer} Official links below point
          to real HTTPS government portals. Nothing entered in the query builder is transmitted
          anywhere, and student or staff personal information must never be included.
        </div>
        <div className="sige-meta-strip">
          <span>
            <strong>Provenance:</strong> {metadata.provenanceLabel}
          </span>
          <span>
            <strong>Dataset version:</strong> {metadata.datasetVersion}
          </span>
          <span>
            <strong>Reference date:</strong> {referenceDate}
          </span>
          <span>
            <strong>Stale threshold:</strong> &gt;{STALE_AFTER_DAYS} days since last verified
          </span>
          <span>
            <strong>Next review:</strong> {metadata.nextScheduledReviewDate}
          </span>
        </div>
      </header>

      {showStatePreviewControls && (
        <div className="sige-state-bar" role="region" aria-label="Source retrieval state preview">
          <span>
            <strong>Source state:</strong>{' '}
            {status === 'loading'
              ? 'Loading disclosures…'
              : status === 'ready'
                ? 'Loaded'
                : status === 'empty'
                  ? 'Empty dataset'
                  : status === 'unavailable'
                    ? 'Source unavailable'
                    : 'Retrieval error'}
          </span>
          <div className="sige-state-controls">
            <button
              type="button"
              className={`sige-btn sige-btn-sm ${dataMode === 'ready' && status === 'ready' ? 'sige-btn-active' : ''}`}
              onClick={() => {
                if (dataMode === 'ready') {
                  fetchData('ready');
                } else {
                  setDataMode('ready');
                }
              }}
            >
              Loaded
            </button>
            <button
              type="button"
              className={`sige-btn sige-btn-sm ${status === 'empty' ? 'sige-btn-active' : ''}`}
              onClick={() => {
                if (dataMode === 'empty') {
                  fetchData('empty');
                } else {
                  setDataMode('empty');
                }
              }}
            >
              Empty
            </button>
            <button
              type="button"
              className={`sige-btn sige-btn-sm ${status === 'error' ? 'sige-btn-active' : ''}`}
              onClick={() => {
                if (dataMode === 'error') {
                  fetchData('error');
                } else {
                  setDataMode('error');
                }
              }}
            >
              Error
            </button>
            <button
              type="button"
              className={`sige-btn sige-btn-sm ${status === 'unavailable' ? 'sige-btn-active' : ''}`}
              onClick={() => {
                if (dataMode === 'unavailable') {
                  fetchData('unavailable');
                } else {
                  setDataMode('unavailable');
                }
              }}
            >
              Unavailable source
            </button>
          </div>
        </div>
      )}

      {status === 'loading' && (
        <section className="sige-status-panel" aria-busy="true" aria-label="Loading grant disclosures">
          <h2>Loading school infrastructure grant disclosures…</h2>
          <p className="sige-inline-muted">
            Checking sanction orders, release stages, completion certificates, and freshness flags.
          </p>
          <div className="sige-skeleton" style={{ width: '92%' }} />
          <div className="sige-skeleton" style={{ width: '76%' }} />
          <div className="sige-skeleton" style={{ width: '84%' }} />
        </section>
      )}

      {(status === 'error' || status === 'unavailable') && (
        <section
          className="sige-status-panel"
          data-kind={status}
          role="alert"
          aria-live="assertive"
        >
          <h2>
            {status === 'unavailable'
              ? 'Official disclosure source is temporarily unavailable'
              : 'Could not retrieve grant disclosures'}
          </h2>
          <p>{errorMessage}</p>
          <p className="sige-inline-muted">
            Recovery guidance: Retry loading the dataset below, check the official state or
            national portals directly, or use the Plain-Language Guide and Prepare Records Query
            tabs offline.
          </p>
          {errorCode === 'SOURCE_UNAVAILABLE' && (
            <p className="sige-inline-muted">
              No amounts or completion statuses are invented while the upstream source is offline.
            </p>
          )}
          <div className="sige-actions-row">
            <button
              type="button"
              className="sige-btn sige-btn-primary"
              onClick={() => {
                setDataMode('ready');
                fetchData('ready');
              }}
            >
              Retry loading disclosures
            </button>
            <button
              type="button"
              className="sige-btn"
              onClick={() => {
                setActiveTab('query');
              }}
            >
              Open factual query builder
            </button>
          </div>
        </section>
      )}

      {status === 'empty' && (
        <section className="sige-status-panel" data-kind="empty" role="status">
          <h2>No grant disclosure records available yet</h2>
          <p>
            No school infrastructure grant records were returned for the current source view. This
            does not mean a school received zero funding—disclosures may not have been published or
            indexed yet.
          </p>
          <div className="sige-actions-row">
            <button
              type="button"
              className="sige-btn sige-btn-primary"
              onClick={() => {
                setDataMode('ready');
                fetchData('ready');
              }}
            >
              Reload sample reference dataset
            </button>
            <button
              type="button"
              className="sige-btn"
              onClick={() => setActiveTab('query')}
            >
              Prepare missing-records query
            </button>
          </div>
        </section>
      )}

      {status === 'ready' && (
        <>
          <section className="sige-kpi-grid" aria-label="Grant disclosure summary metrics">
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Indexed Works</span>
              <span className="sige-kpi-value">{summary.totalWorks}</span>
              <span className="sige-kpi-note">
                of {fullSummary.totalWorks} in reference index
              </span>
            </div>
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Published Sanctioned</span>
              <span className="sige-kpi-value">
                {summary.publishedSanctionedCount > 0
                  ? formatInrAmount(summary.publishedSanctionedTotal, { compact: true })
                  : 'Unpublished'}
              </span>
              <span className="sige-kpi-note">
                {summary.unpublishedSanctionedCount} work(s) unpublished
              </span>
            </div>
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Reported Expenditure</span>
              <span className="sige-kpi-value">
                {summary.publishedExpenditureTotal > 0
                  ? formatInrAmount(summary.publishedExpenditureTotal, { compact: true })
                  : 'Not published'}
              </span>
              <span className="sige-kpi-note">Financial booking only</span>
            </div>
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Verified Complete</span>
              <span className="sige-kpi-value">
                {summary.verifiedCompleteCount} / {summary.totalWorks}
              </span>
              <span className="sige-kpi-note">Requires final CC / independent check</span>
            </div>
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Flagged for Review</span>
              <span className="sige-kpi-value">{summary.flaggedWorksCount}</span>
              <span className="sige-kpi-note">
                {summary.totalFlagsCount} total verification flag(s)
              </span>
            </div>
            <div className="sige-kpi-card">
              <span className="sige-kpi-label">Stale / Unavailable</span>
              <span className="sige-kpi-value">{summary.staleOrUnavailableCount}</span>
              <span className="sige-kpi-note">Needs source re-verification</span>
            </div>
          </section>

          {fullSummary.staleOrUnavailableCount > 0 && (
            <div className="sige-notice-banner" role="status">
              <strong>Stale or unavailable sources detected:</strong>{' '}
              {fullSummary.staleOrUnavailableCount} record(s) are either older than{' '}
              {STALE_AFTER_DAYS} days since last verification or linked to an unavailable upstream
              source. They are visibly flagged rather than silently shown as current.{' '}
              <button
                type="button"
                className="sige-btn sige-btn-sm"
                onClick={() => {
                  setActiveTab('works');
                  setSpecialFilter('stale_or_unavailable');
                }}
              >
                Review stale/unavailable
              </button>
            </div>
          )}
        </>
      )}

      <div className="sige-tabs" role="tablist" aria-label="Grant explorer sections">
        {TABS.map((tab, index) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`sige-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`sige-panel-${tab.id}`}
              tabIndex={isSelected ? 0 : -1}
              className="sige-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
              {tab.id === 'flags' && allFlags.length > 0 ? ` (${allFlags.length})` : ''}
            </button>
          );
        })}
      </div>

      {activeTab === 'works' && (
        <section
          id="sige-panel-works"
          role="tabpanel"
          aria-labelledby="sige-tab-works"
          className="sige-panel"
        >
          <h2>Explore Sanctioned Works &amp; Utilization Disclosures</h2>
          <p className="sige-inline-muted">
            Search by school name, alternate/former name, UDISE+ school code, district, scheme,
            sanction order, or procurement notice.
          </p>

          <div className="sige-chip-row" role="group" aria-label="Work category filter">
            <button
              type="button"
              className="sige-chip"
              aria-pressed={categoryFilter === 'all'}
              onClick={() => setCategoryFilter('all')}
            >
              All categories
            </button>
            {WORK_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="sige-chip"
                aria-pressed={categoryFilter === cat.id}
                onClick={() => setCategoryFilter(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="sige-filter-grid">
            <div className="sige-field">
              <label htmlFor="sige-search">Search school, alternate name, or code</label>
              <input
                id="sige-search"
                type="search"
                className="sige-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. ZPPS, 27250401902, KPS, Samagra"
              />
            </div>

            <div className="sige-field">
              <label htmlFor="sige-state">Jurisdiction (State)</label>
              <select
                id="sige-state"
                className="sige-select"
                value={stateFilter}
                onChange={(e) => {
                  setStateFilter(e.target.value);
                  setDistrictFilter('all');
                }}
              >
                <option value="all">All states</option>
                {filterOptions.states.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sige-field">
              <label htmlFor="sige-district">District</label>
              <select
                id="sige-district"
                className="sige-select"
                value={districtFilter}
                onChange={(e) => setDistrictFilter(e.target.value)}
              >
                <option value="all">All districts</option>
                {filterOptions.districts.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="sige-field">
              <label htmlFor="sige-scheme">Scheme</label>
              <select
                id="sige-scheme"
                className="sige-select"
                value={schemeFilter}
                onChange={(e) => setSchemeFilter(e.target.value)}
              >
                <option value="all">All schemes</option>
                {filterOptions.schemes.map((scheme) => (
                  <option key={scheme} value={scheme}>
                    {scheme}
                  </option>
                ))}
              </select>
            </div>

            <div className="sige-field">
              <label htmlFor="sige-fy">Financial Year</label>
              <select
                id="sige-fy"
                className="sige-select"
                value={fyFilter}
                onChange={(e) => setFyFilter(e.target.value)}
              >
                <option value="all">All financial years</option>
                {filterOptions.financialYears.map((fy) => (
                  <option key={fy} value={fy}>
                    FY {fy}
                  </option>
                ))}
              </select>
            </div>

            <div className="sige-field">
              <label htmlFor="sige-special">Verification &amp; Funding Filter</label>
              <select
                id="sige-special"
                className="sige-select"
                value={specialFilter}
                onChange={(e) => setSpecialFilter(e.target.value)}
              >
                <option value="all">All records</option>
                <option value="flagged">Flagged for human verification</option>
                <option value="multi_year">Multi-year works</option>
                <option value="revised_sanction">Revised sanctions</option>
                <option value="split_funding">Split funding sources</option>
                <option value="expenditure_revised">Corrected expenditure history</option>
                <option value="unpublished">Unpublished financial amounts</option>
                <option value="stale_or_unavailable">Stale or unavailable sources</option>
              </select>
            </div>
          </div>

          <div className="sige-actions-row" style={{ marginBottom: '1rem' }}>
            <button type="button" className="sige-btn sige-btn-sm" onClick={handleResetFilters}>
              Clear all filters
            </button>
            <span className="sige-inline-muted">
              Showing <strong>{filteredWorks.length}</strong> work(s)
            </span>
          </div>

          {filteredWorks.length === 0 ? (
            <div className="sige-status-panel" data-kind="empty" role="status">
              <h3>No matching works found</h3>
              <p className="sige-inline-muted">
                Try broadening your search, checking a different financial year, or searching by
                school code or alternate name.
              </p>
              <button type="button" className="sige-btn" onClick={handleResetFilters}>
                Reset filters
              </button>
            </div>
          ) : (
            <div className="sige-work-list">
              {filteredWorks.map((work) => {
                const isExpanded = expandedWorkId === work.id;
                const sanctionPublished =
                  work.sanction?.publicationStatus === PUBLICATION_STATUS.PUBLISHED &&
                  work.sanction?.currentAmount !== null;
                const releasesPublished =
                  work.releases?.publicationStatus === PUBLICATION_STATUS.PUBLISHED &&
                  work.releases?.totalReleased !== null;
                const expPublished =
                  work.expenditure?.publicationStatus === PUBLICATION_STATUS.PUBLISHED &&
                  work.expenditure?.reportedAmount !== null;

                const spendPercent =
                  expPublished && sanctionPublished && work.sanction.currentAmount > 0
                    ? Math.min(
                        100,
                        Math.round((work.expenditure.reportedAmount / work.sanction.currentAmount) * 100)
                      )
                    : null;
                const physicalPercent =
                  typeof work.physicalVerification?.percentVerified === 'number'
                    ? work.physicalVerification.percentVerified
                    : null;
                const officialUrl = sanitizeOfficialUrl(work.sourceMetadata?.officialSourceUrl);
                const sanctionUrl = sanitizeOfficialUrl(work.sanction?.sourceUrl);
                const procUrl = sanitizeOfficialUrl(work.procurement?.portalUrl);

                return (
                  <article key={work.id} className="sige-work-card">
                    <div className="sige-work-card-header">
                      <div>
                        <p className="sige-work-subtitle">
                          {work.id} &middot; {work.schoolCodeScheme}:{' '}
                          <strong>{work.schoolCode}</strong> &middot;{' '}
                          {work.jurisdiction.district}, {work.jurisdiction.stateName}
                        </p>
                        <h3>{work.schoolName}</h3>
                        <p className="sige-work-subtitle">{work.workTitle}</p>
                        {work.alternateNames.length > 0 && (
                          <p className="sige-work-subtitle" style={{ marginTop: '0.2rem' }}>
                            Also known as: {work.alternateNames.join(', ')}
                          </p>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-end' }}>
                        <span className="sige-badge sige-badge-info">
                          {CATEGORY_BY_ID[work.category]?.label || work.category}
                        </span>
                        <span className="sige-badge sige-badge-neutral">
                          {work.scheme} &middot; FY {work.financialYear}
                        </span>
                      </div>
                    </div>

                    <div className="sige-badge-row">
                      {work.provenance === 'illustrative_reference' && (
                        <span className="sige-badge sige-badge-neutral">Illustrative reference</span>
                      )}
                      {work.isMultiYear && (
                        <span className="sige-badge sige-badge-info">Multi-year work</span>
                      )}
                      {work._revisions?.hasRevisedSanction && (
                        <span className="sige-badge sige-badge-warn">Revised sanction</span>
                      )}
                      {(work.fundingSources || []).length >= 2 && (
                        <span className="sige-badge sige-badge-info">
                          Split funding ({work.fundingSources.length})
                        </span>
                      )}
                      {work._revisions?.hasCorrectedExpenditure && (
                        <span className="sige-badge sige-badge-warn">Expenditure revised</span>
                      )}
                      {work._freshness?.isStale && (
                        <span className="sige-badge sige-badge-warn">Stale verification</span>
                      )}
                      {work.sourceMetadata?.availability === SOURCE_AVAILABILITY.UNAVAILABLE && (
                        <span className="sige-badge sige-badge-high">Source unavailable</span>
                      )}
                      {work._flags?.length > 0 ? (
                        <span
                          className={`sige-badge ${work._hasHighFlag ? 'sige-badge-high' : 'sige-badge-warn'}`}
                        >
                          {work._flags.length} flag(s) for human verification
                        </span>
                      ) : (
                        <span className="sige-badge sige-badge-ok">No discrepancies flagged</span>
                      )}
                      {work._matchReasons?.map((reason, idx) => (
                        <span key={`${work.id}-mr-${idx}`} className="sige-badge sige-badge-ok">
                          {reason.label}
                        </span>
                      ))}
                    </div>

                    <div className="sige-split-compare" aria-label="Financial reporting vs physical verification">
                      <div className="sige-compare-box">
                        <h4>Sanctioned &amp; Released (Official)</h4>
                        <p className="sige-compare-value">
                          {sanctionPublished
                            ? formatInrAmount(work.sanction.currentAmount)
                            : 'Not officially published'}
                        </p>
                        <p className="sige-compare-note">
                          Released:{' '}
                          {releasesPublished
                            ? formatInrAmount(work.releases.totalReleased)
                            : 'Not officially published'}
                        </p>
                      </div>

                      <div className="sige-compare-box">
                        <h4>Reported Expenditure (Financial)</h4>
                        <p className="sige-compare-value">
                          {expPublished
                            ? formatInrAmount(work.expenditure.reportedAmount)
                            : 'Not officially published'}
                        </p>
                        <p className="sige-compare-note">
                          {spendPercent !== null
                            ? `${spendPercent}% of current sanctioned amount booked`
                            : 'Percentage hidden until published'}
                          {work.expenditure?.reportedDate
                            ? ` (as of ${work.expenditure.reportedDate})`
                            : ''}
                        </p>
                        {spendPercent !== null && (
                          <div className="sige-meter-track" aria-hidden="true">
                            <div
                              className="sige-meter-fill-financial"
                              style={{ width: `${spendPercent}%` }}
                            />
                          </div>
                        )}
                      </div>

                      <div className="sige-compare-box">
                        <h4>Verified Physical Completion (Independent)</h4>
                        <p className="sige-compare-value">
                          {physicalPercent !== null ? `${physicalPercent}% verified` : 'Not disclosed'}
                        </p>
                        <p className="sige-compare-note">
                          {PHYSICAL_STATUS_LABELS[work.physicalVerification?.status] ||
                            'Not disclosed'}
                        </p>
                        {physicalPercent !== null && (
                          <div className="sige-meter-track" aria-hidden="true">
                            <div
                              className="sige-meter-fill-physical"
                              style={{ width: `${physicalPercent}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="sige-actions-row">
                      <button
                        type="button"
                        className="sige-btn sige-btn-sm sige-btn-primary"
                        aria-expanded={isExpanded}
                        aria-controls={`sige-detail-${work.id}`}
                        onClick={() => setExpandedWorkId(isExpanded ? null : work.id)}
                      >
                        {isExpanded ? 'Hide record details' : 'View orders, revisions & certificates'}
                      </button>
                      <button
                        type="button"
                        className="sige-btn sige-btn-sm"
                        onClick={() => handlePrepareQueryForWork(work)}
                      >
                        Prepare records query
                      </button>
                      {officialUrl && (
                        <a
                          href={officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="sige-link"
                          style={{ fontSize: '0.84rem' }}
                        >
                          Official portal
                        </a>
                      )}
                    </div>

                    {isExpanded && (
                      <div id={`sige-detail-${work.id}`} className="sige-detail-drawer">
                        <div className="sige-detail-grid">
                          <div className="sige-detail-section">
                            <h4>Sanction Order &amp; Procurement Notice</h4>
                            <dl className="sige-kv-list">
                              <dt>Sanction order reference</dt>
                              <dd>
                                {work.sanction?.orderNumber || 'Not published'}{' '}
                                {work.sanction?.orderDate ? `(${work.sanction.orderDate})` : ''}
                                {sanctionUrl && (
                                  <>
                                    {' '}
                                    &middot;{' '}
                                    <a
                                      href={sanctionUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="sige-link"
                                    >
                                      Source portal
                                    </a>
                                  </>
                                )}
                              </dd>
                              <dt>Original vs current sanction</dt>
                              <dd>
                                {sanctionPublished
                                  ? `${formatInrAmount(work.sanction.originalAmount)} → ${formatInrAmount(work.sanction.currentAmount)}`
                                  : 'Not officially published'}
                              </dd>
                              <dt>Procurement notice</dt>
                              <dd>
                                {work.procurement?.linked && work.procurement?.noticeNumber ? (
                                  <>
                                    {work.procurement.noticeNumber} ({work.procurement.noticeDate}){' '}
                                    &mdash; {work.procurement.status}
                                    {procUrl && (
                                      <>
                                        {' '}
                                        &middot;{' '}
                                        <a
                                          href={procUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="sige-link"
                                        >
                                          Procurement portal
                                        </a>
                                      </>
                                    )}
                                  </>
                                ) : (
                                  'Not linked in disclosed record'
                                )}
                              </dd>
                            </dl>
                          </div>

                          <div className="sige-detail-section">
                            <h4>Provenance &amp; Freshness Dates</h4>
                            <dl className="sige-kv-list">
                              <dt>Jurisdiction / Authority</dt>
                              <dd>
                                {work.jurisdiction.authorityName} ({work.jurisdiction.block},{' '}
                                {work.jurisdiction.district}, {work.jurisdiction.stateName})
                              </dd>
                              <dt>Publication date</dt>
                              <dd>{work.sourceMetadata?.publicationDate || 'Not disclosed'}</dd>
                              <dt>Effective date</dt>
                              <dd>{work.sourceMetadata?.effectiveDate || 'Not disclosed'}</dd>
                              <dt>Last-verified date</dt>
                              <dd>
                                {work.sourceMetadata?.lastVerifiedDate || 'Missing'} &mdash;{' '}
                                {work._freshness?.label}
                              </dd>
                            </dl>
                          </div>
                        </div>

                        <div className="sige-detail-grid">
                          <div className="sige-detail-section">
                            <h4>Release Stages (Tranches)</h4>
                            {releasesPublished && work.releases.stages.length > 0 ? (
                              <div className="sige-table-wrap">
                                <table className="sige-table" style={{ minWidth: 320 }}>
                                  <thead>
                                    <tr>
                                      <th scope="col">Stage</th>
                                      <th scope="col">Date</th>
                                      <th scope="col">Amount</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {work.releases.stages.map((st) => (
                                      <tr key={st.ref || st.stage}>
                                        <td>
                                          {st.stage}
                                          <div className="sige-inline-muted">{st.ref}</div>
                                        </td>
                                        <td>{st.date}</td>
                                        <td>{formatInrAmount(st.amount)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <p className="sige-inline-muted">
                                Release stages are not officially published for this work.
                              </p>
                            )}
                          </div>

                          <div className="sige-detail-section">
                            <h4>Split Funding Sources</h4>
                            {work.fundingSources.length > 0 ? (
                              <ul className="sige-flag-list">
                                {work.fundingSources.map((src) => (
                                  <li key={src.sourceName} className="sige-flag-item" data-severity="info">
                                    <strong>{src.sourceName}:</strong> {formatInrAmount(src.amount)}{' '}
                                    ({src.sharePercent}%)
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              <p className="sige-inline-muted">
                                Funding source breakdown not officially published.
                              </p>
                            )}
                          </div>
                        </div>

                        {work.reportingPeriods.length > 0 && (
                          <div className="sige-detail-section">
                            <h4>Financial-Year Reporting Periods</h4>
                            <div className="sige-table-wrap">
                              <table className="sige-table" style={{ minWidth: 360 }}>
                                <thead>
                                  <tr>
                                    <th scope="col">Financial Year</th>
                                    <th scope="col">Period Status</th>
                                    <th scope="col">Released</th>
                                    <th scope="col">Reported Expenditure</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {work.reportingPeriods.map((period) => (
                                    <tr key={period.fy}>
                                      <th scope="row">FY {period.fy}</th>
                                      <td>
                                        <span
                                          className={`sige-badge ${
                                            period.status === 'reported'
                                              ? 'sige-badge-ok'
                                              : period.status === 'missing'
                                                ? 'sige-badge-high'
                                                : 'sige-badge-neutral'
                                          }`}
                                        >
                                          {period.status}
                                        </span>
                                      </td>
                                      <td>{formatInrAmount(period.releasedAmount)}</td>
                                      <td>{formatInrAmount(period.reportedExpenditure)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        )}

                        {work.sanction.revisions.length > 0 && (
                          <div className="sige-detail-section">
                            <h4>Sanction Revision History</h4>
                            <ul className="sige-flag-list">
                              {work.sanction.revisions.map((rev) => (
                                <li key={rev.revisionId} className="sige-flag-item">
                                  <strong>{rev.orderNumber}</strong> ({rev.orderDate}; effective{' '}
                                  {rev.effectiveDate}) &mdash;{' '}
                                  {formatInrAmount(rev.previousAmount)} →{' '}
                                  {formatInrAmount(rev.revisedAmount)}. {rev.reason}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {work.expenditure.revisions.length > 0 && (
                          <div className="sige-detail-section">
                            <h4>Reported Expenditure Revision History</h4>
                            <ul className="sige-flag-list">
                              {work._revisions.expenditureHistory.map((rev) => (
                                <li
                                  key={rev.revisionId}
                                  className="sige-flag-item"
                                  data-severity={rev.status === 'under_review' ? 'high' : 'info'}
                                >
                                  <strong>
                                    v{rev.version} ({rev.status}) &middot; {rev.documentRef}
                                  </strong>{' '}
                                  &mdash;{' '}
                                  {rev.previousAmount !== null
                                    ? `${formatInrAmount(rev.previousAmount)} → `
                                    : ''}
                                  {formatInrAmount(rev.correctedAmount)} (Published:{' '}
                                  {rev.publicationDate}, Effective: {rev.effectiveDate}, Verified:{' '}
                                  {rev.lastVerifiedDate})
                                  <div>{rev.reason}</div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="sige-detail-section">
                          <h4>Completion Certificates &amp; Inspection Records</h4>
                          <p className="sige-inline-muted" style={{ marginTop: 0 }}>
                            {work.physicalVerification?.summary}
                          </p>
                          {work.documents.length > 0 ? (
                            <div className="sige-table-wrap">
                              <table className="sige-table" style={{ minWidth: 420 }}>
                                <thead>
                                  <tr>
                                    <th scope="col">Document Date</th>
                                    <th scope="col">Type</th>
                                    <th scope="col">Reference</th>
                                    <th scope="col">Issuing Role</th>
                                    <th scope="col">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {work.documents.map((doc) => (
                                    <tr key={doc.id}>
                                      <td>{doc.documentDate}</td>
                                      <td>{CERTIFICATE_TYPE_LABELS[doc.type] || doc.type}</td>
                                      <td>{doc.referenceNumber}</td>
                                      <td>{doc.issuingRole}</td>
                                      <td>{doc.verificationStatus}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="sige-inline-muted">
                              No dated inspection record or completion certificate linked.
                            </p>
                          )}
                        </div>

                        {work._flags.length > 0 && (
                          <div className="sige-detail-section">
                            <h4>Human Verification Flags (Non-Accusatory)</h4>
                            <ul className="sige-flag-list">
                              {work._flags.map((flag) => (
                                <li
                                  key={flag.id}
                                  className="sige-flag-item"
                                  data-severity={flag.severity}
                                >
                                  <strong>{flag.title}</strong> ({flag.label})
                                  <div>{flag.detail}</div>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {activeTab === 'certificates' && (
        <section
          id="sige-panel-certificates"
          role="tabpanel"
          aria-labelledby="sige-tab-certificates"
          className="sige-panel"
        >
          <h2>Completion Certificates &amp; Inspection Records by Document Date</h2>
          <p className="sige-inline-muted">
            Tracks final completion certificates, provisional certificates, inspection reports,
            measurement checks, and financial utilization certificates separately by official
            document date.
          </p>

          <div className="sige-filter-grid">
            <div className="sige-field">
              <label htmlFor="sige-doc-type">Document type</label>
              <select
                id="sige-doc-type"
                className="sige-select"
                value={docTypeFilter}
                onChange={(e) => setDocTypeFilter(e.target.value)}
              >
                <option value="all">All document types</option>
                {Object.entries(CERTIFICATE_TYPE_LABELS).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sige-field">
              <label htmlFor="sige-doc-sort">Sort by document date</label>
              <select
                id="sige-doc-sort"
                className="sige-select"
                value={docSortOrder}
                onChange={(e) => setDocSortOrder(e.target.value)}
              >
                <option value="desc">Newest document date first</option>
                <option value="asc">Oldest document date first</option>
              </select>
            </div>
          </div>

          {documentTimeline.length === 0 ? (
            <p className="sige-inline-muted">
              No completion certificates or inspection records match the selected filter.
            </p>
          ) : (
            <div className="sige-table-wrap">
              <table className="sige-table">
                <caption>
                  Chronological record of completion certificates and inspection documents (
                  {documentTimeline.length})
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Document Date</th>
                    <th scope="col">Document Type</th>
                    <th scope="col">School &amp; Code</th>
                    <th scope="col">Category</th>
                    <th scope="col">Reference</th>
                    <th scope="col">Issuing Role</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {documentTimeline.map((doc) => {
                    const docUrl = sanitizeOfficialUrl(doc.sourceUrl);
                    return (
                      <tr key={doc.id}>
                        <td>
                          <strong>{doc.documentDate}</strong>
                        </td>
                        <td>
                          {doc.typeLabel}
                          <div className="sige-inline-muted">{doc.title}</div>
                        </td>
                        <td>
                          {doc.schoolName}
                          <div className="sige-inline-muted">
                            {doc.schoolCode} &middot; {doc.district}
                          </div>
                        </td>
                        <td>{doc.categoryLabel}</td>
                        <td>
                          {doc.referenceNumber}
                          {docUrl && (
                            <div>
                              <a
                                href={docUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="sige-link"
                              >
                                Portal link
                              </a>
                            </div>
                          )}
                        </td>
                        <td>{doc.issuingRole}</td>
                        <td>{doc.verificationStatus}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {activeTab === 'charts' && (
        <section
          id="sige-panel-charts"
          role="tabpanel"
          aria-labelledby="sige-tab-charts"
          className="sige-panel"
        >
          <h2>Accessible Charts &amp; Downloadable Source Tables</h2>
          <p className="sige-inline-muted">
            Charts use labeled SVG bars paired with an accessible HTML data table. Unpublished
            amounts are excluded from totals rather than treated as zero.
          </p>
          <div className="sige-actions-row" style={{ marginBottom: '1rem' }}>
            <button
              type="button"
              className="sige-btn sige-btn-primary"
              onClick={handleDownloadCsv}
              disabled={filteredWorks.length === 0}
            >
              Download source table (CSV)
            </button>
            <button
              type="button"
              className="sige-btn"
              onClick={handleDownloadJson}
              disabled={filteredWorks.length === 0}
            >
              Download provenance dataset (JSON)
            </button>
            <span className="sige-inline-muted">
              CSV export escapes spreadsheet formula prefixes (`=`, `+`, `-`, `@`).
            </span>
          </div>
          <CategoryBreakdownCharts summary={summary} />
        </section>
      )}

      {activeTab === 'flags' && (
        <section
          id="sige-panel-flags"
          role="tabpanel"
          aria-labelledby="sige-tab-flags"
          className="sige-panel"
        >
          <h2>Human Verification Flags &amp; Revision History</h2>
          <p className="sige-inline-muted">
            Flags highlight inconsistent totals, missing reporting periods, stale verification
            dates, unavailable sources, and unverified expenditure gaps for human review. They do
            not establish error, misconduct, or legal conclusions.
          </p>

          <h3>Active verification flags ({allFlags.length})</h3>
          {allFlags.length === 0 ? (
            <p className="sige-inline-muted">No verification flags in the current dataset.</p>
          ) : (
            <ul className="sige-flag-list">
              {allFlags.map((flag) => (
                <li key={flag.id} className="sige-flag-item" data-severity={flag.severity}>
                  <strong>
                    {flag.schoolName} ({flag.workId}) &mdash; {flag.title}
                  </strong>
                  <div>{flag.detail}</div>
                </li>
              ))}
            </ul>
          )}

          <h3 style={{ marginTop: '1.5rem' }}>
            Records with sanction or expenditure revisions ({worksWithRevisions.length})
          </h3>
          <div className="sige-table-wrap">
            <table className="sige-table">
              <caption>Revision audit log summary</caption>
              <thead>
                <tr>
                  <th scope="col">Work ID &amp; School</th>
                  <th scope="col">Sanction Revision</th>
                  <th scope="col">Expenditure Revisions</th>
                  <th scope="col">Latest Status</th>
                </tr>
              </thead>
              <tbody>
                {worksWithRevisions.map((work) => (
                  <tr key={work.id}>
                    <td>
                      <strong>{work.id}</strong>
                      <div className="sige-inline-muted">{work.schoolName}</div>
                    </td>
                    <td>
                      {work._revisions.hasRevisedSanction
                        ? `${formatInrAmount(work.sanction.originalAmount)} → ${formatInrAmount(work.sanction.currentAmount)}`
                        : 'No sanction revision'}
                    </td>
                    <td>{work.expenditure.revisions.length} entry/entries</td>
                    <td>
                      {work._revisions.latestExpenditureRevision
                        ? `${work._revisions.latestExpenditureRevision.documentRef} (${work._revisions.latestExpenditureRevision.status})`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'glossary' && (
        <section
          id="sige-panel-glossary"
          role="tabpanel"
          aria-labelledby="sige-tab-glossary"
          className="sige-panel"
        >
          <h2>Plain-Language Guide to Grant Utilization Terminology</h2>
          <div className="sige-field" style={{ maxWidth: 420, marginBottom: '1rem' }}>
            <label htmlFor="sige-glossary-search">Filter glossary terms</label>
            <input
              id="sige-glossary-search"
              type="search"
              className="sige-input"
              value={glossaryQuery}
              onChange={(e) => setGlossaryQuery(e.target.value)}
              placeholder="e.g. completion certificate, tranche, UDISE"
            />
          </div>
          <div className="sige-glossary-grid">
            {filteredGlossary.map((item) => (
              <article key={item.term} className="sige-glossary-card">
                <span className="sige-badge sige-badge-info">{item.category}</span>
                <h3>{item.term}</h3>
                <p>
                  <strong>Meaning:</strong> {item.plainMeaning}
                </p>
                <p>
                  <strong>Why it matters:</strong> {item.whyItMatters}
                </p>
                <p>
                  <strong>Common misreading:</strong> {item.commonMisreading}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'query' && (
        <section
          id="sige-panel-query"
          role="tabpanel"
          aria-labelledby="sige-tab-query"
          className="sige-panel"
        >
          <h2>Prepare a Factual Query for Missing Public Records</h2>
          <p className="sige-inline-muted">
            Draft a neutral, non-accusatory request for official copies or verification. This tool
            works strictly in your browser—nothing is submitted to any government portal. Personal
            identifiers are automatically redacted from the draft preview.
          </p>

          <div className="sige-filter-grid">
            <div className="sige-field">
              <label htmlFor="sige-query-work">Pre-fill from an indexed work (optional)</label>
              <select
                id="sige-query-work"
                className="sige-select"
                value={queryWorkId}
                onChange={(e) => {
                  const id = e.target.value;
                  setQueryWorkId(id);
                  const found = indexedRecords.find((r) => r.id === id);
                  if (found) setQueryStateCode(found.jurisdiction.stateCode);
                }}
              >
                <option value="">Manual entry</option>
                {indexedRecords.map((work) => (
                  <option key={work.id} value={work.id}>
                    {work.id} — {work.schoolName}
                  </option>
                ))}
              </select>
            </div>

            <div className="sige-field">
              <label htmlFor="sige-query-state">Jurisdiction</label>
              <select
                id="sige-query-state"
                className="sige-select"
                value={queryStateCode}
                onChange={(e) => setQueryStateCode(e.target.value)}
              >
                {Object.values(JURISDICTION_RULES).map((j) => (
                  <option key={j.stateCode} value={j.stateCode}>
                    {j.stateName}
                  </option>
                ))}
              </select>
            </div>

            {!selectedQueryWork && (
              <>
                <div className="sige-field">
                  <label htmlFor="sige-query-school">School name</label>
                  <input
                    id="sige-query-school"
                    className="sige-input"
                    value={queryCustomSchoolName}
                    onChange={(e) => setQueryCustomSchoolName(e.target.value)}
                    placeholder="Official public school name"
                  />
                </div>
                <div className="sige-field">
                  <label htmlFor="sige-query-code">UDISE+ school code</label>
                  <input
                    id="sige-query-code"
                    className="sige-input"
                    value={queryCustomSchoolCode}
                    onChange={(e) => setQueryCustomSchoolCode(e.target.value)}
                    placeholder="Public school code only"
                  />
                </div>
                <div className="sige-field">
                  <label htmlFor="sige-query-district">District</label>
                  <input
                    id="sige-query-district"
                    className="sige-input"
                    value={queryCustomDistrict}
                    onChange={(e) => setQueryCustomDistrict(e.target.value)}
                    placeholder="District name"
                  />
                </div>
              </>
            )}
          </div>

          <fieldset style={{ border: 'none', padding: 0, margin: '0.5rem 0 1rem' }}>
            <legend style={{ fontWeight: 600, fontSize: '0.9rem' }}>
              Select missing or unclear public records to request
            </legend>
            <div className="sige-checkbox-grid">
              {QUERY_MISSING_RECORD_OPTIONS.map((opt) => (
                <label key={opt.id} className="sige-checkbox-label">
                  <input
                    type="checkbox"
                    checked={queryRequestedRecords.includes(opt.id)}
                    onChange={() => toggleQueryRecordOption(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="sige-field" style={{ marginBottom: '1rem' }}>
            <label htmlFor="sige-query-notes">
              Factual context notes (do not enter student/staff names, phones, emails, or IDs)
            </label>
            <textarea
              id="sige-query-notes"
              className="sige-textarea"
              value={queryNotes}
              onChange={(e) => setQueryNotes(e.target.value)}
              placeholder="e.g. Seeking FY 2025-26 progress disclosure and latest dated inspection record."
            />
          </div>

          {queryDraft.wasRedacted && (
            <div className="sige-notice-banner" role="alert">
              <strong>Personal information automatically redacted:</strong> Detected{' '}
              {queryDraft.redactionFindings.map((f) => `${f.label} (${f.count})`).join(', ')}. The
              redacted values were removed from the draft preview below.
            </div>
          )}

          <h3>Generated query draft preview</h3>
          <pre className="sige-draft-output" aria-label="Generated factual records query draft">
            {queryDraft.text}
          </pre>

          <div className="sige-actions-row">
            <button type="button" className="sige-btn sige-btn-primary" onClick={handleCopyDraft}>
              Copy draft text
            </button>
            <button type="button" className="sige-btn" onClick={handleDownloadDraft}>
              Download draft (.txt)
            </button>
            <a
              href={queryDraft.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="sige-link"
              style={{ fontSize: '0.86rem' }}
            >
              Open official state portal
            </a>
          </div>
        </section>
      )}

      <footer className="sige-footer-box">
        <p style={{ margin: 0 }}>
          <strong>Authoritative reference portals (HTTPS):</strong> Links open official Indian
          education and procurement portals directly. Always confirm legal deadlines, rules, and
          record status on the concerned government portal.
        </p>
        <ul className="sige-portal-list">
          {NATIONAL_PORTALS.map((portal) => (
            <li key={portal.id}>
              <a
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="sige-link"
              >
                {portal.name}
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
