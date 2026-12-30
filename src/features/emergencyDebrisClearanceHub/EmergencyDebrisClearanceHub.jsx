/**
 * Emergency Debris Clearance & Blocked Access Coordination Hub (#8057).
 *
 * Isolated auto-discovered route under `/learn/emergency-debris-clearance-hub`.
 * Reuses StandardPageHeader and AsyncStatePanel; supports keyboard-accessible
 * tabs, low-bandwidth compact view, explicit loading/empty/error/stale-data/
 * unavailable-source states, approximate-location reporting, multi-agency
 * ownership routing, routine-vs-emergency separation, and sensitive-route
 * non-exposure.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import StandardPageHeader from '../../components/common/StandardPageHeader.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/common/AsyncStatePanel.jsx';
import {
  CITIZEN_SAFETY_STEPS,
  HUB_REFERENCE_DATE,
  OFFICIAL_SOURCES,
  PLAIN_LANGUAGE_GLOSSARY,
  SEED_BLOCKAGE_REPORTS,
  TRIAGE_COMPARISON_GUIDE,
} from './catalog.js';
import {
  ASSET_TYPES,
  PRIORITY_TIERS,
  REPORT_STATUSES,
} from './schema.js';
import {
  buildHubSummary,
  buildPrintableBrief,
  buildStatusUpdatePatch,
  detectDuplicateCorridors,
  evaluateReportFreshness,
  evaluateSourceFreshness,
  filterAndSortReports,
} from './engine.js';
import {
  deleteLocalReport,
  loadLocalReports,
  saveLocalReport,
  updateLocalReport,
} from './storage.js';
import { safeOfficialUrl } from './privacy.js';
import ReportIntakePanel from './ReportIntakePanel.jsx';
import './workspace.css';

const TABS = [
  { id: 'board', label: 'Coordination board' },
  { id: 'report', label: 'Report blockage' },
  { id: 'triage', label: 'Routine vs. emergency' },
  { id: 'sources', label: 'Official sources' },
  { id: 'glossary', label: 'Safety & glossary' },
];

const SOURCE_BY_ID = new Map(OFFICIAL_SOURCES.map((s) => [s.id, s]));
const ASSET_LABEL = new Map(ASSET_TYPES.map((a) => [a.id, a.label]));
const PRIORITY_LABEL = new Map(PRIORITY_TIERS.map((p) => [p.id, p.label]));
const STATUS_LABEL = new Map(REPORT_STATUSES.map((s) => [s.id, s.label]));

const VIEW_STATES = [
  { id: 'ready', label: 'Ready' },
  { id: 'loading', label: 'Loading' },
  { id: 'empty', label: 'Empty' },
  { id: 'error', label: 'Error' },
  { id: 'stale', label: 'Stale data' },
  { id: 'unavailable', label: 'Unavailable source' },
];

const DEFAULT_FILTERS = {
  query: '',
  scope: 'emergency_only',
  state: 'all',
  assetType: 'all',
  priorityTier: 'all',
  ownershipMode: 'all',
  freshness: 'all',
  sortBy: 'priority',
};

function priorityBadgeTone(tier) {
  if (tier === 'critical_emergency_access') return 'danger';
  if (tier === 'urgent_public_hazard') return 'warning';
  if (tier === 'routine_maintenance') return 'info';
  return 'neutral';
}

function ReportCard({
  report,
  freshness,
  lowBandwidth,
  onUpdateLocalStatus,
  onDeleteLocal,
}) {
  const [showBrief, setShowBrief] = useState(false);
  const [showUpdate, setShowUpdate] = useState(false);
  const [nextStatus, setNextStatus] = useState(report.status);
  const [updateNote, setUpdateNote] = useState('');
  const [agencyRef, setAgencyRef] = useState('');

  const isLocal = report.dataKind === 'local_user_draft';
  const briefText = useMemo(
    () => (showBrief ? buildPrintableBrief(report, OFFICIAL_SOURCES) : ''),
    [showBrief, report],
  );

  const handleStatusSave = (e) => {
    e.preventDefault();
    onUpdateLocalStatus(report, nextStatus, { note: updateNote, agencyRef });
    setUpdateNote('');
    setAgencyRef('');
    setShowUpdate(false);
  };

  return (
    <article
      className={`edch-card${
        freshness.hasUnavailableSource
          ? ' edch-card--unavailable'
          : freshness.isStale
            ? ' edch-card--stale'
            : ''
      }`}
    >
      <div className="edch-card__top">
        <div className="edch-badges">
          <span className={`edch-badge edch-badge--${priorityBadgeTone(report.priorityTier)}`}>
            {PRIORITY_LABEL.get(report.priorityTier) || report.priorityTier}
          </span>
          <span className="edch-badge edch-badge--neutral">
            {STATUS_LABEL.get(report.status) || report.status}
          </span>
          <span className="edch-badge edch-badge--outline">
            {report.ownershipMode === 'multi_agency'
              ? 'Multi-agency ownership'
              : report.ownershipMode === 'unverified'
                ? 'Ownership unverified'
                : 'Single agency'}
          </span>
          {report.locationQuality === 'insufficient' && (
            <span className="edch-badge edch-badge--warning">Insufficient location</span>
          )}
          {freshness.status === 'stale' && (
            <span className="edch-badge edch-badge--warning">Stale notice</span>
          )}
          {freshness.status === 'unavailable_source' && (
            <span className="edch-badge edch-badge--danger">Unavailable source</span>
          )}
          {isLocal ? (
            <span className="edch-badge edch-badge--info">Local browser draft</span>
          ) : (
            <span className="edch-badge edch-badge--outline">Illustrative demo</span>
          )}
        </div>
        <span className="edch-ref">
          Ref: <code>{report.trackingRef}</code>
          {report.agencyRefMasked ? ` · Portal: ${report.agencyRefMasked}` : ''}
        </span>
      </div>

      <h3 className="edch-card__title">{report.title}</h3>
      <p className="edch-card__summary">{report.summary}</p>

      {report.operationalRouteWithheld && (
        <div className="edch-callout edch-callout--info">
          <strong>Emergency access barrier:</strong> Affects emergency-service access — specific
          operational route details are withheld from this public coordination view.
        </div>
      )}

      {freshness.reasons.length > 0 && (
        <div
          className={`edch-callout edch-callout--${
            freshness.hasUnavailableSource ? 'danger' : 'warning'
          }`}
        >
          <strong>Data freshness / availability:</strong> {freshness.reasons.join(' ')}
        </div>
      )}

      <dl className={`edch-dl${lowBandwidth ? ' edch-dl--compact' : ''}`}>
        <dt>Asset type</dt>
        <dd>{ASSET_LABEL.get(report.assetType) || report.assetType}</dd>
        <dt>Approximate location</dt>
        <dd>
          {report.wardOrLocality || 'Missing ward/locality'}, {report.district}, {report.state}
          {report.nearestLandmark ? ` — ${report.nearestLandmark}` : ''}
        </dd>
        <dt>Lead authority</dt>
        <dd>{report.primaryAgency}</dd>
        {report.coordinatingAgencies?.length > 0 && (
          <>
            <dt>Coordinating agencies</dt>
            <dd>{report.coordinatingAgencies.join(' · ')}</dd>
          </>
        )}
        <dt>Evidence method</dt>
        <dd>
          {report.evidenceModality.replace(/_/g, ' ')}
          {report.evidenceFileMeta
            ? ` (metadata only: ${report.evidenceFileMeta.fileNameSanitized}, not uploaded)`
            : ''}
        </dd>
        <dt>Observed / confirmed</dt>
        <dd>
          {report.reportedDate} / {report.lastConfirmedAt || 'unconfirmed'}
        </dd>
      </dl>

      {!lowBandwidth && report.evidenceDescription && (
        <p className="edch-small">
          <strong>Accessible evidence note:</strong> {report.evidenceDescription}
        </p>
      )}

      {report.sourceIds?.length > 0 && (
        <p className="edch-small">
          <strong>Sources:</strong>{' '}
          {report.sourceIds.map((sid, idx) => {
            const src = SOURCE_BY_ID.get(sid);
            const href = safeOfficialUrl(src?.url || '');
            if (!src || !href) return null;
            return (
              <span key={sid}>
                {idx > 0 ? ' · ' : ''}
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {src.title}
                </a>{' '}
                ({src.jurisdiction}, {src.lastVerifiedAt})
              </span>
            );
          })}
        </p>
      )}

      <div className="edch-actions">
        <button
          type="button"
          className="edch-btn edch-btn--secondary"
          onClick={() => setShowBrief((prev) => !prev)}
          aria-expanded={showBrief}
        >
          {showBrief ? 'Hide plain-text brief' : 'View plain-text brief'}
        </button>

        {isLocal && (
          <>
            <button
              type="button"
              className="edch-btn edch-btn--secondary"
              onClick={() => setShowUpdate((prev) => !prev)}
              aria-expanded={showUpdate}
            >
              Update status / ref
            </button>
            <button
              type="button"
              className="edch-btn edch-btn--danger-outline"
              onClick={() => onDeleteLocal(report.id)}
            >
              Delete local draft
            </button>
          </>
        )}
      </div>

      {showBrief && (
        <pre className="edch-pre" aria-label={`Plain-text brief for ${report.trackingRef}`}>
          {briefText}
        </pre>
      )}

      {isLocal && showUpdate && (
        <form className="edch-inline-form" onSubmit={handleStatusSave}>
          <div className="edch-field-row">
            <div className="edch-field">
              <label htmlFor={`status-${report.id}`}>New local status</label>
              <select
                id={`status-${report.id}`}
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value)}
              >
                {REPORT_STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="edch-field">
              <label htmlFor={`ref-${report.id}`}>Official portal ref (masked)</label>
              <input
                id={`ref-${report.id}`}
                value={agencyRef}
                onChange={(e) => setAgencyRef(e.target.value)}
                placeholder="e.g., GRV-2026-1234"
              />
            </div>
          </div>
          <div className="edch-field">
            <label htmlFor={`note-${report.id}`}>Follow-up note (public landmark only)</label>
            <input
              id={`note-${report.id}`}
              value={updateNote}
              onChange={(e) => setUpdateNote(e.target.value)}
              placeholder="e.g., Added public bus stop landmark"
            />
          </div>
          <button type="submit" className="edch-btn edch-btn--primary">
            Save local update
          </button>
        </form>
      )}
    </article>
  );
}

export default function EmergencyDebrisClearanceHub() {
  const [activeTab, setActiveTab] = useState('board');
  const [viewState, setViewState] = useState('ready');
  const [lowBandwidth, setLowBandwidth] = useState(false);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [localReports, setLocalReports] = useState([]);
  const [boardAnnouncement, setBoardAnnouncement] = useState('');
  const tabRefs = useRef([]);

  useEffect(() => {
    setLocalReports(loadLocalReports());
  }, []);

  const allReports = useMemo(
    () => [...localReports, ...SEED_BLOCKAGE_REPORTS],
    [localReports],
  );

  const summary = useMemo(
    () => buildHubSummary(allReports, OFFICIAL_SOURCES, HUB_REFERENCE_DATE),
    [allReports],
  );

  const availableStates = useMemo(
    () => [...new Set(allReports.map((r) => r.state).filter(Boolean))].sort(),
    [allReports],
  );

  const duplicateClusters = useMemo(
    () => detectDuplicateCorridors(allReports),
    [allReports],
  );

  const visibleReports = useMemo(
    () => filterAndSortReports(allReports, filters, OFFICIAL_SOURCES, HUB_REFERENCE_DATE),
    [allReports, filters],
  );

  const routineReports = useMemo(
    () =>
      filterAndSortReports(
        allReports,
        { scope: 'routine_only', sortBy: 'newest' },
        OFFICIAL_SOURCES,
        HUB_REFERENCE_DATE,
      ),
    [allReports],
  );

  const handleSaveReport = (packet) => {
    const result = saveLocalReport(packet);
    setLocalReports(result.reports);
    setBoardAnnouncement(
      `Saved local report ${packet.trackingRef}. Switch to Coordination board to track it.`,
    );
    return result;
  };

  const handleUpdateLocalStatus = (report, nextStatus, opts) => {
    const patch = buildStatusUpdatePatch(report, nextStatus, opts);
    const result = updateLocalReport(report.id, patch);
    setLocalReports(result.reports);
    setBoardAnnouncement(`Updated ${report.trackingRef} to ${nextStatus.replace(/_/g, ' ')}.`);
  };

  const handleDeleteLocal = (id) => {
    const next = deleteLocalReport(id);
    setLocalReports(next);
    setBoardAnnouncement('Deleted local browser draft.');
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    setActiveTab(TABS[nextIndex].id);
    tabRefs.current[nextIndex]?.focus();
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  return (
    <div className={`edch-root${lowBandwidth ? ' edch-root--low-bw' : ''}`}>
      <div className="edch-container">
        <StandardPageHeader
          eyebrow="Disaster & Public Access Coordination"
          badgeText="Local coordination tool — not live dispatch"
          badgeType="warning"
          align="left"
          breadcrumbs={[
            { label: 'Home', to: '/' },
            { label: 'Learn', to: '/learn' },
            { label: 'Emergency debris clearance & blocked access hub' },
          ]}
          title="Emergency Debris Clearance & Blocked Access Coordination Hub"
          subtitle="Coordinate blocked public roads, storm drains, footpaths, and essential access routes after storms, fires, or other incidents. Prioritises emergency-service access without exposing sensitive operational routes, tracks masked references locally, and cites official government sources."
        />

        <div className="edch-callout edch-callout--danger" role="region" aria-label="Life safety notice">
          <strong>Active danger right now?</strong> For fire, downed power lines, gas leaks,
          rising floodwater, trapped residents, or blocked emergency vehicles, call{' '}
          <strong>112 (ERSS)</strong> immediately from a safe distance. Official reference:{' '}
          <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
            https://112.gov.in/
          </a>
          . Civic Help Setu does <strong>not</strong> dispatch crews, submit complaints to
          government servers, or guarantee clearance timelines.
        </div>

        <div className="edch-toolbar" aria-label="Display options">
          <div className="edch-toolbar__group" role="group" aria-label="Display state preview">
            <span className="edch-small"><strong>Display state:</strong></span>
            {VIEW_STATES.map((st) => (
              <button
                key={st.id}
                type="button"
                className={`edch-chip${viewState === st.id ? ' edch-chip--active' : ''}`}
                aria-pressed={viewState === st.id}
                onClick={() => setViewState(st.id)}
              >
                {st.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`edch-chip${lowBandwidth ? ' edch-chip--active' : ''}`}
            aria-pressed={lowBandwidth}
            onClick={() => setLowBandwidth((prev) => !prev)}
          >
            {lowBandwidth ? 'Low-bandwidth mode: On' : 'Low-bandwidth mode: Off'}
          </button>
        </div>

        <section className="edch-summary-strip" aria-label="Coordination summary">
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.criticalCount}</span>
            <span className="edch-stat-label">Critical emergency-access items</span>
          </div>
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.multiAgencyCount}</span>
            <span className="edch-stat-label">Multi-agency ownership cases</span>
          </div>
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.insufficientLocationCount}</span>
            <span className="edch-stat-label">Held for location detail</span>
          </div>
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.routineCount}</span>
            <span className="edch-stat-label">Routine items separated</span>
          </div>
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.staleReportCount}</span>
            <span className="edch-stat-label">Stale or overdue notices</span>
          </div>
          <div className="edch-stat-card">
            <span className="edch-stat-value">{summary.unavailableSourceCount}</span>
            <span className="edch-stat-label">Unavailable upstream sources</span>
          </div>
        </section>

        <div role="tablist" aria-label="Coordination hub sections" className="edch-tablist">
          {TABS.map((tab, idx) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              id={`edch-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              aria-controls={`edch-panel-${tab.id}`}
              tabIndex={activeTab === tab.id ? 0 : -1}
              className={`edch-tab${activeTab === tab.id ? ' edch-tab--active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, idx)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <p className="edch-sr-only" aria-live="polite">
          {boardAnnouncement}
        </p>

        {viewState === 'loading' && (
          <LoadingState
            title="Loading coordination records"
            message="Checking local drafts and official source verification dates..."
          />
        )}

        {viewState === 'error' && (
          <ErrorState
            title="Unable to load clearance coordination feed"
            errorCode="SOURCE_READ_ERROR"
            message="Local or upstream status data could not be loaded right now. For active danger call 112. No replacement contacts or timelines are fabricated."
            onRetry={() => setViewState('ready')}
            retryLabel="Retry loading hub"
          />
        )}

        {viewState === 'empty' && (
          <EmptyState
            title="No blocked-access reports available"
            message="There are currently no matching blockage records in this view. Prepare a local report or return to the full coordination board."
            actionLabel="Return to ready view"
            onAction={() => setViewState('ready')}
            provenanceNote="Civic Help Setu shows illustrative demo records until local drafts are added."
          />
        )}

        {viewState === 'stale' && (
          <div className="edch-callout edch-callout--warning" role="alert">
            <h2>Stale data notice</h2>
            <p>
              One or more blockage reports or official reference dates exceed the freshness SLA
              (&gt;7 days for active blockage notices; source-specific 30–180 day SLAs). Confirm
              conditions on the linked official portals before acting.
            </p>
            <button
              type="button"
              className="edch-btn edch-btn--secondary"
              onClick={() => {
                setFilters({ ...DEFAULT_FILTERS, scope: 'all', freshness: 'stale' });
                setActiveTab('board');
                setViewState('ready');
              }}
            >
              View stale items only
            </button>
          </div>
        )}

        {viewState === 'unavailable' && (
          <div className="edch-callout edch-callout--danger" role="alert">
            <h2>Upstream source unavailable</h2>
            <p>
              A linked agency status feed could not be verified. Civic Help Setu does{' '}
              <strong>not</strong> invent substitute helpline numbers, crew availability, or
              clearance ETAs. Use official fallbacks:{' '}
              <a href="https://112.gov.in/" target="_blank" rel="noopener noreferrer">
                ERSS 112
              </a>
              ,{' '}
              <a href="https://pgportal.gov.in/" target="_blank" rel="noopener noreferrer">
                CPGRAMS
              </a>
              , or{' '}
              <a
                href="https://www.india.gov.in/official-website-states-and-union-territories"
                target="_blank"
                rel="noopener noreferrer"
              >
                National Portal — States &amp; UTs
              </a>
              .
            </p>
            <button
              type="button"
              className="edch-btn edch-btn--secondary"
              onClick={() => {
                setFilters({ ...DEFAULT_FILTERS, scope: 'all', freshness: 'unavailable' });
                setActiveTab('board');
                setViewState('ready');
              }}
            >
              Inspect affected records
            </button>
          </div>
        )}

        {viewState === 'ready' && (
          <>
            <div
              id="edch-panel-board"
              role="tabpanel"
              aria-labelledby="edch-tab-board"
              hidden={activeTab !== 'board'}
            >
              <section className="edch-panel">
                <div className="edch-panel-head">
                  <h2>Coordination board</h2>
                  <p className="edch-muted">
                    Reference date: <strong>{HUB_REFERENCE_DATE}</strong>. Routine maintenance is
                    filtered out by default so emergency-access barriers stay visible. Sample items
                    are marked <em>Illustrative demo</em>.
                  </p>
                </div>

                {duplicateClusters.length > 0 && (
                  <div className="edch-callout edch-callout--info" role="status">
                    <strong>Overlapping corridor check:</strong>{' '}
                    {duplicateClusters.length} corridor cluster(s) share ward and asset type.
                  </div>
                )}

                <div className="edch-filters" aria-label="Filter blockage reports">
                  <div className="edch-field">
                    <label htmlFor="filter-q">Search ref, landmark, or authority</label>
                    <input
                      id="filter-q"
                      value={filters.query}
                      onChange={(e) => setFilters((p) => ({ ...p, query: e.target.value }))}
                      placeholder="e.g., CHS-DEB-1041, clinic, PWD"
                    />
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-scope">Queue view</label>
                    <select
                      id="filter-scope"
                      value={filters.scope}
                      onChange={(e) => setFilters((p) => ({ ...p, scope: e.target.value }))}
                    >
                      <option value="emergency_only">Emergency &amp; access barriers only</option>
                      <option value="all">All records (incl. routine)</option>
                      <option value="routine_only">Routine maintenance only</option>
                    </select>
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-state">State</label>
                    <select
                      id="filter-state"
                      value={filters.state}
                      onChange={(e) => setFilters((p) => ({ ...p, state: e.target.value }))}
                    >
                      <option value="all">All states</option>
                      {availableStates.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-asset">Asset type</label>
                    <select
                      id="filter-asset"
                      value={filters.assetType}
                      onChange={(e) => setFilters((p) => ({ ...p, assetType: e.target.value }))}
                    >
                      <option value="all">All assets</option>
                      {ASSET_TYPES.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-ownership">Ownership</label>
                    <select
                      id="filter-ownership"
                      value={filters.ownershipMode}
                      onChange={(e) =>
                        setFilters((p) => ({ ...p, ownershipMode: e.target.value }))
                      }
                    >
                      <option value="all">Any ownership</option>
                      <option value="multi_agency">Multi-agency only</option>
                      <option value="single_agency">Single agency</option>
                      <option value="unverified">Unverified / needs location</option>
                    </select>
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-freshness">Freshness</label>
                    <select
                      id="filter-freshness"
                      value={filters.freshness}
                      onChange={(e) => setFilters((p) => ({ ...p, freshness: e.target.value }))}
                    >
                      <option value="all">All statuses</option>
                      <option value="fresh">Fresh</option>
                      <option value="stale">Stale / unavailable</option>
                      <option value="unavailable">Unavailable source only</option>
                    </select>
                  </div>
                  <div className="edch-field">
                    <label htmlFor="filter-sort">Sort by</label>
                    <select
                      id="filter-sort"
                      value={filters.sortBy}
                      onChange={(e) => setFilters((p) => ({ ...p, sortBy: e.target.value }))}
                    >
                      <option value="priority">Priority tier</option>
                      <option value="newest">Most recent</option>
                      <option value="ref">Tracking reference</option>
                    </select>
                  </div>
                </div>

                {visibleReports.length === 0 ? (
                  <EmptyState
                    compact
                    title="No reports match your filters"
                    message="Try clearing search keywords or switching Queue view to All records."
                    actionLabel="Reset filters"
                    onAction={resetFilters}
                  />
                ) : (
                  <div className="edch-card-grid">
                    {visibleReports.map((report) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        freshness={evaluateReportFreshness(
                          report,
                          OFFICIAL_SOURCES,
                          HUB_REFERENCE_DATE,
                        )}
                        lowBandwidth={lowBandwidth}
                        onUpdateLocalStatus={handleUpdateLocalStatus}
                        onDeleteLocal={handleDeleteLocal}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div
              id="edch-panel-report"
              role="tabpanel"
              aria-labelledby="edch-tab-report"
              hidden={activeTab !== 'report'}
            >
              <ReportIntakePanel onSaveReport={handleSaveReport} lowBandwidth={lowBandwidth} />
            </div>

            <div
              id="edch-panel-triage"
              role="tabpanel"
              aria-labelledby="edch-tab-triage"
              hidden={activeTab !== 'triage'}
            >
              <section className="edch-panel">
                <h2>Emergency hazards vs. routine maintenance</h2>
                <p className="edch-muted">
                  Separating life-safety hazards from routine street upkeep helps ensure blocked
                  ambulance, shelter, and accessible footpaths are never buried under standard
                  sweeping complaints.
                </p>

                <div className="edch-triage-grid">
                  {TRIAGE_COMPARISON_GUIDE.map((item) => (
                    <article key={item.id} className="edch-card">
                      <span className={`edch-badge edch-badge--${item.badgeTone}`}>
                        {item.label}
                      </span>
                      <ul className="edch-list">
                        {item.examples.map((ex) => (
                          <li key={ex}>{ex}</li>
                        ))}
                      </ul>
                      <p className="edch-small">
                        <strong>Recommended channel:</strong> {item.channelGuidance}
                      </p>
                    </article>
                  ))}
                </div>

                <h3>Separated routine maintenance queue ({routineReports.length})</h3>
                {routineReports.length === 0 ? (
                  <EmptyState
                    compact
                    title="No routine maintenance items"
                    message="Routine upkeep reports filed locally will appear here separately from emergency hazards."
                  />
                ) : (
                  <div className="edch-card-grid">
                    {routineReports.map((report) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        freshness={evaluateReportFreshness(
                          report,
                          OFFICIAL_SOURCES,
                          HUB_REFERENCE_DATE,
                        )}
                        lowBandwidth={lowBandwidth}
                        onUpdateLocalStatus={handleUpdateLocalStatus}
                        onDeleteLocal={handleDeleteLocal}
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div
              id="edch-panel-sources"
              role="tabpanel"
              aria-labelledby="edch-tab-sources"
              hidden={activeTab !== 'sources'}
            >
              <section className="edch-panel">
                <h2>Official government &amp; statutory sources</h2>
                <p className="edch-muted">
                  Every guidance link displays its owner, jurisdiction, HTTPS URL, last-verified
                  date, freshness SLA, and availability state. No local helpline phone numbers or
                  clearance timelines are invented.
                </p>

                <div className="edch-table-wrap">
                  <table className="edch-table">
                    <thead>
                      <tr>
                        <th scope="col">Source &amp; URL</th>
                        <th scope="col">Owner</th>
                        <th scope="col">Jurisdiction</th>
                        <th scope="col">Last verified</th>
                        <th scope="col">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {OFFICIAL_SOURCES.map((src) => {
                        const state = evaluateSourceFreshness(src, HUB_REFERENCE_DATE);
                        const href = safeOfficialUrl(src.url);
                        return (
                          <tr key={src.id}>
                            <td>
                              <strong>{src.title}</strong>
                              <br />
                              {href && (
                                <a href={href} target="_blank" rel="noopener noreferrer">
                                  {href}
                                </a>
                              )}
                              <div className="edch-small edch-muted">{src.notes}</div>
                            </td>
                            <td>{src.owner}</td>
                            <td>{src.jurisdiction}</td>
                            <td>
                              {src.lastVerifiedAt}
                              <div className="edch-small edch-muted">SLA: {src.slaDays}d</div>
                            </td>
                            <td>
                              <span
                                className={`edch-badge edch-badge--${
                                  state.isUnavailable
                                    ? 'danger'
                                    : state.isStale
                                      ? 'warning'
                                      : 'success'
                                }`}
                              >
                                {state.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div
              id="edch-panel-glossary"
              role="tabpanel"
              aria-labelledby="edch-tab-glossary"
              hidden={activeTab !== 'glossary'}
            >
              <section className="edch-panel">
                <h2>Safe reporting steps</h2>
                <ol className="edch-steps">
                  {CITIZEN_SAFETY_STEPS.map((item) => (
                    <li key={item.step} className="edch-step-item">
                      <h3>
                        Step {item.step}: {item.title}
                      </h3>
                      <p>{item.body}</p>
                    </li>
                  ))}
                </ol>

                <h2>Plain-language glossary</h2>
                <dl className="edch-glossary">
                  {PLAIN_LANGUAGE_GLOSSARY.map((entry) => (
                    <div key={entry.term} className="edch-glossary__item">
                      <dt>{entry.term}</dt>
                      <dd>{entry.definition}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
