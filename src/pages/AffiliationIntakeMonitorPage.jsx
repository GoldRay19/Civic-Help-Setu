import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckSquare,
  ExternalLink,
  FileText,
  Filter,
  GraduationCap,
  History,
  Link2Off,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import { EmptyState, ErrorState, LoadingState } from '../components/common/AsyncStatePanel';
import { useLanguage } from '../context/LanguageContext';
import {
  ACADEMIC_SESSIONS,
  AFFILIATION_SOURCE_REVIEW_DAYS,
  AFFILIATION_STATUS_TYPES,
  AUTHORITATIVE_AFFILIATION_SOURCES,
  CORRECTION_ISSUE_TYPES,
  COURSE_CHANGE_TYPES,
  DEFAULT_REFERENCE_DATE,
  MONITORED_INSTITUTIONS,
  RECOGNITION_STATUS_TYPES,
  STUDENT_VERIFICATION_CHECKLIST,
} from '../data/affiliationIntakeMonitorData.js';
import {
  assessInstitutionLinkHealth,
  assessSourceFreshness,
  buildCorrectionRequestSummary,
  detectEditorialFlags,
  filterInstitutions,
  getCourseChanges,
  getJurisdictionCoverage,
  getVersionHistoryDiff,
  parseAffiliationOrderFeed,
  summarizeMonitorHealth,
  validateCorrectionRequest,
} from '../services/affiliationIntakeMonitorService.js';
import { redactSensitiveText } from '../services/civicService3601Module.js';
import './AffiliationIntakeMonitorPage.css';

const labelFor = (list, id) => list.find((item) => item.id === id)?.label || id || 'Unknown';

const formatDelta = (delta) => {
  if (delta === null || delta === undefined) return '—';
  if (delta > 0) return `+${delta}`;
  return String(delta);
};

const INITIAL_FILTERS = {
  query: '',
  university: 'all',
  district: 'all',
  campus: 'all',
  jurisdiction: 'all',
  affiliationStatus: 'all',
  recognitionStatus: 'all',
  session: 'all',
  sourceState: 'all',
  flaggedOnly: false,
};

const INITIAL_CORRECTION = {
  institutionId: '',
  issueType: 'intake-mismatch',
  orderRef: '',
  orderDate: '',
  officialSourceUrl: '',
  summary: '',
};

const defaultAsOfDate = () => new Date(`${DEFAULT_REFERENCE_DATE}T12:00:00.000Z`);

