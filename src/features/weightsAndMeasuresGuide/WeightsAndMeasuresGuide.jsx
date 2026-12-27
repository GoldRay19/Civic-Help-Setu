import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileSearch,
  History,
  Info,
  Printer,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  AUTHORIZED_OFFICER_CHECKS,
  EMAAP_LOOKUP_CATEGORIES,
  GUIDE_METADATA,
  INSTRUMENT_CLASSES,
  PACKAGED_COMMODITY_DECLARATIONS,
  PREPARATION_CHECKLIST_ITEMS,
  fetchMetrologyGuideData,
} from './data';
import {
  buildConsumerObservationNote,
  buildPrintableChecklistText,
  detectAccusatoryLanguage,
  evaluateStaleness,
  filterCampRecords,
  filterInstrumentClasses,
  isSafeHttpUrl,
  parseCampRecord,
  validateCertificateReference,
} from './engine';
import './styles.css';

const TABS = [
  { id: 'schedules', label: 'Camp Schedules' },
  { id: 'instruments', label: 'Instruments & Fees' },
  { id: 'checklist', label: 'Print Checklist' },
  { id: 'lookup', label: 'Certificate Lookup' },
  { id: 'officer', label: 'Officer Verification' },
  { id: 'consumer', label: 'Consumer Guide' },
];

