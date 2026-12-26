import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileWarning,
  Printer,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { LanguageContext } from '../../context/LanguageContext.jsx';
import { safeHttpUrl } from '../../utils/safeContent.js';
import {
  CHECKLIST_TEMPLATES,
  DATA_SCHEMA_VERSION,
  DEFAULT_REFERENCE_DATE,
  HOSTEL_RECORDS,
  PRIVACY_BOUNDARY_MATRIX,
  RULE_REVISION_TIMELINE,
  SOURCES,
  SUPPORTED_UI_LANGUAGES,
} from './data.js';
import {
  buildSourceMap,
  computeChecklistProgress,
  computeDataHealthSummary,
  detectSensitiveResidentData,
  enrichHostelRecord,
  evaluateSourceHealth,
  filterHostelRecords,
  filterTimelineEvents,
  getFilterOptions,
  getUiStrings,
  redactSensitiveResidentData,
} from './engine.js';
import './styles.css';

const TABS = [
  { id: 'directory', labelKey: 'directory' },
  { id: 'timeline', labelKey: 'timeline' },
  { id: 'inspections', labelKey: 'inspections' },
  { id: 'escalation', labelKey: 'escalation' },
  { id: 'checklist', labelKey: 'checklist' },
];

function StatusBadge({ status, label }) {
  const normalized =
    status === 'verified' || status === 'open'
      ? 'verified'
      : status === 'stale' || status === 'conflict' || status === 'stale_notice' || status === 'outdated' || status === 'broken_link_flagged'
      ? 'stale'
      : status === 'broken' || status === 'unavailable' || status === 'superseded' || status === 'broken_link'
      ? 'unavailable'
      : 'info';

  return <span className={`ghoe-badge ghoe-badge--${normalized}`}>{label}</span>;
}

function SafeExternalLink({ url, children, className = 'ghoe-link' }) {
  const href = safeHttpUrl(url);
  if (!href) {
    return <span className="ghoe-muted">Unavailable / Invalid URL</span>;
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {children}
      <span className="ghoe-sr-only"> (opens official source in new tab)</span>
      <ExternalLink size={13} aria-hidden="true" style={{ marginLeft: 4, verticalAlign: 'middle' }} />
    </a>
  );
}