export default function AffiliationIntakeMonitorPage({
  loadData = null,
  initialSources = AUTHORITATIVE_AFFILIATION_SOURCES,
  initialInstitutions = MONITORED_INSTITUTIONS,
  asOfDate = null,
} = {}) {
  const { t } = useLanguage();
  const copy = useCallback(
    (key, fallback) => t(`affiliationIntakeMonitor.${key}`, fallback),
    [t]
  );

  const effectiveAsOf = useMemo(() => {
    if (asOfDate instanceof Date && !Number.isNaN(asOfDate.getTime())) return asOfDate;
    if (typeof asOfDate === 'string') {
      const parsed = new Date(asOfDate);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return defaultAsOfDate();
  }, [asOfDate]);

  const [loadState, setLoadState] = useState(loadData ? 'loading' : 'ready');
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [unavailableSourceNotice, setUnavailableSourceNotice] = useState('');
  const [sources, setSources] = useState(initialSources);
  const [institutions, setInstitutions] = useState(initialInstitutions);

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [changeSession, setChangeSession] = useState('all');
  const [changeType, setChangeType] = useState('all');
  const [midSessionOnly, setMidSessionOnly] = useState(false);

  const [selectedId, setSelectedId] = useState(null);
  const detailHeadingRef = useRef(null);
  const lastTriggerRef = useRef(null);

  const [checkedItems, setCheckedItems] = useState({});
  const [correction, setCorrection] = useState(INITIAL_CORRECTION);
  const [correctionErrors, setCorrectionErrors] = useState([]);
  const [correctionDraftText, setCorrectionDraftText] = useState('');
  const [correctionFeedback, setCorrectionFeedback] = useState('');

  const executeLoad = useCallback(async (isRetry = false) => {
    if (!loadData) return;
    setLoadState('loading');
    setLoadError('');
    setUnavailableSourceNotice('');
    if (isRetry) setRetryCount((count) => count + 1);

    try {
      const result = await loadData();
      if (result?.unavailable) {
        setUnavailableSourceNotice(
          result.message || 'Official order feed is temporarily unavailable. Showing last known reference data.'
        );
        setLoadState('ready');
        return;
      }

      if (result?.sources && Array.isArray(result.sources)) {
        setSources(result.sources);
      }

      const rawRecords = result?.institutions ?? result?.records ?? result;
      if (rawRecords !== undefined) {
        const parsed = parseAffiliationOrderFeed(rawRecords, {
          sources: Array.isArray(result?.sources) ? result.sources : initialSources,
          existing: [],
        });
        if (!parsed.ok) {
          setLoadError(parsed.error || 'Malformed source payload returned by feed.');
          setLoadState('error');
          return;
        }
        setInstitutions(parsed.records);
        if (parsed.rejected.length > 0) {
          setUnavailableSourceNotice(
            `${parsed.rejected.length} record(s) from the source feed failed schema or HTTPS validation and were withheld for editorial review.`
          );
        }
        setLoadState(parsed.records.length === 0 ? 'empty' : 'ready');
        return;
      }

      setLoadState('empty');
    } catch (err) {
      setLoadError(err?.message || 'Could not retrieve university affiliation records from the configured source.');
      setLoadState('error');
    }
  }, [initialSources, loadData]);

  useEffect(() => {
    if (loadData) {
      executeLoad(false);
    }
  }, [executeLoad, loadData]);

  const filterOptions = useMemo(() => {
    const uniq = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return {
      universities: uniq(institutions.map((item) => item.university)),
      districts: uniq(institutions.map((item) => item.district)),
      campuses: uniq(institutions.map((item) => item.campusName)),
      jurisdictions: uniq(institutions.map((item) => item.jurisdiction)),
    };
  }, [institutions]);

  const filteredInstitutions = useMemo(
    () => filterInstitutions(institutions, filters, effectiveAsOf),
    [effectiveAsOf, filters, institutions]
  );

  const health = useMemo(
    () => summarizeMonitorHealth(institutions, effectiveAsOf),
    [effectiveAsOf, institutions]
  );

  const courseChanges = useMemo(
    () => getCourseChanges(filteredInstitutions, { session: changeSession, changeType, midSessionOnly }),
    [changeSession, changeType, filteredInstitutions, midSessionOnly]
  );

  const selectedInstitution = useMemo(
    () => institutions.find((item) => item.id === selectedId) || null,
    [institutions, selectedId]
  );

  const selectedHistory = useMemo(
    () => (selectedInstitution ? getVersionHistoryDiff(selectedInstitution.versionHistory) : []),
    [selectedInstitution]
  );

  const jurisdictionNotice = useMemo(() => {
    if (filters.jurisdiction === 'all') return null;
    return getJurisdictionCoverage(filters.jurisdiction, institutions, sources);
  }, [filters.jurisdiction, institutions, sources]);

  const hasIllustrativeRecords = institutions.some((item) => item.dataOrigin === 'illustrative-fixture');
  const sensitiveInCorrection = validateCorrectionRequest(correction, effectiveAsOf).sensitiveContentDetected;
  const completedChecklistCount = STUDENT_VERIFICATION_CHECKLIST.filter((item) => checkedItems[item.id]).length;

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };

  const resetFilters = () => {
    setFilters(INITIAL_FILTERS);
    setChangeSession('all');
    setChangeType('all');
    setMidSessionOnly(false);
  };

  const openDetails = (id, triggerEl) => {
    lastTriggerRef.current = triggerEl || null;
    setSelectedId(id);
    setTimeout(() => {
      detailHeadingRef.current?.focus();
    }, 0);
  };

  const closeDetails = () => {
    setSelectedId(null);
    if (lastTriggerRef.current && typeof lastTriggerRef.current.focus === 'function') {
      lastTriggerRef.current.focus();
    }
  };

  const prefillCorrectionFor = (institutionId) => {
    setCorrection((current) => ({ ...current, institutionId }));
    setCorrectionDraftText('');
    setCorrectionFeedback('');
    const el = document.getElementById('affiliation-correction-heading');
    el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const handleCorrectionSubmit = (event) => {
    event.preventDefault();
    const result = buildCorrectionRequestSummary(correction, institutions, effectiveAsOf);
    setCorrectionErrors(result.errors);
    setCorrectionDraftText(result.ok ? result.text : '');
    setCorrectionFeedback(
      result.ok ? 'Editorial correction draft ready for review. Nothing was sent to any server.' : ''
    );
  };

  const handleDownloadCorrection = () => {
    if (!correctionDraftText) return;
    const blob = new Blob([redactSensitiveText(correctionDraftText)], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'affiliation-monitor-correction-draft.txt';
    anchor.click();
    URL.revokeObjectURL(url);
    setCorrectionFeedback('A redacted correction draft was downloaded locally.');
  };

  const portalFor = (portalId) => sources.find((source) => source.id === portalId) || null;

  return (
    <main
      className="affiliation-monitor"
      aria-label={copy('title', 'University Affiliated College Recognition & Course Intake Change Monitor')}
    >
      <div className="affiliation-monitor__container">
        <StandardPageHeader
          eyebrow={copy('eyebrow', 'Higher Education Verification')}
          eyebrowIcon={<GraduationCap size={15} aria-hidden="true" />}
          title={copy('title', 'University Affiliated College Recognition & Course Intake Change Monitor')}
          subtitle={copy(
            'subtitle',
            'Compare provisional affiliation against final recognition, track approved courses and intake changes by academic session, inspect order history, and verify recognition before admission.'
          )}
          badgeText={copy('badge', 'Informational · Source-Linked')}
          badgeType="accent"
        />

        <div className="affiliation-monitor__notice" role="note" aria-label="Informational disclaimer">
          <ShieldAlert size={20} aria-hidden="true" />
          <div>
            <p>
              <strong>Informational listing only:</strong> Entries shown here do not replace official
              confirmation from the affiliating university, UGC, AICTE, or the applicable statutory
              regulator. Always verify the dated order for your exact campus, course, and academic
              session before paying admission fees.
            </p>
            {hasIllustrativeRecords && (
              <p className="affiliation-monitor__sample-note">
                <strong>Illustrative fixture notice:</strong> Sample college rows below are structural
                demonstration records (<code>illustrative-fixture</code>) showing renames, campus
                mergers, mid-session amendments, missing renewals, conflicting listings, and broken
                link flags. They do not represent the official status of any real institution.
              </p>
            )}
          </div>
        </div>

        {unavailableSourceNotice && (
          <div className="affiliation-monitor__banner affiliation-monitor__banner--warning" role="status" aria-live="polite">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>{unavailableSourceNotice}</span>
          </div>
        )}

        {health.staleCount > 0 && loadState === 'ready' && (
          <div className="affiliation-monitor__banner affiliation-monitor__banner--stale" role="status" aria-live="polite">
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Stale or unverified records detected:</strong> {health.staleCount} record(s) are
              older than {AFFILIATION_SOURCE_REVIEW_DAYS} days or lack a valid verification date.
              Re-verify directly on the issuing authority portal.
            </span>
          </div>
        )}

        <section className="affiliation-monitor__section" aria-labelledby="official-sources-heading">
          <div className="affiliation-monitor__section-head">
            <div>
              <h2 id="official-sources-heading">Authoritative Official Portals &amp; Provenance</h2>
              <p>
                Every government-facing reference links to an official HTTPS portal root with explicit
                jurisdiction, scope notes, and last-verified date.
              </p>
            </div>
            {loadData && (
              <button
                type="button"
                className="affiliation-monitor__btn affiliation-monitor__btn--secondary"
                onClick={() => executeLoad(true)}
                disabled={loadState === 'loading'}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Refresh feed
              </button>
            )}
          </div>

          <div className="affiliation-monitor__portal-grid">
            {sources.map((source) => {
              const freshness = assessSourceFreshness(source, effectiveAsOf);
              return (
                <article key={source.id} className="affiliation-monitor__portal-card">
                  <div className="affiliation-monitor__card-top">
                    <h3>{source.title}</h3>
                    <span className={`affiliation-monitor__badge affiliation-monitor__badge--${freshness.state}`}>
                      {freshness.state === 'current' ? 'Current review' : freshness.state}
                    </span>
                  </div>
                  <p>{source.scopeNote}</p>
                  <dl className="affiliation-monitor__meta-list">
                    <div>
                      <dt>Jurisdiction</dt>
                      <dd>{source.jurisdiction}</dd>
                    </div>
                    <div>
                      <dt>Authority</dt>
                      <dd>{source.authorityLevel}</dd>
                    </div>
                    <div>
                      <dt>Published / Effective</dt>
                      <dd>
                        {source.publicationDate || 'Portal root (rolling)'} / {source.effectiveDate || 'See active circular'}
                      </dd>
                    </div>
                    <div>
                      <dt>Last verified</dt>
                      <dd>{source.lastVerifiedAt}</dd>
                    </div>
                  </dl>
                  <a
                    href={source.canonicalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="affiliation-monitor__ext-link"
                  >
                    Open {source.issuingAuthority}
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </div>
        </section>

        <section className="affiliation-monitor__section" aria-labelledby="monitor-health-heading">
          <h2 id="monitor-health-heading">Editorial Review &amp; Source Health Summary</h2>
          <div className="affiliation-monitor__stats-grid" role="region" aria-label="Registry summary metrics">
            <div className="affiliation-monitor__stat">
              <span className="affiliation-monitor__stat-value">{health.total}</span>
              <span className="affiliation-monitor__stat-label">Indexed campuses</span>
            </div>
            <div className="affiliation-monitor__stat">
              <span className="affiliation-monitor__stat-value">{health.finalAffiliated}</span>
              <span className="affiliation-monitor__stat-label">Final affiliation</span>
            </div>
            <div className="affiliation-monitor__stat">
              <span className="affiliation-monitor__stat-value">{health.provisional}</span>
              <span className="affiliation-monitor__stat-label">Provisional only</span>
            </div>
            <div className="affiliation-monitor__stat affiliation-monitor__stat--alert">
              <span className="affiliation-monitor__stat-value">{health.missingRenewals}</span>
              <span className="affiliation-monitor__stat-label">Missing renewals</span>
            </div>
            <div className="affiliation-monitor__stat affiliation-monitor__stat--alert">
              <span className="affiliation-monitor__stat-value">{health.conflicts}</span>
              <span className="affiliation-monitor__stat-label">Conflicting listings</span>
            </div>
            <div className="affiliation-monitor__stat affiliation-monitor__stat--warn">
              <span className="affiliation-monitor__stat-value">{health.staleCount}</span>
              <span className="affiliation-monitor__stat-label">Stale verification</span>
            </div>
            <div className="affiliation-monitor__stat affiliation-monitor__stat--warn">
              <span className="affiliation-monitor__stat-value">{health.brokenLinks}</span>
              <span className="affiliation-monitor__stat-label">Broken links</span>
            </div>
            <div className="affiliation-monitor__stat">
              <span className="affiliation-monitor__stat-value">{health.midSessionOrders}</span>
              <span className="affiliation-monitor__stat-label">Mid-session orders</span>
            </div>
          </div>
        </section>

        <section className="affiliation-monitor__section" aria-labelledby="registry-heading">
          <div className="affiliation-monitor__section-head">
            <div>
              <h2 id="registry-heading">Affiliated College &amp; Campus Recognition Registry</h2>
              <p>
                Provisional affiliation and final recognition are shown in separate columns. Search
                supports current names, aliases, former (renamed) names, merged campus units, and
                course codes.
              </p>
            </div>
            <button
              type="button"
              className="affiliation-monitor__mobile-filter-toggle affiliation-monitor__btn affiliation-monitor__btn--secondary"
              aria-expanded={mobileFiltersOpen}
              aria-controls="affiliation-filter-panel"
              onClick={() => setMobileFiltersOpen((open) => !open)}
            >
              <Filter size={15} aria-hidden="true" />
              {mobileFiltersOpen ? 'Hide filters' : 'Show filters'}
            </button>
          </div>

          <div
            id="affiliation-filter-panel"
            className={`affiliation-monitor__filters${mobileFiltersOpen ? ' affiliation-monitor__filters--open' : ''}`}
            role="search"
            aria-label="Filter affiliated institutions"
          >
            <label className="affiliation-monitor__field affiliation-monitor__field--wide">
              <span>Search college, alias, former name, campus, or course</span>
              <span className="affiliation-monitor__search-box">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  value={filters.query}
                  onChange={(e) => updateFilter('query', e.target.value)}
                  placeholder="e.g., Old City Arts, Harbour Commerce, BTECH-CSE"
                />
              </span>
            </label>

            <label className="affiliation-monitor__field">
              <span>Jurisdiction</span>
              <select
                value={filters.jurisdiction}
                onChange={(e) => updateFilter('jurisdiction', e.target.value)}
              >
                <option value="all">All jurisdictions</option>
                {filterOptions.jurisdictions.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>University</span>
              <select
                value={filters.university}
                onChange={(e) => updateFilter('university', e.target.value)}
              >
                <option value="all">All universities</option>
                {filterOptions.universities.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>District</span>
              <select
                value={filters.district}
                onChange={(e) => updateFilter('district', e.target.value)}
              >
                <option value="all">All districts</option>
                {filterOptions.districts.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>Campus</span>
              <select
                value={filters.campus}
                onChange={(e) => updateFilter('campus', e.target.value)}
              >
                <option value="all">All campuses</option>
                {filterOptions.campuses.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>Affiliation status</span>
              <select
                value={filters.affiliationStatus}
                onChange={(e) => updateFilter('affiliationStatus', e.target.value)}
              >
                <option value="all">All affiliation states</option>
                {AFFILIATION_STATUS_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>Final recognition status</span>
              <select
                value={filters.recognitionStatus}
                onChange={(e) => updateFilter('recognitionStatus', e.target.value)}
              >
                <option value="all">All recognition states</option>
                {RECOGNITION_STATUS_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>Academic session</span>
              <select
                value={filters.session}
                onChange={(e) => updateFilter('session', e.target.value)}
              >
                <option value="all">All sessions</option>
                {ACADEMIC_SESSIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>

            <label className="affiliation-monitor__field">
              <span>Source freshness</span>
              <select
                value={filters.sourceState}
                onChange={(e) => updateFilter('sourceState', e.target.value)}
              >
                <option value="all">All freshness states</option>
                <option value="current">Current review</option>
                <option value="stale">Stale (&gt; {AFFILIATION_SOURCE_REVIEW_DAYS} days)</option>
                <option value="unknown">Unknown / Missing date</option>
                <option value="future-dated">Future-dated</option>
              </select>
            </label>

            <div className="affiliation-monitor__filter-actions">
              <label className="affiliation-monitor__checkbox">
                <input
                  type="checkbox"
                  checked={filters.flaggedOnly}
                  onChange={(e) => updateFilter('flaggedOnly', e.target.checked)}
                />
                <span>Flagged for editorial review only</span>
              </label>
              <button
                type="button"
                className="affiliation-monitor__btn affiliation-monitor__btn--secondary"
                onClick={resetFilters}
              >
                <RotateCcw size={14} aria-hidden="true" />
                Reset filters
              </button>
            </div>
          </div>

          {jurisdictionNotice && (
            <p className="affiliation-monitor__jurisdiction-note" role="status">
              <strong>Jurisdiction coverage ({jurisdictionNotice.jurisdiction}):</strong>{' '}
              {jurisdictionNotice.explanation}
            </p>
          )}

          {loadState === 'loading' && (
            <LoadingState
              title="Loading affiliation records"
              message="Retrieving university affiliation orders and validating source metadata..."
            />
          )}

          {loadState === 'error' && (
            <ErrorState
              title="Unable to retrieve affiliation source"
              message={loadError}
              retryCount={retryCount}
              maxRetries={3}
              onRetry={() => executeLoad(true)}
            />
          )}

          {loadState === 'empty' && (
            <EmptyState
              title="No affiliation records loaded"
              message="The source feed returned zero valid institution records. Check the authoritative university portals above."
              actionLabel={loadData ? 'Retry feed' : ''}
              onAction={loadData ? () => executeLoad(true) : null}
            />
          )}

          {loadState === 'ready' && filteredInstitutions.length === 0 && (
            <EmptyState
              title="No institutions match these filters"
              message="Try clearing search keywords or resetting filters to inspect all indexed campuses."
              actionLabel="Reset filters"
              onAction={resetFilters}
            />
          )}

          {loadState === 'ready' && filteredInstitutions.length > 0 && (
            <>
              <p className="affiliation-monitor__result-count" role="status" aria-live="polite">
                Showing {filteredInstitutions.length} of {institutions.length} indexed campus record{institutions.length === 1 ? '' : 's'}.
              </p>
              <div
                className="affiliation-monitor__table-wrap"
                role="region"
                aria-label="Affiliated college recognition table"
                tabIndex={0}
              >
                <table className="affiliation-monitor__table">
                  <caption>
                    University affiliated colleges separating provisional affiliation from final recognition, with order dates, link health, and editorial flags
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Institution, Aliases &amp; Campus</th>
                      <th scope="col">University / District</th>
                      <th scope="col">Affiliation Status &amp; Period</th>
                      <th scope="col">Final Recognition Status</th>
                      <th scope="col">Approved Courses &amp; Intake</th>
                      <th scope="col">Active Order &amp; Dates</th>
                      <th scope="col">Editorial Flags &amp; Link Health</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInstitutions.map((item) => {
                      const flags = detectEditorialFlags(item, effectiveAsOf);
                      const linkHealth = assessInstitutionLinkHealth(item.linkHealth);
                      const freshness = assessSourceFreshness(item, effectiveAsOf);
                      const portal = portalFor(item.authoritativePortalId);
                      const isIllustrative = item.dataOrigin === 'illustrative-fixture';

                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="affiliation-monitor__inst-name">{item.name}</div>
                            <div className="affiliation-monitor__sub">
                              Campus: {item.campusName} ({item.campusCode || 'no code'})
                            </div>
                            {Array.isArray(item.aliases) && item.aliases.length > 0 && (
                              <div className="affiliation-monitor__sub">
                                Aliases: {item.aliases.join(', ')}
                              </div>
                            )}
                            {Array.isArray(item.mergedFrom) && item.mergedFrom.length > 0 && (
                              <div className="affiliation-monitor__lineage">
                                Merged from: {item.mergedFrom.map((m) => m.name).join(' + ')}
                              </div>
                            )}
                            {isIllustrative && (
                              <span className="affiliation-monitor__badge affiliation-monitor__badge--sample">
                                Illustrative fixture
                              </span>
                            )}
                          </td>
                          <td>
                            <div>{item.university}</div>
                            <div className="affiliation-monitor__sub">{item.district}</div>
                            <div className="affiliation-monitor__sub">{item.jurisdiction}</div>
                          </td>
                          <td>
                            <span className={`affiliation-monitor__badge affiliation-monitor__badge--aff-${item.affiliationStatus}`}>
                              {labelFor(AFFILIATION_STATUS_TYPES, item.affiliationStatus)}
                            </span>
                            <div className="affiliation-monitor__sub">
                              Period: {item.affiliationPeriodStart || '—'} to {item.affiliationPeriodEnd || '—'}
                            </div>
                          </td>
                          <td>
                            <span className={`affiliation-monitor__badge affiliation-monitor__badge--rec-${item.recognitionStatus}`}>
                              {labelFor(RECOGNITION_STATUS_TYPES, item.recognitionStatus)}
                            </span>
                          </td>
                          <td>
                            <ul className="affiliation-monitor__course-list">
                              {(item.courses || []).map((course) => (
                                <li key={`${item.id}-${course.code}`}>
                                  <strong>{course.code}</strong>: {course.approvedIntake} seats
                                  {course.previousIntake !== undefined && course.previousIntake !== course.approvedIntake && (
                                    <span className="affiliation-monitor__sub">
                                      {' '}(was {course.previousIntake})
                                    </span>
                                  )}
                                  {course.isMidSession && (
                                    <span className="affiliation-monitor__tag-inline">Mid-session</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </td>
                          <td>
                            <div><strong>{item.activeOrder?.orderRef}</strong></div>
                            <div className="affiliation-monitor__sub">
                              Published: {item.activeOrder?.publicationDate || '—'}
                            </div>
                            <div className="affiliation-monitor__sub">
                              Effective: {item.activeOrder?.effectiveDate || '—'} ({item.activeOrder?.effectiveSession})
                            </div>
                            <div className="affiliation-monitor__sub">
                              Verified: {item.lastVerifiedAt}{' '}
                              <span className={`affiliation-monitor__fresh-text affiliation-monitor__fresh-text--${freshness.state}`}>
                                ({freshness.state})
                              </span>
                            </div>
                            {item.activeOrder?.orderUrl && (
                              <a
                                href={item.activeOrder.orderUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="affiliation-monitor__ext-link"
                              >
                                {isIllustrative ? 'Sample order ref' : 'View order'}
                                <ExternalLink size={12} aria-hidden="true" />
                              </a>
                            )}
                            {portal && (
                              <div>
                                <a
                                  href={portal.canonicalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="affiliation-monitor__ext-link"
                                >
                                  Verify on {portal.issuingAuthority}
                                  <ExternalLink size={12} aria-hidden="true" />
                                </a>
                              </div>
                            )}
                          </td>
                          <td>
                            <div className="affiliation-monitor__flag-stack">
                              <span
                                className={`affiliation-monitor__badge ${linkHealth.isBroken ? 'affiliation-monitor__badge--high' : 'affiliation-monitor__badge--current'}`}
                              >
                                {linkHealth.isBroken && <Link2Off size={12} aria-hidden="true" />}
                                Link: {linkHealth.label}
                                {linkHealth.httpStatus ? ` (${linkHealth.httpStatus})` : ''}
                              </span>
                              {flags.map((flag) => (
                                <span
                                  key={`${item.id}-${flag.code}`}
                                  className={`affiliation-monitor__badge affiliation-monitor__badge--${flag.severity}`}
                                >
                                  {flag.label}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td>
                            <div className="affiliation-monitor__row-actions">
                              <button
                                type="button"
                                className="affiliation-monitor__btn affiliation-monitor__btn--small"
                                onClick={(e) => openDetails(item.id, e.currentTarget)}
                                aria-label={`View details and version history for ${item.name}`}
                              >
                                <History size={14} aria-hidden="true" />
                                History &amp; Details
                              </button>
                              <button
                                type="button"
                                className="affiliation-monitor__btn affiliation-monitor__btn--secondary affiliation-monitor__btn--small"
                                onClick={() => prefillCorrectionFor(item.id)}
                                aria-label={`Request correction for ${item.name}`}
                              >
                                Flag correction
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {selectedInstitution && (
            <article
              className="affiliation-monitor__detail-panel"
              aria-labelledby="selected-institution-heading"
            >
              <div className="affiliation-monitor__section-head">
                <div>
                  <h3 id="selected-institution-heading" ref={detailHeadingRef} tabIndex={-1}>
                    {selectedInstitution.name} — Record History &amp; Course Orders
                  </h3>
                  <p className="affiliation-monitor__sub">
                    Campus: {selectedInstitution.campusName} ({selectedInstitution.campusCode || '—'}) ·
                    Version {selectedInstitution.version} · Last verified {selectedInstitution.lastVerifiedAt}
                  </p>
                </div>
                <button
                  type="button"
                  className="affiliation-monitor__btn affiliation-monitor__btn--secondary"
                  onClick={closeDetails}
                >
                  Close details
                </button>
              </div>

              {selectedInstitution.publicListingConflict && (
                <div className="affiliation-monitor__banner affiliation-monitor__banner--warning" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <span>
                    <strong>Conflicting public listing flagged:</strong>{' '}
                    {selectedInstitution.publicListingConflict.summary} (Order intake:{' '}
                    {selectedInstitution.publicListingConflict.orderIntake}; listed intake:{' '}
                    {selectedInstitution.publicListingConflict.listedIntake}).
                  </span>
                </div>
              )}

              {Array.isArray(selectedInstitution.formerNames) && selectedInstitution.formerNames.length > 0 && (
                <p className="affiliation-monitor__sub">
                  <strong>Former / renamed names:</strong>{' '}
                  {selectedInstitution.formerNames
                    .map((entry) => `${entry.name} (changed ${entry.changedAt}: ${entry.reason})`)
                    .join('; ')}
                </p>
              )}

              <h4>Course-level Intake Breakdown</h4>
              <div className="affiliation-monitor__table-wrap" tabIndex={0}>
                <table className="affiliation-monitor__table">
                  <caption>Course approval and intake details for {selectedInstitution.name}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Course</th>
                      <th scope="col">Change Type</th>
                      <th scope="col">Previous Intake</th>
                      <th scope="col">Approved Intake</th>
                      <th scope="col">Session &amp; Effective Date</th>
                      <th scope="col">Order Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedInstitution.courses || []).map((course) => (
                      <tr key={`${selectedInstitution.id}-detail-${course.code}`}>
                        <td><strong>{course.name}</strong> ({course.code})</td>
                        <td>
                          {labelFor(COURSE_CHANGE_TYPES, course.changeType)}
                          {course.isMidSession && <span className="affiliation-monitor__tag-inline">Mid-session</span>}
                        </td>
                        <td>{course.previousIntake ?? '—'}</td>
                        <td>{course.approvedIntake}</td>
                        <td>{course.effectiveSession} · {course.effectiveDate || '—'}</td>
                        <td>
                          {course.orderRef} (pub. {course.publicationDate || '—'})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h4>Dated Version History</h4>
              <ol className="affiliation-monitor__timeline">
                {selectedHistory.map((entry) => (
                  <li key={`${selectedInstitution.id}-v${entry.version}`}>
                    <div className="affiliation-monitor__timeline-head">
                      <strong>Version {entry.version}</strong> · {entry.changedAt || 'Date missing'} ·{' '}
                      <code>{entry.orderRef}</code>
                      {entry.statusChanged && (
                        <span className="affiliation-monitor__badge affiliation-monitor__badge--high">
                          Status changed
                        </span>
                      )}
                    </div>
                    <p>{entry.note}</p>
                    <p className="affiliation-monitor__sub">
                      Affiliation: {labelFor(AFFILIATION_STATUS_TYPES, entry.affiliationStatus)} ·
                      Recognition: {labelFor(RECOGNITION_STATUS_TYPES, entry.recognitionStatus)}
                    </p>
                  </li>
                ))}
              </ol>
            </article>
          )}
        </section>

        <section className="affiliation-monitor__section" aria-labelledby="course-changes-heading">
          <h2 id="course-changes-heading">Course-Level Changes &amp; Effective Academic Sessions</h2>
          <div className="affiliation-monitor__inline-controls">
            <label className="affiliation-monitor__field">
              <span>Session</span>
              <select value={changeSession} onChange={(e) => setChangeSession(e.target.value)}>
                <option value="all">All sessions</option>
                {ACADEMIC_SESSIONS.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="affiliation-monitor__field">
              <span>Change type</span>
              <select value={changeType} onChange={(e) => setChangeType(e.target.value)}>
                <option value="all">All change types</option>
                {COURSE_CHANGE_TYPES.map((item) => (
                  <option key={item.id} value={item.id}>{item.label}</option>
                ))}
              </select>
            </label>
            <label className="affiliation-monitor__checkbox">
              <input
                type="checkbox"
                checked={midSessionOnly}
                onChange={(e) => setMidSessionOnly(e.target.checked)}
              />
              <span>Mid-session orders only</span>
            </label>
          </div>

          {courseChanges.length === 0 ? (
            <EmptyState
              compact
              title="No course changes match these filters"
              message="Adjust the session, change type, or institution filters above."
            />
          ) : (
            <div className="affiliation-monitor__table-wrap" tabIndex={0}>
              <table className="affiliation-monitor__table">
                <caption>Course intake changes and effective academic sessions</caption>
                <thead>
                  <tr>
                    <th scope="col">Course</th>
                    <th scope="col">Institution / Campus</th>
                    <th scope="col">Change</th>
                    <th scope="col">Intake Delta</th>
                    <th scope="col">Session &amp; Effective Date</th>
                    <th scope="col">Order &amp; Publication</th>
                  </tr>
                </thead>
                <tbody>
                  {courseChanges.map((row) => (
                    <tr key={`${row.institutionId}-${row.courseCode}-${row.effectiveSession}`}>
                      <td><strong>{row.courseName}</strong> ({row.courseCode})</td>
                      <td>{row.institutionName} · {row.campusName}</td>
                      <td>
                        {labelFor(COURSE_CHANGE_TYPES, row.changeType)}
                        {row.isMidSession && <span className="affiliation-monitor__tag-inline">Mid-session</span>}
                      </td>
                      <td>
                        {row.previousIntake ?? '—'} → {row.approvedIntake} ({formatDelta(row.delta)})
                      </td>
                      <td>{row.effectiveSession} · {row.effectiveDate || '—'}</td>
                      <td>{row.orderRef} (pub. {row.publicationDate || '—'})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="affiliation-monitor__section" aria-labelledby="checklist-heading">
          <div className="affiliation-monitor__section-head">
            <div>
              <h2 id="checklist-heading">
                <CheckSquare size={20} aria-hidden="true" /> Student Pre-Admission Recognition Checklist
              </h2>
              <p>Use this checklist to confirm recognition status before taking admission.</p>
            </div>
            <div className="affiliation-monitor__checklist-meta">
              <span role="status" aria-live="polite">
                {completedChecklistCount} / {STUDENT_VERIFICATION_CHECKLIST.length} checked
              </span>
              <button
                type="button"
                className="affiliation-monitor__btn affiliation-monitor__btn--secondary affiliation-monitor__btn--small"
                onClick={() => setCheckedItems({})}
              >
                Reset checklist
              </button>
            </div>
          </div>
          <ul className="affiliation-monitor__checklist">
            {STUDENT_VERIFICATION_CHECKLIST.map((item) => (
              <li key={item.id}>
                <label className="affiliation-monitor__checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(checkedItems[item.id])}
                    onChange={() =>
                      setCheckedItems((current) => ({ ...current, [item.id]: !current[item.id] }))
                    }
                  />
                  <span>
                    <strong>{item.category}:</strong> {item.label}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>

        <section className="affiliation-monitor__section" aria-labelledby="affiliation-correction-heading">
          <h2 id="affiliation-correction-heading">
            <FileText size={20} aria-hidden="true" /> Submit a Correction Request Draft
          </h2>
          <p>
            Found an amended order, renamed college, missing renewal, or broken URL? Prepare a
            source-backed correction summary locally. Personal data (names, student roll numbers,
            emails, phone numbers, Aadhaar, credentials) must never be entered in public correction logs.
          </p>

          <form className="affiliation-monitor__form" onSubmit={handleCorrectionSubmit} noValidate>
            <div className="affiliation-monitor__form-grid">
              <label className="affiliation-monitor__field">
                <span>Institution</span>
                <select
                  value={correction.institutionId}
                  onChange={(e) => setCorrection((c) => ({ ...c, institutionId: e.target.value }))}
                >
                  <option value="">Select institution</option>
                  {institutions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.campusName})
                    </option>
                  ))}
                </select>
              </label>

              <label className="affiliation-monitor__field">
                <span>Issue category</span>
                <select
                  value={correction.issueType}
                  onChange={(e) => setCorrection((c) => ({ ...c, issueType: e.target.value }))}
                >
                  {CORRECTION_ISSUE_TYPES.map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
                </select>
              </label>

              <label className="affiliation-monitor__field">
                <span>Official supporting source URL (HTTPS required)</span>
                <input
                  type="url"
                  value={correction.officialSourceUrl}
                  onChange={(e) => setCorrection((c) => ({ ...c, officialSourceUrl: e.target.value }))}
                  placeholder="https://www.ugc.gov.in/..."
                />
              </label>

              <label className="affiliation-monitor__field">
                <span>Order reference (optional)</span>
                <input
                  type="text"
                  value={correction.orderRef}
                  onChange={(e) => setCorrection((c) => ({ ...c, orderRef: e.target.value }))}
                  placeholder="e.g., AFF-2026-041"
                />
              </label>

              <label className="affiliation-monitor__field">
                <span>Order publication date (optional)</span>
                <input
                  type="date"
                  value={correction.orderDate}
                  onChange={(e) => setCorrection((c) => ({ ...c, orderDate: e.target.value }))}
                />
              </label>
            </div>

            <label className="affiliation-monitor__field">
              <span>Factual discrepancy summary (no personal information)</span>
              <textarea
                rows={4}
                value={correction.summary}
                onChange={(e) => setCorrection((c) => ({ ...c, summary: e.target.value }))}
                placeholder="State which course, intake, affiliation period, or URL differs from the official order."
              />
            </label>

            {sensitiveInCorrection && (
              <div className="affiliation-monitor__banner affiliation-monitor__banner--warning" role="alert">
                <AlertTriangle size={18} aria-hidden="true" />
                <span>
                  Personal identifier or contact detail detected. Remove it before preparing a public
                  correction draft.
                </span>
              </div>
            )}

            {correctionErrors.length > 0 && (
              <div className="affiliation-monitor__error-box" role="alert">
                <strong>Please fix the following:</strong>
                <ul>
                  {correctionErrors.map((err) => (
                    <li key={err}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="affiliation-monitor__form-actions">
              <button type="submit" className="affiliation-monitor__btn">
                Build redacted correction draft
              </button>
              <button
                type="button"
                className="affiliation-monitor__btn affiliation-monitor__btn--secondary"
                onClick={() => {
                  setCorrection(INITIAL_CORRECTION);
                  setCorrectionErrors([]);
                  setCorrectionDraftText('');
                  setCorrectionFeedback('');
                }}
              >
                Clear draft
              </button>
            </div>
          </form>

          {correctionFeedback && (
            <p className="affiliation-monitor__feedback" role="status" aria-live="polite">
              {correctionFeedback}
            </p>
          )}

          {correctionDraftText && (
            <div className="affiliation-monitor__summary-box">
              <label className="affiliation-monitor__field">
                <span>Review drafted correction summary (unsent)</span>
                <textarea
                  rows={10}
                  readOnly
                  value={correctionDraftText}
                />
              </label>
              <div className="affiliation-monitor__form-actions">
                <button
                  type="button"
                  className="affiliation-monitor__btn"
                  onClick={handleDownloadCorrection}
                >
                  Download redacted draft
                </button>
                <button
                  type="button"
                  className="affiliation-monitor__btn affiliation-monitor__btn--secondary"
                  onClick={() => window.print()}
                >
                  <Printer size={15} aria-hidden="true" />
                  Print summary
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