const STATUS_META = {
  scheduled: { label: 'Scheduled (Example)', tone: 'info' },
  amended: { label: 'Amended', tone: 'warn' },
  superseded: { label: 'Superseded', tone: 'muted' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

function formatSafeLink(url, label) {
  if (!isSafeHttpUrl(url)) return <span>{label || 'Official URL unavailable'}</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="wm-ext-link">
      {label || url}
      <ExternalLink size={14} aria-hidden="true" />
      <span className="wm-sr-only"> (opens in new tab)</span>
    </a>
  );
}

export default function WeightsAndMeasuresGuide({
  loader = fetchMetrologyGuideData,
  initialReferenceDate = GUIDE_METADATA.referenceDate,
}) {
  const [activeTab, setActiveTab] = useState('schedules');
  const [plainLanguage, setPlainLanguage] = useState(false);

  // Source retrieval state: loading | ready | unavailable | error
  const [loadState, setLoadState] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [sourceMessage, setSourceMessage] = useState('');
  const [sources, setSources] = useState([]);
  const [states, setStates] = useState([]);
  const [rawCamps, setRawCamps] = useState([]);
  const [referenceDate, setReferenceDate] = useState(initialReferenceDate);

  // Jurisdiction & Schedule filters
  const [selectedStateCode, setSelectedStateCode] = useState('MH');
  const [campStateFilter, setCampStateFilter] = useState('all');
  const [campDistrictFilter, setCampDistrictFilter] = useState('all');
  const [campAuthorityFilter, setCampAuthorityFilter] = useState('all');
  const [campInstrumentFilter, setCampInstrumentFilter] = useState('all');
  const [campStatusFilter, setCampStatusFilter] = useState('all');
  const [campDateWindow, setCampDateWindow] = useState('all');
  const [campQuery, setCampQuery] = useState('');
  const [includeCancelled, setIncludeCancelled] = useState(true);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);
  const [includeStale, setIncludeStale] = useState(true);
  const [expandedHistoryIds, setExpandedHistoryIds] = useState({});

  // Instrument guide filters
  const [verifiedOnlyInstruments, setVerifiedOnlyInstruments] = useState(false);
  const [instrumentQuery, setInstrumentQuery] = useState('');

  // Trader printable checklist state (session-only React memory)
  const [checklistInstrumentId, setChecklistInstrumentId] = useState('retail-electronic-scale');
  const [checkedChecklistIds, setCheckedChecklistIds] = useState({});
  const [checklistFeedback, setChecklistFeedback] = useState('');

  // Certificate lookup helper state
  const [lookupCategory, setLookupCategory] = useState('model-approval');
  const [lookupReference, setLookupReference] = useState('');
  const [lookupResult, setLookupResult] = useState(null);

  // Consumer guide state (session-only React memory)
  const [complaintType, setComplaintType] = useState('short-measure');
  const [observationDate, setObservationDate] = useState(initialReferenceDate);
  const [locationSummary, setLocationSummary] = useState('');
  const [observationDetails, setObservationDetails] = useState('');
  const [missingDeclarations, setMissingDeclarations] = useState({});
  const [complaintErrors, setComplaintErrors] = useState([]);
  const [complaintNote, setComplaintNote] = useState('');
  const [complaintFeedback, setComplaintFeedback] = useState('');

  // Live screen-reader announcement
  const [announcement, setAnnouncement] = useState('');
  const tabRefs = useRef({});

  const loadData = useCallback(
    async (options = {}) => {
      setLoadState('loading');
      setLoadError('');
      setSourceMessage('');
      try {
        const result = await loader({ delayMs: 0, ...options });
        setSources(Array.isArray(result?.sources) ? result.sources : []);
        setStates(Array.isArray(result?.states) ? result.states : []);
        setRawCamps(Array.isArray(result?.camps) ? result.camps : []);
        if (result?.referenceDate) {
          setReferenceDate(result.referenceDate);
        }
        if (result?.status === 'unavailable') {
          setLoadState('unavailable');
          setSourceMessage(
            result.message ||
              'Live camp schedule source is unavailable. Use the linked official portals directly.',
          );
          setAnnouncement('Live camp schedule source is unavailable. Official portal links remain active.');
          return;
        }
        setLoadState('ready');
        setAnnouncement(
          `Loaded ${(result?.camps || []).length} illustrative camp entries and ${(result?.states || []).length} jurisdiction profiles.`,
        );
      } catch (err) {
        setLoadState('error');
        setLoadError(
          err?.message ||
            'Could not retrieve the Legal Metrology source catalog. Retry or consult official .gov.in portals.',
        );
        setAnnouncement('Failed to load Legal Metrology source data.');
      }
    },
    [loader],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadData();
    })();
    return () => {
      active = false;
    };
  }, [loadData]);

  const parsedCamps = useMemo(() => {
    const idSet = new Set(rawCamps.map((c) => c?.id).filter(Boolean));
    return rawCamps
      .map((rec) =>
        parseCampRecord(rec, {
          referenceDate,
          staleAfterDays: GUIDE_METADATA.staleAfterDays,
          allIds: idSet,
        }),
      )
      .filter(Boolean);
  }, [rawCamps, referenceDate]);

  const districtOptions = useMemo(() => {
    const list = campStateFilter === 'all'
      ? parsedCamps
      : parsedCamps.filter((rec) => rec.stateCode === campStateFilter);
    return Array.from(new Set(list.map((rec) => rec.district))).sort();
  }, [parsedCamps, campStateFilter]);

  const authorityOptions = useMemo(() => {
    const list = campStateFilter === 'all'
      ? parsedCamps
      : parsedCamps.filter((rec) => rec.stateCode === campStateFilter);
    return Array.from(new Set(list.map((rec) => rec.authority))).sort();
  }, [parsedCamps, campStateFilter]);

  const filteredCamps = useMemo(
    () =>
      filterCampRecords(parsedCamps, {
        stateCode: campStateFilter,
        district: campDistrictFilter,
        authority: campAuthorityFilter,
        instrumentClassId: campInstrumentFilter,
        status: campStatusFilter,
        dateWindow: campDateWindow,
        query: campQuery,
        includeCancelled,
        includeSuperseded,
        includeStale,
      }),
    [
      parsedCamps,
      campStateFilter,
      campDistrictFilter,
      campAuthorityFilter,
      campInstrumentFilter,
      campStatusFilter,
      campDateWindow,
      campQuery,
      includeCancelled,
      includeSuperseded,
      includeStale,
    ],
  );

  const staleCampCount = useMemo(
    () => parsedCamps.filter((rec) => rec.isStale).length,
    [parsedCamps],
  );

  const activeStateProfile = useMemo(
    () => states.find((st) => st.stateCode === selectedStateCode) || states[0] || null,
    [states, selectedStateCode],
  );

  const stateStaleness = useMemo(
    () =>
      activeStateProfile
        ? evaluateStaleness(
            activeStateProfile.lastVerifiedDate,
            referenceDate,
            GUIDE_METADATA.staleAfterDays,
          )
        : null,
    [activeStateProfile, referenceDate],
  );

  const visibleInstruments = useMemo(
    () =>
      filterInstrumentClasses(INSTRUMENT_CLASSES, {
        verifiedOnly: verifiedOnlyInstruments,
        query: instrumentQuery,
      }),
    [verifiedOnlyInstruments, instrumentQuery],
  );

  const checklistItems = useMemo(() => {
    if (checklistInstrumentId === 'all') return PREPARATION_CHECKLIST_ITEMS;
    return PREPARATION_CHECKLIST_ITEMS.filter((item) =>
      item.instrumentClassIds.includes(checklistInstrumentId),
    );
  }, [checklistInstrumentId]);

  const selectedChecklistInstrument = useMemo(
    () => INSTRUMENT_CLASSES.find((item) => item.id === checklistInstrumentId) || null,
    [checklistInstrumentId],
  );

  const printableChecklistText = useMemo(
    () =>
      buildPrintableChecklistText({
        stateProfile: activeStateProfile,
        instrumentClassName: selectedChecklistInstrument?.name || 'All Verification Instrument Classes',
        items: checklistItems,
        checkedIds: checkedChecklistIds,
        referenceDate,
      }),
    [
      activeStateProfile,
      selectedChecklistInstrument,
      checklistItems,
      checkedChecklistIds,
      referenceDate,
    ],
  );

  const liveAccusatoryWarnings = useMemo(
    () => detectAccusatoryLanguage(observationDetails),
    [observationDetails],
  );

  const completedChecklistCount = checklistItems.filter((item) => checkedChecklistIds[item.id]).length;

  function resetCampFilters() {
    setCampStateFilter('all');
    setCampDistrictFilter('all');
    setCampAuthorityFilter('all');
    setCampInstrumentFilter('all');
    setCampStatusFilter('all');
    setCampDateWindow('all');
    setCampQuery('');
    setIncludeCancelled(true);
    setIncludeSuperseded(true);
    setIncludeStale(true);
    setAnnouncement('All schedule filters reset.');
  }

  function handleTabKeyDown(event, index) {
    let nextIndex = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex !== null) {
      event.preventDefault();
      const targetTab = TABS[nextIndex];
      setActiveTab(targetTab.id);
      tabRefs.current[targetTab.id]?.focus();
    }
  }

  function toggleHistory(id) {
    setExpandedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function toggleChecklistItem(id) {
    setCheckedChecklistIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handlePrintChecklist() {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
      setChecklistFeedback('Print dialog opened for your trader preparation checklist.');
    } else {
      setChecklistFeedback('Use Download or Copy to print this checklist on your device.');
    }
  }

  async function handleCopyText(text, setter, successMsg) {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setter(successMsg);
        return;
      }
      setter('Clipboard unavailable in this browser. Use Download instead.');
    } catch {
      setter('Could not copy automatically. Use Download instead.');
    }
  }

  function handleDownloadText(filename, text, setter) {
    try {
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      setter(`Downloaded ${filename}.`);
    } catch {
      setter('Download could not be started in this browser.');
    }
  }

  function handleValidateLookup(event) {
    event.preventDefault();
    const result = validateCertificateReference(
      lookupReference,
      activeStateProfile,
      lookupCategory,
    );
    setLookupResult(result);
    setAnnouncement(
      result.ok
        ? 'Reference format validated locally. Check authenticity on the official government portal.'
        : result.error,
    );
  }

  function handleBuildComplaintNote(event) {
    event.preventDefault();
    const missingList = PACKAGED_COMMODITY_DECLARATIONS.filter(
      (item) => missingDeclarations[item.id],
    ).map((item) => item.label);
    const result = buildConsumerObservationNote({
      issueType: complaintType,
      stateProfile: activeStateProfile,
      observationDate,
      referenceDate,
      locationSummary,
      missingDeclarations: missingList,
      details: observationDetails,
    });
    if (!result.ok) {
      setComplaintErrors(result.errors);
      setComplaintNote('');
      setComplaintFeedback('Review the validation alerts before generating your note.');
      return;
    }
    setComplaintErrors([]);
    setComplaintNote(result.note);
    setComplaintFeedback(
      result.accusatoryHits.length > 0
        ? 'Observation note created locally. Consider replacing accusatory wording with neutral facts.'
        : 'Privacy-screened observation note created locally. It has not been submitted anywhere.',
    );
    setAnnouncement('Local consumer observation note generated.');
  }

  return (
    <div className="wm-page">
      <div className="wm-container">
        <nav className="wm-breadcrumb wm-no-print" aria-label="Breadcrumb">
          <Link to="/learn">Learn</Link>
          <span aria-hidden="true">/</span>
          <span>Weights &amp; Measures Verification Guide</span>
        </nav>

        <header className="wm-hero">
          <div className="wm-hero-top">
            <div>
              <p className="wm-eyebrow">
                <Scale size={16} aria-hidden="true" />
                Legal Metrology Public Guide &middot; Issue #{GUIDE_METADATA.issueNumber}
              </p>
              <h1>Public Weights and Measures Verification Camp Schedule and Certificate Lookup Guide</h1>
              <p className="wm-lead">
                {plainLanguage
                  ? 'A simple guide for shopkeepers and buyers to prepare weighing scales for checking, spot real officers, see official portals, and report wrong weights safely.'
                  : 'State-aware public guide covering Legal Metrology verification camps, instrument classes, fee and validity review metadata, authorized officer checks, gated certificate reference lookup, and consumer reporting procedures.'}
              </p>
            </div>
            <div className="wm-hero-controls wm-no-print">
              <label className="wm-toggle">
                <input
                  type="checkbox"
                  checked={plainLanguage}
                  onChange={(e) => setPlainLanguage(e.target.checked)}
                />
                Plain-language mode
              </label>
            </div>
          </div>

          <div className="wm-notice-grid">
            <div className="wm-banner wm-banner-info" role="note">
              <Info size={18} aria-hidden="true" />
              <div>
                <strong>Verified legal framework vs. educational examples:</strong>{' '}
                {GUIDE_METADATA.disclaimer}
              </div>
            </div>
            <div className="wm-banner wm-banner-safe" role="note">
              <ShieldCheck size={18} aria-hidden="true" />
              <div>
                <strong>Privacy &amp; non-collection rule:</strong>{' '}
                {GUIDE_METADATA.privacyNotice}
              </div>
            </div>
          </div>

          <dl className="wm-meta-strip">
            <div>
              <dt>Applicable Law</dt>
              <dd>{GUIDE_METADATA.statute}</dd>
            </div>
            <div>
              <dt>Jurisdiction Scope</dt>
              <dd>{GUIDE_METADATA.jurisdiction}</dd>
            </div>
            <div>
              <dt>Last Verified / Editorial Review</dt>
              <dd>
                {GUIDE_METADATA.lastVerifiedDate} (active reference date: {referenceDate})
              </dd>
            </div>
          </dl>
        </header>

        {/* Active State Selector Bar */}
        <section className="wm-state-bar wm-no-print" aria-label="Jurisdiction selection">
          <div className="wm-state-bar-inner">
            <label htmlFor="wm-active-state">
              Active State / UT Jurisdiction
              <select
                id="wm-active-state"
                value={selectedStateCode}
                onChange={(e) => {
                  setSelectedStateCode(e.target.value);
                  setLookupResult(null);
                  setAnnouncement(`Jurisdiction switched to ${e.target.value}.`);
                }}
              >
                {states.map((st) => (
                  <option key={st.stateCode} value={st.stateCode}>
                    {st.stateName}
                  </option>
                ))}
                {states.length === 0 && <option value="MH">Maharashtra</option>}
              </select>
            </label>
            {activeStateProfile && (
              <div className="wm-state-summary">
                <strong>{activeStateProfile.authorityName}</strong>
                <span>
                  {formatSafeLink(
                    activeStateProfile.officialPortalUrl,
                    activeStateProfile.officialPortalLabel,
                  )}
                </span>
              </div>
            )}
          </div>
          {stateStaleness?.isStale && (
            <div className="wm-banner wm-banner-warn" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>
                <strong>Stale jurisdiction review:</strong> {stateStaleness.reason} Confirm rules
                and fee slabs directly on the official portal.
              </span>
            </div>
          )}
        </section>

        {/* Data Resilience / Status Bar */}
        <div className="wm-sr-only" role="status" aria-live="polite">
          {announcement}
        </div>

        {loadState === 'loading' && (
          <section className="wm-panel wm-state-card" aria-busy="true" aria-live="polite">
            <RefreshCw size={20} className="wm-spin" aria-hidden="true" />
            <p>Loading official Legal Metrology source registry and jurisdiction profiles&hellip;</p>
          </section>
        )}

        {loadState === 'error' && (
          <section className="wm-panel wm-banner wm-banner-danger" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <h2>Unable to load camp source registry</h2>
              <p>{loadError}</p>
              <div className="wm-actions">
                <button type="button" onClick={() => loadData({ simulateError: false })}>
                  Retry loading sources
                </button>
                {formatSafeLink(
                  'https://consumeraffairs.gov.in',
                  'Open DoCA Legal Metrology Portal',
                )}
              </div>
            </div>
          </section>
        )}

        {loadState === 'unavailable' && (
          <section className="wm-panel wm-banner wm-banner-warn" role="alert">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <h2>Official camp schedule feed unavailable</h2>
              <p>{sourceMessage}</p>
              <div className="wm-actions">
                <button type="button" onClick={() => loadData()}>
                  Check source again
                </button>
                {formatSafeLink('https://emaap.gov.in', 'Open eMaap National Portal')}
              </div>
            </div>
          </section>
        )}

        {/* Primary Tab Navigation */}
        <div className="wm-tablist wm-no-print" role="tablist" aria-label="Guide sections">
          {TABS.map((tab, index) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`wm-tab-${tab.id}`}
              aria-selected={activeTab === tab.id}
              aria-controls={`wm-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`wm-tab ${activeTab === tab.id ? 'wm-tab-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, index)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: Camp Schedules */}
        <section
          id="wm-panel-schedules"
          role="tabpanel"
          aria-labelledby="wm-tab-schedules"
          hidden={activeTab !== 'schedules'}
          className="wm-panel"
        >
          <div className="wm-section-head">
            <div>
              <h2>Verification Camp Schedule Index (District &amp; Authority)</h2>
              <p className="wm-muted">
                {plainLanguage
                  ? 'Search sample camp entries below to learn how scheduled, changed, replaced, cancelled, and old notices look. Always check the real official portal before travelling.'
                  : 'All records shown here are labelled educational examples illustrating district indexing, amendment history, superseded notices, cancellations, and automatic staleness warnings. Live camp feeds are not automatically connected.'}
              </p>
            </div>
            <div className="wm-demo-state-controls wm-no-print">
              <button
                type="button"
                className="wm-btn-secondary"
                onClick={() => loadData({ simulateStale: true })}
              >
                Preview stale snapshot
              </button>
              <button
                type="button"
                className="wm-btn-secondary"
                onClick={() => loadData({ simulateUnavailable: true })}
              >
                Preview unavailable source
              </button>
              <button
                type="button"
                className="wm-btn-secondary"
                onClick={() => loadData({ simulateError: true })}
              >
                Preview load error
              </button>
              <button
                type="button"
                className="wm-btn-ghost"
                onClick={() => loadData()}
              >
                Reset source
              </button>
            </div>
          </div>

          {activeStateProfile && activeStateProfile.campIndexStatus !== 'live' && (
            <div className="wm-banner wm-banner-warn" role="note">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>
                  No live camp feed for {activeStateProfile.stateName} (
                  {activeStateProfile.campIndexStatus}):
                </strong>{' '}
                {activeStateProfile.campIndexNote}
              </div>
            </div>
          )}

          {staleCampCount > 0 && loadState === 'ready' && (
            <div className="wm-banner wm-banner-warn" role="note">
              <History size={18} aria-hidden="true" />
              <div>
                <strong>Stale-data check active:</strong> {staleCampCount} illustrative{' '}
                {staleCampCount === 1 ? 'record exceeds' : 'records exceed'} the{' '}
                {GUIDE_METADATA.staleAfterDays}-day review threshold as of {referenceDate} and{' '}
                {staleCampCount === 1 ? 'is' : 'are'} visibly flagged below.
              </div>
            </div>
          )}

          <form
            className="wm-filter-grid wm-no-print"
            onSubmit={(e) => e.preventDefault()}
            aria-label="Filter verification camp schedules"
          >
            <label>
              Search keyword
              <input
                type="search"
                value={campQuery}
                onChange={(e) => setCampQuery(e.target.value)}
                placeholder="District, authority, status..."
              />
            </label>
            <label>
              State / UT
              <select
                value={campStateFilter}
                onChange={(e) => {
                  setCampStateFilter(e.target.value);
                  setCampDistrictFilter('all');
                  setCampAuthorityFilter('all');
                }}
              >
                <option value="all">All states</option>
                {states.map((st) => (
                  <option key={st.stateCode} value={st.stateCode}>
                    {st.stateName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              District
              <select
                value={campDistrictFilter}
                onChange={(e) => setCampDistrictFilter(e.target.value)}
              >
                <option value="all">All districts</option>
                {districtOptions.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Authority
              <select
                value={campAuthorityFilter}
                onChange={(e) => setCampAuthorityFilter(e.target.value)}
              >
                <option value="all">All authorities</option>
                {authorityOptions.map((auth) => (
                  <option key={auth} value={auth}>
                    {auth}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Instrument class
              <select
                value={campInstrumentFilter}
                onChange={(e) => setCampInstrumentFilter(e.target.value)}
              >
                <option value="all">All instruments</option>
                {INSTRUMENT_CLASSES.filter((ic) => ic.verificationRequired).map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select
                value={campStatusFilter}
                onChange={(e) => setCampStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="amended">Amended</option>
                <option value="superseded">Superseded</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
            <label>
              Date window
              <select
                value={campDateWindow}
                onChange={(e) => setCampDateWindow(e.target.value)}
              >
                <option value="all">All dates</option>
                <option value="upcoming-30">Next 30 days</option>
                <option value="upcoming-all">Upcoming (from {referenceDate})</option>
                <option value="past">Past dates</option>
              </select>
            </label>
          </form>

          <div className="wm-checkbox-row wm-no-print">
            <label>
              <input
                type="checkbox"
                checked={includeCancelled}
                onChange={(e) => setIncludeCancelled(e.target.checked)}
              />
              Show cancelled camps
            </label>
            <label>
              <input
                type="checkbox"
                checked={includeSuperseded}
                onChange={(e) => setIncludeSuperseded(e.target.checked)}
              />
              Show superseded notices
            </label>
            <label>
              <input
                type="checkbox"
                checked={includeStale}
                onChange={(e) => setIncludeStale(e.target.checked)}
              />
              Show stale records (&gt;{GUIDE_METADATA.staleAfterDays} days)
            </label>
            <button type="button" className="wm-btn-ghost" onClick={resetCampFilters}>
              Reset filters
            </button>
          </div>

          <p className="wm-result-count" aria-live="polite">
            Showing {filteredCamps.length} of {parsedCamps.length} schedule entries
          </p>

          {filteredCamps.length === 0 ? (
            <div className="wm-empty-state">
              <h3>No matching camp schedule records</h3>
              <p>
                {loadState === 'unavailable'
                  ? 'No local camp records are available while the source is offline. Use the official state portal links instead.'
                  : 'Try clearing one or more filters or showing cancelled/superseded/stale notices.'}
              </p>
              <button type="button" onClick={resetCampFilters}>
                Reset filters
              </button>
            </div>
          ) : (
            <div className="wm-card-list">
              {filteredCamps.map((camp) => {
                const statusInfo = STATUS_META[camp.status] || STATUS_META.scheduled;
                const expanded = Boolean(expandedHistoryIds[camp.id]);
                return (
                  <article
                    key={camp.id}
                    className={`wm-card wm-card-${statusInfo.tone} ${camp.isStale ? 'wm-card-stale' : ''}`}
                  >
                    <div className="wm-card-head">
                      <div className="wm-badge-row">
                        <span className="wm-badge wm-badge-example">
                          Educational Example &middot; Not Live
                        </span>
                        <span className={`wm-badge wm-badge-${statusInfo.tone}`}>
                          {statusInfo.label}
                        </span>
                        {camp.isStale && (
                          <span className="wm-badge wm-badge-warn">
                            Stale &middot; Review Required
                          </span>
                        )}
                        <span className="wm-badge wm-badge-outline">Rev {camp.revision}</span>
                      </div>
                      <h3>{camp.title}</h3>
                    </div>

                    <dl className="wm-card-meta">
                      <div>
                        <dt>Jurisdiction / District</dt>
                        <dd>
                          {camp.stateCode} &middot; {camp.district}
                        </dd>
                      </div>
                      <div>
                        <dt>Authority</dt>
                        <dd>{camp.authority}</dd>
                      </div>
                      <div>
                        <dt>Illustrative Date</dt>
                        <dd>
                          {camp.campDate || 'Date not published'} &mdash; {camp.windowLabel}
                        </dd>
                      </div>
                      <div>
                        <dt>Published / Effective / Last Verified</dt>
                        <dd>
                          {camp.publicationDate || 'N/A'} / {camp.effectiveDate || 'N/A'} /{' '}
                          {camp.lastVerifiedDate || 'N/A'}
                        </dd>
                      </div>
                      <div>
                        <dt>Editorial Review Date</dt>
                        <dd>{camp.editorialReviewDate || 'Not recorded'}</dd>
                      </div>
                      <div>
                        <dt>Official Source</dt>
                        <dd>{formatSafeLink(camp.officialSourceUrl, camp.officialSourceLabel)}</dd>
                      </div>
                    </dl>

                    <p className="wm-card-note">{camp.venueNote}</p>

                    {camp.isStale && (
                      <p className="wm-inline-warn" role="note">
                        <AlertTriangle size={15} aria-hidden="true" />
                        {camp.stalenessReason}
                      </p>
                    )}

                    {camp.supersededById && (
                      <p className="wm-inline-warn" role="note">
                        Replaced by record <code>{camp.supersededById}</code>. Do not rely on this
                        superseded entry.
                      </p>
                    )}

                    {camp.hasConflictWarning && (
                      <p className="wm-inline-danger" role="alert">
                        Record warning: verify conflict or missing metadata directly on the official
                        portal.
                      </p>
                    )}

                    <div className="wm-card-actions">
                      <button
                        type="button"
                        className="wm-btn-secondary"
                        aria-expanded={expanded}
                        aria-controls={`wm-history-${camp.id}`}
                        onClick={() => toggleHistory(camp.id)}
                      >
                        <History size={15} aria-hidden="true" />
                        {expanded ? 'Hide source history' : `View source history (${camp.changeHistory.length})`}
                      </button>
                    </div>

                    {expanded && (
                      <ol id={`wm-history-${camp.id}`} className="wm-history-list">
                        {camp.changeHistory.map((ev) => (
                          <li key={`${camp.id}-rev-${ev.revision}`}>
                            <strong>
                              Rev {ev.revision} &middot; {ev.eventType} ({ev.date || 'date unknown'})
                            </strong>
                            <p>{ev.summary}</p>
                            {ev.previousValue && ev.newValue && (
                              <p className="wm-muted">
                                Changed from <code>{ev.previousValue}</code> to{' '}
                                <code>{ev.newValue}</code>
                              </p>
                            )}
                            <span className="wm-muted">
                              Source:{' '}
                              {ev.sourceUrl
                                ? formatSafeLink(ev.sourceUrl, ev.sourceLabel)
                                : ev.sourceLabel}
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TAB 2: Instruments & Fees */}
        <section
          id="wm-panel-instruments"
          role="tabpanel"
          aria-labelledby="wm-tab-instruments"
          hidden={activeTab !== 'instruments'}
          className="wm-panel"
        >
          <h2>Instrument Classes, Fee Schedules &amp; Certificate Validity</h2>
          <p className="wm-muted">
            Verified statutory principles under the Legal Metrology Act, 2009 and General Rules,
            2011 are separated from educational examples. Exact rupee fee schedules are never
            fabricated — check the linked official portal for active rates.
          </p>

          {activeStateProfile && (
            <div className="wm-fee-box">
              <h3>
                Fee &amp; Validity Review Metadata — {activeStateProfile.stateName}
              </h3>
              <dl className="wm-card-meta">
                <div>
                  <dt>Rules Reference</dt>
                  <dd>{activeStateProfile.rulesReference}</dd>
                </div>
                <div>
                  <dt>Fee Schedule Status</dt>
                  <dd>
                    <span className="wm-badge wm-badge-warn">
                      {activeStateProfile.feeScheduleStatus}
                    </span>{' '}
                    {activeStateProfile.feeScheduleNote}
                  </dd>
                </div>
                <div>
                  <dt>Certificate Validity</dt>
                  <dd>{activeStateProfile.validityNote}</dd>
                </div>
                <div>
                  <dt>Publication / Effective Date</dt>
                  <dd>
                    {activeStateProfile.publicationDate || 'Not indexed'} /{' '}
                    {activeStateProfile.effectiveDate || 'Not indexed'}
                  </dd>
                </div>
                <div>
                  <dt>Last Verified / Editorial Review Date</dt>
                  <dd>
                    {activeStateProfile.lastVerifiedDate} / {activeStateProfile.editorialReviewDate}{' '}
                    ({activeStateProfile.reviewerRole})
                  </dd>
                </div>
                <div>
                  <dt>Official Portal</dt>
                  <dd>
                    {formatSafeLink(
                      activeStateProfile.officialPortalUrl,
                      activeStateProfile.officialPortalLabel,
                    )}
                  </dd>
                </div>
              </dl>
            </div>
          )}

          <div className="wm-filter-row wm-no-print">
            <label>
              Filter instruments
              <input
                type="search"
                value={instrumentQuery}
                onChange={(e) => setInstrumentQuery(e.target.value)}
                placeholder="Search scale, weighbridge, pump, thermometer..."
              />
            </label>
            <label className="wm-inline-check">
              <input
                type="checkbox"
                checked={verifiedOnlyInstruments}
                onChange={(e) => setVerifiedOnlyInstruments(e.target.checked)}
              />
              Show verified legal requirements only
            </label>
          </div>

          <div className="wm-card-list">
            {visibleInstruments.length === 0 ? (
              <div className="wm-empty-state">
                <h3>No matching instrument classes</h3>
                <button
                  type="button"
                  onClick={() => {
                    setInstrumentQuery('');
                    setVerifiedOnlyInstruments(false);
                  }}
                >
                  Clear instrument filter
                </button>
              </div>
            ) : (
              visibleInstruments.map((inst) => (
                <article key={inst.id} className="wm-card">
                  <div className="wm-badge-row">
                    {inst.contentClass === 'verified-legal-requirement' ? (
                      <span className="wm-badge wm-badge-ok">Verified Legal Requirement</span>
                    ) : (
                      <span className="wm-badge wm-badge-example">Educational Example</span>
                    )}
                    <span className="wm-badge wm-badge-outline">
                      {inst.verificationRequired
                        ? 'Periodic verification required'
                        : 'Example outside trade use'}
                    </span>
                  </div>
                  <h3>{inst.name}</h3>
                  <p>
                    <strong>Examples:</strong> {inst.examples}
                  </p>
                  <p>{inst.keyRequirement}</p>
                  <dl className="wm-card-meta">
                    <div>
                      <dt>Legal Basis</dt>
                      <dd>{inst.legalBasis}</dd>
                    </div>
                    <div>
                      <dt>Validity Guidance</dt>
                      <dd>{inst.validityGuidance}</dd>
                    </div>
                    <div>
                      <dt>Fee Status</dt>
                      <dd>
                        {inst.feeStatus === 'not-applicable-example'
                          ? 'Not applicable (educational example)'
                          : 'Confirm official State Enforcement Rules fee slab on portal'}
                      </dd>
                    </div>
                    <div>
                      <dt>Editorial Review / Official Source</dt>
                      <dd>
                        {inst.editorialReviewDate} &middot;{' '}
                        {formatSafeLink(inst.sourceUrl, 'consumeraffairs.gov.in')}
                      </dd>
                    </div>
                  </dl>
                </article>
              ))
            )}
          </div>
        </section>

        {/* TAB 3: Print-Ready Checklist */}
        <section
          id="wm-panel-checklist"
          role="tabpanel"
          aria-labelledby="wm-tab-checklist"
          hidden={activeTab !== 'checklist'}
          className="wm-panel wm-printable-section"
        >
          <div className="wm-section-head">
            <div>
              <h2>Trader Preparation Checklist (Print-Ready)</h2>
              <p className="wm-muted">
                Choose your instrument class to get a clean, printable checklist. Progress stays
                in browser memory only and is never sent to a server.
              </p>
            </div>
            <div className="wm-actions wm-no-print">
              <button type="button" onClick={handlePrintChecklist}>
                <Printer size={16} aria-hidden="true" />
                Print checklist
              </button>
              <button
                type="button"
                className="wm-btn-secondary"
                onClick={() =>
                  handleCopyText(
                    printableChecklistText,
                    setChecklistFeedback,
                    'Checklist copied to clipboard.',
                  )
                }
              >
                Copy text
              </button>
              <button
                type="button"
                className="wm-btn-secondary"
                onClick={() =>
                  handleDownloadText(
                    'weights-measures-trader-checklist.txt',
                    printableChecklistText,
                    setChecklistFeedback,
                  )
                }
              >
                Download .txt
              </button>
              <button
                type="button"
                className="wm-btn-ghost"
                onClick={() => {
                  setCheckedChecklistIds({});
                  setChecklistFeedback('Checklist selections cleared.');
                }}
              >
                Clear ticks
              </button>
            </div>
          </div>

          <div className="wm-filter-row wm-no-print">
            <label>
              Instrument class
              <select
                value={checklistInstrumentId}
                onChange={(e) => setChecklistInstrumentId(e.target.value)}
              >
                <option value="all">All instrument classes</option>
                {INSTRUMENT_CLASSES.filter((ic) => ic.verificationRequired).map((ic) => (
                  <option key={ic.id} value={ic.id}>
                    {ic.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="wm-progress-pill" role="status" aria-live="polite">
              <ClipboardCheck size={16} aria-hidden="true" />
              {completedChecklistCount} / {checklistItems.length} prepared
            </p>
          </div>

          {checklistFeedback && (
            <p className="wm-status-line wm-no-print" role="status" aria-live="polite">
              {checklistFeedback}
            </p>
          )}

          <div className="wm-print-header">
            <h3>
              Verification Camp Preparation Checklist &mdash;{' '}
              {activeStateProfile?.stateName || 'India'}
            </h3>
            <p>
              Instrument: {selectedChecklistInstrument?.name || 'All classes'} | Official Portal:{' '}
              {activeStateProfile?.officialPortalUrl || 'https://consumeraffairs.gov.in'} | Editorial
              Review: {activeStateProfile?.editorialReviewDate || GUIDE_METADATA.editorialReviewDate}
            </p>
          </div>

          <ul className="wm-checklist">
            {checklistItems.map((item) => {
              const checked = Boolean(checkedChecklistIds[item.id]);
              return (
                <li key={item.id} className={checked ? 'wm-checklist-done' : ''}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span>
                      <strong>{item.label}</strong>
                      <span className="wm-muted wm-block">{item.detail}</span>
                      <span className="wm-badge-row">
                        <span className="wm-badge wm-badge-outline">{item.category}</span>
                        {item.contentClass === 'verified-legal-requirement' ? (
                          <span className="wm-badge wm-badge-ok">Statutory Principle</span>
                        ) : (
                          <span className="wm-badge wm-badge-example">Practical Example</span>
                        )}
                      </span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        {/* TAB 4: Certificate Lookup */}
        <section
          id="wm-panel-lookup"
          role="tabpanel"
          aria-labelledby="wm-tab-lookup"
          hidden={activeTab !== 'lookup'}
          className="wm-panel"
        >
          <h2>
            <FileSearch size={20} aria-hidden="true" /> Official Certificate Reference Lookup Guide
          </h2>
          <p className="wm-muted">
            Certificate lookup is shown <strong>only</strong> where a verified official public
            lookup portal exists. Civic Help Setu never queries private government databases or
            displays simulated &ldquo;valid&rdquo; statuses.
          </p>

          {activeStateProfile && (
            <div
              className={`wm-banner ${
                activeStateProfile.certificateLookup.hasPublicLookup
                  ? 'wm-banner-info'
                  : 'wm-banner-warn'
              }`}
              role="note"
            >
              <Info size={18} aria-hidden="true" />
              <div>
                <strong>
                  {activeStateProfile.stateName} lookup availability:{' '}
                  {activeStateProfile.certificateLookup.hasPublicLookup
                    ? 'Official portal indexed'
                    : 'No verified state public stamping lookup indexed'}
                </strong>
                <p>{activeStateProfile.certificateLookup.note}</p>
                <div className="wm-actions">
                  {activeStateProfile.certificateLookup.portalUrl &&
                    formatSafeLink(
                      activeStateProfile.certificateLookup.portalUrl,
                      activeStateProfile.certificateLookup.portalName,
                    )}
                  {formatSafeLink(
                    activeStateProfile.certificateLookup.centralLookupUrl,
                    'Open National eMaap ("Know Your Certificate/Licence Status")',
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="wm-lookup-grid">
            <form className="wm-form-card" onSubmit={handleValidateLookup}>
              <h3>Check reference format before opening official portal</h3>
              <p className="wm-muted">
                This helper checks characters and strips accidental personal identifiers locally in
                your browser. Do not enter Aadhaar, PAN, GSTIN, OTPs, or phone numbers.
              </p>
              <label>
                Central / eMaap certificate category
                <select
                  value={lookupCategory}
                  onChange={(e) => {
                    setLookupCategory(e.target.value);
                    setLookupResult(null);
                  }}
                >
                  {EMAAP_LOOKUP_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Public certificate or licence reference
                <input
                  type="text"
                  maxLength={64}
                  value={lookupReference}
                  onChange={(e) => setLookupReference(e.target.value)}
                  placeholder="Enter reference from printed certificate"
                />
              </label>
              <div className="wm-actions">
                <button type="submit">Validate format locally</button>
                <button
                  type="button"
                  className="wm-btn-ghost"
                  onClick={() => {
                    setLookupReference('');
                    setLookupResult(null);
                  }}
                >
                  Clear
                </button>
              </div>
              {lookupResult && !lookupResult.ok && (
                <div className="wm-banner wm-banner-danger" role="alert">
                  <AlertTriangle size={16} aria-hidden="true" />
                  <span>{lookupResult.error}</span>
                </div>
              )}
              {lookupResult && lookupResult.ok && (
                <div className="wm-result-box" role="status" aria-live="polite">
                  <p>
                    <CheckCircle2 size={16} aria-hidden="true" /> Format OK for handoff:{' '}
                    <code>{lookupResult.normalizedReference}</code>
                  </p>
                  <p className="wm-muted">{lookupResult.disclaimer}</p>
                  <p>
                    {formatSafeLink(
                      lookupResult.officialPortalUrl,
                      `Verify directly on ${lookupResult.officialPortalLabel}`,
                    )}
                  </p>
                </div>
              )}
            </form>

            <div className="wm-info-card">
              <h3>Central eMaap Public Lookup Scope</h3>
              <ul>
                {EMAAP_LOOKUP_CATEGORIES.map((cat) => (
                  <li key={cat.id}>
                    <strong>{cat.label}</strong>
                    <span className="wm-muted wm-block">{cat.examplePattern}</span>
                  </li>
                ))}
              </ul>
              <p className="wm-muted">
                Note: Local shop weighing-scale stamping certificates issued by district officers
                may not appear on Central eMaap if the state does not publish them publicly. Always
                check the state portal listed for your jurisdiction.
              </p>
            </div>
          </div>
        </section>

        {/* TAB 5: Authorized Officer Verification */}
        <section
          id="wm-panel-officer"
          role="tabpanel"
          aria-labelledby="wm-tab-officer"
          hidden={activeTab !== 'officer'}
          className="wm-panel"
        >
          <h2>How to Identify an Authorized Verification Officer or Service Channel</h2>
          <p className="wm-muted">
            Follow these verified statutory principles to avoid unauthorized intermediaries and
            unreceipted payments.
          </p>
          <div className="wm-card-list">
            {AUTHORIZED_OFFICER_CHECKS.map((check) => (
              <article key={check.id} className="wm-card">
                <span className="wm-badge wm-badge-ok">Verified Legal Principle</span>
                <h3>{check.title}</h3>
                <p>{check.guidance}</p>
                <p className="wm-inline-danger">
                  <ShieldAlert size={15} aria-hidden="true" />
                  <strong>Red flag:</strong> {check.redFlag}
                </p>
              </article>
            ))}
          </div>

          <h3>Official Central &amp; State Reference Sources</h3>
          <div className="wm-source-table-wrap">
            <table className="wm-source-table">
              <thead>
                <tr>
                  <th scope="col">Source</th>
                  <th scope="col">Jurisdiction</th>
                  <th scope="col">Last Verified</th>
                  <th scope="col">Editorial Review</th>
                </tr>
              </thead>
              <tbody>
                {sources.map((src) => (
                  <tr key={src.id}>
                    <td>
                      {formatSafeLink(src.url, src.name)}
                      <span className="wm-muted wm-block">{src.scope}</span>
                    </td>
                    <td>{src.jurisdiction}</td>
                    <td>{src.lastVerifiedDate}</td>
                    <td>{src.editorialReviewDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* TAB 6: Consumer Guide */}
        <section
          id="wm-panel-consumer"
          role="tabpanel"
          aria-labelledby="wm-tab-consumer"
          hidden={activeTab !== 'consumer'}
          className="wm-panel"
        >
          <h2>Consumer Guide: Reporting Suspected Short Measure or Packaged Quantity Issues</h2>
          <p className="wm-muted">
            Do not confront traders, touch seals, or attempt to test instruments yourself. Record
            objective facts safely and report through official Legal Metrology or consumer channels.
          </p>

          <div className="wm-lookup-grid">
            <div className="wm-info-card">
              <h3>Mandatory Retail Package Declarations (Packaged Commodities Rules, 2011)</h3>
              <ul>
                {PACKAGED_COMMODITY_DECLARATIONS.map((decl) => (
                  <li key={decl.id}>
                    <strong>{decl.label}</strong>
                    <span className="wm-muted wm-block">{decl.ruleReference}</span>
                  </li>
                ))}
              </ul>
              <h3>Official Reporting Channels</h3>
              <ul>
                <li>
                  {formatSafeLink(
                    'https://consumerhelpline.gov.in',
                    'National Consumer Helpline (NCH — call 1915)',
                  )}
                </li>
                {activeStateProfile?.grievancePortalUrl && (
                  <li>
                    {formatSafeLink(
                      activeStateProfile.grievancePortalUrl,
                      activeStateProfile.grievancePortalLabel,
                    )}
                  </li>
                )}
                <li>
                  {formatSafeLink('https://pgportal.gov.in', 'CPGRAMS Escalation Portal')}
                </li>
              </ul>
            </div>

            <form className="wm-form-card" onSubmit={handleBuildComplaintNote} noValidate>
              <h3>Prepare a Local Observation Note (Privacy-Screened)</h3>
              <p className="wm-muted">
                This note stays inside your browser memory only and is NOT submitted to any
                government department. Exclude names, phone numbers, Aadhaar, PAN, GSTIN, and bank
                details.
              </p>

              {complaintErrors.length > 0 && (
                <div className="wm-banner wm-banner-danger" role="alert">
                  <AlertTriangle size={18} aria-hidden="true" />
                  <div>
                    <strong>Fix these issues before generating your note:</strong>
                    <ul>
                      {complaintErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <label>
                Issue category
                <select
                  value={complaintType}
                  onChange={(e) => setComplaintType(e.target.value)}
                >
                  <option value="short-measure">
                    Suspected short measure / unverified scale
                  </option>
                  <option value="packaged-commodity">
                    Packaged commodity quantity or missing label declaration
                  </option>
                </select>
              </label>

              <label>
                Observation date
                <input
                  type="date"
                  value={observationDate}
                  onChange={(e) => setObservationDate(e.target.value)}
                />
              </label>

              <label>
                General market / area (no personal addresses)
                <input
                  type="text"
                  maxLength={140}
                  value={locationSummary}
                  onChange={(e) => setLocationSummary(e.target.value)}
                  placeholder="e.g., Central vegetable market stall area"
                />
              </label>

              {complaintType === 'packaged-commodity' && (
                <fieldset className="wm-fieldset">
                  <legend>Missing or unclear declarations observed (optional)</legend>
                  {PACKAGED_COMMODITY_DECLARATIONS.map((decl) => (
                    <label key={decl.id} className="wm-inline-check">
                      <input
                        type="checkbox"
                        checked={Boolean(missingDeclarations[decl.id])}
                        onChange={(e) =>
                          setMissingDeclarations((prev) => ({
                            ...prev,
                            [decl.id]: e.target.checked,
                          }))
                        }
                      />
                      {decl.label}
                    </label>
                  ))}
                </fieldset>
              )}

              <label>
                Objective observation (no accusations or personal details)
                <textarea
                  rows={4}
                  maxLength={600}
                  value={observationDetails}
                  onChange={(e) => setObservationDetails(e.target.value)}
                  placeholder="Describe what you observed objectively (e.g., display was turned away or net quantity label appeared missing)."
                />
              </label>

              {liveAccusatoryWarnings.length > 0 && (
                <p className="wm-inline-warn" role="status" aria-live="polite">
                  <AlertTriangle size={15} aria-hidden="true" />
                  Tip: Prefer neutral wording — instead of &ldquo;
                  {liveAccusatoryWarnings.map((h) => h.term).join(', ')}&rdquo;, describe it as{' '}
                  &ldquo;{liveAccusatoryWarnings[0].suggestion}&rdquo;.
                </p>
              )}

              <div className="wm-actions">
                <button type="submit">Generate local note</button>
                <button
                  type="button"
                  className="wm-btn-ghost"
                  onClick={() => {
                    setLocationSummary('');
                    setObservationDetails('');
                    setMissingDeclarations({});
                    setComplaintErrors([]);
                    setComplaintNote('');
                    setComplaintFeedback('Observation form cleared.');
                  }}
                >
                  Clear form
                </button>
              </div>

              {complaintFeedback && (
                <p className="wm-status-line" role="status" aria-live="polite">
                  {complaintFeedback}
                </p>
              )}

              {complaintNote && (
                <div className="wm-result-box">
                  <h4>Generated Local Observation Note</h4>
                  <pre className="wm-pre">{complaintNote}</pre>
                  <div className="wm-actions">
                    <button
                      type="button"
                      className="wm-btn-secondary"
                      onClick={() =>
                        handleCopyText(
                          complaintNote,
                          setComplaintFeedback,
                          'Observation note copied.',
                        )
                      }
                    >
                      Copy note
                    </button>
                    <button
                      type="button"
                      className="wm-btn-secondary"
                      onClick={() =>
                        handleDownloadText(
                          'consumer-metrology-observation.txt',
                          complaintNote,
                          setComplaintFeedback,
                        )
                      }
                    >
                      Download .txt
                    </button>
                  </div>
                </div>
              )}
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
