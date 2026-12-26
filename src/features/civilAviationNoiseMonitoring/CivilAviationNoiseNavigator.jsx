/**
 * @file CivilAviationNoiseNavigator.jsx
 * @description Source-linked, accessible, multilingual guide to published civil aviation
 * noise monitoring reports, community consultation records, and official complaint
 * channels (Issue #6226).
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AIRPORT_INDEX,
  CATALOG_REFERENCE_DATE,
  MONITORING_REPORTS,
  NON_COMPLIANCE_DISCLAIMER,
  NOTICE_CHANGES,
  OFFICIAL_ESCALATION_CHANNELS,
  OFFICIAL_REGULATORY_SOURCES,
  QUERY_CHECKLIST_ITEMS,
} from './catalog.js';
import {
  buildCommunityQuerySummary,
  buildReportChartSummary,
  compareReportingPeriods,
  evaluateFreshness,
  filterReports,
  getApplicableNoiseFramework,
  getNoticeChangesForAirport,
  getReportFilterOptions,
  isSafeHttpUrl,
  validateReportRecord,
} from './noiseEngine.js';
import { clearDraftState, loadDraftState, saveDraftState } from './storage.js';
import { getNoiseCopy, NOISE_LANGUAGES, NOISE_METRIC_GLOSSARY } from './translations.js';
import './noiseNavigator.css';

const TAB_IDS = ['reports', 'compare', 'glossary', 'query'];

function SafeExternalLink({ url, children, className = '' }) {
  if (!isSafeHttpUrl(url)) {
    return <span className="can-muted">{children} (URL unavailable or invalid)</span>;
  }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}

function triggerDownload(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function StationBarChart({ report }) {
  const titleId = useId();
  const descId = useId();
  const summary = useMemo(() => buildReportChartSummary(report), [report]);

  if (summary.bars.length === 0) {
    return null;
  }

  const width = 640;
  const barGroupHeight = 64;
  const height = 44 + summary.bars.length * barGroupHeight;
  const leftPad = 128;
  const rightPad = 48;
  const plotWidth = width - leftPad - rightPad;

  return (
    <figure className="can-figure">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
      >
        <title id={titleId}>{`Measured LAeq Day and Night readings for ${report.id} (${report.periodLabel})`}</title>
        <desc id={descId}>{summary.textAlternative}</desc>
        {summary.bars.map((bar, idx) => {
          const yBase = 26 + idx * barGroupHeight;
          const dayW = bar.laeqDay !== null ? Math.max(2, (bar.laeqDay / summary.maxValue) * plotWidth) : 0;
          const nightW = bar.laeqNight !== null ? Math.max(2, (bar.laeqNight / summary.maxValue) * plotWidth) : 0;
          return (
            <g key={bar.stationId} transform={`translate(0, ${yBase})`}>
              <text x="8" y="18" fontSize="12" fontWeight="700" fill="#0f172a">
                {bar.stationId}
              </text>
              <text x="8" y="34" fontSize="10" fill="#475569">
                {bar.status === 'relocated' ? 'Relocated' : bar.status}
              </text>
              <rect x={leftPad} y="4" width={plotWidth} height="16" rx="3" fill="#e2e8f0" />
              {bar.laeqDay !== null && (
                <rect x={leftPad} y="4" width={dayW} height="16" rx="3" fill="#0369a1" />
              )}
              <text x={leftPad + plotWidth + 6} y="16" fontSize="11" fill="#0f172a">
                {bar.laeqDay !== null ? `${bar.laeqDay}` : 'N/A'}
              </text>

              <rect x={leftPad} y="25" width={plotWidth} height="16" rx="3" fill="#e2e8f0" />
              {bar.laeqNight !== null && (
                <rect x={leftPad} y="25" width={nightW} height="16" rx="3" fill="#4338ca" />
              )}
              <text x={leftPad + plotWidth + 6} y="37" fontSize="11" fill="#0f172a">
                {bar.laeqNight !== null ? `${bar.laeqNight}` : 'N/A'}
              </text>
            </g>
          );
        })}
        <g transform={`translate(${leftPad}, ${height - 16})`}>
          <rect x="0" y="-10" width="12" height="10" rx="2" fill="#0369a1" />
          <text x="16" y="-1" fontSize="11" fill="#0f172a">
            LAeq Day (dB(A))
          </text>
          <rect x="135" y="-10" width="12" height="10" rx="2" fill="#4338ca" />
          <text x="151" y="-1" fontSize="11" fill="#0f172a">
            LAeq Night (dB(A))
          </text>
        </g>
      </svg>
      <figcaption>
        <strong>Chart text alternative:</strong> {summary.textAlternative}{' '}
        <SafeExternalLink url={report.officialSourceUrl}>
          Source report ({report.sourcePageRef})
        </SafeExternalLink>
      </figcaption>
    </figure>
  );
}

export default function CivilAviationNoiseNavigator({
  initialReports = MONITORING_REPORTS,
  initialNotices = NOTICE_CHANGES,
  initialState = 'ready',
  loadReports = null,
  referenceDate = CATALOG_REFERENCE_DATE,
}) {
  const [reports, setReports] = useState(initialReports);
  const [uiState, setUiState] = useState(initialState); // ready | loading | error | unavailable
  const [errorMessage, setErrorMessage] = useState('');
  const [language, setLanguage] = useState('en');
  const [activeTab, setActiveTab] = useState('reports');
  const [announcement, setAnnouncement] = useState('');

  // Index filters
  const [airportFilter, setAirportFilter] = useState('all');
  const [periodFilter, setPeriodFilter] = useState('all');
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected report & comparison pair
  const [selectedReportId, setSelectedReportId] = useState(
    () => initialReports.find((r) => r.revisionStatus === 'revised')?.id || initialReports[0]?.id || '',
  );
  const [baselineId, setBaselineId] = useState(
    () => initialReports.find((r) => r.id === 'DEL-2026-Q2-v2')?.id || initialReports[0]?.id || '',
  );
  const [comparisonId, setComparisonId] = useState(
    () => initialReports.find((r) => r.id === 'DEL-2026-Q3-v1')?.id || initialReports[1]?.id || initialReports[0]?.id || '',
  );
  const [compareMetric, setCompareMetric] = useState('laeqDay');

  // Local query checklist & draft state
  const [savedDraft] = useState(() => loadDraftState('default').state);
  const [checkedIds, setCheckedIds] = useState(() => savedDraft?.checkedIds || {});
  const [obsDate, setObsDate] = useState(() => savedDraft?.obsDate || '');
  const [timeWindow, setTimeWindow] = useState(() => savedDraft?.timeWindow || '');
  const [approxArea, setApproxArea] = useState(() => savedDraft?.approxArea || '');
  const [queryNotes, setQueryNotes] = useState(() => savedDraft?.queryNotes || '');
  const [draftNotice, setDraftNotice] = useState('');

  const tabRefs = useRef({});
  const copy = getNoiseCopy(language);

  // Trigger optional async loader on mount
  useEffect(() => {
    if (typeof loadReports !== 'function') return undefined;
    let active = true;
    setUiState('loading');
    Promise.resolve()
      .then(() => loadReports())
      .then((result) => {
        if (!active) return;
        const list = Array.isArray(result) ? result : result?.reports || [];
        if (list.length === 0) {
          setReports([]);
          setUiState('unavailable');
          return;
        }
        setReports(list);
        setSelectedReportId((curr) => (list.some((r) => r.id === curr) ? curr : list[0].id));
        setUiState('ready');
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(err?.message || 'Source retrieval failed.');
        setUiState('error');
      });
    return () => {
      active = false;
    };
  }, [loadReports]);

  // Persist local private checklist draft
  useEffect(() => {
    saveDraftState('default', { checkedIds, obsDate, timeWindow, approxArea, queryNotes });
  }, [checkedIds, obsDate, timeWindow, approxArea, queryNotes]);

  const filterOptions = useMemo(() => getReportFilterOptions(reports), [reports]);

  const filteredReports = useMemo(
    () =>
      filterReports(reports, {
        airportCode: airportFilter,
        period: periodFilter,
        authority: authorityFilter,
        status: statusFilter,
        search: searchQuery,
      }),
    [reports, airportFilter, periodFilter, authorityFilter, statusFilter, searchQuery],
  );

  const activeReport = useMemo(() => {
    const match = filteredReports.find((r) => r.id === selectedReportId);
    return match || filteredReports[0] || null;
  }, [filteredReports, selectedReportId]);

  const activeValidation = useMemo(
    () => (activeReport ? validateReportRecord(activeReport, referenceDate) : null),
    [activeReport, referenceDate],
  );

  const activeAirportMeta = useMemo(
    () => AIRPORT_INDEX.find((a) => a.code === activeReport?.airportCode) || null,
    [activeReport],
  );

  const frameworkInfo = useMemo(
    () => getApplicableNoiseFramework(activeAirportMeta?.annualMovementsBand || 'unknown'),
    [activeAirportMeta],
  );

  const baselineReport = useMemo(() => reports.find((r) => r.id === baselineId) || null, [reports, baselineId]);
  const comparisonReport = useMemo(() => reports.find((r) => r.id === comparisonId) || null, [reports, comparisonId]);
  const comparisonResult = useMemo(
    () => compareReportingPeriods(baselineReport, comparisonReport, compareMetric),
    [baselineReport, comparisonReport, compareMetric],
  );

  const visibleNotices = useMemo(
    () => getNoticeChangesForAirport(initialNotices, airportFilter),
    [initialNotices, airportFilter],
  );

  const checkedLabels = useMemo(
    () => QUERY_CHECKLIST_ITEMS.filter((item) => checkedIds[item.id]).map((item) => item.label),
    [checkedIds],
  );
  const checklistPct = Math.round((checkedLabels.length / Math.max(QUERY_CHECKLIST_ITEMS.length, 1)) * 100);

  const queryPacket = useMemo(
    () =>
      buildCommunityQuerySummary({
        airport: activeAirportMeta,
        report: activeReport,
        observationDate: obsDate,
        timeWindow,
        approximateArea: approxArea,
        notes: queryNotes,
        checkedItems: checkedLabels,
      }),
    [activeAirportMeta, activeReport, obsDate, timeWindow, approxArea, queryNotes, checkedLabels],
  );

  function resetAllFilters() {
    setAirportFilter('all');
    setPeriodFilter('all');
    setAuthorityFilter('all');
    setStatusFilter('all');
    setSearchQuery('');
    setAnnouncement('All filters cleared.');
  }

  function handleRetryLoad() {
    if (typeof loadReports !== 'function') {
      setErrorMessage('');
      setUiState('ready');
      setAnnouncement('Report catalog restored.');
      return;
    }
    setUiState('loading');
    setErrorMessage('');
    Promise.resolve()
      .then(() => loadReports())
      .then((result) => {
        const list = Array.isArray(result) ? result : result?.reports || [];
        if (list.length === 0) {
          setReports([]);
          setUiState('unavailable');
          return;
        }
        setReports(list);
        setSelectedReportId(list[0].id);
        setUiState('ready');
        setAnnouncement('Monitoring report catalog reloaded.');
      })
      .catch((err) => {
        setErrorMessage(err?.message || 'Retry failed.');
        setUiState('error');
        setAnnouncement('Failed to reload monitoring report catalog.');
      });
  }

  function handleTabKeyDown(event, currentId) {
    const idx = TAB_IDS.indexOf(currentId);
    let nextIdx;
    if (event.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_IDS.length;
    else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_IDS.length) % TAB_IDS.length;
    else if (event.key === 'Home') nextIdx = 0;
    else if (event.key === 'End') nextIdx = TAB_IDS.length - 1;
    else return;

    event.preventDefault();
    const nextId = TAB_IDS[nextIdx];
    setActiveTab(nextId);
    tabRefs.current[nextId]?.focus();
  }

  async function handleCopySummary() {
    try {
      await navigator.clipboard.writeText(queryPacket.text);
      setDraftNotice('Privacy-safe query draft copied to clipboard.');
    } catch {
      setDraftNotice('Clipboard unavailable. Use Download TXT or JSON instead.');
    }
  }

  function handleResetDraft() {
    setCheckedIds({});
    setObsDate('');
    setTimeWindow('');
    setApproxArea('');
    setQueryNotes('');
    clearDraftState('default');
    setDraftNotice('Local draft cleared.');
  }

  return (
    <div className="can-workspace">
      <Link to="/learn" className="can-back-link">
        ← {copy.backToLearn}
      </Link>

      <header className="can-header">
        <div className="can-header-main">
          <p className="can-kicker">{copy.kicker}</p>
          <h1>{copy.title}</h1>
          <p className="can-lead">{copy.subtitle}</p>
          <div className="can-badges">
            <span className="can-badge can-badge--official">{copy.officialBadge}</span>
            <span className="can-badge can-badge--demo">{copy.demoBadge}</span>
            <span className="can-badge can-badge--ok">Reference date: {referenceDate}</span>
          </div>
        </div>
        <div className="can-lang-box">
          <label htmlFor="can-lang-select">{copy.languageLabel}</label>
          <select
            id="can-lang-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            {NOISE_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.native} ({lang.label})
              </option>
            ))}
          </select>
        </div>
      </header>

      <div className="can-sr-only" aria-live="polite" role="status">
        {announcement}
      </div>

      <section className="can-callout can-callout--disclaimer" role="note" aria-label={copy.nonComplianceTitle}>
        <strong>{copy.nonComplianceTitle}:</strong>
        <p>{copy.nonComplianceBody}</p>
      </section>

      <section className="can-callout can-callout--info" role="note" aria-label="Data provenance notice">
        <strong>Provenance &amp; illustrative data disclosure:</strong>
        <p>{copy.demoTransparencyNote}</p>
      </section>

      {/* Filters & Index Controls */}
      <section className="can-card" aria-labelledby="can-filters-heading">
        <h2 id="can-filters-heading">{copy.filtersHeading}</h2>
        <div className="can-filter-grid">
          <div className="can-field">
            <label htmlFor="can-filter-airport">{copy.airportLabel}</label>
            <select
              id="can-filter-airport"
              value={airportFilter}
              onChange={(e) => setAirportFilter(e.target.value)}
            >
              <option value="all">{copy.allOption}</option>
              {filterOptions.airports.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="can-field">
            <label htmlFor="can-filter-period">{copy.periodLabel}</label>
            <select
              id="can-filter-period"
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
            >
              <option value="all">{copy.allOption}</option>
              {filterOptions.periods.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="can-field">
            <label htmlFor="can-filter-authority">{copy.authorityLabel}</label>
            <select
              id="can-filter-authority"
              value={authorityFilter}
              onChange={(e) => setAuthorityFilter(e.target.value)}
            >
              <option value="all">{copy.allOption}</option>
              {filterOptions.authorities.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>
          <div className="can-field">
            <label htmlFor="can-filter-status">{copy.statusLabel}</label>
            <select
              id="can-filter-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">{copy.allOption}</option>
              {filterOptions.statuses.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="can-field">
            <label htmlFor="can-filter-search">{copy.searchLabel}</label>
            <input
              id="can-filter-search"
              type="search"
              value={searchQuery}
              placeholder="e.g. NMT-DEMO-2, DEL-2026"
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
        <div className="can-filter-footer">
          <span className="can-muted">
            Showing <strong>{filteredReports.length}</strong> of {reports.length} indexed records
          </span>
          <div className="can-badges">
            <button type="button" className="can-btn" onClick={resetAllFilters}>
              {copy.resetFilters}
            </button>
          </div>
        </div>
      </section>

      {/* State Panels: Loading / Error / Unavailable */}
      {uiState === 'loading' && (
        <section className="can-card" role="status" aria-live="polite">
          <h2>{copy.loadingTitle}</h2>
          <p>{copy.loadingBody}</p>
        </section>
      )}

      {uiState === 'error' && (
        <section className="can-callout can-callout--stale" role="alert">
          <h2>{copy.errorTitle}</h2>
          <p>
            {copy.errorBody} {errorMessage ? `Details: ${errorMessage}` : ''}
          </p>
          <div className="can-badges">
            <button type="button" className="can-btn can-btn--primary" onClick={handleRetryLoad}>
              {copy.retryBtn}
            </button>
            <button type="button" className="can-btn" onClick={() => setActiveTab('query')}>
              {copy.openPortalBtn}
            </button>
          </div>
        </section>
      )}

      {uiState === 'unavailable' && (
        <section className="can-callout can-callout--disclaimer" role="alert">
          <h2>{copy.unavailableTitle}</h2>
          <p>{copy.unavailableBody}</p>
          <div className="can-badges">
            <button type="button" className="can-btn can-btn--primary" onClick={handleRetryLoad}>
              {copy.retryBtn}
            </button>
            <SafeExternalLink url="https://www.aai.aero" className="can-btn">
              AAI Official Portal
            </SafeExternalLink>
            <SafeExternalLink url="https://www.dgca.gov.in" className="can-btn">
              DGCA Official Portal
            </SafeExternalLink>
          </div>
        </section>
      )}

      {/* Keyboard-Accessible Tab Navigation */}
      <nav aria-label="Aviation noise workspace sections">
        <div role="tablist" className="can-tablist">
          {TAB_IDS.map((tabId) => (
            <button
              key={tabId}
              id={`can-tab-${tabId}`}
              ref={(el) => {
                tabRefs.current[tabId] = el;
              }}
              type="button"
              role="tab"
              aria-selected={activeTab === tabId}
              aria-controls={`can-panel-${tabId}`}
              tabIndex={activeTab === tabId ? 0 : -1}
              className="can-tab"
              onClick={() => setActiveTab(tabId)}
              onKeyDown={(e) => handleTabKeyDown(e, tabId)}
            >
              {copy.tabs[tabId]}
            </button>
          ))}
        </div>
      </nav>

      {/* TAB 1: Reports & Stations */}
      <div
        id="can-panel-reports"
        role="tabpanel"
        aria-labelledby="can-tab-reports"
        hidden={activeTab !== 'reports'}
      >
        {uiState === 'ready' && filteredReports.length === 0 && (
          <section className="can-card" role="status">
            <h2>{copy.emptyTitle}</h2>
            <p>{copy.emptyBody}</p>
            <button type="button" className="can-btn can-btn--primary" onClick={resetAllFilters}>
              {copy.resetFilters}
            </button>
          </section>
        )}

        {uiState === 'ready' && filteredReports.length > 0 && (
          <div className="can-report-layout">
            <section className="can-card" aria-label="Indexed monitoring reports">
              <h2>Indexed airport monitoring reports</h2>
              <ul className="can-report-list">
                {filteredReports.map((report) => {
                  const freshness = evaluateFreshness(report, referenceDate);
                  return (
                    <li key={report.id}>
                      <button
                        type="button"
                        className="can-report-item"
                        aria-pressed={activeReport?.id === report.id}
                        onClick={() => {
                          setSelectedReportId(report.id);
                          setAnnouncement(`Selected report ${report.id}`);
                        }}
                      >
                        <strong>
                          {report.airportCode} · {report.id}
                        </strong>
                        <span className="can-muted">{report.periodLabel}</span>
                        <span className="can-muted">{report.publishingAuthority}</span>
                        <span className="can-badges">
                          <span className="can-badge can-badge--demo">Demo</span>
                          {report.revisionStatus === 'superseded' && (
                            <span className="can-badge can-badge--danger">Superseded</span>
                          )}
                          {report.revisionStatus === 'revised' && (
                            <span className="can-badge can-badge--ok">Revised</span>
                          )}
                          {report.completeness === 'partial' && (
                            <span className="can-badge can-badge--warn">Incomplete</span>
                          )}
                          {report.completeness === 'unavailable' && (
                            <span className="can-badge can-badge--danger">Unavailable</span>
                          )}
                          {freshness.isStale && report.completeness !== 'unavailable' && (
                            <span className="can-badge can-badge--danger">Stale verification</span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {activeReport && (
              <>
                {/* Provenance & Validation Header */}
                <section className="can-card" aria-labelledby="can-active-report-heading">
                  <h2 id="can-active-report-heading">
                    {activeReport.airportName} ({activeReport.airportCode}) — {activeReport.periodLabel}
                  </h2>

                  {activeReport.completeness === 'unavailable' && (
                    <div className="can-callout can-callout--disclaimer" role="alert">
                      <strong>{copy.unavailableTitle}</strong>
                      <p>{copy.unavailableBody}</p>
                      <p className="can-muted">{activeReport.completenessNote}</p>
                      <div className="can-badges">
                        <SafeExternalLink url={activeReport.officialSourceUrl} className="can-btn">
                          Check official portal ({activeReport.officialSourceUrl})
                        </SafeExternalLink>
                      </div>
                    </div>
                  )}

                  {activeValidation?.freshness?.isStale && activeReport.completeness !== 'unavailable' && (
                    <div className="can-callout can-callout--stale" role="alert">
                      <strong>{copy.staleBannerTitle}</strong>
                      <p>{activeValidation.freshness.warnings.join(' ')}</p>
                    </div>
                  )}

                  {activeReport.revisionStatus === 'superseded' && (
                    <div className="can-callout can-callout--disclaimer" role="alert">
                      <strong>Superseded dataset:</strong>
                      <p>
                        {activeReport.revisionNote}{' '}
                        {activeReport.supersededById && (
                          <button
                            type="button"
                            className="can-btn"
                            onClick={() => {
                              setSelectedReportId(activeReport.supersededById);
                              setAnnouncement(`Switched to revised report ${activeReport.supersededById}`);
                            }}
                          >
                            View revised report ({activeReport.supersededById})
                          </button>
                        )}
                      </p>
                    </div>
                  )}

                  {activeReport.revisionStatus === 'revised' && activeReport.supersedesId && (
                    <div className="can-callout can-callout--ok" role="note">
                      <strong>Revised dataset:</strong>
                      <p>
                        {activeReport.revisionNote}{' '}
                        <button
                          type="button"
                          className="can-btn"
                          onClick={() => {
                            setSelectedReportId(activeReport.supersedesId);
                            setAnnouncement(`Switched to prior version ${activeReport.supersedesId}`);
                          }}
                        >
                          Inspect superseded version ({activeReport.supersedesId})
                        </button>
                      </p>
                    </div>
                  )}

                  <dl className="can-meta-grid">
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>{activeReport.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>Publishing authority</dt>
                      <dd>{activeReport.publishingAuthority}</dd>
                    </div>
                    <div>
                      <dt>Official source URL</dt>
                      <dd>
                        <SafeExternalLink url={activeReport.officialSourceUrl}>
                          {activeReport.officialSourceUrl}
                        </SafeExternalLink>
                      </dd>
                    </div>
                    <div>
                      <dt>Source report page</dt>
                      <dd>{activeReport.sourcePageRef}</dd>
                    </div>
                    <div>
                      <dt>Publication date</dt>
                      <dd>{activeReport.publicationDate || 'Not published'}</dd>
                    </div>
                    <div>
                      <dt>Effective date</dt>
                      <dd>{activeReport.effectiveDate || 'Not published'}</dd>
                    </div>
                    <div>
                      <dt>Last-verified date</dt>
                      <dd>
                        {activeReport.lastVerifiedDate || 'Unverified'} ({activeValidation?.freshness?.status})
                      </dd>
                    </div>
                    <div>
                      <dt>G.S.R. 568(E) Statutory Context</dt>
                      <dd>
                        {frameworkInfo.label}
                        {frameworkInfo.dayLimitDbA !== null &&
                          ` — Day: ${frameworkInfo.dayLimitDbA} dB(A), Night: ${frameworkInfo.nightLimitDbA} dB(A)`}
                      </dd>
                    </div>
                  </dl>
                  <p className="can-muted">{activeReport.completenessNote}</p>
                </section>

                {/* 1. Measured Data */}
                <section className="can-card" aria-labelledby="can-measured-heading">
                  <span className="can-badge can-badge--measured">Measured NMT Data</span>
                  <h2 id="can-measured-heading">{copy.sectionMeasured}</h2>
                  <p className="can-muted">
                    Locations shown only as published in official-format reports. Check station uptime and relocation notes before comparing.
                  </p>

                  {activeReport.measuredStations.length === 0 ? (
                    <p className="can-muted">No measured station readings published for this entry.</p>
                  ) : (
                    <>
                      <StationBarChart report={activeReport} />
                      <div className="can-table-wrap">
                        <table className="can-table">
                          <caption>
                            Measured NMT readings for {activeReport.id} (Unit: {activeReport.metricsUnit})
                          </caption>
                          <thead>
                            <tr>
                              <th scope="col">Station ID</th>
                              <th scope="col">Published location</th>
                              <th scope="col">Status / uptime</th>
                              <th scope="col">LAeq Day</th>
                              <th scope="col">LAeq Night</th>
                              <th scope="col">Lmax Observed</th>
                              <th scope="col">Source page &amp; caveat</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeReport.measuredStations.map((st) => (
                              <tr key={st.stationId}>
                                <th scope="row">{st.stationId}</th>
                                <td>
                                  {st.publishedLocation}
                                  {st.previousLocation && (
                                    <div className="can-muted">
                                      Prior site: {st.previousLocation} (changed {st.changedDate})
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <span
                                    className={`can-badge ${
                                      st.status === 'relocated' || st.status === 'maintenance'
                                        ? 'can-badge--warn'
                                        : 'can-badge--ok'
                                    }`}
                                  >
                                    {st.status}
                                  </span>{' '}
                                  {st.uptimePct}%
                                </td>
                                <td>{st.laeqDay !== null ? `${st.laeqDay} dB(A)` : 'Missing'}</td>
                                <td>{st.laeqNight !== null ? `${st.laeqNight} dB(A)` : 'Missing'}</td>
                                <td>{st.lmaxObserved !== null ? `${st.lmaxObserved} dB(A)` : 'Not published'}</td>
                                <td>
                                  <SafeExternalLink url={activeReport.officialSourceUrl}>
                                    {st.sourcePageRef}
                                  </SafeExternalLink>
                                  <div className="can-muted">{st.caveat}</div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </section>

                {/* 2. Modeled Contours */}
                <section className="can-card" aria-labelledby="can-modeled-heading">
                  <span className="can-badge can-badge--modeled">Modeled Contours</span>
                  <h2 id="can-modeled-heading">{copy.sectionModeled}</h2>
                  {activeReport.modeledContours.length === 0 ? (
                    <p className="can-muted">No modeled contour bands indexed for this report.</p>
                  ) : (
                    <div className="can-table-wrap">
                      <table className="can-table">
                        <caption>Modeled noise contour bands (distinct from measured NMT data)</caption>
                        <thead>
                          <tr>
                            <th scope="col">Contour ID</th>
                            <th scope="col">Metric</th>
                            <th scope="col">Band</th>
                            <th scope="col">Projected area</th>
                            <th scope="col">Model caveat &amp; source page</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeReport.modeledContours.map((ctr) => (
                            <tr key={ctr.contourId}>
                              <th scope="row">{ctr.contourId}</th>
                              <td>{ctr.metric}</td>
                              <td>{ctr.bandLabel}</td>
                              <td>{ctr.areaSqKm} sq km</td>
                              <td>
                                <SafeExternalLink url={activeReport.officialSourceUrl}>
                                  {ctr.sourcePageRef}
                                </SafeExternalLink>
                                <div className="can-muted">{ctr.modelNote}</div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* 3. Community-Submitted Concerns */}
                <section className="can-card" aria-labelledby="can-community-heading">
                  <span className="can-badge can-badge--community">Community Concerns (Anonymized)</span>
                  <h2 id="can-community-heading">{copy.sectionCommunity}</h2>
                  {activeReport.communityConcerns.length === 0 ? (
                    <p className="can-muted">
                      No anonymized community concern summaries are indexed for this report period. Absence of logged entries does not mean absence of community impact.
                    </p>
                  ) : (
                    <div className="can-table-wrap">
                      <table className="can-table">
                        <caption>Anonymized community-submitted concerns (unverified summaries)</caption>
                        <thead>
                          <tr>
                            <th scope="col">Ref ID</th>
                            <th scope="col">Area (redacted)</th>
                            <th scope="col">Time window</th>
                            <th scope="col">Count</th>
                            <th scope="col">Status &amp; source page</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeReport.communityConcerns.map((c) => (
                            <tr key={c.concernId}>
                              <th scope="row">{c.concernId}</th>
                              <td>{c.areaLabel}</td>
                              <td>{c.timeWindow}</td>
                              <td>{c.submittedCount}</td>
                              <td>
                                <SafeExternalLink url={activeReport.officialSourceUrl}>
                                  {c.sourcePageRef}
                                </SafeExternalLink>
                                <div className="can-muted">
                                  {c.statusLabel} · {c.privacyNote}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </>
            )}
          </div>
        )}
      </div>

      {/* TAB 2: Compare Periods */}
      <div
        id="can-panel-compare"
        role="tabpanel"
        aria-labelledby="can-tab-compare"
        hidden={activeTab !== 'compare'}
      >
        <section className="can-card" aria-labelledby="can-compare-heading">
          <h2 id="can-compare-heading">{copy.compareHeading}</h2>
          <p className="can-muted">
            Select two reports and one consistent acoustic metric. Station relocations, incomplete windows, and superseded datasets are flagged automatically.
          </p>
          <div className="can-filter-grid">
            <div className="can-field">
              <label htmlFor="can-compare-baseline">Baseline report</label>
              <select
                id="can-compare-baseline"
                value={baselineId}
                onChange={(e) => setBaselineId(e.target.value)}
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.periodLabel} ({r.revisionStatus})
                  </option>
                ))}
              </select>
            </div>
            <div className="can-field">
              <label htmlFor="can-compare-target">Comparison report</label>
              <select
                id="can-compare-target"
                value={comparisonId}
                onChange={(e) => setComparisonId(e.target.value)}
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id} — {r.periodLabel} ({r.revisionStatus})
                  </option>
                ))}
              </select>
            </div>
            <div className="can-field">
              <label htmlFor="can-compare-metric">Metric (consistent unit required)</label>
              <select
                id="can-compare-metric"
                value={compareMetric}
                onChange={(e) => setCompareMetric(e.target.value)}
              >
                <option value="laeqDay">LAeq Day (06:00–22:00) [dB(A)]</option>
                <option value="laeqNight">LAeq Night (22:00–06:00) [dB(A)]</option>
                <option value="lmaxObserved">Observed Lmax (single peak) [dB(A)]</option>
              </select>
            </div>
          </div>

          {!comparisonResult.ok && (
            <div className="can-callout can-callout--stale" role="alert">
              <p>{comparisonResult.error}</p>
            </div>
          )}

          {comparisonResult.ok && (
            <>
              {comparisonResult.warnings.length > 0 && (
                <div className="can-callout can-callout--disclaimer" role="alert">
                  <strong>Comparison caveats:</strong>
                  <ul>
                    {comparisonResult.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="can-muted">
                <strong>Chart / table text alternative:</strong> {comparisonResult.textAlternative}
              </p>

              <div className="can-table-wrap">
                <table className="can-table">
                  <caption>
                    {comparisonResult.metric.label} comparison: {comparisonResult.baselineId} vs {comparisonResult.comparisonId}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Station ID</th>
                      <th scope="col">Baseline ({comparisonResult.baselineId})</th>
                      <th scope="col">Comparison ({comparisonResult.comparisonId})</th>
                      <th scope="col">Delta ({comparisonResult.metric.unit})</th>
                      <th scope="col">Station continuity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonResult.rows.map((row) => (
                      <tr key={row.stationId}>
                        <th scope="row">{row.stationId}</th>
                        <td>
                          {row.baselineValue !== null ? `${row.baselineValue} ${row.unit}` : 'Missing'}
                          <div className="can-muted">{row.baselinePageRef}</div>
                        </td>
                        <td>
                          {row.comparisonValue !== null ? `${row.comparisonValue} ${row.unit}` : 'Missing'}
                          <div className="can-muted">{row.comparisonPageRef}</div>
                        </td>
                        <td>
                          {row.delta !== null
                            ? `${row.delta > 0 ? '+' : ''}${row.delta} ${row.unit}`
                            : 'N/A'}
                        </td>
                        <td>
                          {row.locationChanged || row.stationStatusChanged ? (
                            <span className="can-badge can-badge--warn">Station changed</span>
                          ) : (
                            <span className="can-badge can-badge--ok">Consistent site</span>
                          )}
                          <div className="can-muted">
                            {row.baselineLocation} → {row.comparisonLocation}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      {/* TAB 3: Metrics Glossary & Notice Changes */}
      <div
        id="can-panel-glossary"
        role="tabpanel"
        aria-labelledby="can-tab-glossary"
        hidden={activeTab !== 'glossary'}
      >
        <section className="can-card" aria-labelledby="can-glossary-heading">
          <h2 id="can-glossary-heading">{copy.glossaryHeading}</h2>
          <p className="can-muted">
            Active glossary language: <strong>{NOISE_LANGUAGES.find((l) => l.code === language)?.native}</strong>. Change language in the page header.
          </p>
          <dl className="can-glossary-grid">
            {NOISE_METRIC_GLOSSARY.map((term) => {
              const localized = term.labels[language] || term.labels.en;
              return (
                <div key={term.id} className="can-glossary-card">
                  <dt>
                    {term.symbol} — {localized.name}
                  </dt>
                  <dd>
                    <p className="can-muted">
                      <strong>Unit:</strong> {term.unit} · <strong>Window:</strong> {term.timeWindow}
                    </p>
                    <p>{localized.explanation}</p>
                    <p className="can-muted">
                      <strong>Caveat:</strong> {localized.caveat}
                    </p>
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>

        <section className="can-card" aria-labelledby="can-notices-heading">
          <h2 id="can-notices-heading">{copy.noticesHeading}</h2>
          <div className="can-table-wrap">
            <table className="can-table">
              <caption>Operating and monitoring notice changelog (filtered by selected airport)</caption>
              <thead>
                <tr>
                  <th scope="col">Notice ID</th>
                  <th scope="col">Airport &amp; type</th>
                  <th scope="col">Summary &amp; impact</th>
                  <th scope="col">Dates (Pub / Eff / Verified)</th>
                  <th scope="col">Official source</th>
                </tr>
              </thead>
              <tbody>
                {visibleNotices.map((ntc) => {
                  const freshness = evaluateFreshness(ntc, referenceDate);
                  return (
                    <tr key={ntc.id}>
                      <th scope="row">{ntc.id}</th>
                      <td>
                        {ntc.airportCode}
                        <div className="can-muted">{ntc.changeType.replace(/_/g, ' ')}</div>
                        <span className={`can-badge ${ntc.status === 'amended' ? 'can-badge--warn' : 'can-badge--ok'}`}>
                          {ntc.status}
                        </span>
                      </td>
                      <td>
                        <strong>{ntc.title}</strong>
                        <div className="can-muted">{ntc.impactSummary}</div>
                      </td>
                      <td>
                        Pub: {ntc.publicationDate}
                        <br />
                        Eff: {ntc.effectiveDate}
                        <br />
                        Ver: {ntc.lastVerifiedDate}{' '}
                        {freshness.isStale && <span className="can-badge can-badge--danger">Stale</span>}
                      </td>
                      <td>
                        <SafeExternalLink url={ntc.officialSourceUrl}>
                          {ntc.sourcePageRef}
                        </SafeExternalLink>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="can-card" aria-labelledby="can-reg-sources-heading">
          <h2 id="can-reg-sources-heading">Authoritative regulatory references</h2>
          <div className="can-table-wrap">
            <table className="can-table">
              <caption>Official national regulatory frameworks and portals</caption>
              <thead>
                <tr>
                  <th scope="col">Reference</th>
                  <th scope="col">Authority &amp; jurisdiction</th>
                  <th scope="col">Dates (Pub / Eff / Verified)</th>
                  <th scope="col">Scope &amp; source link</th>
                </tr>
              </thead>
              <tbody>
                {OFFICIAL_REGULATORY_SOURCES.map((src) => (
                  <tr key={src.id}>
                    <th scope="row">{src.title}</th>
                    <td>
                      {src.authority}
                      <div className="can-muted">{src.jurisdiction}</div>
                    </td>
                    <td>
                      Pub: {src.publicationDate}
                      <br />
                      Eff: {src.effectiveDate}
                      <br />
                      Ver: {src.lastVerifiedDate}
                    </td>
                    <td>
                      {src.summary}{' '}
                      <SafeExternalLink url={src.officialSourceUrl}>
                        {src.sourcePageRef}
                      </SafeExternalLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* TAB 4: Query Checklist & Escalation Channels */}
      <div
        id="can-panel-query"
        role="tabpanel"
        aria-labelledby="can-tab-query"
        hidden={activeTab !== 'query'}
      >
        <section className="can-card" aria-labelledby="can-checklist-heading">
          <h2 id="can-checklist-heading">{copy.checklistHeading}</h2>
          <p className="can-muted">
            Checklist progress: <strong>{checkedLabels.length}/{QUERY_CHECKLIST_ITEMS.length} ({checklistPct}%)</strong>. Personal data stays in this browser only and is automatically redacted from the public-safe preview below.
          </p>
          <div
            className="can-progress"
            role="progressbar"
            aria-label="Query checklist completion"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={checklistPct}
          >
            <span style={{ width: `${checklistPct}%` }} />
          </div>

          <ul className="can-checklist">
            {QUERY_CHECKLIST_ITEMS.map((item) => (
              <li key={item.id}>
                <label>
                  <input
                    type="checkbox"
                    checked={Boolean(checkedIds[item.id])}
                    onChange={(e) =>
                      setCheckedIds((curr) => ({ ...curr, [item.id]: e.target.checked }))
                    }
                  />
                  <span>
                    <strong>[{item.category}]</strong> {item.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>

          <h3>Draft query details (private local storage only)</h3>
          <div className="can-filter-grid">
            <div className="can-field">
              <label htmlFor="can-obs-date">Observation date</label>
              <input
                id="can-obs-date"
                type="date"
                value={obsDate}
                onChange={(e) => setObsDate(e.target.value)}
              />
            </div>
            <div className="can-field">
              <label htmlFor="can-obs-time">Time window (IST)</label>
              <input
                id="can-obs-time"
                type="text"
                placeholder="e.g. 22:30–23:15 IST (Night)"
                value={timeWindow}
                onChange={(e) => setTimeWindow(e.target.value)}
              />
            </div>
            <div className="can-field">
              <label htmlFor="can-obs-area">Approximate locality (no house no.)</label>
              <input
                id="can-obs-area"
                type="text"
                placeholder="e.g. Near Sector / NMT-DEMO-2 area"
                value={approxArea}
                onChange={(e) => setApproxArea(e.target.value)}
              />
            </div>
          </div>

          <div className="can-field" style={{ marginTop: '0.7rem' }}>
            <label htmlFor="can-query-notes">Factual notes / clarification request</label>
            <textarea
              id="can-query-notes"
              rows="3"
              placeholder="Avoid names, emails, phone numbers, or ID numbers."
              value={queryNotes}
              onChange={(e) => setQueryNotes(e.target.value)}
            />
          </div>

          {queryPacket.hasRedactions && (
            <div className="can-callout can-callout--stale" role="alert">
              <strong>Privacy redaction applied:</strong>
              <p>
                Potential personal/confidential details were automatically redacted in the preview below:{' '}
                {queryPacket.findings.map((f) => `${f.label} (${f.count})`).join(', ')}.
              </p>
            </div>
          )}

          <h3>Redacted query summary preview</h3>
          <pre className="can-summary-pre">{queryPacket.text}</pre>

          <div className="can-badges">
            <button type="button" className="can-btn can-btn--primary" onClick={handleCopySummary}>
              Copy redacted summary
            </button>
            <button
              type="button"
              className="can-btn"
              onClick={() => triggerDownload('aviation-noise-query-draft.txt', queryPacket.text, 'text/plain;charset=utf-8')}
            >
              Download TXT
            </button>
            <button
              type="button"
              className="can-btn"
              onClick={() =>
                triggerDownload(
                  'aviation-noise-query-draft.json',
                  JSON.stringify({
                    disclaimer: NON_COMPLIANCE_DISCLAIMER,
                    airportCode: activeReport?.airportCode || null,
                    reportId: activeReport?.id || null,
                    observationDate: obsDate,
                    timeWindow,
                    redactedSummary: queryPacket.text,
                  }, null, 2),
                  'application/json;charset=utf-8',
                )
              }
            >
              Download JSON
            </button>
            <button type="button" className="can-btn" onClick={handleResetDraft}>
              Clear local draft
            </button>
          </div>
          {draftNotice && (
            <p className="can-muted" role="status" aria-live="polite">
              {draftNotice}
            </p>
          )}
        </section>

        <section className="can-card" aria-labelledby="can-channels-heading">
          <h2 id="can-channels-heading">{copy.channelsHeading}</h2>
          <p className="can-muted">
            Follow the official channel sequence below. Civic Help Setu does not invent phone numbers, personal emails, or promised response deadlines.
          </p>
          <ol className="can-ladder">
            {OFFICIAL_ESCALATION_CHANNELS.map((ch) => (
              <li key={ch.step}>
                <strong>
                  Step {ch.step}: {ch.level}
                </strong>
                <p>{ch.scope}</p>
                <p className="can-muted">
                  {ch.note} · Jurisdiction: {ch.jurisdiction} · Last verified: {ch.lastVerifiedDate} ·{' '}
                  <SafeExternalLink url={ch.officialSourceUrl}>
                    {ch.officialSourceUrl}
                  </SafeExternalLink>
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
