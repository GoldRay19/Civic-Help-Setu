import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getEstateCatalog } from './catalog.js';
import {
  DEFAULT_CONFIG,
  DEFAULT_FILTERS,
  HEALTH_STATUS_LABELS,
  INFRA_DIMENSIONS,
  INFRA_DIMENSION_LABELS,
  WINDOW_STATUS_LABELS,
  buildComparisonRows,
  buildFilterFacets,
  enrichCatalog,
  filterEstates,
} from './engine.js';
import {
  AREA_UNITS,
  AREA_UNIT_META,
  formatArea,
} from './units.js';
import {
  buildComparisonCsv,
  buildPlainTextNoticeSummary,
  buildSafeNoticeExport,
} from './privacy.js';
import {
  loadPortalState,
  savePortalState,
} from './storage.js';
import './portal.css';

const TABS = [
  { id: 'directory', label: 'Estate Directory' },
  { id: 'detail', label: 'Estate Details & Notices' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'compare', label: 'Compare Estates' },
  { id: 'health', label: 'Sources & Health' },
];

function triggerDownload(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function StatusBadge({ variant, children }) {
  return <span className={`ieap-badge ieap-badge--${variant}`}>{children}</span>;
}

function ExplicitDatesMeta({ record }) {
  if (!record) return null;
  return (
    <dl className="ieap-dl">
      <div>
        <dt>Jurisdiction</dt>
        <dd>{record.jurisdictionLabel || record.jurisdiction || 'Missing'} ({record.jurisdiction || '—'})</dd>
      </div>
      <div>
        <dt>Effective Date</dt>
        <dd>{record.effectiveDate || 'Missing'}</dd>
      </div>
      <div>
        <dt>Publication Date</dt>
        <dd>{record.publicationDate || 'Missing'}</dd>
      </div>
      <div>
        <dt>Last Verified Date</dt>
        <dd>{record.lastVerifiedDate || 'Missing'}</dd>
      </div>
    </dl>
  );
}

export default function IndustrialEstatePlotPortal({
  catalogLoader = getEstateCatalog,
  initialAsOfDate = DEFAULT_CONFIG.defaultAsOfDate,
  initialLoadState = 'ready',
} = {}) {
  const [persisted, setPersisted] = useState(() => loadPortalState());
  const [loadStatus, setLoadStatus] = useState(initialLoadState);
  const [loadError, setLoadError] = useState(null);
  const [rawCatalog, setRawCatalog] = useState(() => {
    if (initialLoadState !== 'ready') return [];
    try {
      return catalogLoader();
    } catch {
      return [];
    }
  });
  const [asOfDate, setAsOfDate] = useState(initialAsOfDate);
  const [activeTab, setActiveTab] = useState('directory');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [selectedEstateId, setSelectedEstateId] = useState('ind-mh-supa-parner');
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef([]);

  useEffect(() => {
    savePortalState(persisted);
  }, [persisted]);

  const loadData = () => {
    setLoadStatus('loading');
    setLoadError(null);
    setAnnouncement('Loading industrial estate records.');
    try {
      const nextData = catalogLoader();
      if (!Array.isArray(nextData)) {
        throw new Error('Catalog loader returned an invalid response.');
      }
      setRawCatalog(nextData);
      setLoadStatus('ready');
      setAnnouncement(`Loaded ${nextData.length} industrial estate records.`);
      if (nextData.length > 0 && !nextData.some((e) => e.sourceRecord?.id === selectedEstateId)) {
        setSelectedEstateId(nextData[0].sourceRecord.id);
      }
    } catch (err) {
      setRawCatalog([]);
      setLoadError(err?.message || 'Unable to retrieve estate disclosure records.');
      setLoadStatus('error');
      setAnnouncement('Failed to load industrial estate records. Recovery actions are shown.');
    }
  };

  useEffect(() => {
    if (initialLoadState === 'error') {
      setLoadError('Source catalog could not be loaded.');
    }
  }, [initialLoadState]);

  const enrichedEstates = useMemo(
    () => enrichCatalog(rawCatalog, { asOfDate, areaUnit: persisted.areaUnit }),
    [rawCatalog, asOfDate, persisted.areaUnit]
  );

  const facets = useMemo(() => buildFilterFacets(enrichedEstates), [enrichedEstates]);

  const filteredEstates = useMemo(
    () => filterEstates(enrichedEstates, filters),
    [enrichedEstates, filters]
  );

  const selectedEstate = useMemo(
    () =>
      enrichedEstates.find((e) => e.id === selectedEstateId) ||
      enrichedEstates[0] ||
      null,
    [enrichedEstates, selectedEstateId]
  );

  const comparisonRows = useMemo(
    () => buildComparisonRows(enrichedEstates, persisted.compareIds, persisted.areaUnit),
    [enrichedEstates, persisted.compareIds, persisted.areaUnit]
  );

  const summary = useMemo(() => {
    let openCount = 0;
    let currentInventoryCount = 0;
    let staleCount = 0;
    let unavailableCount = 0;
    let cancelledCount = 0;
    for (const e of enrichedEstates) {
      if (e.window.status === 'open' || e.window.status === 'extended') openCount += 1;
      if (e.inventory.hasCurrentData) currentInventoryCount += 1;
      if (e.health.isStale) staleCount += 1;
      if (e.health.isUnavailable) unavailableCount += 1;
      if (e.noticeChain.isCancelled) cancelledCount += 1;
    }
    return {
      total: enrichedEstates.length,
      openCount,
      currentInventoryCount,
      staleCount,
      unavailableCount,
      cancelledCount,
    };
  }, [enrichedEstates]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setAnnouncement('All directory filters reset.');
  };

  const toggleCompare = (estateId) => {
    setPersisted((prev) => {
      const exists = prev.compareIds.includes(estateId);
      if (exists) {
        setAnnouncement('Removed estate from comparison.');
        return { ...prev, compareIds: prev.compareIds.filter((id) => id !== estateId) };
      }
      if (prev.compareIds.length >= 4) {
        setAnnouncement('You can compare up to 4 estates at once. Remove one first.');
        return prev;
      }
      setAnnouncement('Added estate to comparison.');
      return { ...prev, compareIds: [...prev.compareIds, estateId] };
    });
  };

  const openEstateDetails = (estateId) => {
    setSelectedEstateId(estateId);
    setActiveTab('detail');
    const estate = enrichedEstates.find((e) => e.id === estateId);
    if (estate) {
      setAnnouncement(`Opened details for ${estate.sourceRecord.name}.`);
    }
  };

  const toggleChecklistItem = (estateId, kind, itemId) => {
    const bucketKey = kind === 'doc' ? 'checkedDocsByEstate' : 'checkedObligationsByEstate';
    setPersisted((prev) => {
      const estateMap = prev[bucketKey]?.[estateId] || {};
      const nextEstateMap = { ...estateMap, [itemId]: !estateMap[itemId] };
      return {
        ...prev,
        [bucketKey]: {
          ...prev[bucketKey],
          [estateId]: nextEstateMap,
        },
      };
    });
  };

  const resetEstateChecklist = (estateId) => {
    setPersisted((prev) => ({
      ...prev,
      checkedDocsByEstate: { ...prev.checkedDocsByEstate, [estateId]: {} },
      checkedObligationsByEstate: { ...prev.checkedObligationsByEstate, [estateId]: {} },
    }));
    setAnnouncement('Checklists cleared for the selected estate.');
  };

  const handleDownloadSummaryTxt = (estate) => {
    const text = buildPlainTextNoticeSummary(estate, {
      asOfDate,
      areaUnit: persisted.areaUnit,
    });
    triggerDownload(`${estate.id}-public-notice-summary.txt`, text, 'text/plain;charset=utf-8');
    setAnnouncement(`Downloaded plain-text public notice summary for ${estate.sourceRecord.name}.`);
  };

  const handleDownloadSummaryJson = (estate) => {
    const safe = buildSafeNoticeExport(
      {
        sourceRecord: estate.sourceRecord,
        editorialExplanation: estate.editorialExplanation,
        derivedStatus: {
          window: estate.window,
          inventory: estate.inventory,
          health: estate.health,
        },
      },
      {
        exportType: 'industrial-estate-public-notice-summary',
        asOfDate,
        areaUnit: persisted.areaUnit,
      }
    );
    triggerDownload(
      `${estate.id}-public-notice-summary.json`,
      JSON.stringify(safe, null, 2),
      'application/json;charset=utf-8'
    );
    setAnnouncement(`Downloaded sanitized JSON notice summary for ${estate.sourceRecord.name}.`);
  };

  const handleDownloadComparisonCsv = () => {
    const csv = buildComparisonCsv(comparisonRows, persisted.areaUnit);
    triggerDownload(
      `industrial-estate-comparison-${persisted.areaUnit}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
    setAnnouncement(`Downloaded comparison CSV in ${AREA_UNIT_META[persisted.areaUnit].label}.`);
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;

    if (nextIndex !== null) {
      event.preventDefault();
      setActiveTab(TABS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const unitLabel = AREA_UNIT_META[persisted.areaUnit].shortLabel;

  return (
    <main className="ieap-page" id="ieap-main-content">
      <a href="#ieap-content-area" className="ieap-skip-link">
        Skip to portal content
      </a>

      <div className="ieap-container">
        <Link to="/learn" className="ieap-back-link">
          ← Back to learning tools
        </Link>

        <header className="ieap-header">
          <p className="ieap-kicker">Public Disclosure Portal · Reference Tool</p>
          <h1>Government Industrial Estate Plot Allotment &amp; Infrastructure Portal</h1>
          <p className="ieap-lead">
            Compare published industrial estate plot allotment rules, linked corrigenda and deadline extensions,
            separated water, power, road, drainage, and waste status, fees and refund rules, checklists,
            and grievance channels — without exposing private applicant or allottee records.
          </p>

          <div className="ieap-callout ieap-callout--info" role="note">
            <strong>Public-Only &amp; Reference Notice:</strong> Records below are structured{' '}
            <code>illustrative_reference</code> entries demonstrating disclosure standards with links to official
            <code> .gov.in</code> / <code>.nic.in</code> parent portals. They are <strong>not</strong> live allotment
            offers. Zero applicant, allottee, GSTIN, PAN, Aadhaar, or personal contact records are collected or displayed.
            Official source fields are clearly separated from editorial explanations.
          </div>

          {(summary.staleCount > 0 || summary.unavailableCount > 0 || summary.cancelledCount > 0) && loadStatus === 'ready' && (
            <div className="ieap-callout ieap-callout--warn" role="status">
              <strong>Freshness &amp; Source Alerts:</strong>{' '}
              {summary.staleCount > 0 && `${summary.staleCount} estate(s) flagged stale. `}
              {summary.unavailableCount > 0 && `${summary.unavailableCount} estate(s) have broken/unavailable official links. `}
              {summary.cancelledCount > 0 && `${summary.cancelledCount} allotment cycle(s) cancelled. `}
              Withheld counts are never presented as current availability.{' '}
              <button
                type="button"
                className="ieap-btn"
                onClick={() => setActiveTab('health')}
              >
                Inspect Sources &amp; Recovery
              </button>
            </div>
          )}

          {loadStatus === 'ready' && (
            <section aria-label="Portal summary metrics" className="ieap-summary-strip">
              <div className="ieap-metric">
                <p className="ieap-metric-value">{summary.total}</p>
                <p className="ieap-metric-label">Indexed Estates</p>
              </div>
              <div className="ieap-metric">
                <p className="ieap-metric-value">{summary.openCount}</p>
                <p className="ieap-metric-label">Open / Extended Windows</p>
              </div>
              <div className="ieap-metric">
                <p className="ieap-metric-value">{summary.currentInventoryCount}</p>
                <p className="ieap-metric-label">Current Published Inventory</p>
              </div>
              <div className="ieap-metric">
                <p className="ieap-metric-value">{summary.staleCount}</p>
                <p className="ieap-metric-label">Stale Warnings</p>
              </div>
              <div className="ieap-metric">
                <p className="ieap-metric-value">{summary.unavailableCount}</p>
                <p className="ieap-metric-label">Broken / Unavailable Links</p>
              </div>
            </section>
          )}
        </header>

        <div className="ieap-controls-bar" aria-label="Global display settings">
          <div className="ieap-inline-controls">
            <label htmlFor="ieap-area-unit">
              <strong>Area Unit:</strong>
            </label>
            <select
              id="ieap-area-unit"
              className="ieap-select"
              value={persisted.areaUnit}
              onChange={(e) => {
                setPersisted((prev) => ({ ...prev, areaUnit: e.target.value }));
                setAnnouncement(`Converted display areas to ${AREA_UNIT_META[e.target.value].label}.`);
              }}
            >
              {AREA_UNITS.map((unit) => (
                <option key={unit} value={unit}>
                  {AREA_UNIT_META[unit].label} ({AREA_UNIT_META[unit].shortLabel})
                </option>
              ))}
            </select>

            <label htmlFor="ieap-as-of-date">
              <strong>Reference Date:</strong>
            </label>
            <input
              id="ieap-as-of-date"
              type="date"
              className="ieap-select"
              value={asOfDate}
              onChange={(e) => {
                if (e.target.value) setAsOfDate(e.target.value);
              }}
            />
          </div>

          <div className="ieap-inline-controls">
            <button type="button" className="ieap-btn" onClick={loadData}>
              Reload Sources
            </button>
          </div>
        </div>

        <p aria-live="polite" className="sr-only" style={{ position: 'absolute', left: '-9999px' }}>
          {announcement}
        </p>

        <div
          role="tablist"
          aria-label="Industrial estate portal sections"
          className="ieap-tablist"
        >
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`ieap-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`ieap-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className="ieap-tab"
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
              {tab.id === 'compare' && ` (${persisted.compareIds.length})`}
            </button>
          ))}
        </div>

        <div id="ieap-content-area">
          {loadStatus === 'loading' && (
            <section className="ieap-state-box" role="status" aria-busy="true">
              <h2>Loading published industrial estate notices…</h2>
              <p>Checking source metadata, freshness windows, and official link status.</p>
            </section>
          )}

          {loadStatus === 'error' && (
            <section className="ieap-state-box" role="alert">
              <h2>Unable to retrieve industrial estate disclosure data</h2>
              <p>{loadError || 'The source feed could not be loaded right now.'}</p>
              <p className="ieap-meta">
                Recovery guidance: retry loading below, or verify allotment notices directly on the
                relevant state industrial development authority portal (`.gov.in` / `.nic.in`).
              </p>
              <div className="ieap-inline-controls" style={{ justifyContent: 'center', marginTop: '0.75rem' }}>
                <button type="button" className="ieap-btn ieap-btn--primary" onClick={loadData}>
                  Retry Loading Sources
                </button>
              </div>
            </section>
          )}

          {loadStatus === 'ready' && activeTab === 'directory' && (
            <section
              role="tabpanel"
              id="ieap-panel-directory"
              aria-labelledby="ieap-tab-directory"
            >
              <div className="ieap-filters" aria-label="Filter industrial estates">
                <div className="ieap-field">
                  <label htmlFor="ieap-search">Search Estate / District / Category</label>
                  <input
                    id="ieap-search"
                    type="search"
                    placeholder="e.g., Saykha, Bharuch, MSME"
                    value={filters.search}
                    onChange={(e) => updateFilter('search', e.target.value)}
                  />
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-authority">Development Authority</label>
                  <select
                    id="ieap-filter-authority"
                    value={filters.authority}
                    onChange={(e) => updateFilter('authority', e.target.value)}
                  >
                    <option value="all">All authorities</option>
                    {facets.authorities.map((a) => (
                      <option key={a.code} value={a.code}>{a.name}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-jurisdiction">State / Jurisdiction</label>
                  <select
                    id="ieap-filter-jurisdiction"
                    value={filters.jurisdiction}
                    onChange={(e) => updateFilter('jurisdiction', e.target.value)}
                  >
                    <option value="all">All jurisdictions</option>
                    {facets.jurisdictions.map((j) => (
                      <option key={j} value={j}>{j}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-district">District</label>
                  <select
                    id="ieap-filter-district"
                    value={filters.district}
                    onChange={(e) => updateFilter('district', e.target.value)}
                  >
                    <option value="all">All districts</option>
                    {facets.districts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-category">Industrial Category</label>
                  <select
                    id="ieap-filter-category"
                    value={filters.category}
                    onChange={(e) => updateFilter('category', e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {facets.categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-window">Application Window</label>
                  <select
                    id="ieap-filter-window"
                    value={filters.windowStatus}
                    onChange={(e) => updateFilter('windowStatus', e.target.value)}
                  >
                    <option value="all">All statuses</option>
                    {Object.entries(WINDOW_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-field">
                  <label htmlFor="ieap-filter-health">Source Health</label>
                  <select
                    id="ieap-filter-health"
                    value={filters.healthStatus}
                    onChange={(e) => updateFilter('healthStatus', e.target.value)}
                  >
                    <option value="all">All health states</option>
                    {Object.entries(HEALTH_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                </div>

                <div className="ieap-checkbox-field">
                  <input
                    id="ieap-filter-inventory"
                    type="checkbox"
                    checked={filters.inventoryOnly}
                    onChange={(e) => updateFilter('inventoryOnly', e.target.checked)}
                  />
                  <label htmlFor="ieap-filter-inventory">Current published inventory only</label>
                </div>
              </div>

              <div className="ieap-controls-bar">
                <p className="ieap-meta" aria-live="polite">
                  Showing <strong>{filteredEstates.length}</strong> of {enrichedEstates.length} estates · Units in{' '}
                  <strong>{unitLabel}</strong>
                </p>
                <button type="button" className="ieap-btn" onClick={resetFilters}>
                  Reset Filters
                </button>
              </div>

              {filteredEstates.length === 0 ? (
                <section className="ieap-state-box" role="status">
                  <h2>No industrial estates match your current filters</h2>
                  <p>Try widening the district, category, window status, or search keywords.</p>
                  <button type="button" className="ieap-btn ieap-btn--primary" onClick={resetFilters}>
                    Reset All Filters
                  </button>
                </section>
              ) : (
                <div className="ieap-card-grid">
                  {filteredEstates.map((estate) => {
                    const src = estate.sourceRecord;
                    const inCompare = persisted.compareIds.includes(estate.id);
                    const cardClass = estate.health.hasCriticalIssue
                      ? 'ieap-card ieap-card--alert'
                      : estate.health.isStale || estate.noticeChain.isCancelled
                        ? 'ieap-card ieap-card--warn'
                        : 'ieap-card';

                    return (
                      <article key={estate.id} className={cardClass}>
                        <div>
                          <h3>{src.name}</h3>
                          <p className="ieap-meta">
                            {src.authority.name} · {src.district}, {src.jurisdictionLabel || src.jurisdiction}
                          </p>
                        </div>

                        <div className="ieap-badges">
                          <StatusBadge variant={estate.window.status}>
                            {estate.window.label}
                          </StatusBadge>
                          <StatusBadge variant={estate.health.overallStatus}>
                            {estate.health.overallLabel}
                          </StatusBadge>
                          {estate.noticeChain.hasCorrection && (
                            <StatusBadge variant="review_due_soon">Corrigendum</StatusBadge>
                          )}
                          {estate.noticeChain.hasExtension && (
                            <StatusBadge variant="extended">Extended</StatusBadge>
                          )}
                          {estate.noticeChain.hasRevisedCriteria && (
                            <StatusBadge variant="review_due_soon">Revised Criteria</StatusBadge>
                          )}
                          {src.isPhased && <StatusBadge variant="phased">Phased</StatusBadge>}
                        </div>

                        <dl className="ieap-dl">
                          <div>
                            <dt>Available Plots</dt>
                            <dd>{estate.inventory.displayText}</dd>
                          </div>
                          <div>
                            <dt>Plot Area ({unitLabel})</dt>
                            <dd>
                              {estate.plotRangeFormatted.convertedText}
                              {estate.plotRangeFormatted.isConverted && (
                                <span className="ieap-meta">
                                  {' '}
                                  (published: {estate.plotRangeFormatted.originalText})
                                </span>
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt>Effective Deadline</dt>
                            <dd>{estate.window.effectiveCloseDate || 'Not published'}</dd>
                          </div>
                          <div>
                            <dt>Last Verified</dt>
                            <dd>{src.lastVerifiedDate || 'Missing'}</dd>
                          </div>
                        </dl>

                        <div aria-label="Separated infrastructure readiness" className="ieap-infra-mini-grid">
                          {INFRA_DIMENSIONS.map((dim) => (
                            <div key={dim} className="ieap-infra-chip">
                              <strong>{INFRA_DIMENSION_LABELS[dim].split(' ')[0]}</strong>
                              <span>{estate.infrastructure[dim].statusLabel}</span>
                            </div>
                          ))}
                        </div>

                        <p className="ieap-meta">
                          <strong>Categories:</strong> {(src.categories || []).join(', ')}
                        </p>

                        <div className="ieap-card-actions">
                          <button
                            type="button"
                            className="ieap-btn ieap-btn--primary"
                            onClick={() => openEstateDetails(estate.id)}
                          >
                            View Details &amp; Notices
                          </button>

                          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.86rem' }}>
                            <input
                              type="checkbox"
                              checked={inCompare}
                              onChange={() => toggleCompare(estate.id)}
                            />
                            Compare
                          </label>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {loadStatus === 'ready' && activeTab === 'detail' && selectedEstate && (
            <section
              role="tabpanel"
              id="ieap-panel-detail"
              aria-labelledby="ieap-tab-detail"
            >
              <div className="ieap-controls-bar">
                <div className="ieap-inline-controls">
                  <label htmlFor="ieap-detail-selector"><strong>Select Estate:</strong></label>
                  <select
                    id="ieap-detail-selector"
                    className="ieap-select"
                    value={selectedEstate.id}
                    onChange={(e) => setSelectedEstateId(e.target.value)}
                  >
                    {enrichedEstates.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.sourceRecord.name} ({e.sourceRecord.jurisdiction})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ieap-inline-controls">
                  <button
                    type="button"
                    className="ieap-btn"
                    onClick={() => handleDownloadSummaryTxt(selectedEstate)}
                  >
                    Download Summary (.txt)
                  </button>
                  <button
                    type="button"
                    className="ieap-btn"
                    onClick={() => handleDownloadSummaryJson(selectedEstate)}
                  >
                    Download Sources (.json)
                  </button>
                </div>
              </div>

              {selectedEstate.health.issues.length > 0 && (
                <div
                  className={`ieap-callout ${selectedEstate.health.hasCriticalIssue ? 'ieap-callout--danger' : 'ieap-callout--warn'}`}
                  role="alert"
                >
                  <strong>Source Health &amp; Freshness Warnings ({selectedEstate.health.overallLabel}):</strong>
                  <ul>
                    {selectedEstate.health.issues.map((issue, i) => (
                      <li key={`${issue.code}-${i}`}>
                        <strong>{issue.code.replace(/_/g, ' ')}:</strong> {issue.message}{' '}
                        <em>Recovery:</em> {issue.recovery}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="ieap-panel">
                <div className="ieap-badges" style={{ marginBottom: '0.5rem' }}>
                  <StatusBadge variant="official">Official Source Record</StatusBadge>
                  <StatusBadge variant={selectedEstate.window.status}>{selectedEstate.window.label}</StatusBadge>
                  <StatusBadge variant={selectedEstate.health.overallStatus}>
                    {selectedEstate.health.overallLabel}
                  </StatusBadge>
                </div>
                <h2>{selectedEstate.sourceRecord.name}</h2>
                <p className="ieap-meta">
                  {selectedEstate.sourceRecord.authority.name} · {selectedEstate.sourceRecord.district},{' '}
                  {selectedEstate.sourceRecord.jurisdictionLabel || selectedEstate.sourceRecord.jurisdiction}
                </p>

                <ExplicitDatesMeta record={selectedEstate.sourceRecord} />

                <dl className="ieap-dl">
                  <div>
                    <dt>Total Estate Area ({unitLabel})</dt>
                    <dd>
                      {selectedEstate.totalAreaDisplay}
                      {selectedEstate.sourceRecord.totalArea &&
                        selectedEstate.sourceRecord.totalArea.unit !== persisted.areaUnit && (
                          <span className="ieap-meta">
                            {' '}
                            (published: {formatArea(selectedEstate.sourceRecord.totalArea.value, selectedEstate.sourceRecord.totalArea.unit)})
                          </span>
                        )}
                    </dd>
                  </div>
                  <div>
                    <dt>Plot Size Band ({unitLabel})</dt>
                    <dd>
                      {selectedEstate.plotRangeFormatted.convertedText}
                      {selectedEstate.plotRangeFormatted.isConverted && (
                        <span className="ieap-meta">
                          {' '}
                          (published: {selectedEstate.plotRangeFormatted.originalText})
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Published Plot Availability</dt>
                    <dd>{selectedEstate.inventory.displayText}</dd>
                  </div>
                  <div>
                    <dt>Official Source URL</dt>
                    <dd>
                      {selectedEstate.sourceRecord.linkStatus === 'broken' ? (
                        <span>
                          Broken link flagged — visit root portal:{' '}
                          <a
                            href={selectedEstate.sourceRecord.authority.portalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ieap-source-link"
                          >
                            {selectedEstate.sourceRecord.authority.portalUrl}
                          </a>
                        </span>
                      ) : (
                        <a
                          href={selectedEstate.sourceRecord.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ieap-source-link"
                        >
                          {selectedEstate.sourceRecord.sourceUrl}
                        </a>
                      )}
                    </dd>
                  </div>
                </dl>

                {selectedEstate.editorialExplanation && (
                  <div className="ieap-subcard" style={{ marginTop: '0.85rem' }}>
                    <div className="ieap-badges" style={{ marginBottom: '0.35rem' }}>
                      <StatusBadge variant="editorial">Editorial Explanation (Separate from Official Record)</StatusBadge>
                    </div>
                    <p>{selectedEstate.editorialExplanation.summary}</p>
                    <p className="ieap-meta">{selectedEstate.editorialExplanation.plainLanguageGuide}</p>
                    <p className="ieap-meta">
                      Manual review owner: {selectedEstate.editorialExplanation.manualReviewOwner} · Reviewed:{' '}
                      {selectedEstate.editorialExplanation.lastReviewedAt}
                    </p>
                  </div>
                )}
              </div>

              {selectedEstate.sourceRecord.isPhased && Array.isArray(selectedEstate.sourceRecord.phases) && (
                <div className="ieap-panel">
                  <h2>Phased Estate Development Breakdown</h2>
                  <div className="ieap-two-col">
                    {selectedEstate.sourceRecord.phases.map((phase) => (
                      <div key={phase.id} className="ieap-subcard">
                        <h4>{phase.name}</h4>
                        <p className="ieap-meta">
                          Status: <strong>{phase.status.replace(/_/g, ' ')}</strong> · Available Plots:{' '}
                          <strong>{phase.availablePlots ?? 'Not published'}</strong>
                        </p>
                        <p className="ieap-meta">
                          Window: {phase.windowOpen ? `${phase.windowOpen} to ${phase.windowClose}` : 'Not opened / deferred'}
                        </p>
                        <p>{phase.infraSummary}</p>
                        <a
                          href={phase.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ieap-source-link"
                        >
                          Policy Ref: {phase.policyRef}
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="ieap-panel">
                <h2>Infrastructure Status (Separated by Utility)</h2>
                <p className="ieap-meta">
                  Water, power, road, drainage, and waste are tracked separately so missing or partial services are never hidden inside an overall readiness label.
                </p>
                <div className="ieap-two-col">
                  {INFRA_DIMENSIONS.map((dim) => {
                    const item = selectedEstate.infrastructure[dim];
                    return (
                      <div key={dim} className="ieap-subcard">
                        <div className="ieap-badges" style={{ marginBottom: '0.3rem' }}>
                          <StatusBadge variant={item.status}>{item.statusLabel}</StatusBadge>
                          {item.linkBroken && <StatusBadge variant="broken_link">Broken Link</StatusBadge>}
                        </div>
                        <h4>{item.label}</h4>
                        {item.capacityLabel && <p className="ieap-meta"><strong>Capacity / Scope:</strong> {item.capacityLabel}</p>}
                        <p><strong>[Official]</strong> {item.sourceDetail || 'Not published by authority.'}</p>
                        {item.editorialNote && (
                          <p className="ieap-meta"><strong>[Editorial]</strong> {item.editorialNote}</p>
                        )}
                        <p className="ieap-meta">
                          Verified: {item.lastVerifiedDate || 'Missing'} ·{' '}
                          {item.sourceUrl ? (
                            <a
                              href={item.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ieap-source-link"
                            >
                              {item.policyRef || 'Source link'}
                            </a>
                          ) : (
                            'Unavailable'
                          )}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="ieap-panel">
                <h2>Linked Notice Versions, Corrigenda &amp; Extensions</h2>
                <p className="ieap-meta">
                  Superseded versions are retained for audit history so old closing dates, criteria, or plot bands are clearly distinguished from active rules.
                </p>
                <ul className="ieap-notice-list">
                  {selectedEstate.noticeChain.allNotices.map((notice) => (
                    <li
                      key={notice.id}
                      className={`ieap-notice-item ieap-notice-item--${notice.versionState}`}
                    >
                      <div className="ieap-badges" style={{ marginBottom: '0.35rem' }}>
                        <StatusBadge
                          variant={
                            notice.versionState === 'active'
                              ? 'current'
                              : notice.versionState === 'superseded'
                                ? 'missing_metadata'
                                : 'cancelled'
                          }
                        >
                          {notice.versionState.toUpperCase()} · v{notice.version}
                        </StatusBadge>
                        <StatusBadge variant="official">{notice.noticeType.replace(/_/g, ' ')}</StatusBadge>
                      </div>
                      <h3 style={{ margin: '0.2rem 0' }}>{notice.title}</h3>
                      <p className="ieap-meta">
                        Series: {notice.noticeSeriesId} · Published: {notice.publicationDate} · Effective:{' '}
                        {notice.effectiveDate} · Verified: {notice.lastVerifiedDate}
                        {notice.effectiveCloseDate ? ` · Closing Date: ${notice.effectiveCloseDate}` : ''}
                      </p>
                      <p>{notice.changeSummary}</p>
                      {Array.isArray(notice.diff) && notice.diff.length > 0 && (
                        <table className="ieap-diff-table">
                          <thead>
                            <tr>
                              <th scope="col">Field Changed</th>
                              <th scope="col">Previous (Superseded)</th>
                              <th scope="col">Updated (This Version)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {notice.diff.map((d, idx) => (
                              <tr key={`${notice.id}-diff-${idx}`}>
                                <td>{d.field}</td>
                                <td>{d.before}</td>
                                <td>{d.after}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      <p className="ieap-meta" style={{ marginTop: '0.4rem' }}>
                        {notice.linkStatus === 'broken' ? (
                          <span>Official deep link flagged broken (HTTP unreachable).</span>
                        ) : (
                          <a
                            href={notice.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ieap-source-link"
                          >
                            Official Notice Source
                          </a>
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="ieap-panel">
                <h2>Eligibility &amp; Allotment Criteria (Policy-Linked)</h2>
                <div className="ieap-two-col">
                  <div>
                    <h3>Eligibility Criteria</h3>
                    {(selectedEstate.sourceRecord.eligibilityCriteria || []).length === 0 ? (
                      <p className="ieap-meta">No current published eligibility criteria available.</p>
                    ) : (
                      selectedEstate.sourceRecord.eligibilityCriteria.map((c) => (
                        <div key={c.id} className="ieap-subcard" style={{ marginBottom: '0.6rem' }}>
                          <h4>{c.label}</h4>
                          <p><strong>[Official]</strong> {c.sourceRule}</p>
                          {c.editorialNote && <p className="ieap-meta"><strong>[Editorial]</strong> {c.editorialNote}</p>}
                          <p className="ieap-meta">
                            Effective: {c.effectiveDate} · Published: {c.publicationDate} · Verified: {c.lastVerifiedDate} ·{' '}
                            <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="ieap-source-link">
                              Policy {c.policyRef}
                            </a>
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <div>
                    <h3>Allotment Criteria</h3>
                    {(selectedEstate.sourceRecord.allotmentCriteria || []).length === 0 ? (
                      <p className="ieap-meta">No current published allotment criteria available.</p>
                    ) : (
                      selectedEstate.sourceRecord.allotmentCriteria.map((c) => (
                        <div key={c.id} className="ieap-subcard" style={{ marginBottom: '0.6rem' }}>
                          <h4>{c.label}</h4>
                          <p><strong>[Official]</strong> {c.sourceRule}</p>
                          {c.editorialNote && <p className="ieap-meta"><strong>[Editorial]</strong> {c.editorialNote}</p>}
                          <p className="ieap-meta">
                            Effective: {c.effectiveDate} · Published: {c.publicationDate} · Verified: {c.lastVerifiedDate} ·{' '}
                            <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="ieap-source-link">
                              Policy {c.policyRef}
                            </a>
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="ieap-panel">
                <h2>Application Fees, Security Deposits &amp; Refund Rules</h2>
                {(selectedEstate.sourceRecord.feesAndDeposits || []).length === 0 ? (
                  <p className="ieap-meta">Fee schedule is unavailable or not currently published by the authority.</p>
                ) : (
                  <div className="ieap-table-wrap">
                    <table className="ieap-table">
                      <caption>Published fees and refund terms with effective dates</caption>
                      <thead>
                        <tr>
                          <th scope="col">Fee / Deposit</th>
                          <th scope="col">Published Amount / Formula</th>
                          <th scope="col">Refund Rule</th>
                          <th scope="col">Effective / Verified</th>
                          <th scope="col">Source</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedEstate.sourceRecord.feesAndDeposits.map((fee) => (
                          <tr key={fee.id}>
                            <th scope="row">{fee.label}</th>
                            <td>{fee.amountDisplay}<br /><span className="ieap-meta">{fee.basis}</span></td>
                            <td>{fee.refundRule}</td>
                            <td>Eff: {fee.effectiveDate}<br />Ver: {fee.lastVerifiedDate}</td>
                            <td>
                              <a href={fee.sourceUrl} target="_blank" rel="noopener noreferrer" className="ieap-source-link">
                                {fee.policyRef}
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="ieap-panel">
                <h2>Grievance Channels (Allotment vs Infrastructure)</h2>
                <div className="ieap-two-col">
                  <div className="ieap-subcard">
                    <h4>Allotment Grievances &amp; Refund Appeals</h4>
                    <p><strong>Office:</strong> {selectedEstate.sourceRecord.grievanceChannels?.allotment?.authorityOffice}</p>
                    <p><strong>Published SLA:</strong> {selectedEstate.sourceRecord.grievanceChannels?.allotment?.publishedSla}</p>
                    <p><strong>Escalation:</strong> {selectedEstate.sourceRecord.grievanceChannels?.allotment?.escalationPath}</p>
                    <p className="ieap-meta">{selectedEstate.sourceRecord.grievanceChannels?.allotment?.notes}</p>
                    <a
                      href={selectedEstate.sourceRecord.grievanceChannels?.allotment?.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ieap-source-link"
                    >
                      Official Grievance Portal
                    </a>
                  </div>
                  <div className="ieap-subcard">
                    <h4>Infrastructure Service Grievances</h4>
                    <p><strong>Office:</strong> {selectedEstate.sourceRecord.grievanceChannels?.infrastructure?.authorityOffice}</p>
                    <p><strong>Published SLA:</strong> {selectedEstate.sourceRecord.grievanceChannels?.infrastructure?.publishedSla}</p>
                    <p><strong>Escalation:</strong> {selectedEstate.sourceRecord.grievanceChannels?.infrastructure?.escalationPath}</p>
                    <p className="ieap-meta">{selectedEstate.sourceRecord.grievanceChannels?.infrastructure?.notes}</p>
                    <a
                      href={selectedEstate.sourceRecord.grievanceChannels?.infrastructure?.portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ieap-source-link"
                    >
                      Official Utility Portal
                    </a>
                  </div>
                </div>
              </div>
            </section>
          )}

          {loadStatus === 'ready' && activeTab === 'checklists' && selectedEstate && (
            <section
              role="tabpanel"
              id="ieap-panel-checklists"
              aria-labelledby="ieap-tab-checklists"
            >
              <div className="ieap-panel">
                <div className="ieap-controls-bar">
                  <div className="ieap-inline-controls">
                    <label htmlFor="ieap-checklist-estate"><strong>Estate Checklist:</strong></label>
                    <select
                      id="ieap-checklist-estate"
                      className="ieap-select"
                      value={selectedEstate.id}
                      onChange={(e) => setSelectedEstateId(e.target.value)}
                    >
                      {enrichedEstates.map((e) => (
                        <option key={e.id} value={e.id}>{e.sourceRecord.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ieap-inline-controls">
                    <button
                      type="button"
                      className="ieap-btn"
                      onClick={() => {
                        if (typeof window !== 'undefined' && typeof window.print === 'function') {
                          window.print();
                        }
                      }}
                    >
                      Print Checklist
                    </button>
                    <button
                      type="button"
                      className="ieap-btn"
                      onClick={() => resetEstateChecklist(selectedEstate.id)}
                    >
                      Reset Checklist
                    </button>
                  </div>
                </div>
                <p className="ieap-meta">
                  Checklist progress is saved only in your browser (localStorage with in-memory fallback). Never upload personal PAN, Aadhaar, or bank documents here.
                </p>

                {(() => {
                  const docs = selectedEstate.sourceRecord.documentChecklist || [];
                  const obligations = selectedEstate.sourceRecord.postAllotmentObligations || [];
                  const checkedDocs = persisted.checkedDocsByEstate[selectedEstate.id] || {};
                  const checkedObs = persisted.checkedObligationsByEstate[selectedEstate.id] || {};
                  const docsDone = docs.filter((d) => checkedDocs[d.id]).length;
                  const obsDone = obligations.filter((o) => checkedObs[o.id]).length;

                  return (
                    <div className="ieap-two-col">
                      <div>
                        <h3>Pre-Application Documents ({docsDone} / {docs.length})</h3>
                        <ul className="ieap-checklist">
                          {docs.map((item) => (
                            <li key={item.id} className="ieap-checklist-item">
                              <input
                                type="checkbox"
                                id={`doc-${selectedEstate.id}-${item.id}`}
                                checked={Boolean(checkedDocs[item.id])}
                                onChange={() => toggleChecklistItem(selectedEstate.id, 'doc', item.id)}
                              />
                              <div>
                                <label htmlFor={`doc-${selectedEstate.id}-${item.id}`}>
                                  <strong>{item.label}</strong>{' '}
                                  <StatusBadge variant={item.mandatory ? 'current' : 'review_due_soon'}>
                                    {item.mandatory ? 'Mandatory' : 'Conditional'}
                                  </StatusBadge>
                                </label>
                                {item.conditionalNote && <p className="ieap-meta">{item.conditionalNote}</p>}
                                <p className="ieap-meta"><strong>[Policy {item.policyRef}]</strong> {item.sourceNote}</p>
                                <p className="ieap-meta"><strong>[Editorial Tip]</strong> {item.editorialTip}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <h3>Post-Allotment Obligations ({obsDone} / {obligations.length})</h3>
                        <ul className="ieap-checklist">
                          {obligations.map((item) => (
                            <li key={item.id} className="ieap-checklist-item">
                              <input
                                type="checkbox"
                                id={`obs-${selectedEstate.id}-${item.id}`}
                                checked={Boolean(checkedObs[item.id])}
                                onChange={() => toggleChecklistItem(selectedEstate.id, 'obligation', item.id)}
                              />
                              <div>
                                <label htmlFor={`obs-${selectedEstate.id}-${item.id}`}>
                                  <strong>{item.label}</strong>
                                </label>
                                <p className="ieap-meta"><strong>Timeline:</strong> {item.timeline}</p>
                                <p className="ieap-meta"><strong>[Policy {item.policyRef}]</strong> {item.sourceNote}</p>
                                <p className="ieap-meta"><strong>[Editorial Tip]</strong> {item.editorialTip}</p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </section>
          )}

          {loadStatus === 'ready' && activeTab === 'compare' && (
            <section
              role="tabpanel"
              id="ieap-panel-compare"
              aria-labelledby="ieap-tab-compare"
            >
              <div className="ieap-panel">
                <div className="ieap-controls-bar">
                  <div>
                    <h2>Side-by-Side Estate Comparison ({unitLabel})</h2>
                    <p className="ieap-meta">
                      All plot and estate areas are converted to <strong>{AREA_UNIT_META[persisted.areaUnit].label}</strong> while keeping original published units visible. Stale or unpublished counts are never shown as 0.
                    </p>
                  </div>
                  <div className="ieap-inline-controls">
                    <button
                      type="button"
                      className="ieap-btn"
                      onClick={handleDownloadComparisonCsv}
                      disabled={comparisonRows.length === 0}
                    >
                      Export Comparison (.csv)
                    </button>
                  </div>
                </div>

                {comparisonRows.length === 0 ? (
                  <section className="ieap-state-box" role="status">
                    <h3>No estates selected for comparison</h3>
                    <p>Select up to 4 estates using the “Compare” checkbox in the Estate Directory.</p>
                    <button
                      type="button"
                      className="ieap-btn ieap-btn--primary"
                      onClick={() => setActiveTab('directory')}
                    >
                      Browse Directory
                    </button>
                  </section>
                ) : (
                  <div className="ieap-table-wrap">
                    <table className="ieap-table">
                      <caption>Industrial estate comparison normalized to {AREA_UNIT_META[persisted.areaUnit].label}</caption>
                      <thead>
                        <tr>
                          <th scope="col">Field</th>
                          {comparisonRows.map((row) => (
                            <th key={row.id} scope="col">
                              {row.name}
                              <br />
                              <button
                                type="button"
                                className="ieap-btn"
                                style={{ marginTop: '0.35rem', padding: '0.2rem 0.5rem', fontSize: '0.76rem' }}
                                onClick={() => toggleCompare(row.id)}
                              >
                                Remove
                              </button>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <th scope="row">Authority / Jurisdiction</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>{r.authorityCode} · {r.district} ({r.jurisdiction})</td>
                          ))}
                        </tr>
                        <tr>
                          <th scope="row">Application Window</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>
                              <StatusBadge variant={r.windowStatus}>{r.windowLabel}</StatusBadge>
                              <div className="ieap-meta">{r.effectiveDeadline || 'No closing date'}</div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <th scope="row">Available Plots</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>
                              <strong>{r.displayInventoryCount}</strong>
                              <div className="ieap-meta">{r.inventoryStatusLabel}</div>
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <th scope="row">Plot Size Band ({unitLabel})</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>
                              <strong>{r.plotRangeFormatted.convertedText}</strong>
                              {r.plotRangeFormatted.isConverted && (
                                <div className="ieap-meta">Published: {r.plotRangeFormatted.originalText}</div>
                              )}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <th scope="row">Total Estate Area ({unitLabel})</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>
                              <strong>{r.totalAreaDisplay}</strong>
                              <div className="ieap-meta">Published: {r.originalTotalAreaDisplay}</div>
                            </td>
                          ))}
                        </tr>
                        {INFRA_DIMENSIONS.map((dim) => (
                          <tr key={dim}>
                            <th scope="row">{INFRA_DIMENSION_LABELS[dim]}</th>
                            {comparisonRows.map((r) => (
                              <td key={r.id}>
                                <StatusBadge variant={r.infraStatuses[dim]}>
                                  {r.infraLabels[dim]}
                                </StatusBadge>
                              </td>
                            ))}
                          </tr>
                        ))}
                        <tr>
                          <th scope="row">Application Fee</th>
                          {comparisonRows.map((r) => <td key={r.id}>{r.primaryFeeSummary}</td>)}
                        </tr>
                        <tr>
                          <th scope="row">Source Health / Verified</th>
                          {comparisonRows.map((r) => (
                            <td key={r.id}>
                              <StatusBadge variant={r.healthStatus}>{r.healthLabel}</StatusBadge>
                              <div className="ieap-meta">{r.lastVerifiedDate} · Notice v{r.activeNoticeVersion}</div>
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {loadStatus === 'ready' && activeTab === 'health' && (
            <section
              role="tabpanel"
              id="ieap-panel-health"
              aria-labelledby="ieap-tab-health"
            >
              <div className="ieap-panel">
                <h2>Source Freshness, Broken Links &amp; Recovery Guide</h2>
                <p className="ieap-meta">
                  Freshness thresholds relative to reference date <strong>{asOfDate}</strong>: plot inventory is flagged stale after{' '}
                  <strong>{DEFAULT_CONFIG.inventoryStaleAfterDays} days</strong>; policy/infrastructure sources after{' '}
                  <strong>{DEFAULT_CONFIG.policyStaleAfterDays} days</strong>.
                </p>

                <div className="ieap-table-wrap">
                  <table className="ieap-table">
                    <caption>Estate source health audit and recovery steps</caption>
                    <thead>
                      <tr>
                        <th scope="col">Estate</th>
                        <th scope="col">Overall Health</th>
                        <th scope="col">Policy Verified</th>
                        <th scope="col">Inventory Status</th>
                        <th scope="col">Issues &amp; Recovery Guidance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {enrichedEstates.map((e) => (
                        <tr key={e.id}>
                          <th scope="row">
                            <button
                              type="button"
                              className="ieap-btn"
                              onClick={() => openEstateDetails(e.id)}
                            >
                              {e.sourceRecord.name}
                            </button>
                          </th>
                          <td>
                            <StatusBadge variant={e.health.overallStatus}>
                              {e.health.overallLabel}
                            </StatusBadge>
                          </td>
                          <td>{e.sourceRecord.lastVerifiedDate || 'Missing'}</td>
                          <td>{e.inventory.statusLabel}</td>
                          <td>
                            {e.health.issues.length === 0 ? (
                              <span>No broken links or staleness warnings.</span>
                            ) : (
                              <ul style={{ margin: 0, paddingLeft: '1.1rem' }}>
                                {e.health.issues.map((issue, idx) => (
                                  <li key={`${e.id}-issue-${idx}`}>
                                    <strong>{issue.code.replace(/_/g, ' ')}:</strong> {issue.message}{' '}
                                    <em>({issue.recovery})</em>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