export default function GovernmentHostelOccupancyExplorer({
  initialData = null,
  loadData = null,
  referenceDate = DEFAULT_REFERENCE_DATE,
  initialLanguage = null,
}) {
  const langCtx = useContext(LanguageContext);
  const [localLanguage, setLocalLanguage] = useState(
    initialLanguage || langCtx?.language || 'en'
  );
  const activeLanguage = SUPPORTED_UI_LANGUAGES.some((l) => l.code === localLanguage)
    ? localLanguage
    : 'en';
  const ui = getUiStrings(activeLanguage);

  const handleLanguageChange = (nextLang) => {
    setLocalLanguage(nextLang);
    if (langCtx && typeof langCtx.setLanguage === 'function') {
      langCtx.setLanguage(nextLang);
    }
  };

  // Async loading & error states (supports real or test-injected data loaders)
  const [loading, setLoading] = useState(Boolean(loadData) && !initialData);
  const [error, setError] = useState(null);
  const [payload, setPayload] = useState(() =>
    initialData || {
      sources: SOURCES,
      hostels: HOSTEL_RECORDS,
      timeline: RULE_REVISION_TIMELINE,
      referenceDate,
    }
  );
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!loadData) return undefined;
    let active = true;
    setLoading(true);
    setError(null);
    Promise.resolve()
      .then(() => loadData())
      .then((result) => {
        if (!active) return;
        if (!result || !Array.isArray(result.hostels) || !Array.isArray(result.sources)) {
          throw new Error('Malformed hostel disclosure payload received from source.');
        }
        setPayload({
          sources: result.sources,
          hostels: result.hostels,
          timeline: Array.isArray(result.timeline) ? result.timeline : RULE_REVISION_TIMELINE,
          referenceDate: result.referenceDate || referenceDate,
        });
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to retrieve hostel disclosure sources.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadData, reloadTick, referenceDate]);

  const effectiveRefDate = payload.referenceDate || referenceDate;
  const sourceMap = useMemo(() => buildSourceMap(payload.sources), [payload.sources]);

  const enrichedHostels = useMemo(
    () => payload.hostels.map((h) => enrichHostelRecord(h, sourceMap, effectiveRefDate)),
    [payload.hostels, sourceMap, effectiveRefDate]
  );

  const healthSummary = useMemo(
    () => computeDataHealthSummary(payload.sources, enrichedHostels, effectiveRefDate),
    [payload.sources, enrichedHostels, effectiveRefDate]
  );

  const filterOptions = useMemo(() => getFilterOptions(enrichedHostels), [enrichedHostels]);

  // Navigation & filter state
  const [activeTab, setActiveTab] = useState('directory');
  const [searchQuery, setSearchQuery] = useState('');
  const [jurisdiction, setJurisdiction] = useState('all');
  const [department, setDepartment] = useState('all');
  const [category, setCategory] = useState('all');
  const [district, setDistrict] = useState('all');
  const [dataStatus, setDataStatus] = useState('all');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [selectedHostelId, setSelectedHostelId] = useState(
    () => enrichedHostels[0]?.id || null
  );

  // Timeline filters
  const [timelineJurisdiction, setTimelineJurisdiction] = useState('all');
  const [timelineType, setTimelineType] = useState('all');

  // Checklist & privacy-safe local notes (client-memory only)
  const [checklistMode, setChecklistMode] = useState('admission');
  const [checkedItems, setCheckedItems] = useState({});
  const [prepNote, setPrepNote] = useState('');
  const [liveMessage, setLiveMessage] = useState('');
  const tabRefs = useRef({});
  const detailHeadingRef = useRef(null);

  const filteredHostels = useMemo(
    () =>
      filterHostelRecords(enrichedHostels, {
        query: searchQuery,
        jurisdiction,
        department,
        category,
        district,
        dataStatus,
        sortBy,
        sortDir,
      }),
    [enrichedHostels, searchQuery, jurisdiction, department, category, district, dataStatus, sortBy, sortDir]
  );

  const selectedHostel = useMemo(() => {
    if (!selectedHostelId) return filteredHostels[0] || null;
    return (
      filteredHostels.find((h) => h.id === selectedHostelId) ||
      enrichedHostels.find((h) => h.id === selectedHostelId) ||
      filteredHostels[0] ||
      null
    );
  }, [selectedHostelId, filteredHostels, enrichedHostels]);

  const filteredTimeline = useMemo(
    () =>
      filterTimelineEvents(payload.timeline, {
        jurisdiction: timelineJurisdiction,
        changeType: timelineType,
      }),
    [payload.timeline, timelineJurisdiction, timelineType]
  );

  const activeChecklistItems = CHECKLIST_TEMPLATES[checklistMode] || CHECKLIST_TEMPLATES.admission;
  const checklistProgress = computeChecklistProgress(activeChecklistItems, checkedItems);
  const notePrivacyCheck = useMemo(() => detectSensitiveResidentData(prepNote), [prepNote]);

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(column);
      setSortDir('asc');
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setJurisdiction('all');
    setDepartment('all');
    setCategory('all');
    setDistrict('all');
    setDataStatus('all');
    setLiveMessage('All hostel directory filters reset.');
  };

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      const next = TABS[(index + 1) % TABS.length];
      setActiveTab(next.id);
      tabRefs.current[next.id]?.focus();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      const prev = TABS[(index - 1 + TABS.length) % TABS.length];
      setActiveTab(prev.id);
      tabRefs.current[prev.id]?.focus();
    }
  };

  const handleSelectHostel = (hostelId) => {
    setSelectedHostelId(hostelId);
    const chosen = enrichedHostels.find((h) => h.id === hostelId);
    if (chosen) {
      setLiveMessage(`Loaded disclosure profile for ${chosen.name}.`);
    }
    if (detailHeadingRef.current && typeof detailHeadingRef.current.focus === 'function') {
      detailHeadingRef.current.focus();
    }
  };

  const handleToggleChecklist = (id) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      const p = computeChecklistProgress(activeChecklistItems, next);
      setLiveMessage(`Checklist updated: ${p.completed} of ${p.total} complete.`);
      return next;
    });
  };

  const handleRedactNote = () => {
    setPrepNote((prev) => redactSensitiveResidentData(prev));
    setLiveMessage('Detected personal or room identifiers were redacted from your local note.');
  };

  const handlePrintChecklist = (mode) => {
    setChecklistMode(mode);
    setActiveTab('checklist');
    setLiveMessage(
      mode === 'admission'
        ? 'Opening print dialog for Admission Checklist.'
        : 'Opening print dialog for Grievance & Visit Checklist.'
    );
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const getAriaSort = (col) =>
    sortBy === col ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <main className="ghoe-page" lang={activeLanguage}>
      <a href="#ghoe-main-content" className="ghoe-skip-link">
        Skip to hostel explorer content
      </a>

      <div role="status" aria-live="polite" className="ghoe-sr-only">
        {liveMessage}
      </div>

      {/* Hero Header */}
      <header className="ghoe-hero">
        <div className="ghoe-hero-top">
          <span className="ghoe-kicker">{ui.kicker}</span>
          <label className="ghoe-lang-control" htmlFor="ghoe-language-select">
            <span>{ui.languageLabel}</span>
            <select
              id="ghoe-language-select"
              value={activeLanguage}
              onChange={(e) => handleLanguageChange(e.target.value)}
            >
              {SUPPORTED_UI_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </label>
        </div>

        <h1>{ui.title}</h1>
        <p className="ghoe-subtitle">{ui.subtitle}</p>

        <div className="ghoe-banner ghoe-banner--privacy" role="note">
          <ShieldCheck size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
          {ui.privacyNotice}
        </div>

        {(healthSummary.staleSources > 0 ||
          healthSummary.brokenSources > 0 ||
          healthSummary.unavailableSources > 0 ||
          healthSummary.conflictingRecords > 0) && (
          <div className="ghoe-banner ghoe-banner--warn" role="note">
            <AlertTriangle size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            <strong>{ui.staleBanner}</strong>{' '}
            {healthSummary.staleSources} stale source(s) (&gt;90 days),{' '}
            {healthSummary.brokenSources + healthSummary.supersededSources} broken/superseded link(s),{' '}
            {healthSummary.unavailableSources} unavailable source(s), and{' '}
            {healthSummary.conflictingRecords} record(s) with amended/conflicting notice warnings.
            Reference date: <strong>{effectiveRefDate}</strong> • Schema v{DATA_SCHEMA_VERSION}.
          </div>
        )}

        <div className="ghoe-stats" aria-label="Dataset verification summary">
          <div className="ghoe-stat">
            <span className="ghoe-stat-value">{healthSummary.totalHostelCategories}</span>
            <span className="ghoe-stat-label">Hostel Programmes Indexed</span>
          </div>
          <div className="ghoe-stat">
            <span className="ghoe-stat-value">{healthSummary.verifiedSources}</span>
            <span className="ghoe-stat-label">Verified Authoritative Sources</span>
          </div>
          <div className="ghoe-stat">
            <span className="ghoe-stat-value">{healthSummary.flaggedContacts}</span>
            <span className="ghoe-stat-label">Flagged / Outdated Contacts</span>
          </div>
          <div className="ghoe-stat">
            <span className="ghoe-stat-value">
              {healthSummary.staleSources + healthSummary.brokenSources + healthSummary.unavailableSources}
            </span>
            <span className="ghoe-stat-label">Stale / Broken / Unavailable</span>
          </div>
        </div>
      </header>

      {/* Print-only provenance banner */}
      <div className="ghoe-print-only">
        <strong>Government Hostel Disclosure &amp; Preparation Sheet</strong> — Mode:{' '}
        {checklistMode === 'admission' ? 'Admission Checklist' : 'Grievance & Visit Checklist'} •
        Reference Date: {effectiveRefDate} • Schema: {DATA_SCHEMA_VERSION}. {ui.print.sheetNotice}
      </div>

      {/* Loading / Error States */}
      {loading && (
        <section className="ghoe-card ghoe-state-box" aria-busy="true" aria-live="polite" style={{ marginTop: '1rem' }}>
          <Clock size={24} aria-hidden="true" />
          <h2>{ui.states.loading}</h2>
          <p className="ghoe-muted">Checking source provenance, verification dates, and link status.</p>
        </section>
      )}

      {!loading && error && (
        <section className="ghoe-card ghoe-banner--error" role="alert" style={{ marginTop: '1rem', border: '1px solid #fecaca' }}>
          <h2 style={{ marginTop: 0 }}>
            <FileWarning size={20} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
            {ui.states.errorTitle}
          </h2>
          <p>{error}</p>
          <p>{ui.states.errorHint}</p>
          <div className="ghoe-actions">
            <button
              type="button"
              className="ghoe-btn"
              onClick={() => setReloadTick((t) => t + 1)}
            >
              <RefreshCw size={15} aria-hidden="true" />
              {ui.states.retry}
            </button>
            <SafeExternalLink url="https://www.india.gov.in/official-website-states-and-union-territories" className="ghoe-btn ghoe-btn--secondary">
              Visit india.gov.in Directory
            </SafeExternalLink>
          </div>
        </section>
      )}

      {/* Main Tabbed Workspace */}
      {!loading && !error && (
        <div id="ghoe-main-content">
          <nav className="ghoe-tablist" role="tablist" aria-label="Hostel explorer sections">
            {TABS.map((tab, idx) => (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`ghoe-tab-${tab.id}`}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.id}
                aria-controls={`ghoe-panel-${tab.id}`}
                tabIndex={activeTab === tab.id ? 0 : -1}
                className="ghoe-tab"
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
              >
                {ui.tabs[tab.labelKey]}
              </button>
            ))}
          </nav>

          {/* TAB 1: HOSTEL DIRECTORY & RULE DETAILS */}
          {activeTab === 'directory' && (
            <section
              id="ghoe-panel-directory"
              role="tabpanel"
              aria-labelledby="ghoe-tab-directory"
            >
              <div className="ghoe-card ghoe-no-print">
                <h2 className="ghoe-sr-only">Filter government hostels</h2>
                <div className="ghoe-filters">
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-search">{ui.filters.search}</label>
                    <input
                      id="ghoe-search"
                      type="search"
                      placeholder="e.g., Sakhi Niwas, PM-AJAY, mess, ST..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-jurisdiction">{ui.filters.jurisdiction}</label>
                    <select
                      id="ghoe-jurisdiction"
                      value={jurisdiction}
                      onChange={(e) => setJurisdiction(e.target.value)}
                    >
                      <option value="all">{ui.filters.all}</option>
                      {filterOptions.jurisdictions.map((val) => (
                        <option key={val} value={val}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-department">{ui.filters.department}</label>
                    <select
                      id="ghoe-department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    >
                      <option value="all">{ui.filters.all}</option>
                      {filterOptions.departments.map((val) => (
                        <option key={val} value={val}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-category">{ui.filters.category}</label>
                    <select
                      id="ghoe-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                    >
                      <option value="all">{ui.filters.all}</option>
                      {filterOptions.categories.map((val) => (
                        <option key={val} value={val}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-district">{ui.filters.district}</label>
                    <select
                      id="ghoe-district"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                    >
                      <option value="all">{ui.filters.all}</option>
                      {filterOptions.districts.map((val) => (
                        <option key={val} value={val}>{val}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-data-status">{ui.filters.status}</label>
                    <select
                      id="ghoe-data-status"
                      value={dataStatus}
                      onChange={(e) => setDataStatus(e.target.value)}
                    >
                      <option value="all">{ui.filters.all}</option>
                      <option value="verified">Verified</option>
                      <option value="stale">Stale (&gt;90 days)</option>
                      <option value="conflict">Amended / Conflict Alert</option>
                      <option value="flagged">Any Flagged Contact / Link</option>
                    </select>
                  </div>
                </div>
                <div className="ghoe-actions" style={{ marginTop: '0.75rem' }}>
                  <button
                    type="button"
                    className="ghoe-btn ghoe-btn--secondary ghoe-btn--sm"
                    onClick={handleResetFilters}
                  >
                    {ui.filters.reset}
                  </button>
                  <span className="ghoe-muted">
                    Showing <strong>{filteredHostels.length}</strong> of{' '}
                    <strong>{enrichedHostels.length}</strong> indexed hostel programmes.
                  </span>
                </div>
              </div>

              {filteredHostels.length === 0 ? (
                <div className="ghoe-state-box">
                  <Building2 size={28} aria-hidden="true" />
                  <h2>{ui.states.emptyTitle}</h2>
                  <p className="ghoe-muted">{ui.states.emptyHint}</p>
                  <button type="button" className="ghoe-btn" onClick={handleResetFilters}>
                    {ui.filters.reset}
                  </button>
                </div>
              ) : (
                <>
                  <div className="ghoe-table-wrap" role="region" aria-label="Indexed government hostels table" tabIndex={0}>
                    <table className="ghoe-table">
                      <caption>
                        Government hostel programmes indexed by department, beneficiary category, district scope, application window, and verification status
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col" aria-sort={getAriaSort('name')}>
                            <button type="button" className="ghoe-sort-btn" onClick={() => handleSort('name')}>
                              Hostel Programme <ArrowUpDown size={13} aria-hidden="true" />
                            </button>
                          </th>
                          <th scope="col" aria-sort={getAriaSort('jurisdiction')}>
                            <button type="button" className="ghoe-sort-btn" onClick={() => handleSort('jurisdiction')}>
                              Jurisdiction <ArrowUpDown size={13} aria-hidden="true" />
                            </button>
                          </th>
                          <th scope="col" aria-sort={getAriaSort('department')}>
                            <button type="button" className="ghoe-sort-btn" onClick={() => handleSort('department')}>
                              Department <ArrowUpDown size={13} aria-hidden="true" />
                            </button>
                          </th>
                          <th scope="col">Beneficiary Category</th>
                          <th scope="col">Application Window</th>
                          <th scope="col" aria-sort={getAriaSort('lastVerifiedDate')}>
                            <button type="button" className="ghoe-sort-btn" onClick={() => handleSort('lastVerifiedDate')}>
                              Data Health <ArrowUpDown size={13} aria-hidden="true" />
                            </button>
                          </th>
                          <th scope="col" className="ghoe-no-print">Inspect</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredHostels.map((h) => {
                          const isSelected = selectedHostel?.id === h.id;
                          return (
                            <tr key={h.id} className={isSelected ? 'ghoe-row-selected' : ''}>
                              <th scope="row">
                                {h.name}
                                {h.conflictFlag?.hasConflict && (
                                  <div style={{ marginTop: 4 }}>
                                    <StatusBadge status="conflict" label="Amended / Conflict" />
                                  </div>
                                )}
                              </th>
                              <td>{h.jurisdiction}</td>
                              <td>{h.department}</td>
                              <td>{h.beneficiaryCategory}</td>
                              <td>
                                <StatusBadge status={h.windowHealth.state} label={h.windowHealth.label} />
                                {h.applicationWindow?.opensOn && h.applicationWindow?.closesOn && (
                                  <div className="ghoe-muted" style={{ fontSize: '0.78rem', marginTop: 2 }}>
                                    {h.applicationWindow.opensOn} → {h.applicationWindow.closesOn}
                                  </div>
                                )}
                              </td>
                              <td>
                                <StatusBadge
                                  status={h.overallQuality}
                                  label={
                                    h.overallQuality === 'verified'
                                      ? 'Verified'
                                      : h.overallQuality === 'stale'
                                      ? 'Stale (>90d)'
                                      : h.overallQuality === 'conflict'
                                      ? 'Review Notice'
                                      : 'Unavailable'
                                  }
                                />
                                <div className="ghoe-muted" style={{ fontSize: '0.76rem', marginTop: 2 }}>
                                  Verified: {h.lastVerifiedDate}
                                </div>
                              </td>
                              <td className="ghoe-no-print">
                                <button
                                  type="button"
                                  className={`ghoe-btn ghoe-btn--sm ${isSelected ? '' : 'ghoe-btn--secondary'}`}
                                  aria-pressed={isSelected}
                                  onClick={() => handleSelectHostel(h.id)}
                                >
                                  {isSelected ? 'Viewing' : 'View Rules'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Selected Hostel Profile */}
                  {selectedHostel && (
                    <article className="ghoe-card" style={{ marginTop: '1rem' }} aria-label="Selected hostel disclosure details">
                      <h2 ref={detailHeadingRef} tabIndex={-1}>
                        {selectedHostel.name}
                      </h2>
                      <div className="ghoe-chips">
                        <StatusBadge status={selectedHostel.primaryHealth.status} label={`Source: ${selectedHostel.primaryHealth.badgeLabel}`} />
                        <StatusBadge status={selectedHostel.windowHealth.state} label={selectedHostel.windowHealth.label} />
                        <StatusBadge
                          status={selectedHostel.contactHealth.isFlagged ? 'stale' : 'verified'}
                          label={selectedHostel.contactHealth.label}
                        />
                        {selectedHostel.schemeStatus === 'active_amended' && (
                          <StatusBadge status="conflict" label="Amended Scheme" />
                        )}
                      </div>

                      {selectedHostel.conflictFlag?.hasConflict && (
                        <div className="ghoe-banner ghoe-banner--warn" role="note">
                          <AlertTriangle size={15} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                          <strong>Conflicting / Amended Record Notice:</strong> {selectedHostel.conflictFlag.summary}
                        </div>
                      )}

                      <dl className="ghoe-meta-list">
                        <div>
                          <dt>Jurisdiction</dt>
                          <dd>{selectedHostel.jurisdiction}</dd>
                        </div>
                        <div>
                          <dt>District Scope</dt>
                          <dd>{selectedHostel.district}</dd>
                        </div>
                        <div>
                          <dt>Publication Date</dt>
                          <dd>{selectedHostel.publicationDate}</dd>
                        </div>
                        <div>
                          <dt>Effective Date</dt>
                          <dd>{selectedHostel.effectiveDate}</dd>
                        </div>
                        <div>
                          <dt>Last Verified</dt>
                          <dd>{selectedHostel.lastVerifiedDate}</dd>
                        </div>
                        <div>
                          <dt>Rule Version</dt>
                          <dd>{selectedHostel.version}</dd>
                        </div>
                      </dl>

                      <div className="ghoe-detail-grid">
                        <div>
                          <h3>Eligibility &amp; Admission Rules</h3>
                          <ul>
                            {selectedHostel.eligibilityRules.map((rule, i) => (
                              <li key={i}>{rule}</li>
                            ))}
                          </ul>

                          <h3>Required Documents (Keep Originals Private)</h3>
                          <ul>
                            {selectedHostel.admissionDocuments.map((doc, i) => (
                              <li key={i}>{doc}</li>
                            ))}
                          </ul>
                        </div>

                        <div>
                          <h3>Published Occupancy Standards &amp; Facilities</h3>
                          <ul>
                            {selectedHostel.occupancyStandards.map((std, i) => (
                              <li key={i}>{std}</li>
                            ))}
                          </ul>
                          <div className="ghoe-chips" aria-label="Facility categories">
                            {selectedHostel.facilityCategories.map((cat) => (
                              <span key={cat} className="ghoe-badge">{cat}</span>
                            ))}
                          </div>

                          <h3>Waiting List &amp; Application Window</h3>
                          <p className="ghoe-muted">
                            <strong>{selectedHostel.applicationWindow.cycleLabel}:</strong>{' '}
                            {selectedHostel.applicationWindow.notes}
                          </p>
                          <p className="ghoe-muted">
                            <strong>Waiting list:</strong> {selectedHostel.waitlistNotice.status} —{' '}
                            {selectedHostel.waitlistNotice.summary}
                          </p>
                        </div>
                      </div>

                      <div className="ghoe-detail-grid">
                        <div>
                          <h3>Warden Contact Route</h3>
                          <p>
                            <strong>{selectedHostel.wardenContact.roleTitle}</strong>
                            <br />
                            <span className="ghoe-muted">{selectedHostel.wardenContact.note}</span>
                          </p>
                          <SafeExternalLink url={selectedHostel.wardenContact.publicDirectoryUrl}>
                            {selectedHostel.wardenContact.channelType}
                          </SafeExternalLink>
                        </div>

                        <div>
                          <h3>Inspection &amp; Corrective Action Disclosure</h3>
                          <p>
                            <strong>{selectedHostel.inspectionSummary.statusLabel}</strong>
                            <br />
                            <span className="ghoe-muted">{selectedHostel.inspectionSummary.correctiveActionNote}</span>
                          </p>
                          {selectedHostel.inspectionSource && (
                            selectedHostel.inspectionHealth.hasValidUrl ? (
                              <SafeExternalLink url={selectedHostel.inspectionSource.url}>
                                {selectedHostel.inspectionSource.title}
                              </SafeExternalLink>
                            ) : (
                              <StatusBadge status="unavailable" label="Central Inspection PDF Unavailable" />
                            )
                          )}
                        </div>
                      </div>

                      <div style={{ marginTop: '1rem', paddingTop: '0.8rem', borderTop: '1px solid var(--ghoe-border)' }}>
                        <strong>Authoritative Primary Source: </strong>
                        {selectedHostel.primarySource ? (
                          <SafeExternalLink url={selectedHostel.primarySource.url}>
                            {selectedHostel.primarySource.title}
                          </SafeExternalLink>
                        ) : (
                          <span>Unavailable</span>
                        )}
                        {selectedHostel.secondarySources.length > 0 && (
                          <div className="ghoe-chips" style={{ marginTop: '0.5rem' }}>
                            {selectedHostel.secondarySources.map((src) => (
                              <span key={src.id} className="ghoe-badge">
                                {src.health.isBroken || src.health.isSuperseded ? (
                                  <span>
                                    Flagged ({src.health.badgeLabel}): {src.title}
                                  </span>
                                ) : (
                                  <SafeExternalLink url={src.url}>{src.title}</SafeExternalLink>
                                )}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </article>
                  )}
                </>
              )}
            </section>
          )}

          {/* TAB 2: RULE REVISION TIMELINE */}
          {activeTab === 'timeline' && (
            <section
              id="ghoe-panel-timeline"
              role="tabpanel"
              aria-labelledby="ghoe-tab-timeline"
            >
              <div className="ghoe-card">
                <h2>Timeline of Revised Rules, Scheme Mergers &amp; Portal Notices</h2>
                <div className="ghoe-filters ghoe-no-print" style={{ marginBottom: '1rem' }}>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-tl-jurisdiction">Jurisdiction</label>
                    <select
                      id="ghoe-tl-jurisdiction"
                      value={timelineJurisdiction}
                      onChange={(e) => setTimelineJurisdiction(e.target.value)}
                    >
                      <option value="all">All</option>
                      {Array.from(new Set(payload.timeline.map((t) => t.jurisdiction))).sort().map((j) => (
                        <option key={j} value={j}>{j}</option>
                      ))}
                    </select>
                  </div>
                  <div className="ghoe-field">
                    <label htmlFor="ghoe-tl-type">Change Type</label>
                    <select
                      id="ghoe-tl-type"
                      value={timelineType}
                      onChange={(e) => setTimelineType(e.target.value)}
                    >
                      <option value="all">All Changes</option>
                      <option value="amended_record">Amended Record / Merger</option>
                      <option value="scheme_merger">Scheme Merger</option>
                      <option value="portal_transition">Portal Transition</option>
                      <option value="grievance_reform">Grievance Reform</option>
                      <option value="inspection_notice">Inspection / SOP Notice</option>
                    </select>
                  </div>
                </div>

                {filteredTimeline.length === 0 ? (
                  <p className="ghoe-muted">No rule revision notices match these filters.</p>
                ) : (
                  <ol className="ghoe-timeline">
                    {filteredTimeline.map((evt) => {
                      const src = sourceMap.get(evt.sourceId);
                      return (
                        <li key={evt.id} className="ghoe-timeline-item">
                          <div className="ghoe-timeline-head">
                            <div>
                              <strong>{evt.title}</strong>
                              <div className="ghoe-muted" style={{ fontSize: '0.82rem' }}>
                                {evt.jurisdiction} • {evt.department}
                              </div>
                            </div>
                            <div className="ghoe-chips">
                              <StatusBadge status="info" label={`Effective: ${evt.effectiveDate}`} />
                              <span className="ghoe-badge">{evt.changeType.replace(/_/g, ' ')}</span>
                            </div>
                          </div>
                          <p style={{ margin: '0.5rem 0' }}>{evt.summary}</p>
                          <div className="ghoe-muted" style={{ fontSize: '0.82rem' }}>
                            Published: {evt.publicationDate} • Supersedes: {evt.supersedes || 'None noted'} •{' '}
                            {src ? <SafeExternalLink url={src.url}>{src.title}</SafeExternalLink> : 'Source unavailable'}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </section>
          )}

          {/* TAB 3: INSPECTIONS, SOURCE REGISTRY & BROKEN/STALE LINK AUDIT */}
          {activeTab === 'inspections' && (
            <section
              id="ghoe-panel-inspections"
              role="tabpanel"
              aria-labelledby="ghoe-tab-inspections"
            >
              <div className="ghoe-card">
                <h2>Source Registry, Inspection Disclosure &amp; Broken-Link Audit</h2>
                <p className="ghoe-muted">
                  Every substantive government-facing claim in this explorer links to one of these
                  sources. Broken, superseded, stale (&gt;90 days), or unavailable district-held sources
                  are explicitly flagged instead of silently hidden.
                </p>
                <div className="ghoe-table-wrap" role="region" aria-label="Source provenance and link health audit table" tabIndex={0}>
                  <table className="ghoe-table">
                    <caption>Official source URLs, publication/effective dates, verification freshness, and link status</caption>
                    <thead>
                      <tr>
                        <th scope="col">Source Title &amp; Publisher</th>
                        <th scope="col">Jurisdiction</th>
                        <th scope="col">Pub / Effective</th>
                        <th scope="col">Last Verified</th>
                        <th scope="col">Health Status</th>
                        <th scope="col">Notes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {payload.sources.map((src) => {
                        const health = evaluateSourceHealth(src, { referenceDate: effectiveRefDate });
                        return (
                          <tr key={src.id}>
                            <th scope="row">
                              {health.hasValidUrl && !health.isBroken && !health.isSuperseded ? (
                                <SafeExternalLink url={src.url}>{src.title}</SafeExternalLink>
                              ) : (
                                <span>{src.title}</span>
                              )}
                              <div className="ghoe-muted" style={{ fontSize: '0.78rem', fontWeight: 400 }}>
                                {src.publisher}
                              </div>
                            </th>
                            <td>{src.jurisdiction}</td>
                            <td>
                              Pub: {src.publicationDate || 'N/A'}
                              <br />
                              Eff: {src.effectiveDate || 'N/A'}
                            </td>
                            <td>{src.lastVerifiedDate || 'Unverified'}</td>
                            <td>
                              <StatusBadge status={health.status} label={health.badgeLabel} />
                            </td>
                            <td className="ghoe-muted">{src.notes}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* TAB 4: ESCALATION CHANNELS & PRIVACY SEPARATION */}
          {activeTab === 'escalation' && (
            <section
              id="ghoe-panel-escalation"
              role="tabpanel"
              aria-labelledby="ghoe-tab-escalation"
            >
              <div className="ghoe-card">
                <h2>Complaint Escalation Channels &amp; Acknowledgement Practices</h2>
                <div className="ghoe-banner ghoe-banner--error" role="note">
                  <ShieldAlert size={16} aria-hidden="true" style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                  <strong>Immediate safety emergency?</strong> Do not wait for a portal reply. Contact local emergency services or police and a trusted institutional authority immediately.
                </div>

                <ol className="ghoe-steps">
                  <li className="ghoe-step">
                    <span className="ghoe-step-num">1</span>
                    <div>
                      <strong>Hostel Warden / Superintendent (Routine Repairs &amp; Mess)</strong>
                      <p className="ghoe-muted" style={{ margin: '0.2rem 0 0' }}>
                        Submit a factual written entry in the official complaint register specifying the date and common-area location. Request a signed diary number or copy.
                      </p>
                    </div>
                  </li>
                  <li className="ghoe-step">
                    <span className="ghoe-step-num">2</span>
                    <div>
                      <strong>Institution Head / District Welfare Officer (Independent Route)</strong>
                      <p className="ghoe-muted" style={{ margin: '0.2rem 0 0' }}>
                        Use this level immediately if the complaint concerns hostel staff/warden conduct, or if a routine repair remains unresolved. Ask for a stamped acknowledgement receipt.
                      </p>
                    </div>
                  </li>
                  <li className="ghoe-step">
                    <span className="ghoe-step-num">3</span>
                    <div>
                      <strong>State Directorate &amp; Official State Grievance Portal</strong>
                      <p className="ghoe-muted" style={{ margin: '0.2rem 0 0' }}>
                        Locate the responsible department portal via{' '}
                        <SafeExternalLink url="https://www.india.gov.in/official-website-states-and-union-territories">
                          india.gov.in State &amp; UT Directory
                        </SafeExternalLink>{' '}
                        to escalate systemic facility failures or delayed admission notices.
                      </p>
                    </div>
                  </li>
                  <li className="ghoe-step">
                    <span className="ghoe-step-num">4</span>
                    <div>
                      <strong>CPGRAMS (Central Scheme Compliance &amp; Appeals)</strong>
                      <p className="ghoe-muted" style={{ margin: '0.2rem 0 0' }}>
                        On{' '}
                        <SafeExternalLink url="https://pgportal.gov.in/">
                          pgportal.gov.in (CPGRAMS)
                        </SafeExternalLink>
                        , citizens receive an <strong>instant unique registration ID</strong>. Under DARPG reform guidelines (2024), the standard disposal timeline is <strong>21 days</strong>, with an appeal window of <strong>30 days</strong> after closure.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="ghoe-card">
                <h2>Public Disclosures vs. Private Resident Records</h2>
                <div className="ghoe-table-wrap" role="region" aria-label="Public versus private resident data boundary matrix" tabIndex={0}>
                  <table className="ghoe-table">
                    <caption>Strict separation between public hostel information and confidential resident records</caption>
                    <thead>
                      <tr>
                        <th scope="col">Category</th>
                        <th scope="col">Publicly Allowed in This Guide</th>
                        <th scope="col">Strictly Excluded (Private Resident Records)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {PRIVACY_BOUNDARY_MATRIX.map((row) => (
                        <tr key={row.category}>
                          <th scope="row">{row.category}</th>
                          <td>
                            <CheckCircle2 size={14} aria-hidden="true" color="#059669" style={{ marginRight: 5, verticalAlign: 'text-bottom' }} />
                            {row.publicAllowed}
                          </td>
                          <td>
                            <ShieldAlert size={14} aria-hidden="true" color="#b91c1c" style={{ marginRight: 5, verticalAlign: 'text-bottom' }} />
                            {row.privateExcluded}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* TAB 5: ACCESSIBLE & PRINT-READY CHECKLISTS */}
          {activeTab === 'checklist' && (
            <section
              id="ghoe-panel-checklist"
              role="tabpanel"
              aria-labelledby="ghoe-tab-checklist"
            >
              <div className="ghoe-card">
                <div className="ghoe-hero-top">
                  <h2 style={{ margin: 0 }}>
                    {checklistMode === 'admission'
                      ? 'Admission Preparation Checklist'
                      : 'Grievance & Facility Visit Checklist'}
                  </h2>
                  <div className="ghoe-actions ghoe-no-print">
                    <button
                      type="button"
                      className={`ghoe-btn ghoe-btn--sm ${checklistMode === 'admission' ? '' : 'ghoe-btn--secondary'}`}
                      aria-pressed={checklistMode === 'admission'}
                      onClick={() => setChecklistMode('admission')}
                    >
                      Admission Mode
                    </button>
                    <button
                      type="button"
                      className={`ghoe-btn ghoe-btn--sm ${checklistMode === 'grievance' ? '' : 'ghoe-btn--secondary'}`}
                      aria-pressed={checklistMode === 'grievance'}
                      onClick={() => setChecklistMode('grievance')}
                    >
                      Grievance / Visit Mode
                    </button>
                  </div>
                </div>

                <div style={{ margin: '0.9rem 0' }}>
                  <div className="ghoe-hero-top">
                    <span className="ghoe-muted">
                      Progress: <strong>{checklistProgress.completed}</strong> / {checklistProgress.total} ({checklistProgress.percent}%)
                    </span>
                    <button
                      type="button"
                      className="ghoe-btn ghoe-btn--secondary ghoe-btn--sm ghoe-no-print"
                      onClick={() => {
                        setCheckedItems({});
                        setLiveMessage('Checklist checkboxes cleared.');
                      }}
                    >
                      Clear checks
                    </button>
                  </div>
                  <div
                    className="ghoe-progress-track"
                    role="progressbar"
                    aria-valuenow={checklistProgress.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Checklist completion progress"
                  >
                    <div
                      className="ghoe-progress-fill"
                      style={{ width: `${checklistProgress.percent}%` }}
                    />
                  </div>
                </div>

                {activeChecklistItems.map((item) => {
                  const isDone = Boolean(checkedItems[item.id]);
                  return (
                    <label
                      key={item.id}
                      className={`ghoe-check-item ${isDone ? 'ghoe-check-item--done' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => handleToggleChecklist(item.id)}
                      />
                      <span>
                        <strong>{item.label}</strong>
                        <br />
                        <span className="ghoe-muted">{item.detail}</span>
                      </span>
                    </label>
                  );
                })}

                <div style={{ marginTop: '1.1rem' }}>
                  <label htmlFor="ghoe-prep-note" style={{ display: 'block', fontWeight: 700, marginBottom: '0.35rem' }}>
                    Optional Privacy-Safe Preparation Note (Stays in Browser Memory Only)
                  </label>
                  <textarea
                    id="ghoe-prep-note"
                    className="ghoe-textarea"
                    placeholder="Record non-identifying questions to ask during your office visit (e.g., mess timing, fee receipt policy, inspection register date). Avoid resident names, room numbers, or phone numbers."
                    value={prepNote}
                    onChange={(e) => setPrepNote(e.target.value)}
                  />
                  {notePrivacyCheck.hasSensitiveData && (
                    <div className="ghoe-banner ghoe-banner--error" role="alert">
                      <strong>Privacy Guard Warning:</strong> Possible private resident identifier(s) detected:{' '}
                      {notePrivacyCheck.findings.map((f) => `${f.label} (${f.count})`).join(', ')}.
                      <div className="ghoe-actions" style={{ marginTop: '0.5rem' }}>
                        <button
                          type="button"
                          className="ghoe-btn ghoe-btn--sm"
                          onClick={handleRedactNote}
                        >
                          Redact Sensitive Details
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="ghoe-actions ghoe-no-print" style={{ marginTop: '1rem' }}>
                  <button
                    type="button"
                    className="ghoe-btn"
                    onClick={() => handlePrintChecklist('admission')}
                  >
                    <Printer size={16} aria-hidden="true" />
                    {ui.print.admissionBtn}
                  </button>
                  <button
                    type="button"
                    className="ghoe-btn ghoe-btn--secondary"
                    onClick={() => handlePrintChecklist('grievance')}
                  >
                    <Printer size={16} aria-hidden="true" />
                    {ui.print.grievanceBtn}
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
