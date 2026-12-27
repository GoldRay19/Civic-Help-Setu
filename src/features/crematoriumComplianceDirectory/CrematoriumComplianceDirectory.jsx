/**
 * @file CrematoriumComplianceDirectory.jsx
 * @description Public directory of published environmental compliance notices and facility
 * operating information for cremation and cemetery services (#6222), distinct from general
 * facility discovery.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CENTRAL_OFFICIAL_REFERENCES,
  GRIEVANCE_PROCESS_STEPS,
  ILLUSTRATIVE_FACILITY_RECORDS,
} from './catalog.js';
import {
  assessNoticeLinkHealth,
  buildExportBundle,
  buildRevisionTimeline,
  createMissingDocReport,
  evaluateFacilityComplianceSummary,
  filterFacilities,
  formatDirectoryAsCsv,
  formatDirectoryAsMarkdown,
  getPublishedInspectionInfo,
  groupFacilitiesByAuthority,
  routeComplianceEnquiry,
  validateMissingDocReport,
} from './complianceEngine.js';
import {
  SUPPORTED_LANGUAGES,
  TECHNICAL_GLOSSARY,
  getGlossarySummary,
  getUiCopy,
} from './i18n.js';
import {
  DEFAULT_REFERENCE_DATE,
  FACILITY_TYPES,
  MISSING_DOC_TYPES,
  NOTICE_CATEGORIES,
  isSafeHttpsUrl,
} from './schemas.js';
import { clearDraftReports, loadDraftReports, saveDraftReports } from './storage.js';
import './directory.css';

const TAB_IDS = ['directory', 'timeline', 'enquiry', 'report', 'glossary'];

const CATEGORY_LABELS = Object.freeze({
  environmental_permission: 'Environmental permission',
  emissions_controls: 'Emissions controls',
  wastewater: 'Wastewater / effluent',
  waste_handling: 'Waste & ash handling',
  maintenance: 'Maintenance notice',
  compliance_submission: 'Compliance submission',
});

const FACILITY_TYPE_LABELS = Object.freeze({
  crematorium: 'Crematorium',
  cemetery: 'Cemetery / burial ground',
  hybrid: 'Hybrid crematorium & cemetery',
});

const MISSING_DOC_LABELS = Object.freeze({
  environmental_permission: 'Environmental permission / consent copy',
  emissions_monitoring_notice: 'Emissions controls / monitoring notice',
  wastewater_discharge_notice: 'Wastewater / effluent notice',
  waste_handling_notice: 'Waste & ash handling notice',
  maintenance_schedule_notice: 'Maintenance notice',
  inspection_publication: 'Authorized inspection date publication',
  amended_condition_copy: 'Amended or superseded condition order',
});

const ROUTING_TOPICS = Object.freeze([
  { id: 'emissions_controls', label: 'Emissions / smoke / stack monitoring notice' },
  { id: 'wastewater', label: 'Wastewater / scrubber wash-water / leachate' },
  { id: 'waste_handling', label: 'Ash / floral / solid waste handling' },
  { id: 'environmental_permission', label: 'Environmental permission or amendment' },
  { id: 'maintenance', label: 'Routine maintenance or signage' },
  { id: 'broken_link', label: 'Broken official document link' },
  { id: 'expired_link', label: 'Expired document link' },
  { id: 'missing_document', label: 'Missing public compliance document' },
]);

function downloadTextFile(filename, content, mimeType) {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return false;
  }
  const blob = new Blob([content], { type: mimeType });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
  return true;
}

function getLinkBadgeInfo(health) {
  if (health.effectiveLinkState === 'broken') {
    return { className: 'cced-badge cced-badge--error', label: 'Link flag: Broken / invalid' };
  }
  if (health.effectiveLinkState === 'expired') {
    return { className: 'cced-badge cced-badge--warn', label: 'Link flag: Expired' };
  }
  if (health.effectiveLinkState === 'unavailable') {
    return { className: 'cced-badge cced-badge--warn', label: 'Source: Unavailable' };
  }
  if (health.domainKind === 'illustrative_placeholder') {
    return { className: 'cced-badge cced-badge--info', label: 'Link: Illustrative placeholder' };
  }
  return { className: 'cced-badge cced-badge--ok', label: 'Link: Active HTTPS' };
}

export default function CrematoriumComplianceDirectory({
  initialFacilities = ILLUSTRATIVE_FACILITY_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
  loading = false,
  error = null,
  onRetry = null,
}) {
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('directory');
  const [query, setQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('all');
  const [localAuthorityId, setLocalAuthorityId] = useState('all');
  const [operatingBody, setOperatingBody] = useState('all');
  const [facilityType, setFacilityType] = useState('all');
  const [noticeCategory, setNoticeCategory] = useState('all');
  const [statusFlag, setStatusFlag] = useState('all');

  const [enquiryTopic, setEnquiryTopic] = useState('emissions_controls');
  const [enquiryFacilityId, setEnquiryFacilityId] = useState(
    initialFacilities[0]?.id || ''
  );

  const [drafts, setDrafts] = useState(() => loadDraftReports());
  const [reportForm, setReportForm] = useState({
    facilityId: initialFacilities[0]?.id || '',
    missingDocType: 'environmental_permission',
    dateChecked: referenceDate,
    checkedUrl: '',
    notes: '',
  });
  const [reportErrors, setReportErrors] = useState([]);
  const [statusMessage, setStatusMessage] = useState('');

  const tabRefs = useRef({});
  const copy = useMemo(() => getUiCopy(lang), [lang]);

  useEffect(() => {
    saveDraftReports(drafts);
  }, [drafts]);

  const jurisdictions = useMemo(
    () => [...new Set(initialFacilities.map((f) => f.jurisdiction))].sort(),
    [initialFacilities]
  );

  const authorities = useMemo(() => {
    const map = new Map();
    initialFacilities.forEach((f) => {
      if (f.localAuthorityId) map.set(f.localAuthorityId, f.localAuthorityName);
    });
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [initialFacilities]);

  const operatingBodies = useMemo(
    () => [...new Set(initialFacilities.map((f) => f.operatingBodyName))].sort(),
    [initialFacilities]
  );

  const filteredFacilities = useMemo(
    () =>
      filterFacilities(
        initialFacilities,
        {
          query,
          jurisdiction,
          localAuthorityId,
          operatingBody,
          facilityType,
          noticeCategory,
          statusFlag,
        },
        referenceDate
      ),
    [
      initialFacilities,
      query,
      jurisdiction,
      localAuthorityId,
      operatingBody,
      facilityType,
      noticeCategory,
      statusFlag,
      referenceDate,
    ]
  );

  const authorityGroups = useMemo(
    () => groupFacilitiesByAuthority(filteredFacilities),
    [filteredFacilities]
  );

  const revisionTimeline = useMemo(
    () => buildRevisionTimeline(filteredFacilities, referenceDate),
    [filteredFacilities, referenceDate]
  );

  const summaryStats = useMemo(() => {
    let broken = 0;
    let expired = 0;
    let unavailable = 0;
    let stale = 0;
    let totalNotices = 0;
    let amended = 0;

    filteredFacilities.forEach((facility) => {
      const s = evaluateFacilityComplianceSummary(facility, referenceDate);
      broken += s.brokenCount;
      expired += s.expiredCount;
      unavailable += s.unavailableCount;
      stale += s.staleCount;
      totalNotices += s.totalNotices;
      amended += s.amendedCount + s.supersededCount;
    });

    return {
      facilities: filteredFacilities.length,
      authorities: authorityGroups.length,
      totalNotices,
      broken,
      expired,
      unavailable,
      stale,
      amended,
    };
  }, [filteredFacilities, authorityGroups.length, referenceDate]);

  const selectedEnquiryFacility = useMemo(
    () => initialFacilities.find((f) => f.id === enquiryFacilityId) || null,
    [initialFacilities, enquiryFacilityId]
  );

  const enquiryRoute = useMemo(
    () => routeComplianceEnquiry(enquiryTopic, selectedEnquiryFacility),
    [enquiryTopic, selectedEnquiryFacility]
  );

  const liveReportCheck = useMemo(
    () => validateMissingDocReport(reportForm, referenceDate),
    [reportForm, referenceDate]
  );

  function resetFilters() {
    setQuery('');
    setJurisdiction('all');
    setLocalAuthorityId('all');
    setOperatingBody('all');
    setFacilityType('all');
    setNoticeCategory('all');
    setStatusFlag('all');
    setStatusMessage('All directory filters cleared.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TAB_IDS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TAB_IDS.length) % TAB_IDS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TAB_IDS.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const nextTab = TAB_IDS[nextIndex];
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  function handlePrintReferences() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setStatusMessage('Print dialog opened for source references.');
    }
  }

  function handleExportCsv() {
    const csv = formatDirectoryAsCsv(filteredFacilities, referenceDate);
    downloadTextFile('crematorium-compliance-references.csv', csv, 'text/csv;charset=utf-8');
    setStatusMessage('Redacted CSV source references exported.');
  }

  function handleExportJson() {
    const bundle = buildExportBundle(filteredFacilities, drafts, referenceDate);
    downloadTextFile(
      'crematorium-compliance-references.json',
      JSON.stringify(bundle, null, 2),
      'application/json'
    );
    setStatusMessage('Redacted JSON source reference bundle exported.');
  }

  function handleExportMarkdown() {
    const md = formatDirectoryAsMarkdown(filteredFacilities, referenceDate);
    downloadTextFile('crematorium-compliance-references.md', md, 'text/markdown;charset=utf-8');
    setStatusMessage('Printable Markdown source references exported.');
  }

  function handleDraftSubmit(event) {
    event.preventDefault();
    const facility =
      initialFacilities.find((f) => f.id === reportForm.facilityId) || null;
    const result = createMissingDocReport(reportForm, facility, referenceDate);

    if (!result.ok) {
      setReportErrors(result.errors);
      setStatusMessage('Please fix the validation issues in the missing-document report.');
      return;
    }

    setReportErrors([]);
    setDrafts((prev) => [result.report, ...prev]);
    setReportForm((prev) => ({
      ...prev,
      checkedUrl: '',
      notes: '',
    }));
    setStatusMessage(
      'Saved locally as an unsubmitted draft. Nothing was sent to any government authority.'
    );
  }

  function handleClearDrafts() {
    setDrafts([]);
    clearDraftReports();
    setStatusMessage('Local draft reports cleared from this browser.');
  }

  function prepareReportForNotice(facilityId, missingDocType, checkedUrl) {
    setReportForm({
      facilityId,
      missingDocType,
      dateChecked: referenceDate,
      checkedUrl: checkedUrl || '',
      notes: '',
    });
    setReportErrors([]);
    setActiveTab('report');
    setStatusMessage('Pre-filled missing-document report draft from selected notice.');
  }

  return (
    <div className="cced-page">
      <a className="cced-skip-link" href="#cced-main-content">
        Skip to main content
      </a>

      <div className="cced-print-only">
        <strong>Crematorium &amp; Cemetery Environmental Compliance Source References</strong> — Reference date: {referenceDate}. Illustrative entries are marked and must not be cited as live government rulings. No personal details of deceased persons or families are included.
      </div>

      <div className="cced-topbar">
        <nav className="cced-nav-links" aria-label="Related directories">
          <Link to="/learn">All Learning Tools</Link>
          <Link to="/crematorium-directory">General Facility Discovery</Link>
          <Link to="/crematorium-environmental-compliance">Central Environmental Hub</Link>
        </nav>

        <div className="cced-lang-control">
          <label htmlFor="cced-lang-select">Language:</label>
          <select
            id="cced-lang-select"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {SUPPORTED_LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.nativeLabel} ({item.label})
              </option>
            ))}
          </select>
        </div>
      </div>

      <header className="cced-panel cced-hero">
        <p className="cced-kicker">Environmental Compliance Notice Directory · Issue #6222</p>
        <h1 lang={lang}>{copy.pageTitle}</h1>
        <p className="cced-lead" lang={lang}>
          {copy.lead}
        </p>

        <div className="cced-callouts">
          <div className="cced-callout cced-callout--official">
            <strong>Official references vs illustrative facility fixtures</strong>
            <p>
              Central CPCB and MoEFCC links below are verified official references. Facility-level entries in this directory are labelled <strong>Illustrative demo</strong> until replaced with verified, dated authority publications.
            </p>
          </div>
          <div className="cced-callout cced-callout--privacy">
            <strong>No personal or bereavement data collected</strong>
            <p>
              Do not enter names, contact details, death certificate IDs, causes of death, or token numbers of deceased persons or families. Local drafts remain in your browser only.
            </p>
          </div>
        </div>
      </header>

      <div role="status" aria-live="polite" className="cced-panel" style={{ padding: '0.55rem 0.9rem', fontSize: '0.88rem' }}>
        {statusMessage || `Review reference date: ${referenceDate}. ${copy.translationNote}`}
      </div>

      <main id="cced-main-content" tabIndex={-1}>
        {loading ? (
          <section className="cced-panel" aria-busy="true" role="status">
            <h2>Loading compliance notices…</h2>
            <p>Fetching environmental compliance notice records. Please wait.</p>
          </section>
        ) : null}

        {!loading && error ? (
          <section className="cced-panel cced-callout cced-callout--error" role="alert">
            <h2>Unable to retrieve compliance notice records</h2>
            <p>{String(error)}</p>
            <p>
              Recovery guidance: Retry retrieval, or use the verified central official reference links below to check directly with CPCB or your State Pollution Control Board.
            </p>
            {onRetry ? (
              <div className="cced-actions-row">
                <button type="button" className="cced-btn cced-btn--primary" onClick={onRetry}>
                  Retry loading records
                </button>
              </div>
            ) : null}
          </section>
        ) : null}

        {!loading && !error ? (
          <>
            <div role="tablist" aria-label="Compliance directory sections" className="cced-tablist">
              {TAB_IDS.map((tabId, index) => (
                <button
                  key={tabId}
                  ref={(el) => {
                    tabRefs.current[tabId] = el;
                  }}
                  id={`cced-tab-${tabId}`}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tabId}
                  aria-controls={`cced-panel-${tabId}`}
                  tabIndex={activeTab === tabId ? 0 : -1}
                  className="cced-tab"
                  onClick={() => setActiveTab(tabId)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                >
                  {copy.tabs[tabId]}
                </button>
              ))}
            </div>

            {activeTab === 'directory' ? (
              <section
                id="cced-panel-directory"
                role="tabpanel"
                aria-labelledby="cced-tab-directory"
              >
                <div className="cced-panel">
                  <div className="cced-metrics" aria-label="Directory summary counts">
                    <div className="cced-metric">
                      <div className="cced-metric-value">{summaryStats.facilities}</div>
                      <div className="cced-metric-label">Matching facilities</div>
                    </div>
                    <div className="cced-metric">
                      <div className="cced-metric-value">{summaryStats.authorities}</div>
                      <div className="cced-metric-label">Local authorities</div>
                    </div>
                    <div className="cced-metric">
                      <div className="cced-metric-value">{summaryStats.totalNotices}</div>
                      <div className="cced-metric-label">Indexed notices</div>
                    </div>
                    <div className="cced-metric">
                      <div className="cced-metric-value">
                        {summaryStats.broken + summaryStats.expired + summaryStats.unavailable}
                      </div>
                      <div className="cced-metric-label">Broken / expired / unavailable links</div>
                    </div>
                    <div className="cced-metric">
                      <div className="cced-metric-value">{summaryStats.stale}</div>
                      <div className="cced-metric-label">Stale verification flags</div>
                    </div>
                  </div>

                  {summaryStats.broken + summaryStats.expired + summaryStats.unavailable + summaryStats.stale > 0 ? (
                    <div className="cced-callout cced-callout--warn" style={{ marginBottom: '0.9rem' }}>
                      <strong>Source health notice:</strong>{' '}
                      <span>
                        {summaryStats.broken} broken, {summaryStats.expired} expired,{' '}
                        {summaryStats.unavailable} unavailable source link(s), and{' '}
                        {summaryStats.stale} stale verification record(s) are visibly flagged below instead of being hidden.
                      </span>
                    </div>
                  ) : null}

                  <div className="cced-filters">
                    <div className="cced-field">
                      <label htmlFor="cced-search">Search facilities or notices</label>
                      <input
                        id="cced-search"
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="e.g. scrubber, Zone B, ash, cemetery"
                      />
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-jurisdiction">Jurisdiction / State</label>
                      <select
                        id="cced-jurisdiction"
                        value={jurisdiction}
                        onChange={(e) => setJurisdiction(e.target.value)}
                      >
                        <option value="all">All jurisdictions</option>
                        {jurisdictions.map((j) => (
                          <option key={j} value={j}>
                            {j}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-authority">Local authority</label>
                      <select
                        id="cced-authority"
                        value={localAuthorityId}
                        onChange={(e) => setLocalAuthorityId(e.target.value)}
                      >
                        <option value="all">All local authorities</option>
                        {authorities.map(([id, name]) => (
                          <option key={id} value={id}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-operator">Operating body</label>
                      <select
                        id="cced-operator"
                        value={operatingBody}
                        onChange={(e) => setOperatingBody(e.target.value)}
                      >
                        <option value="all">All operating bodies</option>
                        {operatingBodies.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-facility-type">Facility type</label>
                      <select
                        id="cced-facility-type"
                        value={facilityType}
                        onChange={(e) => setFacilityType(e.target.value)}
                      >
                        <option value="all">All facility types</option>
                        {FACILITY_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {FACILITY_TYPE_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-notice-category">Notice category</label>
                      <select
                        id="cced-notice-category"
                        value={noticeCategory}
                        onChange={(e) => setNoticeCategory(e.target.value)}
                      >
                        <option value="all">All categories</option>
                        {NOTICE_CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-status-flag">Status / link flag</label>
                      <select
                        id="cced-status-flag"
                        value={statusFlag}
                        onChange={(e) => setStatusFlag(e.target.value)}
                      >
                        <option value="all">All records</option>
                        <option value="amended">Amended or superseded</option>
                        <option value="broken_link">Broken official link</option>
                        <option value="expired_link">Expired document link</option>
                        <option value="unavailable">Unavailable source</option>
                        <option value="stale">Stale verification</option>
                        <option value="no_inspection">No published inspection date</option>
                      </select>
                    </div>
                  </div>

                  <div className="cced-actions-row">
                    <button type="button" className="cced-btn" onClick={resetFilters}>
                      Reset filters
                    </button>
                    <button
                      type="button"
                      className="cced-btn cced-btn--primary"
                      onClick={handlePrintReferences}
                    >
                      {copy.printReferences}
                    </button>
                    <button type="button" className="cced-btn" onClick={handleExportCsv}>
                      {copy.exportCsv}
                    </button>
                    <button type="button" className="cced-btn" onClick={handleExportMarkdown}>
                      {copy.exportMarkdown}
                    </button>
                    <button type="button" className="cced-btn" onClick={handleExportJson}>
                      {copy.exportJson}
                    </button>
                  </div>
                </div>

                {authorityGroups.length === 0 ? (
                  <div className="cced-panel">
                    <h2>No matching facilities or notices found</h2>
                    <p>
                      Try clearing filters or broadening your search term. If a public compliance notice is missing from your local authority’s portal, you can prepare a neutral draft in the Missing Document Report tab.
                    </p>
                    <div className="cced-actions-row">
                      <button type="button" className="cced-btn cced-btn--primary" onClick={resetFilters}>
                        Show all records
                      </button>
                      <button
                        type="button"
                        className="cced-btn"
                        onClick={() => setActiveTab('report')}
                      >
                        Prepare missing-document report
                      </button>
                    </div>
                  </div>
                ) : (
                  authorityGroups.map((group) => (
                    <section
                      key={group.localAuthorityId}
                      className="cced-authority-group"
                      aria-label={`Local authority: ${group.localAuthorityName}`}
                    >
                      <div className="cced-authority-header">
                        <h2>{group.localAuthorityName}</h2>
                        <span>
                          {group.jurisdiction} · {group.facilities.length}{' '}
                          {group.facilities.length === 1 ? 'facility' : 'facilities'} indexed
                        </span>
                      </div>

                      {group.facilities.map((facility) => {
                        const inspection = getPublishedInspectionInfo(facility);
                        const notices = facility.notices || [];
                        return (
                          <article key={facility.id} className="cced-facility-card">
                            <div className="cced-badges">
                              <span className="cced-badge cced-badge--info">
                                {FACILITY_TYPE_LABELS[facility.facilityType] || facility.facilityType}
                              </span>
                              <span
                                className={
                                  facility.layer === 'illustrative_demo'
                                    ? 'cced-badge cced-badge--warn'
                                    : 'cced-badge cced-badge--ok'
                                }
                              >
                                {facility.layer === 'illustrative_demo'
                                  ? 'Illustrative demo — not official'
                                  : 'Official reference'}
                              </span>
                            </div>

                            <h3>{facility.name}</h3>

                            <dl className="cced-meta-grid">
                              <div>
                                <dt>Local authority</dt>
                                <dd>{facility.localAuthorityName}</dd>
                              </div>
                              <div>
                                <dt>Responsible operating body</dt>
                                <dd>{facility.operatingBodyName}</dd>
                              </div>
                              <div>
                                <dt>Jurisdiction / area</dt>
                                <dd>
                                  {facility.jurisdiction}
                                  {facility.ward ? ` · ${facility.ward}` : ''}
                                </dd>
                              </div>
                              <div>
                                <dt>{copy.inspectionHeading}</dt>
                                <dd>
                                  {inspection.isPublished ? (
                                    <>
                                      <strong>{inspection.date}</strong> (published by{' '}
                                      {inspection.publishedBy})
                                    </>
                                  ) : (
                                    <span>{copy.noInspectionPublished}</span>
                                  )}
                                </dd>
                              </div>
                            </dl>

                            <div className="cced-split-grid">
                              <div className="cced-subbox cced-subbox--statutory">
                                <h4>{copy.statutoryHeading}</h4>
                                <ul className="cced-notice-list">
                                  {notices.map((notice) => {
                                    const health = assessNoticeLinkHealth(notice, referenceDate);
                                    const badge = getLinkBadgeInfo(health);
                                    const safeHref = isSafeHttpsUrl(notice.officialSourceUrl)
                                      ? notice.officialSourceUrl
                                      : null;

                                    return (
                                      <li
                                        key={notice.id}
                                        className={`cced-notice-item${
                                          health.isSuperseded ? ' cced-notice-item--superseded' : ''
                                        }`}
                                      >
                                        <strong>{notice.title}</strong>
                                        <div className="cced-badges">
                                          <span className="cced-badge cced-badge--muted">
                                            {CATEGORY_LABELS[notice.category] || notice.category}
                                          </span>
                                          <span className={badge.className}>{badge.label}</span>
                                          {health.freshness.isStale ? (
                                            <span className="cced-badge cced-badge--warn">
                                              Stale verification ({health.freshness.ageDays ?? '?'}d)
                                            </span>
                                          ) : null}
                                          {health.isSuperseded ? (
                                            <span className="cced-badge cced-badge--muted">
                                              Superseded by {notice.supersededByNoticeId}
                                            </span>
                                          ) : null}
                                          {notice.eventType === 'amended_condition' ? (
                                            <span className="cced-badge cced-badge--info">
                                              Amended condition
                                            </span>
                                          ) : null}
                                        </div>

                                        <p style={{ margin: '0.25rem 0' }}>{notice.summary}</p>
                                        <p className="cced-notice-dates">
                                          Issuing authority: {notice.issuingAuthority} · Published:{' '}
                                          {notice.publicationDate || 'Not stated'} · Effective:{' '}
                                          {notice.effectiveDate || 'Not stated'} · Expiry:{' '}
                                          {notice.expiryDate || 'None stated'} · Last verified:{' '}
                                          {notice.lastVerifiedDate}
                                        </p>

                                        {safeHref ? (
                                          <p style={{ margin: '0.25rem 0', fontSize: '0.84rem' }}>
                                            Source:{' '}
                                            <a
                                              href={safeHref}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                            >
                                              {safeHref}
                                            </a>
                                          </p>
                                        ) : (
                                          <p className="cced-recovery">
                                            Official source URL missing or unsafe.
                                          </p>
                                        )}

                                        {health.needsAttention ? (
                                          <p className="cced-recovery">
                                            <strong>Note:</strong> {health.recoveryGuidance}
                                          </p>
                                        ) : null}

                                        <div className="cced-actions-row cced-no-print" style={{ marginTop: '0.45rem' }}>
                                          <button
                                            type="button"
                                            className="cced-btn"
                                            onClick={() =>
                                              prepareReportForNotice(
                                                facility.id,
                                                notice.category === 'environmental_permission'
                                                  ? 'environmental_permission'
                                                  : 'amended_condition_copy',
                                                notice.officialSourceUrl
                                              )
                                            }
                                          >
                                            Report missing / broken doc
                                          </button>
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ul>
                              </div>

                              <div className="cced-subbox cced-subbox--routine">
                                <h4>{copy.routineHeading}</h4>
                                <p style={{ margin: '0 0 0.5rem', fontSize: '0.84rem', color: '#475569' }}>
                                  {facility.routineServiceInfo?.sourceNote}
                                </p>
                                <dl className="cced-meta-grid" style={{ margin: 0 }}>
                                  <div>
                                    <dt>Service modes</dt>
                                    <dd>{(facility.routineServiceInfo?.modes || []).join(', ') || 'Not listed'}</dd>
                                  </div>
                                  <div>
                                    <dt>Access hours</dt>
                                    <dd>{facility.routineServiceInfo?.accessHoursNote}</dd>
                                  </div>
                                  <div>
                                    <dt>Routine maintenance info</dt>
                                    <dd>{facility.routineServiceInfo?.maintenanceWindowNote}</dd>
                                  </div>
                                  <div>
                                    <dt>General discovery</dt>
                                    <dd>
                                      <Link to="/crematorium-directory">
                                        Open general facility directory
                                      </Link>
                                    </dd>
                                  </div>
                                </dl>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </section>
                  ))
                )}
              </section>
            ) : null}

            {activeTab === 'timeline' ? (
              <section
                id="cced-panel-timeline"
                role="tabpanel"
                aria-labelledby="cced-tab-timeline"
                className="cced-panel"
              >
                <h2>Revision Timeline of Amended Conditions &amp; Compliance Submissions</h2>
                <p>
                  Showing {revisionTimeline.length} chronological record(s) across the currently filtered facilities. Superseded orders remain visible for historical traceability.
                </p>

                {revisionTimeline.length === 0 ? (
                  <p>No timeline records match the current filters.</p>
                ) : (
                  <ul className="cced-notice-list">
                    {revisionTimeline.map((entry) => (
                      <li
                        key={`${entry.facilityId}-${entry.notice.id}`}
                        className={`cced-notice-item${
                          entry.health.isSuperseded ? ' cced-notice-item--superseded' : ''
                        }`}
                      >
                        <div className="cced-badges">
                          <span className="cced-badge cced-badge--info">
                            {entry.sortDate || 'Undated'}
                          </span>
                          <span className="cced-badge cced-badge--muted">
                            {entry.notice.eventType}
                          </span>
                          {entry.health.isSuperseded ? (
                            <span className="cced-badge cced-badge--warn">Superseded</span>
                          ) : null}
                          <span className={getLinkBadgeInfo(entry.health).className}>
                            {getLinkBadgeInfo(entry.health).label}
                          </span>
                        </div>

                        <strong>{entry.notice.title}</strong>
                        <p className="cced-notice-dates">
                          {entry.facilityName} · {entry.localAuthorityName} · {entry.jurisdiction}
                        </p>
                        {entry.supersedesTitle ? (
                          <p style={{ margin: '0.2rem 0', fontSize: '0.86rem' }}>
                            Supersedes: <strong>{entry.supersedesTitle}</strong>
                          </p>
                        ) : null}
                        {entry.supersededByTitle ? (
                          <p style={{ margin: '0.2rem 0', fontSize: '0.86rem' }}>
                            Superseded by: <strong>{entry.supersededByTitle}</strong>
                          </p>
                        ) : null}

                        {entry.diff ? (
                          <div className="cced-diff-grid" aria-label="Condition revision diff">
                            <div className="cced-diff-box cced-diff-box--old">
                              <strong>Previous condition</strong>
                              <p style={{ margin: '0.25rem 0 0' }}>{entry.diff.previousText}</p>
                            </div>
                            <div className="cced-diff-box cced-diff-box--new">
                              <strong>Revised condition</strong>
                              <p style={{ margin: '0.25rem 0 0' }}>{entry.diff.revisedText}</p>
                            </div>
                          </div>
                        ) : (
                          <p style={{ margin: '0.3rem 0 0', fontSize: '0.88rem' }}>
                            {entry.notice.conditionText || entry.notice.summary}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}

            {activeTab === 'enquiry' ? (
              <section
                id="cced-panel-enquiry"
                role="tabpanel"
                aria-labelledby="cced-tab-enquiry"
                className="cced-panel"
              >
                <h2>Authority Enquiry Routing &amp; Neutral Public Grievance Guide</h2>
                <p>
                  {enquiryRoute.neutralityNotice}
                </p>

                <div className="cced-filters" style={{ marginBottom: '1rem' }}>
                  <div className="cced-field">
                    <label htmlFor="cced-enquiry-topic">Enquiry topic</label>
                    <select
                      id="cced-enquiry-topic"
                      value={enquiryTopic}
                      onChange={(e) => setEnquiryTopic(e.target.value)}
                    >
                      {ROUTING_TOPICS.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="cced-field">
                    <label htmlFor="cced-enquiry-facility">Facility (optional)</label>
                    <select
                      id="cced-enquiry-facility"
                      value={enquiryFacilityId}
                      onChange={(e) => setEnquiryFacilityId(e.target.value)}
                    >
                      <option value="">General / not listed</option>
                      {initialFacilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.jurisdiction})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <h3>Recommended Enquiry Route ({enquiryRoute.jurisdiction})</h3>
                <ol className="cced-steps-list">
                  {enquiryRoute.steps.map((step) => (
                    <li key={step.role}>
                      <strong>{step.role}:</strong> {step.action}{' '}
                      {step.officialUrl ? (
                        <a href={step.officialUrl} target="_blank" rel="noopener noreferrer">
                          {step.sourceTitle}
                        </a>
                      ) : step.internalHref ? (
                        <Link to={step.internalHref}>{step.sourceTitle}</Link>
                      ) : null}
                      {step.lastVerifiedDate ? ` (verified ${step.lastVerifiedDate})` : ''}
                    </li>
                  ))}
                </ol>

                <h3 style={{ marginTop: '1.25rem' }}>
                  Public Grievance Process (Without Asserting a Violation)
                </h3>
                <ol className="cced-steps-list">
                  {GRIEVANCE_PROCESS_STEPS.map((item) => (
                    <li key={item.step}>
                      <strong>{item.title}:</strong> {item.detail}
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}

            {activeTab === 'report' ? (
              <section
                id="cced-panel-report"
                role="tabpanel"
                aria-labelledby="cced-tab-report"
                className="cced-panel"
              >
                <h2>Structured Report for Missing Public Compliance Documents</h2>
                <div className="cced-callout cced-callout--privacy" style={{ marginBottom: '0.9rem' }}>
                  <strong>Privacy &amp; neutrality reminder</strong>
                  <p>
                    This tool saves a <strong>local browser draft only</strong>. It does not submit to any government portal or modify official records. Never enter names, phone numbers, emails, IDs, or details of deceased persons or families.
                  </p>
                </div>

                {reportErrors.length > 0 ? (
                  <div className="cced-callout cced-callout--error" role="alert" style={{ marginBottom: '0.9rem' }}>
                    <strong>Please review the following:</strong>
                    <ul className="cced-error-list">
                      {reportErrors.map((msg) => (
                        <li key={msg}>{msg}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <form onSubmit={handleDraftSubmit} noValidate>
                  <div className="cced-filters">
                    <div className="cced-field">
                      <label htmlFor="cced-rep-facility">Facility</label>
                      <select
                        id="cced-rep-facility"
                        value={reportForm.facilityId}
                        onChange={(e) =>
                          setReportForm((prev) => ({ ...prev, facilityId: e.target.value }))
                        }
                      >
                        <option value="">Select facility…</option>
                        {initialFacilities.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-rep-doctype">Missing document type</label>
                      <select
                        id="cced-rep-doctype"
                        value={reportForm.missingDocType}
                        onChange={(e) =>
                          setReportForm((prev) => ({ ...prev, missingDocType: e.target.value }))
                        }
                      >
                        {MISSING_DOC_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {MISSING_DOC_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="cced-field">
                      <label htmlFor="cced-rep-date">Date checked</label>
                      <input
                        id="cced-rep-date"
                        type="date"
                        value={reportForm.dateChecked}
                        onChange={(e) =>
                          setReportForm((prev) => ({ ...prev, dateChecked: e.target.value }))
                        }
                      />
                    </div>
                  </div>

                  <div className="cced-field" style={{ marginTop: '0.75rem' }}>
                    <label htmlFor="cced-rep-url">Official page or document URL checked (optional, HTTPS only)</label>
                    <input
                      id="cced-rep-url"
                      type="url"
                      value={reportForm.checkedUrl}
                      onChange={(e) =>
                        setReportForm((prev) => ({ ...prev, checkedUrl: e.target.value }))
                      }
                      placeholder="https://..."
                    />
                  </div>

                  <div className="cced-field" style={{ marginTop: '0.75rem' }}>
                    <label htmlFor="cced-rep-notes">
                      Neutral factual notes (no personal or deceased/family details)
                    </label>
                    <textarea
                      id="cced-rep-notes"
                      rows={4}
                      maxLength={1000}
                      value={reportForm.notes}
                      onChange={(e) =>
                        setReportForm((prev) => ({ ...prev, notes: e.target.value }))
                      }
                      placeholder="Example: Opened the municipal disclosure page on the date above; the 2026 amended condition PDF returned HTTP 404."
                    />
                  </div>

                  {liveReportCheck.privacyCheck.hasIssues ? (
                    <div className="cced-callout cced-callout--error" role="alert" style={{ marginTop: '0.75rem' }}>
                      <strong>Personal or bereavement detail warning</strong>
                      <ul className="cced-error-list">
                        {liveReportCheck.privacyCheck.flags.map((flag) => (
                          <li key={flag.id}>{flag.message}</li>
                        ))}
                      </ul>
                      <p>Common phone, email, Aadhaar, PAN, and vehicle numbers will be redacted automatically when saved.</p>
                    </div>
                  ) : null}

                  {liveReportCheck.accusatoryFlags.length > 0 ? (
                    <div className="cced-callout cced-callout--warn" style={{ marginTop: '0.75rem' }}>
                      <strong>Consider more neutral phrasing</strong>
                      <ul className="cced-error-list">
                        {liveReportCheck.accusatoryFlags.map((flag) => (
                          <li key={flag.term}>
                            “{flag.term}”: {flag.suggestion}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="cced-actions-row">
                    <button type="submit" className="cced-btn cced-btn--primary">
                      Save local draft
                    </button>
                    {drafts.length > 0 ? (
                      <button type="button" className="cced-btn" onClick={handleClearDrafts}>
                        Clear local drafts ({drafts.length})
                      </button>
                    ) : null}
                  </div>
                </form>

                {drafts.length > 0 ? (
                  <div style={{ marginTop: '1rem' }}>
                    <h3>Saved Local Drafts (Unsubmitted)</h3>
                    {drafts.map((draft) => (
                      <div key={draft.id} className="cced-draft-card">
                        <div className="cced-badges">
                          <span className="cced-badge cced-badge--muted">Local draft — unsubmitted</span>
                          <span className="cced-badge cced-badge--info">{draft.dateChecked}</span>
                        </div>
                        <strong>{draft.facilityName}</strong> — {MISSING_DOC_LABELS[draft.missingDocType] || draft.missingDocType}
                        {draft.notes ? <p style={{ margin: '0.25rem 0 0' }}>{draft.notes}</p> : null}
                        <p className="cced-notice-dates">{draft.disclaimer}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ) : null}

            {activeTab === 'glossary' ? (
              <section
                id="cced-panel-glossary"
                role="tabpanel"
                aria-labelledby="cced-tab-glossary"
                className="cced-panel"
              >
                <h2>Multilingual Plain-Language Technical Glossary</h2>
                <p lang={lang}>{copy.translationNote}</p>

                <div className="cced-glossary-grid">
                  {TECHNICAL_GLOSSARY.map((entry) => (
                    <article key={entry.id} className="cced-glossary-card">
                      <span className="cced-badge cced-badge--muted">{entry.category}</span>
                      <h3>{entry.term}</h3>
                      <p lang={lang} style={{ margin: 0 }}>
                        {getGlossarySummary(entry, lang)}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}

        <section className="cced-panel" aria-labelledby="cced-central-refs-heading">
          <h2 id="cced-central-refs-heading">
            Verified Central Official Reference Sources
          </h2>
          <p style={{ margin: '0 0 0.5rem', fontSize: '0.9rem' }}>
            These central reference links are reused directly from the repository’s verified environmental source registry. None of them establishes facility-specific compliance status on its own.
          </p>
          <ul className="cced-ref-list">
            {CENTRAL_OFFICIAL_REFERENCES.map((source) => (
              <li key={source.id} className="cced-ref-item">
                <strong>{source.title}</strong> — {source.issuingAuthority}
                <p className="cced-notice-dates">
                  Jurisdiction: {source.jurisdiction} · Publication:{' '}
                  {source.publicationDate || 'Not stated'} · Effective:{' '}
                  {source.effectiveDate || 'Not stated'} · Last verified:{' '}
                  {source.lastVerifiedDate} · Binding status: {source.bindingStatus}
                </p>
                <a href={source.officialSourceUrl} target="_blank" rel="noopener noreferrer">
                  {source.officialSourceUrl}
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
