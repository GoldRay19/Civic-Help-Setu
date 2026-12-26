import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  BusFront,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  History,
  Printer,
  RefreshCw,
  ShieldAlert,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import StandardPageHeader from '../components/common/StandardPageHeader';
import {
  DEFECT_CATEGORIES,
  NON_SECURITY_DISCLOSURE_POLICY,
  RECURRING_FREQUENCIES,
  SOURCE_FEED_STATES,
  SOURCE_RECORD_STATUSES,
} from '../data/busDepotFitnessModels.js';
import {
  FITNESS_GLOSSARY,
  FITNESS_POLICY_REFERENCES,
  INITIAL_DEPOT_RECORDS,
  INITIAL_DISRUPTION_NOTICES,
  INITIAL_FLEET_TRANSFERS,
  PORTAL_REFERENCE_DATE_ISO,
} from '../data/busDepotFitnessData.js';
import {
  MAX_REPORT_DESCRIPTION_LENGTH,
  MAX_ROUTE_LABEL_LENGTH,
  buildPrintableDepotSummary,
  createDefectReportRecord,
  evaluateRecordFreshness,
  filterDepots,
  getFleetTransfersForDepot,
  getNoticeLineage,
  indexDepotsByAuthorityAndRegion,
  resolveSourceFeedState,
  routeReportToGrievanceChannel,
} from '../services/busDepotFitnessService.js';
import {
  exportSanitizedDepotReportsJson,
  grantDepotFitnessStorageConsent,
  loadDepotFitnessEnvelope,
  saveDepotFitnessReports,
  withdrawDepotFitnessStorageConsent,
} from '../services/busDepotFitnessStorage.js';
import './BusDepotFitnessPortal.css';

const TABS = [
  { id: 'depots', label: 'Depot Directory' },
  { id: 'disruptions', label: 'Disruptions & Transfers' },
  { id: 'policies', label: 'Fitness Policies' },
  { id: 'report', label: 'Report Recurring Defect' },
];

const STATUS_LABELS = {
  [SOURCE_RECORD_STATUSES.CURRENT]: 'Current',
  [SOURCE_RECORD_STATUSES.AMENDED]: 'Amended',
  [SOURCE_RECORD_STATUSES.SUPERSEDED]: 'Superseded',
  [SOURCE_RECORD_STATUSES.STALE]: 'Stale (>180d)',
  [SOURCE_RECORD_STATUSES.CONFLICTING]: 'Conflicting',
  [SOURCE_RECORD_STATUSES.UNAVAILABLE]: 'Source Unavailable',
  [SOURCE_RECORD_STATUSES.SCHEDULED]: 'Scheduled',
  [SOURCE_RECORD_STATUSES.RESOLVED]: 'Resolved',
};

function dateLabel(value, fallback = 'Not disclosed') {
  return value || fallback;
}

function StatusHistoryList({ entries, heading = 'Source & Status History' }) {
  if (!entries || entries.length === 0) return null;
  return (
    <details className="bdf-no-print-keep">
      <summary className="bdf-label" style={{ cursor: 'pointer', minHeight: '32px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
        <History size={15} aria-hidden="true" />
        {heading} ({entries.length})
      </summary>
      <ul className="bdf-history-list">
        {entries.map((entry, idx) => (
          <li key={`${entry.date || 'na'}-${entry.action}-${idx}`} className="bdf-history-item">
            <strong>{dateLabel(entry.date, 'Date unavailable')}</strong> ·{' '}
            <span>{String(entry.action || '').replace(/_/g, ' ')}</span>
            {entry.documentRef ? ` (${entry.documentRef})` : ''} — {entry.summary}
          </li>
        ))}
      </ul>
    </details>
  );
}

export default function BusDepotFitnessPortal({
  initialDepots = INITIAL_DEPOT_RECORDS,
  initialDisruptions = INITIAL_DISRUPTION_NOTICES,
  initialTransfers = INITIAL_FLEET_TRANSFERS,
  initialPolicies = FITNESS_POLICY_REFERENCES,
  initialFeedMode = SOURCE_FEED_STATES.READY,
  todayIso = PORTAL_REFERENCE_DATE_ISO,
  storage,
  onPrint,
} = {}) {
  const loadedEnvelope = useMemo(
    () => (storage !== undefined ? loadDepotFitnessEnvelope(storage) : loadDepotFitnessEnvelope()),
    [storage]
  );

  const [activeTab, setActiveTab] = useState('depots');
  const [feedMode, setFeedMode] = useState(initialFeedMode);
  const [lowBandwidthMode, setLowBandwidthMode] = useState(false);
  const [plainLanguageMode, setPlainLanguageMode] = useState(false);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [printPreviewDepotId, setPrintPreviewDepotId] = useState(null);
  const [printPreviewReport, setPrintPreviewReport] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');

  // Filters
  const [authorityFilter, setAuthorityFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [onlyAccessible, setOnlyAccessible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');

  // Citizen defect reports (strictly separated from official fleet disclosures)
  const [citizenReports, setCitizenReports] = useState(() => loadedEnvelope.citizenReports);
  const [storageConsent, setStorageConsent] = useState(() => loadedEnvelope.consent);
  const [reportDraft, setReportDraft] = useState({
    depotId: initialDepots[0]?.id || '',
    categoryId: DEFECT_CATEGORIES[0].id,
    frequencyId: RECURRING_FREQUENCIES[1].id,
    routeLabel: '',
    observedDate: todayIso,
    description: '',
  });
  const [reportErrors, setReportErrors] = useState([]);
  const [latestCreatedReport, setLatestCreatedReport] = useState(null);

  useEffect(() => {
    if (!glossaryOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setGlossaryOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [glossaryOpen]);

  const feed = useMemo(
    () =>
      resolveSourceFeedState({
        mode: feedMode,
        depots: initialDepots,
        disruptions: initialDisruptions,
        transfers: initialTransfers,
      }),
    [feedMode, initialDepots, initialDisruptions, initialTransfers]
  );

  const indexData = useMemo(() => indexDepotsByAuthorityAndRegion(feed.depots), [feed.depots]);

  const filteredDepots = useMemo(
    () =>
      filterDepots(
        feed.depots,
        {
          authorityId: authorityFilter,
          serviceRegion: regionFilter,
          status: statusFilter,
          searchQuery,
          onlyVerifiedAccessible: onlyAccessible,
          sortBy,
        },
        todayIso
      ),
    [feed.depots, authorityFilter, regionFilter, statusFilter, searchQuery, onlyAccessible, sortBy, todayIso]
  );

  const selectedReportDepot = useMemo(
    () => initialDepots.find((d) => d.id === reportDraft.depotId) || null,
    [initialDepots, reportDraft.depotId]
  );

  const previewDepot = useMemo(
    () => initialDepots.find((d) => d.id === printPreviewDepotId) || null,
    [initialDepots, printPreviewDepotId]
  );

  const clearFilters = () => {
    setAuthorityFilter('all');
    setRegionFilter('all');
    setStatusFilter('all');
    setOnlyAccessible(false);
    setSearchQuery('');
    setSortBy('name');
    setStatusMessage('All depot filters cleared.');
  };

  const handleToggleConsent = () => {
    if (storageConsent) {
      withdrawDepotFitnessStorageConsent(storage);
      setStorageConsent(false);
      setStatusMessage('Local saving turned off and saved citizen drafts removed from this device.');
      return;
    }
    const result = grantDepotFitnessStorageConsent(citizenReports, storage);
    if (result.ok) {
      setStorageConsent(true);
      setStatusMessage('Local saving enabled on this device for citizen defect report drafts.');
    } else {
      setStatusMessage(result.reason || 'Could not enable local saving.');
    }
  };

  const handleSubmitReport = (event) => {
    event.preventDefault();
    const outcome = createDefectReportRecord(reportDraft, initialDepots, todayIso);
    if (!outcome.ok) {
      setReportErrors(outcome.errors);
      setLatestCreatedReport(null);
      setStatusMessage('Please fix the highlighted issues before preparing the report summary.');
      return;
    }

    const updated = [outcome.report, ...citizenReports];
    setCitizenReports(updated);
    setLatestCreatedReport(outcome.report);
    setReportErrors([]);
    setReportDraft((prev) => ({ ...prev, routeLabel: '', description: '' }));

    if (storageConsent) {
      const saveRes = saveDepotFitnessReports(updated, storage);
      setStatusMessage(
        saveRes.ok
          ? 'Report summary prepared (not submitted to the authority) and saved locally on this device.'
          : 'Report summary prepared on this page only. Local save skipped: ' + saveRes.reason
      );
    } else {
      setStatusMessage('Report summary prepared on this page only. It has NOT been submitted to the transport authority.');
    }
  };

  const handleRemoveReport = (id) => {
    const updated = citizenReports.filter((rpt) => rpt.id !== id);
    setCitizenReports(updated);
    if (storageConsent) saveDepotFitnessReports(updated, storage);
    setStatusMessage('Removed citizen draft report.');
  };

  const handleExportJson = () => {
    const json = exportSanitizedDepotReportsJson(citizenReports);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'bus-depot-citizen-report-drafts.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setStatusMessage('Exported sanitized citizen report drafts as JSON.');
  };

  const handlePrintSummary = (depot, report = null) => {
    const summaryText = buildPrintableDepotSummary(depot, report, todayIso);
    if (onPrint) {
      onPrint(summaryText);
      return;
    }
    setPrintPreviewDepotId(depot.id);
    setPrintPreviewReport(report);
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const handleCopySummary = async (text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatusMessage('Summary copied to clipboard.');
        return;
      }
    } catch {
      // Fallback handled below
    }
    setStatusMessage('Copy unavailable in this browser. Select the text in the summary preview.');
  };

  const allTransfers = useMemo(
    () => getFleetTransfersForDepot(null, feed.transfers, todayIso),
    [feed.transfers, todayIso]
  );

  const printableText = previewDepot ? buildPrintableDepotSummary(previewDepot, printPreviewReport, todayIso) : '';

  return (
    <div className={`bdf-portal${lowBandwidthMode ? ' bdf-low-bandwidth' : ''}`}>
      <StandardPageHeader
        eyebrow="PUBLIC TRANSPORT • FITNESS & MAINTENANCE"
        eyebrowIcon={!lowBandwidthMode ? <BusFront size={16} aria-hidden="true" /> : null}
        title={
          plainLanguageMode
            ? 'City Bus Depot Safety & Maintenance Guide'
            : 'City Bus Depot Vehicle Fitness & Preventive Maintenance Disclosure Portal'
        }
        subtitle={
          plainLanguageMode
            ? 'Browse bus depots, check published maintenance notices, read safety rules in simple words, and prepare a complaint summary for the official transport agency.'
            : 'Public directory of aggregate depot maintenance programmes, fitness policy references, maintenance-related disruptions, fleet transfers, and privacy-safe recurring defect reporting.'
        }
        badgeText="Reference Catalog · No Live Telemetry"
        badgeType="warning"
      >
        <div className="bdf-toolbar bdf-no-print">
          <button
            type="button"
            className={`bdf-btn${plainLanguageMode ? ' bdf-btn--active' : ''}`}
            aria-pressed={plainLanguageMode}
            onClick={() => setPlainLanguageMode((v) => !v)}
          >
            {plainLanguageMode ? 'Standard Technical View' : 'Plain Language Mode'}
          </button>
          <button
            type="button"
            className={`bdf-btn${lowBandwidthMode ? ' bdf-btn--active' : ''}`}
            aria-pressed={lowBandwidthMode}
            onClick={() => setLowBandwidthMode((v) => !v)}
          >
            {!lowBandwidthMode && <WifiOff size={15} aria-hidden="true" />}
            Low-Bandwidth Mode
          </button>
          <button type="button" className="bdf-btn" onClick={() => setGlossaryOpen(true)}>
            {!lowBandwidthMode && <BookOpen size={15} aria-hidden="true" />}
            Glossary of Terms
          </button>
          <button
            type="button"
            className={`bdf-btn${storageConsent ? ' bdf-btn--active' : ''}`}
            aria-pressed={storageConsent}
            onClick={handleToggleConsent}
          >
            {storageConsent ? 'Local Save: ON (Purge)' : 'Allow Local Save'}
          </button>
        </div>
      </StandardPageHeader>

      <div className="bdf-banner bdf-banner--warning" role="note">
        <strong>Disclosure & Security Boundary: </strong>
        {NON_SECURITY_DISCLOSURE_POLICY.summary} Depot-level schedules, transfers, and notices below are{' '}
        <strong>labeled reference entries</strong> using real official authority links — confirm current local notices directly on the authority website.
      </div>

      <p role="status" aria-live="polite" className={statusMessage ? 'bdf-banner bdf-banner--info' : 'sr-only'}>
        {statusMessage}
      </p>

      {/* Source State Simulation Controls for Testing & Recovery */}
      <div className="bdf-card bdf-no-print" aria-label="Source feed status controls">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.6rem' }}>
          <span className="bdf-hint">
            <strong>Feed status:</strong> {feed.state.toUpperCase()} · Reference date: {todayIso}
          </span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.READY)}>
              Reset Feed
            </button>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.LOADING)}>
              Simulate Loading
            </button>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.ERROR)}>
              Simulate Source Error
            </button>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.UNAVAILABLE)}>
              Simulate Unavailable Feed
            </button>
          </div>
        </div>
      </div>

      {/* Primary Section Tabs */}
      <div
        className="bdf-tabs bdf-no-print"
        role="tablist"
        aria-label="Portal sections"
        onKeyDown={(e) => {
          const idx = TABS.findIndex((t) => t.id === activeTab);
          if (idx < 0) return;
          let nextIdx = -1;
          if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
          else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
          else if (e.key === 'Home') nextIdx = 0;
          else if (e.key === 'End') nextIdx = TABS.length - 1;
          if (nextIdx >= 0) {
            e.preventDefault();
            const nextId = TABS[nextIdx].id;
            setActiveTab(nextId);
            document.getElementById(`bdf-tab-${nextId}`)?.focus();
          }
        }}
      >
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`bdf-tab-${tab.id}`}
            type="button"
            role="tab"
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="bdf-tab"
            aria-selected={activeTab === tab.id}
            aria-controls={`bdf-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
            {tab.id === 'report' && citizenReports.length > 0 ? ` (${citizenReports.length})` : ''}
          </button>
        ))}
      </div>

      {/* Feed States: Loading / Error / Unavailable */}
      {feed.state === SOURCE_FEED_STATES.LOADING && (
        <section className="bdf-state-box" role="status" aria-live="polite">
          <h2 className="bdf-section-heading">Loading depot disclosures</h2>
          <p>{feed.message}</p>
        </section>
      )}

      {feed.state === SOURCE_FEED_STATES.ERROR && (
        <section className="bdf-state-box bdf-banner--danger" role="alert">
          <h2 className="bdf-section-heading">Source Retrieval Failed ({feed.errorCode})</h2>
          <p>{feed.message}</p>
          <div className="bdf-row-actions" style={{ justifyContent: 'center' }}>
            <button type="button" className="bdf-btn bdf-btn--primary" onClick={() => setFeedMode(SOURCE_FEED_STATES.READY)}>
              <RefreshCw size={15} aria-hidden="true" />
              Retry Loading
            </button>
            <a href="https://parivahan.gov.in/" target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
              Open Parivahan Portal
            </a>
            <a href="https://morth.nic.in/" target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
              Open MoRTH
            </a>
          </div>
        </section>
      )}

      {feed.state === SOURCE_FEED_STATES.UNAVAILABLE && (
        <section className="bdf-state-box bdf-banner--warning" role="status">
          <h2 className="bdf-section-heading">Live Official Feed Unavailable ({feed.errorCode})</h2>
          <p>{feed.message}</p>
          <div className="bdf-row-actions" style={{ justifyContent: 'center' }}>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.READY)}>
              Return to Reference Catalog
            </button>
            <a href="https://morth.nic.in/" target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
              MoRTH Official Site
            </a>
          </div>
        </section>
      )}

      {feed.state === SOURCE_FEED_STATES.EMPTY && (
        <section className="bdf-state-box" role="status">
          <h2 className="bdf-section-heading">No matching depots found</h2>
          <p>{feed.message}</p>
          <div className="bdf-row-actions" style={{ justifyContent: 'center' }}>
            <button type="button" className="bdf-btn" onClick={() => setFeedMode(SOURCE_FEED_STATES.READY)}>
              Reload Catalog
            </button>
            <a href="https://parivahan.gov.in/" target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
              Open Parivahan Portal
            </a>
          </div>
        </section>
      )}

      {/* TAB 1: Depot Directory */}
      {activeTab === 'depots' && feed.state === SOURCE_FEED_STATES.READY && (
        <section id="bdf-panel-depots" role="tabpanel" aria-labelledby="bdf-tab-depots">
          <h2 className="bdf-section-heading">
            Official Fleet-Level Depot Directory
          </h2>
          <p className="bdf-hint" style={{ marginBottom: '1rem' }}>
            Strictly separated from individual citizen defect reports. Former/renamed depot names stay searchable for historical continuity.
          </p>

          <div className="bdf-card bdf-no-print">
            <div className="bdf-grid">
              <div className="bdf-field">
                <label className="bdf-label" htmlFor="bdf-search">Search depot, former name, or corridor</label>
                <input
                  id="bdf-search"
                  type="search"
                  className="bdf-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="e.g., DTC, Legacy Label, West Ring"
                />
              </div>
              <div className="bdf-field">
                <label className="bdf-label" htmlFor="bdf-authority">Transport Authority</label>
                <select id="bdf-authority" className="bdf-select" value={authorityFilter} onChange={(e) => setAuthorityFilter(e.target.value)}>
                  <option value="all">All authorities ({indexData.authorityOptions.length})</option>
                  {indexData.authorityOptions.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="bdf-field">
                <label className="bdf-label" htmlFor="bdf-region">Service Region</label>
                <select id="bdf-region" className="bdf-select" value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)}>
                  <option value="all">All regions ({indexData.regionOptions.length})</option>
                  {indexData.regionOptions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div className="bdf-field">
                <label className="bdf-label" htmlFor="bdf-status">Verification Status</label>
                <select id="bdf-status" className="bdf-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All statuses</option>
                  <option value={SOURCE_RECORD_STATUSES.CURRENT}>Current</option>
                  <option value={SOURCE_RECORD_STATUSES.AMENDED}>Amended</option>
                  <option value={SOURCE_RECORD_STATUSES.STALE}>Stale (&gt;180 days)</option>
                  <option value={SOURCE_RECORD_STATUSES.CONFLICTING}>Conflicting</option>
                  <option value={SOURCE_RECORD_STATUSES.UNAVAILABLE}>Unavailable</option>
                </select>
              </div>
              <div className="bdf-field">
                <label className="bdf-label" htmlFor="bdf-sort">Sort by</label>
                <select id="bdf-sort" className="bdf-select" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="name">Depot name (A–Z)</option>
                  <option value="authority">Transport authority</option>
                  <option value="region">Service region</option>
                  <option value="recently_verified">Most recently verified</option>
                </select>
              </div>
            </div>

            <div className="bdf-row-actions" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', minHeight: '44px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={onlyAccessible}
                  onChange={(e) => setOnlyAccessible(e.target.checked)}
                />
                Show only depots with current official accessible-bus references
              </label>
              <button type="button" className="bdf-btn" onClick={clearFilters}>
                Clear all filters
              </button>
            </div>
          </div>

          {filteredDepots.length === 0 ? (
            <div className="bdf-state-box">
              <h3 className="bdf-sub-heading">No matching depots found</h3>
              <p>Try clearing filters or searching by authority short code (DTC, BMTC, BEST, MTC, PMPML).</p>
              <button type="button" className="bdf-btn bdf-btn--primary" onClick={clearFilters}>
                Clear all filters
              </button>
            </div>
          ) : (
            filteredDepots.map(({ depot, freshness, accessible, matchedFormerName }) => {
              const linkedTransfers = getFleetTransfersForDepot(depot.id, feed.transfers, todayIso);
              const routing = routeReportToGrievanceChannel(depot);
              const cardModifier = freshness.isConflicting
                ? ' bdf-card--conflict'
                : freshness.isStale
                  ? ' bdf-card--stale'
                  : '';

              return (
                <article key={depot.id} className={`bdf-card${cardModifier}`} aria-labelledby={`depot-title-${depot.id}`}>
                  <div className="bdf-depot-header">
                    <div>
                      <h3 id={`depot-title-${depot.id}`} className="bdf-sub-heading" style={{ marginTop: 0 }}>
                        {depot.name} <span style={{ color: '#475569', fontWeight: 400 }}>({depot.depotCode})</span>
                      </h3>
                      <p className="bdf-hint">
                        {depot.authorityName} · Jurisdiction: <strong>{depot.jurisdiction}</strong> · Region: <strong>{depot.serviceRegion}</strong>
                      </p>
                      {matchedFormerName && (
                        <p className="bdf-hint" style={{ color: '#0c4a6e', marginTop: '0.25rem' }}>
                          Matched via former name: <strong>{matchedFormerName}</strong>
                        </p>
                      )}
                      {depot.formerNames.length > 0 && !matchedFormerName && (
                        <p className="bdf-hint" style={{ marginTop: '0.2rem' }}>
                          Previously listed as: {depot.formerNames.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="bdf-badges">
                      <span className={`bdf-badge bdf-badge--${freshness.effectiveStatus}`}>
                        {STATUS_LABELS[freshness.effectiveStatus] || freshness.effectiveStatus}
                      </span>
                      {depot.isReferenceFixture && (
                        <span className="bdf-badge bdf-badge--unavailable">Reference Entry</span>
                      )}
                    </div>
                  </div>

                  {freshness.isStale && (
                    <div className="bdf-banner bdf-banner--warning" role="alert" style={{ marginTop: '0.75rem' }}>
                      <AlertTriangle size={15} aria-hidden="true" />{' '}
                      <strong>Stale record:</strong> Last verified {freshness.ageDays} days ago ({depot.lastVerifiedAt}). Verify current details on the official authority portal.
                    </div>
                  )}
                  {freshness.isConflicting && (
                    <div className="bdf-banner bdf-banner--danger" role="alert" style={{ marginTop: '0.75rem' }}>
                      <ShieldAlert size={15} aria-hidden="true" />{' '}
                      <strong>Conflicting official notices:</strong> {depot.conflictNote || 'Check the authority portal before relying on this record.'}
                    </div>
                  )}
                  {freshness.isUnavailable && (
                    <div className="bdf-banner" role="status" style={{ marginTop: '0.75rem' }}>
                      <strong>Source unavailable:</strong> No current depot-level disclosure URL is connected. Official links below are provided for direct verification.
                    </div>
                  )}

                  <div className="bdf-meta-row">
                    <span><strong>Published:</strong> {dateLabel(depot.publishedAt)}</span>
                    <span><strong>Effective:</strong> {dateLabel(depot.effectiveDate)}</span>
                    <span><strong>Last Verified:</strong> {dateLabel(depot.lastVerifiedAt, 'Not verified')}</span>
                    {freshness.officialSourceUrl ? (
                      <a href={freshness.officialSourceUrl} target="_blank" rel="noreferrer" className="bdf-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                        Official Source <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    ) : (
                      <span><strong>Official Source:</strong> Unavailable</span>
                    )}
                  </div>

                  {/* Accessible Bus Availability (strictly gated) */}
                  <p className="bdf-hint" style={{ marginTop: '0.4rem' }}>
                    <strong>Accessible / Low-Floor Bus Availability: </strong>
                    {accessible.isSupported ? (
                      <span style={{ color: '#166534' }}>
                        <CheckCircle2 size={14} aria-hidden="true" /> {accessible.label} — {accessible.reason}
                      </span>
                    ) : (
                      <span>{accessible.label} ({accessible.reason})</span>
                    )}
                  </p>

                  {/* Aggregate Maintenance Schedule */}
                  <h4 className="bdf-sub-heading">Aggregate Preventive Maintenance Schedule</h4>
                  {depot.maintenanceSchedule.length === 0 ? (
                    <p className="bdf-hint">No published aggregate preventive maintenance schedule is currently linked for this depot.</p>
                  ) : (
                    depot.maintenanceSchedule.map((block) => (
                      <div
                        key={block.id}
                        className={`bdf-card${block.status === SOURCE_RECORD_STATUSES.SUPERSEDED ? ' bdf-card--superseded' : ''}`}
                        style={{ padding: '0.8rem', marginBottom: '0.55rem' }}
                      >
                        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.4rem' }}>
                          <strong>{block.programName}</strong>
                          <span className={`bdf-badge bdf-badge--${block.status}`}>{STATUS_LABELS[block.status] || block.status}</span>
                        </div>
                        <p className="bdf-hint" style={{ marginTop: '0.25rem' }}>
                          {block.cadenceLabel} · {block.scopeLevel}
                          {block.windowLabel ? ` · ${block.windowLabel}` : ''}
                        </p>
                        <p style={{ fontSize: '0.9rem', margin: '0.35rem 0' }}>{block.summary}</p>
                        <div className="bdf-meta-row" style={{ marginBottom: '0.25rem' }}>
                          <span>Published: {dateLabel(block.lastPublishedAt)}</span>
                          <span>Effective: {dateLabel(block.effectiveDate)}</span>
                          <span>Verified: {dateLabel(block.lastVerifiedAt, 'Not verified')}</span>
                        </div>
                        <StatusHistoryList entries={block.statusHistory} heading="Schedule revision history" />
                      </div>
                    ))
                  )}

                  {linkedTransfers.length > 0 && (
                    <div className="bdf-banner bdf-banner--info" style={{ marginTop: '0.6rem', marginBottom: '0.6rem' }}>
                      <ArrowLeftRight size={14} aria-hidden="true" />{' '}
                      <strong>Fleet Transfer Notice:</strong> {linkedTransfers.length} aggregate transfer record(s) linked (
                      {linkedTransfers.map((t) => `${t.direction} ${t.documentRef || t.id}`).join(', ')}).{' '}
                      {linkedTransfers[0].doubleCountWarning}
                    </div>
                  )}

                  <StatusHistoryList entries={depot.statusHistory} heading="Depot provenance & rename history" />

                  <div className="bdf-row-actions bdf-no-print">
                    <button
                      type="button"
                      className="bdf-btn"
                      onClick={() => {
                        setReportDraft((prev) => ({ ...prev, depotId: depot.id }));
                        setActiveTab('report');
                      }}
                    >
                      Report Recurring Defect
                    </button>
                    <button
                      type="button"
                      className="bdf-btn"
                      onClick={() => {
                        setPrintPreviewDepotId(depot.id);
                        setPrintPreviewReport(null);
                      }}
                    >
                      <Printer size={15} aria-hidden="true" />
                      Printable Contact Summary
                    </button>
                    {routing.grievancePortalUrl ? (
                      <a href={routing.grievancePortalUrl} target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
                        Official Grievance Portal
                      </a>
                    ) : routing.authorityPortalUrl ? (
                      <a href={routing.authorityPortalUrl} target="_blank" rel="noreferrer" className="bdf-btn bdf-link">
                        Authority Portal
                      </a>
                    ) : null}
                  </div>
                </article>
              );
            })
          )}
        </section>
      )}

      {/* TAB 2: Maintenance Disruptions & Fleet Transfers */}
      {activeTab === 'disruptions' && feed.state === SOURCE_FEED_STATES.READY && (
        <section id="bdf-panel-disruptions" role="tabpanel" aria-labelledby="bdf-tab-disruptions">
          <h2 className="bdf-section-heading">Maintenance-Caused Service Disruptions</h2>
          <p className="bdf-hint" style={{ marginBottom: '1rem' }}>
            Superseded notices stay visible for transparency and link directly to their current replacement.
          </p>

          {feed.disruptions.map((notice) => {
            const lineage = getNoticeLineage(notice.id, feed.disruptions);
            const freshness = evaluateRecordFreshness(notice, todayIso);
            const modifier =
              freshness.isSuperseded
                ? ' bdf-card--superseded'
                : freshness.isConflicting
                  ? ' bdf-card--conflict'
                  : freshness.isStale
                    ? ' bdf-card--stale'
                    : '';

            return (
              <article key={notice.id} className={`bdf-card${modifier}`}>
                <div className="bdf-depot-header">
                  <div>
                    <h3 className="bdf-sub-heading" style={{ marginTop: 0 }}>{notice.title}</h3>
                    <p className="bdf-hint">
                      Corridor: {notice.corridorSummary} · Jurisdiction: {notice.jurisdiction}
                      {notice.documentRef ? ` · Ref: ${notice.documentRef}` : ''}
                    </p>
                  </div>
                  <span className={`bdf-badge bdf-badge--${freshness.effectiveStatus}`}>
                    {STATUS_LABELS[freshness.effectiveStatus] || freshness.effectiveStatus}
                  </span>
                </div>
                <p style={{ margin: '0.5rem 0' }}>{notice.passengerImpact}</p>
                {lineage.replacedBy && (
                  <p className="bdf-banner bdf-banner--warning" style={{ marginTop: '0.5rem' }}>
                    <strong>Superseded:</strong> Replaced by <strong>{lineage.replacedBy.documentRef || lineage.replacedBy.id}</strong> ({lineage.replacedBy.title}). Do not rely on this older notice.
                  </p>
                )}
                {lineage.supersedes.length > 0 && (
                  <p className="bdf-hint">
                    Supersedes earlier notice: {lineage.supersedes.map((n) => n.documentRef || n.id).join(', ')}.
                  </p>
                )}
                {notice.conflictNote && (
                  <p className="bdf-banner bdf-banner--danger" role="alert">
                    <strong>Conflict detail:</strong> {notice.conflictNote}
                  </p>
                )}
                <div className="bdf-meta-row">
                  <span>Published: {dateLabel(notice.publishedAt)}</span>
                  <span>Effective: {dateLabel(notice.effectiveDate)}</span>
                  <span>Until: {dateLabel(notice.effectiveTo, 'Open / verify')}</span>
                  <span>Verified: {dateLabel(notice.lastVerifiedAt, 'Not verified')}</span>
                  {freshness.officialSourceUrl && (
                    <a href={freshness.officialSourceUrl} target="_blank" rel="noreferrer" className="bdf-link">
                      Official Source
                    </a>
                  )}
                </div>
                <StatusHistoryList entries={notice.statusHistory} heading="Notice status history" />
              </article>
            );
          })}

          <h2 className="bdf-section-heading" style={{ marginTop: '1.75rem' }}>Aggregate Fleet Transfer History</h2>
          {allTransfers.length === 0 ? (
            <p className="bdf-hint">No fleet transfers are recorded.</p>
          ) : (
            allTransfers.map((transfer) => (
              <article key={transfer.id} className="bdf-card">
                <div className="bdf-depot-header">
                  <div>
                    <h3 className="bdf-sub-heading" style={{ marginTop: 0 }}>
                      {transfer.fromDepotLabel} → {transfer.toDepotLabel}
                    </h3>
                    <p className="bdf-hint">
                      Effective: {dateLabel(transfer.effectiveDate)} · Published: {dateLabel(transfer.publishedAt)} · Ref: {transfer.documentRef || transfer.id}
                    </p>
                  </div>
                  <span className="bdf-badge bdf-badge--amended">{transfer.timing}</span>
                </div>
                <p style={{ margin: '0.45rem 0' }}>{transfer.vehicleBandSummary}</p>
                <p className="bdf-hint"><strong>Double-counting safeguard:</strong> {transfer.doubleCountWarning}</p>
                <StatusHistoryList entries={transfer.statusHistory} heading="Transfer history" />
              </article>
            ))
          )}
        </section>
      )}

      {/* TAB 3: Fitness Policies */}
      {activeTab === 'policies' && (
        <section id="bdf-panel-policies" role="tabpanel" aria-labelledby="bdf-tab-policies">
          <h2 className="bdf-section-heading">Vehicle Fitness & Inspection Policy References</h2>
          <p className="bdf-hint" style={{ marginBottom: '1rem' }}>
            Links to official statutory and transport-authority references with explicit provenance dates.
          </p>
          {initialPolicies.map((policy) => (
            <article key={policy.id} className="bdf-card">
              <div className="bdf-depot-header">
                <div>
                  <h3 className="bdf-sub-heading" style={{ marginTop: 0 }}>{policy.title}</h3>
                  <p className="bdf-hint">
                    {policy.authorityName} · Jurisdiction: <strong>{policy.jurisdiction}</strong>
                    {policy.documentRef ? ` · ${policy.documentRef}` : ''}
                  </p>
                </div>
                <span className={`bdf-badge bdf-badge--${policy.status}`}>
                  {STATUS_LABELS[policy.status] || policy.status}
                </span>
              </div>
              <p style={{ margin: '0.5rem 0' }}>{policy.plainSummary}</p>
              <p className="bdf-hint">{policy.scopeNote}</p>
              <div className="bdf-meta-row">
                <span>Published: {dateLabel(policy.publishedAt)}</span>
                <span>Effective: {dateLabel(policy.effectiveDate)}</span>
                <span>Last Verified: {dateLabel(policy.lastVerifiedAt, 'Not verified')}</span>
                {policy.officialSourceUrl && (
                  <a href={policy.officialSourceUrl} target="_blank" rel="noreferrer" className="bdf-link" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    Open Official Source <ExternalLink size={13} aria-hidden="true" />
                  </a>
                )}
              </div>
              <StatusHistoryList entries={policy.statusHistory} heading="Policy verification history" />
            </article>
          ))}
        </section>
      )}

      {/* TAB 4: Public Report Form for Recurring Safety or Accessibility Defects */}
      {activeTab === 'report' && (
        <section id="bdf-panel-report" role="tabpanel" aria-labelledby="bdf-tab-report">
          <div className="bdf-banner bdf-banner--info" role="note">
            <strong>Separate from Official Disclosures: </strong>
            Reports prepared here are <strong>unverified citizen drafts</strong> and are never merged into official fleet-level disclosures.
            Do <strong>not</strong> enter personal IDs, phone numbers, driver/conductor names, exact GPS coordinates, or depot security vulnerabilities.
          </div>

          <div className="bdf-two-col">
            <form className="bdf-card" onSubmit={handleSubmitReport} noValidate aria-labelledby="bdf-report-form-title">
              <h2 id="bdf-report-form-title" className="bdf-section-heading">
                Prepare Recurring Defect Report
              </h2>

              {reportErrors.length > 0 && (
                <div className="bdf-banner bdf-banner--danger" role="alert">
                  <strong>Please correct the following:</strong>
                  <ul style={{ margin: '0.35rem 0 0', paddingLeft: '1.2rem' }}>
                    {reportErrors.map((err) => (
                      <li key={err}>{err}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="bdf-field" style={{ marginBottom: '0.8rem' }}>
                <label className="bdf-label" htmlFor="bdf-report-depot">Depot & Transport Authority</label>
                <select
                  id="bdf-report-depot"
                  className="bdf-select"
                  value={reportDraft.depotId}
                  onChange={(e) => setReportDraft((prev) => ({ ...prev, depotId: e.target.value }))}
                >
                  {initialDepots.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.authorityShortCode} — {d.name} ({d.serviceRegion})
                    </option>
                  ))}
                </select>
              </div>

              <div className="bdf-field" style={{ marginBottom: '0.8rem' }}>
                <label className="bdf-label" htmlFor="bdf-report-category">Defect Category</label>
                <select
                  id="bdf-report-category"
                  className="bdf-select"
                  value={reportDraft.categoryId}
                  onChange={(e) => setReportDraft((prev) => ({ ...prev, categoryId: e.target.value }))}
                >
                  {DEFECT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div className="bdf-field" style={{ marginBottom: '0.8rem' }}>
                <label className="bdf-label" htmlFor="bdf-report-frequency">How often does this happen?</label>
                <select
                  id="bdf-report-frequency"
                  className="bdf-select"
                  value={reportDraft.frequencyId}
                  onChange={(e) => setReportDraft((prev) => ({ ...prev, frequencyId: e.target.value }))}
                >
                  {RECURRING_FREQUENCIES.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </div>

              <div className="bdf-grid" style={{ marginBottom: '0.8rem' }}>
                <div className="bdf-field">
                  <label className="bdf-label" htmlFor="bdf-report-route">Route or corridor label (optional)</label>
                  <input
                    id="bdf-report-route"
                    type="text"
                    className="bdf-input"
                    maxLength={MAX_ROUTE_LABEL_LENGTH}
                    value={reportDraft.routeLabel}
                    onChange={(e) => setReportDraft((prev) => ({ ...prev, routeLabel: e.target.value }))}
                    placeholder="e.g., Ring Road South Corridor"
                  />
                </div>
                <div className="bdf-field">
                  <label className="bdf-label" htmlFor="bdf-report-date">Observation Date</label>
                  <input
                    id="bdf-report-date"
                    type="date"
                    className="bdf-input"
                    max={todayIso}
                    value={reportDraft.observedDate}
                    onChange={(e) => setReportDraft((prev) => ({ ...prev, observedDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="bdf-field" style={{ marginBottom: '0.9rem' }}>
                <label className="bdf-label" htmlFor="bdf-report-desc">Description (privacy-safe & non-security)</label>
                <textarea
                  id="bdf-report-desc"
                  className="bdf-textarea"
                  maxLength={MAX_REPORT_DESCRIPTION_LENGTH}
                  value={reportDraft.description}
                  onChange={(e) => setReportDraft((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Describe the recurring safety or accessibility barrier observed on the route corridor."
                />
                <p className="bdf-hint">{reportDraft.description.length}/{MAX_REPORT_DESCRIPTION_LENGTH} characters.</p>
              </div>

              <button type="submit" className="bdf-btn bdf-btn--primary">
                Prepare Report & Grievance Route
              </button>
            </form>

            {/* Official Grievance Routing Panel */}
            <aside className="bdf-card" aria-labelledby="bdf-routing-title">
              <h2 id="bdf-routing-title" className="bdf-section-heading">Official Grievance Routing</h2>
              {(() => {
                const routing = routeReportToGrievanceChannel(selectedReportDepot);
                return (
                  <>
                    <p><strong>Authority:</strong> {routing.authorityName || 'Select a depot'}</p>
                    <p><strong>Jurisdiction:</strong> {routing.jurisdiction || '—'}</p>
                    <p><strong>Channel:</strong> {routing.channelLabel}</p>
                    {routing.fallbackNotice && (
                      <div className="bdf-banner bdf-banner--warning">{routing.fallbackNotice}</div>
                    )}
                    <ul style={{ paddingLeft: '1.1rem', lineHeight: 1.7 }}>
                      {routing.grievancePortalUrl && (
                        <li>
                          Grievance portal:{' '}
                          <a href={routing.grievancePortalUrl} target="_blank" rel="noreferrer" className="bdf-link">
                            {routing.grievancePortalUrl}
                          </a>
                        </li>
                      )}
                      {routing.authorityPortalUrl && (
                        <li>
                          Authority website:{' '}
                          <a href={routing.authorityPortalUrl} target="_blank" rel="noreferrer" className="bdf-link">
                            {routing.authorityPortalUrl}
                          </a>
                        </li>
                      )}
                      {routing.helplineHref && (
                        <li>
                          Helpline:{' '}
                          <a href={routing.helplineHref} className="bdf-link">{routing.helplineDisplay}</a>
                        </li>
                      )}
                      {routing.emailHref && (
                        <li>
                          Email:{' '}
                          <a href={routing.emailHref} className="bdf-link">{routing.emailDisplay}</a>
                        </li>
                      )}
                    </ul>
                    <p className="bdf-hint">{routing.responseTimelineNote}</p>
                    <p className="bdf-hint" style={{ marginTop: '0.5rem' }}>
                      <strong>Important:</strong> {routing.directSubmissionWarning}
                    </p>
                    {selectedReportDepot && (
                      <div className="bdf-row-actions">
                        <button
                          type="button"
                          className="bdf-btn"
                          onClick={() => {
                            setPrintPreviewDepotId(selectedReportDepot.id);
                            setPrintPreviewReport(latestCreatedReport);
                          }}
                        >
                          <Printer size={15} aria-hidden="true" />
                          Preview Printable Summary
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </aside>
          </div>

          {/* Prepared Citizen Reports List (strictly separated) */}
          <div className="bdf-card" aria-labelledby="bdf-citizen-list-title">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.5rem', alignItems: 'center' }}>
              <h3 id="bdf-citizen-list-title" className="bdf-sub-heading" style={{ margin: 0 }}>
                Prepared Citizen Defect Report Drafts ({citizenReports.length})
              </h3>
              {citizenReports.length > 0 && (
                <button type="button" className="bdf-btn" onClick={handleExportJson}>
                  <Download size={15} aria-hidden="true" />
                  Export Sanitized JSON
                </button>
              )}
            </div>
            {citizenReports.length === 0 ? (
              <p className="bdf-hint" style={{ marginTop: '0.5rem' }}>
                No citizen defect drafts prepared yet. Drafts stay strictly separate from official fleet-level disclosures.
              </p>
            ) : (
              citizenReports.map((rpt) => {
                const depot = initialDepots.find((d) => d.id === rpt.depotId);
                return (
                  <article key={rpt.id} className="bdf-card" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                    <div className="bdf-depot-header">
                      <strong>{rpt.categoryLabel} — {rpt.depotName}</strong>
                      <span className="bdf-badge bdf-badge--citizen">Unverified Citizen Draft</span>
                    </div>
                    <p className="bdf-hint">
                      Route: {rpt.routeLabel} · Observed: {rpt.observedDate} · Frequency: {rpt.frequencyLabel}
                    </p>
                    <p style={{ margin: '0.4rem 0' }}>{rpt.description}</p>
                    <p className="bdf-hint">{rpt.disclaimer}</p>
                    <div className="bdf-row-actions">
                      {depot && (
                        <button type="button" className="bdf-btn" onClick={() => handlePrintSummary(depot, rpt)}>
                          <Printer size={14} aria-hidden="true" />
                          Print Summary
                        </button>
                      )}
                      <button type="button" className="bdf-btn bdf-btn--danger" onClick={() => handleRemoveReport(rpt.id)}>
                        <Trash2 size={14} aria-hidden="true" />
                        Remove Draft
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* Printable Preview Panel */}
      {previewDepot && (
        <section className="bdf-card" aria-labelledby="bdf-print-preview-title" style={{ marginTop: '1.5rem' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h2 id="bdf-print-preview-title" className="bdf-section-heading" style={{ margin: 0 }}>
              Printable Depot Contact & Complaint Summary
            </h2>
            <div className="bdf-no-print" style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
              <button type="button" className="bdf-btn bdf-btn--primary" onClick={() => handlePrintSummary(previewDepot, printPreviewReport)}>
                <Printer size={15} aria-hidden="true" />
                Print
              </button>
              <button type="button" className="bdf-btn" onClick={() => handleCopySummary(printableText)}>
                <ClipboardCopy size={15} aria-hidden="true" />
                Copy Text
              </button>
              <button type="button" className="bdf-btn" onClick={() => { setPrintPreviewDepotId(null); setPrintPreviewReport(null); }}>
                Close Preview
              </button>
            </div>
          </div>
          <pre className="bdf-pre" style={{ marginTop: '0.75rem' }}>{printableText}</pre>
        </section>
      )}

      {/* Accessible Glossary Modal */}
      {glossaryOpen && (
        <div
          className="bdf-dialog-backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setGlossaryOpen(false); }}
        >
          <div className="bdf-dialog" role="dialog" aria-modal="true" aria-labelledby="bdf-glossary-title">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h2 id="bdf-glossary-title" className="bdf-section-heading" style={{ margin: 0 }}>
                Plain-Language Glossary
              </h2>
              <button type="button" className="bdf-btn" onClick={() => setGlossaryOpen(false)} aria-label="Close glossary">
                <X size={16} aria-hidden="true" />
                Close
              </button>
            </div>
            <dl style={{ marginTop: '0.75rem' }}>
              {FITNESS_GLOSSARY.map((item) => (
                <div key={item.term} style={{ marginBottom: '0.85rem' }}>
                  <dt style={{ fontWeight: 700 }}>{item.term}</dt>
                  <dd style={{ margin: '0.2rem 0 0', color: '#334155', lineHeight: 1.5 }}>{item.plainDefinition}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
